import { api } from "../../../../lib/axios";
import { teamResponseSchema } from "../schemas/teamSchema";

// GET /api/v1/teams -> [{ id, name }] sorted by name
export const getTeam = async () => {
  const { data } = await api.get("/api/v1/teams");
  return teamResponseSchema
    .parse(data)
    .teams.sort((a, b) => a.name.localeCompare(b.name));
};