import { Router } from 'express';
import validateBody from '../../../middlewares/validateBody.js';
import {
  forgotSellerPassword,
  loginSeller,
  resetSellerPasswordController,
} from './sellerAuth.controller.js';
import {
  sellerForgotPasswordSchema,
  sellerLoginSchema,
  sellerResetPasswordSchema,
} from './sellerAuth.validation.js';

const router = Router();

router.post('/login', validateBody(sellerLoginSchema), loginSeller);
router.post(
  '/forgot-password',
  validateBody(sellerForgotPasswordSchema),
  forgotSellerPassword,
);
router.post(
  '/reset-password',
  validateBody(sellerResetPasswordSchema),
  resetSellerPasswordController,
);

export default router;