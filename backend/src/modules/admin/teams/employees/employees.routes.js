import { Router } from 'express';
import {
    createEmployee,
    getAllEmployees,
    getEmployeeById,
    updateEmployee,
    updateEmployeeStatus,
} from './employees.controller.js';
import {
    createEmployeeSchema,
    updateEmployeeSchema,
    updateEmployeeStatusSchema,
    employeeIdParamSchema,
    listEmployeesQuerySchema,
} from './employees.validation.js';
import { validate } from '../../../../middlewares/validate.middleware.js';
import { requirePermission } from '../../../../core/permissions.js';

// requireAuth runs in teams.routes.js; each action checks its teams.* permission here.
const router = Router();

router.get('/', requirePermission('teams.view'), validate(listEmployeesQuerySchema, 'query'), getAllEmployees);
router.post('/', requirePermission('teams.create'), validate(createEmployeeSchema), createEmployee);

router.get('/:id', requirePermission('teams.view'), validate(employeeIdParamSchema, 'params'), getEmployeeById);
router.patch(
    '/:id',
    requirePermission('teams.edit'),
    validate(employeeIdParamSchema, 'params'),
    validate(updateEmployeeSchema),
    updateEmployee
);
router.patch(
    '/:id/status',
    // Activating or suspending is a deactivation, so it uses the delete permission.
    requirePermission('teams.delete'),
    validate(employeeIdParamSchema, 'params'),
    validate(updateEmployeeStatusSchema),
    updateEmployeeStatus
);

export default router;