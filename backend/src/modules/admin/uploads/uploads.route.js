// src/modules/admin/uploads/uploads.route.js
import { Router } from 'express';
import { uploadSingleFile } from './uploads.middleware.js';
import { uploadFile } from './uploads.controller.js';

const router = Router();

// Add your admin auth middleware where you mount this router
// (or here), e.g. router.use(requireAuth, requireRole('ADMIN')).
// An unauthenticated upload endpoint lets anyone fill your Cloudinary storage.

// POST /uploads/profile-photo   |   POST /uploads/address-proof
// multipart/form-data with one file in the field named "file"
router.post('/:type', uploadSingleFile, uploadFile);

export default router;