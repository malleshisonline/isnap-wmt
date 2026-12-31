// src/modules/admin/uploads/uploads.config.js
//
// The server decides every rule for every upload type. The client only sends
// the type name in the URL (POST /uploads/:type) and never any Cloudinary option.
//
// To add a new file type later, add one entry here. Nothing else changes.
//
// `permissions`: the user needs at least one of them to upload this type.
// `adminOnly`: only Admin may upload it (ID proofs are Admin-only, CLAUDE.md §6).

export const UPLOAD_TYPES = {
    'profile-photo': {
        permissions: ['teams.create', 'teams.edit'],
        maxMb: 2,
        mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
        allowedLabel: 'JPG, PNG or WEBP',
        isPrivate: false, // public CDN URL
        cloudinary: {
            folder: 'isnap/employees/photos',
            resource_type: 'image',
            allowed_formats: ['jpg', 'png', 'webp'],
            transformation: [{ width: 512, height: 512, crop: 'limit' }],
        },
    },

    'address-proof': {
        adminOnly: true,
        maxMb: 5,
        mimeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
        allowedLabel: 'JPG, PNG or PDF',
        isPrivate: true, // authenticated: only reachable through time-limited signed links
        cloudinary: {
            folder: 'isnap/employees/proofs',
            resource_type: 'auto',
            type: 'authenticated',
            allowed_formats: ['jpg', 'png', 'pdf'],
        },
    },
    'business-logo': {
        permissions: ['sellers.create', 'sellers.edit'],
        maxMb: 2,
        mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
        allowedLabel: 'JPG, PNG or WEBP',
        isPrivate: false, // public CDN URL
        cloudinary: {
            folder: 'isnap/sellers/business-logos',
            resource_type: 'image',
            allowed_formats: ['jpg', 'png', 'webp'],
            transformation: [{ width: 512, height: 512, crop: 'limit' }],
        },
    },
    // Sellers upload this through their onboarding route, not POST /uploads/:type
    'signed-agreement': {
        adminOnly: true,
        maxMb: 10,
        mimeTypes: ['application/pdf'],
        extensions: ['.pdf'],
        allowedLabel: 'PDF',
        isPrivate: true,
        cloudinary: {
            folder: 'isnap/sellers/agreements',
            resource_type: 'image', // Cloudinary stores PDFs as "image"
            type: 'authenticated',
            allowed_formats: ['pdf'],
        },
    },
    // Sellers upload these through /seller-portal/documents, not POST /uploads/:type
    'seller-document': {
        adminOnly: true,
        maxMb: 5,
        mimeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
        allowedLabel: 'JPG, PNG or PDF',
        isPrivate: true,
        cloudinary: {
            folder: 'isnap/sellers/documents',
            resource_type: 'image', // Cloudinary stores PDFs as "image"
            type: 'authenticated',
            allowed_formats: ['jpg', 'png', 'pdf'],
        },
    },
    // Sellers upload these through /seller-portal/products, not POST /uploads/:type
    'product-file': {
        adminOnly: true,
        maxMb: 10,
        mimeTypes: [
            'text/csv',
            'application/csv',
            'application/vnd.ms-excel', // what Windows sends for .csv when Excel is installed
            'text/plain',
            'application/octet-stream',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ],
        extensions: ['.csv', '.xlsx'],
        allowedLabel: 'CSV or Excel (.xlsx)',
        isPrivate: true,
        cloudinary: {
            folder: 'isnap/sellers/products',
            resource_type: 'raw',
            type: 'authenticated',
        },
    },
    'category-csv': {
        permissions: ['master-data.create', 'master-data.edit'],
        maxMb: 10,
        mimeTypes: [
            'text/csv',
            'application/csv',
            'application/vnd.ms-excel',
            'text/plain',
            'application/octet-stream',
        ],
        extensions: ['.csv'],
        allowedLabel: 'CSV',
        isPrivate: false,
        cloudinary: {
            folder: 'isnap/categories/csv',
            resource_type: 'raw',
            use_filename: true,
            unique_filename: true,
        },
    },

};

// Safe lookup: "constructor", "__proto__" etc. must not match
export const getUploadType = (type) =>
    Object.hasOwn(UPLOAD_TYPES, type) ? UPLOAD_TYPES[type] : null;