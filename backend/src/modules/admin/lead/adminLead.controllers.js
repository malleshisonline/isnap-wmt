import asyncHandler from "../../../utils/asyncHandler.js";
import {
  deleteLead as deleteLeadRecord,
  getAllLeads as fetchAllLeads,
  leadCreation,
  searchLeads as searchLeadRecords,
  updateLead as updateLeadRecord,
} from "./adminLead.service.js";

export const createLead = asyncHandler(async (req, res) => {
  const data = await leadCreation(req.body, req.user.id);

  res.status(201).json({
    success: true,
    message: "Lead created",
    data,
  });
});

export const getAllLeads = asyncHandler(async (req, res) => {
  const data = await fetchAllLeads();

  res.status(200).json({
    success: true,
    data,
  });
});

export const searchLeads = asyncHandler(async (req, res) => {
  const data = await searchLeadRecords(req.body);

  res.status(200).json({ success: true, data });
});

export const updateLead = asyncHandler(async (req, res) => {
  const data = await updateLeadRecord(req.params.id, req.body);

  res.status(200).json({
    success: true,
    message: "Lead updated",
    data,
  });
});

export const deleteLead = asyncHandler(async (req, res) => {
  console.log(req.params.id)
  const data = await deleteLeadRecord(req.params.id);

  res.status(200).json({
    success: true,
    message: "Lead deleted",
    data,
  });
});