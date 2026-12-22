// src/modules/admin/uploads/uploads.route.js
import { Router } from 'express';
import requireAuth from '../../../middlewares/requireAuth.js';
import { requireAnyPermission } from '../../../core/permissions.js';
import { getUploadType } from './uploads.config.js';
import { uploadSingleFile } from './uploads.middleware.js';
import { uploadFile } from './uploads.controller.js';

const router = Router();

const forbidden = (res) =>
    res.status(403).json({ message: 'You do not have permission to access this resource.' });

// Checks the upload type's own rule (see uploads.config.js) before multer reads the file,
// so a user who may not upload never gets a file into memory or Cloudinary.
const requireUploadAccess = (req, res, next) => {
    const config = getUploadType(req.params.type);
    if (!config) return next(); // uploadSingleFile answers 404 for unknown types

    if (req.user.role === 'ADMIN') return next();
    if (config.adminOnly || !config.permissions?.length) return forbidden(res);
    return requireAnyPermission(...config.permissions)(req, res, next);
};

// POST /uploads/profile-photo   |   POST /uploads/address-proof
// multipart/form-data with one file in the field named "file"
router.post('/:type', requireAuth, requireUploadAccess, uploadSingleFile, uploadFile);

export default router;
