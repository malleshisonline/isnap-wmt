import { businessSchema, emailSchema, tokenSchema, servicesSchema } from "./onboarding.validation.js";
import * as service from "./onboarding.service.js";
import { exchangeToken, requestNewLink } from "./onboarding.service.js";
import { processEmailOutbox } from "../../../jobs/email.worker.js"; // adjust to your path
import { uploadFileService } from "../../admin/uploads/uploads.service.js";
import { listStateOptions } from "../../admin/master-data/states/states.service.js";

export async function startSession(req, res, next) {
  try {
    const parsed = tokenSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: "Invalid link" });

    const { onboardingId, status } = await exchangeToken(parsed.data.token);

    // New session with no userId, so it cannot reach logged-in routes
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.onboardingId = onboardingId;
      res.json({ data: { status } });
    });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ message: err.message });
    next(err);
  }
}

export async function requestLink(req, res, next) {
  try {
    const parsed = emailSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: "Enter a valid email" });

    await requestNewLink(parsed.data.email);
    processEmailOutbox(); // no await
    res.json({ message: "If an onboarding is pending, a new link has been sent" });
  } catch (err) {
    next(err);
  }
}

export function getMe(req, res) {
  const { status, sellerProfile } = req.onboarding;
  const { combinedMonthlySales, user, ...sellerView } = sellerProfile;
  // The login email can differ from the contact email in the profile
  res.json({ data: { status, loginEmail: user.email, profile: sellerView } });
}

export async function uploadBusinessLogo(req, res, next) {
  try {
    const data = await uploadFileService({ type: "business-logo", file: req.file });
    res.status(201).json({
      success: true,
      message: "File uploaded successfully",
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function listStates(req, res, next) {
  try {
    res.json({ data: { states: await listStateOptions() } });
  } catch (err) {
    next(err);
  }
}

export async function saveBusiness(req, res, next) {
  try {
    const parsed = businessSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Validation failed", errors: parsed.error.issues });
    }
    const data = await service.saveBusiness(req.onboarding, parsed.data);
    res.json({ data });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ message: err.message });
    next(err);
  }
}

export async function listServices(req, res, next) {
  try {
    res.json({ data: await service.listServices(req.onboarding) });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ message: err.message });
    next(err);
  }
}

export async function saveServices(req, res, next) {
  try {
    const parsed = servicesSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Validation failed", errors: parsed.error.issues });
    }
    const data = await service.saveServices(req.onboarding, parsed.data.selections);
    res.json({ data });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ message: err.message });
    next(err);
  }
}