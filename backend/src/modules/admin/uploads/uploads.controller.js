// src/modules/admin/uploads/uploads.controller.js
import { uploadFileService } from './uploads.service.js';

export const uploadFile = async (req, res, next) => {
    try {
        const data = await uploadFileService({ type: req.params.type, file: req.file });
        res.status(201).json({
            success: true,
            message: 'File uploaded successfully',
            data,
        });
    } catch (err) {
        next(err);
    }
};