import { signSchema, uploadSignedSchema } from "./onboarding.validation.js";
import * as service from "./agreement.service.js";

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (err) {
    if (err.status) return res.status(err.status).json({ message: err.message });
    next(err);
  }
};

export const getAgreement = handle(async (req, res) => {
  res.json({ data: await service.getAgreement(req.onboarding) });
});

export const sendOtp = handle(async (req, res) => {
  await service.sendOtp(req.onboarding);
  res.json({ message: "Code sent to your email" });
});

export const signAgreement = handle(async (req, res) => {
  const parsed = signSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Validation failed", errors: parsed.error.issues });
  }
  const data = await service.signAgreement(req.onboarding, parsed.data, {
    ip: req.ip,
    userAgent: req.get("user-agent"),
  });
  res.json({ data });
});

// multipart/form-data: the PDF in "file", plus the fields of uploadSignedSchema
export const uploadSignedAgreement = handle(async (req, res) => {
  const parsed = uploadSignedSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Validation failed", errors: parsed.error.issues });
  }
  const data = await service.uploadSignedAgreement(req.onboarding, parsed.data, req.file, {
    ip: req.ip,
    userAgent: req.get("user-agent"),
  });
  res.json({ data });
});

export const downloadAgreement = handle(async (req, res) => {
  const pdf = await service.getAgreementPdf(req.onboarding);
  res.type("application/pdf").attachment("isnap-agreement.pdf");
  res.send(pdf);
});