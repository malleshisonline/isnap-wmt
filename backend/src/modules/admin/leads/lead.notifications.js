// Everything the leads module tells people through the bell.
import { prisma } from "../../../config/db.js";
import { istDate, istDateTime, istDayRange, istHour, START_HOUR_IST } from "../../../utils/ist.js";
import { notify } from "../../shared/notifications/notifications.service.js";

const HOUR_MS = 60 * 60 * 1000;
const SOON_MS = HOUR_MS;
const MISSED_AFTER_MS = HOUR_MS; // time to make the call and log it
const MISSED_LOOKBACK_MS = 24 * HOUR_MS; // older ones are counted in the morning message

export async function notifyAssigned(tx, { userId, leads, actorId }) {
  if (!leads.length || userId === actorId) return;
  await notify({
    userId,
    type: "LEAD_ASSIGNED",
    title: leads.length === 1 ? "New lead assigned to you" : `${leads.length} leads assigned to you`,
    body: leads.length === 1 ? `${leads[0].customerName} is waiting for your first contact.` : "Open Leads to start contacting them.",
    path: "leads",
  }, tx);
}

// Tells the managers of the department the lead belongs to, which is its owner's department.
export async function notifyWon(tx, { lead, actorId }) {
  if (!lead.assignedTo?.department) return;
  const managers = await tx.user.findMany({
    where: {
      role: "MANAGER",
      accountStatus: "ACTIVE",
      id: { not: actorId },
      employee: { departmentId: lead.assignedTo.department.id },
    },
    select: { id: true },
  });
  await notify(managers.map(({ id }) => ({
    userId: id,
    type: "LEAD_WON",
    title: `Lead won: ${lead.customerName}`,
    body: `Handled by ${lead.assignedTo.user.name}. You can now create the seller account.`,
    path: "leads/won",
  })), tx);
}

const countText = (count, text) => `${count} ${text}${count === 1 ? "" : "s"}`;

/**
 * Follow-up reminders for the lead owner: about an hour before, once when missed, and a summary
 * each morning. Safe to run as often as you like. `filter` limits the leads (used by tests).
 */
export async function runFollowUpReminders(now = new Date(), filter = {}) {
  const today = istDayRange(now);
  const leads = await prisma.lead.findMany({
    where: {
      AND: [filter],
      status: { in: ["NEW", "CONTACTED"] },
      followUpAt: { lt: new Date(Math.max(today.end.getTime(), now.getTime() + SOON_MS + 1)) },
      assignedTo: { user: { accountStatus: "ACTIVE" } },
    },
    select: { id: true, customerName: true, followUpAt: true, assignedTo: { select: { userId: true } } },
  });

  const items = [];
  const days = new Map();
  for (const { id, customerName, followUpAt, assignedTo: { userId } } of leads) {
    const wait = followUpAt - now;
    // The date and the owner are in the key: a new date or a new owner gets a new reminder
    const add = (kind, title) => items.push({
      userId,
      type: `FOLLOW_UP_${kind}`,
      title,
      body: `Planned for ${istDateTime(followUpAt)}.`,
      path: "leads",
      dedupeKey: `follow-up:${kind}:${id}:${followUpAt.getTime()}:${userId}`,
    });
    if (wait > 0 && wait <= SOON_MS) add("SOON", `Follow-up soon: ${customerName}`);
    if (wait <= -MISSED_AFTER_MS && wait > -MISSED_LOOKBACK_MS) add("MISSED", `Follow-up missed: ${customerName}`);

    const day = days.get(userId) ?? { today: 0, overdue: 0 };
    if (followUpAt < today.start) day.overdue += 1;
    else if (followUpAt < today.end) day.today += 1;
    days.set(userId, day);
  }

  if (istHour(now) >= START_HOUR_IST) {
    for (const [userId, day] of days) {
      if (!day.today && !day.overdue) continue;
      items.push({
        userId,
        type: "FOLLOW_UP_TODAY",
        title: day.today ? `${countText(day.today, "follow-up")} planned for today` : `${countText(day.overdue, "overdue follow-up")}`,
        body: day.today && day.overdue ? `You also have ${countText(day.overdue, "overdue follow-up")}.` : "Open Leads to see them.",
        path: "leads",
        dedupeKey: `follow-up:DAY:${userId}:${istDate(now)}`,
      });
    }
  }
  return notify(items);
}
