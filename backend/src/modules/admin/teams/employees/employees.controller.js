import {
    createEmployeeService,
    getAllEmployeesService,
    getEmployeeByIdService,
    updateEmployeeService,
    updateEmployeeStatusService,
} from './employees.service.js';

// `access` = who is asking and with which scope (set by requirePermission).
const accessOf = (req) => ({ user: req.user, scope: req.scope });

export const createEmployee = async (req, res, next) => {
    try {
        const employee = await createEmployeeService(req.validated?.body ?? req.body, accessOf(req));
        res.status(201).json({
            success: true,
            message: 'Employee created successfully. An invite has been sent to their email.',
            data: employee,
        });
    } catch (err) {
        next(err);
    }
};

export const getAllEmployees = async (req, res, next) => {
    try {
        const result = await getAllEmployeesService(req.validated?.query ?? req.query, accessOf(req));
        res.status(200).json({
            success: true,
            message: 'Employees fetched successfully',
            data: result.employees,
            pagination: result.pagination,
        });
    } catch (err) {
        next(err);
    }
};

export const getEmployeeById = async (req, res, next) => {
    try {
        const employee = await getEmployeeByIdService(req.params.id, accessOf(req));
        res.status(200).json({
            success: true,
            message: 'Employee fetched successfully',
            data: employee,
        });
    } catch (err) {
        next(err);
    }
};

export const updateEmployee = async (req, res, next) => {
    try {
        const employee = await updateEmployeeService(
            req.params.id,
            req.validated?.body ?? req.body,
            accessOf(req)
        );
        res.status(200).json({
            success: true,
            message: 'Employee updated successfully',
            data: employee,
        });
    } catch (err) {
        next(err);
    }
};

export const updateEmployeeStatus = async (req, res, next) => {
    try {
        const employee = await updateEmployeeStatusService(
            req.params.id,
            (req.validated?.body ?? req.body).status,
            accessOf(req)
        );
        res.status(200).json({
            success: true,
            message: 'Employee status updated successfully',
            data: employee,
        });
    } catch (err) {
        next(err);
    }
};