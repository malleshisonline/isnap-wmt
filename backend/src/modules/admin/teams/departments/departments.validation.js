import { z } from 'zod';

const idSchema = z.string().trim().min(1, 'Invalid id');

const nameSchema = z
  .string({ message: 'Name is required' })
  .trim()
  .min(2, 'Name must be at least 2 characters')
  .max(100, 'Name must be at most 100 characters');

const descriptionSchema = z
  .string()
  .trim()
  .max(500, 'Description must be at most 500 characters')
  .nullable()
  .optional();

const employeeIdsSchema = z
  .array(idSchema, { invalid_type_error: 'employeeIds must be an array' })
  .max(200, 'Too many employees at once');

// POST /departments
//  - managerId:   optional, an existing employee id (auto-added as a member)
//  - employeeIds: optional, existing employee ids to move into the department
export const createDepartmentSchema = z.object({
  name: nameSchema,
  description: descriptionSchema,
  managerId: idSchema.optional(),
  employeeIds: employeeIdsSchema.optional(),
});

// POST /departments/:id/employees
export const addDepartmentEmployeesSchema = z.object({
  employeeIds: employeeIdsSchema.min(1, 'Provide at least one employee id'),
});

// PATCH/PUT /departments/:id
// managerId: employee id to assign, or null to remove the manager
export const updateDepartmentSchema = z
  .object({
    name: nameSchema.optional(),
    description: descriptionSchema,
    managerId: idSchema.nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

// :id route param
export const departmentIdParamSchema = z.object({
  id: idSchema,
});

// GET /departments?search=
export const listDepartmentsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
});
