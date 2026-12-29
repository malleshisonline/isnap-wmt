// Razorpay calls this directly, so it works even when the seller has closed the browser.
import { prisma } from "../../../config/db.js";
import { handleCaptured, handleFailed, handleRefunded } from "./payment.service.js";
import { isValidWebhook } from "./razorpay.client.js";

const HANDLERS = {
  "payment.captured": ({ payment }) => handleCaptured(payment.entity),
  "payment.failed": ({ payment }) => handleFailed(payment.entity),
  "refund.processed": ({ payment, refund }) => handleRefunded(payment.entity, refund.entity),
};

// req.body is a Buffer here (see app.js). Any 5xx makes Razorpay send the event again later.
export async function razorpayWebhook(req, res) {
  const id = req.get("x-razorpay-event-id");
  if (!id || !Buffer.isBuffer(req.body) || !isValidWebhook(req.body, req.get("x-razorpay-signature"))) {
    return res.status(400).json({ message: "Invalid webhook" });
  }

  const { event: type, payload } = JSON.parse(req.body.toString("utf8"));
  const handler = HANDLERS[type];
  if (!handler) return res.json({ received: true });

  const event = await prisma.paymentWebhookEvent.upsert({
    where: { id },
    update: {},
    create: { id, type, payload },
  });
  if (!event.processedAt) {
    try {
      await handler(payload);
    } catch (err) {
      // 409: the payment does not match our record (already logged). Sending it again cannot help.
      if (err.statusCode !== 409) throw err;
    }
    await prisma.paymentWebhookEvent.update({ where: { id }, data: { processedAt: new Date() } });
  }
  res.json({ received: true });
}
