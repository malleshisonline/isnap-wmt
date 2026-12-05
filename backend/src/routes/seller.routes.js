import { Router } from "express";
import sellerAuthRoutes from '../modules/seller/auth/sellerAuth.routes.js';

const router = Router();

router.use('/auth',sellerAuthRoutes )

export default router;