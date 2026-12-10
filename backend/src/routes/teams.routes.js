import { Router } from "express";
import requireAuth from "../middlewares/requireAuth.js";
import requireRole from "../middlewares/requireRole.js";
import { createTeam,getAllTeams,getTeamById,updateTeam,deleteTeam,addTeamMembers,removeTeamMember} from "../controllers/teams.controller.js";

const router = Router();

router.use(requireAuth, requireRole("ADMIN"));

router.post("/", createTeam);
router.get("/", getAllTeams);
router.get("/:id", getTeamById);
router.patch("/:id", updateTeam);
router.delete("/:id", deleteTeam);

router.post("/:id/members", addTeamMembers);
router.delete("/:id/members/:employeeProfileId", removeTeamMember);


export default router;
