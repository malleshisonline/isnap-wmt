import asyncHandler from "../../../../utils/asyncHandler.js";
import {
  createCategory as createCategoryRecord,
  deactivateCategory,
  getAllCategories as fetchAllCategories,
  getCategoryById,
  searchCategories as searchCategoryRecords,
  updateCategory as updateCategoryRecord,
} from "./adminCategory.service.js";

export const createCategory = asyncHandler(async (req, res) => {
  const data = await createCategoryRecord(req.body);

  res.status(201).json({ success: true, message: "Category created", data });
});

export const getAllCategories = asyncHandler(async (_req, res) => {
  const data = await fetchAllCategories();

  res.status(200).json({ success: true, data });
});

export const searchCategories = asyncHandler(async (req, res) => {
  const data = await searchCategoryRecords(req.body);

  res.status(200).json({ success: true, data });
});

export const getCategory = asyncHandler(async (req, res) => {
  const data = await getCategoryById(req.params.id);

  res.status(200).json({ success: true, data });
});

export const updateCategory = asyncHandler(async (req, res) => {
  const data = await updateCategoryRecord(req.params.id, req.body);

  res.status(200).json({ success: true, message: "Category updated", data });
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const data = await deactivateCategory(req.params.id);

  res.status(200).json({
    success: true,
    message: "Category deactivated",
    data,
  });
});
