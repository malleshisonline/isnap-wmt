import { prisma } from "../../../config/db.js";

const userSelect = { id: true, name: true, email: true, accountStatus: true };

// TeamMembers now has `teamId` directly, so members include `user` (no join table)
const teamDetails = {
  manager: { include: { user: { select: userSelect } } },
  members: { include: { user: { select: userSelect } } },
};

const httpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const isUsableAccount = (user, role) =>
  user.role === role &&
  user.accountStatus === "ACTIVE" &&
  Boolean(user.emailVerifiedAt);

const accountCheck = {
  user: {
    select: { role: true, accountStatus: true, emailVerifiedAt: true },
  },
};

// A manager must be valid and not already leading a different team.
const assertManagerAvailable = async (teamManagerId, teamId) => {
  const manager = await prisma.teamManager.findUnique({
    where: { id: teamManagerId },
    include: accountCheck,
  });

  if (!manager || !isUsableAccount(manager.user, "MANAGER")) {
    throw httpError(400, "A valid, active, verified manager is required.");
  }

  // Delete this check if one manager may lead several teams
  const managerTeam = await prisma.team.findFirst({ where: { teamManagerId } });

  if (managerTeam && managerTeam.id !== teamId) {
    throw httpError(409, "This manager is already assigned to a team.");
  }
};

// Members must be valid, and (one team per member) not in a different team.
const assertMembersAvailable = async (ids, teamId) => {
  const members = await prisma.teamMembers.findMany({
    where: { id: { in: ids } },
    include: accountCheck,
  });

  const byId = new Map(members.map((m) => [m.id, m]));

  const invalidIds = ids.filter((id) => {
    const member = byId.get(id);
    return !member || !isUsableAccount(member.user, "EMPLOYEE");
  });

  if (invalidIds.length > 0) {
    throw httpError(
      400,
      `Invalid, inactive or unverified team members: ${invalidIds.join(", ")}`
    );
  }

  const takenIds = members
    .filter((m) => m.teamId && m.teamId !== teamId)
    .map((m) => m.id);

  if (takenIds.length > 0) {
    throw httpError(
      409,
      `Already in another team: ${takenIds.join(", ")}`
    );
  }
};

export const createTeamService = async ({
  name,
  description,
  teamManagerId,
  teamMemberIds = [],
}) => {
  const existingTeam = await prisma.team.findUnique({ where: { name } });

  if (existingTeam) {
    throw httpError(409, "A team with this name already exists.");
  }

  const memberIds = [...new Set(teamMemberIds)];

  if (teamManagerId) await assertManagerAvailable(teamManagerId);
  if (memberIds.length) await assertMembersAvailable(memberIds);

  try {
    // A nested write is atomic: the team and its members succeed or fail together.
    return await prisma.team.create({
      data: {
        name,
        description: description || null,
        teamManagerId: teamManagerId || null,
        members: {
          connect: memberIds.map((id) => ({ id })),
        },
      },
      include: teamDetails,
    });
  } catch (error) {
    if (error.code === "P2002") {
      throw httpError(409, "The team name or manager is already assigned.");
    }
    throw error;
  }
};

// GET /api/teams
export const getAllTeamsService = async () =>
  prisma.team.findMany({
    include: teamDetails,
    orderBy: { createdAt: "desc" },
  });

// GET /api/teams/:id
export const getTeamByIdService = async (id) => {
  const team = await prisma.team.findUnique({
    where: { id },
    include: teamDetails,
  });

  if (!team) throw httpError(404, "Team not found.");

  return team;
};

// PATCH /api/teams/:id
export const updateTeamService = async (id, data) => {
  const existingTeam = await prisma.team.findUnique({ where: { id } });

  if (!existingTeam) throw httpError(404, "Team not found.");

  if (data.teamManagerId) {
    await assertManagerAvailable(data.teamManagerId, id);
  }

  try {
    return await prisma.team.update({
      where: { id },
      data,
      include: teamDetails,
    });
  } catch (error) {
    if (error.code === "P2002") {
      throw httpError(409, "The team name or manager assignment already exists.");
    }
    if (error.code === "P2025") throw httpError(404, "Team not found.");
    throw error;
  }
};

// DELETE /api/teams/:id
export const deleteTeamService = async (id) => {
  const existingTeam = await prisma.team.findUnique({
    where: { id },
    select: { id: true, name: true },
  });

  if (!existingTeam) throw httpError(404, "Team not found.");

  try {
    // Members are kept; their teamId is set to null by the schema (SetNull)
    await prisma.team.delete({ where: { id } });
  } catch (error) {
    // Lead.team is onDelete: Restrict
    if (error.code === "P2003") {
      throw httpError(409, "This team has leads and cannot be deleted.");
    }
    throw error;
  }

  return existingTeam;
};

// POST /api/teams/:id/members
export const addTeamMembersService = async (teamId, teamMemberIds) => {
  await getTeamByIdService(teamId);

  const memberIds = [...new Set(teamMemberIds)];
  await assertMembersAvailable(memberIds, teamId);

  // Members already in this team are skipped (teamId: null filter)
  const { count } = await prisma.teamMembers.updateMany({
    where: { id: { in: memberIds }, teamId: null },
    data: { teamId },
  });

  return { addedCount: count, team: await getTeamByIdService(teamId) };
};

// DELETE /api/teams/:id/members/:teamMemberId
export const removeTeamMemberService = async (teamId, teamMemberId) => {
  const { count } = await prisma.teamMembers.updateMany({
    where: { id: teamMemberId, teamId },
    data: { teamId: null },
  });

  if (count === 0) throw httpError(404, "Team member not found.");
};