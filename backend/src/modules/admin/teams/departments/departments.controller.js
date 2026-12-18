import {
    createDepartmentService,
    getAllDepartmentsService,
    getDepartmentByIdService,
    updateDepartmentService,
    deleteDepartmentService,
} from "./departments.service.js";
const createDepartment = async (req, res, next) => {
    try {
        const department = await createDepartmentService(req.validated.body);

        return res.status(201).json({ message: "Department created successfully.", department });
    } catch (error) {
        next(error);
    }
};
const getAllDepartments = async (req, res, next) => {
    try {
        const departments = await getAllDepartmentsService(req.validated.query);

        return res.status(200).json({
            message: "Departments retrieved successfully.",
            count: departments.length,
            departments,
        });
    } catch (error) {
        next(error);
    }
};
const getDepartmentById = async (req, res, next) => {
    try {
        const department = await getDepartmentByIdService(req.validated.params.id);

        return res.status(200).json({ message: "Department retrieved successfully.", department });
    } catch (error) {
        next(error);
    }
};
const updateDepartment = async (req, res, next) => {
    try {
        const department = await updateDepartmentService(
            req.validated.params.id,
            req.validated.body,
        );

        return res.status(200).json({ message: "Department updated successfully.", department });
    } catch (error) {
        next(error);
    }
};
const deleteDepartment = async (req, res, next) => {
    try {
        const deletedDepartment = await deleteDepartmentService(req.validated.params.id);

        return res.status(200).json({
            message: "Department deleted successfully.",
            department: deletedDepartment,
        });
    } catch (error) {
        next(error);
    }
};

export {
    createDepartment,
    getAllDepartments,
    getDepartmentById,
    updateDepartment,
    deleteDepartment,
};