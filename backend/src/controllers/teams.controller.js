import {
  createTeamService,
  getAllTeamsService,
  getTeamByIdService,
  updateTeamService,
  deleteTeamService,
  addTeamMembersService,
  removeTeamMemberService,
} from "../services/teams.service.js";

const isNonEmptyString = (value) =>
  typeof value === "string" && value.trim() !== "";

const isIdArray = (value) =>
  Array.isArray(value) && value.every(isNonEmptyString);

// Trim and remove duplicate IDs.
const uniqueIds = (ids) => [...new Set(ids.map((id) => id.trim()))];

// POST /api/teams
export const createTeam = async (req, res, next) => {
  try {
    const { name, description, managerProfileId, employeeProfileIds } =
      req.body ?? {};

    if (!isNonEmptyString(name)) {
      return res.status(400).json({ message: "Team name is required." });
    }

    if (description != null && typeof description !== "string") {
      return res.status(400).json({ message: "Description must be a string." });
    }

    if (managerProfileId != null && !isNonEmptyString(managerProfileId)) {
      return res.status(400).json({ message: "Invalid manager profile ID." });
    }

    if (employeeProfileIds != null && !isIdArray(employeeProfileIds)) {
      return res.status(400).json({
        message: "employeeProfileIds must be an array of non-empty strings.",
      });
    }

    const team = await createTeamService({
      name: name.trim(),
      description: description?.trim() || null,
      managerProfileId: managerProfileId?.trim() || null,
      employeeProfileIds: uniqueIds(employeeProfileIds ?? []),
    });

    return res.status(201).json({ message: "Team created successfully.", team });
  } catch (error) {
    next(error);
  }
};

// GET /api/teams
export const getAllTeams = async (req, res, next) => {
  try {
    const teams = await getAllTeamsService();

    return res.status(200).json({
      message: "Teams retrieved successfully.",
      count: teams.length,
      teams,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/teams/:id
export const getTeamById = async (req, res, next) => {
  try {
    const team = await getTeamByIdService(req.params.id);

    return res.status(200).json({ message: "Team retrieved successfully.", team });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/teams/:id
export const updateTeam = async (req, res, next) => {
  try {
    const { name, description, managerProfileId } = req.body ?? {};
    const data = {};

    if (name !== undefined) {
      if (!isNonEmptyString(name)) {
        return res.status(400).json({
          message: "Team name must be a non-empty string.",
        });
      }
      data.name = name.trim();
    }

    if (description !== undefined) {
      if (description !== null && typeof description !== "string") {
        return res.status(400).json({
          message: "Description must be a string or null.",
        });
      }
      data.description = description?.trim() || null;
    }

    if (managerProfileId !== undefined) {
      if (managerProfileId !== null && !isNonEmptyString(managerProfileId)) {
        return res.status(400).json({
          message: "Manager profile ID must be a non-empty string or null.",
        });
      }
      data.managerProfileId = managerProfileId?.trim() ?? null;
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({
        message: "Provide at least one valid field to update.",
      });
    }

    const team = await updateTeamService(req.params.id, data);

    return res.status(200).json({ message: "Team updated successfully.", team });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/teams/:id
export const deleteTeam = async (req, res, next) => {
  try {
    const deletedTeam = await deleteTeamService(req.params.id);

    return res.status(200).json({
      message: "Team deleted successfully.",
      team: deletedTeam,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/teams/:id/members
export const addTeamMembers = async (req, res, next) => {
  try {
    const { employeeProfileIds } = req.body ?? {};

    if (!isIdArray(employeeProfileIds) || employeeProfileIds.length === 0) {
      return res.status(400).json({
        message: "employeeProfileIds must be a non-empty array of strings.",
      });
    }

    const result = await addTeamMembersService(
      req.params.id,
      uniqueIds(employeeProfileIds)
    );

    return res.status(200).json({ message: "Members added.", ...result });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/teams/:id/members/:employeeProfileId
export const removeTeamMember = async (req, res, next) => {
  try {
    await removeTeamMemberService(req.params.id, req.params.employeeProfileId);

    return res.status(200).json({ message: "Member removed." });
  } catch (error) {
    next(error);
  }
};