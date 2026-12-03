import asyncHandler from "../../../utils/asyncHandler.js";
import { authenticateAdmin } from "./adminAuth.service.js";

export const loginAdmin = asyncHandler(async (req, res) => {
  const data = await authenticateAdmin(req.body);

  res.status(200).json({
    success: true,
    message: "Admin login successful",
    data,
  });
});