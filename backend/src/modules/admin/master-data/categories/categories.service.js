import { MasterStatus } from '@prisma/client';
// Adjust these paths to where your categories folder sits
import { prisma } from '../../../../config/db.js';
import { deleteFileService } from '../../uploads/uploads.service.js';

const httpError = (statusCode, message) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const categorySelect = {
    id: true,
    name: true,
    status: true,
    csvUrl: true,
    csvPublicId: true,
    createdAt: true,
    updatedAt: true,
};

// publicId stays internal; the frontend only needs the link
const toCategoryDto = (c) => ({
    id: c.id,
    name: c.name,
    status: c.status,
    csvUrl: c.csvUrl,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
});

// Delete a CSV from Cloudinary. Best effort: a failure is logged, never thrown,
// because the database change it follows has already succeeded.
const removeCsvFile = async (publicId) => {
    if (!publicId) return;
    try {
        await deleteFileService({ publicId, resourceType: 'raw', isPrivate: false });
    } catch (err) {
        console.error('Failed to delete category CSV from Cloudinary:', err);
    }
};

const assertNameAvailable = async (name, excludeId) => {
    const duplicate = await prisma.category.findFirst({
        where: {
            name: { equals: name, mode: 'insensitive' },
            ...(excludeId ? { NOT: { id: excludeId } } : {}),
        },
        select: { id: true },
    });
    if (duplicate) throw httpError(409, 'A category with this name already exists');
};

/**
 * Create a category.
 */
export const createCategoryService = async ({ name, status, csvUrl, csvPublicId }) => {
    await assertNameAvailable(name);

    try {
        const category = await prisma.category.create({
            data: {
                name,
                status: status ?? MasterStatus.ACTIVE,
                csvUrl: csvUrl ?? null,
                csvPublicId: csvPublicId ?? null,
            },
            select: categorySelect,
        });
        return toCategoryDto(category);
    } catch (err) {
        if (err.code === 'P2002') {
            throw httpError(409, 'A category with this name already exists');
        }
        throw err;
    }
};

/**
 * List categories with search, status filter and pagination.
 */
export const getAllCategoriesService = async ({
    search,
    status,
    page = 1,
    limit = 10,
} = {}) => {
    const where = {
        ...(status ? { status } : {}),
        ...(search ? { name: { contains: search, mode: 'insensitive' } } : {}),
    };

    const [total, categories] = await prisma.$transaction([
        prisma.category.count({ where }),
        prisma.category.findMany({
            where,
            select: categorySelect,
            orderBy: { name: 'asc' },
            skip: (page - 1) * limit,
            take: limit,
        }),
    ]);

    return {
        categories: categories.map(toCategoryDto),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
};

/**
 * Get one category.
 */
export const getCategoryByIdService = async (id) => {
    const category = await prisma.category.findUnique({
        where: { id },
        select: categorySelect,
    });
    if (!category) throw httpError(404, 'Category not found');
    return toCategoryDto(category);
};

/**
 * Update name and/or CSV file. Send only the fields that changed.
 * csvUrl + csvPublicId: both new values = replace the CSV, both null = remove it.
 * The old CSV is deleted from Cloudinary only after the database update succeeds.
 */
export const updateCategoryService = async (id, data) => {
    const existing = await prisma.category.findUnique({
        where: { id },
        select: { id: true, csvPublicId: true },
    });
    if (!existing) throw httpError(404, 'Category not found');

    const { name, csvUrl, csvPublicId } = data;

    if (name) await assertNameAvailable(name, id);

    try {
        const updated = await prisma.category.update({
            where: { id },
            data: { name, csvUrl, csvPublicId },
            select: categorySelect,
        });

        if (
            csvPublicId !== undefined &&
            existing.csvPublicId &&
            existing.csvPublicId !== csvPublicId
        ) {
            await removeCsvFile(existing.csvPublicId);
        }

        return toCategoryDto(updated);
    } catch (err) {
        if (err.code === 'P2002') {
            throw httpError(409, 'A category with this name already exists');
        }
        throw err;
    }
};

/**
 * Activate or deactivate a category.
 */
export const updateCategoryStatusService = async (id, status) => {
    const existing = await prisma.category.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw httpError(404, 'Category not found');

    const updated = await prisma.category.update({
        where: { id },
        data: { status },
        select: categorySelect,
    });
    return toCategoryDto(updated);
};

/**
 * Delete a category (and its CSV file).
 * Categories are standalone for now. When products are linked later, add a check
 * here that blocks deleting a category that still has products (or rely on a
 * Restrict foreign key), and prefer setting the status to INACTIVE.
 */
export const deleteCategoryService = async (id) => {
    const existing = await prisma.category.findUnique({
        where: { id },
        select: { id: true, csvPublicId: true },
    });
    if (!existing) throw httpError(404, 'Category not found');

    await prisma.category.delete({ where: { id } });
    await removeCsvFile(existing.csvPublicId);

    return { id };
};