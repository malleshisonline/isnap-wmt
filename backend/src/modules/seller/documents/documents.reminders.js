// Reminds sellers once a day until all their documents are uploaded. Safe to run as often as you like.
import { prisma } from "../../../config/db.js";
import { istDate, istHour, START_HOUR_IST } from "../../../utils/ist.js";
import { notify } from "../../shared/notifications/notifications.service.js";
import { DOCUMENT_TYPES } from "./documents.config.js";
import { NEEDS_DOCUMENTS } from "./documents.service.js";

const TYPE = "DOCUMENTS_PENDING";

export async function remindMissingDocuments(now = new Date(), filter = {}) {
  if (istHour(now) < START_HOUR_IST) return 0;
  const profiles = await prisma.sellerProfile.findMany({
    where: { AND: [filter, NEEDS_DOCUMENTS], user: { accountStatus: "ACTIVE" } },
    select: { userId: true, documents: { select: { type: true } }, bankAccount: { select: { id: true } } },
  });

  const items = profiles.flatMap(({ userId, documents, bankAccount }) => {
    // The bank step needs both the file and the typed details
    const done = documents.filter(({ type }) => type !== "BANK_PROOF" || bankAccount).length;
    const missing = DOCUMENT_TYPES.length - done;
    if (!missing) return [];
    return [{
      userId,
      type: TYPE,
      title: "Upload your business documents",
      body: `${missing} of ${DOCUMENT_TYPES.length} still pending. We need them to launch your business.`,
      path: "documents",
      dedupeKey: `documents:${userId}:${istDate(now)}`,
    }];
  });
  const count = await notify(items);
  // Only today's reminder stays unread, so they don't pile up day after day
  if (count) {
    await prisma.notification.updateMany({
      where: { type: TYPE, readAt: null, userId: { in: items.map((item) => item.userId) }, dedupeKey: { notIn: items.map((item) => item.dedupeKey) } },
      data: { readAt: now },
    });
  }
  return count;
}
