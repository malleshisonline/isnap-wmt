import { handle } from "../catalogue.shared.js";
import * as templates from "./task-templates.service.js";

const accessOf = (req) => ({ user: req.user, scope: req.scope });

export const list = handle(async (req, res) => {
  res.json({ services: await templates.listTemplates(accessOf(req)) });
});

export const get = handle(async (req, res) => {
  res.json({ service: await templates.getTemplate(req.params.id, accessOf(req)) });
});

export const createTask = handle(async (req, res) => {
  const task = await templates.createTask(req.params.id, req.validated.body, accessOf(req));
  res.status(201).json({ message: "Task added to the template.", task });
});

export const updateTask = handle(async (req, res) => {
  const task = await templates.updateTask(req.params.id, req.validated.body, accessOf(req));
  res.json({ message: "Template task saved.", task });
});

export const updateTaskStatus = handle(async (req, res) => {
  const task = await templates.updateTaskStatus(req.params.id, req.validated.body.status, accessOf(req));
  res.json({ message: "Template task status updated.", task });
});

export const removeTemplate = handle(async (req, res) => {
  await templates.deleteTemplate(req.params.id, accessOf(req));
  res.json({ message: "Task template deleted." });
});

export const removeTask = handle(async (req, res) => {
  await templates.deleteTask(req.params.id, accessOf(req));
  res.json({ message: "Task deleted from the template." });
});
