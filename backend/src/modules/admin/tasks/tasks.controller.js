import { handle } from "../master-data/catalogue.shared.js";
import * as tasks from "./tasks.service.js";

const accessOf = (req) => ({ user: req.user, scope: req.scope });

// For actions that answer with the updated task
const action = (message, run) =>
  handle(async (req, res) => {
    res.json({ message, task: await run(req.params.id, req.validated?.body ?? {}, accessOf(req)) });
  });

export const list = handle(async (req, res) => {
  res.json(await tasks.listTasks(req.validated.query, accessOf(req)));
});

export const get = handle(async (req, res) => {
  res.json({ task: await tasks.getTask(req.params.id, accessOf(req)) });
});

export const documentLink = handle(async (req, res) => {
  const { params, query } = req.validated;
  res.set("Cache-Control", "no-store");
  res.json({ data: await tasks.getTaskDocumentLink(req.params.id, params.type, query.download, accessOf(req)) });
});

export const productLink = handle(async (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ data: await tasks.getTaskProductLink(req.params.id, req.params.submissionId, accessOf(req)) });
});

export const bankAccount = handle(async (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ data: await tasks.getTaskBankAccount(req.params.id, accessOf(req)) });
});

export const assignees = handle(async (req, res) => {
  res.json({ employees: await tasks.listAssignees(req.validated.query.departmentId, accessOf(req)) });
});

export const assign = handle(async (req, res) => {
  const { assigned } = await tasks.assignTasks(req.validated.body, accessOf(req));
  res.json({ message: `${assigned} task(s) assigned.`, assigned });
});

// Mounted under /purchased-services/:id/tasks
export const createTask = handle(async (req, res) => {
  const task = await tasks.createManualTask(req.params.id, req.validated.body, accessOf(req));
  res.status(201).json({ message: "Task added.", task });
});

export const reject = handle(async (req, res) => {
  await tasks.rejectTask(req.params.id, req.validated.body.reason, accessOf(req));
  res.json({ message: "Task rejected." });
});

export const cancel = action("Task cancelled.", (id, { reason }, access) => tasks.cancelTask(id, reason, access));
export const accept = action("Task accepted.", (id, _body, access) => tasks.acceptTask(id, access));
export const start = action("Task started.", (id, _body, access) => tasks.startTask(id, access));
export const progress = action("Progress saved.", (id, body, access) => tasks.updateProgress(id, body, access));
export const complete = action("Task completed.", (id, { note }, access) => tasks.completeTask(id, note, access));
export const comment = action("Comment added.", (id, { note }, access) => tasks.addComment(id, note, access));
