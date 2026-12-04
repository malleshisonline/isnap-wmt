import asyncHandler from "../../../../utils/asyncHandler.js";
import {
  createState as createStateRecord,
  deactivateState,
  getAllStates as fetchAllStates,
  getStateById,
  searchStates as searchStateRecords,
  updateState as updateStateRecord,
} from "./adminState.service.js";

export const createState = asyncHandler(async (req, res) => {
  const data = await createStateRecord(req.body);

  res.status(201).json({ success: true, message: "State created", data });
});

export const getAllStates = asyncHandler(async (_req, res) => {
  const data = await fetchAllStates();

  res.status(200).json({ success: true, data });
});

export const searchStates = asyncHandler(async (req, res) => {
  const data = await searchStateRecords(req.body);

  res.status(200).json({ success: true, data });
});

export const getState = asyncHandler(async (req, res) => {
  const data = await getStateById(req.params.id);

  res.status(200).json({ success: true, data });
});

export const updateState = asyncHandler(async (req, res) => {
  const data = await updateStateRecord(req.params.id, req.body);

  res.status(200).json({ success: true, message: "State updated", data });
});

export const deleteState = asyncHandler(async (req, res) => {
  const data = await deactivateState(req.params.id);

  res.status(200).json({
    success: true,
    message: "State deactivated",
    data,
  });
});
