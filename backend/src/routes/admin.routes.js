import { Router } from 'express';
import adminAuthRoutes from '../modules/admin/auth/adminAuth.routes.js';
import adminLeadRoutes from '../modules/admin/lead/adminLead.routes.js';
import adminSellerRoutes from '../modules/admin/seller/adminSeller.routes.js';
import adminMasterDataRoutes from '../modules/admin/master-data/adminMasterData.routes.js';
import { authenticate } from '../middlewares/authenticate.js';
import { authorizeRole } from '../middlewares/authorizeRole.js';
import { ADMIN_ROLES } from '../rbac/roles.js';

const router = Router();

router.use('/auth', adminAuthRoutes); // login must stay public, so it goes first

// Everything below requires a logged-in admin or super admin
router.use(authenticate, authorizeRole(...ADMIN_ROLES));

router.use('/sellers', adminSellerRoutes);
router.use('/leads', adminLeadRoutes);

// Master data
router.use('/master-data', adminMasterDataRoutes);

export default router;