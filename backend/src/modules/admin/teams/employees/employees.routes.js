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

const router = Router();


router.get('/', validate(listEmployeesQuerySchema, 'query'), getAllEmployees);
router.post('/', validate(createEmployeeSchema), createEmployee);

router.get('/:id', validate(employeeIdParamSchema, 'params'), getEmployeeById);
router.patch(
    '/:id',
    validate(employeeIdParamSchema, 'params'),
    validate(updateEmployeeSchema),
    updateEmployee
);
router.patch(
    '/:id/status',
    validate(employeeIdParamSchema, 'params'),
    validate(updateEmployeeStatusSchema),
    updateEmployeeStatus
);

export default router;