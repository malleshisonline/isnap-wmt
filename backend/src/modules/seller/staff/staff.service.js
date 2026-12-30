import { prisma } from "../../../config/db.js"; // adjust to your path
import { SALES_DEPARTMENT } from "../../../config/salesDepartment.js";
import { scopeFor } from "../../../core/scope.js";


export class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const isSalesManager = (employee) => {
  const department = employee?.department?.name?.trim().toUpperCase();
  const salesDepartment = SALES_DEPARTMENT.toUpperCase();

  return (
    employee?.user.role === "MANAGER" &&
    employee.user.accountStatus === "ACTIVE" &&
    Boolean(salesDepartment) &&
    department?.startsWith(salesDepartment)
  );
};

const withRelations = { user: true, department: true };

export async function createSeller(input, access) {
  const { user: actor, scope } = access;
  if (actor.role !== "ADMIN") {
    const me = await prisma.employee.findUnique({ where: { userId: actor.id }, include: withRelations });
    if (!isSalesManager(me)) throw new AppError(403, "Not allowed to create sellers");
    if (me.id !== input.managerId) throw new AppError(403, "You can only assign yourself");
  }

  const manager = await prisma.employee.findUnique({ where: { id: input.managerId }, include: withRelations });
  
  if (!isSalesManager(manager)) throw new AppError(400, "Select an active Sales Manager");

  try {
    return await prisma.$transaction(async (tx) => {
      const lead = await tx.lead.findFirst({
        where: {
          id: input.leadId,
          status: "WON",
          contactOutcome: "INTERESTED",
          seller: { is: null },
          ...scopeFor(actor, scope, {
            ownerField: "assignedToId",
            departmentField: "assignedTo.departmentId",
          }),
        },
        select: { id: true },
      });
      if (!lead) {
        throw new AppError(400, "Select an unlinked Won lead that you can access");
      }

      if (await tx.user.findUnique({ where: { email: input.email } })) {
        throw new AppError(409, "A user with this email already exists");
      }

      const user = await tx.user.create({
        data: { name: input.sellerName, email: input.email, role: "SELLER" },
      });

      const profile = await tx.sellerProfile.create({
        data: {
          userId: user.id,
          sellerName: input.sellerName,
          mobileNumber: input.mobileNumber,
          contactEmail: input.contactEmail ?? input.email,
          managerId: input.managerId,
          leadId: input.leadId,
        },
      });

      const onboarding = await tx.sellerOnboarding.create({
        data: {
          sellerProfileId: profile.id,
          createdById: actor.id,
          events: { create: { toStatus: "INVITED", actorId: actor.id } },
        },
      });

      await tx.emailOutbox.create({
        data: { to: input.email, template: "SELLER_INVITE", data: { userId: user.id } },
      });
      return { sellerProfileId: profile.id, onboardingId: onboarding.id, status: onboarding.status };
    });
  } catch (err) {
    console.log("actor:", actor);
    console.log("prisma error:", err.code, err.meta);
    if (err.code === "P2002") throw new AppError(409, "This email or lead is already in use");
    throw err;
  }
}