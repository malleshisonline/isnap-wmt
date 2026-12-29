import * as serviceService from "./services.service.js";
import { handle } from "../catalogue.shared.js";

export const createService = handle(async (req, res) => {
  const service = await serviceService.createService(req.validated.body);
  res.status(201).json({ message: "Service created.", service });
});

export const listServices = handle(async (req, res) => {
  res.json(await serviceService.listServices(req.validated.query));
});

export const listServiceOptions = handle(async (req, res) => {
  res.json({ services: await serviceService.listServiceOptions() });
});

export const getService = handle(async (req, res) => {
  res.json({ service: await serviceService.getServiceById(req.params.id) });
});

export const updateService = handle(async (req, res) => {
  const service = await serviceService.updateService(req.params.id, req.validated.body);
  res.json({ message: "Service updated.", service });
});

export const updateServiceStatus = handle(async (req, res) => {
  const service = await serviceService.updateServiceStatus(req.params.id, req.validated.body.status);
  res.json({ message: "Service status updated.", service });
});

export const setMarketplaces = handle(async (req, res) => {
  const service = await serviceService.setServiceMarketplaces(req.params.id, req.validated.body);
  res.json({ message: "Marketplaces saved.", service });
});

export const previewPrice = handle(async (req, res) => {
  res.json(await serviceService.previewPrice(req.params.id, req.validated.body));
});

export const deleteService = handle(async (req, res) => {
  await serviceService.deleteService(req.params.id);
  res.json({ message: "Service deleted." });
});
