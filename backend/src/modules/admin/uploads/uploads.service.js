// src/modules/admin/uploads/uploads.service.js
import cloudinary from '../../../config/cloudinary.js';
import { getUploadType } from './uploads.config.js';

const httpError = (statusCode, message) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

// Streams an in-memory buffer to Cloudinary
const uploadBuffer = (buffer, options) =>
    new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
            if (error) return reject(error);
            if (!result) return reject(new Error('Cloudinary returned no result'));
            return resolve(result);
        });
        stream.end(buffer);
    });

/**
 * Upload one file for the given type ("profile-photo", "address-proof", ...).
 * Public types return a CDN url. Private types return NO url, only the
 * reference (publicId + format + resourceType) to store in the database.
 */
export const uploadFileService = async ({ type, file }) => {
    const config = getUploadType(type);
    if (!config) throw httpError(404, 'Unknown upload type');
    if (!file) throw httpError(400, 'No file uploaded. Send it in the "file" form field');

    let result;
    try {
        result = await uploadBuffer(file.buffer, config.cloudinary);
    } catch (err) {
        // Cloudinary rejects files whose real content does not match the allowed formats
        if (err?.http_code === 400) {
            throw httpError(400, `Upload rejected: ${err.message}`);
        }
        throw err;
    }

    const data = {
        type,
        publicId: result.public_id,
        resourceType: result.resource_type,
        format: result.format,
        bytes: result.bytes,
    };

    return config.isPrivate ? data : { ...data, url: result.secure_url };
};

/**
 * Time-limited link for a PRIVATE file (use when returning an employee's address proof).
 * Needs the publicId, format and resourceType saved at upload time.
 * Note: cloudinary.url({ expires_at }) is ignored by Cloudinary; private_download_url is the
 * method that actually expires.
 */
export const getPrivateFileUrl = ({
    publicId,
    format,
    resourceType = 'image',
    expiresInSeconds = 600,
}) =>
    cloudinary.utils.private_download_url(publicId, format, {
        resource_type: resourceType,
        type: 'authenticated',
        expires_at: Math.floor(Date.now() / 1000) + expiresInSeconds,
    });

/**
 * Delete a file (for example when a photo is replaced or an employee is removed).
 */
export const deleteFileService = async ({ publicId, resourceType = 'image', isPrivate = false }) =>
    cloudinary.uploader.destroy(publicId, {
        resource_type: resourceType,
        type: isPrivate ? 'authenticated' : 'upload',
        invalidate: true,
    });