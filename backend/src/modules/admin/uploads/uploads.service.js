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
 * publicId: optional fixed name. Uploading to the same name again replaces the file.
 */
export const uploadFileService = async ({ type, file, publicId }) => {
    const config = getUploadType(type);
    if (!config) throw httpError(404, 'Unknown upload type');
    if (!file) throw httpError(400, 'No file uploaded. Send it in the "file" form field');

    let result;
    try {
        result = await uploadBuffer(file.buffer, {
            ...config.cloudinary,
            ...(publicId && { public_id: publicId }),
        });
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
    download = false, // true: the browser saves the file instead of showing it
}) =>
    cloudinary.utils.private_download_url(publicId, format, {
        resource_type: resourceType,
        type: 'authenticated',
        attachment: download,
        expires_at: Math.floor(Date.now() / 1000) + expiresInSeconds,
    });

/** Reads a PRIVATE file on the server, so its link never reaches the browser. */
export const readPrivateFile = async (reference) => {
    const res = await fetch(getPrivateFileUrl({ ...reference, expiresInSeconds: 60 }), {
        signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw httpError(502, 'The file could not be loaded. Try again');
    return Buffer.from(await res.arrayBuffer());
};

/**
 * Delete a file (for example when a photo is replaced or an employee is removed).
 */
export const deleteFileService = async ({ publicId, resourceType = 'image', isPrivate = false }) =>
    cloudinary.uploader.destroy(publicId, {
        resource_type: resourceType,
        type: isPrivate ? 'authenticated' : 'upload',
        invalidate: true,
    });