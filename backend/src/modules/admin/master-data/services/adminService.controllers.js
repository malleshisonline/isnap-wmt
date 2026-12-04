import asyncHandler from "../../../../utils/asyncHandler.js";
import {
  createService as createServiceRecord,
  deactivateService,
  getAllServices as fetchAllServices,
  getServiceById,
  searchServices as searchServiceRecords,
  updateService as updateServiceRecord,
} from "./adminService.service.js";

export const createService = asyncHandler(async (req, res) => {
  const data = await createServiceRecord(req.body);

  res.status(201).json({ success: true, message: "Service created", data });
});

export const getAllServices = asyncHandler(async (_req, res) => {
  const data = await fetchAllServices();

  res.status(200).json({ success: true, data });
});

export const searchServices = asyncHandler(async (req, res) => {
  console.log("payload",req.body)
  const data = await searchServiceRecords(req.body);

  res.status(200).json({ success: true, data });
});

export const getService = asyncHandler(async (req, res) => {
  const data = await getServiceById(req.params.id);

  res.status(200).json({ success: true, data });
});

export const updateService = asyncHandler(async (req, res) => {
  const data = await updateServiceRecord(req.params.id, req.body);

  res.status(200).json({ success: true, message: "Service updated", data });
});

export const deleteService = asyncHandler(async (req, res) => {
  const data = await deactivateService(req.params.id);

  res.status(200).json({
    success: true,
    message: "Service deactivated",
    data,
  });
});
