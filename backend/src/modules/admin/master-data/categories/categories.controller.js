import {
    createCategoryService,
    getAllCategoriesService,
    getCategoryByIdService,
    updateCategoryService,
    updateCategoryStatusService,
    deleteCategoryService,
} from './categories.service.js';

export const createCategory = async (req, res, next) => {
    try {
        const category = await createCategoryService(req.validated?.body ?? req.body);
        res.status(201).json({
            success: true,
            message: 'Category created successfully',
            data: category,
        });
    } catch (err) {
        next(err);
    }
};

export const getAllCategories = async (req, res, next) => {
    try {
        const result = await getAllCategoriesService(req.validated?.query ?? req.query);
        res.status(200).json({
            success: true,
            message: 'Categories fetched successfully',
            data: result.categories,
            pagination: result.pagination,
        });
    } catch (err) {
        next(err);
    }
};

export const getCategoryById = async (req, res, next) => {
    try {
        const category = await getCategoryByIdService(req.params.id);
        res.status(200).json({
            success: true,
            message: 'Category fetched successfully',
            data: category,
        });
    } catch (err) {
        next(err);
    }
};

export const updateCategory = async (req, res, next) => {
    try {
        const category = await updateCategoryService(
            req.params.id,
            req.validated?.body ?? req.body
        );
        res.status(200).json({
            success: true,
            message: 'Category updated successfully',
            data: category,
        });
    } catch (err) {
        next(err);
    }
};

export const updateCategoryStatus = async (req, res, next) => {
    try {
        const category = await updateCategoryStatusService(
            req.params.id,
            (req.validated?.body ?? req.body).status
        );
        res.status(200).json({
            success: true,
            message: 'Category status updated successfully',
            data: category,
        });
    } catch (err) {
        next(err);
    }
};

export const deleteCategory = async (req, res, next) => {
    try {
        const result = await deleteCategoryService(req.params.id);
        res.status(200).json({
            success: true,
            message: 'Category deleted successfully',
            data: result,
        });
    } catch (err) {
        next(err);
    }
};