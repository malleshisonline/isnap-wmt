import * as service from "./service-groups.service.js";
import { handle } from "../catalogue.shared.js";

export const create = handle(async (req, res) => {
  const group = await service.createGroup(req.validated.body);
  res.status(201).json({ message: "Service group created.", group });
});

export const list = handle(async (req, res) => {
  res.json(await service.listGroups(req.validated.query));
});

export const options = handle(async (req, res) => {
  res.json({ groups: await service.listGroupOptions() });
});

export const get = handle(async (req, res) => {
  res.json({ group: await service.getGroupById(req.params.id) });
});

export const update = handle(async (req, res) => {
  const group = await service.updateGroup(req.params.id, req.validated.body);
  res.json({ message: "Service group updated.", group });
});

export const updateStatus = handle(async (req, res) => {
  const group = await service.updateGroup(req.params.id, req.validated.body);
  res.json({ message: "Service group status updated.", group });
});

export const remove = handle(async (req, res) => {
  await service.deleteGroup(req.params.id);
  res.json({ message: "Service group deleted." });
});
