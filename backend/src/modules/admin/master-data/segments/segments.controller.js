import * as service from "./segments.service.js";
import { handle } from "../catalogue.shared.js";

export const create = handle(async (req, res) => {
  const segment = await service.createSegment(req.validated.body);
  res.status(201).json({ message: "Segment created.", segment });
});

export const list = handle(async (req, res) => {
  res.json(await service.listSegments(req.validated.query));
});

export const options = handle(async (req, res) => {
  res.json({ segments: await service.listSegmentOptions() });
});

export const get = handle(async (req, res) => {
  res.json({ segment: await service.getSegmentById(req.params.id) });
});

export const update = handle(async (req, res) => {
  const segment = await service.updateSegment(req.params.id, req.validated.body);
  res.json({ message: "Segment updated.", segment });
});

export const updateStatus = handle(async (req, res) => {
  const segment = await service.updateSegment(req.params.id, req.validated.body);
  res.json({ message: "Segment status updated.", segment });
});

export const remove = handle(async (req, res) => {
  await service.deleteSegment(req.params.id);
  res.json({ message: "Segment deleted." });
});
