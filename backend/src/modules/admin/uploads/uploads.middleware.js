// src/modules/admin/uploads/uploads.middleware.js
import path from 'node:path';
import multer from 'multer';
import { UPLOAD_TYPES, getUploadType } from './uploads.config.js';

const httpError = (statusCode, message) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

// One multer instance per upload type, each with its own size limit and file filter.
// memoryStorage: the file stays in RAM and is streamed to Cloudinary, nothing touches disk.
const uploaders = new Map(
    Object.entries(UPLOAD_TYPES).map(([type, config]) => [
        type,
        multer({
            storage: multer.memoryStorage(),
            limits: { fileSize: config.maxMb * 1024 * 1024, files: 1 },
            fileFilter: (req, file, cb) => {
                const extensionOk =
                    !config.extensions ||
                    config.extensions.includes(path.extname(file.originalname).toLowerCase());
                if (!config.mimeTypes.includes(file.mimetype) || !extensionOk) {
                    return cb(httpError(400, `Unsupported file type. Allowed: ${config.allowedLabel}`));
                }
                return cb(null, true);
            },
        }).single('file'),
    ])
);

// Must run BEFORE the controller. Picks the right multer for :type and
// turns multer errors into clean 4xx errors.
export const uploadSingleFileOf = (type) => (req, res, next) => {
    const config = getUploadType(type);
    if (!config) return next(httpError(404, 'Unknown upload type'));

    return uploaders.get(type)(req, res, (err) => {
        if (!err) return next();

        if (err instanceof multer.MulterError) {
            if (err.code === 'LIMIT_FILE_SIZE') {
                return next(httpError(413, `File too large. Maximum size is ${config.maxMb} MB`));
            }
            if (err.code === 'LIMIT_UNEXPECTED_FILE') {
                return next(httpError(400, 'Send the file in a single form field named "file"'));
            }
            return next(httpError(400, err.message));
        }
        return next(err);
    });
};

export const uploadSingleFile = (req, res, next) => uploadSingleFileOf(req.params.type)(req, res, next);
