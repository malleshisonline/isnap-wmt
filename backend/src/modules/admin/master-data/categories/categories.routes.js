import { Router } from 'express';
import {
    createCategory,
    getAllCategories,
    getCategoryById,
    updateCategory,
    updateCategoryStatus,
    deleteCategory,
} from './categories.controller.js';
import {
    createCategorySchema,
    updateCategorySchema,
    updateCategoryStatusSchema,
    categoryIdParamSchema,
    listCategoriesQuerySchema,
} from './categories.validation.js';
import { validate } from '../../../../middlewares/validate.middleware.js';


const router = Router();

router.get('/', validate(listCategoriesQuerySchema, 'query'), getAllCategories);
router.post('/', validate(createCategorySchema), createCategory);

router.get('/:id', validate(categoryIdParamSchema, 'params'), getCategoryById);
router.patch(
    '/:id',
    validate(categoryIdParamSchema, 'params'),
    validate(updateCategorySchema),
    updateCategory
);
router.patch(
    '/:id/status',
    validate(categoryIdParamSchema, 'params'),
    validate(updateCategoryStatusSchema),
    updateCategoryStatus
);
router.delete('/:id', validate(categoryIdParamSchema, 'params'), deleteCategory);

export default router;