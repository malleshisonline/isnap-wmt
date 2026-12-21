import { prisma } from '../config/db.js';

// Pass the transaction client so the audit row commits or rolls back with the change.
export const writeAudit = (client, { actorId, action, entity, entityId, before, after }) =>
  (client ?? prisma).auditLog.create({
    data: {
      actorId: actorId ?? null,
      action,
      entity,
      entityId: entityId ?? null,
      before: before ?? undefined,
      after: after ?? undefined,
    },
  });
