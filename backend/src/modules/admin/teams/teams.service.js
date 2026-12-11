import { prisma } from "../../../config/db.js";

const userSelect = { id: true, name: true, email: true, accountStatus: true };

const teamDetails = {
  manager: { include: { user: { select: userSelect } } },
  members: {
    include: { employee: { include: { user: { select: userSelect } } } },
  },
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
const assertManagerAvailable = async (managerProfileId, teamId) => {
  const manager = await prisma.managerProfile.findUnique({
    where: { id: managerProfileId },
    include: accountCheck,
  });

  if (!manager || !isUsableAccount(manager.user, "MANAGER")) {
    throw httpError(400, "A valid, active, verified manager is required.");
  }

  const managerTeam = await prisma.team.findUnique({
    where: { managerProfileId },
  });

  if (managerTeam && managerTeam.id !== teamId) {
    throw httpError(409, "This manager is already assigned to a team.");
  }
};

// Check all employees with a single query.
const assertEmployeesValid = async (ids) => {
  const employees = await prisma.employeeProfile.findMany({
    where: { id: { in: ids } },
    include: accountCheck,
  });

  const validIds = new Set(
    employees
      .filter((e) => isUsableAccount(e.user, "EMPLOYEE"))
      .map((e) => e.id)
  );
  const invalidIds = ids.filter((id) => !validIds.has(id));

  if (invalidIds.length > 0) {
    throw httpError(
      400,
      `Invalid, inactive or unverified employees: ${invalidIds.join(", ")}`
    );
  }
};

export const createTeamService = async ({
  name,
  description,
  managerProfileId,
  employeeProfileIds = [],
}) => {
  const existingTeam = await prisma.team.findUnique({ where: { name } });

  if (existingTeam) {
    throw httpError(409, "A team with this name already exists.");
  }

  if (managerProfileId) await assertManagerAvailable(managerProfileId);
  if (employeeProfileIds.length) await assertEmployeesValid(employeeProfileIds);

  try {
    // A nested write is atomic: the team and members succeed or fail together.
    return await prisma.team.create({
      data: {
        name,
        description: description || null,
        managerProfileId: managerProfileId || null,
        members: {
          create: employeeProfileIds.map((id) => ({
            employee: { connect: { id } },
          })),
        },
      },
      include: teamDetails,
    });
  } catch (error) {
    if (error.code === "P2002") {
      throw httpError(
        409,
        "The team name, manager or an employee is already assigned."
      );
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

  if (data.managerProfileId) {
    await assertManagerAvailable(data.managerProfileId, id);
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

  await prisma.team.delete({ where: { id } });

  return existingTeam;
};

// POST /api/teams/:id/members
export const addTeamMembersService = async (teamId, employeeProfileIds) => {
  await getTeamByIdService(teamId);
  await assertEmployeesValid(employeeProfileIds);

  try {
    // Employees already in the team are skipped.
    const { count } = await prisma.teamMember.createMany({
      data: employeeProfileIds.map((employeeProfileId) => ({
        teamId,
        employeeProfileId,
      })),
      skipDuplicates: true,
    });

    return { addedCount: count, team: await getTeamByIdService(teamId) };
  } catch (error) {
    // The team or an employee was deleted during the request.
    if (error.code === "P2003") {
      throw httpError(404, "Team or employee not found.");
    }
    throw error;
  }
};

// DELETE /api/teams/:id/members/:employeeProfileId
export const removeTeamMemberService = async (teamId, employeeProfileId) => {
  const { count } = await prisma.teamMember.deleteMany({
    where: { teamId, employeeProfileId },
  });

  if (count === 0) throw httpError(404, "Team member not found.");
};