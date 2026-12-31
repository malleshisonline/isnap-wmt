// In-app notifications, shared by every module. To add one, call notify() from the module's service.
import { prisma } from "../../../config/db.js";
import ApiError from "../../../utils/ApiError.js";

const LATEST = 8;

/**
 * items: one or many { userId, type, title, body, path, dedupeKey }
 *   path:      page to open, without the role, e.g. "leads" or "bills"
 *   dedupeKey: set it in jobs, so a repeated run can't notify twice
 * Pass the transaction client as `db`, so the notification is saved together with the change.
 */
export async function notify(items, db = prisma) {
  const data = [items].flat();
  if (!data.length) return 0;
  const { count } = await db.notification.createMany({ data, skipDuplicates: true });
  return count;
}

const select = { id: true, type: true, title: true, body: true, path: true, readAt: true, createdAt: true };
const newestFirst = [{ createdAt: "desc" }, { id: "desc" }];

const countUnread = (userId) => prisma.notification.count({ where: { userId, readAt: null } });

export async function listLatest(userId) {
  const [items, unreadCount] = await Promise.all([
    prisma.notification.findMany({ where: { userId }, select, orderBy: newestFirst, take: LATEST }),
    countUnread(userId),
  ]);
  return { items, unreadCount };
}

export async function listNotifications(userId, { page, pageSize, unread }) {
  const where = { userId, ...(unread && { readAt: null }) };
  const [data, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({ where, select, orderBy: newestFirst, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.notification.count({ where }),
    countUnread(userId),
  ]);
  return { data, page, pageSize, total, unreadCount };
}

export async function markRead(userId, id) {
  const own = { id, userId }; // someone else's notification is simply not found
  const { count } = await prisma.notification.updateMany({ where: { ...own, readAt: null }, data: { readAt: new Date() } });
  if (!count && !(await prisma.notification.count({ where: own }))) throw new ApiError(404, "Notification not found");
}

export const markAllRead = (userId) =>
  prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
