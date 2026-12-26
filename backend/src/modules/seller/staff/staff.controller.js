import { createSellerSchema } from "../staff/staff.validation.js";
import { createSeller } from "../staff/staff.service.js";
import { processEmailOutbox } from "../../../jobs/email.worker.js";

export async function createSellerHandler(req, res, next) {
  try {
    const parsed = createSellerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Validation failed", errors: parsed.error.issues });
    }
    const data = await createSeller(parsed.data, { user: req.user, scope: req.scope });
    processEmailOutbox()
    res.status(201).json({ message: "Seller invited", data });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ message: err.message });
    next(err);
  }
}