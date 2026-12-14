import * as stateService from "./states.service.js";

const handleError = (error, res, next) => {
  if (error.status) {
    return res.status(error.status).json({ message: error.message });
  }

  if (error.code === "P2002") {
    return res
      .status(409)
      .json({ message: "A state with this name already exists." });
  }

  return next(error);
};

export const createState = async (req, res, next) => {
  try {
    const state = await stateService.createState(req.validated.body);
    return res.status(201).json({ message: "State created.", state });
  } catch (error) {
    handleError(error, res, next);
  }
};

export const listStates = async (req, res, next) => {
  try {
    const data = await stateService.listStates(req.validated.query);
    return res.json(data);
  } catch (error) {
    handleError(error, res, next);
  }
};

export const listStateOptions = async (req, res, next) => {
  try {
    const states = await stateService.listStateOptions();
    return res.json({ states });
  } catch (error) {
    handleError(error, res, next);
  }
};

export const getState = async (req, res, next) => {
  try {
    const state = await stateService.getStateById(req.params.id);
    return res.json({ state });
  } catch (error) {
    handleError(error, res, next);
  }
};

export const updateState = async (req, res, next) => {
  try {
    const state = await stateService.updateState(
      req.params.id,
      req.validated.body,
    );
    return res.json({ message: "State updated.", state });
  } catch (error) {
    handleError(error, res, next);
  }
};

export const updateStateStatus = async (req, res, next) => {
  try {
    const result = await stateService.updateStateStatus(
      req.params.id,
      req.validated.body.status,
    );
    return res.json({ message: "State status updated.", ...result });
  } catch (error) {
    handleError(error, res, next);
  }
};

export const deleteState = async (req, res, next) => {
  try {
    await stateService.deleteState(req.params.id);
    return res.json({ message: "State deleted." });
  } catch (error) {
    handleError(error, res, next);
  }
};