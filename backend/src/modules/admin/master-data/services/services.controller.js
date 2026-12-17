import * as serviceService from "./services.service.js";

const handleError = (error, res, next) => {
  if (error.status) {
    return res.status(error.status).json({ message: error.message });
  }

  if (error.code === "P2002") {
    return res.status(409).json({
      message: "A service with this name or code already exists.",
    });
  }

  if (error.code === "P2003") {
    return res.status(409).json({
      message: "This service is still referenced elsewhere. Deactivate it instead.",
    });
  }

  return next(error);
};

export const createService = async (req, res, next) => {
  try {
    const service = await serviceService.createService(req.validated.body);
    return res.status(201).json({ message: "Service created.", service });
  } catch (error) {
    handleError(error, res, next);
  }
};

export const listServices = async (req, res, next) => {
  try {
    const data = await serviceService.listServices(req.validated.query);
    return res.json(data);
  } catch (error) {
    handleError(error, res, next);
  }
};

export const listServiceOptions = async (req, res, next) => {
  try {
    const services = await serviceService.listServiceOptions();
    return res.json({ services });
  } catch (error) {
    handleError(error, res, next);
  }
};

export const getService = async (req, res, next) => {
  try {
    const service = await serviceService.getServiceById(req.params.id);
    return res.json({ service });
  } catch (error) {
    handleError(error, res, next);
  }
};

export const updateService = async (req, res, next) => {
  try {
    const service = await serviceService.updateService(
      req.params.id,
      req.validated.body,
    );
    return res.json({ message: "Service updated.", service });
  } catch (error) {
    handleError(error, res, next);
  }
};

export const updateServiceStatus = async (req, res, next) => {
  try {
    const result = await serviceService.updateServiceStatus(
      req.params.id,
      req.validated.body.status,
    );
    return res.json({ message: "Service status updated.", ...result });
  } catch (error) {
    handleError(error, res, next);
  }
};

export const deleteService = async (req, res, next) => {
  try {
    await serviceService.deleteService(req.params.id);
    return res.json({ message: "Service deleted." });
  } catch (error) {
    handleError(error, res, next);
  }
};