// Demo data for presentations: staff, master data, and leads, sellers and tasks at every stage.
// For an empty local database only. Uses the app's own services where possible, so the records
// look exactly like real ones. Sends no emails, uploads nothing and makes no real payments.
//
//   npm run db:seed:demo
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import { prisma } from "../src/config/db.js";
import { env } from "../src/config/env.js";
import * as templates from "../src/modules/admin/master-data/task-templates/task-templates.service.js";
import { generateTasks } from "../src/modules/admin/service-delivery/purchased-services.service.js";
import { createDueTasks, setRegularEmployee } from "../src/modules/admin/service-delivery/repeating-tasks.service.js";
import { isWorkingDay } from "../src/modules/admin/service-delivery/working-days.js";
import * as work from "../src/modules/admin/tasks/tasks.service.js";
import { addDays, addMonths, toBillingDay } from "../src/modules/seller/bills/bill.dates.js";
import { linesFor } from "../src/modules/seller/bills/billing.service.js";
import { getAgreement } from "../src/modules/seller/onboarding/agreement.service.js";
import { saveServices } from "../src/modules/seller/onboarding/onboarding.service.js";
import { setPassword } from "../src/modules/seller/onboarding/password.service.js";
import { markCaptured } from "../src/modules/seller/onboarding/payment.service.js";
import { seedAccessControl } from "./seed-access.js";

const PASSWORD = "Password@123"; // same as the other seeds
const DAY_MS = 24 * 60 * 60 * 1000;
const now = new Date();
const today = toBillingDay(now);
const daysAgo = (days) => new Date(now.getTime() - days * DAY_MS);
// A time of day in India, `days` from today
const istTime = (days, hour) => new Date(addDays(today, days).getTime() + (hour - 5.5) * 60 * 60 * 1000);
const workingDayAgo = (days) => {
  let day = addDays(today, -days);
  while (!isWorkingDay(day)) day = addDays(day, -1);
  return day;
};

// ---- Staff ----

const DEPARTMENTS = [
  // The name must start with "Sales": only managers of such a department create sellers
  { key: "sales", name: "Sales", description: "Leads, follow-ups and seller onboarding" },
  // seed-catalog.js links the services to these two
  { key: "catalog", name: "Catalog", description: "Brand launch and catalogue listing" },
  { key: "kam", name: "KAM", description: "Key account management" },
  { key: "hr", name: "HR", description: "Team members and hiring" },
];

const STAFF = [
  ["admin", "Admin", "admin@isnap.local", "ADMIN"],
  ["salesManager", "Ravi Kumar", "sales.manager@isnap.local", "MANAGER", "sales", "SAL-MGR-001"],
  ["kiran", "Kiran Rao", "sales.employee1@isnap.local", "EMPLOYEE", "sales", "SAL-001"],
  ["anjali", "Anjali Gupta", "sales.employee2@isnap.local", "EMPLOYEE", "sales", "SAL-002"],
  ["catalogManager", "Priya Nair", "catalog.manager@isnap.local", "MANAGER", "catalog", "CAT-MGR-001"],
  ["arjun", "Arjun Mehta", "catalog.employee1@isnap.local", "EMPLOYEE", "catalog", "CAT-001"],
  ["sneha", "Sneha Iyer", "catalog.employee2@isnap.local", "EMPLOYEE", "catalog", "CAT-002"],
  ["rohit", "Rohit Verma", "catalog.employee3@isnap.local", "EMPLOYEE", "catalog", "CAT-003"],
  ["kamManager", "Vikram Singh", "kam.manager@isnap.local", "MANAGER", "kam", "KAM-MGR-001"],
  ["divya", "Divya Menon", "kam.employee1@isnap.local", "EMPLOYEE", "kam", "KAM-001"],
  ["farhan", "Farhan Ali", "kam.employee2@isnap.local", "EMPLOYEE", "kam", "KAM-002"],
  ["hr", "Meera Joshi", "hr@isnap.local", "EMPLOYEE", "hr", "HR-001"],
];

const staff = {}; // { user, employee, access } by key

async function seedStaff(passwordHash) {
  const departments = {};
  for (const { key, ...data } of DEPARTMENTS) {
    departments[key] = await prisma.department.upsert({ where: { name: data.name }, update: data, create: data });
  }

  // Shows a custom role: an employee who can manage team members of every department
  const permissions = await prisma.permission.findMany({ where: { module: "teams" } });
  const hrRole = await prisma.appRole.create({
    data: {
      name: "HR",
      description: "Manages team members in every department",
      accountType: "EMPLOYEE",
      permissions: { create: permissions.map(({ id }) => ({ permissionId: id, scope: "ALL" })) },
    },
  });

  for (const [index, [key, name, email, role, department, employeeCode]] of STAFF.entries()) {
    const { employee, ...user } = await prisma.user.create({
      data: {
        name, email, role, passwordHash,
        accountStatus: "ACTIVE",
        emailVerifiedAt: now,
        ...(key === "hr" && { appRoleId: hrRole.id }),
        ...(department && {
          employee: {
            create: {
              employeeCode,
              designation: role === "MANAGER" ? "Manager" : "Employee",
              mobileNumber: `90000001${String(index).padStart(2, "0")}`,
              departmentId: departments[department].id,
            },
          },
        }),
      },
      include: { employee: true },
    });
    if (role === "MANAGER") {
      await prisma.department.update({ where: { id: employee.departmentId }, data: { managerId: employee.id } });
    }
    const scope = { ADMIN: "ALL", MANAGER: "DEPARTMENT", EMPLOYEE: "OWN" }[role];
    staff[key] = {
      user, employee,
      access: { user: { id: user.id, role, employeeId: employee?.id ?? null, departmentId: employee?.departmentId ?? null }, scope },
    };
  }
}

// ---- Master data ----

const STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh",
  "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha",
  "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir",
  "Ladakh", "Lakshadweep", "Puducherry",
];
const CATEGORIES = [
  "Fashion and Apparel", "Footwear", "Beauty and Personal Care", "Grocery and Gourmet", "Home and Kitchen",
  "Electronics and Accessories", "Toys and Baby Products", "Health and Wellness",
];

// [title, instructions, scope, working days, priority, repeat]
const TEMPLATES = {
  BRAND_LAUNCH: { by: "catalogManager", tasks: [
    ["Business and category assessment", "Review the products, margins and best categories for launch.", "PER_SERVICE", 2, "HIGH"],
    ["Register the seller account", "Create the account and complete the marketplace registration form.", "PER_MARKETPLACE", 4, "HIGH"],
    ["Apply for brand registry", "Submit the trademark and brand details for approval.", "PER_SERVICE", 8, "MEDIUM"],
    ["Set up shipping, returns and tax", "Configure pickup address, courier, return rules and GST settings.", "PER_MARKETPLACE", 10, "MEDIUM"],
    ["Account health check before go-live", "Check every setting and confirm the account is ready to sell.", "PER_MARKETPLACE", 12, "HIGH"],
  ] },
  CATALOGUE_LIVE: { by: "catalogManager", tasks: [
    ["Category and keyword research", "Find the best category and search terms for each product.", "PER_SERVICE", 2, "MEDIUM"],
    ["Write titles, bullet points and descriptions", "Follow the marketplace style guide.", "PER_MARKETPLACE", 5, "HIGH"],
    ["Prepare product images", "Resize and format the images to marketplace rules.", "PER_MARKETPLACE", 6, "MEDIUM"],
    ["Upload listings and quality check", "Upload the sheet, fix errors and confirm every SKU is live.", "PER_MARKETPLACE", 8, "HIGH"],
  ] },
  KEY_ACCOUNT_MGMT: { by: "kamManager", tasks: [
    ["Account kick-off call", "Introduce the team and agree on goals and reporting.", "PER_SERVICE", 2, "HIGH"],
    ["Daily order and stock check", "Check new orders, cancellations and low stock.", "PER_MARKETPLACE", 0, "HIGH", { repeat: "DAILY" }],
    ["Advertising review", "Review spend, ACoS and keywords, then adjust the bids.", "PER_SERVICE", 1, "MEDIUM", { repeat: "WEEKLY", weekDays: [1, 4] }],
    ["Monthly performance report", "Share sales, returns, ratings and next month's plan.", "PER_SERVICE", 3, "HIGH", { repeat: "MONTHLY", monthDay: 1 }],
  ] },
};

async function seedMasterData() {
  await prisma.state.createMany({ data: STATES.map((name) => ({ name })) });
  await prisma.category.createMany({ data: CATEGORIES.map((name) => ({ name })) });

  for (const [serviceCode, { by, tasks }] of Object.entries(TEMPLATES)) {
    const { id } = await prisma.service.findUniqueOrThrow({ where: { serviceCode } });
    for (const [index, [title, instructions, scope, dueDays, priority, repeat]] of tasks.entries()) {
      await templates.createTask(id, {
        title, instructions, scope, dueDays, priority, sortOrder: index + 1,
        marketplaceIds: [], repeat: "NONE", weekDays: [], monthDay: null, ...repeat,
      }, staff[by].access);
    }
  }
}

// ---- History: the services always write "now", so new rows are moved to the day they should show ----

const DATED = {
  user: ["createdAt"],
  sellerProfile: ["createdAt", "contractedAt"],
  sellerOnboarding: ["createdAt", "completedAt", "lastActivityAt"],
  onboardingEvent: ["createdAt"],
  serviceOrder: ["createdAt", "confirmedAt"],
  agreement: ["createdAt", "signedAt"],
  payment: ["createdAt", "capturedAt"],
  serviceDelivery: ["createdAt"],
  task: ["createdAt", "completedAt"],
  taskAssignment: ["assignedAt", "respondedAt", "endedAt"],
  taskActivity: ["createdAt"],
  notification: ["createdAt"],
  auditLog: ["createdAt"],
};

async function at(when, step) {
  const start = new Date();
  const result = await step();
  const shift = start - when;
  for (const [model, fields] of Object.entries(DATED)) {
    for (const field of fields) {
      const rows = await prisma[model].findMany({ where: { [field]: { gte: start } }, select: { id: true, [field]: true } });
      for (const row of rows) {
        await prisma[model].update({ where: { id: row.id }, data: { [field]: new Date(row[field] - shift) } });
      }
    }
  }
  return result;
}

// ---- Leads ----

// contacts: [days ago, mode, outcome, notes, next date, next mode]. The last one decides the lead's state.
async function addLead({ name, business, type, phone, email, source, owner, created, contacts = [], status, lostReason, details, ...rest }) {
  const last = contacts.at(-1);
  const followUp = last?.[2] === "FOLLOW_UP_REQUIRED";
  const state = status ?? (last ? "CONTACTED" : "NEW");
  return prisma.lead.create({
    data: {
      customerName: name, businessName: business, businessType: type, phone, email, source, details, lostReason,
      status: state,
      contactOutcome: last?.[2],
      ...(followUp && { followUpAt: last[4], followUpMode: last[5] }),
      ...(state !== "NEW" && { statusChangedAt: daysAgo(state === "CONTACTED" ? contacts[0][0] : last[0]) }),
      assignedToId: owner && staff[owner].employee.id,
      createdById: staff.salesManager.user.id,
      createdAt: daysAgo(created),
      followUps: {
        create: contacts.map(([days, mode, outcome, notes, nextFollowUpAt, nextMode]) => ({
          mode, outcome, notes, nextFollowUpAt, nextMode,
          createdById: staff[owner].user.id,
          createdAt: daysAgo(days),
        })),
      },
      ...rest,
    },
  });
}

async function seedLeads() {
  const leads = [
    { name: "Suresh Reddy", business: "Reddy Pickles", type: "Food", phone: "9000000201", email: "suresh@reddypickles.demo.local", source: "WEBSITE", created: 0.1, details: "Wants to sell homemade pickles on Amazon and BigBasket." },
    { name: "Fatima Khan", business: "Noor Jewels", type: "Jewellery", phone: "9000000202", email: "fatima@noorjewels.demo.local", source: "SOCIAL_MEDIA", created: 0.3 },
    { name: "Harish Patel", business: "Patel Home Decor", type: "Home Decor", phone: "9000000203", email: "harish@pateldecor.demo.local", source: "REFERRAL", referredBy: "SK Fashions", owner: "kiran", created: 1, followUpAt: istTime(1, 11), followUpMode: "CALL" },
    { name: "Deepa Krishnan", business: "Little Steps", type: "Kids Wear", phone: "9000000204", email: "deepa@littlesteps.demo.local", source: "EVENT", owner: "anjali", created: 2 },
    {
      name: "Manoj Agarwal", business: "Agarwal Electronics", type: "Electronics", phone: "9000000205", email: "manoj@agarwalelectronics.demo.local", source: "COLD_CALL", owner: "kiran", created: 5,
      contacts: [
        [4, "CALL", "FOLLOW_UP_REQUIRED", "Sells offline in 3 stores. Asked for the price list.", daysAgo(2), "CALL"],
        [2, "CALL", "FOLLOW_UP_REQUIRED", "Price list shared. Wants to discuss it with his partner.", istTime(1, 15), "MEETING"],
      ],
    },
    {
      name: "Lakshmi Narayan", business: "Lakshmi Silks", type: "Fashion", phone: "9000000206", email: "lakshmi@lakshmisilks.demo.local", source: "WEBSITE", owner: "kiran", created: 6,
      contacts: [[3, "CALL", "FOLLOW_UP_REQUIRED", "Interested in Myntra and AJIO. Busy with a wedding order.", istTime(-1, 16), "CALL"]],
    },
    {
      name: "Imran Sheikh", business: "FitFuel Nutrition", type: "Health", phone: "9000000207", email: "imran@fitfuel.demo.local", source: "SOCIAL_MEDIA", owner: "anjali", created: 4,
      contacts: [[1, "MEETING", "INTERESTED", "Demo done. Likes the KAM subscription and will confirm this week."]],
    },
    {
      name: "George Thomas", business: "Kerala Crafts", type: "Handicrafts", phone: "9000000208", email: "george@keralacrafts.demo.local", source: "OTHER", owner: "anjali", created: 9, status: "LOST", lostReason: "Budget is too low this year",
      contacts: [[5, "CALL", "NOT_INTERESTED", "Can't invest before next season."]],
    },
    // Ready to be turned into a seller live
    {
      name: "Pooja Shah", business: "Shah Organics", type: "Beauty", phone: "9000000209", email: "pooja@shahorganics.demo.local", source: "REFERRAL", referredBy: "GlowCare", owner: "kiran", created: 8, status: "WON",
      contacts: [
        [6, "CALL", "FOLLOW_UP_REQUIRED", "Wants to launch 25 skincare products.", daysAgo(1), "MEETING"],
        [1, "MEETING", "INTERESTED", "Agreed to Brand Launch and Catalogue. Ready to start."],
      ],
    },
  ];
  for (const lead of leads) await addLead(lead);
}

// ---- Sellers ----

const SELLERS = {
  sk: {
    name: "Sanjay Kapoor", email: "seller@isnap.local", owner: "kiran", phone: "9000000301",
    business: { businessName: "SK Fashions", businessType: "Fashion", spocName: "Neha Kapoor", spocMobileNumber: "9000000302", address: "Plot 42, HITEC City", state: "Telangana", city: "Hyderabad", pincode: "500081", gstNumber: "36AAACS1234F1Z5", panNumber: "AAACS1234F" },
    services: {
      BRAND_LAUNCH: ["STANDARD", { AMAZON_IN: null, FLIPKART: null, MYNTRA: null }],
      CATALOGUE_LIVE: ["STANDARD", { AMAZON_IN: 40, FLIPKART: 40, MYNTRA: 25 }],
      KEY_ACCOUNT_MGMT: ["SUBSCRIPTION", { AMAZON_IN: null, FLIPKART: null }],
    },
  },
  deccan: {
    name: "Ananya Sharma", email: "seller2@isnap.local", owner: "anjali", phone: "9000000303",
    business: { businessName: "Deccan Spices", businessType: "Food", spocName: "Varun Sharma", spocMobileNumber: "9000000304", address: "12 Begum Bazaar", state: "Telangana", city: "Hyderabad", pincode: "500012", gstNumber: "36AAACD5678G1Z3", panNumber: "AAACD5678G" },
    services: {
      BRAND_LAUNCH: ["STANDARD", { AMAZON_IN: null, JIOMART: null }],
      CATALOGUE_LIVE: ["STANDARD", { AMAZON_IN: 20, JIOMART: 20 }],
    },
  },
  glow: {
    name: "Ritu Malhotra", email: "seller3@isnap.local", owner: "anjali", phone: "9000000305",
    business: { businessName: "GlowCare", businessType: "Beauty", spocName: "Ritu Malhotra", spocMobileNumber: "9000000305", address: "88 Linking Road, Bandra West", state: "Maharashtra", city: "Mumbai", pincode: "400050", gstNumber: "27AAACG4321H1Z8", panNumber: "AAACG4321H" },
    services: { KEY_ACCOUNT_MGMT: ["COMMISSION", { NYKAA: null, AMAZON_IN: null }] },
  },
  urban: {
    name: "Karan Bedi", email: "seller4@isnap.local", owner: "kiran", phone: "9000000306",
    business: { businessName: "Urban Threads", businessType: "Fashion", spocName: "Karan Bedi", spocMobileNumber: "9000000306", address: "5 Commercial Street", state: "Karnataka", city: "Bengaluru", pincode: "560001", gstNumber: "29AAACU8765J1Z2", panNumber: "AAACU8765J" },
    services: { BRAND_LAUNCH: ["STANDARD", { MYNTRA: null, AJIO: null }] },
  },
};

const onboardingOf = (id) =>
  prisma.sellerOnboarding.findUniqueOrThrow({ where: { id }, include: { sellerProfile: { include: { user: { select: { email: true } } } } } });

// Same records as the Add Seller form, without the invitation email
async function inviteSeller({ name, email, owner, phone, business }, leadDays) {
  const lead = await addLead({
    name, business: business.businessName, type: business.businessType, phone, email, owner, source: "WEBSITE", created: leadDays + 6, status: "WON",
    contacts: [
      [leadDays + 4, "CALL", "FOLLOW_UP_REQUIRED", "Explained our services and shared the price list.", daysAgo(leadDays + 1), "MEETING"],
      [leadDays + 1, "MEETING", "INTERESTED", "Agreed on the services. Ready to start."],
    ],
  });
  const manager = staff.salesManager;
  const { sellerProfile } = await prisma.user.create({
    data: {
      name, email, role: "SELLER", emailVerifiedAt: new Date(),
      sellerProfile: {
        create: {
          ...business, sellerName: name, mobileNumber: phone, contactEmail: email, managerId: manager.employee.id, leadId: lead.id,
          onboarding: { create: { createdById: manager.user.id, status: "SERVICE_SELECTION", events: { create: { toStatus: "INVITED", actorId: manager.user.id } } } },
        },
      },
    },
    include: { sellerProfile: { include: { onboarding: true } } },
  });
  const onboardingId = sellerProfile.onboarding.id;
  for (const [fromStatus, toStatus] of [["INVITED", "BUSINESS_INFO"], ["BUSINESS_INFO", "SERVICE_SELECTION"]]) {
    await prisma.onboardingEvent.create({ data: { onboardingId, fromStatus, toStatus } });
  }
  return onboardingId;
}

async function chooseServices(onboardingId, services) {
  const selections = [];
  for (const [serviceCode, [planCode, places]] of Object.entries(services)) {
    const service = await prisma.service.findUniqueOrThrow({ where: { serviceCode }, include: { pricingPlans: true } });
    const marketplaces = await prisma.marketplace.findMany({ where: { code: { in: Object.keys(places) } } });
    selections.push({
      serviceId: service.id,
      pricingPlanId: service.pricingPlans.find((plan) => plan.code === planCode).id,
      marketplaces: marketplaces.map(({ id, code }) => ({ marketplaceId: id, ...(places[code] && { skuCount: places[code] }) })),
    });
  }
  await saveServices(await onboardingOf(onboardingId), selections);
}

// The result of signing with an emailed code. signAgreement() itself needs the code and uploads the PDF.
async function signAndPay(onboardingId, signerName, key) {
  const agreement = await getAgreement(await onboardingOf(onboardingId));
  const signedAt = new Date();
  await prisma.$transaction(async (tx) => {
    const { orderId, onboarding } = await tx.agreement.update({
      where: { id: agreement.id },
      data: { status: "SIGNED", signedAt, signatureMethod: "OTP", signerName, signerIp: "127.0.0.1", userAgent: "Demo data" },
      include: { onboarding: true },
    });
    await tx.serviceOrder.update({ where: { id: orderId }, data: { status: "AGREED" } });
    await tx.sellerProfile.update({ where: { id: onboarding.sellerProfileId }, data: { isContracted: true, contractedAt: signedAt } });
    await tx.sellerOnboarding.update({ where: { id: onboardingId }, data: { status: "PAYMENT_PENDING" } });
    await tx.onboardingEvent.create({ data: { onboardingId, fromStatus: "AGREEMENT_PENDING", toStatus: "PAYMENT_PENDING" } });
  });
  const payment = await prisma.payment.create({
    data: { agreementId: agreement.id, activeKey: agreement.id, amount: agreement.totalAmount, gatewayOrderId: `order_demo_${key}` },
  });
  await markCaptured(payment.id, { id: `pay_demo_${key}`, amount: agreement.totalAmount });
  await setPassword(await onboardingOf(onboardingId), PASSWORD);
}

async function completeSeller(key, days) {
  const seller = SELLERS[key];
  return at(daysAgo(days), async () => {
    const id = await inviteSeller(seller, days);
    await chooseServices(id, seller.services);
    await signAndPay(id, seller.name, key);
  });
}

// Month 1 paid, month 2 due. The reminder emails are recorded as sent, so the billing job never
// writes to these made-up addresses.
async function seedBills(email) {
  const order = await prisma.serviceOrder.findFirstOrThrow({
    where: { sellerProfile: { user: { email } } },
    include: { items: { include: { charges: true } }, agreements: true, sellerProfile: { include: { onboarding: true } } },
  });
  const start = toBillingDay(order.sellerProfile.onboarding.completedAt);
  const total = (lines, field) => Number(lines.reduce((sum, line) => sum + line[field], 0n));

  for (const number of [1, 2]) {
    const lines = linesFor(order.items, number);
    const [amount, gstAmount] = [total(lines, "amount"), total(lines, "gstAmount")];
    const periodStart = addMonths(start, number - 1);
    const paidAt = number === 1 ? new Date(periodStart.getTime() + 3 * DAY_MS) : null;
    const bill = await prisma.monthlyBill.create({
      data: {
        sellerProfileId: order.sellerProfileId, orderId: order.id, number, periodStart,
        periodEnd: addDays(addMonths(start, number), -1), dueDate: addDays(periodStart, 7),
        amount, gstAmount, totalAmount: amount + gstAmount, status: paidAt ? "PAID" : "DUE", paidAt, createdAt: periodStart,
      },
    });
    if (paidAt) {
      await prisma.payment.create({
        data: {
          agreementId: order.agreements[0].id, billId: bill.id, activeKey: bill.id, amount: bill.totalAmount, status: "CAPTURED",
          gatewayOrderId: "order_demo_bill1", gatewayPaymentId: "pay_demo_bill1", capturedAt: paidAt, createdAt: paidAt,
        },
      });
      continue;
    }
    const overdue = Array.from({ length: 60 }, (_, day) => `overdue:${addDays(bill.dueDate, day + 1).toISOString().slice(0, 10)}`);
    await prisma.emailOutbox.createMany({
      data: [...["issued", "soon", "due"], ...overdue, `admin:${staff.admin.user.id}`].map((stage) => ({
        to: email, template: "BILL_REMINDER", data: { billId: bill.id, demo: true }, dedupeKey: `bill:${bill.id}:${stage}`, sentAt: now,
      })),
    });
  }
}

// ---- Tasks ----

const itemOf = (email, serviceCode) =>
  prisma.serviceOrderItem.findFirstOrThrow({ where: { service: { serviceCode }, order: { sellerProfile: { user: { email } } } } });

const MANAGER = { BRAND_LAUNCH: "catalogManager", CATALOGUE_LIVE: "catalogManager", KEY_ACCOUNT_MGMT: "kamManager" };

async function generate(sellerKey, serviceCode, days) {
  const { id } = await itemOf(SELLERS[sellerKey].email, serviceCode);
  await at(daysAgo(days), () => generateTasks(id, workingDayAgo(days), staff[MANAGER[serviceCode]].access));
  return id;
}

// steps: [action, days ago, employee or text]
async function play(itemId, title, marketplaceCode, manager, steps) {
  const task = await prisma.task.findFirstOrThrow({
    where: {
      title, delivery: { orderItemId: itemId },
      ...(marketplaceCode && { orderItemMarketplace: { marketplace: { code: marketplaceCode } } }),
    },
  });
  let who;
  for (const [action, days, value, progress] of steps) {
    if (action === "assign") who = staff[value].access;
    const run = {
      assign: () => work.assignTasks({ taskIds: [task.id], employeeId: who.user.employeeId }, staff[manager].access),
      accept: () => work.acceptTask(task.id, who),
      reject: () => work.rejectTask(task.id, value, who),
      start: () => work.startTask(task.id, who),
      progress: () => work.updateProgress(task.id, { progress, note: value }, who),
      comment: () => work.addComment(task.id, value, who),
      complete: () => work.completeTask(task.id, value, who),
    }[action];
    await at(daysAgo(days), run);
  }
}

const done = (who, from, to, note) => [["assign", from, who], ["accept", from - 0.1], ["start", from - 0.2], ["complete", to, note]];

async function seedTasks() {
  const launch = await generate("sk", "BRAND_LAUNCH", 12);
  const launchTask = (title, place, steps) => play(launch, title, place, "catalogManager", steps);
  await launchTask("Business and category assessment", null, done("arjun", 11, 10, "Ethnic wear and kurtis are the best fit."));
  await launchTask("Register the seller account", "AMAZON_IN", done("arjun", 10, 8, "Account approved."));
  await launchTask("Register the seller account", "FLIPKART", done("sneha", 10, 7.5, "Account approved."));
  await launchTask("Register the seller account", "MYNTRA", [
    ["assign", 4, "rohit"], ["accept", 3.8], ["start", 3.5],
    ["progress", 1, "Form submitted. Waiting for the marketplace to approve.", 60],
    ["comment", 0.2, "Called Myntra support, approval expected in two days."],
  ]);
  await launchTask("Apply for brand registry", null, [["assign", 3, "arjun"], ["accept", 2.8]]);
  await launchTask("Set up shipping, returns and tax", "AMAZON_IN", [
    ["assign", 2, "sneha"], ["accept", 1.8], ["start", 1.5], ["progress", 0.5, "Shipping done, tax settings next.", 50],
  ]);
  await launchTask("Set up shipping, returns and tax", "FLIPKART", [["assign", 1, "sneha"], ["reject", 0.8, "Already working on the Amazon setup this week"]]);
  await launchTask("Set up shipping, returns and tax", "MYNTRA", [["assign", 0.3, "rohit"]]);

  const catalogue = await generate("sk", "CATALOGUE_LIVE", 4);
  const catalogueTask = (title, place, steps) => play(catalogue, title, place, "catalogManager", steps);
  await catalogueTask("Category and keyword research", null, done("sneha", 4, 2.5, "Keyword sheet shared with the team."));
  await catalogueTask("Write titles, bullet points and descriptions", "AMAZON_IN", [
    ["assign", 2, "arjun"], ["accept", 1.9], ["start", 1.5], ["progress", 0.4, "28 of 40 products written.", 70],
  ]);
  await catalogueTask("Write titles, bullet points and descriptions", "FLIPKART", [["assign", 0.2, "arjun"]]);

  // Repeating work: the daily job assigns it to the regular employee
  for (const [seller, employee, days] of [["sk", "divya", 3], ["glow", "farhan", 2]]) {
    const item = await generate(seller, "KEY_ACCOUNT_MGMT", days);
    await play(item, "Account kick-off call", null, "kamManager", done(employee, days - 0.2, days - 1, "Goals and weekly reporting agreed."));
    const { id: deliveryId } = await prisma.serviceDelivery.findUniqueOrThrow({ where: { orderItemId: item } });
    for (const { id } of await prisma.taskSchedule.findMany({ where: { deliveryId } })) {
      await setRegularEmployee(item, id, staff[employee].employee.id, staff.kamManager.access);
    }
    await createDueTasks({ deliveryId });
  }
}

// ---- Run ----

async function assertSafe() {
  const { hostname } = new URL(env.databaseUrl);
  if (env.nodeEnv === "production" || !["localhost", "127.0.0.1"].includes(hostname)) {
    throw new Error("Demo data has accounts with a known password. It only runs on a local database.");
  }
  if (await prisma.user.count()) throw new Error("This database already has users. Demo data needs an empty database, nothing was changed.");
}

async function main() {
  await assertSafe();
  await seedAccessControl(prisma);
  await seedStaff(await bcrypt.hash(PASSWORD, 10));
  execFileSync(process.execPath, [fileURLToPath(new URL("./seed-catalog.js", import.meta.url))], { stdio: "inherit" });
  await seedMasterData();
  await seedLeads();

  await completeSeller("sk", 33);
  await seedBills(SELLERS.sk.email);
  await completeSeller("glow", 5);
  await completeSeller("deccan", 1);
  // Chose services, but has not signed yet
  await at(daysAgo(0.5), async () => chooseServices(await inviteSeller(SELLERS.urban, 2), SELLERS.urban.services));
  await seedTasks();

  // Old notifications were read, today's are new
  await prisma.notification.updateMany({ where: { createdAt: { lt: daysAgo(1) } }, data: { readAt: now } });

  console.table([
    ...STAFF.map(([, name, email, role, department]) => ({ name, email, role, department: department ?? "-" })),
    ...["sk", "deccan", "glow"].map((key) => ({ name: SELLERS[key].business.businessName, email: SELLERS[key].email, role: "SELLER", department: "-" })),
  ]);
  console.log(`Password for every account: ${PASSWORD}\nRestart the backend now: it keeps roles and permissions in memory.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
