import * as service from "./plans.service.js";
import { handle } from "../catalogue.shared.js";

// Mounted at POST /services/:id/plans
export const create = handle(async (req, res) => {
  const plan = await service.createPlan(req.params.id, req.validated.body);
  res.status(201).json({ message: "Pricing plan created.", plan });
});

export const update = handle(async (req, res) => {
  const plan = await service.updatePlan(req.params.id, req.validated.body);
  res.json({ message: "Pricing plan updated.", plan });
});

export const updateStatus = handle(async (req, res) => {
  const plan = await service.updatePlanStatus(req.params.id, req.validated.body.status);
  res.json({ message: "Pricing plan status updated.", plan });
});
