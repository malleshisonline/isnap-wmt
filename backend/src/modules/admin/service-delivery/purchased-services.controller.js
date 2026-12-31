import { handle } from "../master-data/catalogue.shared.js";
import * as purchased from "./purchased-services.service.js";
import { createDueTasks, setRegularEmployee } from "./repeating-tasks.service.js";

const accessOf = (req) => ({ user: req.user, scope: req.scope });

export const list = handle(async (req, res) => {
  res.json(await purchased.listPurchased(req.validated.query, accessOf(req)));
});

export const get = handle(async (req, res) => {
  res.json({ service: await purchased.getPurchased(req.params.id, accessOf(req)) });
});

export const preview = handle(async (req, res) => {
  res.json({ preview: await purchased.previewTasks(req.params.id, req.validated.query.startDate, accessOf(req)) });
});

export const generate = handle(async (req, res) => {
  const { deliveryId } = await purchased.generateTasks(req.params.id, req.validated.body.startDate, accessOf(req));
  await createDueTasks({ deliveryId }); // repeating tasks that are due today
  const service = await purchased.getPurchased(req.params.id, accessOf(req));
  res.status(201).json({ message: "Tasks generated.", service });
});

export const setEmployee = handle(async (req, res) => {
  const { id, scheduleId } = req.params;
  const service = await setRegularEmployee(id, scheduleId, req.validated.body.employeeId, accessOf(req));
  res.json({ message: "Regular employee saved.", service });
});
