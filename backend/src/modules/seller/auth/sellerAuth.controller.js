import asyncHandler from '../../../utils/asyncHandler.js';
import {
  authenticateSeller,
  requestSellerPasswordReset,
  resetSellerPassword,
} from './sellerAuth.service.js';

export const loginSeller = asyncHandler(async (req, res) => {
  const data = await authenticateSeller(req.body);
  res.status(200).json({
    success: true,
    message: 'Seller login successful',
    data,
  });
});

export const forgotSellerPassword = asyncHandler(async (req, res) => {
  const data = await requestSellerPasswordReset(req.body);
  res.status(200).json({
    success: true,
    message: data.message,
  });
});

export const resetSellerPasswordController = asyncHandler(async (req, res) => {
  const data = await resetSellerPassword(req.body);
  res.status(200).json({
    success: true,
    message: data.message,
  });
});