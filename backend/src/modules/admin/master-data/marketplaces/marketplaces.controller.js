import * as service from "./marketplaces.service.js";
import { MARKETPLACE_TYPES } from "./marketplaces.validation.js";
import { handle } from "../catalogue.shared.js";

export const create = handle(async (req, res) => {
  const marketplace = await service.createMarketplace(req.validated.body);
  res.status(201).json({ message: "Marketplace created.", marketplace });
});

export const list = handle(async (req, res) => {
  res.json(await service.listMarketplaces(req.validated.query));
});

export const options = handle(async (req, res) => {
  res.json({ marketplaces: await service.listMarketplaceOptions() });
});

export const types = (req, res) => res.json({ types: MARKETPLACE_TYPES });

export const get = handle(async (req, res) => {
  res.json({ marketplace: await service.getMarketplaceById(req.params.id) });
});

export const update = handle(async (req, res) => {
  const marketplace = await service.updateMarketplace(req.params.id, req.validated.body);
  res.json({ message: "Marketplace updated.", marketplace });
});

export const updateStatus = handle(async (req, res) => {
  const marketplace = await service.updateMarketplace(req.params.id, req.validated.body);
  res.json({ message: "Marketplace status updated.", marketplace });
});

export const remove = handle(async (req, res) => {
  await service.deleteMarketplace(req.params.id);
  res.json({ message: "Marketplace deleted." });
});
