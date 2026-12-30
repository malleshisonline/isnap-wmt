// Numbers and short lists for the leads dashboard, limited to the leads the user may see.
import { prisma } from "../../../config/db.js";
import { leadInclude, leadScope } from "./lead.service.js";

const DAY_MS = 86_400_000;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const TREND_DAYS = 7;
const LIST_SIZE = 5;

const istDay = (date) => Math.floor((date.getTime() + IST_OFFSET_MS) / DAY_MS);

export async function getLeadSummary(access, now = new Date()) {
  const scope = leadScope(access);
  const firstDay = istDay(now) - (TREND_DAYS - 1);
  const since = new Date(firstDay * DAY_MS - IST_OFFSET_MS); // midnight IST

  // One number per day, oldest first, today last.
  const perDay = (dates) => {
    const days = Array(TREND_DAYS).fill(0);
    for (const date of dates) {
      const index = istDay(date) - firstDay;
      if (index >= 0 && index < TREND_DAYS) days[index] += 1;
    }
    return days;
  };

  const open = { status: { in: ["NEW", "CONTACTED"] } };
  const [groups, created, contacts, closed, newest, lastContacted, upcoming, overdueCount] = await Promise.all([
    prisma.lead.groupBy({ by: ["status"], where: scope, _count: { _all: true } }),
    prisma.lead.findMany({ where: { AND: [scope, { createdAt: { gte: since } }] }, select: { createdAt: true } }),
    prisma.leadFollowUp.findMany({
      where: { lead: scope, createdAt: { gte: since } },
      select: { leadId: true, createdAt: true },
    }),
    prisma.lead.findMany({
      where: { AND: [scope, { status: { in: ["WON", "LOST"] }, statusChangedAt: { gte: since } }] },
      select: { status: true, statusChangedAt: true },
    }),
    prisma.lead.findMany({ where: scope, include: leadInclude, orderBy: { createdAt: "desc" }, take: LIST_SIZE }),
    prisma.leadFollowUp.findMany({
      where: { lead: scope },
      distinct: ["leadId"],
      orderBy: { createdAt: "desc" },
      take: LIST_SIZE,
      select: { createdAt: true, lead: { include: leadInclude } },
    }),
    // Oldest date first, so overdue follow-ups come before the coming ones.
    prisma.lead.findMany({
      where: { AND: [scope, open, { followUpAt: { not: null } }] },
      include: leadInclude,
      orderBy: { followUpAt: "asc" },
      take: LIST_SIZE,
    }),
    prisma.lead.count({ where: { AND: [scope, open, { followUpAt: { lt: now } }] } }),
  ]);

  const counts = { TOTAL: 0, NEW: 0, CONTACTED: 0, WON: 0, LOST: 0 };
  for (const { status, _count } of groups) {
    counts[status] = _count._all;
    counts.TOTAL += _count._all;
  }

  // A lead contacted twice on one day counts once for that day.
  const contactDays = new Map(contacts.map((c) => [`${c.leadId}:${istDay(c.createdAt)}`, c.createdAt]));
  const closedAs = (status) => closed.filter((l) => l.status === status).map((l) => l.statusChangedAt);

  // The latest activity of a lead is its last follow-up, or its creation when it has none.
  // The top five overall are always among the five newest and the five last contacted.
  const recent = new Map(newest.map((lead) => [lead.id, { ...lead, lastActivityAt: lead.createdAt }]));
  for (const { createdAt, lead } of lastContacted) recent.set(lead.id, { ...lead, lastActivityAt: createdAt });

  return {
    counts,
    trends: {
      TOTAL: perDay(created.map((l) => l.createdAt)),
      CONTACTED: perDay([...contactDays.values()]),
      WON: perDay(closedAs("WON")),
      LOST: perDay(closedAs("LOST")),
    },
    recent: [...recent.values()]
      .sort((a, b) => b.lastActivityAt - a.lastActivityAt)
      .slice(0, LIST_SIZE),
    upcoming,
    overdueCount,
  };
}
