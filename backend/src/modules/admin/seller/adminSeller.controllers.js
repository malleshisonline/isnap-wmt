import ApiError from "../../../utils/ApiError.js";
import asyncHandler from "../../../utils/asyncHandler.js";
import {
  createSeller as createSellerRecord,
  deleteSeller as deleteSellerRecord,
  getAllSellers as fetchAllSellers,
  getSellerById,
  getSellerFormOptions as fetchSellerFormOptions,
  searchSellers as searchSellerRecords,
  updateSeller as updateSellerRecord,
} from "./adminSeller.service.js";
import { getSellerLogoUrl, removeSellerLogo } from "./sellerLogo.js";

const removeLogoOrReport = async (logoUrl) => {
  try {
    await removeSellerLogo(logoUrl);
    return false;
  } catch (error) {
    console.error("Could not remove seller logo:", error);
    return true;
  }
};

export const createSeller = asyncHandler(async (req, res) => {
  const businessLogoUrl = req.file
    ? getSellerLogoUrl(req.file.filename)
    : undefined;

  try {
    const { seller, credentialsSent } = await createSellerRecord(
      req.body,
      req.user.id,
      businessLogoUrl,
    );
    console.log(seller,credentialsSent)
    res.status(201).json({
      success: true,
      message: credentialsSent
        ? "Seller created and credentials emailed"
        : "Seller created, but the email failed. Use resend-credentials.",
      data: seller,
    });
  } catch (error) {
    if (businessLogoUrl) await removeLogoOrReport(businessLogoUrl);
    throw error;
  }
});

export const getAllSellers = asyncHandler(async (_req, res) => {
  const data = await fetchAllSellers();

  res.status(200).json({ success: true, data });
});

export const searchSellers = asyncHandler(async (req, res) => {
  console.log("line 56",req.body)
  const data = await searchSellerRecords(req.body);

  res.status(200).json({ success: true, data });
});

export const getSellerFormOptions = asyncHandler(async (_req, res) => {
  const data = await fetchSellerFormOptions();

  res.status(200).json({ success: true, data });
});

export const getSeller = asyncHandler(async (req, res) => {
  const data = await getSellerById(req.params.id);

  res.status(200).json({ success: true, data });
});

export const updateSeller = asyncHandler(async (req, res) => {
  const hasSellerFields = Object.keys(req.body).some(
    (key) => key !== "removeBusinessLogo",
  );
  if (!hasSellerFields && !req.file && !req.body.removeBusinessLogo) {
    throw new ApiError(400, "Provide seller fields or a new business logo");
  }

  const newLogoUrl = req.file ? getSellerLogoUrl(req.file.filename) : undefined;

  let result;
  try {
    result = await updateSellerRecord(req.params.id, req.body, newLogoUrl);
  } catch (error) {
    if (newLogoUrl) await removeLogoOrReport(newLogoUrl);
    throw error;
  }

  const logoCleanupFailed =
    result.previousLogoUrl &&
    result.previousLogoUrl !== result.seller.businessLogoUrl
      ? await removeLogoOrReport(result.previousLogoUrl)
      : false;

  res.status(200).json({
    success: true,
    message: "Seller updated",
    data: result.seller,
    ...(logoCleanupFailed && {
      warning: "The previous business logo could not be removed from storage",
    }),
  });
});

export const deleteSeller = asyncHandler(async (req, res) => {
  const seller = await deleteSellerRecord(req.params.id);
  const logoCleanupFailed = seller.businessLogoUrl
    ? await removeLogoOrReport(seller.businessLogoUrl)
    : false;

  res.status(200).json({
    success: true,
    message: "Seller deleted",
    data: { id: seller.id },
    ...(logoCleanupFailed && {
      warning: "The business logo could not be removed from storage",
    }),
  });
});
