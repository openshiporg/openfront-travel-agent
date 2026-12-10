"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// features/keystone/access.ts
var permissionNames, isSignedIn, permissions, rules;
var init_access = __esm({
  "features/keystone/access.ts"() {
    "use strict";
    permissionNames = ["canSeeOtherPeople", "canEditOtherPeople", "canManagePeople", "canManageRoles", "canAccessDashboard", "canManageOnboarding", "canManagePayments", "canReadPayments", "canIssueRefunds", "canReadAudit", "canManageTrips", "canManageClients", "canManageSuppliers", "canManageCommissions", "canManageDocuments", "canManageTasks", "canManageSettings"];
    isSignedIn = ({ session }) => Boolean(session?.itemId);
    permissions = Object.fromEntries(permissionNames.map((name) => [name, ({ session }) => session?.data.role?.[name] === true]));
    permissions.canManageOrders = permissions.canManagePayments;
    rules = {
      canReadPeople: ({ session }) => !session ? false : session.data.role?.canSeeOtherPeople ? true : { id: { equals: session.itemId } },
      canUpdatePeople: ({ session }) => !session ? false : session.data.role?.canEditOtherPeople ? true : { id: { equals: session.itemId } }
    };
  }
});

// features/keystone/lib/client-profile.ts
function parseProfile(input) {
  const out = { ...EMPTY_PROFILE };
  for (const k of Object.keys(LIMITS)) {
    const v = clean(input?.[k]);
    if (v.length > LIMITS[k]) throw new Error(`${k[0].toUpperCase()}${k.slice(1)} is too long (${LIMITS[k]} characters maximum)`);
    out[k] = v;
  }
  const raw = Array.isArray(input?.celebrations) ? input.celebrations : [];
  if (raw.length > 10) throw new Error("At most 10 celebrations");
  out.celebrations = raw.map((c) => {
    const label = clean(c?.label);
    if (!label || label.length > 80) throw new Error("Each celebration needs a label (80 characters maximum)");
    const date2 = c?.date ? String(c.date).slice(0, 10) : null;
    if (date2 && (!/^\d{4}-\d{2}-\d{2}$/.test(date2) || (/* @__PURE__ */ new Date(`${date2}T12:00:00Z`)).toISOString().slice(0, 10) !== date2)) throw new Error("Celebration date must be a real date");
    return { label, date: date2 };
  });
  return out;
}
function readProfile(stored) {
  try {
    return parseProfile(stored && typeof stored === "object" ? stored : {});
  } catch {
    return { ...EMPTY_PROFILE };
  }
}
function applyLoyalty(stored, program, number) {
  const name = clean(program);
  if (!name) throw new Error("Loyalty program name required");
  if (name.length > LOYALTY_PROGRAM_MAX) throw new Error("Loyalty program name is too long");
  const map = stored && typeof stored === "object" && !Array.isArray(stored) ? { ...stored } : {};
  const n = clean(number);
  if (!n) {
    delete map[name];
    return { map, program: name, action: "removed" };
  }
  if (!LOYALTY_NUMBER_RE.test(n)) throw new Error("Loyalty number must be 3 to 30 letters, digits, spaces or dashes");
  const had = Object.prototype.hasOwnProperty.call(map, name);
  map[name] = n;
  return { map, program: name, action: had ? "updated" : "added" };
}
var EMPTY_PROFILE, LIMITS, clean, LOYALTY_PROGRAM_MAX, LOYALTY_NUMBER_RE, loyaltyPrograms;
var init_client_profile = __esm({
  "features/keystone/lib/client-profile.ts"() {
    "use strict";
    EMPTY_PROFILE = { seat: "", room: "", dietary: "", notes: "", celebrations: [] };
    LIMITS = { seat: 120, room: 120, dietary: 200, notes: 500 };
    clean = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
    LOYALTY_PROGRAM_MAX = 60;
    LOYALTY_NUMBER_RE = /^[A-Za-z0-9][A-Za-z0-9 \-]{2,29}$/;
    loyaltyPrograms = (stored) => stored && typeof stored === "object" && !Array.isArray(stored) ? Object.keys(stored).sort() : [];
  }
});

// features/keystone/lib/passport-check.ts
function passportStatus(expiresAt, trip2, now = /* @__PURE__ */ new Date()) {
  if (!expiresAt) return "missing";
  const exp = new Date(expiresAt);
  if (Number.isNaN(exp.getTime())) return "missing";
  const ret = new Date(trip2.endDate || trip2.startDate || now);
  const ref = Number.isNaN(ret.getTime()) ? now : ret;
  if (exp.getTime() < now.getTime()) return "expired";
  if (exp.getTime() < ref.getTime()) return "expires_before_return";
  if (exp.getTime() < addMonths(ref, PASSPORT_VALIDITY_MONTHS).getTime()) return "short_validity";
  return "valid";
}
function parsePassportExpiry(value, now = /* @__PURE__ */ new Date()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? "").trim());
  if (!m) throw new Error("Passport expiry must be a date");
  const d = /* @__PURE__ */ new Date(`${m[1]}-${m[2]}-${m[3]}T12:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== `${m[1]}-${m[2]}-${m[3]}`) throw new Error("Passport expiry must be a real date");
  if (d.getUTCFullYear() < 1990 || d.getTime() > addMonths(now, 240).getTime()) throw new Error("Passport expiry is out of range");
  return d;
}
var PASSPORT_VALIDITY_MONTHS, addMonths;
var init_passport_check = __esm({
  "features/keystone/lib/passport-check.ts"() {
    "use strict";
    PASSPORT_VALIDITY_MONTHS = 6;
    addMonths = (d, n) => {
      const r = new Date(d.getTime());
      r.setUTCMonth(r.getUTCMonth() + n);
      return r;
    };
  }
});

// features/keystone/lib/insurance-offer.ts
function parseWaiverNote(value) {
  const note = String(value ?? "").replace(/\s+/g, " ").trim();
  if (note.length < DECLINE_NOTE_MIN) throw new Error(`Declined insurance needs a waiver note of at least ${DECLINE_NOTE_MIN} characters`);
  if (note.length > DECLINE_NOTE_MAX) throw new Error(`Waiver note must be ${DECLINE_NOTE_MAX} characters or fewer`);
  return note;
}
function parseDecision(value) {
  if (value === "offered" || value === "accepted" || value === "declined") return value;
  throw new Error("Choose offered, accepted or declined");
}
function currentInsurance(records, travelerId) {
  let best = null;
  for (const r of records) {
    if (r.travelerId !== travelerId) continue;
    if (!best || new Date(r.recordedAt).getTime() >= new Date(best.recordedAt).getTime()) best = r;
  }
  if (!best) return { status: "not_offered", recordedAt: null, waiverNote: null };
  const status = ["offered", "accepted", "declined"].includes(best.decision) ? best.decision : "not_offered";
  return { status, recordedAt: new Date(best.recordedAt).toISOString(), waiverNote: status === "declined" ? best.waiverNote || null : null };
}
var DECLINE_NOTE_MIN, DECLINE_NOTE_MAX;
var init_insurance_offer = __esm({
  "features/keystone/lib/insurance-offer.ts"() {
    "use strict";
    DECLINE_NOTE_MIN = 10;
    DECLINE_NOTE_MAX = 500;
  }
});

// features/keystone/lib/travel-money.ts
function integerMoney(value, allowNegative = false) {
  if (!Number.isSafeInteger(value) || !allowNegative && value < 0) throw new Error("Amount must be integer minor units");
  return value;
}
function commissionCents(sellCents, bps23) {
  integerMoney(sellCents);
  if (!Number.isInteger(bps23) || bps23 < 0 || bps23 > 1e4) throw new Error("Invalid basis points");
  return Number(BigInt(sellCents) * BigInt(bps23) / BigInt(1e4));
}
function advisorSplit(amount, hostBps) {
  const host = commissionCents(amount, hostBps);
  return { hostCents: host, advisorCents: amount - host };
}
function penaltyCents(sellCents, startAt, at2, schedule) {
  const days = (startAt.getTime() - at2.getTime()) / 864e5;
  const applicable = schedule.filter((x) => days <= x.daysBefore).sort((a, b) => a.daysBefore - b.daysBefore)[0];
  return applicable ? commissionCents(sellCents, applicable.penaltyBps) : 0;
}
function fundsAfter(balance, delta) {
  integerMoney(balance);
  integerMoney(delta, true);
  const next = balance + delta;
  integerMoney(next, true);
  if (next < 0) throw new Error("Insufficient trip client funds");
  return next;
}
function supplierRemainder(netCost, paid, amount) {
  [netCost, paid, amount].forEach((x) => integerMoney(x));
  if (amount > netCost - paid) throw new Error("Supplier payment exceeds remaining net cost");
  return netCost - paid - amount;
}
function fundsDelta(kind, amount) {
  integerMoney(amount, true);
  if (kind === "reversal") return amount;
  integerMoney(amount);
  if (kind === "receipt") return amount;
  if (["supplier_payment", "refund_to_client", "transfer_planning_fee"].includes(kind)) return -amount;
  throw new Error("Invalid client funds entry type");
}
function assertTransition(current, next, map = tripTransitions) {
  if (!map[current]?.includes(next)) throw new Error(`Invalid transition ${current} \u2192 ${next}`);
}
function refundableRemaining(paid, refunded, pending = 0) {
  [paid, refunded, pending].forEach((x) => integerMoney(x));
  const remaining = paid - refunded - pending;
  if (remaining < 0) throw new Error("Refunds exceed the amount paid");
  return remaining;
}
function assertRefundAmount(amount, remaining) {
  integerMoney(amount);
  if (amount < 1) throw new Error("Refund amount must be positive");
  if (amount > remaining) throw new Error("Refund exceeds the amount still refundable");
  return remaining - amount;
}
function requiresApproval(amountCents, thresholdCents) {
  integerMoney(amountCents);
  integerMoney(thresholdCents);
  return amountCents > thresholdCents;
}
function overpaymentCents(expected, alreadyAllocated, amount) {
  [expected, alreadyAllocated, amount].forEach((x) => integerMoney(x));
  const over = Math.max(0, alreadyAllocated + amount - expected);
  return Math.min(over, amount);
}
function writeOffRemaining(expected, allocated) {
  [expected, allocated].forEach((x) => integerMoney(x));
  return Math.max(0, expected - allocated);
}
var tripTransitions;
var init_travel_money = __esm({
  "features/keystone/lib/travel-money.ts"() {
    "use strict";
    tripTransitions = { planning: ["proposal_sent", "cancelled"], proposal_sent: ["accepted", "cancelled"], accepted: ["booked", "cancelled"], booked: ["final_payment_due", "cancelled"], final_payment_due: ["paid_in_full", "cancelled"], paid_in_full: ["traveling", "cancelled"], traveling: ["completed", "cancelled"], completed: [], cancelled: [] };
  }
});

// features/keystone/lib/prisma-result.ts
function throwOnKeystonePrismaError(result, operation = "Prisma operation") {
  if (result instanceof Error) throw result;
  if (result === null || typeof result !== "object") return result;
  if ("errors" in result && Array.isArray(result.errors)) {
    throw new Error(`${operation} returned a GraphQL error result`);
  }
  return result;
}
function validatePrismaResult(path, result) {
  throwOnKeystonePrismaError(result, path);
  const operation = path.slice(path.lastIndexOf(".") + 1);
  if (operation === "count") {
    if (!Number.isSafeInteger(result) || result < 0) throw new Error(`${path} returned a malformed count`);
  } else if (["createMany", "updateMany", "deleteMany"].includes(operation)) {
    const count = result?.count;
    if (!Number.isSafeInteger(count) || count < 0) throw new Error(`${path} returned a malformed affected-row count`);
  }
  return result;
}
function guardKeystonePrismaResults(client) {
  const wrap = (value, path) => {
    const cached = guardedClientCache.get(value);
    if (cached) return cached;
    const proxy = new Proxy(value, {
      get(target, property, receiver) {
        const member = Reflect.get(target, property, receiver);
        const name = typeof property === "string" ? property : String(property);
        const memberPath = path ? `${path}.${name}` : name;
        if (typeof member === "function") {
          const operation = member;
          return (...args) => {
            let guardedArgs = args;
            if (memberPath === "$transaction" && typeof args[0] === "function") {
              const callback = args[0];
              guardedArgs = [(transaction) => callback(guardKeystonePrismaResults(transaction)), ...args.slice(1)];
            }
            return Promise.resolve(Reflect.apply(operation, target, guardedArgs)).then((result) => validatePrismaResult(memberPath, result));
          };
        }
        if (member && typeof member === "object" && !(member instanceof Date) && !Array.isArray(member)) {
          return wrap(member, memberPath);
        }
        return member;
      }
    });
    guardedClientCache.set(value, proxy);
    return proxy;
  };
  return wrap(client, "");
}
var guardedClientCache;
var init_prisma_result = __esm({
  "features/keystone/lib/prisma-result.ts"() {
    "use strict";
    guardedClientCache = /* @__PURE__ */ new WeakMap();
  }
});

// features/keystone/utils/idempotency.ts
function normalize(value) {
  if (value === null || value === void 0) return null;
  if (typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("Idempotency request contains a non-finite number");
    return value;
  }
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(normalize);
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).filter(([, entry]) => entry !== void 0).sort(([left], [right]) => left.localeCompare(right)).map(([key, entry]) => [key, normalize(entry)])
    );
  }
  throw new Error(`Unsupported idempotency request value: ${typeof value}`);
}
function canonicalIdempotencyParams(params) {
  return normalize(params);
}
function idempotencyFingerprint(params) {
  return import_node_crypto4.default.createHash("sha256").update(JSON.stringify(canonicalIdempotencyParams(params))).digest("hex");
}
function storedFingerprint(requestParams) {
  const params = requestParams && typeof requestParams === "object" ? { ...requestParams } : {};
  const recorded = typeof params._fingerprint === "string" ? params._fingerprint : null;
  delete params._fingerprint;
  const calculated = idempotencyFingerprint(params);
  if (recorded && recorded !== calculated) {
    throw new Error("Stored idempotency request fingerprint is invalid");
  }
  return calculated;
}
function assertIdempotencyRequest(attempt, request) {
  const method = request.requestMethod || "POST";
  const expectedFingerprint = idempotencyFingerprint(request.requestParams);
  if (attempt.requestMethod !== method || attempt.requestPath !== request.requestPath || storedFingerprint(attempt.requestParams) !== expectedFingerprint) {
    throw new Error("Idempotency key was already used with a different request");
  }
}
async function findIdempotencyAttempt(prisma, request) {
  const key = request.key.trim();
  if (!key) throw new Error("Idempotency key is required");
  const existing = await prisma.idempotencyKey.findUnique({ where: { idempotencyKey: key } });
  if (existing) assertIdempotencyRequest(existing, { ...request, key });
  return existing;
}
async function getOrCreateIdempotencyAttempt(prisma, request) {
  const key = request.key.trim();
  if (!key) throw new Error("Idempotency key is required");
  const normalizedParams = canonicalIdempotencyParams(request.requestParams);
  const data = {
    idempotencyKey: key,
    requestMethod: request.requestMethod || "POST",
    requestPath: request.requestPath,
    requestParams: {
      ...normalizedParams,
      _fingerprint: idempotencyFingerprint(request.requestParams)
    },
    recoveryPoint: "started",
    lockedAt: /* @__PURE__ */ new Date()
  };
  const existing = await findIdempotencyAttempt(prisma, { ...request, key });
  if (existing) return { attempt: existing, replay: true };
  try {
    const attempt = await prisma.idempotencyKey.create({ data });
    return { attempt, replay: false };
  } catch (error) {
    if (error?.code !== "P2002") throw error;
    const raced = await prisma.idempotencyKey.findUnique({ where: { idempotencyKey: key } });
    if (!raced) throw error;
    assertIdempotencyRequest(raced, { ...request, key });
    return { attempt: raced, replay: true };
  }
}
async function updateIdempotencyAttempt(prisma, attemptId, recoveryPoint, responseBody, responseCode) {
  await prisma.idempotencyKey.update({
    where: { id: attemptId },
    data: {
      recoveryPoint,
      responseBody,
      responseCode,
      lockedAt: ["completed", "failed"].includes(recoveryPoint) ? null : /* @__PURE__ */ new Date()
    }
  });
}
var import_node_crypto4;
var init_idempotency = __esm({
  "features/keystone/utils/idempotency.ts"() {
    "use strict";
    import_node_crypto4 = __toESM(require("node:crypto"));
  }
});

// features/keystone/utils/managerApproval.ts
function normalized(input) {
  return canonicalIdempotencyParams({ actionType: input.actionType, targetId: input.targetId, reason: input.reason.trim(), amountCents: input.amountCents ?? null });
}
function canRequest(context, action) {
  const s = { session: context.session };
  return action === "refund_payment" ? permissions.canIssueRefunds(s) : permissions.canManageCommissions(s);
}
async function requestManagerApproval(_root, input, context) {
  const requesterId = context.session?.itemId;
  if (!requesterId || !ACTIONS.includes(input.actionType) || !canRequest(context, input.actionType)) throw new Error("Not authorized to request this approval");
  if (!input.targetId?.trim()) throw new Error("Approval target is required");
  if (!input.reason?.trim()) throw new Error("Approval reason is required");
  if (input.amountCents != null && (!Number.isSafeInteger(input.amountCents) || input.amountCents < 0)) throw new Error("Invalid amount");
  const payload = normalized(input);
  const row = await context.prisma.managerApproval.create({ data: { actionType: input.actionType, targetId: input.targetId.trim(), amountCents: input.amountCents ?? null, reason: input.reason.trim(), requestPayload: payload, requestFingerprint: idempotencyFingerprint(payload), status: "requested", requestedById: requesterId, expiresAt: new Date(Date.now() + APPROVAL_TTL_MS) } });
  return { id: row.id, status: row.status };
}
async function decideManagerApproval(_root, { approvalId, decision }, context) {
  const approverId = context.session?.itemId;
  if (!approverId || !permissions.canManageSettings({ session: context.session })) throw new Error("Not authorized to decide approvals");
  if (!["approved", "rejected"].includes(decision)) throw new Error("Invalid decision");
  return context.prisma.$transaction(async (tx) => {
    const a = await tx.managerApproval.findUnique({ where: { id: approvalId } });
    if (!a) throw new Error("Approval not found");
    if (a.requestedById === approverId) throw new Error("The requester cannot decide their own approval");
    if (a.status !== "requested") throw new Error(`Approval is already ${a.status}`);
    if (new Date(a.expiresAt) <= /* @__PURE__ */ new Date()) throw new Error("Approval has expired");
    const r = await tx.managerApproval.updateMany({ where: { id: a.id, status: "requested", requestedById: { not: approverId } }, data: { status: decision, approvedById: approverId, decidedAt: /* @__PURE__ */ new Date() } });
    if (r.count !== 1) throw new Error("Approval changed concurrently");
    return { id: a.id, status: decision };
  }, { isolationLevel: "Serializable" });
}
async function consumeManagerApproval(tx, input) {
  if (!input.approvalId) throw new Error("Independent manager approval is required");
  if (!input.actorId) throw new Error("Authenticated actor is required");
  const a = await tx.managerApproval.findUnique({ where: { id: input.approvalId } });
  if (!a) throw new Error("Approval not found");
  const fp = idempotencyFingerprint(normalized(input));
  if (a.requestFingerprint !== idempotencyFingerprint(a.requestPayload || {}) || a.requestFingerprint !== fp || a.requestedById !== input.actorId) throw new Error("Approval does not match this request");
  if (!a.approvedById || a.approvedById === input.actorId) throw new Error("Approval must come from a different user");
  if (a.status !== "approved") throw new Error(`Approval is ${a.status}`);
  if (new Date(a.expiresAt) <= /* @__PURE__ */ new Date()) throw new Error("Approval has expired");
  const r = await tx.managerApproval.updateMany({ where: { id: a.id, status: "approved", requestedById: input.actorId, approvedById: { not: input.actorId }, expiresAt: { gt: /* @__PURE__ */ new Date() } }, data: { status: "consumed", consumedAt: /* @__PURE__ */ new Date(), consumedEntityType: input.entityType, consumedEntityId: input.entityId } });
  if (r.count !== 1) throw new Error("Approval was already used or has expired");
  return a;
}
var ACTIONS, APPROVAL_TTL_MS;
var init_managerApproval = __esm({
  "features/keystone/utils/managerApproval.ts"() {
    "use strict";
    init_access();
    init_idempotency();
    ACTIONS = ["refund_payment", "commission_overpayment", "commission_writeoff"];
    APPROVAL_TTL_MS = 60 * 60 * 1e3;
  }
});

// features/keystone/lib/constraint-errors.ts
function chain(error) {
  const out = [];
  let current = error;
  for (let depth = 0; current && depth < 6; depth++) {
    out.push(current);
    current = current.originalError ?? current.cause;
  }
  return out;
}
function constraintRefusal(error) {
  for (const link of chain(error)) {
    const text45 = [
      link?.message,
      typeof link?.meta === "object" ? JSON.stringify(link.meta) : "",
      link?.extensions?.debug?.message ?? "",
      link?.extensions?.prisma?.meta ? JSON.stringify(link.extensions.prisma.meta) : ""
    ].join(" ");
    for (const [name, rule] of Object.entries(CONSTRAINT_MESSAGES)) if (text45.includes(name)) return rule;
    const listed = /Unique constraint failed on the fields: \((.*?)\)(?:\s|$)/.exec(String(link?.message || ""))?.[1]?.match(/`([^`]+)`/g)?.map((field) => field.slice(1, -1));
    const keyed = /Key \((.*?)\)=\(.*\) already exists/.exec(text45)?.[1]?.split(",").map((field) => field.trim().replace(/^"|"$/g, ""));
    const unwrap = (field) => String(field).replace(/^lower\((.*)\)$/, "$1");
    const fields = (link?.code === "P2002" && Array.isArray(link?.meta?.target) ? link.meta.target : listed ?? keyed)?.map(unwrap);
    if (fields?.length) {
      const target = [...fields].map(String).sort().join(",");
      const matches = Object.values(CONSTRAINT_MESSAGES).filter((rule) => rule.fields && [...rule.fields].sort().join(",") === target);
      if (matches.length === 1) return matches[0];
      if (matches.length > 1) return { code: "TRAVEL_DUPLICATE_RECORD", message: "That record already exists. Reload and check before adding it again." };
    }
  }
  return null;
}
var import_graphql, AMOUNT, CURRENCY, TIME, CONSTRAINT_MESSAGES;
var init_constraint_errors = __esm({
  "features/keystone/lib/constraint-errors.ts"() {
    "use strict";
    import_graphql = require("graphql");
    AMOUNT = "TRAVEL_INVALID_AMOUNT";
    CURRENCY = { code: "TRAVEL_INVALID_CURRENCY", message: "Currency must be a three-letter code, such as USD." };
    TIME = "TRAVEL_INVALID_TIME_RANGE";
    CONSTRAINT_MESSAGES = {
      AgencySettings_amounts_valid: { code: AMOUNT, message: "Fees and thresholds can\u2019t be negative, and the host agency split must be between 0% and 100%." },
      Supplier_rates_valid: { code: "TRAVEL_INVALID_RATE", message: "A supplier\u2019s commission must be between 0% and 100%, and payment terms can\u2019t be negative." },
      Inquiry_amounts_valid: { code: AMOUNT, message: "A budget can\u2019t be negative." },
      Inquiry_window_order: { code: TIME, message: "The travel window must end on or after it starts." },
      Trip_amounts_valid: { code: AMOUNT, message: "The planning fee can\u2019t be negative." },
      Trip_date_order: { code: TIME, message: "A trip must end on or after its start date." },
      TripComponent_amounts_valid: { code: AMOUNT, message: "Sell price, net cost, deposit and commission can\u2019t be negative, and the commission rate must be between 0% and 100%." },
      TripComponent_deposit_within_sell: { code: AMOUNT, message: "A deposit can\u2019t be more than the sell price." },
      TripComponent_time_order: { code: TIME, message: "A booking must end on or after it starts." },
      TripComponent_due_order: { code: TIME, message: "The deposit must be due on or before the final payment." },
      ProposalItem_amounts_valid: { code: AMOUNT, message: "A price can\u2019t be negative, and the estimated commission must be between 0% and 100%." },
      Proposal_deposit_valid: { code: "TRAVEL_INVALID_RATE", message: "The deposit must be between 0% and 100%." },
      ClientInvoice_amounts_valid: { code: AMOUNT, message: "Invoice amounts can\u2019t be negative." },
      ClientInvoice_collected_within_total: { code: "TRAVEL_INVOICE_OVERPAID", message: "An invoice can\u2019t collect more than its total." },
      ClientInvoiceLine_amounts_valid: { code: AMOUNT, message: "Invoice line amounts can\u2019t be negative and the quantity must be at least one." },
      PaymentSchedule_amount_valid: { code: AMOUNT, message: "A scheduled payment can\u2019t be negative." },
      CommissionReceipt_amount_valid: { code: AMOUNT, message: "A commission receipt must be a positive amount." },
      CommissionAllocation_amounts_valid: { code: "TRAVEL_INVALID_ALLOCATION", message: "An allocation must be positive, and an overpayment can\u2019t exceed it." },
      SupplierPayment_amount_valid: { code: AMOUNT, message: "A supplier payment must be a positive amount." },
      SupplierPayment_within_net_cost: { code: "TRAVEL_SUPPLIER_OVERPAID", message: "Supplier payments can\u2019t exceed the booking\u2019s net cost." },
      ClientFundsEntry_amount_valid: { code: AMOUNT, message: "A client funds entry can\u2019t be zero." },
      ClientFundsEntry_balance_non_negative: { code: "TRAVEL_FUNDS_OVERDRAWN", message: "A trip\u2019s client funds can\u2019t go below zero. Reload the balance and try again." },
      AdvisorCommissionLedger_amount_valid: { code: AMOUNT, message: "A ledger entry can\u2019t be zero." },
      ManagerApproval_amounts_valid: { code: AMOUNT, message: "An approval amount can\u2019t be negative." },
      ManagerApproval_time_order: { code: TIME, message: "An approval can\u2019t expire before it is requested." },
      Traveler_passport_valid: { code: TIME, message: "A passport can\u2019t expire before the traveler was born." },
      Payment_amounts_valid: { code: AMOUNT, message: "A payment must be positive, and refunds can\u2019t exceed it." },
      Refund_amount_positive: { code: AMOUNT, message: "A refund must be a positive amount." },
      Refund_within_payment: { code: "TRAVEL_REFUND_EXCEEDS_PAYMENT", message: "Refunds can\u2019t exceed what was paid, and must be in the payment\u2019s currency." },
      PaymentCollection_amounts_valid: { code: AMOUNT, message: "Payment collection amounts can\u2019t be negative." },
      PaymentSession_amount_valid: { code: AMOUNT, message: "A payment amount can\u2019t be negative." },
      Trip_currency_code: CURRENCY,
      TripComponent_currency_code: CURRENCY,
      ClientInvoice_currency_code: CURRENCY,
      ClientInvoiceLine_currency_code: CURRENCY,
      PaymentSchedule_currency_code: CURRENCY,
      CommissionReceipt_currency_code: CURRENCY,
      CommissionAllocation_currency_code: CURRENCY,
      SupplierPayment_currency_code: CURRENCY,
      ClientFundsEntry_currency_code: CURRENCY,
      AdvisorCommissionLedger_currency_code: CURRENCY,
      Payment_currency_code: CURRENCY,
      Refund_currency_code: CURRENCY,
      AgencySettings_currency_code: CURRENCY,
      Inquiry_currency_code: CURRENCY,
      ProposalItem_currency_code: CURRENCY,
      PaymentSession_currency_code: CURRENCY,
      PaymentCollection_currency_code: CURRENCY,
      Proposal_trip_version_key: { code: "TRAVEL_DUPLICATE_PROPOSAL", message: "That proposal version already exists. Reload and try again.", fields: ["trip", "version"] },
      Proposal_one_accepted_per_trip: { code: "TRAVEL_DUPLICATE_ACCEPTANCE", message: "A proposal has already been accepted for this trip.", fields: ["trip"] },
      CommissionAllocation_receipt_component_key: { code: "TRAVEL_DUPLICATE_ALLOCATION", message: "That receipt is already allocated to this booking.", fields: ["component", "receipt"] },
      Supplier_name_key: { code: "TRAVEL_DUPLICATE_NAME", message: "A supplier with that name already exists.", fields: ["name"] }
    };
  }
});

// features/keystone/lib/documents.ts
function assertTitleHasNoIdentityData(title) {
  const compact = title.replace(/[\s-]/g, "");
  const looksLikeDate = /\b(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{4}[\/.-]\d{1,2}[\/.-]\d{1,2})\b/.test(title);
  const looksLikeNumber = /\d{6,}/.test(compact) || /\b[A-Z]{1,2}\d{6,9}\b/i.test(title);
  if (looksLikeDate || looksLikeNumber) throw new Error("Titles must not contain passport numbers or birth dates; keep those inside the uploaded file");
}
function validateDocumentUpload(i) {
  const kind = String(i.kind || "");
  if (!DOCUMENT_KINDS.includes(kind)) throw new Error("Choose a document kind");
  const title = String(i.title || "").trim();
  if (!title) throw new Error("Title required");
  if (title.length > 120) throw new Error("Title must be 120 characters or fewer");
  assertTitleHasNoIdentityData(title);
  const mimeType = String(i.mimeType || "").trim().toLowerCase();
  if (!DOCUMENT_MIME_TYPES[mimeType]) throw new Error("This file type is not allowed; use PDF, JPEG, PNG, WebP or plain text");
  const byteSize = Number(i.byteSize);
  if (!Number.isSafeInteger(byteSize) || byteSize < 1 || byteSize > MAX_DOCUMENT_BYTES) throw new Error("File size must be between 1 byte and 25 MB");
  const checksumSha256 = String(i.checksumSha256 || "").trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(checksumSha256)) throw new Error("SHA-256 checksum must be 64 hexadecimal characters");
  return { kind, title, mimeType, byteSize, checksumSha256 };
}
function documentStorageKey(tripId, mimeType) {
  return `trips/${tripId}/documents/${(0, import_node_crypto5.randomBytes)(16).toString("hex")}/file.${DOCUMENT_MIME_TYPES[mimeType]}`;
}
function documentDownloadDisposition(title, mimeType) {
  const ext = DOCUMENT_MIME_TYPES[mimeType] || "bin";
  const base = String(title || "").replace(/[\u0000-\u001f\u007f/\\:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) || "document";
  const name = base.toLowerCase().endsWith(`.${ext}`) ? base : `${base}.${ext}`;
  const ascii = name.normalize("NFKD").replace(/[^\x20-\x7e]/g, "").replace(/["\\%]/g, "").trim() || `document.${ext}`;
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`;
}
var import_node_crypto5, DOCUMENT_MIME_TYPES, DOCUMENT_KINDS, MAX_DOCUMENT_BYTES;
var init_documents = __esm({
  "features/keystone/lib/documents.ts"() {
    "use strict";
    import_node_crypto5 = require("node:crypto");
    DOCUMENT_MIME_TYPES = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "text/plain": "txt" };
    DOCUMENT_KINDS = ["passport", "visa", "insurance", "supplier_confirmation", "signed_terms"];
    MAX_DOCUMENT_BYTES = 25 * 1024 * 1024;
  }
});

// features/keystone/lib/s3-storage.ts
function s3ForcePathStyle(endpoint2) {
  let hostname = "";
  try {
    hostname = endpoint2 ? new URL(endpoint2).hostname : "";
  } catch {
  }
  return !(hostname === "storageapi.dev" || hostname.endsWith(".storageapi.dev"));
}
var init_s3_storage = __esm({
  "features/keystone/lib/s3-storage.ts"() {
    "use strict";
  }
});

// features/integrations/storage/s3.ts
function requiredEnvironment(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required for private document storage`);
  return value;
}
function config() {
  const endpoint2 = new URL(requiredEnvironment("S3_ENDPOINT"));
  if (endpoint2.protocol !== "https:" && !(endpoint2.protocol === "http:" && ["localhost", "127.0.0.1", "::1"].includes(endpoint2.hostname))) {
    throw new Error("S3_ENDPOINT must use HTTPS except for an explicit loopback development endpoint");
  }
  return {
    endpoint: endpoint2,
    bucket: requiredEnvironment("S3_BUCKET_NAME"),
    region: requiredEnvironment("S3_REGION"),
    accessKeyId: requiredEnvironment("S3_ACCESS_KEY_ID"),
    secretAccessKey: requiredEnvironment("S3_SECRET_ACCESS_KEY")
  };
}
function hash(value) {
  return (0, import_node_crypto6.createHash)("sha256").update(value).digest("hex");
}
function hmac(key, value) {
  return (0, import_node_crypto6.createHmac)("sha256", key).update(value).digest();
}
function encode(value) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
}
function timestamp36(date2) {
  return date2.toISOString().replace(/[:-]|\.\d{3}/g, "");
}
function objectUrl(storage, key) {
  const url = new URL(storage.endpoint);
  const prefix = url.pathname.replace(/\/$/, "");
  const objectPath = key.split("/").map(encode).join("/");
  if (s3ForcePathStyle(storage.endpoint.href)) {
    url.pathname = `${prefix}/${encode(storage.bucket)}/${objectPath}`;
  } else {
    url.hostname = `${storage.bucket}.${url.hostname}`;
    url.pathname = `${prefix}/${objectPath}`;
  }
  return url;
}
function signingKey(secret2, date2, region2) {
  return hmac(hmac(hmac(hmac(`AWS4${secret2}`, date2), region2), "s3"), "aws4_request");
}
function assertObjectStorageConfigured() {
  void config();
}
function signObjectRequest(method, metadata, expiresSeconds = 600, now = /* @__PURE__ */ new Date(), responseParams = {}) {
  const storage = config();
  const url = objectUrl(storage, metadata.key);
  const amzDate = timestamp36(now);
  const date2 = amzDate.slice(0, 8);
  const credentialScope = `${date2}/${storage.region}/s3/aws4_request`;
  const headers = method === "PUT" ? {
    "content-type": metadata.contentType,
    "x-amz-checksum-sha256": Buffer.from(metadata.checksumSha256, "hex").toString("base64"),
    "x-amz-meta-sha256": metadata.checksumSha256
  } : method === "HEAD" ? { "x-amz-checksum-mode": "ENABLED" } : {};
  const signedHeaderNames = ["host", ...Object.keys(headers)].sort();
  const canonicalHeaders = signedHeaderNames.map((name) => `${name}:${name === "host" ? url.host : headers[name].trim()}
`).join("");
  const params = new URLSearchParams({
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${storage.accessKeyId}/${credentialScope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(Math.min(Math.max(expiresSeconds, 60), 900)),
    "X-Amz-SignedHeaders": signedHeaderNames.join(";"),
    ...method === "GET" ? responseParams : {}
  });
  const canonicalQuery = [...params.entries()].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([key, value]) => `${encode(key)}=${encode(value)}`).join("&");
  const canonicalRequest = [
    method,
    url.pathname,
    canonicalQuery,
    canonicalHeaders,
    signedHeaderNames.join(";"),
    "UNSIGNED-PAYLOAD"
  ].join("\n");
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, credentialScope, hash(canonicalRequest)].join("\n");
  const signature = (0, import_node_crypto6.createHmac)("sha256", signingKey(storage.secretAccessKey, date2, storage.region)).update(stringToSign).digest("hex");
  url.search = `${canonicalQuery}&X-Amz-Signature=${signature}`;
  return {
    url: url.href,
    headers,
    expiresAt: new Date(now.getTime() + Math.min(Math.max(expiresSeconds, 60), 900) * 1e3).toISOString()
  };
}
async function verifyUploadedObject(metadata) {
  const signed = signObjectRequest("HEAD", metadata, 120);
  const timeout = AbortSignal.timeout(STORAGE_HEAD_TIMEOUT_MS);
  let response;
  try {
    response = await fetch(signed.url, { method: "HEAD", headers: signed.headers, redirect: "error", signal: timeout });
  } catch {
    const message = timeout.aborted ? "Object storage verification timed out. No version was issued; retry after storage is available." : "Object storage could not verify this upload. No version was issued; retry after storage is available.";
    throw new Error(message);
  }
  if (!response.ok) throw new Error("Uploaded object is not available for verification");
  const length = Number(response.headers.get("content-length"));
  const contentType = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  const checksum = response.headers.get("x-amz-meta-sha256")?.trim().toLowerCase();
  const validatedChecksum = response.headers.get("x-amz-checksum-sha256")?.trim();
  const expectedChecksum = Buffer.from(metadata.checksumSha256, "hex").toString("base64");
  if (!Number.isSafeInteger(length) || length !== metadata.byteSize) throw new Error("Uploaded object size does not match the authorized version");
  if (contentType !== metadata.contentType.toLowerCase()) throw new Error("Uploaded object media type does not match the authorized version");
  if (checksum !== metadata.checksumSha256.toLowerCase() || validatedChecksum !== expectedChecksum) {
    throw new Error("Object storage did not validate the authorized SHA-256 checksum");
  }
}
function isObjectStorageConfigured() {
  try {
    config();
    return true;
  } catch {
    return false;
  }
}
var import_node_crypto6, STORAGE_HEAD_TIMEOUT_MS;
var init_s3 = __esm({
  "features/integrations/storage/s3.ts"() {
    "use strict";
    import_node_crypto6 = require("node:crypto");
    init_s3_storage();
    STORAGE_HEAD_TIMEOUT_MS = 8e3;
  }
});

// features/integrations/storage/index.ts
var init_storage = __esm({
  "features/integrations/storage/index.ts"() {
    "use strict";
    init_s3();
  }
});

// features/keystone/lib/trip-copy.ts
function dayShift(from, to) {
  if (!from || !to) return 0;
  const a = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate());
  const b = Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate());
  return Math.round((b - a) / DAY2);
}
function shiftDate(value, days) {
  return value ? new Date(value.getTime() + days * DAY2) : null;
}
var DAY2;
var init_trip_copy = __esm({
  "features/keystone/lib/trip-copy.ts"() {
    "use strict";
    DAY2 = 864e5;
  }
});

// features/keystone/lib/commission-forecast.ts
function receivableDueAt(c) {
  const base = c.endAt || c.startAt;
  if (!base || Number.isNaN(new Date(base).getTime())) return null;
  return iso(new Date(new Date(base).getTime() + (c.supplier?.commissionPaymentTermsDays ?? 30) * DAY3));
}
function commissionForecast(components, now = Date.now()) {
  const sup = /* @__PURE__ */ new Map(), mon = /* @__PURE__ */ new Map(), overdue = [];
  let excluded = 0;
  const add = (m, key, label, c, expected, received, late) => {
    const k = `${key}|${c.currencyCode}`, r = m.get(k) || { key, label, currencyCode: c.currencyCode, expectedCents: 0, receivedCents: 0, outstandingCents: 0, overdueCents: 0, count: 0 };
    r.expectedCents += expected;
    r.receivedCents += received;
    r.outstandingCents += Math.max(expected - received, 0);
    r.overdueCents += late;
    r.count += 1;
    m.set(k, r);
  };
  for (const c of components) {
    if (!FORECAST_BOOKING.includes(c.bookingStatus) || c.commissionStatus === "written_off" || !(c.commissionCents > 0)) {
      excluded++;
      continue;
    }
    const received = (c.allocations || []).reduce((n, a) => n + a.amountCents, 0);
    const outstanding = Math.max(c.commissionCents - received, 0);
    const dueAt = receivableDueAt(c);
    const lateDays = dueAt && outstanding > 0 ? Math.floor(now / DAY3) - Math.floor(Date.parse(dueAt) / DAY3) : 0;
    const late = lateDays > 0 ? outstanding : 0;
    if (late) overdue.push({ id: c.id, title: c.title, trip: c.trip?.title || "", supplier: c.supplier?.name || "No supplier", currencyCode: c.currencyCode, outstandingCents: outstanding, dueAt, daysLate: lateDays });
    add(sup, c.supplier?.id || "none", c.supplier?.name || "No supplier", c, c.commissionCents, received, late);
    add(mon, dueAt ? monthKey(dueAt) : "none", dueAt ? monthKey(dueAt) : "No date", c, c.commissionCents, received, late);
  }
  const byLabel = (a, b) => a.label.localeCompare(b.label) || a.currencyCode.localeCompare(b.currencyCode);
  const byMonth = [...mon.values()].sort((a, b) => (a.key === "none" ? 1 : b.key === "none" ? -1 : a.key.localeCompare(b.key)) || a.currencyCode.localeCompare(b.currencyCode));
  return { bySupplier: [...sup.values()].sort(byLabel), byMonth, overdue: overdue.sort((a, b) => b.daysLate - a.daysLate || a.title.localeCompare(b.title)), excluded };
}
var DAY3, FORECAST_BOOKING, iso, monthKey;
var init_commission_forecast = __esm({
  "features/keystone/lib/commission-forecast.ts"() {
    "use strict";
    DAY3 = 864e5;
    FORECAST_BOOKING = ["booked", "ticketed"];
    iso = (v) => new Date(v).toISOString();
    monthKey = (isoDate) => isoDate.slice(0, 7);
  }
});

// features/keystone/lib/csv.ts
function csvCell(value) {
  if (value && typeof value === "object" && typeof value.num === "string" && /^-?\d+(\.\d+)?$/.test(value.num)) return value.num;
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  let s = value == null ? "" : String(value).replace(/[\r\n]+/g, " ");
  if (/^\s*[=+\-@\t]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
var csvLine, toCsv, centsDecimal;
var init_csv = __esm({
  "features/keystone/lib/csv.ts"() {
    "use strict";
    csvLine = (cells) => cells.map(csvCell).join(",");
    toCsv = (header, rows) => [csvLine(header), ...rows.map(csvLine)].join("\r\n") + "\r\n";
    centsDecimal = (cents14) => {
      const n = Math.round(cents14), a = Math.abs(n);
      return { num: `${n < 0 ? "-" : ""}${Math.floor(a / 100)}.${String(a % 100).padStart(2, "0")}` };
    };
  }
});

// features/keystone/lib/trip-planning.ts
function planningAmount(value) {
  if (!Number.isSafeInteger(value) || value < 0 || value > 2147483647) throw new Error("Amount must be non-negative integer cents");
  return value;
}
function planningDate(value) {
  if (value === null || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}(T.*)?$/.test(value) || !Number.isFinite(Date.parse(value))) throw new Error("Valid date required");
  return new Date(value);
}
function componentTerms(input, sellCents) {
  const depositCents = planningAmount(input.depositCents);
  const depositDueAt = planningDate(input.depositDueAt), finalDueAt = planningDate(input.finalDueAt);
  if (depositCents > sellCents) throw new Error("Deposit cannot exceed component price");
  if (depositCents > 0 && !depositDueAt) throw new Error("Deposit due date required");
  if (depositDueAt && finalDueAt && depositDueAt > finalDueAt) throw new Error("Final due date must follow deposit");
  return { depositCents, depositDueAt, finalDueAt };
}
async function syncPaymentSchedule(tx, t) {
  const components = await tx.tripComponent.findMany({ where: { tripId: t.id, paymentModel: "agency_collects", bookingStatus: { not: "cancelled" } } });
  const rows = [];
  if (t.planningFeeCents > 0) rows.push({ scheduleKey: `${t.id}:planning_fee`, tripId: t.id, kind: "planning_fee", amountCents: t.planningFeeCents, dueAt: t.createdAt });
  for (const c of components) {
    if (c.depositCents && c.depositDueAt) rows.push({ scheduleKey: `${c.id}:component_deposit`, tripId: t.id, componentId: c.id, kind: "component_deposit", amountCents: c.depositCents, dueAt: c.depositDueAt });
    if (c.finalDueAt && c.sellCents > c.depositCents) rows.push({ scheduleKey: `${c.id}:component_final`, tripId: t.id, componentId: c.id, kind: "component_final", amountCents: c.sellCents - c.depositCents, dueAt: c.finalDueAt });
  }
  const existing = await tx.paymentSchedule.findMany({ where: { tripId: t.id } });
  for (const row of rows) {
    const old = existing.find((s) => s.scheduleKey === row.scheduleKey);
    if (old && !["due", "cancelled"].includes(old.status)) continue;
    await tx.paymentSchedule.upsert({ where: { scheduleKey: row.scheduleKey }, update: { amountCents: row.amountCents, dueAt: row.dueAt, status: "due" }, create: { ...row, currencyCode: t.currencyCode, status: "due" } });
    const reopen = old?.status === "cancelled";
    const dueAt = new Date(new Date(row.dueAt).getTime() - 7 * 864e5);
    await tx.task.upsert({ where: { taskKey: `reminder:${row.scheduleKey}` }, update: reopen ? { dueAt, status: "open", completedAt: null, completionNote: "" } : { dueAt }, create: { taskKey: `reminder:${row.scheduleKey}`, tripId: t.id, assigneeId: t.advisorId, title: row.kind, type: row.kind === "component_final" ? "final_due" : "deposit_due", dueAt, status: "open" } });
  }
  for (const old of existing.filter((s) => s.status === "due" && !rows.some((r) => r.scheduleKey === s.scheduleKey))) {
    await tx.paymentSchedule.update({ where: { id: old.id }, data: { status: "cancelled" } });
    await tx.task.updateMany({ where: { taskKey: `reminder:${old.scheduleKey}`, status: "open" }, data: { status: "cancelled" } });
  }
  return { count: rows.length };
}
async function matchScheduleRows(tx, tripId, invoiceId, lines) {
  const lineRows = await tx.clientInvoiceLine.findMany({ where: { invoiceId } });
  for (const l of lineRows) {
    if (!["planning_fee", "component_deposit", "component_final"].includes(l.kind)) continue;
    const row = await tx.paymentSchedule.findFirst({ where: { tripId, kind: l.kind, amountCents: l.amountCents, status: "due" }, orderBy: { dueAt: "asc" } });
    if (!row) continue;
    const claimed = await tx.paymentSchedule.updateMany({ where: { id: row.id, status: "due" }, data: { status: "invoiced" } });
    if (claimed.count === 1) await tx.clientInvoiceLine.update({ where: { id: l.id }, data: { snapshot: { ...l.snapshot || {}, scheduleKey: row.scheduleKey } } });
  }
}
async function settleScheduleRows(tx, invoiceId) {
  const keys = await keysOf(tx, invoiceId);
  if (!keys.length) return;
  await tx.paymentSchedule.updateMany({ where: { scheduleKey: { in: keys }, status: "invoiced" }, data: { status: "paid" } });
  await tx.task.updateMany({ where: { taskKey: { in: keys.map((k) => `reminder:${k}`) }, status: "open" }, data: { status: "completed", completedAt: /* @__PURE__ */ new Date() } });
}
async function releaseScheduleRows(tx, invoiceId) {
  const keys = await keysOf(tx, invoiceId);
  if (!keys.length) return;
  await tx.paymentSchedule.updateMany({ where: { scheduleKey: { in: keys }, status: "invoiced" }, data: { status: "due" } });
}
var keysOf;
var init_trip_planning = __esm({
  "features/keystone/lib/trip-planning.ts"() {
    "use strict";
    keysOf = async (tx, invoiceId) => (await tx.clientInvoiceLine.findMany({ where: { invoiceId }, select: { snapshot: true } })).map((l) => l.snapshot?.scheduleKey).filter(Boolean);
  }
});

// features/keystone/lib/stateMachines.ts
function assertMove(m, from, to) {
  if (!canTransition(m, from, to)) throw new Error(`A ${m.replace(/([A-Z])/g, " $1").toLowerCase()} cannot move from ${from.replace(/_/g, " ")} to ${to.replace(/_/g, " ")}`);
}
var MACHINES, canTransition;
var init_stateMachines = __esm({
  "features/keystone/lib/stateMachines.ts"() {
    "use strict";
    MACHINES = {
      trip: { planning: ["proposal_sent", "cancelled"], proposal_sent: ["accepted", "cancelled"], accepted: ["booked", "cancelled"], booked: ["final_payment_due", "cancelled"], final_payment_due: ["paid_in_full", "cancelled"], paid_in_full: ["traveling", "cancelled"], traveling: ["completed", "cancelled"], completed: [], cancelled: [] },
      // superseded: a newer proposal was sent or the trip was cancelled. declined has no writer yet (clients cannot decline in the portal).
      proposal: { draft: ["sent", "superseded"], sent: ["viewed", "accepted", "superseded", "declined"], viewed: ["accepted", "superseded", "declined"], accepted: [], superseded: [], declined: [] },
      // void only before any money is collected; paid can't be voided (refund instead).
      clientInvoice: { draft: ["sent", "void"], sent: ["partially_paid", "paid", "void"], partially_paid: ["partially_paid", "paid", "refunded"], paid: ["refunded"], refunded: [], void: [] },
      // invoiced/paid are tracked for the planning fee only; a voided invoice puts the row back to due. cancelled -> due is a re-sync.
      paymentSchedule: { due: ["invoiced", "paid", "cancelled"], invoiced: ["paid", "due", "cancelled"], paid: [], cancelled: ["due"] },
      componentBooking: { quoted: ["held", "booked", "cancelled"], held: ["held", "quoted", "booked", "cancelled"], booked: ["ticketed", "cancelled"], ticketed: ["cancelled"], cancelled: [] },
      commission: { expected: ["invoiced", "received", "short_paid", "written_off"], invoiced: ["received", "short_paid", "written_off"], short_paid: ["received", "short_paid", "written_off"], received: [], written_off: [] },
      // new -> proposal: a trip was created straight from an unqualified lead. won -> lost: the accepted trip was cancelled.
      inquiry: { new: ["qualifying", "proposal", "lost"], qualifying: ["proposal", "lost"], proposal: ["won", "lost"], won: ["lost"], lost: ["qualifying"] },
      // completed/cancelled -> open re-arms a payment reminder when its schedule row comes back.
      task: { open: ["completed", "cancelled"], completed: ["open"], cancelled: ["open"] },
      payment: { pending: ["processing", "succeeded", "failed", "cancelled", "unknown"], processing: ["succeeded", "failed", "cancelled", "unknown"], authorized: ["succeeded", "failed", "cancelled"], unknown: ["succeeded", "failed", "cancelled"], succeeded: ["partially_refunded", "refunded"], partially_refunded: ["partially_refunded", "refunded"], refunded: [], failed: [], cancelled: [] },
      refund: { processing: ["succeeded", "failed", "unknown"], unknown: ["succeeded", "failed", "unknown"], succeeded: [], failed: [] },
      managerApproval: { requested: ["approved", "rejected"], approved: ["consumed"], rejected: [], consumed: [] },
      paymentWebhookEvent: { received: ["processed", "ignored", "failed"], failed: ["processed", "ignored", "failed"], processed: [], ignored: [] }
    };
    canTransition = (m, from, to) => MACHINES[m][from]?.includes(to) ?? false;
  }
});

// features/keystone/lib/email-layout.ts
function storeNameFromEnv(fallback = "Travel Agent") {
  const match = /^\s*"?([^"<]+?)"?\s*</.exec(process.env.SMTP_FROM || "");
  return match?.[1]?.trim() || fallback;
}
function emailButton(label, href) {
  return `<table role="presentation" border="0" cellspacing="0" cellpadding="0" style="margin:8px 0 24px;">
<tr><td class="em-btn" align="center" bgcolor="${C.button}" style="border-radius:8px;background:${C.button};">
<a class="em-btn-a" href="${escapeHtml(href)}" target="_blank" style="display:inline-block;padding:14px 28px;font-family:${FONT};font-size:16px;font-weight:600;line-height:20px;color:${C.buttonText};text-decoration:none;border-radius:8px;">${escapeHtml(label)}</a>
</td></tr></table>`;
}
function emailPanel(html, align = "left") {
  return `<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="margin:0 0 20px;">
<tr><td class="em-panel" align="${align}" bgcolor="${C.panel}" style="padding:16px 18px;background:${C.panel};border:1px solid ${C.line};border-radius:8px;font-family:${FONT};font-size:15px;line-height:22px;color:${C.text};">${html}</td></tr></table>`;
}
function emailTotals(rows) {
  const last = rows.length - 1;
  const body = rows.map((row, i) => {
    const strong = i === last;
    const style = strong ? `padding:12px 0 0;border-top:1px solid ${C.line};font-size:17px;line-height:24px;font-weight:700;color:${C.text};` : `padding:4px 0;font-size:14px;line-height:20px;color:${C.muted};`;
    const cls = strong ? "em-line em-text" : "em-muted";
    return `<tr><td class="${cls}" style="font-family:${FONT};${style}">${escapeHtml(row.label)}</td><td class="${cls}" align="right" style="font-family:${FONT};${style}white-space:nowrap;">${escapeHtml(row.value)}</td></tr>`;
  }).join("");
  return `<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="margin:8px 0 8px;">${body}</table>`;
}
function emailLayout(input) {
  const store = escapeHtml(input.storeName || storeNameFromEnv());
  const support = escapeHtml(input.supportEmail || SUPPORT_EMAIL);
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${escapeHtml(input.title)}</title>
<style>
:root { color-scheme: light dark; supported-color-schemes: light dark; }
body { margin:0; padding:0; -webkit-text-size-adjust:100%; }
a { color:${C.link}; }
@media (max-width: 620px) { .em-pad { padding-left:20px !important; padding-right:20px !important; } }
@media (prefers-color-scheme: dark) {
  .em-canvas { background:#09090b !important; }
  .em-card { background:#18181b !important; border-color:#27272a !important; }
  .em-text { color:#fafafa !important; }
  .em-muted { color:#a1a1aa !important; }
  .em-line { border-color:#3f3f46 !important; }
  .em-panel { background:#27272a !important; border-color:#3f3f46 !important; color:#fafafa !important; }
  .em-btn { background:#fafafa !important; }
  .em-btn-a { color:#18181b !important; }
  .em-link { color:#fafafa !important; }
}
[data-ogsc] .em-text { color:#fafafa !important; }
[data-ogsc] .em-muted { color:#a1a1aa !important; }
[data-ogsb] .em-canvas { background:#09090b !important; }
[data-ogsb] .em-card { background:#18181b !important; }
</style>
</head>
<body class="em-canvas" style="margin:0;padding:0;background:${C.canvas};">
${input.preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(input.preheader)}</div>` : ""}
<table role="presentation" class="em-canvas" width="100%" border="0" cellspacing="0" cellpadding="0" bgcolor="${C.canvas}" style="background:${C.canvas};">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width:600px;">
<tr><td class="em-pad" style="padding:8px 32px 20px;font-family:${FONT};font-size:18px;line-height:24px;font-weight:700;letter-spacing:-0.01em;"><span class="em-text" style="color:${C.text};">${store}</span></td></tr>
<tr><td class="em-card" bgcolor="${C.card}" style="background:${C.card};border:1px solid ${C.line};border-radius:12px;">
<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0">
<tr><td class="em-pad" style="padding:32px 32px 16px;">
<h1 class="em-text" style="margin:0 0 16px;font-family:${FONT};font-size:24px;line-height:32px;font-weight:700;letter-spacing:-0.02em;color:${C.text};">${escapeHtml(input.title)}</h1>
${input.body}
</td></tr>
</table>
</td></tr>
<tr><td class="em-pad" style="padding:20px 32px 8px;font-family:${FONT};font-size:13px;line-height:20px;color:${C.subtle};">
<span class="em-muted" style="color:${C.subtle};">${input.footerNote ? `${input.footerNote}<br>` : ""}Questions? Email <a class="em-link" href="mailto:${support}" style="color:${C.muted};text-decoration:underline;">${support}</a>.<br>${store}</span>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}
var SUPPORT_EMAIL, FONT, C, escapeHtml, p, emailParagraph, emailMuted;
var init_email_layout = __esm({
  "features/keystone/lib/email-layout.ts"() {
    "use strict";
    SUPPORT_EMAIL = "hello@travel-agent.openship.org";
    FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
    C = {
      canvas: "#f4f4f5",
      card: "#ffffff",
      text: "#18181b",
      muted: "#52525b",
      subtle: "#71717a",
      line: "#e4e4e7",
      panel: "#fafafa",
      button: "#18181b",
      buttonText: "#ffffff",
      link: "#18181b"
    };
    escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    p = (html, style = "") => `<p class="em-text" style="margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:24px;color:${C.text};${style}">${html}</p>`;
    emailParagraph = p;
    emailMuted = (html) => `<p class="em-muted" style="margin:0 0 16px;font-family:${FONT};font-size:14px;line-height:22px;color:${C.muted};">${html}</p>`;
  }
});

// features/keystone/lib/client-mail.ts
function mailer() {
  if (!process.env.SMTP_HOST) return null;
  transport ||= (0, import_nodemailer.createTransport)({ host: process.env.SMTP_HOST, port: process.env.SMTP_PORT, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } });
  return transport;
}
function deliverable(email) {
  const v = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return false;
  const host = v.split("@")[1];
  return !/(^|\.)(example|test|invalid|localhost)$/.test(host) && !/(^|\.)example\.(com|org|net)$/.test(host);
}
function baseUrl() {
  return (process.env.SMTP_STORE_LINK || process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/+$/, "");
}
function emailMoney(cents14, currency14 = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: currency14 }).format((cents14 || 0) / 100);
}
async function agencyOf(db) {
  const a = await db.agencySettings.findFirst({ select: { name: true, email: true, phone: true } }).catch(() => null);
  return { name: a?.name || "Your travel advisor", email: a?.email || "", phone: a?.phone || "" };
}
function fromHeader(agency) {
  const raw = process.env.SMTP_FROM || "";
  const address = /<([^>]+)>/.exec(raw)?.[1] || raw.trim();
  return address ? { name: agency.name, address } : void 0;
}
async function send(db, build) {
  try {
    const smtp = mailer();
    if (!smtp) return null;
    const agency = await agencyOf(db);
    const message = build(agency, baseUrl());
    if (!message || !deliverable(message.to)) return null;
    const footer = [agency.phone ? `Call ${escapeHtml(agency.phone)}` : "", "Reply to this email to reach your advisor."].filter(Boolean).join(" \xB7 ");
    await smtp.sendMail({
      to: message.to,
      from: fromHeader(agency),
      ...deliverable(agency.email) ? { replyTo: agency.email } : {},
      subject: message.subject,
      html: emailLayout({ storeName: agency.name, preheader: message.preheader, title: message.title, body: message.body, footerNote: footer, ...agency.email ? { supportEmail: agency.email } : {} })
    });
    return message.to;
  } catch (e) {
    console.error("Client email failed:", e?.message || e);
    return null;
  }
}
async function mailInquiryReceived(db, inquiry) {
  const client = await send(db, (agency) => ({
    to: inquiry.email,
    subject: `We have your trip request \xB7 ${agency.name}`,
    title: "We have your trip request",
    preheader: "An advisor will write back with trip options and prices.",
    body: `${hello(inquiry.name)}${emailParagraph(`Thank you for asking ${escapeHtml(agency.name)} to plan your trip. An advisor will write back with trip options and prices.`)}${inquiry.destinations ? emailPanel(`<strong>Your request</strong><br>${escapeHtml(inquiry.destinations)}${inquiry.partySize ? `<br>${inquiry.partySize} ${inquiry.partySize === 1 ? "traveler" : "travelers"}` : ""}`) : ""}${emailMuted("Nothing is booked or charged until you accept an option.")}`
  }));
  await send(db, (agency, url) => ({
    to: agency.email,
    subject: `New trip request from ${inquiry.name}`,
    title: "New trip request",
    preheader: `${inquiry.name} asked for a trip.`,
    body: `${emailPanel(`<strong>${escapeHtml(inquiry.name)}</strong><br>${escapeHtml(inquiry.email)}${inquiry.destinations ? `<br>${escapeHtml(inquiry.destinations)}` : ""}`)}${url ? emailButton("Open inquiries", `${url}/dashboard/platform/inquiries`) : ""}`
  }));
  return client;
}
async function mailProposal(db, proposalId, token) {
  const p2 = await db.proposal.findUnique({ where: { id: proposalId }, select: { version: true, trip: { select: { title: true, client: { select: { name: true, email: true } } } } } }).catch(() => null);
  if (!p2?.trip?.client?.email) return null;
  return send(db, (agency, url) => url ? {
    to: p2.trip.client.email,
    subject: `Your trip proposal: ${p2.trip.title}`,
    title: "Your trip proposal is ready",
    preheader: `Options and prices for ${p2.trip.title}.`,
    body: `${hello(p2.trip.client.name)}${emailParagraph(`Your proposal for <strong>${escapeHtml(p2.trip.title)}</strong> is ready. Open it to compare the options and prices and accept the one you want.`)}${emailButton("View proposal", `${url}/proposal/${token}`)}${emailMuted("Nothing is booked or charged until you accept an option.")}`
  } : null);
}
async function mailInvoice(db, invoiceId, token) {
  const i = await db.clientInvoice.findUnique({ where: { id: invoiceId }, select: { number: true, totalCents: true, collectedCents: true, currencyCode: true, dueAt: true, partyId: true, lines: { select: { description: true, amountCents: true } }, trip: { select: { title: true, client: { select: { name: true, email: true } } } } } }).catch(() => null);
  if (!i?.trip?.client?.email || i.partyId) return null;
  const due = i.totalCents - i.collectedCents;
  return send(db, (agency, url) => url ? {
    to: i.trip.client.email,
    subject: `Invoice ${i.number} for ${i.trip.title}: ${emailMoney(due, i.currencyCode)}`,
    title: `Invoice ${i.number}`,
    preheader: `${emailMoney(due, i.currencyCode)} for ${i.trip.title}.`,
    body: `${hello(i.trip.client.name)}${emailParagraph(`Here is your invoice for <strong>${escapeHtml(i.trip.title)}</strong>.`)}${emailTotals([...i.lines.map((l) => ({ label: l.description, value: emailMoney(l.amountCents, i.currencyCode) })), { label: "Amount due", value: emailMoney(due, i.currencyCode) }])}${i.dueAt ? emailMuted(`Due ${new Date(i.dueAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })}`) : ""}${emailButton("Pay invoice", `${url}/invoice/${token}`)}`
  } : null);
}
async function mailPaymentReceipt(db, paymentId) {
  const pay = await db.payment.findUnique({ where: { id: paymentId }, select: { amount: true, currencyCode: true, processedAt: true, order: { select: { number: true, totalCents: true, collectedCents: true, trip: { select: { title: true, tripNumber: true, client: { select: { name: true, email: true } } } } } } } }).catch(() => null);
  const inv = pay?.order;
  if (!inv?.trip?.client?.email) return null;
  const left = inv.totalCents - inv.collectedCents;
  return send(db, (agency, url) => ({
    to: inv.trip.client.email,
    subject: `Payment received: ${emailMoney(pay.amount, pay.currencyCode)} for ${inv.trip.title}`,
    title: "Payment received",
    preheader: `We received ${emailMoney(pay.amount, pay.currencyCode)}. Thank you.`,
    body: `${hello(inv.trip.client.name)}${emailParagraph(`We received your payment for <strong>${escapeHtml(inv.trip.title)}</strong>. Thank you.`)}${emailTotals([{ label: `Invoice ${inv.number}`, value: emailMoney(inv.totalCents, pay.currencyCode) }, { label: "Paid by card", value: emailMoney(pay.amount, pay.currencyCode) }, { label: "Left to pay on this invoice", value: emailMoney(left, pay.currencyCode) }])}${emailMuted(`Trip ${escapeHtml(inv.trip.tripNumber)} \xB7 invoice ${escapeHtml(inv.number)}. Keep these to find your booking${url ? ` at ${escapeHtml(url)}/lookup` : ""}.`)}`
  }));
}
async function mailRefund(db, refundId) {
  const r = await db.refund.findUnique({ where: { id: refundId }, select: { amount: true, currencyCode: true, order: { select: { number: true, trip: { select: { title: true, client: { select: { name: true, email: true } } } } } } } }).catch(() => null);
  const inv = r?.order;
  if (!inv?.trip?.client?.email) return null;
  return send(db, () => ({
    to: inv.trip.client.email,
    subject: `Refund of ${emailMoney(r.amount, r.currencyCode)} for ${inv.trip.title}`,
    title: "Your refund is on its way",
    preheader: `${emailMoney(r.amount, r.currencyCode)} is going back to your card.`,
    body: `${hello(inv.trip.client.name)}${emailParagraph(`We refunded <strong>${emailMoney(r.amount, r.currencyCode)}</strong> to the card you paid with, for invoice ${escapeHtml(inv.number)} on <strong>${escapeHtml(inv.trip.title)}</strong>.`)}${emailMuted("Banks usually show a refund within 5 to 10 business days.")}`
  }));
}
var import_nodemailer, transport, hello;
var init_client_mail = __esm({
  "features/keystone/lib/client-mail.ts"() {
    "use strict";
    import_nodemailer = require("nodemailer");
    init_email_layout();
    transport = null;
    hello = (name) => emailParagraph(`Hi ${escapeHtml(String(name || "").trim().split(/\s+/)[0] || "there")},`);
  }
});

// features/keystone/lib/agency-workflow.ts
function assertInquiryMove(current, next) {
  if (!inquiryMoves[current]?.includes(next)) throw new Error(`An inquiry cannot move from ${current.replace(/_/g, " ")} to ${next.replace(/_/g, " ")}`);
}
function requiredText(value, label, min, max) {
  const v = String(value ?? "").replace(/\s+/g, " ").trim();
  if (v.length < min) throw new Error(min > 1 ? `${label} required (at least ${min} characters)` : `${label} required`);
  if (v.length > max) throw new Error(`${label} must be ${max} characters or fewer`);
  return v;
}
function assertClaimable(c) {
  if (!["booked", "ticketed"].includes(c.bookingStatus)) throw new Error("Only booked components can have commission claimed");
  if (c.commissionStatus !== "expected") throw new Error("Only expected commission can be claimed");
  if (!(c.commissionCents > 0)) throw new Error("This component has no commission to claim");
}
function advisorOwed(entries) {
  return entries.reduce((n, e) => {
    if (!Number.isSafeInteger(e.amountCents)) throw new Error("Ledger amount must be integer minor units");
    return n + e.amountCents;
  }, 0);
}
function assertPayout(amountCents, owedCents) {
  if (!Number.isSafeInteger(amountCents) || amountCents < 1) throw new Error("Payout must be a positive amount");
  if (amountCents > owedCents) throw new Error("Payout exceeds the commission owed to this advisor");
  return amountCents;
}
function componentEntry(input) {
  const title = requiredText(input.title, "Title", 1, 160);
  if (!COMPONENT_KINDS.includes(input.kind)) throw new Error("Choose a component kind");
  const paymentModel = input.paymentModel || "client_pays_supplier";
  if (!PAYMENT_MODELS.includes(paymentModel)) throw new Error("Choose who collects payment");
  const sellCents = money(input.sellCents, "Sell price"), netCostCents = money(input.netCostCents ?? 0, "Net cost");
  if (netCostCents > sellCents) throw new Error("Net cost cannot exceed the sell price");
  const commissionBps = input.commissionBps === void 0 || input.commissionBps === null || input.commissionBps === "" ? 0 : Number(input.commissionBps);
  if (!Number.isInteger(commissionBps) || commissionBps < 0 || commissionBps > 1e4) throw new Error("Commission must be 0 to 100 percent");
  const startAt = date(input.startAt, "Start date"), endAt = date(input.endAt, "End date");
  if (startAt && endAt && endAt < startAt) throw new Error("End date must not be before the start date");
  return { title, kind: input.kind, paymentModel, sellCents, netCostCents, commissionBps, startAt, endAt };
}
function tripCancelPlan(components) {
  const live = components.filter((c) => c.bookingStatus !== "cancelled");
  return { blockers: live.filter((c) => ["booked", "ticketed"].includes(c.bookingStatus)).map((c) => c.title), release: live.filter((c) => ["quoted", "held"].includes(c.bookingStatus)).map((c) => c.id) };
}
var inquiryMoves, OPEN_COMMISSION, COMPONENT_KINDS, PAYMENT_MODELS, money, date;
var init_agency_workflow = __esm({
  "features/keystone/lib/agency-workflow.ts"() {
    "use strict";
    inquiryMoves = {
      new: ["qualifying", "proposal", "lost"],
      qualifying: ["proposal", "lost"],
      proposal: ["won", "lost"],
      won: ["lost"],
      lost: ["qualifying"]
    };
    OPEN_COMMISSION = ["expected", "invoiced", "short_paid"];
    COMPONENT_KINDS = ["hotel", "cruise", "tour", "flight", "transfer", "rail", "insurance", "activity", "fee"];
    PAYMENT_MODELS = ["client_pays_supplier", "agency_collects"];
    money = (v, label) => {
      if (!Number.isSafeInteger(v) || v < 0 || v > 2147483647) throw new Error(`${label} must be a non-negative amount`);
      return v;
    };
    date = (v, label) => {
      if (v === null || v === void 0 || v === "") return null;
      if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(v) || !Number.isFinite(Date.parse(v))) throw new Error(`${label}: valid date required`);
      return /* @__PURE__ */ new Date(`${v.slice(0, 10)}T12:00:00.000Z`);
    };
  }
});

// features/keystone/utils/paymentState.ts
function stripeRefundReference(id) {
  if (id.startsWith("pi_")) return { payment_intent: id };
  if (id.startsWith("ch_")) return { charge: id };
  throw new Error("Stripe refund requires a payment intent or charge reference");
}
var init_paymentState = __esm({
  "features/keystone/utils/paymentState.ts"() {
    "use strict";
  }
});

// features/integrations/payment/stripe.ts
var stripe_exports = {};
__export(stripe_exports, {
  cancelPaymentFunction: () => cancelPaymentFunction,
  capturePaymentFunction: () => capturePaymentFunction,
  createPaymentFunction: () => createPaymentFunction,
  generatePaymentLinkFunction: () => generatePaymentLinkFunction,
  getPaymentStatusFunction: () => getPaymentStatusFunction,
  handleWebhookFunction: () => handleWebhookFunction,
  refundPaymentFunction: () => refundPaymentFunction
});
async function createPaymentFunction({ order, amount, currency: currency14, idempotencyKey }) {
  const stripe = getStripeClient();
  const paymentIntent = await stripe.paymentIntents.create(
    {
      amount,
      currency: currency14.toLowerCase(),
      automatic_payment_methods: { enabled: true },
      metadata: {
        orderId: order?.id || "",
        orderNumber: order?.orderNumber || ""
      }
    },
    idempotencyKey ? { idempotencyKey } : void 0
  );
  return {
    clientSecret: paymentIntent.client_secret,
    paymentIntentId: paymentIntent.id
  };
}
async function capturePaymentFunction({ paymentId, amount, idempotencyKey }) {
  const stripe = getStripeClient();
  const paymentIntent = await stripe.paymentIntents.capture(paymentId, {
    ...amount == null ? {} : { amount_to_capture: amount }
  }, idempotencyKey ? { idempotencyKey } : void 0);
  return {
    status: paymentIntent.status,
    amount: paymentIntent.amount_received,
    currencyCode: paymentIntent.currency.toUpperCase(),
    data: paymentIntent
  };
}
async function refundPaymentFunction({ paymentId, amount, idempotencyKey, refundId }) {
  const stripe = getStripeClient();
  const refund = refundId ? await stripe.refunds.retrieve(refundId) : await stripe.refunds.create(
    { ...stripeRefundReference(paymentId), amount, ...idempotencyKey ? { metadata: { restaurantRefundKey: idempotencyKey } } : {} },
    idempotencyKey ? { idempotencyKey } : void 0
  );
  return {
    id: refund.id,
    refundId: refund.id,
    status: refund.status,
    amount: refund.amount,
    data: refund
  };
}
async function getPaymentStatusFunction({ paymentId }) {
  const stripe = getStripeClient();
  const paymentIntent = await stripe.paymentIntents.retrieve(paymentId);
  const refunds = [];
  let refundsComplete = true;
  for await (const refund of stripe.refunds.list({ payment_intent: paymentId, limit: 100 })) {
    if (refunds.length >= 1e3) {
      refundsComplete = false;
      break;
    }
    refunds.push(refund);
  }
  return {
    status: paymentIntent.status,
    amount: paymentIntent.status === "succeeded" ? paymentIntent.amount_received : paymentIntent.amount,
    currencyCode: paymentIntent.currency.toUpperCase(),
    refunds,
    refundsComplete,
    data: paymentIntent
  };
}
async function generatePaymentLinkFunction({ paymentId }) {
  return `https://dashboard.stripe.com/payments/${paymentId}`;
}
async function handleWebhookFunction({ event, headers, rawBody }) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    throw new Error("Stripe webhook secret is not configured");
  }
  const stripe = getStripeClient();
  try {
    if (!rawBody) throw new Error("Stripe webhook raw body is required");
    const stripeEvent = stripe.webhooks.constructEvent(
      rawBody,
      headers["stripe-signature"],
      webhookSecret
    );
    return {
      isValid: true,
      event: stripeEvent,
      type: stripeEvent.type,
      resource: stripeEvent.data.object
    };
  } catch (err) {
    throw new Error(`Webhook signature verification failed: ${err?.message || "Unknown error"}`);
  }
}
async function cancelPaymentFunction({ paymentId, idempotencyKey }) {
  const stripe = getStripeClient();
  const current = await stripe.paymentIntents.retrieve(paymentId);
  if (current.status === "canceled") return { status: "cancelled" };
  if (current.status === "succeeded") return { status: "succeeded" };
  const cancelled = await stripe.paymentIntents.cancel(paymentId, {}, idempotencyKey ? { idempotencyKey } : void 0);
  return { status: cancelled.status === "canceled" ? "cancelled" : cancelled.status };
}
var import_stripe, getStripeClient;
var init_stripe = __esm({
  "features/integrations/payment/stripe.ts"() {
    "use strict";
    import_stripe = __toESM(require("stripe"));
    init_paymentState();
    getStripeClient = () => {
      const stripeKey = process.env.STRIPE_SECRET_KEY;
      if (!stripeKey) {
        throw new Error("Stripe secret key not configured");
      }
      return new import_stripe.default(stripeKey);
    };
  }
});

// features/integrations/payment/manual.ts
var manual_exports = {};
__export(manual_exports, {
  cancelPaymentFunction: () => cancelPaymentFunction2,
  capturePaymentFunction: () => capturePaymentFunction2,
  createPaymentFunction: () => createPaymentFunction2,
  generatePaymentLinkFunction: () => generatePaymentLinkFunction2,
  getPaymentStatusFunction: () => getPaymentStatusFunction2,
  handleWebhookFunction: () => handleWebhookFunction2,
  refundPaymentFunction: () => refundPaymentFunction2
});
async function handleWebhookFunction2({ event, headers }) {
  return {
    isValid: true,
    event,
    type: event.type,
    resource: event.data
  };
}
async function createPaymentFunction2({ order, amount, currency: currency14 }) {
  return {
    status: "pending",
    data: {
      status: "pending",
      amount,
      currency: currency14.toLowerCase(),
      orderId: order?.id
    }
  };
}
async function capturePaymentFunction2({ paymentId, amount }) {
  return {
    status: "captured",
    amount,
    data: {
      status: "captured",
      amount,
      captured_at: (/* @__PURE__ */ new Date()).toISOString()
    }
  };
}
async function refundPaymentFunction2({ paymentId, amount }) {
  return {
    status: "refunded",
    amount,
    data: {
      status: "refunded",
      amount,
      refunded_at: (/* @__PURE__ */ new Date()).toISOString()
    }
  };
}
async function getPaymentStatusFunction2({ paymentId }) {
  return {
    status: "succeeded",
    data: {
      status: "succeeded"
    }
  };
}
async function generatePaymentLinkFunction2({ paymentId }) {
  return null;
}
async function cancelPaymentFunction2() {
  return { status: "cancelled" };
}
var init_manual = __esm({
  "features/integrations/payment/manual.ts"() {
    "use strict";
  }
});

// features/integrations/payment/index.ts
var paymentProviderAdapters;
var init_payment = __esm({
  "features/integrations/payment/index.ts"() {
    "use strict";
    paymentProviderAdapters = {
      stripe: () => Promise.resolve().then(() => (init_stripe(), stripe_exports)),
      manual: () => Promise.resolve().then(() => (init_manual(), manual_exports))
    };
  }
});

// features/keystone/utils/paymentProviderAdapter.ts
var paymentProviderAdapter_exports = {};
__export(paymentProviderAdapter_exports, {
  cancelPayment: () => cancelPayment,
  capturePayment: () => capturePayment,
  createPayment: () => createPayment,
  executeAdapterFunction: () => executeAdapterFunction,
  generatePaymentLink: () => generatePaymentLink,
  getPaymentStatus: () => getPaymentStatus,
  handleWebhook: () => handleWebhook,
  paymentAdapterPayload: () => paymentAdapterPayload,
  refundPayment: () => refundPayment
});
function paymentAdapterPayload(provider, args) {
  const projectedProvider = { id: provider.id, code: provider.code, credentials: provider.credentials || {} };
  const input = {};
  for (const key of ["cart", "order", "amount", "currency", "idempotencyKey", "paymentId", "refundId", "event", "headers", "rawBody"]) {
    if (args?.[key] !== void 0) input[key] = args[key];
  }
  for (const key of ["cart", "order"]) {
    const record = input[key];
    if (record && typeof record === "object") {
      input[key] = Object.fromEntries(["id", "orderNumber", "orderType", "currencyCode", "subtotal", "tax", "tip", "discount", "total", "customerName", "customerEmail", "email"].filter((field) => record[field] !== void 0).map((field) => [field, record[field]]));
    }
  }
  if (input.headers && typeof input.headers === "object") {
    input.headers = Object.fromEntries(Object.entries(input.headers).filter(([key]) => key.toLowerCase() === "stripe-signature" || key.toLowerCase().startsWith("paypal-")));
  }
  return { ...input, provider: projectedProvider };
}
async function executeAdapterFunction({ provider, functionName, args }) {
  if (!ADAPTER_OPERATIONS.has(functionName)) throw new Error("Unknown payment adapter operation");
  const functionPath = provider?.[functionName];
  if (typeof functionPath !== "string") throw new Error("Payment adapter is not configured");
  const payload = paymentAdapterPayload(provider, args);
  if (/^https?:/i.test(functionPath)) {
    const endpoint2 = functionPath;
    try {
      const response = await fetch(endpoint2, {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(3e4),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!response.ok) throw new Error("Payment adapter rejected request");
      return await response.json();
    } catch {
      throw new Error("External payment adapter request failed; reconcile the original attempt before retrying");
    }
  }
  if (!ADAPTERS.has(functionPath)) throw new Error("Unknown registered payment adapter");
  const adapter = await paymentProviderAdapters[functionPath]();
  const fn = adapter[functionName];
  if (typeof fn !== "function") throw new Error("Payment adapter operation is unavailable");
  try {
    return await fn(payload);
  } catch {
    throw new Error(`Payment adapter ${functionName} failed; reconcile the original attempt before retrying`);
  }
}
async function createPayment({ provider, cart, order, amount, currency: currency14, idempotencyKey }) {
  return executeAdapterFunction({
    provider,
    functionName: "createPaymentFunction",
    args: { cart, order, amount, currency: currency14, idempotencyKey }
  });
}
async function capturePayment({ provider, paymentId, amount, idempotencyKey }) {
  return executeAdapterFunction({
    provider,
    functionName: "capturePaymentFunction",
    args: { paymentId, amount, idempotencyKey }
  });
}
async function refundPayment({ provider, paymentId, amount, currency: currency14, idempotencyKey, refundId }) {
  return executeAdapterFunction({
    provider,
    functionName: "refundPaymentFunction",
    args: { paymentId, amount, currency: currency14, idempotencyKey, refundId }
  });
}
async function getPaymentStatus({ provider, paymentId }) {
  return executeAdapterFunction({
    provider,
    functionName: "getPaymentStatusFunction",
    args: { paymentId }
  });
}
async function generatePaymentLink({ provider, paymentId }) {
  return executeAdapterFunction({
    provider,
    functionName: "generatePaymentLinkFunction",
    args: { paymentId }
  });
}
async function handleWebhook({ provider, event, headers, rawBody }) {
  return executeAdapterFunction({
    provider,
    functionName: "handleWebhookFunction",
    args: { event, headers, rawBody }
  });
}
async function cancelPayment({ provider, paymentId, idempotencyKey }) {
  const selector = provider.getPaymentStatusFunction;
  if (!["stripe", "paypal", "manual"].includes(selector)) throw new Error("External payment adapter cancellation contract is not configured");
  return executeAdapterFunction({ provider: { ...provider, cancelPaymentFunction: selector }, functionName: "cancelPaymentFunction", args: { paymentId, idempotencyKey } });
}
var ADAPTERS, ADAPTER_OPERATIONS;
var init_paymentProviderAdapter = __esm({
  "features/keystone/utils/paymentProviderAdapter.ts"() {
    "use strict";
    init_payment();
    ADAPTERS = new Set(Object.keys(paymentProviderAdapters));
    ADAPTER_OPERATIONS = /* @__PURE__ */ new Set(["createPaymentFunction", "capturePaymentFunction", "refundPaymentFunction", "getPaymentStatusFunction", "generatePaymentLinkFunction", "handleWebhookFunction", "cancelPaymentFunction"]);
  }
});

// features/keystone/lib/invoice-settlement.ts
var invoice_settlement_exports = {};
__export(invoice_settlement_exports, {
  settleInvoicePayment: () => settleInvoicePayment
});
async function settleInvoicePayment(context, observation) {
  const db = guardKeystonePrismaResults(context.prisma);
  let fresh = "";
  const settled = await db.$transaction(async (tx) => {
    const session = await tx.paymentSession.findFirst({ where: { data: { path: ["paymentIntentId"], equals: observation.paymentIntentId } } });
    if (!session) throw new Error("Payment session not found; retry webhook");
    const inv = await tx.clientInvoice.findFirst({ where: { paymentCollectionId: session.paymentCollectionId } });
    if (!inv || observation.invoiceId && observation.invoiceId !== inv.id) throw new Error("Invoice correlation failed");
    await lockTransactionKey(tx, `travel-trip:${inv.tripId}`);
    const current = await tx.clientInvoice.findUnique({ where: { id: inv.id } });
    if (session.amount !== observation.amount || session.currencyCode !== observation.currencyCode || current.currencyCode !== observation.currencyCode) throw new Error("Payment amount/currency mismatch");
    const key = `stripe:${observation.paymentIntentId}`;
    const existing = await tx.payment.findUnique({ where: { idempotencyKey: key } });
    if (existing) return { status: "succeeded", invoiceStatus: current.status, paymentId: existing.id, number: current.number };
    if (["void", "refunded"].includes(current.status) || observation.amount > current.totalCents - current.collectedCents) throw new Error("Payment exceeds remaining invoice balance; reconcile");
    const payment = await tx.payment.create({ data: { orderId: current.id, paymentCollectionId: session.paymentCollectionId, amount: session.amount, currencyCode: current.currencyCode, status: "succeeded", idempotencyKey: key, providerPaymentId: observation.paymentIntentId, processedAt: /* @__PURE__ */ new Date() } });
    const collected = current.collectedCents + session.amount, invoiceStatus = collected === current.totalCents ? "paid" : "partially_paid";
    assertMove("clientInvoice", current.status, invoiceStatus);
    const moved = await tx.clientInvoice.updateMany({ where: { id: current.id, status: current.status, collectedCents: current.collectedCents }, data: { collectedCents: collected, status: invoiceStatus } });
    if (moved.count !== 1) throw new Error("Invoice changed concurrently; retry");
    if (invoiceStatus === "paid") await settleScheduleRows(tx, current.id);
    await tx.paymentSession.update({ where: { id: session.id }, data: { isSelected: false } });
    await tx.clientFundsEntry.create({ data: { tripId: current.tripId, entryType: "receipt", amountCents: session.amount, currencyCode: current.currencyCode, reference: payment.id, occurredAt: /* @__PURE__ */ new Date(), entryKey: `receipt:${payment.id}` } });
    await tx.auditEvent.create({ data: { actorId: context.session?.itemId || null, action: "receive", targetList: "Payment", targetId: payment.id, after: { amountCents: session.amount, providerPaymentId: observation.paymentIntentId } } });
    const booked = await tx.trip.findUnique({ where: { id: current.tripId }, select: { id: true, title: true, departureId: true, advisorId: true, _count: { select: { travelers: true } } } });
    if (booked?.departureId) {
      const quote = await tx.insuranceOffer.count({ where: { tripId: booked.id, decision: "offered" } });
      await tx.task.upsert({ where: { taskKey: `journey-booking:${booked.id}` }, update: {}, create: { taskKey: `journey-booking:${booked.id}`, tripId: booked.id, assigneeId: booked.advisorId, title: `Booked online, paid: reserve ${booked._count.travelers} ${booked._count.travelers === 1 ? "place" : "places"} with the supplier${quote ? " and send the insurance quote" : ""}`.slice(0, 190), type: "follow_up", status: "open", dueAt: /* @__PURE__ */ new Date() } });
    }
    fresh = payment.id;
    return { status: "succeeded", invoiceStatus, paymentId: payment.id, number: current.number };
  }, { timeout: 2e4 });
  if (fresh) void mailPaymentReceipt(context.prisma, fresh);
  return settled;
}
var init_invoice_settlement = __esm({
  "features/keystone/lib/invoice-settlement.ts"() {
    "use strict";
    init_prisma_result();
    init_stateMachines();
    init_trip_planning();
    init_travel();
    init_client_mail();
  }
});

// features/keystone/mutations/travel.ts
async function lockTransactionKey(tx, key) {
  await tx.$queryRaw`SELECT true AS locked FROM (SELECT pg_advisory_xact_lock(hashtextextended(${key},0))) AS acquired`;
}
function authorize(context, permission) {
  if (!permissions[permission]({ session: context.session })) throw new Error("Not authorized");
}
async function audit(tx, context, action, list45, id, before, after) {
  await tx.auditEvent.create({ data: { actorId: context.session?.itemId || null, action, targetList: list45, targetId: id, before: before ? JSON.parse(JSON.stringify(before)) : void 0, after: after ? JSON.parse(JSON.stringify(after)) : void 0, requestId: (0, import_node_crypto7.randomBytes)(12).toString("hex") } });
}
async function userFacing(run) {
  try {
    return await run();
  } catch (e) {
    const refusal = constraintRefusal(e);
    if (refusal) throw new import_graphql2.GraphQLError(refusal.message, { extensions: { code: refusal.code } });
    if (e instanceof import_graphql2.GraphQLError) throw e;
    throw new import_graphql2.GraphQLError(String(e?.message || "Request failed"), { extensions: { code: "KS_USER_INPUT_ERROR" } });
  }
}
async function command(context, operation, input, permission, run) {
  return userFacing(async () => {
    authorize(context, permission);
    if (!input?.idempotencyKey?.trim()) throw new Error("Idempotency key required");
    return guardKeystonePrismaResults(context.prisma).$transaction(async (tx) => {
      await lockTransactionKey(tx, `travel-idempotency:${input.idempotencyKey}`);
      const { attempt, replay } = await getOrCreateIdempotencyAttempt(tx, { key: input.idempotencyKey, requestPath: operation, requestParams: { ...input, actorId: context.session.itemId } });
      if (replay && attempt.recoveryPoint === "completed") return attempt.responseBody;
      const result = await run(tx);
      const json37 = JSON.parse(JSON.stringify(result));
      await updateIdempotencyAttempt(tx, attempt.id, "completed", json37, 200);
      return json37;
    }, { timeout: 2e4 });
  });
}
async function createProposalOptions(tx, proposalId, options, currencyCode) {
  for (const [sort, option] of options.entries()) {
    if (!String(option.title || "").trim()) throw new Error("Option title required");
    const o = await tx.proposalOption.create({ data: { proposalId, title: option.title, sort } });
    for (const [index, item] of (option.items || []).entries()) {
      integerMoney(item.sellCents);
      commissionCents(item.sellCents, item.estimatedCommissionBps || 0);
      await tx.proposalItem.create({ data: { optionId: o.id, title: item.title, kind: item.kind, supplierId: item.supplierId || null, details: item.details || "", sellCents: item.sellCents, estimatedCommissionBps: item.estimatedCommissionBps || 0, sort: index, currencyCode } });
    }
  }
}
async function partyTrip(tx, context, tripId) {
  const t = await trip(tx, String(tripId || ""));
  if (t.advisorId !== context.session.itemId && !permissions.canManageRoles({ session: context.session })) throw new Error("Only the assigned advisor may manage parties and rooms");
  if (["completed", "cancelled"].includes(t.status)) throw new Error("Trip is closed");
  return t;
}
async function partyTravelerIds(tx, t, raw, exceptPartyId) {
  const ids = [...new Set((Array.isArray(raw) ? raw : []).map(String))];
  if (!ids.length) return ids;
  const found = await tx.traveler.findMany({ where: { id: { in: ids }, trips: { some: { id: t.id } } }, select: { id: true } });
  if (found.length !== ids.length) throw new Error("Traveler is not on this trip");
  const other = await tx.tripParty.findFirst({ where: { tripId: t.id, ...exceptPartyId ? { NOT: { id: exceptPartyId } } : {}, travelers: { some: { id: { in: ids } } } }, select: { name: true } });
  if (other) throw new Error(`A traveler is already in the party "${other.name}"`);
  return ids;
}
async function createInvoice(tx, context, t, lines, dueAt, fixedToken, partyId) {
  if (!lines?.length) throw new Error("Invoice lines required");
  let total = 0;
  for (const l of lines) {
    if (!["planning_fee", "component_deposit", "component_final", "insurance"].includes(l.kind)) throw new Error("Choose a line kind: planning fee, component deposit, component final or insurance");
    integerMoney(l.amountCents);
    total += l.amountCents;
  }
  integerMoney(total);
  const token = fixedToken || (0, import_node_crypto7.randomBytes)(32).toString("base64url");
  const collection = await tx.paymentCollection.create({ data: { amount: total, currencyCode: t.currencyCode } });
  const invoice = await tx.clientInvoice.create({ data: { tripId: t.id, number: code25("INV"), status: "sent", totalCents: total, collectedCents: 0, dueAt: dueAt ? new Date(dueAt) : /* @__PURE__ */ new Date(), publicToken: hash2(token), currencyCode: t.currencyCode, paymentCollectionId: collection.id, ...partyId ? { partyId } : {} } });
  for (const l of lines) await tx.clientInvoiceLine.create({ data: { invoiceId: invoice.id, description: l.description, amountCents: l.amountCents, unitPriceCents: l.amountCents, quantity: 1, feesCents: 0, taxCents: 0, kind: l.kind, currencyCode: t.currencyCode, snapshot: { description: l.description, amountCents: l.amountCents, quantity: 1, feesCents: 0, taxCents: 0, kind: l.kind } } });
  await matchScheduleRows(tx, t.id, invoice.id, lines);
  await audit(tx, context, "invoice", "ClientInvoice", invoice.id, null, invoice);
  return { invoice, token };
}
async function taskForChange(tx, context, taskId) {
  const found = await tx.task.findUnique({ where: { id: String(taskId || "") } });
  if (!found) throw new Error("Task not found");
  const t = found.tripId ? await trip(tx, found.tripId) : null;
  const task = await tx.task.findUnique({ where: { id: found.id } });
  const owner = task.assigneeId || t?.advisorId || null;
  if (owner && owner !== context.session.itemId && !permissions.canManageRoles({ session: context.session })) throw new Error("Only the assigned advisor or a manager can change this task");
  return { task, trip: t };
}
async function itineraryTrip(tx, context, tripId) {
  const t = await trip(tx, tripId);
  if (t.advisorId !== context.session.itemId && !permissions.canManageRoles({ session: context.session })) throw new Error("Only the assigned advisor may edit the itinerary");
  if (["completed", "cancelled"].includes(t.status)) throw new Error("Trip is closed");
  return t;
}
async function trip(tx, id) {
  await lockTransactionKey(tx, `travel-trip:${id}`);
  const row = await tx.trip.findUnique({ where: { id } });
  if (!row) throw new Error("Trip not found");
  return row;
}
async function clientBalanceCents(tx, tripId) {
  const t = await tx.trip.findUnique({ where: { id: tripId }, include: { components: true, invoices: { where: { status: { notIn: ["void", "refunded"] } } } } });
  const collectible = t.components.filter((c) => c.bookingStatus !== "cancelled" && c.paymentModel === "agency_collects").reduce((n, c) => n + c.sellCents, t.planningFeeCents);
  return collectible - t.invoices.reduce((n, i) => n + i.collectedCents, 0);
}
async function transition(tx, context, row, next) {
  assertTransition(row.status, next);
  if (["paid_in_full", "traveling", "completed"].includes(next) && await clientBalanceCents(tx, row.id) > 0) throw new Error("Client balance must be zero before this status");
  const changed = await tx.trip.updateMany({ where: { id: row.id, status: row.status }, data: { status: next } });
  if (changed.count !== 1) throw new Error("Trip changed concurrently");
  await audit(tx, context, "transition", "Trip", row.id, { status: row.status }, { status: next });
}
async function postFunds(tx, context, input) {
  await trip(tx, input.tripId);
  const entries = await tx.clientFundsEntry.findMany({ where: { tripId: input.tripId } });
  const balance = entries.reduce((n, e) => n + fundsDelta(e.entryType, e.amountCents), 0);
  const amount = integerMoney(input.amountCents, input.entryType === "reversal");
  fundsAfter(balance, fundsDelta(input.entryType, amount));
  if (input.componentId) {
    const c = await tx.tripComponent.findUnique({ where: { id: input.componentId } });
    if (!c || c.tripId !== input.tripId || c.paymentModel !== "agency_collects") throw new Error("Component is not collected by this trip");
  }
  if (input.entryType === "transfer_planning_fee") {
    const lines = await tx.clientInvoiceLine.aggregate({ where: { invoice: { tripId: input.tripId, status: "paid" }, kind: "planning_fee" }, _sum: { amountCents: true } });
    const prior = entries.filter((e) => e.entryType === "transfer_planning_fee").reduce((n, e) => n + e.amountCents, 0);
    if (amount + prior > (lines._sum.amountCents || 0)) throw new Error("Planning fee transfer exceeds paid planning invoices");
  }
  const row = await tx.clientFundsEntry.create({ data: { tripId: input.tripId, componentId: input.componentId || null, entryType: input.entryType, amountCents: amount, currencyCode: input.currencyCode || "USD", reference: input.reference || "", reason: input.reason || "", occurredAt: /* @__PURE__ */ new Date(), entryKey: input.entryKey || (0, import_node_crypto7.randomBytes)(16).toString("hex") } });
  if (input.reverseOfId) {
    const linked = await tx.clientFundsEntry.updateMany({ where: { id: input.reverseOfId, reversedById: null }, data: { reversedById: row.id } });
    if (linked.count !== 1) throw new Error("Entry already reversed");
  }
  await audit(tx, context, "post", "ClientFundsEntry", row.id, null, { entryType: row.entryType, amountCents: row.amountCents });
  return row;
}
async function refundClientPayment(context, input) {
  return userFacing(async () => {
    authorize(context, "canIssueRefunds");
    return refundClientPaymentRun(context, input);
  });
}
async function refundClientPaymentRun(context, input) {
  const actorId = context.session.itemId;
  const key = String(input.idempotencyKey || "").trim();
  if (!key) throw new Error("Idempotency key required");
  const reason = String(input.reason || "").trim();
  if (!reason) throw new Error("Reason required");
  const amount = integerMoney(input.amountCents);
  const db = guardKeystonePrismaResults(context.prisma);
  const refundKey = `refund:${key}`;
  const reserved = await db.$transaction(async (tx) => {
    const pay2 = await tx.payment.findUnique({ where: { id: input.paymentId }, include: { order: true } });
    if (!pay2 || !pay2.order) throw new Error("Payment not found");
    await trip(tx, pay2.order.tripId);
    const existing = await tx.refund.findUnique({ where: { idempotencyKey: refundKey } });
    if (existing) {
      if (existing.paymentId !== pay2.id || existing.amount !== amount || existing.reason !== reason) throw new Error("Idempotency key was already used with a different refund");
      return { refund: existing, pay: pay2, replay: true };
    }
    if (!["succeeded", "partially_refunded"].includes(pay2.status)) throw new Error("Payment is not refundable");
    if (!pay2.providerPaymentId) throw new Error("Manual payments are refunded outside the system");
    const pending = await tx.refund.aggregate({ where: { paymentId: pay2.id, status: { in: ["processing", "unknown"] } }, _sum: { amount: true } });
    assertRefundAmount(amount, refundableRemaining(pay2.amount, pay2.refundedAmount, pending._sum.amount || 0));
    const funds = (await tx.clientFundsEntry.findMany({ where: { tripId: pay2.order.tripId } })).reduce((n, e) => n + fundsDelta(e.entryType, e.amountCents), 0);
    const inFlight = await tx.refund.aggregate({ where: { order: { tripId: pay2.order.tripId }, status: { in: ["processing", "unknown"] } }, _sum: { amount: true } });
    if (funds - (inFlight._sum.amount || 0) - amount < 0) throw new Error("The trip holds less client money than this refund (the rest was paid to suppliers). Nothing was sent to the card.");
    const settings = await tx.agencySettings.findFirst();
    const threshold = settings?.refundApprovalThresholdCents ?? 5e4;
    if (requiresApproval(amount, threshold)) await consumeManagerApproval(tx, { approvalId: input.approvalId, actorId, actionType: "refund_payment", targetId: pay2.id, amountCents: amount, reason, entityType: "Payment", entityId: pay2.id });
    const refund2 = await tx.refund.create({ data: { idempotencyKey: refundKey, amount, currencyCode: pay2.currencyCode, status: "processing", reason, paymentId: pay2.id, orderId: pay2.orderId, requestedById: actorId, approvedById: input.approvalId ? (await tx.managerApproval.findUnique({ where: { id: input.approvalId } }))?.approvedById || null : null } });
    await audit(tx, context, "refund_requested", "Payment", pay2.id, null, { refundId: refund2.id, amountCents: amount, reason });
    return { refund: refund2, pay: pay2, replay: false };
  }, { timeout: 2e4, isolationLevel: "Serializable" });
  const { refund, pay } = reserved;
  if (refund.status === "succeeded") return { refundId: refund.id, status: "succeeded", amountCents: refund.amount };
  if (refund.status === "failed") return { refundId: refund.id, status: "failed", amountCents: refund.amount };
  const { refundPayment: refundPayment2 } = await Promise.resolve().then(() => (init_paymentProviderAdapter(), paymentProviderAdapter_exports));
  let result = null, final = "unknown";
  try {
    result = await refundPayment2({ provider: stripeProvider, paymentId: pay.providerPaymentId, amount: refund.amount, currency: pay.currencyCode, idempotencyKey: refundKey });
    final = result.status === "succeeded" ? "succeeded" : ["failed", "canceled"].includes(result.status) ? "failed" : "unknown";
  } catch {
    final = "unknown";
  }
  return finishRefund(context, db, refund, pay, result, final, reason, input.componentId || null);
}
async function finishRefund(context, db, refund, pay, result, final, reason, componentId) {
  let posted = false;
  const done = await db.$transaction(async (tx) => {
    await trip(tx, pay.order.tripId);
    const moved = await tx.refund.updateMany({ where: { id: refund.id, status: { in: ["processing", "unknown"] } }, data: { status: final, providerRefundId: result?.refundId || null, providerData: result?.data ? JSON.parse(JSON.stringify({ id: result.refundId, status: result.status, amount: result.amount })) : void 0, processedAt: final === "succeeded" ? /* @__PURE__ */ new Date() : null } });
    if (moved.count !== 1 || final !== "succeeded") return { refundId: refund.id, status: final, amountCents: refund.amount };
    posted = true;
    const p2 = await tx.payment.update({ where: { id: pay.id }, data: { refundedAmount: { increment: refund.amount } } });
    await tx.payment.update({ where: { id: pay.id }, data: { status: p2.refundedAmount >= p2.amount ? "refunded" : "partially_refunded" } });
    const inv = await tx.clientInvoice.findUnique({ where: { id: pay.orderId } });
    if (inv && ["paid", "partially_paid"].includes(inv.status)) {
      const all = await tx.payment.findMany({ where: { orderId: inv.id, status: { in: ["succeeded", "partially_refunded", "refunded"] } }, select: { amount: true, refundedAmount: true } });
      if (all.length && all.every((x) => x.refundedAmount >= x.amount)) {
        assertMove("clientInvoice", inv.status, "refunded");
        await tx.clientInvoice.updateMany({ where: { id: inv.id, status: inv.status }, data: { status: "refunded" } });
      }
    }
    const entry = await postFunds(tx, context, { tripId: pay.order.tripId, componentId, entryType: "refund_to_client", amountCents: refund.amount, currencyCode: pay.currencyCode, reference: refund.id, reason, entryKey: `refund:${refund.id}` });
    await audit(tx, context, "refund", "Payment", pay.id, { refundedAmount: pay.refundedAmount }, { refundedAmount: p2.refundedAmount, refundId: refund.id, fundsEntryId: entry.id, reason });
    return { refundId: refund.id, status: "succeeded", amountCents: refund.amount };
  }, { timeout: 2e4 });
  if (posted) void mailRefund(context.prisma, refund.id);
  return done;
}
async function checkClientRefund(context, input) {
  return userFacing(async () => {
    authorize(context, "canIssueRefunds");
    const db = guardKeystonePrismaResults(context.prisma);
    const refund = await db.refund.findUnique({ where: { id: String(input.refundId || "") } });
    if (!refund) throw new Error("Refund not found");
    if (!["processing", "unknown"].includes(refund.status)) return { refundId: refund.id, status: refund.status, amountCents: refund.amount };
    const pay = await db.payment.findUnique({ where: { id: refund.paymentId }, include: { order: true } });
    if (!pay?.providerPaymentId || !pay.order) throw new Error("Payment not found");
    const { getPaymentStatus: getPaymentStatus2 } = await Promise.resolve().then(() => (init_paymentProviderAdapter(), paymentProviderAdapter_exports));
    const status = await getPaymentStatus2({ provider: stripeProvider, paymentId: pay.providerPaymentId });
    const found = (status.refunds || []).find((r) => r.id === refund.providerRefundId || r.metadata?.restaurantRefundKey === refund.idempotencyKey);
    if (found) {
      const final = found.status === "succeeded" ? "succeeded" : ["failed", "canceled"].includes(found.status) ? "failed" : "unknown";
      return finishRefund(context, db, refund, pay, { refundId: found.id, status: found.status, amount: found.amount, data: found }, final, refund.reason, null);
    }
    if (status.refundsComplete && Date.now() - new Date(refund.createdAt).getTime() > 12e4) return finishRefund(context, db, refund, pay, null, "failed", refund.reason, null);
    return { refundId: refund.id, status: refund.status, amountCents: refund.amount };
  });
}
async function documentTrip(db, context, tripId) {
  const t = await db.trip.findUnique({ where: { id: tripId } });
  if (!t) throw new Error("Trip not found");
  if (t.advisorId !== context.session.itemId && !permissions.canManageRoles({ session: context.session })) throw new Error("Only the assigned advisor may manage this trip's documents");
  return t;
}
async function loadDocument(context, permission, documentId) {
  authorize(context, permission);
  const d = await context.prisma.document.findUnique({ where: { id: String(documentId || "") } });
  if (!d || !d.tripId) throw new Error("Document not found");
  await documentTrip(context.prisma, context, d.tripId);
  return d;
}
function travelWindow(input) {
  const day = (v) => {
    if (!v) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v))) throw new import_graphql2.GraphQLError("Travel dates must be valid dates");
    const d = /* @__PURE__ */ new Date(`${v}T00:00:00.000Z`);
    if (Number.isNaN(d.getTime())) throw new import_graphql2.GraphQLError("Travel dates must be valid dates");
    return d;
  };
  const start = day(input.travelWindowStart), end = day(input.travelWindowEnd);
  if (start && end && end < start) throw new import_graphql2.GraphQLError("The latest return date must be after the earliest departure date");
  return { ...start ? { travelWindowStart: start } : {}, ...end ? { travelWindowEnd: end } : {} };
}
async function submitInquiry(_root, { input }, context) {
  if (!input.name?.trim() || !/^\S+@\S+\.\S+$/.test(input.email || "")) throw new import_graphql2.GraphQLError("Name and valid email required");
  const tripType = input.tripType || "family";
  if (!["honeymoon", "family", "group", "corporate", "cruise", "adventure"].includes(tripType)) throw new import_graphql2.GraphQLError("Choose a trip type from the list");
  const row = await guardKeystonePrismaResults(context.prisma).inquiry.create({ data: { name: input.name.slice(0, 200), email: input.email.slice(0, 254), phone: input.phone?.slice(0, 80) || "", destinations: input.destinations?.slice(0, 2e3) || "", tripType, partySize: input.partySize || 1, budgetCents: integerMoney(input.budgetCents || 0), ...travelWindow(input), status: "new", source: "website", currencyCode: "USD" } });
  void mailInquiryReceived(context.prisma, row);
  return { id: row.id };
}
async function proposalForToken(context, token) {
  if (!token || token.length < 32) throw refuse("Proposal not found");
  const p2 = await context.prisma.proposal.findFirst({ where: { publicToken: hash2(token) }, include: { options: { include: { items: { orderBy: { sort: "asc" } } } }, trip: { select: { id: true, title: true, status: true, currencyCode: true } } } });
  if (!p2 || !["sent", "viewed", "accepted"].includes(p2.status)) throw refuse("Proposal not found");
  return p2;
}
async function viewProposal(_root, { token }, context) {
  const p2 = await proposalForToken(context, token);
  if (p2.status === "sent") await guardKeystonePrismaResults(context.prisma).$transaction(async (tx) => {
    const r = await tx.proposal.updateMany({ where: { id: p2.id, status: "sent" }, data: { status: "viewed" } });
    if (r.count) await audit(tx, context, "view", "Proposal", p2.id, { status: "sent" }, { status: "viewed" });
  });
  let deposit = null;
  if (p2.status === "accepted" && p2.depositBps > 0) {
    const inv = await context.prisma.clientInvoice.findFirst({ where: { publicToken: hash2(depositToken(token)) }, select: { number: true, status: true } });
    if (inv && inv.status !== "void") deposit = { invoiceToken: depositToken(token), number: inv.number, paid: ["paid", "refunded"].includes(inv.status), refunded: inv.status === "refunded" };
  }
  return { id: p2.id, version: p2.version, status: p2.status, introNote: p2.introNote, depositBps: p2.depositBps || 0, deposit, trip: p2.trip, options: p2.options.map((o) => ({ id: o.id, title: o.title, items: o.items.map((i) => ({ id: i.id, title: i.title, details: i.details, kind: i.kind, sellCents: i.sellCents, currencyCode: i.currencyCode })) })) };
}
async function acceptedResult(tx, p2, token) {
  if (!(p2.depositBps > 0)) return { id: p2.id, status: "accepted" };
  const inv = await tx.clientInvoice.findFirst({ where: { publicToken: hash2(depositToken(token)) }, select: { number: true, status: true } });
  return inv ? { id: p2.id, status: "accepted", deposit: { invoiceToken: depositToken(token), number: inv.number, paid: inv.status === "paid" } } : { id: p2.id, status: "accepted" };
}
async function acceptProposal(_root, { token, optionId, name, idempotencyKey }, context) {
  const proof = await proposalForToken(context, token);
  if (!name?.trim() || !idempotencyKey) throw refuse("Name and idempotency key required");
  let depositInvoiceId = "";
  const accepted = await guardKeystonePrismaResults(context.prisma).$transaction(async (tx) => {
    await trip(tx, proof.tripId);
    const p2 = await tx.proposal.findUnique({ where: { id: proof.id }, include: { options: { include: { items: true } } } });
    if (p2.status === "accepted") return acceptedResult(tx, p2, token);
    if (!["sent", "viewed"].includes(p2.status)) throw refuse("Proposal no longer available");
    const option = p2.options.find((o) => o.id === optionId);
    if (!option) throw refuse("Option not found");
    const snapshot = { proposalId: p2.id, version: p2.version, optionId, name: name.trim(), acceptedAt: (/* @__PURE__ */ new Date()).toISOString(), items: option.items.map((i) => ({ title: i.title, details: i.details, kind: i.kind, sellCents: i.sellCents, quantity: 1, feesCents: 0, taxCents: 0, currencyCode: i.currencyCode, supplierId: i.supplierId, estimatedCommissionBps: i.estimatedCommissionBps })) };
    await tx.proposal.update({ where: { id: p2.id }, data: { status: "accepted", acceptedByName: name.trim(), acceptedAt: /* @__PURE__ */ new Date(), acceptedSnapshot: snapshot, acceptedSnapshotHash: hash2(JSON.stringify(snapshot)) } });
    for (const i of option.items) await tx.tripComponent.create({ data: { tripId: p2.tripId, supplierId: i.supplierId, title: i.title, kind: i.kind, sellCents: i.sellCents, currencyCode: i.currencyCode, commissionBps: i.estimatedCommissionBps, commissionCents: commissionCents(i.sellCents, i.estimatedCommissionBps), bookingStatus: "quoted", paymentModel: "client_pays_supplier", commissionStatus: "expected", purchaseSnapshot: snapshot.items.find((x) => x.title === i.title) } });
    const t = await tx.trip.findUnique({ where: { id: p2.tripId } });
    if (t.status === "proposal_sent") await transition(tx, context, t, "accepted");
    if (t.inquiryId) {
      const q = await tx.inquiry.findUnique({ where: { id: t.inquiryId } });
      if (q && !["won", "lost"].includes(q.status)) {
        await tx.inquiry.update({ where: { id: q.id }, data: { status: "won", lostReason: "" } });
        await audit(tx, context, "move", "Inquiry", q.id, { status: q.status }, { status: "won", tripId: t.id });
      }
    }
    await audit(tx, context, "accept", "Proposal", p2.id, { status: p2.status }, { status: "accepted", snapshotHash: hash2(JSON.stringify(snapshot)), depositBps: p2.depositBps || 0 });
    const depositCents = depositCentsFor(option.items, p2.depositBps || 0);
    if (depositCents > 0) {
      const fresh = await tx.trip.findUnique({ where: { id: p2.tripId } });
      depositInvoiceId = (await createInvoice(tx, context, fresh, [{ description: `Deposit \xB7 ${option.title} (${(p2.depositBps / 100).toString()}%)`, amountCents: depositCents, kind: "component_deposit" }], /* @__PURE__ */ new Date(), depositToken(token))).invoice.id;
    }
    return acceptedResult(tx, p2, token);
  }, { timeout: 2e4 });
  if (depositInvoiceId) void mailInvoice(context.prisma, depositInvoiceId, depositToken(token));
  return accepted;
}
async function viewItinerary(_root, { token }, context) {
  if (!token || token.length < 32) throw refuse("Itinerary not found");
  const t = await context.prisma.trip.findFirst({ where: { itineraryToken: hash2(token) }, select: { tripNumber: true, title: true, startDate: true, endDate: true, days: { orderBy: { date: "asc" }, select: { date: true, title: true, items: { orderBy: { sort: "asc" }, select: { title: true, time: true, location: true, notes: true } } } } } });
  if (!t) throw refuse("Itinerary not found");
  return t;
}
function signedTripToken(tripId) {
  const secret2 = process.env.SESSION_SECRET;
  if (!secret2) return null;
  return `t.${tripId}.${(0, import_node_crypto7.createHmac)("sha256", secret2).update(`trip-portal:${tripId}`).digest("base64url")}`;
}
function tripIdFromSignedToken(token) {
  const m = /^t\.([a-z0-9]{20,40})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!m) return null;
  const good = signedTripToken(m[1]);
  if (!good) return null;
  const a = Buffer.from(good), b = Buffer.from(token);
  return a.length === b.length && (0, import_node_crypto7.timingSafeEqual)(a, b) ? m[1] : null;
}
async function tripByPortalToken(db, token) {
  if (!token || token.length < 32) return null;
  const signed = tripIdFromSignedToken(token);
  if (signed) {
    const t2 = await db.trip.findUnique({ where: { id: signed }, select: { id: true } });
    return t2 || null;
  }
  const party = await db.tripParty.findFirst({ where: { portalToken: hash2(token) }, select: { id: true, tripId: true, name: true } });
  if (party?.tripId) return { id: party.tripId, partyId: party.id, partyName: party.name };
  const t = await db.trip.findFirst({ where: { itineraryToken: hash2(token) }, select: { id: true } });
  if (t) return t;
  const p2 = await db.proposal.findFirst({ where: { publicToken: hash2(token), status: { in: ["sent", "viewed", "accepted"] } }, select: { tripId: true } });
  return p2?.tripId ? { id: p2.tripId } : null;
}
async function findInvoiceByToken(db, token, extra = {}) {
  if (!token || token.length < 32) return null;
  const m = /^p\.([a-z0-9]{20,40})\.(.{32,})$/i.exec(token);
  if (m) {
    const t = await tripByPortalToken(db, m[2]);
    if (!t) return null;
    return db.clientInvoice.findFirst({ where: { id: m[1], tripId: t.id, partyId: t.partyId ?? null }, ...extra });
  }
  return db.clientInvoice.findFirst({ where: { publicToken: hash2(token) }, ...extra });
}
async function invoiceForToken(context, token) {
  if (!token || token.length < 32) throw refuse("Invoice not found");
  const i = await findInvoiceByToken(context.prisma, token);
  if (!i || ["void", "paid", "refunded"].includes(i.status)) throw refuse("Invoice not payable");
  const tr = await context.prisma.trip.findUnique({ where: { id: i.tripId }, select: { status: true } });
  if (tr?.status === "cancelled") throw refuse("Trip is cancelled; this invoice cannot be paid");
  return i;
}
async function payInvoice(_root, { token, idempotencyKey }, context) {
  const { createPayment: createPayment2 } = await Promise.resolve().then(() => (init_paymentProviderAdapter(), paymentProviderAdapter_exports));
  const inv = await invoiceForToken(context, token);
  if (!idempotencyKey) throw refuse("Idempotency key required");
  const amount = inv.totalCents - inv.collectedCents;
  const open = await context.prisma.paymentSession.findFirst({ where: { paymentCollectionId: inv.paymentCollectionId, isSelected: true, amount }, orderBy: { createdAt: "desc" } });
  if (open && open.data?.clientSecret) return { clientSecret: open.data.clientSecret, paymentIntentId: open.data.paymentIntentId, amountCents: open.amount };
  const existing = await context.prisma.paymentSession.findUnique({ where: { idempotencyKey: `inv:${inv.id}:${idempotencyKey}` } });
  if (existing) return { clientSecret: existing.data.clientSecret, paymentIntentId: existing.data.paymentIntentId, amountCents: existing.amount };
  const intent = await createPayment2({ provider: stripeProvider, order: { id: inv.id, orderNumber: inv.number }, amount, currency: inv.currencyCode, idempotencyKey: `inv:${inv.id}:${idempotencyKey}` });
  await context.prisma.paymentSession.create({ data: { amount, currencyCode: inv.currencyCode, idempotencyKey: `inv:${inv.id}:${idempotencyKey}`, paymentCollectionId: inv.paymentCollectionId, isSelected: true, isInitiated: true, data: { clientSecret: intent.clientSecret, paymentIntentId: intent.paymentIntentId } } });
  return { clientSecret: intent.clientSecret, paymentIntentId: intent.paymentIntentId, amountCents: amount };
}
async function refundLatePayment(context, token, paymentIntentId, invoiceId) {
  const db = context.prisma;
  const inv = invoiceId ? await db.clientInvoice.findUnique({ where: { id: invoiceId } }) : await findInvoiceByToken(db, String(token || ""));
  if (!inv) return false;
  const tr = await db.trip.findUnique({ where: { id: inv.tripId }, select: { status: true } });
  if (!["void", "refunded"].includes(inv.status) && tr?.status !== "cancelled") return false;
  const session = await db.paymentSession.findFirst({ where: { paymentCollectionId: inv.paymentCollectionId, data: { path: ["paymentIntentId"], equals: paymentIntentId } } });
  if (!session) return false;
  if (await db.payment.findUnique({ where: { idempotencyKey: `stripe:${paymentIntentId}` }, select: { id: true } })) return false;
  const { getPaymentStatus: getPaymentStatus2, refundPayment: refundPayment2 } = await Promise.resolve().then(() => (init_paymentProviderAdapter(), paymentProviderAdapter_exports));
  const status = await getPaymentStatus2({ provider: stripeProvider, paymentId: paymentIntentId });
  if (status.status !== "succeeded") return false;
  const key = `late-payment:${paymentIntentId}`;
  if (!(status.refunds || []).some((r) => r.metadata?.restaurantRefundKey === key && r.status !== "failed" && r.status !== "canceled")) await refundPayment2({ provider: stripeProvider, paymentId: paymentIntentId, amount: status.amount, currency: inv.currencyCode, idempotencyKey: key });
  await db.auditEvent.create({ data: { actorId: null, action: "refund_late_payment", targetList: "ClientInvoice", targetId: inv.id, after: { providerPaymentId: paymentIntentId, amountCents: status.amount } } });
  return true;
}
async function confirmInvoicePayment(_root, { token, paymentIntentId }, context) {
  const { getPaymentStatus: getPaymentStatus2 } = await Promise.resolve().then(() => (init_paymentProviderAdapter(), paymentProviderAdapter_exports));
  if (token && token.length >= 32 && paymentIntentId) {
    const settled = await findInvoiceByToken(context.prisma, token, { select: { id: true, number: true, status: true } });
    if (settled) {
      const done = await context.prisma.payment.findUnique({ where: { idempotencyKey: `stripe:${paymentIntentId}` }, select: { id: true, orderId: true, status: true } });
      if (done && done.orderId === settled.id && done.status === "succeeded") return { status: "succeeded", invoiceStatus: settled.status, paymentId: done.id, number: settled.number };
    }
  }
  const inv = await invoiceForToken(context, token).catch(async (e) => {
    if (paymentIntentId && await refundLatePayment(context, token, paymentIntentId)) return null;
    throw e;
  });
  if (!inv) return { status: "refunded", message: "This invoice was withdrawn before your payment went through, so the payment was refunded in full." };
  const session = await context.prisma.paymentSession.findFirst({ where: { paymentCollectionId: inv.paymentCollectionId, data: { path: ["paymentIntentId"], equals: paymentIntentId } } });
  if (!session) throw refuse("Payment not found");
  const status = await getPaymentStatus2({ provider: stripeProvider, paymentId: paymentIntentId });
  if (status.status !== "succeeded" || status.amount !== session.amount || status.currencyCode !== inv.currencyCode) return { status: status.status };
  const { settleInvoicePayment: settleInvoicePayment2 } = await Promise.resolve().then(() => (init_invoice_settlement(), invoice_settlement_exports));
  return settleInvoicePayment2(context, { paymentIntentId, amount: status.amount, currencyCode: status.currencyCode, invoiceId: inv.id });
}
async function destinationsWithPhoto(context, where) {
  const rows = await guardKeystonePrismaResults(context.prisma).destination.findMany({ where, orderBy: { name: "asc" }, select: { id: true, ...DESTINATION_SELECT }, take: 100 });
  const photos = rows.length ? await context.sudo().query.Destination.findMany({ where: { id: { in: rows.map((r) => r.id) } }, query: "id photo { url width height }" }).catch(() => []) : [];
  const byId = new Map(photos.map((p2) => [p2.id, p2.photo]));
  return rows.map(({ id, ...r }) => ({ ...r, photo: byId.get(id) || null }));
}
async function publicDestinations(_root, _args, context) {
  return destinationsWithPhoto(context, {});
}
async function publicDestination(_root, { slug }, context) {
  if (!/^[a-z0-9-]{1,80}$/.test(slug || "")) return null;
  return (await destinationsWithPhoto(context, { slug }))[0] || null;
}
async function publicAgency(_root, _args, context) {
  const a = await context.prisma.agencySettings.findFirst({ select: { id: true, name: true, address: true, email: true, phone: true, tagline: true, heroTitle: true, heroText: true, testimonialQuote: true, testimonialAuthor: true, testimonialStars: true, reasons: true } });
  const photos = a ? (await context.sudo().query.AgencySettings.findMany({ where: { id: { equals: a.id } }, take: 1, query: "heroPhoto { url width height } testimonialPhoto { url width height }" }).catch(() => []))[0] : null;
  return { name: a?.name || "", address: a?.address || "", email: a?.email || "", phone: a?.phone || "", tagline: a?.tagline || "", heroTitle: a?.heroTitle || "", heroText: a?.heroText || "", heroPhoto: photos?.heroPhoto || null, testimonialQuote: a?.testimonialQuote || "", testimonialAuthor: a?.testimonialAuthor || "", testimonialStars: a?.testimonialStars || 0, testimonialPhoto: photos?.testimonialPhoto || null, reasons: String(a?.reasons || "").split(/\r?\n/).map((r) => r.trim()).filter(Boolean).slice(0, 6) };
}
async function viewInvoice(_root, { token }, context) {
  if (!token || token.length < 32) throw refuse("Invoice not found");
  const i = await findInvoiceByToken(guardKeystonePrismaResults(context.prisma), token, { select: INVOICE_VIEW });
  if (!i || i.status === "draft") throw refuse("Invoice not found");
  const { payments, tripId, partyId, ...rest } = i;
  return { ...rest, tripToken: partyId ? null : signedTripToken(tripId), refundedCents: (payments || []).reduce((n, x) => n + (x.refundedAmount || 0), 0) };
}
async function viewTripPortal(_root, { token }, context) {
  const db = guardKeystonePrismaResults(context.prisma);
  const ref = await tripByPortalToken(db, token);
  if (!ref) throw refuse("Trip not found");
  const t = await db.trip.findUnique({ where: { id: ref.id }, select: {
    id: true,
    tripNumber: true,
    title: true,
    status: true,
    startDate: true,
    endDate: true,
    currencyCode: true,
    days: { orderBy: { date: "asc" }, select: { date: true, title: true, items: { orderBy: { sort: "asc" }, select: { title: true, time: true, location: true, notes: true } } } },
    invoices: { where: { status: { notIn: ["draft", "void"] }, partyId: ref.partyId ?? null }, orderBy: { dueAt: "asc" }, select: { id: true, number: true, status: true, totalCents: true, collectedCents: true, dueAt: true, currencyCode: true, payments: { select: { refundedAmount: true } } } },
    schedule: { where: { status: "due" }, orderBy: { dueAt: "asc" }, select: { dueAt: true } },
    rooms: { where: ref.partyId ? { partyId: ref.partyId } : { id: "none" }, orderBy: { label: "asc" }, select: { label: true, roomType: true, guests: { select: { id: true } } } }
  } });
  if (!t) throw refuse("Trip not found");
  const open = t.invoices.filter((i) => !["paid", "refunded"].includes(i.status) && i.totalCents > i.collectedCents);
  const balanceCents = open.reduce((n, i) => n + (i.totalCents - i.collectedCents), 0);
  const dates = [...open.map((i) => i.dueAt), ...ref.partyId ? [] : t.schedule.map((s) => s.dueAt)].filter(Boolean).map((d) => new Date(d).getTime());
  return {
    ...ref.partyId ? { partyName: ref.partyName, rooms: t.rooms.map((r) => ({ label: r.label, roomType: r.roomType, guests: r.guests.length })) } : {},
    tripNumber: t.tripNumber,
    title: t.title,
    status: t.status,
    startDate: t.startDate,
    endDate: t.endDate,
    currencyCode: t.currencyCode,
    days: t.days,
    balanceCents,
    nextDueAt: dates.length ? new Date(Math.min(...dates)).toISOString() : null,
    invoices: t.invoices.map((i) => ({ number: i.number, status: i.status, totalCents: i.totalCents, collectedCents: i.collectedCents, refundedCents: (i.payments || []).reduce((n, x) => n + (x.refundedAmount || 0), 0), dueAt: i.dueAt, currencyCode: i.currencyCode, payToken: ["paid", "refunded"].includes(i.status) || t.status === "cancelled" ? null : `p.${i.id}.${token}` }))
  };
}
async function lookupBooking(_root, { email, code: code26 }, context) {
  const mail = String(email || "").trim().toLowerCase(), ref = String(code26 || "").trim().toUpperCase();
  if (!/^\S+@\S+\.\S+$/.test(mail) || !/^(TR|INV)-[A-Z0-9]{16}$/.test(ref)) throw refuse("Booking not found");
  const db = guardKeystonePrismaResults(context.prisma);
  const trip2 = await db.trip.findFirst({ where: { client: { email: { equals: mail, mode: "insensitive" } }, OR: [{ tripNumber: ref }, { invoices: { some: { number: ref } } }] }, select: { id: true, tripNumber: true, title: true, status: true, startDate: true, endDate: true, invoices: { select: { number: true, status: true, totalCents: true, collectedCents: true, currencyCode: true, payments: { select: { refundedAmount: true } } } } } });
  if (!trip2) throw refuse("Booking not found");
  const { id: tripId, ...found } = trip2;
  return { ...found, tripToken: signedTripToken(tripId), invoices: trip2.invoices.map(({ payments, ...i }) => ({ ...i, refundedCents: (payments || []).reduce((n, x) => n + (x.refundedAmount || 0), 0) })) };
}
var import_graphql2, import_node_crypto7, hash2, SUPPLIER_KINDS, code25, refuse, partyName, depositToken, depositBpsOf, depositCentsFor, closeHoldTask, taskNote, objectOf, operators, stripeProvider, DESTINATION_SELECT, INVOICE_VIEW;
var init_travel = __esm({
  "features/keystone/mutations/travel.ts"() {
    "use strict";
    import_graphql2 = require("graphql");
    init_constraint_errors();
    import_node_crypto7 = require("node:crypto");
    init_insurance_offer();
    init_prisma_result();
    init_access();
    init_idempotency();
    init_travel_money();
    init_managerApproval();
    init_documents();
    init_storage();
    init_trip_copy();
    init_client_profile();
    init_passport_check();
    init_commission_forecast();
    init_csv();
    init_trip_planning();
    init_stateMachines();
    init_client_mail();
    init_trip_planning();
    init_agency_workflow();
    hash2 = (value) => (0, import_node_crypto7.createHash)("sha256").update(value).digest("hex");
    SUPPLIER_KINDS = ["hotel", "cruise_line", "tour_operator", "dmc", "airline", "consolidator", "insurer", "transfer"];
    code25 = (prefix) => `${prefix}-${(0, import_node_crypto7.randomBytes)(8).toString("hex").toUpperCase()}`;
    refuse = (message) => new import_graphql2.GraphQLError(message, { extensions: { code: "KS_USER_INPUT_ERROR" } });
    partyName = (v) => {
      const n = String(v || "").replace(/\s+/g, " ").trim();
      if (!n || n.length > 80) throw new Error("Party name required (80 characters maximum)");
      return n;
    };
    depositToken = (proposalToken) => hash2(`proposal-deposit:${proposalToken}`);
    depositBpsOf = (v) => {
      const n = v === void 0 || v === null || v === "" ? 0 : Number(v);
      if (!Number.isInteger(n) || n < 0 || n > 1e4) throw new Error("Deposit must be 0 to 100 percent");
      return n;
    };
    depositCentsFor = (items, bps23) => Math.round(items.reduce((n, i) => n + i.sellCents, 0) * bps23 / 1e4);
    closeHoldTask = (tx, componentId) => tx.task.updateMany({ where: { taskKey: `hold:${componentId}`, status: "open" }, data: { status: "cancelled" } });
    taskNote = (v) => {
      const n = String(v || "").trim();
      if (n.length > 500) throw new Error("Note must be 500 characters or fewer");
      return n;
    };
    objectOf = (d) => ({ key: d.storageKey, contentType: d.mimeType, byteSize: d.byteSize, checksumSha256: d.checksumSha256 });
    operators = {
      requestDocumentUpload: async (context, input) => {
        authorize(context, "canManageDocuments");
        if (!isObjectStorageConfigured()) throw new Error("Document storage is not configured. Uploads and downloads are unavailable until an administrator sets the S3 object storage settings.");
        assertObjectStorageConfigured();
        const v = validateDocumentUpload(input);
        const { title, mimeType } = v;
        const doc = await command(context, "requestDocumentUpload", input, "canManageDocuments", async (tx) => {
          const t = await trip(tx, input.tripId);
          await documentTrip(tx, context, t.id);
          if (input.travelerId && !await tx.traveler.findFirst({ where: { id: String(input.travelerId), trips: { some: { id: t.id } } } })) throw new Error("Traveler is not on this trip");
          const d = await tx.document.create({ data: { title, kind: v.kind, tripId: t.id, travelerId: input.travelerId || null, mimeType, byteSize: v.byteSize, checksumSha256: v.checksumSha256, storageKey: documentStorageKey(t.id, mimeType) } });
          await audit(tx, context, "request_upload", "Document", d.id, null, { title, kind: v.kind, mimeType, byteSize: v.byteSize, checksumSha256: v.checksumSha256 });
          return { id: d.id, storageKey: d.storageKey };
        });
        const signed = signObjectRequest("PUT", objectOf({ ...doc, mimeType, byteSize: v.byteSize, checksumSha256: v.checksumSha256 }));
        return { documentId: doc.id, uploadUrl: signed.url, expiresAt: signed.expiresAt, headers: Object.entries(signed.headers).map(([name, value]) => ({ name, value })) };
      },
      completeDocumentUpload: async (context, input) => {
        const doc = await loadDocument(context, "canManageDocuments", input.documentId);
        if (doc.verifiedAt) return { id: doc.id, verified: true, alreadyVerified: true };
        assertObjectStorageConfigured();
        await verifyUploadedObject(objectOf(doc));
        return command(context, "completeDocumentUpload", input, "canManageDocuments", async (tx) => {
          await trip(tx, doc.tripId);
          const done = await tx.document.updateMany({ where: { id: doc.id, verifiedAt: null }, data: { verifiedAt: /* @__PURE__ */ new Date() } });
          if (done.count === 1) await audit(tx, context, "verify_upload", "Document", doc.id, { verifiedAt: null }, { verified: true, checksumSha256: doc.checksumSha256 });
          return { id: doc.id, verified: true };
        });
      },
      documentDownloadUrl: async (context, input) => {
        const doc = await loadDocument(context, "canManageDocuments", input.documentId);
        if (!doc.verifiedAt) throw new Error("This document has not finished uploading");
        assertObjectStorageConfigured();
        const signed = signObjectRequest("GET", objectOf(doc), 120, /* @__PURE__ */ new Date(), { "response-content-disposition": documentDownloadDisposition(doc.title, doc.mimeType) });
        await context.prisma.auditEvent.create({ data: { actorId: context.session.itemId, action: "download", targetList: "Document", targetId: doc.id, requestId: (0, import_node_crypto7.randomBytes)(12).toString("hex") } });
        return { url: signed.url, expiresAt: signed.expiresAt };
      },
      saveTripTraveler: (context, input) => command(context, "saveTripTraveler", input, "canManageClients", async (tx) => {
        authorize(context, "canManageTrips");
        const t = await trip(tx, input.tripId);
        if (t.advisorId !== context.session.itemId && !permissions.canManageRoles({ session: context.session })) throw new Error("Only the assigned advisor may edit travelers");
        if (["completed", "cancelled"].includes(t.status)) throw new Error("Trip is closed");
        if (!t.clientId) throw new Error("Trip needs a client");
        const firstName = String(input.firstName || "").trim(), lastName = String(input.lastName || "").trim();
        if (!firstName || !lastName || firstName.length > 100 || lastName.length > 100) throw new Error("First and last name required (100 characters maximum)");
        const nationality = String(input.nationality || "").trim();
        if (nationality.length > 80) throw new Error("Nationality is too long");
        let old = null;
        if (input.travelerId) {
          old = await tx.traveler.findUnique({ where: { id: input.travelerId }, include: { trips: { select: { id: true } } } });
          if (!old || old.clientId !== t.clientId || !old.trips.some((x) => x.id === t.id)) throw new Error("Traveler not found in this trip");
        }
        const data = { firstName, lastName, nationality };
        const expiry = input.passportExpiresAt ? parsePassportExpiry(input.passportExpiresAt) : null;
        if (expiry) {
          data.passportExpiresAt = expiry;
          data.passportOnFile = true;
        }
        const row = old ? await tx.traveler.update({ where: { id: old.id }, data }) : await tx.traveler.create({ data: { ...data, clientId: t.clientId, trips: { connect: { id: t.id } } } });
        await audit(tx, context, "edit_traveler", "Traveler", row.id, old ? { firstName: old.firstName, lastName: old.lastName, nationality: old.nationality } : null, { firstName, lastName, nationality, ...expiry ? { passportExpiryRecorded: true } : {} });
        return { id: row.id };
      }),
      addItineraryDay: (context, input) => command(context, "addItineraryDay", input, "canManageTrips", async (tx) => {
        const t = await itineraryTrip(tx, context, input.tripId);
        const title = String(input.title || "").trim();
        if (!title || title.length > 120) throw new Error("Day title required (120 characters maximum)");
        if (!/^\d{4}-\d{2}-\d{2}/.test(String(input.date || ""))) throw new Error("Valid day date required");
        const date2 = /* @__PURE__ */ new Date(`${String(input.date).slice(0, 10)}T12:00:00.000Z`);
        if (Number.isNaN(date2.getTime())) throw new Error("Valid day date required");
        const row = await tx.itineraryDay.create({ data: { tripId: t.id, title, date: date2 } });
        await audit(tx, context, "add_day", "ItineraryDay", row.id, null, { title, date: date2 });
        return { id: row.id };
      }),
      addItineraryItem: (context, input) => command(context, "addItineraryItem", input, "canManageTrips", async (tx) => {
        const t = await itineraryTrip(tx, context, input.tripId);
        const dayRow = await tx.itineraryDay.findUnique({ where: { id: input.dayId }, include: { items: { select: { sort: true } } } });
        if (!dayRow || dayRow.tripId !== t.id) throw new Error("Itinerary day not found in this trip");
        const title = String(input.title || "").trim();
        if (!title || title.length > 160) throw new Error("Item title required (160 characters maximum)");
        const time = String(input.time || "").trim(), location = String(input.location || "").trim(), notes = String(input.notes || "").trim();
        if (time.length > 40 || location.length > 160 || notes.length > 2e3) throw new Error("Item time, location or notes too long");
        const sort = dayRow.items.reduce((n, i) => Math.max(n, i.sort || 0), -1) + 1;
        const row = await tx.itineraryItem.create({ data: { dayId: dayRow.id, title, time, location, notes, sort } });
        await audit(tx, context, "add_item", "ItineraryItem", row.id, null, { title, time, location, dayId: dayRow.id });
        return { id: row.id };
      }),
      updateTripPlanning: (context, input) => command(context, "updateTripPlanning", input, "canManageTrips", async (tx) => {
        const t = await trip(tx, input.tripId);
        if (["completed", "cancelled"].includes(t.status)) throw new Error("Trip is closed");
        const amount = planningAmount(input.planningFeeCents);
        if (amount !== t.planningFeeCents) {
          if (await tx.clientInvoiceLine.count({ where: { kind: "planning_fee", invoice: { tripId: t.id, status: { not: "void" } } } })) throw new Error("Planning fee is already invoiced");
          if (await tx.paymentSchedule.count({ where: { tripId: t.id, kind: "planning_fee", status: { in: ["invoiced", "paid"] } } })) throw new Error("Planning fee schedule is already committed");
        }
        const row = await tx.trip.update({ where: { id: t.id }, data: { planningFeeCents: amount } });
        await syncPaymentSchedule(tx, row);
        await audit(tx, context, "edit_planning_fee", "Trip", t.id, { planningFeeCents: t.planningFeeCents }, { planningFeeCents: amount });
        return { id: t.id };
      }),
      updateComponentTerms: (context, input) => command(context, "updateComponentTerms", input, "canManageTrips", async (tx) => {
        const t = await trip(tx, input.tripId);
        if (["completed", "cancelled"].includes(t.status)) throw new Error("Trip is closed");
        const c = await tx.tripComponent.findUnique({ where: { id: input.componentId } });
        if (!c || c.tripId !== t.id) throw new Error("Component not found in this trip");
        if (c.bookingStatus === "cancelled") throw new Error("Component is cancelled");
        if (await tx.paymentSchedule.count({ where: { componentId: c.id, status: { in: ["invoiced", "paid"] } } })) throw new Error("Component schedule is already committed");
        const terms = componentTerms(input, c.sellCents);
        await tx.tripComponent.update({ where: { id: c.id }, data: terms });
        await syncPaymentSchedule(tx, t);
        await audit(tx, context, "edit_payment_terms", "TripComponent", c.id, { depositCents: c.depositCents, depositDueAt: c.depositDueAt, finalDueAt: c.finalDueAt }, terms);
        return { id: c.id };
      }),
      createTripFromInquiry: (context, input) => command(context, "createTripFromInquiry", input, "canManageTrips", async (tx) => {
        await lockTransactionKey(tx, `inquiry:${String(input.inquiryId || "")}`);
        const inquiry = await tx.inquiry.findUnique({ where: { id: String(input.inquiryId || "") } });
        if (!inquiry) throw new Error("Inquiry not found");
        if (["won", "lost"].includes(inquiry.status)) throw new Error(`Inquiry is ${inquiry.status}; reopen it first`);
        let clientId = inquiry.clientId;
        if (!clientId) clientId = (await tx.client.create({ data: { name: inquiry.name, email: inquiry.email, phone: inquiry.phone } })).id;
        const named = String(inquiry.destinations || "").toLowerCase();
        const places = named ? (await tx.destination.findMany({ select: { id: true, name: true } })).filter((d) => d.name && named.includes(String(d.name).toLowerCase())) : [];
        const row = await tx.trip.create({ data: { ...places.length ? { destinations: { connect: places.map((d) => ({ id: d.id })) } } : {}, tripNumber: code25("TR"), title: input.title || inquiry.destinations, clientId, inquiryId: inquiry.id, advisorId: inquiry.assignedAdvisorId || context.session.itemId, startDate: inquiry.travelWindowStart, endDate: inquiry.travelWindowEnd, status: "planning", currencyCode: "USD" } });
        await tx.inquiry.update({ where: { id: inquiry.id }, data: { clientId, ...["new", "qualifying"].includes(inquiry.status) ? { status: "proposal" } : {} } });
        await audit(tx, context, "create", "Trip", row.id, null, row);
        return row;
      }),
      /** Lead pipeline: qualify, lose (with a reason) or reopen an inquiry. Won is set by the accepted proposal on its trip. */
      /** Correct what the client typed on the request form (a misspelt name or email, a new phone). */
      editInquiry: (context, input) => command(context, "editInquiry", input, "canManageTrips", async (tx) => {
        const id = String(input.inquiryId || "");
        await lockTransactionKey(tx, `inquiry:${id}`);
        const q = await tx.inquiry.findUnique({ where: { id } });
        if (!q) throw new Error("Inquiry not found");
        const name = requiredText(input.name, "Name", 2, 120);
        const email = String(input.email || "").trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new Error("Enter a valid email address");
        const short = (v, label, max) => {
          const t = String(v ?? "").replace(/\s+/g, " ").trim();
          if (t.length > max) throw new Error(`${label} must be ${max} characters or fewer`);
          return t;
        };
        const data = { name, email, phone: short(input.phone, "Phone", 40), destinations: short(input.destinations, "Destinations", 300) };
        await tx.inquiry.update({ where: { id }, data });
        await audit(tx, context, "edit", "Inquiry", id, { name: q.name, email: q.email, phone: q.phone, destinations: q.destinations }, data);
        return { id };
      }),
      /** Reword the note on a cancelled trip (a typo, or the client gave the real reason later). The cancellation itself does not change. */
      correctCancelReason: (context, input) => command(context, "correctCancelReason", input, "canManageTrips", async (tx) => {
        const t = await trip(tx, String(input.tripId || ""));
        if (t.status !== "cancelled") throw new Error("Only a cancelled trip has a cancellation reason");
        const reason = requiredText(input.reason, "Reason", 3, 300);
        if (reason !== t.cancelReason) {
          await tx.trip.update({ where: { id: t.id }, data: { cancelReason: reason } });
          await audit(tx, context, "correct_cancel_reason", "Trip", t.id, { cancelReason: t.cancelReason }, { cancelReason: reason });
        }
        return { id: t.id };
      }),
      /** The trip title is a label for staff and the client; it can be corrected at any time. */
      renameTrip: (context, input) => command(context, "renameTrip", input, "canManageTrips", async (tx) => {
        const t = await trip(tx, String(input.tripId || ""));
        const title = requiredText(input.title, "Trip name", 3, 120);
        if (title !== t.title) {
          await tx.trip.update({ where: { id: t.id }, data: { title } });
          await audit(tx, context, "rename", "Trip", t.id, { title: t.title }, { title });
        }
        return { id: t.id };
      }),
      moveInquiry: (context, input) => command(context, "moveInquiry", input, "canManageTrips", async (tx) => {
        const id = String(input.inquiryId || "");
        await lockTransactionKey(tx, `inquiry:${id}`);
        const q = await tx.inquiry.findUnique({ where: { id }, include: { trips: { select: { id: true, status: true } } } });
        if (!q) throw new Error("Inquiry not found");
        const next = String(input.status || "");
        if (next === "won") throw new Error("An inquiry is won when the client accepts a proposal on its trip");
        if (next === "proposal" && !q.trips.length) throw new Error("Create a trip for this inquiry to move it to proposal");
        assertInquiryMove(q.status, next);
        if (next === "lost" && q.trips.some((t) => !["planning", "proposal_sent", "cancelled"].includes(t.status))) throw new Error("This inquiry has a trip the client already accepted");
        const lostReason = next === "lost" ? requiredText(input.reason, "Reason", 3, 300) : "";
        const moved = await tx.inquiry.updateMany({ where: { id, status: q.status }, data: { status: next, lostReason } });
        if (moved.count !== 1) throw new Error("Inquiry changed concurrently");
        await audit(tx, context, "move", "Inquiry", id, { status: q.status }, { status: next, ...lostReason ? { lostReason } : {} });
        return { id, status: next };
      }),
      buildProposal: (context, input) => command(context, "buildProposal", input, "canManageTrips", async (tx) => {
        const bt = await trip(tx, input.tripId);
        if (!["planning", "proposal_sent"].includes(bt.status)) throw new Error("Proposals can only be built while the trip is being planned or awaiting the client");
        const prior = await tx.proposal.aggregate({ where: { tripId: input.tripId }, _max: { version: true } });
        if (!Array.isArray(input.options) || !input.options.length) throw new Error("Proposal options required");
        const p2 = await tx.proposal.create({ data: { tripId: input.tripId, version: (prior._max.version || 0) + 1, status: "draft", introNote: input.introNote || "", depositBps: depositBpsOf(input.depositBps) } });
        await createProposalOptions(tx, p2.id, input.options, input.currencyCode || "USD");
        await audit(tx, context, "build", "Proposal", p2.id, null, p2);
        return p2;
      }),
      completeTask: (context, input) => command(context, "completeTask", input, "canManageTasks", async (tx) => {
        const { task } = await taskForChange(tx, context, input.taskId);
        const note = taskNote(input.note);
        if (task.status === "completed") return { id: task.id, status: "completed", alreadyCompleted: true };
        if (task.status !== "open") throw new Error("Only open tasks can be completed");
        const done = await tx.task.updateMany({ where: { id: task.id, status: "open" }, data: { status: "completed", completedAt: /* @__PURE__ */ new Date(), completedById: context.session.itemId, completionNote: note } });
        if (done.count !== 1) throw new Error("Task changed; reload and try again");
        await audit(tx, context, "complete", "Task", task.id, { status: "open" }, { status: "completed", title: task.title, type: task.type, note });
        return { id: task.id, status: "completed" };
      }),
      reopenTask: (context, input) => command(context, "reopenTask", input, "canManageTasks", async (tx) => {
        const { task } = await taskForChange(tx, context, input.taskId);
        const note = taskNote(input.note);
        if (task.status === "open") return { id: task.id, status: "open", alreadyOpen: true };
        if (task.status !== "completed") throw new Error("Only completed tasks can be reopened");
        if (!note) throw new Error("Say why the task is being reopened");
        const done = await tx.task.updateMany({ where: { id: task.id, status: "completed" }, data: { status: "open", completedAt: null, completedById: null, completionNote: "" } });
        if (done.count !== 1) throw new Error("Task changed; reload and try again");
        await audit(tx, context, "reopen", "Task", task.id, { status: "completed", completedAt: task.completedAt, completedById: task.completedById, note: task.completionNote }, { status: "open", reason: note });
        return { id: task.id, status: "open" };
      }),
      updateProposalDraft: (context, input) => command(context, "updateProposalDraft", input, "canManageTrips", async (tx) => {
        const found = await tx.proposal.findUnique({ where: { id: input.proposalId } });
        if (!found) throw new Error("Proposal not found");
        await trip(tx, found.tripId);
        const p2 = await tx.proposal.findUnique({ where: { id: input.proposalId }, include: { options: { include: { items: true } } } });
        if (p2.status !== "draft") throw new Error("Only draft proposals can be edited");
        if (!Array.isArray(input.options) || !input.options.length) throw new Error("Proposal options required");
        const before = { introNote: p2.introNote, depositBps: p2.depositBps, options: p2.options.map((o) => ({ title: o.title, items: o.items.map((i) => ({ title: i.title, kind: i.kind, sellCents: i.sellCents, estimatedCommissionBps: i.estimatedCommissionBps })) })) };
        await tx.proposalItem.deleteMany({ where: { optionId: { in: p2.options.map((o) => o.id) } } });
        await tx.proposalOption.deleteMany({ where: { proposalId: p2.id } });
        await createProposalOptions(tx, p2.id, input.options, input.currencyCode || "USD");
        await tx.proposal.update({ where: { id: p2.id }, data: { introNote: String(input.introNote || "").trim(), depositBps: depositBpsOf(input.depositBps) } });
        await audit(tx, context, "edit_draft", "Proposal", p2.id, before, { introNote: input.introNote || "", depositBps: depositBpsOf(input.depositBps), options: input.options });
        return { id: p2.id, version: p2.version };
      }),
      sendProposal: async (context, input) => {
        const sent = await command(context, "sendProposal", input, "canManageTrips", async (tx) => {
          const p2 = await tx.proposal.findUnique({ where: { id: input.proposalId } });
          if (!p2 || p2.status !== "draft") throw new Error("Only draft proposals may be sent");
          const t = await trip(tx, p2.tripId);
          if (!["planning", "proposal_sent"].includes(t.status)) throw new Error("This trip already accepted a proposal; a new one would double-book it");
          const token = (0, import_node_crypto7.randomBytes)(32).toString("base64url");
          await tx.proposal.updateMany({ where: { tripId: p2.tripId, status: { in: ["sent", "viewed"] } }, data: { status: "superseded" } });
          await tx.proposal.update({ where: { id: p2.id }, data: { status: "sent", sentAt: /* @__PURE__ */ new Date(), publicToken: hash2(token) } });
          if (t.status === "planning") await transition(tx, context, t, "proposal_sent");
          await audit(tx, context, "send", "Proposal", p2.id, { status: p2.status }, { status: "sent" });
          return { id: p2.id, token };
        });
        const emailedTo = sent?.token ? await mailProposal(context.prisma, sent.id, sent.token) : null;
        return emailedTo ? { ...sent, emailedTo } : sent;
      },
      recordInsuranceOffer: (context, input) => command(context, "recordInsuranceOffer", input, "canManageTrips", async (tx) => {
        const t = await partyTrip(tx, context, input.tripId);
        const decision = parseDecision(input.decision);
        const waiverNote = decision === "declined" ? parseWaiverNote(input.waiverNote) : "";
        const tr = await tx.traveler.findFirst({ where: { id: String(input.travelerId || ""), trips: { some: { id: t.id } } }, select: { id: true } });
        if (!tr) throw new Error("Traveler is not on this trip");
        const last = await tx.insuranceOffer.findFirst({ where: { tripId: t.id, travelerId: tr.id }, orderBy: [{ recordedAt: "desc" }, { createdAt: "desc" }], select: { decision: true, waiverNote: true } });
        if (last && last.decision === decision && (last.waiverNote || "") === waiverNote) throw new Error("That answer is already on record");
        const row = await tx.insuranceOffer.create({ data: { tripId: t.id, travelerId: tr.id, decision, waiverNote, recordedAt: /* @__PURE__ */ new Date(), recordedById: context.session.itemId } });
        await audit(tx, context, "insurance_" + decision, "InsuranceOffer", row.id, last ? { decision: last.decision } : null, { decision, travelerId: tr.id, waiverRecorded: decision === "declined" });
        return { id: row.id, decision, recordedAt: row.recordedAt };
      }),
      addTripParty: (context, input) => command(context, "addTripParty", input, "canManageTrips", async (tx) => {
        const t = await partyTrip(tx, context, input.tripId);
        const name = partyName(input.name);
        if (await tx.tripParty.count({ where: { tripId: t.id } }) >= 40) throw new Error("At most 40 parties per trip");
        if (await tx.tripParty.findFirst({ where: { tripId: t.id, name: { equals: name, mode: "insensitive" } } })) throw new Error("A party with this name already exists");
        const ids = await partyTravelerIds(tx, t, input.travelerIds);
        const secret2 = (0, import_node_crypto7.randomBytes)(32).toString("base64url");
        const row = await tx.tripParty.create({ data: { name, tripId: t.id, portalToken: hash2(secret2), ...ids.length ? { travelers: { connect: ids.map((id) => ({ id })) } } : {} } });
        await audit(tx, context, "add_party", "TripParty", row.id, null, { name, travelers: ids.length });
        return { id: row.id, token: secret2 };
      }),
      editTripParty: (context, input) => command(context, "editTripParty", input, "canManageTrips", async (tx) => {
        const row = await tx.tripParty.findUnique({ where: { id: String(input.partyId || "") }, include: { travelers: { select: { id: true } } } });
        if (!row || !row.tripId) throw new Error("Party not found");
        const t = await partyTrip(tx, context, row.tripId);
        const name = input.name === void 0 ? row.name : partyName(input.name);
        if (name.toLowerCase() !== row.name.toLowerCase() && await tx.tripParty.findFirst({ where: { tripId: t.id, name: { equals: name, mode: "insensitive" }, NOT: { id: row.id } } })) throw new Error("A party with this name already exists");
        let travelers = void 0;
        if (input.travelerIds !== void 0) {
          const ids = await partyTravelerIds(tx, t, input.travelerIds, row.id);
          travelers = { set: ids.map((id) => ({ id })) };
          const gone = row.travelers.map((x) => x.id).filter((id) => !ids.includes(id));
          if (gone.length && await tx.tripRoom.count({ where: { partyId: row.id, guests: { some: { id: { in: gone } } } } })) throw new Error("Remove those travelers from this party's rooms first");
        }
        await tx.tripParty.update({ where: { id: row.id }, data: { name, ...travelers ? { travelers } : {} } });
        await audit(tx, context, "edit_party", "TripParty", row.id, { name: row.name, travelers: row.travelers.length }, { name, travelers: travelers ? input.travelerIds.length : row.travelers.length });
        return { id: row.id };
      }),
      shareTripParty: (context, input) => command(context, "shareTripParty", input, "canManageTrips", async (tx) => {
        const row = await tx.tripParty.findUnique({ where: { id: String(input.partyId || "") } });
        if (!row || !row.tripId) throw new Error("Party not found");
        await partyTrip(tx, context, row.tripId);
        const secret2 = (0, import_node_crypto7.randomBytes)(32).toString("base64url");
        await tx.tripParty.update({ where: { id: row.id }, data: { portalToken: hash2(secret2) } });
        await audit(tx, context, "share_party", "TripParty", row.id, null, { name: row.name, rotated: true });
        return { id: row.id, token: secret2 };
      }),
      saveTripRoom: (context, input) => command(context, "saveTripRoom", input, "canManageTrips", async (tx) => {
        const t = await partyTrip(tx, context, input.tripId);
        const label = String(input.label || "").trim(), roomType = String(input.roomType || "").trim();
        if (!label || label.length > 60) throw new Error("Room label required (60 characters maximum)");
        if (roomType.length > 60) throw new Error("Room type is too long");
        let party = null;
        if (input.partyId) {
          party = await tx.tripParty.findUnique({ where: { id: String(input.partyId) }, include: { travelers: { select: { id: true } } } });
          if (!party || party.tripId !== t.id) throw new Error("Party not found in this trip");
        }
        const guestIds = [...new Set((Array.isArray(input.guestIds) ? input.guestIds : []).map(String))];
        if (guestIds.length > 12) throw new Error("At most 12 guests per room");
        const known = await tx.traveler.findMany({ where: { id: { in: guestIds }, trips: { some: { id: t.id } } }, select: { id: true } });
        if (known.length !== guestIds.length) throw new Error("Guest is not a traveler on this trip");
        if (party && guestIds.some((g) => !party.travelers.some((x) => x.id === g))) throw new Error("Guest is not in this party");
        const clash = await tx.tripRoom.findFirst({ where: { tripId: t.id, ...input.roomId ? { NOT: { id: String(input.roomId) } } : {}, guests: { some: { id: { in: guestIds } } } }, select: { label: true } });
        if (clash) throw new Error(`A guest is already in ${clash.label}`);
        let row;
        if (input.roomId) {
          const old = await tx.tripRoom.findUnique({ where: { id: String(input.roomId) } });
          if (!old || old.tripId !== t.id) throw new Error("Room not found in this trip");
          row = await tx.tripRoom.update({ where: { id: old.id }, data: { label, roomType, partyId: party ? party.id : null, guests: { set: guestIds.map((id) => ({ id })) } } });
        } else {
          if (await tx.tripRoom.count({ where: { tripId: t.id } }) >= 100) throw new Error("At most 100 rooms per trip");
          row = await tx.tripRoom.create({ data: { label, roomType, tripId: t.id, partyId: party ? party.id : null, guests: { connect: guestIds.map((id) => ({ id })) } } });
        }
        await audit(tx, context, input.roomId ? "edit_room" : "add_room", "TripRoom", row.id, null, { label, roomType, guests: guestIds.length });
        return { id: row.id };
      }),
      removeTripRoom: (context, input) => command(context, "removeTripRoom", input, "canManageTrips", async (tx) => {
        const row = await tx.tripRoom.findUnique({ where: { id: String(input.roomId || "") } });
        if (!row || !row.tripId) throw new Error("Room not found");
        await partyTrip(tx, context, row.tripId);
        await tx.tripRoom.delete({ where: { id: row.id } });
        await audit(tx, context, "remove_room", "TripRoom", row.id, { label: row.label }, null);
        return { id: row.id };
      }),
      saveClientProfile: (context, input) => command(context, "saveClientProfile", input, "canManageClients", async (tx) => {
        const c = await tx.client.findUnique({ where: { id: String(input.clientId || "") } });
        if (!c) throw new Error("Client not found");
        const next = parseProfile(input);
        const before = readProfile(c.travelProfile);
        const changed = ["seat", "room", "dietary", "notes"].filter((k) => before[k] !== next[k]);
        if (JSON.stringify(before.celebrations) !== JSON.stringify(next.celebrations)) changed.push("celebrations");
        await tx.client.update({ where: { id: c.id }, data: { travelProfile: next } });
        await audit(tx, context, "edit_client_profile", "Client", c.id, null, { changed });
        return { id: c.id, changed };
      }),
      saveClientLoyalty: (context, input) => command(context, "saveClientLoyalty", input, "canManageClients", async (tx) => {
        const c = await tx.client.findUnique({ where: { id: String(input.clientId || "") } });
        if (!c) throw new Error("Client not found");
        const r = applyLoyalty(c.loyaltyNumbers, input.program, input.number);
        if (Object.keys(r.map).length > 20) throw new Error("At most 20 loyalty programs per client");
        await tx.client.update({ where: { id: c.id }, data: { loyaltyNumbers: r.map } });
        await audit(tx, context, "edit_client_loyalty", "Client", c.id, null, { program: r.program, action: r.action });
        return { id: c.id, program: r.program, action: r.action };
      }),
      duplicateTrip: (context, input) => command(context, "duplicateTrip", input, "canManageTrips", async (tx) => {
        const src = await trip(tx, String(input.tripId || ""));
        if (src.advisorId !== context.session.itemId && !permissions.canManageRoles({ session: context.session })) throw new Error("Only the assigned advisor may copy this trip");
        const title = String(input.title || "").trim();
        if (!title || title.length > 160) throw new Error("Title required (160 characters maximum)");
        const parsed = input.startDate ? planningDate(input.startDate) : null;
        if (input.startDate && !parsed) throw new Error("Valid start date required");
        const start = parsed ? /* @__PURE__ */ new Date(`${parsed.toISOString().slice(0, 10)}T12:00:00.000Z`) : null;
        const full = await tx.trip.findUnique({ where: { id: src.id }, include: { destinations: { select: { id: true } }, components: { where: { bookingStatus: { not: "cancelled" } } }, days: { include: { items: true }, orderBy: { date: "asc" } } } });
        const firstDay = full.days.find((d) => d.date)?.date || null;
        const shift = dayShift(full.startDate || firstDay, start);
        const clientId = input.clientId ? String(input.clientId) : full.clientId;
        if (input.clientId && !await tx.client.findUnique({ where: { id: clientId } })) throw new Error("Client not found");
        const copy = await tx.trip.create({ data: { tripNumber: code25("TR"), title, clientId, advisorId: context.session.itemId, status: "planning", currencyCode: full.currencyCode, planningFeeCents: full.planningFeeCents, startDate: start || full.startDate, endDate: shiftDate(full.endDate, shift), destinations: { connect: full.destinations.map((d) => ({ id: d.id })) } } });
        const componentIds = /* @__PURE__ */ new Map();
        for (const c of full.components) {
          const n = await tx.tripComponent.create({ data: { tripId: copy.id, supplierId: c.supplierId, title: c.title, kind: c.kind, sellCents: c.sellCents, netCostCents: c.netCostCents, commissionBps: c.commissionBps, commissionCents: c.commissionCents, commissionStatus: "expected", paymentModel: c.paymentModel, cancellationPolicy: c.cancellationPolicy, cancelPenaltySchedule: c.cancelPenaltySchedule ?? void 0, currencyCode: c.currencyCode, depositCents: c.depositCents, depositDueAt: shiftDate(c.depositDueAt, shift), finalDueAt: shiftDate(c.finalDueAt, shift), supplierDueAt: shiftDate(c.supplierDueAt, shift), startAt: shiftDate(c.startAt, shift), endAt: shiftDate(c.endAt, shift), bookingStatus: "quoted" } });
          componentIds.set(c.id, n.id);
        }
        let items = 0;
        for (const d of full.days) {
          const nd = await tx.itineraryDay.create({ data: { tripId: copy.id, title: d.title, date: shiftDate(d.date, shift) } });
          for (const i of d.items) {
            await tx.itineraryItem.create({ data: { dayId: nd.id, title: i.title, time: i.time, location: i.location, notes: i.notes, sort: i.sort, componentId: i.componentId ? componentIds.get(i.componentId) || null : null } });
            items++;
          }
        }
        const manual = await tx.task.findMany({ where: { tripId: src.id, type: "follow_up", status: { not: "cancelled" }, NOT: [{ taskKey: { startsWith: "hold:" } }, { taskKey: { startsWith: "short-paid:" } }, { taskKey: { startsWith: "reminder:" } }] } });
        for (const k of manual) await tx.task.create({ data: { taskKey: `copy:${copy.id}:${k.id}`, tripId: copy.id, assigneeId: context.session.itemId, title: k.title, type: "follow_up", status: "open", dueAt: shiftDate(k.dueAt, shift) } });
        await audit(tx, context, "duplicate", "Trip", copy.id, null, { sourceTripId: src.id, sourceNumber: src.tripNumber, components: componentIds.size, days: full.days.length, items, tasks: manual.length, shiftDays: shift });
        return { id: copy.id, tripNumber: copy.tripNumber, components: componentIds.size, days: full.days.length, items, tasks: manual.length, shiftDays: shift };
      }),
      exportCommissionForecast: (context, input) => command(context, "exportCommissionForecast", input, "canReadPayments", async (tx) => {
        const comps = await tx.tripComponent.findMany({ where: { bookingStatus: { in: FORECAST_BOOKING }, commissionCents: { gt: 0 } }, take: 5e3, orderBy: { endAt: "asc" }, select: { id: true, title: true, bookingStatus: true, commissionStatus: true, commissionCents: true, currencyCode: true, startAt: true, endAt: true, supplier: { select: { id: true, name: true, commissionPaymentTermsDays: true } }, trip: { select: { title: true } }, allocations: { select: { amountCents: true } } } });
        const f = commissionForecast(comps);
        const stamp = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
        const csv = toCsv(["Section", "Name", "Currency", "Components", "Expected", "Received", "Outstanding", "Overdue"], [...f.bySupplier.map((r) => ["Supplier", r.label, r.currencyCode, r.count, centsDecimal(r.expectedCents), centsDecimal(r.receivedCents), centsDecimal(r.outstandingCents), centsDecimal(r.overdueCents)]), ...f.byMonth.map((r) => ["Month due", r.label, r.currencyCode, r.count, centsDecimal(r.expectedCents), centsDecimal(r.receivedCents), centsDecimal(r.outstandingCents), centsDecimal(r.overdueCents)])]) + "\r\n" + toCsv(["Overdue component", "Trip", "Supplier", "Currency", "Outstanding", "Due date", "Days late"], f.overdue.map((r) => [r.title, r.trip, r.supplier, r.currencyCode, centsDecimal(r.outstandingCents), r.dueAt.slice(0, 10), r.daysLate]));
        await audit(tx, context, "export_commission_forecast", "TripComponent", "forecast", null, { components: comps.length, suppliers: f.bySupplier.length, months: f.byMonth.length, overdue: f.overdue.length, bytes: csv.length });
        return { filename: `commission-forecast-${stamp}.csv`, csv };
      }),
      setSupplierDue: (context, input) => command(context, "setSupplierDue", input, "canManagePayments", async (tx) => {
        const c0 = await tx.tripComponent.findUnique({ where: { id: String(input.componentId || "") } });
        if (!c0) throw new Error("Component not found");
        await trip(tx, c0.tripId);
        const c = await tx.tripComponent.findUnique({ where: { id: c0.id } });
        if (c.bookingStatus === "cancelled") throw new Error("Component is cancelled");
        if (c.paymentModel !== "agency_collects") throw new Error("Only agency-collected components are paid to the supplier by the agency");
        const due = input.supplierDueAt === null || input.supplierDueAt === "" || input.supplierDueAt === void 0 ? null : planningDate(input.supplierDueAt);
        const stored = due ? /* @__PURE__ */ new Date(`${due.toISOString().slice(0, 10)}T12:00:00.000Z`) : null;
        await tx.tripComponent.update({ where: { id: c.id }, data: { supplierDueAt: stored } });
        await audit(tx, context, "set_supplier_due", "TripComponent", c.id, { supplierDueAt: c.supplierDueAt }, { supplierDueAt: stored ? stored.toISOString() : null });
        return { id: c.id, supplierDueAt: stored ? stored.toISOString() : null };
      }),
      /** Enter a reservation directly on the trip (booked elsewhere or quoted outside a proposal). It starts quoted; hold and book move it on. */
      addTripComponent: (context, input) => command(context, "addTripComponent", input, "canManageTrips", async (tx) => {
        const t = await itineraryTrip(tx, context, String(input.tripId || ""));
        const e = componentEntry(input);
        if (["paid_in_full", "traveling"].includes(t.status) && e.paymentModel === "agency_collects" && e.sellCents > 0) throw new Error("This trip is paid in full; an agency-collected reservation would reopen the balance. Move the trip back through its payment step first");
        let supplierId = null;
        if (input.supplierId) {
          const s = await tx.supplier.findUnique({ where: { id: String(input.supplierId) }, select: { id: true } });
          if (!s) throw new Error("Supplier not found");
          supplierId = s.id;
        }
        const row = await tx.tripComponent.create({ data: { tripId: t.id, supplierId, title: e.title, kind: e.kind, paymentModel: e.paymentModel, sellCents: e.sellCents, netCostCents: e.netCostCents, commissionBps: e.commissionBps, commissionCents: commissionCents(e.sellCents, e.commissionBps), commissionStatus: "expected", bookingStatus: "quoted", startAt: e.startAt, endAt: e.endAt, currencyCode: t.currencyCode, purchaseSnapshot: { title: e.title, sellCents: e.sellCents, netCostCents: e.netCostCents, quantity: 1, feesCents: 0, taxCents: 0, currencyCode: t.currencyCode, source: "direct_entry" } } });
        await audit(tx, context, "add_component", "TripComponent", row.id, null, { title: e.title, kind: e.kind, sellCents: e.sellCents, netCostCents: e.netCostCents, commissionBps: e.commissionBps, paymentModel: e.paymentModel, supplierId });
        return { id: row.id };
      }),
      holdComponent: (context, input) => command(context, "holdComponent", input, "canManageTrips", async (tx) => {
        const c = await tx.tripComponent.findUnique({ where: { id: String(input.componentId || "") } });
        if (!c) throw new Error("Component not found");
        const t = await trip(tx, c.tripId);
        if (["completed", "cancelled"].includes(t.status)) throw new Error("Trip is closed");
        if (!["quoted", "held"].includes(c.bookingStatus)) throw new Error("Only quoted or held components can be held");
        if (!input.holdUntil) throw new Error("Hold expiry date required");
        const until = planningDate(input.holdUntil);
        if (!until) throw new Error("Hold expiry date required");
        if (until.getTime() < Date.now() - 864e5) throw new Error("Hold expiry must not be in the past");
        const row = await tx.tripComponent.update({ where: { id: c.id }, data: { bookingStatus: "held", holdUntil: until } });
        const dueAt = new Date(until.getTime() - 864e5);
        await tx.task.upsert({ where: { taskKey: `hold:${c.id}` }, update: { dueAt, status: "open", completedAt: null, completionNote: "" }, create: { taskKey: `hold:${c.id}`, tripId: t.id, assigneeId: t.advisorId, title: `Hold expires: ${c.title}`, type: "follow_up", dueAt, status: "open" } });
        await audit(tx, context, "hold", "TripComponent", c.id, { bookingStatus: c.bookingStatus, holdUntil: c.holdUntil }, { bookingStatus: "held", holdUntil: until.toISOString() });
        return { id: row.id, holdUntil: until.toISOString() };
      }),
      bookComponent: (context, input) => command(context, "bookComponent", input, "canManageTrips", async (tx) => {
        const c = await tx.tripComponent.findUnique({ where: { id: input.componentId } });
        if (!c) throw new Error("Component not found");
        const t = await trip(tx, c.tripId);
        if (["completed", "cancelled"].includes(t.status)) throw new Error("Trip is closed");
        if (!["quoted", "held"].includes(c.bookingStatus)) throw new Error("Component cannot be booked");
        const confirmation = String(input.confirmationNumber || "").trim();
        if (!confirmation) throw new Error("Supplier confirmation number required");
        if (confirmation.length > 80) throw new Error("Confirmation number must be 80 characters or fewer");
        integerMoney(input.netCostCents);
        const commission = commissionCents(c.sellCents, input.commissionBps ?? c.commissionBps);
        const row = await tx.tripComponent.update({ where: { id: c.id }, data: { bookingStatus: "booked", confirmationNumber: confirmation, confirmedAt: /* @__PURE__ */ new Date(), confirmedById: context.session.itemId, holdUntil: null, netCostCents: input.netCostCents, paymentModel: input.paymentModel || c.paymentModel, commissionBps: input.commissionBps ?? c.commissionBps, commissionCents: commission, purchaseSnapshot: { title: c.title, sellCents: c.sellCents, netCostCents: input.netCostCents, quantity: 1, feesCents: 0, taxCents: 0, currencyCode: c.currencyCode, commissionCents: commission } } });
        await closeHoldTask(tx, c.id);
        if (t.status === "accepted") await transition(tx, context, t, "booked");
        await audit(tx, context, "book", "TripComponent", row.id, c, row);
        return row;
      }),
      generatePaymentSchedule: (context, input) => command(context, "generatePaymentSchedule", input, "canManagePayments", async (tx) => {
        const t = await trip(tx, input.tripId);
        const result = await syncPaymentSchedule(tx, t);
        await audit(tx, context, "schedule", "Trip", t.id, null, result);
        return result;
      }),
      issueClientInvoice: async (context, input) => {
        const issued = await command(context, "issueClientInvoice", input, "canManagePayments", async (tx) => {
          const t = await trip(tx, input.tripId);
          let partyId = null;
          if (t.status === "cancelled") throw new Error("Trip is cancelled; invoices cannot be issued");
          if (input.partyId) {
            const party = await tx.tripParty.findUnique({ where: { id: String(input.partyId) } });
            if (!party || party.tripId !== t.id) throw new Error("Party not found in this trip");
            partyId = party.id;
          }
          const { invoice, token } = await createInvoice(tx, context, t, input.lines, input.dueAt, void 0, partyId);
          return { id: invoice.id, number: invoice.number, token, partyId };
        });
        const emailedTo = issued?.token ? await mailInvoice(context.prisma, issued.id, issued.token) : null;
        return emailedTo ? { ...issued, emailedTo } : issued;
      },
      /** Withdraw an invoice nobody has paid on (wrong amount, trip changed). Money already collected is refunded, never voided. */
      voidClientInvoice: (context, input) => command(context, "voidClientInvoice", input, "canManagePayments", async (tx) => {
        const found = await tx.clientInvoice.findUnique({ where: { id: String(input.invoiceId || "") } });
        if (!found) throw new Error("Invoice not found");
        await trip(tx, found.tripId);
        const inv = await tx.clientInvoice.findUnique({ where: { id: found.id } });
        const reason = requiredText(input.reason, "Reason", 3, 300);
        if (inv.status === "void") return { id: inv.id, status: "void", alreadyVoid: true };
        assertMove("clientInvoice", inv.status, "void");
        if (inv.collectedCents > 0) throw new Error("Money was collected on this invoice; refund it instead of voiding");
        const moved = await tx.clientInvoice.updateMany({ where: { id: inv.id, status: inv.status, collectedCents: 0 }, data: { status: "void" } });
        if (moved.count !== 1) throw new Error("Invoice changed concurrently");
        await releaseScheduleRows(tx, inv.id);
        await audit(tx, context, "void", "ClientInvoice", inv.id, { status: inv.status }, { status: "void", reason });
        return { id: inv.id, status: "void" };
      }),
      recordClientPayment: (context, input) => command(context, "recordClientPayment", input, "canManagePayments", async (tx) => {
        const invoice = await tx.clientInvoice.findUnique({ where: { id: input.invoiceId } });
        if (!invoice) throw new Error("Invoice not found");
        await trip(tx, invoice.tripId);
        integerMoney(input.amountCents);
        if (input.amountCents < 1 || ["void", "refunded"].includes(invoice.status) || input.amountCents > invoice.totalCents - invoice.collectedCents) throw new Error("Invalid payment amount");
        if (!["check", "wire", "cash"].includes(input.method)) throw new Error("Manual payments require check, wire, or cash evidence");
        if (!input.reference?.trim()) throw new Error("Payment reference required");
        const p2 = await tx.payment.create({ data: { orderId: invoice.id, paymentCollectionId: invoice.paymentCollectionId, amount: input.amountCents, currencyCode: invoice.currencyCode, status: "succeeded", paymentMethod: "cash", idempotencyKey: input.idempotencyKey, notes: `${input.method}: ${input.reference}`, processedAt: /* @__PURE__ */ new Date(), processedById: context.session.itemId } });
        if (["draft"].includes(invoice.status)) throw new Error("Send the invoice before recording payment");
        const nextStatus = invoice.collectedCents + input.amountCents === invoice.totalCents ? "paid" : "partially_paid";
        assertMove("clientInvoice", invoice.status, nextStatus);
        const changedInv = await tx.clientInvoice.updateMany({ where: { id: invoice.id, status: invoice.status, collectedCents: invoice.collectedCents }, data: { collectedCents: invoice.collectedCents + input.amountCents, status: nextStatus } });
        if (changedInv.count !== 1) throw new Error("Invoice changed concurrently");
        if (nextStatus === "paid") await settleScheduleRows(tx, invoice.id);
        await postFunds(tx, context, { tripId: invoice.tripId, entryType: "receipt", amountCents: input.amountCents, currencyCode: invoice.currencyCode, reference: p2.id });
        await audit(tx, context, "receive", "Payment", p2.id, null, { amountCents: input.amountCents });
        return { id: p2.id };
      }),
      recordSupplierPayment: (context, input) => command(context, "recordSupplierPayment", input, "canManagePayments", async (tx) => {
        const c = await tx.tripComponent.findUnique({ where: { id: input.componentId } });
        if (!c) throw new Error("Component not found");
        await trip(tx, c.tripId);
        const paid = await tx.supplierPayment.aggregate({ where: { componentId: c.id }, _sum: { amountCents: true } });
        supplierRemainder(c.netCostCents, paid._sum.amountCents || 0, input.amountCents);
        const e = await postFunds(tx, context, { ...input, tripId: c.tripId, entryType: "supplier_payment", currencyCode: c.currencyCode });
        const row = await tx.supplierPayment.create({ data: { componentId: c.id, amountCents: input.amountCents, paidAt: /* @__PURE__ */ new Date(), method: input.method, reference: input.reference, currencyCode: c.currencyCode } });
        return { id: row.id, entryId: e.id };
      }),
      recordCommissionReceipt: (context, input) => command(context, "recordCommissionReceipt", input, "canManageCommissions", async (tx) => {
        integerMoney(input.amountCents);
        if (!input.allocations?.length || input.allocations.reduce((n, a) => n + a.amountCents, 0) !== input.amountCents) throw new Error("Receipt allocations must equal amount");
        const settings = await tx.agencySettings.findFirst();
        const receipt = await tx.commissionReceipt.create({ data: { supplierId: input.supplierId, amountCents: input.amountCents, receivedAt: /* @__PURE__ */ new Date(), reference: input.reference, currencyCode: input.currencyCode || "USD" } });
        for (const a of [...input.allocations].sort((a2, b) => a2.componentId.localeCompare(b.componentId))) {
          integerMoney(a.amountCents);
          const c = await tx.tripComponent.findUnique({ where: { id: a.componentId } });
          if (!c || c.supplierId !== input.supplierId || c.currencyCode !== (input.currencyCode || "USD")) throw new Error("Allocation supplier/currency mismatch");
          if (c.commissionStatus === "written_off") throw new Error(`${c.title}: commission was written off`);
          const t = await trip(tx, c.tripId);
          const prior = await tx.commissionAllocation.aggregate({ where: { componentId: c.id }, _sum: { amountCents: true } });
          const collected = (prior._sum.amountCents || 0) + a.amountCents;
          const over = overpaymentCents(c.commissionCents, prior._sum.amountCents || 0, a.amountCents);
          if (over > 0) await consumeManagerApproval(tx, { approvalId: a.approvalId, actorId: context.session.itemId, actionType: "commission_overpayment", targetId: c.id, amountCents: over, reason: String(a.reason || ""), entityType: "TripComponent", entityId: c.id });
          await tx.commissionAllocation.create({ data: { receiptId: receipt.id, componentId: c.id, amountCents: a.amountCents, overpaymentCents: over, approvalId: over > 0 ? a.approvalId : null, currencyCode: c.currencyCode } });
          await tx.tripComponent.update({ where: { id: c.id }, data: { commissionStatus: collected >= c.commissionCents ? "received" : "short_paid" } });
          const split = advisorSplit(a.amountCents, settings?.hostAgencySplitBps || 0);
          await lockTransactionKey(tx, `advisor-ledger:${t.advisorId}:${c.currencyCode}`);
          await tx.advisorCommissionLedger.create({ data: { advisorId: t.advisorId, componentId: c.id, entryType: "allocation", amountCents: split.advisorCents, currencyCode: c.currencyCode, reference: receipt.id, occurredAt: /* @__PURE__ */ new Date() } });
          if (over > 0) await audit(tx, context, "overpayment", "TripComponent", c.id, null, { overpaymentCents: over, approvalId: a.approvalId });
          if (collected < c.commissionCents) await tx.task.upsert({ where: { taskKey: `short-paid:${c.id}` }, update: { status: "open" }, create: { taskKey: `short-paid:${c.id}`, tripId: t.id, assigneeId: t.advisorId, title: `Commission short-paid: ${c.title}`, type: "commission_overdue", status: "open", dueAt: /* @__PURE__ */ new Date() } });
        }
        await audit(tx, context, "receive", "CommissionReceipt", receipt.id, null, { amountCents: input.amountCents });
        return { id: receipt.id };
      }),
      postClientFundsEntry: (context, input) => command(context, "postClientFundsEntry", input, "canManagePayments", async (tx) => {
        if (!["transfer_planning_fee"].includes(input.entryType)) throw new Error("Receipts, supplier payments, refunds and reversals require their dedicated mutation");
        return postFunds(tx, context, input);
      }),
      reverseEntry: (context, input) => command(context, "reverseEntry", input, "canManagePayments", async (tx) => {
        const e = await tx.clientFundsEntry.findUnique({ where: { id: input.entryId } });
        if (!e || e.entryType === "reversal") throw new Error("Entry cannot be reversed");
        await trip(tx, e.tripId);
        if (e.reversedById) throw new Error("Entry already reversed");
        if (["receipt", "supplier_payment", "refund_to_client"].includes(e.entryType)) throw new Error("External funds require a corresponding reconciled cash movement");
        return postFunds(tx, context, { tripId: e.tripId, componentId: e.componentId, entryType: "reversal", amountCents: -fundsDelta(e.entryType, e.amountCents), currencyCode: e.currencyCode, reverseOfId: e.id, reason: input.reason });
      }),
      cancelComponent: async (context, input) => {
        const cancelled = await command(context, "cancelComponent", input, "canManageTrips", async (tx) => {
          const c = await tx.tripComponent.findUnique({ where: { id: input.componentId } });
          if (!c || c.bookingStatus === "cancelled") throw new Error("Component not cancellable");
          const ct = await trip(tx, c.tripId);
          if (["completed", "cancelled"].includes(ct.status)) throw new Error("Trip is closed");
          const penalty = penaltyCents(c.sellCents, c.startAt || /* @__PURE__ */ new Date(), /* @__PURE__ */ new Date(), Array.isArray(c.cancelPenaltySchedule) ? c.cancelPenaltySchedule : []);
          const row = await tx.tripComponent.update({ where: { id: c.id }, data: { bookingStatus: "cancelled", holdUntil: null } });
          await closeHoldTask(tx, c.id);
          await syncPaymentSchedule(tx, ct);
          await audit(tx, context, "cancel", "TripComponent", c.id, { bookingStatus: c.bookingStatus }, { bookingStatus: "cancelled", penaltyCents: penalty });
          return { id: row.id, penaltyCents: penalty, refundableCents: Math.max(0, c.sellCents - penalty) };
        });
        if (!input.refundCents) return cancelled;
        if (!input.paymentId) throw new Error("A refund needs the payment to refund");
        if (!Number.isSafeInteger(input.refundCents) || input.refundCents > cancelled.refundableCents) throw new Error("Refund exceeds the amount refundable after the cancellation penalty");
        const refund = await refundClientPayment(context, { paymentId: input.paymentId, amountCents: input.refundCents, reason: input.reason || "Component cancellation", approvalId: input.approvalId, idempotencyKey: `${input.idempotencyKey}:refund`, componentId: input.componentId });
        return { ...cancelled, refund };
      },
      refundClientPayment: (context, input) => refundClientPayment(context, input),
      checkClientRefund: (context, input) => checkClientRefund(context, input),
      /** Claim commission from the supplier: records the claim reference and moves expected → invoiced. Receipts later move it to received or short-paid. */
      claimCommission: (context, input) => command(context, "claimCommission", input, "canManageCommissions", async (tx) => {
        const reference = requiredText(input.reference, "Claim reference", 1, 80);
        const ids = [...new Set((Array.isArray(input.componentIds) ? input.componentIds : [input.componentId]).filter(Boolean).map(String))].sort();
        if (!ids.length) throw new Error("Choose at least one component");
        if (ids.length > 100) throw new Error("Claim at most 100 components at once");
        const first = await tx.tripComponent.findMany({ where: { id: { in: ids } }, select: { id: true, tripId: true, supplierId: true } });
        if (first.length !== ids.length) throw new Error("Component not found");
        if (new Set(first.map((c) => c.supplierId)).size !== 1 || !first[0].supplierId) throw new Error("A claim goes to one supplier: choose components from the same supplier");
        for (const tripId of [...new Set(first.map((c) => c.tripId))].sort()) await trip(tx, tripId);
        const at2 = /* @__PURE__ */ new Date();
        let total = 0;
        for (const id of ids) {
          const c = await tx.tripComponent.findUnique({ where: { id } });
          assertClaimable(c);
          const moved = await tx.tripComponent.updateMany({ where: { id, commissionStatus: "expected" }, data: { commissionStatus: "invoiced", commissionClaimedAt: at2, commissionClaimReference: reference } });
          if (moved.count !== 1) throw new Error("Component changed concurrently");
          total += c.commissionCents;
          await audit(tx, context, "claim_commission", "TripComponent", id, { commissionStatus: "expected" }, { commissionStatus: "invoiced", reference, commissionCents: c.commissionCents });
        }
        return { count: ids.length, totalCents: total, reference };
      }),
      /** Pay an advisor their commission share: a negative ledger entry, never more than they are owed in that currency. */
      payAdvisorCommission: (context, input) => command(context, "payAdvisorCommission", input, "canManagePayments", async (tx) => {
        const advisorId = String(input.advisorId || "");
        const currencyCode = String(input.currencyCode || "USD");
        if (!/^[A-Z]{3}$/.test(currencyCode)) throw new Error("Valid currency required");
        await lockTransactionKey(tx, `advisor-ledger:${advisorId}:${currencyCode}`);
        const advisor = await tx.user.findUnique({ where: { id: advisorId }, select: { id: true, name: true } });
        if (!advisor) throw new Error("Advisor not found");
        const reference = requiredText(input.reference, "Payout reference", 1, 80);
        const entries = await tx.advisorCommissionLedger.findMany({ where: { advisorId, currencyCode }, select: { amountCents: true } });
        const owed = advisorOwed(entries);
        const amount = assertPayout(input.amountCents, owed);
        const row = await tx.advisorCommissionLedger.create({ data: { advisorId, entryType: "payout", amountCents: -amount, currencyCode, reference, reason: "Commission payout", occurredAt: /* @__PURE__ */ new Date() } });
        await audit(tx, context, "pay_advisor", "AdvisorCommissionLedger", row.id, { owedCents: owed }, { paidCents: amount, owedCents: owed - amount, reference, advisorId });
        return { id: row.id, paidCents: amount, owedCents: owed - amount };
      }),
      /** Add a client household by hand, or correct one. The email is the one Find my booking checks, so it must be a real address. */
      saveClient: (context, input) => command(context, "saveClient", input, "canManageClients", async (tx) => {
        const name = requiredText(input.name, "Name", 2, 120);
        const email = String(input.email || "").trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new Error("Enter a valid email address");
        const opt2 = (v, label, max) => {
          const t = String(v ?? "").replace(/\s+/g, " ").trim();
          if (t.length > max) throw new Error(`${label} must be ${max} characters or fewer`);
          return t;
        };
        const data = { name, email, phone: opt2(input.phone, "Phone", 40), address: opt2(input.address, "Address", 300), source: opt2(input.source, "Source", 80), preferences: opt2(input.preferences, "Notes", 500) };
        if (input.clientId) {
          const c = await tx.client.findUnique({ where: { id: String(input.clientId) } });
          if (!c) throw new Error("Client not found");
          const row2 = await tx.client.update({ where: { id: c.id }, data });
          await audit(tx, context, "edit", "Client", c.id, { name: c.name, email: c.email, phone: c.phone }, { name, email, phone: data.phone });
          return { id: row2.id };
        }
        const row = await tx.client.create({ data });
        await audit(tx, context, "create", "Client", row.id, null, { name, email });
        return { id: row.id };
      }),
      /** Add a supplier by hand, or correct its commission terms and booking contact. */
      saveSupplier: (context, input) => command(context, "saveSupplier", input, "canManageSuppliers", async (tx) => {
        const name = requiredText(input.name, "Name", 2, 120);
        const kind = String(input.kind || "");
        if (!SUPPLIER_KINDS.includes(kind)) throw new Error("Choose what kind of supplier this is");
        const pct = String(input.commissionPercent ?? "").trim();
        if (!/^\d{1,3}(\.\d{1,2})?$/.test(pct) || Number(pct) > 100) throw new Error("Commission: enter a percent from 0 to 100 with at most two decimals");
        const days = String(input.paymentTermsDays ?? "").trim() || "30";
        if (!/^\d{1,3}$/.test(days) || Number(days) > 365) throw new Error("Commission is paid within: enter whole days from 0 to 365");
        const opt2 = (v, label, max) => {
          const t = String(v ?? "").replace(/\s+/g, " ").trim();
          if (t.length > max) throw new Error(`${label} must be ${max} characters or fewer`);
          return t;
        };
        const url = opt2(input.bookingPortalUrl, "Booking site", 300);
        if (url && !/^https?:\/\/\S+\.\S+$/i.test(url)) throw new Error("Booking site must start with http:// or https://");
        const contactEmail = String(input.contactEmail || "").trim().toLowerCase();
        if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) throw new Error("Enter a valid contact email");
        const contactName = opt2(input.contactName, "Contact name", 120);
        const data = { name, kind, defaultCommissionBps: Math.round(Number(pct) * 100), commissionPaymentTermsDays: Number(days), bookingPortalUrl: url, iataCliaNotes: opt2(input.notes, "Notes", 300) };
        let id;
        if (input.supplierId) {
          const sp = await tx.supplier.findUnique({ where: { id: String(input.supplierId) } });
          if (!sp) throw new Error("Supplier not found");
          await tx.supplier.update({ where: { id: sp.id }, data });
          id = sp.id;
          await audit(tx, context, "edit", "Supplier", id, { name: sp.name, kind: sp.kind, defaultCommissionBps: sp.defaultCommissionBps, commissionPaymentTermsDays: sp.commissionPaymentTermsDays }, data);
        } else {
          id = (await tx.supplier.create({ data })).id;
          await audit(tx, context, "create", "Supplier", id, null, data);
        }
        if (contactEmail || contactName) {
          const first = await tx.supplierContact.findFirst({ where: { supplierId: id }, orderBy: { createdAt: "asc" } });
          if (first) await tx.supplierContact.update({ where: { id: first.id }, data: { name: contactName || first.name, email: contactEmail || first.email } });
          else await tx.supplierContact.create({ data: { supplierId: id, name: contactName, email: contactEmail } });
        }
        return { id };
      }),
      /** A follow-up the advisor writes themselves, on a trip or on its own. */
      addTask: (context, input) => command(context, "addTask", input, "canManageTasks", async (tx) => {
        const title = requiredText(input.title, "What needs doing", 3, 200);
        const due = /* @__PURE__ */ new Date(`${String(input.dueAt || "")}T17:00:00.000Z`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(input.dueAt || "")) || Number.isNaN(due.getTime())) throw new Error("Choose a due date");
        let tripId = null;
        if (input.tripId) {
          const t = await trip(tx, String(input.tripId));
          if (["completed", "cancelled"].includes(t.status)) throw new Error("Trip is closed");
          tripId = t.id;
        }
        const row = await tx.task.create({ data: { taskKey: `manual:${(0, import_node_crypto7.randomBytes)(12).toString("hex")}`, title, dueAt: due, type: "follow_up", status: "open", assigneeId: context.session.itemId, ...tripId ? { tripId } : {} } });
        await audit(tx, context, "create", "Task", row.id, null, { title, dueAt: due, tripId });
        return { id: row.id };
      }),
      writeOffCommission: (context, input) => command(context, "writeOffCommission", input, "canManageCommissions", async (tx) => {
        if (!String(input.reason || "").trim()) throw new Error("Reason required");
        const c = await tx.tripComponent.findUnique({ where: { id: input.componentId } });
        if (!c) throw new Error("Component not found");
        await trip(tx, c.tripId);
        if (!OPEN_COMMISSION.includes(c.commissionStatus)) throw new Error("Only open (expected, claimed or short-paid) commission can be written off");
        const got = await tx.commissionAllocation.aggregate({ where: { componentId: c.id }, _sum: { amountCents: true } });
        const given = writeOffRemaining(c.commissionCents, got._sum.amountCents || 0);
        await consumeManagerApproval(tx, { approvalId: input.approvalId, actorId: context.session.itemId, actionType: "commission_writeoff", targetId: c.id, amountCents: given, reason: String(input.reason), entityType: "TripComponent", entityId: c.id });
        const moved = await tx.tripComponent.updateMany({ where: { id: c.id, commissionStatus: c.commissionStatus }, data: { commissionStatus: "written_off" } });
        if (moved.count !== 1) throw new Error("Component changed concurrently");
        await audit(tx, context, "write_off", "TripComponent", c.id, { commissionStatus: c.commissionStatus }, { commissionStatus: "written_off", writtenOffCents: given, reason: input.reason, approvalId: input.approvalId });
        return { id: c.id, writtenOffCents: given };
      }),
      shareItinerary: (context, input) => command(context, "shareItinerary", input, "canManageTrips", async (tx) => {
        const t = await trip(tx, input.tripId);
        const secret2 = process.env.SESSION_SECRET;
        if (!secret2) throw new Error("Sharing is not configured");
        const token = (0, import_node_crypto7.createHmac)("sha256", secret2).update(`itinerary:${t.id}`).digest("base64url");
        if (t.itineraryToken !== hash2(token)) await tx.trip.update({ where: { id: t.id }, data: { itineraryToken: hash2(token) } });
        await audit(tx, context, "share", "Trip", t.id, null, { itinerary: "shared" });
        return { id: t.id, token };
      }),
      /** Cancel a trip: refused while any component is booked or ticketed (cancel those first, with their penalties and refunds). Releases quotes and holds, closes hold tasks and withdraws open proposals. */
      cancelTrip: (context, input) => command(context, "cancelTrip", input, "canManageTrips", async (tx) => {
        const t = await itineraryTrip(tx, context, String(input.tripId || ""));
        const reason = requiredText(input.reason, "Cancellation reason", 3, 300);
        assertTransition(t.status, "cancelled");
        const comps = await tx.tripComponent.findMany({ where: { tripId: t.id }, select: { id: true, title: true, bookingStatus: true } });
        const plan = tripCancelPlan(comps);
        if (plan.blockers.length) throw new Error(`Cancel the booked components first: ${plan.blockers.join(", ")}`);
        for (const id of plan.release) {
          const before = comps.find((c) => c.id === id);
          await tx.tripComponent.update({ where: { id }, data: { bookingStatus: "cancelled", holdUntil: null } });
          await closeHoldTask(tx, id);
          await audit(tx, context, "release", "TripComponent", id, { bookingStatus: before.bookingStatus }, { bookingStatus: "cancelled", reason: "Trip cancelled" });
        }
        const open = await tx.clientInvoice.findMany({ where: { tripId: t.id, status: { in: ["draft", "sent"] }, collectedCents: 0 }, select: { id: true } });
        for (const i of open) {
          await tx.clientInvoice.updateMany({ where: { id: i.id, status: { in: ["draft", "sent"] }, collectedCents: 0 }, data: { status: "void" } });
          await releaseScheduleRows(tx, i.id);
        }
        const cancelledSchedule = await tx.paymentSchedule.updateMany({ where: { tripId: t.id, status: "due" }, data: { status: "cancelled" } });
        await tx.task.updateMany({ where: { tripId: t.id, taskKey: { startsWith: "reminder:" }, status: "open" }, data: { status: "cancelled" } });
        if (t.inquiryId) {
          const q = await tx.inquiry.findUnique({ where: { id: t.inquiryId } });
          if (q?.status === "won" && !await tx.trip.count({ where: { inquiryId: q.id, id: { not: t.id }, status: { notIn: ["planning", "proposal_sent", "cancelled"] } } })) {
            await tx.inquiry.update({ where: { id: q.id }, data: { status: "lost", lostReason: `Trip cancelled: ${reason}`.slice(0, 300) } });
            await audit(tx, context, "move", "Inquiry", q.id, { status: "won" }, { status: "lost", reason: "Trip cancelled" });
          } else if (q && ["new", "qualifying", "proposal"].includes(q.status) && !await tx.trip.count({ where: { inquiryId: q.id, id: { not: t.id }, status: { not: "cancelled" } } })) {
            await tx.inquiry.update({ where: { id: q.id }, data: { status: "lost", lostReason: `Trip cancelled: ${reason}`.slice(0, 300) } });
            await audit(tx, context, "move", "Inquiry", q.id, { status: q.status }, { status: "lost", reason: "Trip cancelled" });
          }
        }
        const withdrawn = await tx.proposal.updateMany({ where: { tripId: t.id, status: { in: ["draft", "sent", "viewed"] } }, data: { status: "superseded" } });
        const changed = await tx.trip.updateMany({ where: { id: t.id, status: t.status }, data: { status: "cancelled", cancelReason: reason, cancelledAt: /* @__PURE__ */ new Date() } });
        if (changed.count !== 1) throw new Error("Trip changed concurrently");
        await audit(tx, context, "cancel", "Trip", t.id, { status: t.status }, { status: "cancelled", reason, releasedComponents: plan.release.length, withdrawnProposals: withdrawn.count, voidedInvoices: open.length, cancelledSchedule: cancelledSchedule.count });
        return { id: t.id, status: "cancelled", released: plan.release.length, withdrawnProposals: withdrawn.count };
      }),
      transitionTrip: (context, input) => command(context, "transitionTrip", input, "canManageTrips", async (tx) => {
        if (input.status === "cancelled") throw new Error("Use Cancel trip, which checks bookings and needs a reason");
        const t = await trip(tx, input.tripId);
        await transition(tx, context, t, input.status);
        return { id: t.id, status: input.status };
      }),
      sweepTripDates: (context, input) => command(context, "sweepTripDates", input, "canManageTrips", async (tx) => {
        const rows = await tx.trip.findMany({ where: { status: { in: ["paid_in_full", "traveling"] } } });
        let count = 0;
        for (const row of rows) {
          const t = await trip(tx, row.id);
          if (t.status === "paid_in_full" && t.startDate && t.startDate <= /* @__PURE__ */ new Date()) {
            await transition(tx, context, t, "traveling");
            count++;
          } else if (t.status === "traveling" && t.endDate && t.endDate < /* @__PURE__ */ new Date()) {
            await transition(tx, context, t, "completed");
            count++;
          }
        }
        const lapsed = await tx.tripComponent.findMany({ where: { bookingStatus: "held", holdUntil: { lt: /* @__PURE__ */ new Date() } }, select: { id: true, tripId: true, title: true } });
        for (const h of lapsed) {
          await trip(tx, h.tripId);
          const m = await tx.tripComponent.updateMany({ where: { id: h.id, bookingStatus: "held", holdUntil: { lt: /* @__PURE__ */ new Date() } }, data: { bookingStatus: "quoted", holdUntil: null } });
          if (m.count === 1) {
            await closeHoldTask(tx, h.id);
            await audit(tx, context, "hold_lapsed", "TripComponent", h.id, { bookingStatus: "held" }, { bookingStatus: "quoted" });
            count++;
          }
        }
        return { count };
      })
    };
    stripeProvider = { id: "stripe-test", code: "pp_stripe", createPaymentFunction: "stripe", getPaymentStatusFunction: "stripe", capturePaymentFunction: "stripe", refundPaymentFunction: "stripe", generatePaymentLinkFunction: "stripe", handleWebhookFunction: "stripe", credentials: {} };
    DESTINATION_SELECT = { name: true, slug: true, country: true, specialty: true };
    INVOICE_VIEW = { number: true, status: true, tripId: true, partyId: true, totalCents: true, collectedCents: true, currencyCode: true, dueAt: true, trip: { select: { title: true, tripNumber: true, status: true } }, lines: { select: { description: true, amountCents: true, kind: true } }, payments: { select: { refundedAmount: true } } };
  }
});

// keystone.ts
var keystone_exports = {};
__export(keystone_exports, {
  default: () => keystone_default2
});
module.exports = __toCommonJS(keystone_exports);

// features/keystone/index.ts
var import_auth = require("@keystone-6/auth");
var import_core48 = require("@keystone-6/core");
var import_config = require("dotenv/config");

// features/keystone/models/User.ts
var import_core = require("@keystone-6/core");
var import_access = require("@keystone-6/core/access");
var import_fields2 = require("@keystone-6/core/fields");
init_access();

// features/keystone/models/trackingFields.ts
var import_fields = require("@keystone-6/core/fields");
var trackingFields = {
  createdAt: (0, import_fields.timestamp)({
    access: { read: () => true, create: () => false, update: () => false },
    validation: { isRequired: true },
    defaultValue: { kind: "now" },
    ui: {
      createView: { fieldMode: "hidden" },
      itemView: { fieldMode: "read" }
    }
  }),
  updatedAt: (0, import_fields.timestamp)({
    access: { read: () => true, create: () => false, update: () => false },
    db: { updatedAt: true },
    validation: { isRequired: true },
    defaultValue: { kind: "now" },
    ui: {
      createView: { fieldMode: "hidden" },
      itemView: { fieldMode: "read" }
    }
  })
};

// features/keystone/models/User.ts
var canSeePay = (a) => permissions.canReadPayments(a) || permissions.canManagePayments(a);
var User = (0, import_core.list)({
  access: {
    operation: {
      ...(0, import_access.allOperations)(isSignedIn),
      create: (args) => {
        if (process.env.PUBLIC_SIGNUPS_ALLOWED === "true") {
          return true;
        }
        return permissions.canManagePeople(args);
      },
      delete: permissions.canManagePeople
    },
    filter: {
      query: rules.canReadPeople,
      update: rules.canUpdatePeople
    }
  },
  ui: {
    hideCreate: (args) => !permissions.canManagePeople(args),
    hideDelete: (args) => !permissions.canManagePeople(args),
    listView: {
      initialColumns: ["name", "email", "role", "tasks"]
    },
    itemView: {
      defaultFieldMode: ({ session, item }) => {
        if (session?.data.role?.canEditOtherPeople) return "edit";
        if (session?.itemId === item?.id) return "edit";
        return "read";
      }
    }
  },
  fields: {
    name: (0, import_fields2.text)({
      validation: {
        isRequired: true
      }
    }),
    email: (0, import_fields2.text)({
      isFilterable: false,
      isOrderable: false,
      isIndexed: "unique",
      validation: {
        isRequired: true
      }
    }),
    password: (0, import_fields2.password)({
      access: {
        read: import_access.denyAll,
        update: ({ session, item }) => permissions.canManagePeople({ session }) || session?.itemId === item.id
      },
      validation: { isRequired: true }
    }),
    role: (0, import_fields2.relationship)({
      ref: "Role.assignedTo",
      access: {
        create: permissions.canManagePeople,
        update: permissions.canManagePeople
      },
      ui: {
        itemView: {
          fieldMode: (args) => permissions.canManagePeople(args) ? "edit" : "read"
        }
      }
    }),
    onboardingStatus: (0, import_fields2.select)({ options: ["not_started", "in_progress", "completed", "dismissed"], defaultValue: "not_started", access: { update: permissions.canManageOnboarding } }),
    tasks: (0, import_fields2.relationship)({ ref: "Task.assignee", many: true }),
    trips: (0, import_fields2.relationship)({ ref: "Trip.advisor", many: true }),
    insuranceOffers: (0, import_fields2.relationship)({ ref: "InsuranceOffer.recordedBy", many: true }),
    inquiries: (0, import_fields2.relationship)({ ref: "Inquiry.assignedAdvisor", many: true }),
    commissionLedger: (0, import_fields2.relationship)({ ref: "AdvisorCommissionLedger.advisor", many: true, isFilterable: permissions.canManageCommissions, access: { create: () => false, update: () => false } }),
    auditEvents: (0, import_fields2.relationship)({ ref: "AuditEvent.actor", many: true, isFilterable: permissions.canReadAudit, access: { create: () => false, update: () => false } }),
    requestedApprovals: (0, import_fields2.relationship)({ ref: "ManagerApproval.requestedBy", many: true, isFilterable: (a) => permissions.canIssueRefunds(a) || permissions.canManageCommissions(a) || permissions.canManageSettings(a), access: { create: () => false, update: () => false } }),
    approvedApprovals: (0, import_fields2.relationship)({ ref: "ManagerApproval.approvedBy", many: true, isFilterable: (a) => permissions.canIssueRefunds(a) || permissions.canManageCommissions(a) || permissions.canManageSettings(a), access: { create: () => false, update: () => false } }),
    processedPayments: (0, import_fields2.relationship)({ ref: "Payment.processedBy", many: true, isFilterable: canSeePay, access: { create: () => false, update: () => false } }),
    requestedRefunds: (0, import_fields2.relationship)({ ref: "Refund.requestedBy", many: true, isFilterable: canSeePay, access: { create: () => false, update: () => false } }),
    approvedRefunds: (0, import_fields2.relationship)({ ref: "Refund.approvedBy", many: true, isFilterable: canSeePay, access: { create: () => false, update: () => false } }),
    ...trackingFields
  }
});

// features/keystone/models/Role.ts
var import_core2 = require("@keystone-6/core");
var import_fields3 = require("@keystone-6/core/fields");
init_access();
var Role = (0, import_core2.list)({
  access: { operation: { query: isSignedIn, create: permissions.canManageRoles, update: permissions.canManageRoles, delete: permissions.canManageRoles } },
  ui: { hideCreate: (args) => !permissions.canManageRoles(args) },
  fields: { name: (0, import_fields3.text)({ validation: { isRequired: true } }), ...Object.fromEntries(permissionNames.map((name) => [name, (0, import_fields3.checkbox)({ defaultValue: false })])), assignedTo: (0, import_fields3.relationship)({ ref: "User.role", many: true }), ...trackingFields }
});

// features/keystone/models/OAuthApp.ts
var import_core3 = require("@keystone-6/core");
var import_fields4 = require("@keystone-6/core/fields");
init_access();

// features/keystone/mcp-oauth/core.ts
var import_node_crypto = __toESM(require("node:crypto"));
var MCP_SCOPES = ["mcp:read", "mcp:write"];
var MCP_ACCESS_PREFIX = "mcp_at_";
var ACCESS_TOKEN_TTL_SECONDS = 60 * 60;
var REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1e3;
var AUTHORIZATION_CODE_TTL_MS = 5 * 60 * 1e3;
var CONSENT_TICKET_TTL_MS = 10 * 60 * 1e3;
var DEVELOPMENT_SECRET = "this secret should only be used in testing";
function secret() {
  return process.env.SESSION_SECRET || DEVELOPMENT_SECRET;
}
function randomToken(prefix, bytes = 32) {
  return `${prefix}${import_node_crypto.default.randomBytes(bytes).toString("base64url")}`;
}
function digestToken(token, purpose = "mcp-oauth-token") {
  return import_node_crypto.default.createHmac("sha256", secret()).update(`${purpose}\0${token}`, "utf8").digest("hex");
}
function bearerToken(header) {
  const value = Array.isArray(header) ? header[0] : header;
  if (typeof value !== "string") return null;
  const match = /^Bearer\s+(\S+)\s*$/i.exec(value);
  return match ? match[1] : null;
}
function isMcpAccessToken(token) {
  return typeof token === "string" && token.startsWith(MCP_ACCESS_PREFIX) && token.length > MCP_ACCESS_PREFIX.length;
}
function storedScopes(value) {
  return Array.isArray(value) ? MCP_SCOPES.filter((scope) => value.includes(scope)) : [];
}

// features/keystone/models/OAuthApp.ts
var OAuthApp = (0, import_core3.list)({
  access: {
    operation: {
      query: permissions.canManagePeople,
      create: permissions.canManagePeople,
      update: permissions.canManagePeople,
      delete: permissions.canManagePeople
    }
  },
  fields: {
    name: (0, import_fields4.text)({
      validation: {
        isRequired: true
      }
    }),
    clientId: (0, import_fields4.text)({
      isIndexed: "unique",
      hooks: {
        resolveInput: ({ operation, resolvedData }) => {
          if (operation === "create" && !resolvedData.clientId) {
            return randomToken("mcp_cl_", 18);
          }
          return resolvedData.clientId;
        }
      },
      ui: {
        createView: { fieldMode: "hidden" },
        itemView: { fieldMode: "read" },
        description: "Auto-generated unique identifier for your application."
      }
    }),
    clientSecret: (0, import_fields4.text)({
      access: {
        read: () => false
      },
      hooks: {
        resolveInput: ({ resolvedData }) => {
          if (resolvedData.clientSecret) {
            return digestToken(resolvedData.clientSecret, "oauth-client-secret");
          }
          return void 0;
        }
      },
      ui: {
        createView: { fieldMode: "hidden" },
        itemView: { fieldMode: "hidden" },
        description: "Stored only as a digest. Public MCP clients have no secret."
      }
    }),
    tokenEndpointAuthMethod: (0, import_fields4.select)({
      options: [
        { label: "Client secret (POST)", value: "client_secret_post" },
        { label: "Client secret (Basic)", value: "client_secret_basic" },
        { label: "None (public PKCE client)", value: "none" }
      ],
      defaultValue: "client_secret_post",
      ui: {
        description: "How the app authenticates at the token endpoint. MCP clients are public (none)."
      }
    }),
    redirectUris: (0, import_fields4.json)({
      defaultValue: [],
      ui: {
        description: "Array of allowed redirect URIs for OAuth callbacks"
      }
    }),
    scopes: (0, import_fields4.json)({
      defaultValue: [...MCP_SCOPES],
      ui: {
        description: "Array of allowed OAuth scopes. MCP scopes only narrow the signed-in user's own access."
      }
    }),
    webhookUrl: (0, import_fields4.text)({
      ui: {
        description: "URL to receive webhook notifications"
      }
    }),
    status: (0, import_fields4.select)({
      options: [
        { label: "Active", value: "active" },
        { label: "Suspended", value: "suspended" },
        { label: "Pending", value: "pending" }
      ],
      defaultValue: "active"
    }),
    installUrl: (0, import_fields4.text)({
      ui: {
        description: "URL where users can install this app"
      }
    }),
    uninstallUrl: (0, import_fields4.text)({
      ui: {
        description: "URL to handle app uninstallation"
      }
    }),
    description: (0, import_fields4.text)({
      ui: {
        displayMode: "textarea"
      }
    }),
    metadata: (0, import_fields4.json)({
      defaultValue: {},
      ui: {
        description: "Additional app-specific configuration and settings"
      }
    }),
    developerEmail: (0, import_fields4.text)(),
    privacyPolicyUrl: (0, import_fields4.text)(),
    termsOfServiceUrl: (0, import_fields4.text)(),
    supportUrl: (0, import_fields4.text)(),
    ...trackingFields
  },
  ui: {
    labelField: "name",
    listView: {
      initialColumns: ["name", "clientId", "status", "createdAt"]
    }
  }
});

// features/keystone/models/OAuthToken.ts
var import_core5 = require("@keystone-6/core");
var import_fields5 = require("@keystone-6/core/fields");
init_access();
var digestTokenInput = {
  resolveInput: ({ resolvedData, fieldKey }) => resolvedData[fieldKey] ? digestToken(resolvedData[fieldKey]) : resolvedData[fieldKey]
};
var OAuthToken = (0, import_core5.list)({
  access: {
    operation: {
      query: permissions.canManagePeople,
      create: permissions.canManagePeople,
      update: permissions.canManagePeople,
      delete: permissions.canManagePeople
    }
  },
  fields: {
    tokenType: (0, import_fields5.select)({
      options: [
        { label: "Authorization Code", value: "authorization_code" },
        { label: "Access Token", value: "access_token" },
        { label: "Refresh Token", value: "refresh_token" }
      ],
      validation: {
        isRequired: true
      }
    }),
    token: (0, import_fields5.text)({
      access: { read: () => false },
      validation: {
        isRequired: true
      },
      isIndexed: "unique",
      hooks: digestTokenInput
    }),
    clientId: (0, import_fields5.text)({
      validation: {
        isRequired: true
      },
      isIndexed: true
    }),
    user: (0, import_fields5.relationship)({
      ref: "User",
      ui: {
        description: "The user who authorized this token"
      }
    }),
    scopes: (0, import_fields5.json)({
      defaultValue: [],
      ui: {
        description: "Array of granted scopes"
      }
    }),
    redirectUri: (0, import_fields5.text)({
      ui: {
        description: "The redirect URI used during authorization"
      }
    }),
    resource: (0, import_fields5.text)({
      ui: {
        description: "The MCP endpoint (RFC 8707 resource) this grant is for"
      }
    }),
    expiresAt: (0, import_fields5.timestamp)({
      ui: {
        description: "When this token expires"
      }
    }),
    isRevoked: (0, import_fields5.select)({
      options: [
        { label: "Active", value: "false" },
        { label: "Revoked", value: "true" }
      ],
      defaultValue: "false"
    }),
    authorizationCode: (0, import_fields5.text)({
      access: { read: () => false },
      hooks: digestTokenInput,
      ui: {
        description: "The authorization code that was exchanged for this token (for access tokens)"
      }
    }),
    refreshToken: (0, import_fields5.text)({
      access: { read: () => false },
      hooks: digestTokenInput,
      ui: {
        description: "Associated refresh token (for access tokens)"
      }
    }),
    accessToken: (0, import_fields5.text)({
      access: { read: () => false },
      hooks: digestTokenInput,
      ui: {
        description: "Associated access token (for refresh tokens)"
      }
    }),
    state: (0, import_fields5.text)({
      ui: {
        description: "OAuth state parameter for CSRF protection"
      }
    }),
    codeChallenge: (0, import_fields5.text)({
      ui: {
        description: "PKCE code challenge"
      }
    }),
    codeChallengeMethod: (0, import_fields5.select)({
      options: [
        { label: "Plain", value: "plain" },
        { label: "SHA256", value: "S256" }
      ],
      ui: {
        description: "PKCE code challenge method"
      }
    }),
    ...trackingFields
  },
  ui: {
    labelField: "clientId",
    listView: {
      initialColumns: ["tokenType", "clientId", "user", "scopes", "expiresAt", "isRevoked"]
    }
  }
});

// features/keystone/models/Client.ts
var import_core8 = require("@keystone-6/core");
var import_fields7 = require("@keystone-6/core/fields");
init_client_profile();

// features/keystone/models/domainFields.ts
var import_core7 = require("@keystone-6/core");
var import_fields6 = require("@keystone-6/core/fields");
var import_node_crypto2 = require("node:crypto");
init_access();
var currency = () => (0, import_fields6.text)({ defaultValue: "USD", validation: { match: { regex: /^[A-Z]{3}$/, explanation: "ISO 4217 currency" } } });
var cents = () => (0, import_fields6.integer)({ defaultValue: 0 });
var bps = () => (0, import_fields6.integer)({ defaultValue: 0, validation: { min: 0, max: 1e4 } });
var state = (values) => (0, import_fields6.select)({ type: "enum", options: values.map((value) => ({ label: value, value })), defaultValue: values[0], access: { create: () => false, update: () => false } });
var code = (prefix) => (0, import_fields6.text)({ isIndexed: "unique", hooks: { resolveInput: ({ operation, resolvedData, fieldKey }) => operation === "create" ? `${prefix}-${(0, import_node_crypto2.randomBytes)(8).toString("hex").toUpperCase()}` : resolvedData[fieldKey] }, access: { update: () => false } });
var domainAccess = (permission, evidence = false) => ({ operation: { query: permissions[permission], create: evidence ? () => false : permissions[permission], update: evidence ? () => false : permissions[permission], delete: () => false } });
var tripSum = (kind) => (0, import_fields6.virtual)({ field: import_core7.graphql.field({ type: import_core7.graphql.Int, async resolve(item, _args, context) {
  const trip2 = await context.prisma.trip.findUnique({ where: { id: item.id }, include: { components: true, invoices: true } });
  const live = (trip2?.components || []).filter((x) => x.bookingStatus !== "cancelled");
  const sell = live.reduce((n, x) => n + x.sellCents, trip2?.planningFeeCents || 0);
  const collectible = live.filter((x) => x.paymentModel === "agency_collects").reduce((n, x) => n + x.sellCents, trip2?.planningFeeCents || 0);
  const collected = (trip2?.invoices || []).filter((x) => x.status !== "refunded").reduce((n, x) => n + x.collectedCents, 0);
  return kind === "sell" ? sell : kind === "collected" ? collected : kind === "balance" ? Math.max(collectible - collected, 0) : live.reduce((n, x) => n + x.commissionCents, 0);
} }) });
var moneyShown = (centsField) => (0, import_fields6.virtual)({ field: import_core7.graphql.field({ type: import_core7.graphql.String, resolve(item) {
  const n = Number(item[centsField] || 0);
  const cur = /^[A-Z]{3}$/.test(item.currencyCode || "") ? item.currencyCode : "USD";
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: cur }).format(n / 100);
  } catch {
    return (n / 100).toFixed(2) + " " + cur;
  }
} }), label: "Amount", ui: { createView: { fieldMode: "hidden" }, itemView: { fieldMode: "read" } } });

// features/keystone/models/Client.ts
var Client = (0, import_core8.list)({
  access: { ...domainAccess("canManageClients", false) },
  fields: {
    name: (0, import_fields7.text)(),
    email: (0, import_fields7.text)(),
    phone: (0, import_fields7.text)(),
    address: (0, import_fields7.text)(),
    preferences: (0, import_fields7.text)(),
    source: (0, import_fields7.text)(),
    preferenceTags: (0, import_fields7.json)(),
    travelProfile: (0, import_fields7.json)(),
    // Write-only like passport expiry: stored, never readable through the API. Only program names are exposed.
    loyaltyNumbers: (0, import_fields7.json)({ access: { read: () => false, create: () => false, update: () => false } }),
    loyaltyPrograms: (0, import_fields7.virtual)({ field: import_core8.graphql.field({ type: import_core8.graphql.String, async resolve(item, _a, context) {
      const c = await context.prisma.client.findUnique({ where: { id: item.id }, select: { loyaltyNumbers: true } });
      return JSON.stringify(loyaltyPrograms(c?.loyaltyNumbers));
    } }) }),
    marketingConsent: (0, import_fields7.checkbox)(),
    travelers: (0, import_fields7.relationship)({ ref: "Traveler.client", many: true }),
    inquiries: (0, import_fields7.relationship)({ ref: "Inquiry.client", many: true }),
    trips: (0, import_fields7.relationship)({ ref: "Trip.client", many: true }),
    lifetimeValueCents: (0, import_fields7.virtual)({ field: import_core8.graphql.field({ type: import_core8.graphql.Int, async resolve(item, _args, context) {
      const rows = await context.prisma.clientInvoice.aggregate({ where: { trip: { clientId: item.id } }, _sum: { collectedCents: true } });
      return rows._sum.collectedCents || 0;
    } }) }),
    ...trackingFields
  }
});

// features/keystone/models/Traveler.ts
var import_core9 = require("@keystone-6/core");
var import_fields8 = require("@keystone-6/core/fields");
var Traveler = (0, import_core9.list)({
  access: { ...domainAccess("canManageClients", true), filter: { query: ({ session }) => session?.data.role?.canManageRoles || session?.data.role?.canManageTrips ? true : { trips: { some: { advisor: { id: { equals: session?.itemId } } } } } } },
  fields: {
    firstName: (0, import_fields8.text)(),
    lastName: (0, import_fields8.text)(),
    knownTravelerNumber: (0, import_fields8.text)({ isFilterable: false, isOrderable: false, access: { read: () => false, create: () => false, update: () => false } }),
    nationality: (0, import_fields8.text)(),
    notes: (0, import_fields8.text)(),
    dateOfBirth: (0, import_fields8.timestamp)({ isFilterable: false, isOrderable: false, access: { read: () => false, create: () => false, update: () => false } }),
    passportExpiresAt: (0, import_fields8.timestamp)({ isFilterable: false, isOrderable: false, access: { read: () => false, create: () => false, update: () => false } }),
    passportOnFile: (0, import_fields8.checkbox)(),
    client: (0, import_fields8.relationship)({ ref: "Client.travelers", many: false }),
    trips: (0, import_fields8.relationship)({ ref: "Trip.travelers", many: true }),
    components: (0, import_fields8.relationship)({ ref: "TripComponent.travelers", many: true }),
    parties: (0, import_fields8.relationship)({ ref: "TripParty.travelers", many: true }),
    insuranceOffers: (0, import_fields8.relationship)({ ref: "InsuranceOffer.traveler", many: true }),
    rooms: (0, import_fields8.relationship)({ ref: "TripRoom.guests", many: true }),
    documents: (0, import_fields8.relationship)({ ref: "Document.traveler", many: true }),
    ...trackingFields
  }
});

// features/keystone/models/Inquiry.ts
var import_core10 = require("@keystone-6/core");
var import_fields9 = require("@keystone-6/core/fields");
var Inquiry = (0, import_core10.list)({
  access: { ...domainAccess("canManageTrips", true) },
  fields: {
    name: (0, import_fields9.text)(),
    email: (0, import_fields9.text)(),
    phone: (0, import_fields9.text)(),
    destinations: (0, import_fields9.text)(),
    source: (0, import_fields9.text)(),
    budgetCents: cents(),
    travelWindowStart: (0, import_fields9.timestamp)(),
    travelWindowEnd: (0, import_fields9.timestamp)(),
    client: (0, import_fields9.relationship)({ ref: "Client.inquiries", many: false }),
    assignedAdvisor: (0, import_fields9.relationship)({ ref: "User.inquiries", many: false }),
    tripType: state(["honeymoon", "family", "group", "corporate", "cruise", "adventure"]),
    partySize: (0, import_fields9.integer)({ defaultValue: 1, validation: { min: 1 } }),
    status: state(["new", "qualifying", "proposal", "won", "lost"]),
    lostReason: (0, import_fields9.text)({ access: { create: () => false, update: () => false } }),
    trips: (0, import_fields9.relationship)({ ref: "Trip.inquiry", many: true }),
    currencyCode: currency(),
    ...trackingFields
  }
});

// features/keystone/models/Destination.ts
var import_core11 = require("@keystone-6/core");
var import_fields10 = require("@keystone-6/core/fields");
var Destination = (0, import_core11.list)({
  access: { ...domainAccess("canManageTrips", false) },
  fields: {
    name: (0, import_fields10.text)(),
    slug: (0, import_fields10.text)(),
    country: (0, import_fields10.text)(),
    specialty: (0, import_fields10.text)(),
    photo: (0, import_fields10.image)({ storage: "my_images" }),
    trips: (0, import_fields10.relationship)({ ref: "Trip.destinations", many: true }),
    journeys: (0, import_fields10.relationship)({ ref: "Journey.destination", many: true }),
    ...trackingFields
  }
});

// features/keystone/models/Trip.ts
var import_core12 = require("@keystone-6/core");
var import_fields11 = require("@keystone-6/core/fields");
init_passport_check();
init_insurance_offer();
var Trip = (0, import_core12.list)({
  access: { ...domainAccess("canManageTrips", true) },
  fields: {
    title: (0, import_fields11.text)(),
    // JSON text: [{id,status}] per traveler. Computed from the hidden expiry date so the date itself never leaves the server.
    passportChecks: (0, import_fields11.virtual)({ field: import_core12.graphql.field({ type: import_core12.graphql.String, async resolve(item, _a, context) {
      const t = await context.prisma.trip.findUnique({ where: { id: item.id }, select: { startDate: true, endDate: true, travelers: { select: { id: true, passportExpiresAt: true } } } });
      return JSON.stringify((t?.travelers || []).map((x) => ({ id: x.id, status: passportStatus(x.passportExpiresAt, t) })));
    } }) }),
    // JSON text: [{id,status,recordedAt,waiverNote}] per traveler, from the latest row of the append-only record.
    insuranceChecks: (0, import_fields11.virtual)({ field: import_core12.graphql.field({ type: import_core12.graphql.String, async resolve(item, _a, context) {
      const t = await context.prisma.trip.findUnique({ where: { id: item.id }, select: { travelers: { select: { id: true } }, insuranceOffers: { orderBy: [{ recordedAt: "asc" }, { createdAt: "asc" }], select: { travelerId: true, decision: true, recordedAt: true, waiverNote: true } } } });
      return JSON.stringify((t?.travelers || []).map((x) => ({ id: x.id, ...currentInsurance(t.insuranceOffers, x.id) })));
    } }) }),
    planningFeeCents: cents(),
    startDate: (0, import_fields11.timestamp)(),
    endDate: (0, import_fields11.timestamp)(),
    tripNumber: code("TR"),
    client: (0, import_fields11.relationship)({ ref: "Client.trips", many: false }),
    advisor: (0, import_fields11.relationship)({ ref: "User.trips", many: false }),
    inquiry: (0, import_fields11.relationship)({ ref: "Inquiry.trips", many: false }),
    destinations: (0, import_fields11.relationship)({ ref: "Destination.trips", many: true }),
    // Set for a trip booked online on a dated journey departure; its travelers count against the departure's places.
    departure: (0, import_fields11.relationship)({ ref: "JourneyDeparture.trips", many: false }),
    status: state(["planning", "proposal_sent", "accepted", "booked", "final_payment_due", "paid_in_full", "traveling", "completed", "cancelled"]),
    cancelReason: (0, import_fields11.text)({ access: { create: () => false, update: () => false } }),
    cancelledAt: (0, import_fields11.timestamp)({ access: { create: () => false, update: () => false } }),
    travelers: (0, import_fields11.relationship)({ ref: "Traveler.trips", many: true }),
    proposals: (0, import_fields11.relationship)({ ref: "Proposal.trip", many: true }),
    components: (0, import_fields11.relationship)({ ref: "TripComponent.trip", many: true }),
    days: (0, import_fields11.relationship)({ ref: "ItineraryDay.trip", many: true }),
    invoices: (0, import_fields11.relationship)({ ref: "ClientInvoice.trip", many: true }),
    parties: (0, import_fields11.relationship)({ ref: "TripParty.trip", many: true }),
    insuranceOffers: (0, import_fields11.relationship)({ ref: "InsuranceOffer.trip", many: true }),
    rooms: (0, import_fields11.relationship)({ ref: "TripRoom.trip", many: true }),
    schedule: (0, import_fields11.relationship)({ ref: "PaymentSchedule.trip", many: true }),
    funds: (0, import_fields11.relationship)({ ref: "ClientFundsEntry.trip", many: true }),
    tasks: (0, import_fields11.relationship)({ ref: "Task.trip", many: true }),
    documents: (0, import_fields11.relationship)({ ref: "Document.trip", many: true }),
    itineraryToken: (0, import_fields11.text)(),
    currencyCode: currency(),
    totalSellCents: tripSum("sell"),
    totalCollectedCents: tripSum("collected"),
    balanceDueCents: tripSum("balance"),
    expectedCommissionCents: tripSum("commission"),
    ...trackingFields
  }
});

// features/keystone/models/Journey.ts
var import_core13 = require("@keystone-6/core");
var import_fields12 = require("@keystone-6/core/fields");
var Journey = (0, import_core13.list)({
  access: { ...domainAccess("canManageTrips", false) },
  fields: {
    title: (0, import_fields12.text)({ validation: { isRequired: true } }),
    slug: (0, import_fields12.text)({ isIndexed: "unique", access: { update: () => false } }),
    summary: (0, import_fields12.text)(),
    description: (0, import_fields12.text)({ ui: { displayMode: "textarea" } }),
    included: (0, import_fields12.text)({ ui: { displayMode: "textarea" } }),
    cancellationPolicy: (0, import_fields12.text)({ ui: { displayMode: "textarea" } }),
    days: (0, import_fields12.integer)({ defaultValue: 7, validation: { min: 1, max: 120 } }),
    // [{ title, details }] in day order; copied onto the trip's day-by-day plan when someone books.
    itinerary: (0, import_fields12.json)({ defaultValue: [] }),
    pricePerTravelerCents: cents(),
    // Share of the price taken at booking. 10000 means the whole price is paid at booking.
    depositBps: bps(),
    // The balance is due this many days before departure; a booking made later than that pays in full.
    balanceDueDays: (0, import_fields12.integer)({ defaultValue: 60, validation: { min: 0, max: 365 } }),
    commissionBps: bps(),
    photo: (0, import_fields12.image)({ storage: "my_images" }),
    destination: (0, import_fields12.relationship)({ ref: "Destination.journeys", many: false }),
    supplier: (0, import_fields12.relationship)({ ref: "Supplier", many: false }),
    advisor: (0, import_fields12.relationship)({ ref: "User", many: false }),
    departures: (0, import_fields12.relationship)({ ref: "JourneyDeparture.journey", many: true }),
    status: state(["draft", "published", "archived"]),
    currencyCode: currency(),
    ...trackingFields
  }
});

// features/keystone/models/JourneyDeparture.ts
var import_core14 = require("@keystone-6/core");
var import_fields13 = require("@keystone-6/core/fields");
var JourneyDeparture = (0, import_core14.list)({
  access: { ...domainAccess("canManageTrips", true) },
  fields: {
    journey: (0, import_fields13.relationship)({ ref: "Journey.departures", many: false }),
    startDate: (0, import_fields13.timestamp)({ validation: { isRequired: true } }),
    capacity: (0, import_fields13.integer)({ defaultValue: 12, validation: { min: 1, max: 500 } }),
    status: state(["open", "closed"]),
    trips: (0, import_fields13.relationship)({ ref: "Trip.departure", many: true }),
    ...trackingFields
  }
});

// features/keystone/models/Subscriber.ts
var import_core15 = require("@keystone-6/core");
var import_fields14 = require("@keystone-6/core/fields");
var Subscriber = (0, import_core15.list)({
  access: { ...domainAccess("canManageClients", true) },
  fields: {
    email: (0, import_fields14.text)({ isIndexed: "unique", validation: { isRequired: true } }),
    source: (0, import_fields14.text)(),
    ...trackingFields
  }
});

// features/keystone/models/Proposal.ts
var import_core16 = require("@keystone-6/core");
var import_fields15 = require("@keystone-6/core/fields");
var Proposal = (0, import_core16.list)({
  access: { ...domainAccess("canManageTrips", true) },
  fields: {
    introNote: (0, import_fields15.text)(),
    depositBps: (0, import_fields15.integer)({ defaultValue: 0, validation: { min: 0, max: 1e4 } }),
    acceptedByName: (0, import_fields15.text)(),
    publicToken: (0, import_fields15.text)(),
    acceptedSnapshotHash: (0, import_fields15.text)(),
    sentAt: (0, import_fields15.timestamp)(),
    acceptedAt: (0, import_fields15.timestamp)(),
    acceptedSnapshot: (0, import_fields15.json)(),
    version: (0, import_fields15.integer)({ defaultValue: 1 }),
    status: state(["draft", "sent", "viewed", "accepted", "superseded", "declined"]),
    trip: (0, import_fields15.relationship)({ ref: "Trip.proposals", many: false }),
    options: (0, import_fields15.relationship)({ ref: "ProposalOption.proposal", many: true }),
    ...trackingFields
  }
});

// features/keystone/models/ProposalOption.ts
var import_core17 = require("@keystone-6/core");
var import_fields16 = require("@keystone-6/core/fields");
var ProposalOption = (0, import_core17.list)({
  access: { ...domainAccess("canManageTrips", true) },
  fields: {
    title: (0, import_fields16.text)(),
    proposal: (0, import_fields16.relationship)({ ref: "Proposal.options", many: false }),
    items: (0, import_fields16.relationship)({ ref: "ProposalItem.option", many: true }),
    sort: (0, import_fields16.integer)({ defaultValue: 0 }),
    ...trackingFields
  }
});

// features/keystone/models/ProposalItem.ts
var import_core18 = require("@keystone-6/core");
var import_fields17 = require("@keystone-6/core/fields");
var ProposalItem = (0, import_core18.list)({
  access: { ...domainAccess("canManageTrips", true) },
  fields: {
    title: (0, import_fields17.text)(),
    details: (0, import_fields17.text)(),
    image: (0, import_fields17.text)(),
    sellCents: cents(),
    option: (0, import_fields17.relationship)({ ref: "ProposalOption.items", many: false }),
    kind: state(["hotel", "cruise", "tour", "flight", "transfer", "rail", "insurance", "activity", "fee"]),
    supplier: (0, import_fields17.relationship)({ ref: "Supplier.proposalItems", many: false }),
    estimatedCommissionBps: bps(),
    sort: (0, import_fields17.integer)({ defaultValue: 0 }),
    currencyCode: currency(),
    ...trackingFields
  }
});

// features/keystone/models/TripComponent.ts
var import_core19 = require("@keystone-6/core");
var import_fields18 = require("@keystone-6/core/fields");
var TripComponent = (0, import_core19.list)({
  access: { ...domainAccess("canManageTrips", true) },
  fields: {
    title: (0, import_fields18.text)(),
    confirmationNumber: (0, import_fields18.text)(),
    cancellationPolicy: (0, import_fields18.text)(),
    sellCents: cents(),
    netCostCents: cents(),
    depositCents: cents(),
    commissionCents: cents(),
    startAt: (0, import_fields18.timestamp)(),
    endAt: (0, import_fields18.timestamp)(),
    depositDueAt: (0, import_fields18.timestamp)(),
    finalDueAt: (0, import_fields18.timestamp)(),
    holdUntil: (0, import_fields18.timestamp)(),
    supplierDueAt: (0, import_fields18.timestamp)(),
    confirmedAt: (0, import_fields18.timestamp)(),
    commissionClaimedAt: (0, import_fields18.timestamp)({ access: { create: () => false, update: () => false } }),
    commissionClaimReference: (0, import_fields18.text)({ access: { create: () => false, update: () => false } }),
    confirmedBy: (0, import_fields18.relationship)({ ref: "User", many: false, access: { create: () => false, update: () => false } }),
    cancelPenaltySchedule: (0, import_fields18.json)(),
    purchaseSnapshot: (0, import_fields18.json)(),
    trip: (0, import_fields18.relationship)({ ref: "Trip.components", many: false }),
    supplier: (0, import_fields18.relationship)({ ref: "Supplier.components", many: false }),
    kind: state(["hotel", "cruise", "tour", "flight", "transfer", "rail", "insurance", "activity", "fee"]),
    bookingStatus: state(["quoted", "held", "booked", "ticketed", "cancelled"]),
    paymentModel: state(["client_pays_supplier", "agency_collects"]),
    commissionBps: bps(),
    commissionStatus: state(["expected", "invoiced", "received", "short_paid", "written_off"]),
    travelers: (0, import_fields18.relationship)({ ref: "Traveler.components", many: true }),
    itineraryItems: (0, import_fields18.relationship)({ ref: "ItineraryItem.component", many: true }),
    schedule: (0, import_fields18.relationship)({ ref: "PaymentSchedule.component", many: true }),
    funds: (0, import_fields18.relationship)({ ref: "ClientFundsEntry.component", many: true }),
    supplierPayments: (0, import_fields18.relationship)({ ref: "SupplierPayment.component", many: true }),
    allocations: (0, import_fields18.relationship)({ ref: "CommissionAllocation.component", many: true }),
    advisorLedger: (0, import_fields18.relationship)({ ref: "AdvisorCommissionLedger.component", many: true }),
    currencyCode: currency(),
    ...trackingFields
  }
});

// features/keystone/models/ItineraryDay.ts
var import_core20 = require("@keystone-6/core");
var import_fields19 = require("@keystone-6/core/fields");
var ItineraryDay = (0, import_core20.list)({
  access: { ...domainAccess("canManageTrips", false) },
  fields: {
    title: (0, import_fields19.text)(),
    date: (0, import_fields19.timestamp)(),
    trip: (0, import_fields19.relationship)({ ref: "Trip.days", many: false }),
    items: (0, import_fields19.relationship)({ ref: "ItineraryItem.day", many: true }),
    ...trackingFields
  }
});

// features/keystone/models/ItineraryItem.ts
var import_core21 = require("@keystone-6/core");
var import_fields20 = require("@keystone-6/core/fields");
var ItineraryItem = (0, import_core21.list)({
  access: { ...domainAccess("canManageTrips", false) },
  fields: {
    title: (0, import_fields20.text)(),
    time: (0, import_fields20.text)(),
    location: (0, import_fields20.text)(),
    notes: (0, import_fields20.text)(),
    day: (0, import_fields20.relationship)({ ref: "ItineraryDay.items", many: false }),
    component: (0, import_fields20.relationship)({ ref: "TripComponent.itineraryItems", many: false }),
    sort: (0, import_fields20.integer)({ defaultValue: 0 }),
    ...trackingFields
  }
});

// features/keystone/models/Supplier.ts
var import_core22 = require("@keystone-6/core");
var import_fields21 = require("@keystone-6/core/fields");
var Supplier = (0, import_core22.list)({
  access: { ...domainAccess("canManageSuppliers", false) },
  fields: {
    name: (0, import_fields21.text)(),
    hostAgencyRelation: (0, import_fields21.text)(),
    bookingPortalUrl: (0, import_fields21.text)(),
    iataCliaNotes: (0, import_fields21.text)(),
    kind: state(["hotel", "cruise_line", "tour_operator", "dmc", "airline", "consolidator", "insurer", "transfer"]),
    defaultCommissionBps: bps(),
    commissionPaymentTermsDays: (0, import_fields21.integer)({ defaultValue: 30 }),
    contacts: (0, import_fields21.relationship)({ ref: "SupplierContact.supplier", many: true }),
    proposalItems: (0, import_fields21.relationship)({ ref: "ProposalItem.supplier", many: true }),
    components: (0, import_fields21.relationship)({ ref: "TripComponent.supplier", many: true }),
    receipts: (0, import_fields21.relationship)({ ref: "CommissionReceipt.supplier", many: true }),
    ...trackingFields
  }
});

// features/keystone/models/SupplierContact.ts
var import_core23 = require("@keystone-6/core");
var import_fields22 = require("@keystone-6/core/fields");
var SupplierContact = (0, import_core23.list)({
  access: { ...domainAccess("canManageSuppliers", false) },
  fields: {
    name: (0, import_fields22.text)(),
    email: (0, import_fields22.text)(),
    phone: (0, import_fields22.text)(),
    title: (0, import_fields22.text)(),
    supplier: (0, import_fields22.relationship)({ ref: "Supplier.contacts", many: false }),
    ...trackingFields
  }
});

// features/keystone/models/ClientInvoice.ts
var import_core24 = require("@keystone-6/core");
var import_fields23 = require("@keystone-6/core/fields");
var ClientInvoice = (0, import_core24.list)({
  access: { ...domainAccess("canManagePayments", true) },
  fields: {
    publicToken: (0, import_fields23.text)(),
    totalCents: cents(),
    collectedCents: cents(),
    dueAt: (0, import_fields23.timestamp)(),
    number: code("INV"),
    trip: (0, import_fields23.relationship)({ ref: "Trip.invoices", many: false }),
    party: (0, import_fields23.relationship)({ ref: "TripParty.invoices", many: false }),
    lines: (0, import_fields23.relationship)({ ref: "ClientInvoiceLine.invoice", many: true }),
    status: state(["draft", "sent", "partially_paid", "paid", "refunded", "void"]),
    paymentCollection: (0, import_fields23.relationship)({ ref: "PaymentCollection.invoice", many: false }),
    payments: (0, import_fields23.relationship)({ ref: "Payment.order", many: true }),
    refunds: (0, import_fields23.relationship)({ ref: "Refund.order", many: true }),
    currencyCode: currency(),
    ...trackingFields
  }
});

// features/keystone/models/ClientInvoiceLine.ts
var import_core25 = require("@keystone-6/core");
var import_fields24 = require("@keystone-6/core/fields");
var ClientInvoiceLine = (0, import_core25.list)({
  access: { ...domainAccess("canManagePayments", true) },
  fields: {
    description: (0, import_fields24.text)(),
    amountCents: cents(),
    unitPriceCents: cents(),
    feesCents: cents(),
    taxCents: cents(),
    snapshot: (0, import_fields24.json)(),
    quantity: (0, import_fields24.integer)({ defaultValue: 1, validation: { min: 1 } }),
    kind: state(["planning_fee", "component_deposit", "component_final", "insurance"]),
    invoice: (0, import_fields24.relationship)({ ref: "ClientInvoice.lines", many: false }),
    currencyCode: currency(),
    ...trackingFields
  }
});

// features/keystone/models/PaymentSchedule.ts
var import_core26 = require("@keystone-6/core");
var import_fields25 = require("@keystone-6/core/fields");
var PaymentSchedule = (0, import_core26.list)({
  access: { ...domainAccess("canManagePayments", true) },
  fields: {
    scheduleKey: (0, import_fields25.text)({ isIndexed: "unique", validation: { isRequired: true } }),
    amountCents: cents(),
    dueAt: (0, import_fields25.timestamp)(),
    kind: state(["planning_fee", "component_deposit", "component_final"]),
    trip: (0, import_fields25.relationship)({ ref: "Trip.schedule", many: false }),
    component: (0, import_fields25.relationship)({ ref: "TripComponent.schedule", many: false }),
    status: state(["due", "invoiced", "paid", "cancelled"]),
    currencyCode: currency(),
    ...trackingFields
  }
});

// features/keystone/models/TripParty.ts
var import_core27 = require("@keystone-6/core");
var import_fields26 = require("@keystone-6/core/fields");
var TripParty = (0, import_core27.list)({
  access: { ...domainAccess("canManageTrips", true) },
  fields: {
    name: (0, import_fields26.text)({ validation: { isRequired: true } }),
    // sha256 of the party's own portal secret; unreadable through the API.
    portalToken: (0, import_fields26.text)({ access: { read: () => false, create: () => false, update: () => false } }),
    trip: (0, import_fields26.relationship)({ ref: "Trip.parties", many: false }),
    travelers: (0, import_fields26.relationship)({ ref: "Traveler.parties", many: true }),
    rooms: (0, import_fields26.relationship)({ ref: "TripRoom.party", many: true }),
    invoices: (0, import_fields26.relationship)({ ref: "ClientInvoice.party", many: true }),
    ...trackingFields
  }
});

// features/keystone/models/TripRoom.ts
var import_core28 = require("@keystone-6/core");
var import_fields27 = require("@keystone-6/core/fields");
var TripRoom = (0, import_core28.list)({
  access: { ...domainAccess("canManageTrips", true) },
  fields: {
    label: (0, import_fields27.text)({ validation: { isRequired: true } }),
    roomType: (0, import_fields27.text)(),
    trip: (0, import_fields27.relationship)({ ref: "Trip.rooms", many: false }),
    party: (0, import_fields27.relationship)({ ref: "TripParty.rooms", many: false }),
    guests: (0, import_fields27.relationship)({ ref: "Traveler.rooms", many: true }),
    ...trackingFields
  }
});

// features/keystone/models/InsuranceOffer.ts
var import_core29 = require("@keystone-6/core");
var import_fields28 = require("@keystone-6/core/fields");
var InsuranceOffer = (0, import_core29.list)({
  access: { ...domainAccess("canManageTrips", true) },
  fields: {
    trip: (0, import_fields28.relationship)({ ref: "Trip.insuranceOffers", many: false }),
    traveler: (0, import_fields28.relationship)({ ref: "Traveler.insuranceOffers", many: false }),
    decision: state(["offered", "accepted", "declined"]),
    waiverNote: (0, import_fields28.text)(),
    recordedAt: (0, import_fields28.timestamp)(),
    recordedBy: (0, import_fields28.relationship)({ ref: "User.insuranceOffers", many: false }),
    ...trackingFields
  }
});

// features/keystone/models/ClientFundsEntry.ts
var import_core30 = require("@keystone-6/core");
var import_fields29 = require("@keystone-6/core/fields");
var ClientFundsEntry = (0, import_core30.list)({
  access: { ...domainAccess("canManagePayments", true) },
  ui: { listView: { initialColumns: ["entryType", "amountShown", "reason", "trip", "occurredAt"] } },
  fields: {
    reference: (0, import_fields29.text)(),
    reason: (0, import_fields29.text)(),
    amountCents: cents(),
    amountShown: moneyShown("amountCents"),
    occurredAt: (0, import_fields29.timestamp)(),
    trip: (0, import_fields29.relationship)({ ref: "Trip.funds", many: false }),
    component: (0, import_fields29.relationship)({ ref: "TripComponent.funds", many: false }),
    entryType: state(["receipt", "supplier_payment", "refund_to_client", "transfer_planning_fee", "reversal"]),
    reverses: (0, import_fields29.relationship)({ ref: "ClientFundsEntry.reversedBy", many: false }),
    reversedBy: (0, import_fields29.relationship)({ ref: "ClientFundsEntry.reverses", many: false }),
    entryKey: (0, import_fields29.text)({ isIndexed: "unique" }),
    currencyCode: currency(),
    ...trackingFields
  }
});

// features/keystone/models/SupplierPayment.ts
var import_core31 = require("@keystone-6/core");
var import_fields30 = require("@keystone-6/core/fields");
var SupplierPayment = (0, import_core31.list)({
  access: { ...domainAccess("canManageSuppliers", true) },
  fields: {
    method: (0, import_fields30.text)(),
    reference: (0, import_fields30.text)(),
    amountCents: cents(),
    paidAt: (0, import_fields30.timestamp)(),
    component: (0, import_fields30.relationship)({ ref: "TripComponent.supplierPayments", many: false }),
    currencyCode: currency(),
    ...trackingFields
  }
});

// features/keystone/models/CommissionReceipt.ts
var import_core32 = require("@keystone-6/core");
var import_fields31 = require("@keystone-6/core/fields");
var CommissionReceipt = (0, import_core32.list)({
  access: { ...domainAccess("canManageCommissions", true) },
  fields: {
    reference: (0, import_fields31.text)(),
    amountCents: cents(),
    receivedAt: (0, import_fields31.timestamp)(),
    supplier: (0, import_fields31.relationship)({ ref: "Supplier.receipts", many: false }),
    allocations: (0, import_fields31.relationship)({ ref: "CommissionAllocation.receipt", many: true }),
    currencyCode: currency(),
    ...trackingFields
  }
});

// features/keystone/models/CommissionAllocation.ts
var import_core33 = require("@keystone-6/core");
var import_fields32 = require("@keystone-6/core/fields");
var CommissionAllocation = (0, import_core33.list)({
  access: { ...domainAccess("canManageCommissions", true) },
  fields: {
    amountCents: cents(),
    component: (0, import_fields32.relationship)({ ref: "TripComponent.allocations", many: false }),
    receipt: (0, import_fields32.relationship)({ ref: "CommissionReceipt.allocations", many: false }),
    currencyCode: currency(),
    overpaymentCents: (0, import_fields32.integer)({ defaultValue: 0, validation: { min: 0 } }),
    approval: (0, import_fields32.relationship)({ ref: "ManagerApproval" }),
    ...trackingFields
  }
});

// features/keystone/models/AdvisorCommissionLedger.ts
var import_core34 = require("@keystone-6/core");
var import_fields33 = require("@keystone-6/core/fields");
var AdvisorCommissionLedger = (0, import_core34.list)({
  access: { ...domainAccess("canManageCommissions", true) },
  fields: {
    reference: (0, import_fields33.text)(),
    reason: (0, import_fields33.text)(),
    amountCents: cents(),
    occurredAt: (0, import_fields33.timestamp)(),
    entryType: state(["allocation", "reversal", "payout"]),
    advisor: (0, import_fields33.relationship)({ ref: "User.commissionLedger", many: false }),
    component: (0, import_fields33.relationship)({ ref: "TripComponent.advisorLedger", many: false }),
    reverses: (0, import_fields33.relationship)({ ref: "AdvisorCommissionLedger.reversedBy", many: false }),
    reversedBy: (0, import_fields33.relationship)({ ref: "AdvisorCommissionLedger.reverses", many: false }),
    currencyCode: currency(),
    ...trackingFields
  }
});

// features/keystone/models/Document.ts
var import_core35 = require("@keystone-6/core");
var import_fields34 = require("@keystone-6/core/fields");
var Document = (0, import_core35.list)({
  access: { ...domainAccess("canManageDocuments", true), filter: { query: ({ session }) => session?.data.role?.canManageRoles ? true : { trip: { advisor: { id: { equals: session?.itemId } } } } } },
  fields: {
    title: (0, import_fields34.text)(),
    storageKey: (0, import_fields34.text)({ access: { read: () => false, create: () => false, update: () => false } }),
    mimeType: (0, import_fields34.text)(),
    checksumSha256: (0, import_fields34.text)(),
    verifiedAt: (0, import_fields34.timestamp)(),
    byteSize: (0, import_fields34.integer)({ validation: { min: 1 } }),
    kind: state(["passport", "visa", "insurance", "supplier_confirmation", "signed_terms"]),
    trip: (0, import_fields34.relationship)({ ref: "Trip.documents", many: false }),
    traveler: (0, import_fields34.relationship)({ ref: "Traveler.documents", many: false }),
    ...trackingFields
  }
});

// features/keystone/models/Task.ts
var import_core36 = require("@keystone-6/core");
var import_fields35 = require("@keystone-6/core/fields");
var Task = (0, import_core36.list)({
  access: { ...domainAccess("canManageTasks", false) },
  fields: {
    title: (0, import_fields35.text)(),
    taskKey: (0, import_fields35.text)({ isIndexed: "unique" }),
    dueAt: (0, import_fields35.timestamp)(),
    trip: (0, import_fields35.relationship)({ ref: "Trip.tasks", many: false }),
    assignee: (0, import_fields35.relationship)({ ref: "User.tasks", many: false }),
    type: state(["deposit_due", "final_due", "passport_expiring", "commission_overdue", "follow_up"]),
    status: state(["open", "completed", "cancelled"]),
    completedAt: (0, import_fields35.timestamp)({ access: { create: () => false, update: () => false } }),
    completedBy: (0, import_fields35.relationship)({ ref: "User", many: false, access: { create: () => false, update: () => false } }),
    completionNote: (0, import_fields35.text)({ access: { create: () => false, update: () => false } }),
    ...trackingFields
  }
});

// features/keystone/models/AgencySettings.ts
var import_core37 = require("@keystone-6/core");
var import_fields37 = require("@keystone-6/core/fields");

// features/keystone/models/storeLogoFields.ts
var import_fields36 = require("@keystone-6/core/fields");

// features/platform/store-settings/lib/icon-registry.ts
var LOGO_ICONS = [
  {
    id: "3portals",
    name: "3Portals",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g clip-rule="evenodd" fill-rule="evenodd"><path d="m34.5868 8.40061-9.6868-2.59556c-.6687-.17919-1.2108.23679-1.2108.92911v10.02854c0 .6923.5421 1.3988 1.2108 1.578l9.6868 2.5955c.6687.1792 1.2109-.2368 1.2109-.9291v-10.02848c0-.69232-.5422-1.39882-1.2109-1.57801zm-9.6868-6.35625c-2.6749-.71674-4.8434.94718-4.8434 3.71647v10.02847c0 2.7693 2.1685 5.5953 4.8434 6.312l9.6868 2.5956c2.6749.7168 4.8434-.9472 4.8434-3.7165v-10.0284c0-2.76934-2.1685-5.59533-4.8434-6.31207z" fill="#8098f9"/><path d="m26.9812 16.5707-12.1085-3.2444c-.6687-.1792-1.2109.2368-1.2109.9291v12.5356c0 .6923.5422 1.3988 1.2109 1.578l12.1085 3.2445c.6687.1792 1.2108-.2368 1.2108-.9291v-12.5356c0-.6924-.5421-1.3989-1.2108-1.5781zm-12.1085-7.0051c-2.6749-.71674-4.8434.9472-4.8434 3.7165v12.5356c0 2.7693 2.1685 5.5953 4.8434 6.312l12.1085 3.2445c2.6749.7167 4.8433-.9472 4.8433-3.7165v-12.5356c0-2.7693-2.1684-5.5953-4.8433-6.312z" fill="#6172f3"/><path d="m19.3736 24.7409-14.53021-3.8934c-.66873-.1792-1.21085.2368-1.21085.9291v15.0428c0 .6923.54212 1.3988 1.21085 1.578l14.53021 3.8933c.6687.1792 1.2108-.2368 1.2108-.9291v-15.0427c0-.6923-.5421-1.3988-1.2108-1.578zm-14.53021-7.6541c-2.67493-.7167-4.84339.9472-4.84339 3.7165v15.0427c0 2.7693 2.16846 5.5953 4.84339 6.3121l14.53021 3.8933c2.6749.7168 4.8433-.9472 4.8433-3.7164v-15.0428c0-2.7693-2.1684-5.5953-4.8433-6.312z" fill="#444ce7"/></g></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g clip-rule="evenodd" fill="#fff" fill-rule="evenodd"><path d="m34.5868 8.40061-9.6868-2.59556c-.6687-.17919-1.2108.23679-1.2108.92911v10.02854c0 .6923.5421 1.3988 1.2108 1.578l9.6868 2.5955c.6687.1792 1.2109-.2368 1.2109-.9291v-10.02848c0-.69232-.5422-1.39882-1.2109-1.57801zm-9.6868-6.35625c-2.6749-.71674-4.8434.94718-4.8434 3.71647v10.02847c0 2.7693 2.1685 5.5953 4.8434 6.312l9.6868 2.5956c2.6749.7168 4.8434-.9472 4.8434-3.7165v-10.0284c0-2.76934-2.1685-5.59533-4.8434-6.31207z" opacity=".5"/><path d="m26.9812 16.5707-12.1085-3.2444c-.6687-.1792-1.2109.2368-1.2109.9291v12.5356c0 .6923.5422 1.3988 1.2109 1.578l12.1085 3.2445c.6687.1792 1.2108-.2368 1.2108-.9291v-12.5356c0-.6924-.5421-1.3989-1.2108-1.5781zm-12.1085-7.0051c-2.6749-.71674-4.8434.9472-4.8434 3.7165v12.5356c0 2.7693 2.1685 5.5953 4.8434 6.312l12.1085 3.2445c2.6749.7167 4.8433-.9472 4.8433-3.7165v-12.5356c0-2.7693-2.1684-5.5953-4.8433-6.312z" opacity=".7"/><path d="m19.3736 24.7409-14.53021-3.8934c-.66873-.1792-1.21085.2368-1.21085.9291v15.0428c0 .6923.54212 1.3988 1.21085 1.578l14.53021 3.8933c.6687.1792 1.2108-.2368 1.2108-.9291v-15.0427c0-.6923-.5421-1.3988-1.2108-1.578zm-14.53021-7.6541c-2.67493-.7167-4.84339.9472-4.84339 3.7165v15.0427c0 2.7693 2.16846 5.5953 4.84339 6.3121l14.53021 3.8933c2.6749.7168 4.8433-.9472 4.8433-3.7164v-15.0428c0-2.7693-2.1684-5.5953-4.8433-6.312z"/></g></svg>`
  },
  {
    id: "45-degrees",
    name: "45 Degrees",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 24 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path d="m0 15.8981h17.3455l-17.061314 17.0613 2.756374 2.7564 17.06134-17.0613v17.3455h.1104l3.7877-3.7877v-15.9638l-4.2485-4.2485h-15.96596l-3.78553995 3.7855z" fill="#155eef"/></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 24 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path d="m0 15.8981h17.3455l-17.061314 17.0613 2.756374 2.7564 17.06134-17.0613v17.3455h.1104l3.7877-3.7877v-15.9638l-4.2485-4.2485h-15.96596l-3.78553995 3.7855z" fill="#155eef"/></svg>`
  },
  {
    id: "acme-corp",
    name: "Acme Corp",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 48 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path clip-rule="evenodd" d="m0 24c15.2548 0 24-8.7452 24-24 0 15.2548 8.7452 24 24 24-15.2548 0-24 8.7452-24 24 0-15.2548-8.7452-24-24-24z" fill="#155eef" fill-rule="evenodd"/></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 48 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path clip-rule="evenodd" d="m0 24c15.2548 0 24-8.7452 24-24 0 15.2548 8.7452 24 24 24-15.2548 0-24 8.7452-24 24 0-15.2548-8.7452-24-24-24z" fill="#155eef" fill-rule="evenodd"/></svg>`
  },
  {
    id: "alphawave",
    name: "AlphaWave",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 47 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path d="m24.9706 7.03309c-3.1242-3.1242-8.1896-3.1242-11.3137 0l-11.31375 11.31371c-3.124199 3.1242-3.124199 8.1895 0 11.3137l11.31375 11.3137c3.1241 3.1242 8.1895 3.1242 11.3137 0l5.3982-5.3983c-4.4939-1.7337-7.682-6.0944-7.682-11.1997 0-5.3087 3.4472-9.8123 8.2254-11.3943-.0935-.0982-.1884-.1955-.2848-.292z" fill="#155eef"/><path d="m30.3691 35.5798c1.3398.5168 2.7955.8001 4.3174.8001 6.6274 0 12-5.3726 12-12s-5.3726-12-12-12c-1.3185 0-2.5873.2126-3.774.6055 5.9623 6.2681 5.8675 16.1836-.2846 22.3356z" fill="#155eef" opacity=".7"/></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 47 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path d="m24.9706 7.03309c-3.1242-3.1242-8.1896-3.1242-11.3137 0l-11.31375 11.31371c-3.124199 3.1242-3.124199 8.1895 0 11.3137l11.31375 11.3137c3.1241 3.1242 8.1895 3.1242 11.3137 0l5.3982-5.3983c-4.4939-1.7337-7.682-6.0944-7.682-11.1997 0-5.3087 3.4472-9.8123 8.2254-11.3943-.0935-.0982-.1884-.1955-.2848-.292z" fill="#155eef"/><path d="m30.3691 35.5798c1.3398.5168 2.7955.8001 4.3174.8001 6.6274 0 12-5.3726 12-12s-5.3726-12-12-12c-1.3185 0-2.5873.2126-3.774.6055 5.9623 6.2681 5.8675 16.1836-.2846 22.3356z" fill="#155eef" opacity=".7"/></svg>`
  },
  {
    id: "alt-shift",
    name: "Alt+Shift",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#155eef"><path d="m23.4538 34.7189c-3.1818-1.1818-6.4544-1.3636-9.4544-.5455-2.0909.5455-4.09082 1.6364-5.90897 3l-1.27273 1.0909-.36362.3636.81816.7273c.09091 0 .09092.0909.18183.1818.18181.1818.36364.2727.63636.4545l.54542.3636.54545-.4545c.09091-.0909.27273-.2727.45454-.3636 1.63636-1.3636 3.45446-2.2727 5.36356-2.7272 2.4545-.6364 5.0908-.5455 7.7271.4545 2.1818.8182 6.6363 1.8181 11.9998-.4545l.1818-.091.2728-.2727c0-.0909.0909-.0909.1818-.1818.4545-.5454.9091-1.0909 1.2727-1.7272l1.8181-2.8182-2.909 1.6363c-4.2727 2.3636-8.1817 2.8182-12.0907 1.3637z"/><path d="m10.9998 24.9011c2.4545-.6363 5.0908-.5454 7.7272.4546 2.909 1.0909 10.3634 2.6363 18.7269-4.909l1.8182-1.8182-.1819-.4545c-.0909-.3636-.2727-.8182-.4545-1.2727l-.4545-1.2727-.9091.909c-.0909.1819-.2727.2728-.4546.4546-3.9999 4.0908-10.1816 8.2726-17.2724 5.7272-3.1817-1.1818-6.4544-1.3637-9.4544-.5455-2.909.8182-5.45442 2.3636-7.81801 4.5454v-.0909l-1.363614 1.4545c0 .0909-.090891.0909-.181798.1818l-.27274.2727.090913.3637c.090908.4545.272717.909.363625 1.3636l.545454 1.4545.90907-1.1818c.09091-.1818.27272-.2727.36363-.4545 1.90905-1.7273 4.54538-4.1818 8.27257-5.1818z"/><path d="m2.1818 23.2646c2.09088-2.1818 4.45445-3.5454 6.99987-4.2727 2.45453-.6363 5.09083-.5454 7.72713.4546 8.1817 2.9999 15.2725-1.9091 18.3633-4.5454l1.1818-1.1818.4546-.3636-.3637-.5455c-.2727-.2727-.4545-.6363-.7272-1l-.5455-.7272-.6363.6363c-.0909.0909-.2727.2727-.3637.3637-3.8181 3.6363-9.7271 7.3635-16.4542 4.8181-3.1818-1.1818-6.4544-1.3637-9.4544-.5455-1.90906.5455-3.72721 1.4545-5.54536 2.6363l-1.909065 1.5455c-.181815.1818-.272722.2727-.454537.4545l-.181799.1818v.2727c-.090907.6364-.090918 1.2727-.1818259 1.8182l-.0909131 2.2727 1.54544-1.6364c.18181-.1818.36364-.4545.63636-.6363z"/><path d="m26.0908 40.9007c-.2727-.0909-.4545-.1819-.7272-.2728-3.1818-1.1818-6.4545-1.3636-9.4545-.5454-.6363.1818-1.2726.3636-1.909.6364l-2.1818.9999-.5454.2728 1.8181.6363c.5455.1818 1.0909.3637 1.6364.5455l.2727.0909.2727-.0909c.2727-.0909.5455-.2728.8182-.2728.1818 0 .3636-.0909.5454-.1818 2.1818-.5454 4.5454-.5454 7.0908.2727.2727.091.4546.1819.7273.2728l.4545.1818.2727-.0909c.6364-.1818 1.3636-.3636 1.9091-.6364l2.5454-.909-2.6363-.6364c-.2727-.0909-.6364-.1818-.9091-.2727z"/><path d="m40 22.0829-1.3636 1.3636c-.1818.1818-.3636.3636-.5454.5454-3.7272 3.5454-9.7271 7.3635-16.4543 4.8181-3.1818-1.1818-6.4544-1.3636-9.4544-.5454-2.81811.8182-5.36354 2.2727-7.63623 4.4545l-1.18179 1.2727-.36362.4545.36362.5454c.27273.3637.45455.6364.63637 1l.54542.8182.63636-.8182c.09091-.0909.27272-.2727.36363-.3636 2.18178-2.3636 4.54534-3.8181 7.27264-4.5454 2.4545-.6364 5.0908-.5454 7.7271.4545 2.2727.8182 4.6363 1.0909 6.9999.8182 4.1817-.4545 8.3635-2.8181 11.4543-5.4544.1819-.1818.3636-.2727.5455-.4546l.2727-.2727v-.2727c0-.5455.0909-1.1818.0909-1.7273z"/><path d="m5.45373 13.7196c.54545-.2728 1.18182-.4546 1.72726-.6364 2.45451-.6364 5.09081-.5455 7.72711.4545 1.7273.6364 3.4545.9091 5.3636.9091 3.8181 0 7.6362-1.3636 11.1816-3.9999l1.8181-1.45455-.8181-.63636c-.2727-.27273-.6364-.54544-1-.72725l-.5455-.36363-.4545.36363c-.1818.09091-.2727.27272-.4545.36362-4.8181 3.63634-9.6362 4.63634-14.1816 2.90904-3.2727-1.18178-6.54535-1.45451-9.81802-.4545-.27272.0909-.54544.1818-.90907.2727l-.1818.0909-.27274.2727c0 .0909-.09089.0909-.1818.1818-.36363.5455-.81818 1-1.18181 1.5455l-1.72724 2.6363 2.81814-1.4545c.45453 0 .81815-.1818 1.09087-.2727z"/><path d="m12.9089 7.53769.2727.09091c1.1818.45454 3 .90907 5.2726.90907 2.3636 0 4.6363-.54545 6.909-1.45452l2.8181-1.36361-1.909-.63634c-.5454-.18182-1.0909-.36363-1.7273-.45454h-.2727l-.2727.09089c-.2727.0909-.5455.27274-.8182.36365-2.7272.99998-5.4544 1.1818-8.0907.45454-.2728-.09091-.5455-.18183-.8182-.27274l-.2727-.09091-.2728.09091c-.5454.18181-1.0908.36364-1.6363.63636l-2.09087.90908 2.18177.63633c.1818-.0909.4546.00001.7273.09092z"/></g></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#fff"><path d="m23.4538 34.7189c-3.1818-1.1818-6.4544-1.3636-9.4544-.5455-2.0909.5455-4.09082 1.6364-5.90897 3l-1.27273 1.0909-.36362.3636.81816.7273c.09091 0 .09092.0909.18183.1818.18181.1818.36364.2727.63636.4545l.54542.3636.54545-.4545c.09091-.0909.27273-.2727.45454-.3636 1.63636-1.3636 3.45446-2.2727 5.36356-2.7272 2.4545-.6364 5.0908-.5455 7.7271.4545 2.1818.8182 6.6363 1.8181 11.9998-.4545l.1818-.091.2728-.2727c0-.0909.0909-.0909.1818-.1818.4545-.5454.9091-1.0909 1.2727-1.7272l1.8181-2.8182-2.909 1.6363c-4.2727 2.3636-8.1817 2.8182-12.0907 1.3637z"/><path d="m10.9998 24.9011c2.4545-.6363 5.0908-.5454 7.7272.4546 2.909 1.0909 10.3634 2.6363 18.7269-4.909l1.8182-1.8182-.1819-.4545c-.0909-.3636-.2727-.8182-.4545-1.2727l-.4545-1.2727-.9091.909c-.0909.1819-.2727.2728-.4546.4546-3.9999 4.0908-10.1816 8.2726-17.2724 5.7272-3.1817-1.1818-6.4544-1.3637-9.4544-.5455-2.909.8182-5.45442 2.3636-7.81801 4.5454v-.0909l-1.363614 1.4545c0 .0909-.090891.0909-.181798.1818l-.27274.2727.090913.3637c.090908.4545.272717.909.363625 1.3636l.545454 1.4545.90907-1.1818c.09091-.1818.27272-.2727.36363-.4545 1.90905-1.7273 4.54538-4.1818 8.27257-5.1818z"/><path d="m2.1818 23.2646c2.09088-2.1818 4.45445-3.5454 6.99987-4.2727 2.45453-.6363 5.09083-.5454 7.72713.4546 8.1817 2.9999 15.2725-1.9091 18.3633-4.5454l1.1818-1.1818.4546-.3636-.3637-.5455c-.2727-.2727-.4545-.6363-.7272-1l-.5455-.7272-.6363.6363c-.0909.0909-.2727.2727-.3637.3637-3.8181 3.6363-9.7271 7.3635-16.4542 4.8181-3.1818-1.1818-6.4544-1.3637-9.4544-.5455-1.90906.5455-3.72721 1.4545-5.54536 2.6363l-1.909065 1.5455c-.181815.1818-.272722.2727-.454537.4545l-.181799.1818v.2727c-.090907.6364-.090918 1.2727-.1818259 1.8182l-.0909131 2.2727 1.54544-1.6364c.18181-.1818.36364-.4545.63636-.6363z"/><path d="m26.0908 40.9007c-.2727-.0909-.4545-.1819-.7272-.2728-3.1818-1.1818-6.4545-1.3636-9.4545-.5454-.6363.1818-1.2726.3636-1.909.6364l-2.1818.9999-.5454.2728 1.8181.6363c.5455.1818 1.0909.3637 1.6364.5455l.2727.0909.2727-.0909c.2727-.0909.5455-.2728.8182-.2728.1818 0 .3636-.0909.5454-.1818 2.1818-.5454 4.5454-.5454 7.0908.2727.2727.091.4546.1819.7273.2728l.4545.1818.2727-.0909c.6364-.1818 1.3636-.3636 1.9091-.6364l2.5454-.909-2.6363-.6364c-.2727-.0909-.6364-.1818-.9091-.2727z"/><path d="m40 22.0829-1.3636 1.3636c-.1818.1818-.3636.3636-.5454.5454-3.7272 3.5454-9.7271 7.3635-16.4543 4.8181-3.1818-1.1818-6.4544-1.3636-9.4544-.5454-2.81811.8182-5.36354 2.2727-7.63623 4.4545l-1.18179 1.2727-.36362.4545.36362.5454c.27273.3637.45455.6364.63637 1l.54542.8182.63636-.8182c.09091-.0909.27272-.2727.36363-.3636 2.18178-2.3636 4.54534-3.8181 7.27264-4.5454 2.4545-.6364 5.0908-.5454 7.7271.4545 2.2727.8182 4.6363 1.0909 6.9999.8182 4.1817-.4545 8.3635-2.8181 11.4543-5.4544.1819-.1818.3636-.2727.5455-.4546l.2727-.2727v-.2727c0-.5455.0909-1.1818.0909-1.7273z"/><path d="m5.45373 13.7196c.54545-.2728 1.18182-.4546 1.72726-.6364 2.45451-.6364 5.09081-.5455 7.72711.4545 1.7273.6364 3.4545.9091 5.3636.9091 3.8181 0 7.6362-1.3636 11.1816-3.9999l1.8181-1.45455-.8181-.63636c-.2728-.27273-.6364-.54544-1-.72725l-.5455-.36363-.4545.36363c-.1818.09091-.2727.27272-.4545.36362-4.8181 3.63634-9.6362 4.63634-14.1816 2.90904-3.2727-1.18178-6.54535-1.45451-9.81802-.4545-.27272.0909-.54544.1818-.90907.2727l-.1818.0909-.27274.2727c0 .0909-.09089.0909-.1818.1818-.36363.5455-.81818 1-1.18181 1.5455l-1.72724 2.6363 2.81814-1.4545c.45453 0 .81815-.1818 1.09087-.2727z"/><path d="m12.9089 7.53769.2727.09091c1.1818.45454 3 .90907 5.2726.90907 2.3636 0 4.6363-.54545 6.909-1.45452l2.8181-1.36361-1.909-.63634c-.5454-.18182-1.0909-.36363-1.7273-.45454h-.2727l-.2727.09089c-.2727.0909-.5455.27274-.8182.36365-2.7272.99998-5.4544 1.1818-8.0907.45454-.2728-.09091-.5455-.18183-.8182-.27274l-.2727-.09091-.2728.09091c-.5454.18181-1.0908.36364-1.6363.63636l-2.09087.90908 2.18177.63633c.1818-.0909.4546.00001.7273.09092z"/></g></svg>`
  },
  {
    id: "biosynthesis",
    name: "Biosynthesis",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g clip-rule="evenodd" fill-rule="evenodd"><path d="m4.29111 28.6025c.90712.9019.9071 2.3641-.00003 3.266l-.04646.0462c-.90713.9019-2.37788.9018-3.284994-.0001-.9071177-.9019-.9071038-2.3641.000031-3.266l.046453-.0462c.90714-.9019 2.37788-.9018 3.285.0001z" fill="#a4bcfd"/><path d="m15.2112 29.298c.9055.9035.9028 2.3658-.006 3.266l-6.43424 6.3741c-.90876.9002-2.3795.8976-3.28499-.0059-.90548-.9035-.90282-2.3658.00594-3.266l6.43429-6.3741c.9088-.9002 2.3795-.8976 3.285.0059z" fill="#6172f3"/><path d="m23.9431 40.2706c.7116-1.0613 2.1538-1.348 3.2212-.6405l.1394.0923c1.0674.7075 1.3558 2.1414.6442 3.2026-.7116 1.0613-2.1538 1.3481-3.2212.6406l-.1394-.0924c-1.0674-.7075-1.3558-2.1414-.6442-3.2026z" fill="#a4bcfd"/><path d="m39.2728 28.4638c.9072.9019.9072 2.3641 0 3.266l-3.159 3.1408c-.9072.9019-2.3779.9019-3.285 0s-.9071-2.3641 0-3.266l3.1591-3.1408c.9071-.9019 2.3778-.9019 3.2849 0z" fill="#6172f3"/><g fill="#444ce7"><path d="m39.3197 16.8473c.9071.9019.9071 2.3642 0 3.266l-23.3446 23.2098c-.9071.9019-2.3779.9019-3.285 0s-.9071-2.3641 0-3.266l23.3446-23.2098c.9071-.9019 2.3778-.9019 3.285 0z"/><path d="m34.905 9.71133c.9072.90187.9072 2.36417 0 3.26607l-13.426 13.3485c-.9071.9019-2.3779.9019-3.285 0s-.9071-2.3642 0-3.2661l13.4261-13.34847c.9071-.90189 2.3778-.90189 3.2849 0z"/><path d="m27.8187 5.18362c.9077.90128.9087 2.36353.0022 3.26603l-17.2588 17.18215c-.90647.9025-2.37721.9035-3.28495.0022-.90773-.9013-.90872-2.3635-.00221-3.266l17.25876-17.18218c.9065-.9025 2.3772-.90348 3.285-.0022z"/></g><path d="m10.7276 10.6841c.9056.9035.9031 2.3657-.0056 3.266l-6.75949 6.6974c-.90869.9003-2.37943.8978-3.28499-.0056-.905563-.9035-.903032-2.3657.005654-3.2661l6.759476-6.6973c.90868-.90034 2.37942-.89783 3.28495.0056z" fill="#6172f3"/><path d="m14.8678 4.00024c1.2828 0 2.3228 1.03397 2.3228 2.30944v.23094c0 1.27546-1.04 2.30943-2.3228 2.30943-1.2829 0-2.3229-1.03397-2.3229-2.30943v-.23094c0-1.27547 1.04-2.30944 2.3229-2.30944z" fill="#a4bcfd"/></g></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g clip-rule="evenodd" fill="#fff" fill-rule="evenodd"><path d="m4.29111 28.6025c.90712.9019.9071 2.3641-.00003 3.266l-.04646.0462c-.90713.9019-2.37788.9018-3.284994-.0001-.9071177-.9019-.9071038-2.3641.000031-3.266l.046453-.0462c.90714-.9019 2.37788-.9018 3.285.0001z" opacity=".5"/><path d="m15.2112 29.298c.9055.9035.9028 2.3658-.006 3.266l-6.43424 6.3741c-.90876.9002-2.3795.8976-3.28499-.0059-.90548-.9035-.90282-2.3658.00594-3.266l6.43429-6.3741c.9088-.9002 2.3795-.8976 3.285.0059z" opacity=".7"/><path d="m23.9431 40.2706c.7116-1.0613 2.1538-1.348 3.2212-.6405l.1394.0923c1.0674.7075 1.3558 2.1414.6442 3.2026-.7116 1.0613-2.1538 1.3481-3.2212.6406l-.1394-.0924c-1.0674-.7075-1.3558-2.1414-.6442-3.2026z" opacity=".5"/><path d="m39.2728 28.4638c.9072.9019.9072 2.3641 0 3.266l-3.159 3.1408c-.9072.9019-2.3779.9019-3.285 0s-.9071-2.3641 0-3.266l3.1591-3.1408c.9071-.9019 2.3778-.9019 3.2849 0z" opacity=".7"/><path d="m39.3197 16.8473c.9071.9019.9071 2.3642 0 3.266l-23.3446 23.2098c-.9071.9019-2.3779.9019-3.285 0s-.9071-2.3641 0-3.266l23.3446-23.2098c.9071-.9019 2.3778-.9019 3.285 0z"/><path d="m34.905 9.71133c.9072.90187.9072 2.36417 0 3.26607l-13.426 13.3485c-.9071.9019-2.3779.9019-3.285 0s-.9071-2.3642 0-3.2661l13.4261-13.34847c.9071-.90189 2.3778-.90189 3.2849 0z"/><path d="m27.8187 5.18362c.9077.90128.9087 2.36353.0022 3.26603l-17.2588 17.18215c-.90647.9025-2.37721.9035-3.28495.0022-.90773-.9013-.90872-2.3635-.00221-3.266l17.25876-17.18218c.9065-.9025 2.3772-.90348 3.285-.0022z"/><path d="m10.7276 10.6841c.9056.9035.9031 2.3657-.0056 3.266l-6.75949 6.6974c-.90869.9003-2.37943.8978-3.28499-.0056-.905563-.9035-.903032-2.3657.005654-3.2661l6.759476-6.6973c.90868-.90034 2.37942-.89783 3.28495.0056z" opacity=".7"/><path d="m14.8678 4.00024c1.2828 0 2.3228 1.03397 2.3228 2.30944v.23094c0 1.27546-1.04 2.30943-2.3228 2.30943-1.2829 0-2.3229-1.03397-2.3229-2.30943v-.23094c0-1.27547 1.04-2.30944 2.3229-2.30944z" opacity=".5"/></g></svg>`
  },
  {
    id: "boltshift",
    name: "Boltshift",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path clip-rule="evenodd" d="m20 44c11.0457 0 20-8.9543 20-20s-8.9543-20-20-20c-11.04572 0-20 8.9543-20 20s8.95428 20 20 20zm6.2393-30.6832c.3037-1.0787-.7432-1.7167-1.6993-1.0355l-13.3469 9.5083c-1.0369.7387-.8738 2.2104.245 2.2104h3.5146v-.0272h6.8498l-5.5813 1.9693-2.4605 8.7411c-.3037 1.0788.7431 1.7167 1.6993 1.0355l13.3469-9.5082c1.0369-.7387.8737-2.2105-.245-2.2105h-5.3298z" fill="#155eef" fill-rule="evenodd"/></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path clip-rule="evenodd" d="m20 44c11.0457 0 20-8.9543 20-20s-8.9543-20-20-20c-11.04572 0-20 8.9543-20 20s8.95428 20 20 20zm6.2393-30.6832c.3037-1.0787-.7432-1.7167-1.6993-1.0355l-13.3469 9.5083c-1.0369.7387-.8738 2.2104.245 2.2104h3.5146v-.0272h6.8498l-5.5813 1.9693-2.4605 8.7411c-.3037 1.0788.7431 1.7167 1.6993 1.0355l13.3469-9.5082c1.0369-.7387.8737-2.2105-.245-2.2105h-5.3298z" fill="#fff" fill-rule="evenodd"/></svg>`
  },
  {
    id: "buildingblocks",
    name: "BuildingBlocks",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 37 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path clip-rule="evenodd" d="m12.8841 4.30945-6.8842 3.97574 6.8891 3.97661 6.8862-3.97575zm8.8919 7.44025-6.887 3.9762-.0007 7.9532 6.8877-3.9771zm2 11.4164-6.8879 3.9772 6.8889 3.9765 6.8871-3.9763zm8.8879 7.4416-6.8868 3.9761v7.9522l6.8868-3.9761zm-10.8868 11.9287v-7.9525l-6.8891-3.9766v7.9525zm-10.8888-18.8569-6.8883-3.9775v-7.9526l6.889 3.9765zm-.0003 4.6187-9.38814-5.4209c-.928127-.5359-1.49986-1.5262-1.49986-2.598v-11.99368c0-.71444.381106-1.37463.999789-1.73193l10.383811-5.996798c.9281-.5359626 2.0716-.5361538 2.9998-.000505l10.3922 5.996973c.619.3572 1.0004 1.01758 1.0004 1.73226v11.41638l9.888 5.7096c.6188.3573.9999 1.0175.9999 1.732v11.9937c0 1.0718-.5718 2.0621-1.5 2.598l-10.3868 5.9969c-.6187.3572-1.381.3572-1.9998.0001l-10.3891-5.9969c-.9283-.5358-1.5002-1.5263-1.5002-2.5982z" fill="#155eef" fill-rule="evenodd"/></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 37 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path clip-rule="evenodd" d="m12.8841 4.30945-6.8842 3.97574 6.8891 3.97661 6.8862-3.97575zm8.8919 7.44025-6.887 3.9762-.0007 7.9532 6.8877-3.9771zm2 11.4164-6.8879 3.9772 6.8889 3.9765 6.8871-3.9763zm8.8879 7.4416-6.8868 3.9761v7.9522l6.8868-3.9761zm-10.8868 11.9287v-7.9525l-6.8891-3.9766v7.9525zm-10.8888-18.8569-6.8883-3.9775v-7.9526l6.889 3.9765zm-.0003 4.6187-9.38814-5.4209c-.928127-.5359-1.49986-1.5262-1.49986-2.598v-11.99368c0-.71444.381106-1.37463.999789-1.73193l10.383811-5.996798c.9281-.5359626 2.0716-.5361538 2.9998-.000505l10.3922 5.996973c.619.3572 1.0004 1.01758 1.0004 1.73226v11.41638l9.888 5.7096c.6188.3573.9999 1.0175.9999 1.732v11.9937c0 1.0718-.5718 2.0621-1.5 2.598l-10.3868 5.9969c-.6187.3572-1.381.3572-1.9998.0001l-10.3891-5.9969c-.9283-.5358-1.5002-1.5263-1.5002-2.5982z" fill="#155eef" fill-rule="evenodd"/></svg>`
  },
  {
    id: "calescence",
    name: "Calescence",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 36 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g clip-rule="evenodd" fill="#1570ef" fill-rule="evenodd"><path d="m35.3721 14v8.0492h-9.9698v-2.2927z"/><path d="m35.3699 14.0001-9.9698 5.7565-7.3513-4.2436v-11.513z" opacity=".9"/><path d="m18.0512 4v11.513l-7.349 4.2436-9.969778-5.7565z" opacity=".8"/><path d="m10.7002 19.7565v8.4868l-9.969731 5.756v-19.9993z" opacity=".7"/><path d="m18.0492 32.4871v11.5129l-17.318731-10.0006 9.969731-5.756z" opacity=".6"/><path d="m35.3699 33.9994-17.3211 10.0006v-11.5129l7.3513-4.2437z" opacity=".5"/><path d="m35.3721 25.9507v8.0487l-9.9698-5.756v-2.2927z" opacity=".4"/></g></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 36 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g clip-rule="evenodd" fill="#fff" fill-rule="evenodd"><path d="m35.3721 14v8.0492h-9.9698v-2.2927z"/><path d="m35.3699 14.0001-9.9698 5.7565-7.3513-4.2436v-11.513z" opacity=".9"/><path d="m18.0512 4v11.513l-7.349 4.2436-9.969778-5.7565z" opacity=".8"/><path d="m10.7002 19.7565v8.4868l-9.969731 5.756v-19.9993z" opacity=".7"/><path d="m18.0492 32.4871v11.5129l-17.318731-10.0006 9.969731-5.756z" opacity=".6"/><path d="m35.3699 33.9994-17.3211 10.0006v-11.5129l7.3513-4.2437z" opacity=".5"/><path d="m35.3721 25.9507v8.0487l-9.9698-5.756v-2.2927z" opacity=".4"/></g></svg>`
  },
  {
    id: "capsule",
    name: "Capsule",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><circle cx="14" cy="18" fill="#1570ef" r="14"/><circle cx="26" cy="30" fill="#53b1fd" r="14"/></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#fff"><circle cx="14" cy="18" opacity=".7" r="14"/><circle cx="26" cy="30" opacity=".7" r="14"/></g></svg>`
  },
  {
    id: "constellation",
    name: "Constellation",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 44 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#155eef"><path d="m16 8 5.0912 10.9088 10.9088 5.0912-10.9088 5.0912-5.0912 10.9088-5.0912-10.9088-10.9088-5.0912 10.9088-5.0912z"/><path d="m20.0469 31.3286 6.3539-1.0932 3.6 9.7646 3.6-9.7646 10.2565 1.7646-6.6564-8 6.6564-8-10.2565 1.7646-3.6-9.7646-3.6 9.7646-6.3539-1.0932 1.0442 2.2374 10.9088 5.0912-10.9088 5.0912z" opacity=".5"/></g></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 44 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#fff"><path d="m16 8 5.0912 10.9088 10.9088 5.0912-10.9088 5.0912-5.0912 10.9088-5.0912-10.9088-10.9088-5.0912 10.9088-5.0912z"/><path d="m20.0469 31.3286 6.3539-1.0932 3.6 9.7646 3.6-9.7646 10.2565 1.7646-6.6564-8 6.6564-8-10.2565 1.7646-3.6-9.7646-3.6 9.7646-6.3539-1.0932 1.0442 2.2374 10.9088 5.0912-10.9088 5.0912z" opacity=".5"/></g></svg>`
  },
  {
    id: "codecraft",
    name: "Codecraft",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path d="m0 9c0-2.76142 2.23858-5 5-5h10c2.7614 0 5 2.23858 5 5v9.8192c.0002.06.0003.1203.0003.1808 0 2.7575 2.2322 4.9936 4.9881 5h.0116 10c2.7614 0 5 2.2386 5 5v10c0 2.7614-2.2386 5-5 5h-10c-2.7614 0-5-2.2386-5-5v-10c0-.0139.0001-.0277.0002-.0416-.0224-2.7422-2.2523-4.9584-4.9999-4.9584-.0129 0-.0258 0-.0387 0h-9.9616c-2.76142 0-5-2.2386-5-5z" fill="#155eef"/></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path d="m0 9c0-2.76142 2.23858-5 5-5h10c2.7614 0 5 2.23858 5 5v9.8192c.0002.06.0003.1203.0003.1808 0 2.7575 2.2322 4.9936 4.9881 5h.0116 10c2.7614 0 5 2.2386 5 5v10c0 2.7614-2.2386 5-5 5h-10c-2.7614 0-5-2.2386-5-5v-10c0-.0139.0001-.0277.0002-.0416-.0224-2.7422-2.2523-4.9584-4.9999-4.9584-.0129 0-.0258 0-.0387 0h-9.9616c-2.76142 0-5-2.2386-5-5z" fill="#155eef"/></svg>`
  },
  {
    id: "command-r",
    name: "Command+R",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 32 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path d="m18.6667 30.6667c7.3638 0 13.3333-5.9696 13.3333-13.3334 0-7.36376-5.9695-13.3333-13.3333-13.3333h-18.6667v26.6667z" fill="#155eef"/><path d="m0 4 32 40h-21.3333l-10.6667-13.3333z" fill="#2e90fa"/><path d="m21.1488 30.436c-.8042.1515-1.6339.2307-2.4821.2307h-18.6667v-26.6667z" fill="#53b1fd"/></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 32 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#fff"><path d="m18.6667 30.6667c7.3638 0 13.3333-5.9696 13.3333-13.3334 0-7.36376-5.9695-13.3333-13.3333-13.3333h-18.6667v26.6667z" opacity=".7"/><path d="m0 4 32 40h-21.3333l-10.6667-13.3333z" opacity=".7"/><path d="m21.1488 30.436c-.8042.1515-1.6339.2307-2.4821.2307h-18.6667v-26.6667z" opacity=".7"/></g></svg>`
  },
  {
    id: "contrast-ai",
    name: "ContrastAI",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path clip-rule="evenodd" d="m20 4c11.0457 0 20 8.9543 20 20s-8.9543 20-20 20-20-8.9543-20-20 8.9543-20 20-20zm15 20c0 8.2843-6.7157 15-15 15v-30c8.2843 0 15 6.7157 15 15z" fill="#155eef" fill-rule="evenodd"/></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path clip-rule="evenodd" d="m20 4c11.0457 0 20 8.9543 20 20s-8.9543 20-20 20-20-8.9543-20-20 8.9543-20 20-20zm15 20c0 8.2843-6.7157 15-15 15v-30c8.2843 0 15 6.7157 15 15z" fill="#fff" fill-rule="evenodd"/></svg>`
  },
  {
    id: "convergence",
    name: "Convergence",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 42 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path clip-rule="evenodd" d="m22.1017 20.8596 9.8995-9.8994-2.1213-2.12137-7.3389 7.33887v-13.1777h-3v13.1777l-7.3388-7.33887-2.1213 2.12137 9.8995 9.8994 1.0606 1.0607zm2.1207 2.1214 9.8995-9.8995 2.1213 2.1213-7.3388 7.3388h13.0956v3h-13.0956l7.3388 7.3389-2.1213 2.1213-9.8995-9.8995-1.0607-1.0607zm-16.26224 12.0208 9.89944-9.8995 1.0607-1.0607-1.0607-1.0606-9.89944-9.8995-2.12133 2.1213 7.33887 7.3388h-13.17574688v3h13.17574688l-7.33887 7.3389zm12.02024-7.7782-9.8995 9.8995 2.1213 2.1213 7.3388-7.3388v13.0944h3v-13.0944l7.3389 7.3388 2.1213-2.1213-9.8995-9.8995-1.0607-1.0607z" fill="#155eef" fill-rule="evenodd"/></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 42 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path clip-rule="evenodd" d="m22.1017 20.8596 9.8995-9.8994-2.1213-2.12137-7.3389 7.33887v-13.1777h-3v13.1777l-7.3388-7.33887-2.1213 2.12137 9.8995 9.8994 1.0606 1.0607zm2.1207 2.1214 9.8995-9.8995 2.1213 2.1213-7.3388 7.3388h13.0956v3h-13.0956l7.3388 7.3389-2.1213 2.1213-9.8995-9.8995-1.0607-1.0607zm-16.26224 12.0208 9.89944-9.8995 1.0607-1.0607-1.0607-1.0606-9.89944-9.8995-2.12133 2.1213 7.33887 7.3388h-13.17574688v3h13.17574688l-7.33887 7.3389zm12.02024-7.7782-9.8995 9.8995 2.1213 2.1213 7.3388-7.3388v13.0944h3v-13.0944l7.3389 7.3388 2.1213-2.1213-9.8995-9.8995-1.0607-1.0607z" fill="#155eef" fill-rule="evenodd"/></svg>`
  },
  {
    id: "core-os",
    name: "CoreOS",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 42 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path clip-rule="evenodd" d="m15.2286 4.99951c-3.2154 0-6.18655 1.71539-7.79425 4.5l-5.7735 9.99999c-1.6076941 2.7846-1.607697 6.2154 0 9l5.7735 10c1.6077 2.7846 4.57885 4.5 7.79425 4.5h11.547c3.2154 0 6.1865-1.7154 7.7942-4.5l5.7735-10c1.6077-2.7846 1.6077-6.2154 0-9l-5.7735-9.99999c-1.6077-2.78461-4.5788-4.5-7.7942-4.5zm11.547 5.99999h-7.2169c-1.1547 0-1.8762 1.2499-1.298 2.2494 1.784 3.0838 3.5722 6.1653 5.3536 9.2506.5359.9282.5359 2.0718 0 3-1.7814 3.0854-3.5696 6.1668-5.3536 9.2506-.5782.9995.1433 2.2494 1.298 2.2494h7.2169c1.0718 0 2.0622-.5718 2.5981-1.5l5.7735-10c.5359-.9282.5359-2.0718 0-3l-5.7735-10c-.5359-.9282-1.5263-1.5-2.5981-1.5z" fill="#155eef" fill-rule="evenodd"/></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 42 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path clip-rule="evenodd" d="m15.2286 4.99951c-3.2154 0-6.18655 1.71539-7.79425 4.5l-5.7735 9.99999c-1.6076941 2.7846-1.607697 6.2154 0 9l5.7735 10c1.6077 2.7846 4.57885 4.5 7.79425 4.5h11.547c3.2154 0 6.1865-1.7154 7.7942-4.5l5.7735-10c1.6077-2.7846 1.6077-6.2154 0-9l-5.7735-9.99999c-1.6077-2.78461-4.5788-4.5-7.7942-4.5zm11.547 5.99999h-7.2169c-1.1547 0-1.8762 1.2499-1.298 2.2494 1.784 3.0838 3.5722 6.1653 5.3536 9.2506.5359.9282.5359 2.0718 0 3-1.7814 3.0854-3.5696 6.1668-5.3536 9.2506-.5782.9995.1433 2.2494 1.298 2.2494h7.2169c1.0718 0 2.0622-.5718 2.5981-1.5l5.7735-10c.5359-.9282.5359-2.0718 0-3l-5.7735-10c-.5359-.9282-1.5263-1.5-2.5981-1.5z" fill="#155eef" fill-rule="evenodd"/></svg>`
  },
  {
    id: "cubekit",
    name: "Cubekit",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path d="m0 14.5264v18.9473l17.8947-12.2437v-18.94741z" fill="#155eef" opacity=".5"/><path d="m0 33.4737v-18.9474l17.8947 12.2438v18.9474z" fill="#1570ef" opacity=".5"/><path d="m40 14.5263v18.9474l-17.8947-12.2438v-18.94737z" fill="#155eef" opacity=".5"/><path d="m40 33.4737v-18.9474l-17.8947 12.2438v18.9474z" fill="#1570ef" opacity=".5"/></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#fff"><path d="m0 14.5264v18.9473l17.8947-12.2437v-18.94741z" opacity=".5"/><path d="m0 33.4737v-18.9474l17.8947 12.2438v18.9474z" opacity=".5"/><path d="m40 14.5263v18.9474l-17.8947-12.2438v-18.94737z" opacity=".5"/><path d="m40 33.4737v-18.9474l-17.8947 12.2438v18.9474z" opacity=".5"/></g></svg>`
  },
  {
    id: "europa",
    name: "Europa",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#155eef"><path d="m28.6446 39.168c-.6032 1.3404-1.353 2.6531-2.2519 3.7888 7.4581-2.5137 12.9483-9.3054 13.5527-17.4568h-2.6549c-3.2399 0-5.8424 2.5861-6.369 5.7829-.4855 2.9468-1.2621 5.6301-2.2769 7.8851z"/><path d="m22.7724 25.5c3.3921 0 6.167 2.8299 5.5439 6.1643-1.3533 7.2424-4.5667 12.3357-8.3155 12.3357-4.7435 0-8.6299-8.1549-8.975-18.5z"/><path d="m30.9904 17.1502c.4961 3.2267 3.1106 5.8498 6.3752 5.8498h2.6107c-.4123-8.3729-5.9735-15.39183-13.5836-17.95683.8989 1.13575 1.6487 2.44843 2.2519 3.78878 1.0643 2.36505 1.8666 5.20115 2.3458 8.31825z"/><path d="m28.4165 16.8957c.5674 3.3176-2.1954 6.1043-5.5612 6.1043h-11.8434c.2344-10.5811 4.1693-19 8.9889-19 3.8447 0 7.1263 5.35721 8.4157 12.8957z"/><path d="m8.51131 23c.11359-5.4083 1.14536-10.3894 2.84579-14.16805.6031-1.34035 1.3529-2.65303 2.2519-3.78878-7.61011 2.565-13.171316 9.58393-13.5836094 17.95683z"/><path d="m.0562286 25.5c.6043994 8.1514 6.0946514 14.9431 13.5527714 17.4568-.899-1.1357-1.6488-2.4484-2.2519-3.7888-1.6479-3.6619-2.66781-8.4531-2.83264-13.668z"/></g></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#fff"><path d="m28.6446 39.168c-.6032 1.3404-1.353 2.6531-2.2519 3.7888 7.4581-2.5137 12.9483-9.3054 13.5527-17.4568h-2.6549c-3.2399 0-5.8424 2.5861-6.369 5.7829-.4855 2.9468-1.2621 5.6301-2.2769 7.8851z"/><path d="m22.7724 25.5c3.3921 0 6.167 2.8299 5.5439 6.1643-1.3533 7.2424-4.5667 12.3357-8.3155 12.3357-4.7435 0-8.6299-8.1549-8.975-18.5z"/><path d="m30.9904 17.1502c.4961 3.2267 3.1106 5.8498 6.3752 5.8498h2.6107c-.4123-8.3729-5.9735-15.39183-13.5836-17.95683.8989 1.13575 1.6487 2.44843 2.2519 3.78878 1.0643 2.36505 1.8666 5.20115 2.3458 8.31825z"/><path d="m28.4165 16.8957c.5674 3.3176-2.1954 6.1043-5.5612 6.1043h-11.8434c.2344-10.5811 4.1693-19 8.9889-19 3.8447 0 7.1263 5.35721 8.4157 12.8957z"/><path d="m8.51131 23c.11359-5.4083 1.14536-10.3894 2.84579-14.16805.6031-1.34035 1.3529-2.65303 2.2519-3.78878-7.61011 2.565-13.171316 9.58393-13.5836094 17.95683z"/><path d="m.0562286 25.5c.6043994 8.1514 6.0946514 14.9431 13.5527714 17.4568-.899-1.1357-1.6488-2.4484-2.2519-3.7888-1.6479-3.6619-2.66781-8.4531-2.83264-13.668z"/></g></svg>`
  },
  {
    id: "feather-dev",
    name: "FeatherDev",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 44 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path d="m36.3068 11.4224c-.4322-.4323-.8644-.8645-1.2967-1.2967-1.2966-1.38311-2.6797-2.76621-4.4086-3.63065-1.9882-1.03733-4.1493-.778-6.3104-.778-3.2849 0-11.4971 0-16.33798 0l3.28488 4.40865h19.6228c1.8153 0 3.3713.3458 4.8409 1.2967.2593.0864.5186.0864.6051 0z" fill="#53b1fd"/><path d="m39.9368 18.511c-.4322-.4322-.8645-.8645-1.2967-1.2967-1.2967-1.3831-2.6797-2.7662-4.4086-3.6306-1.9882-1.0374-4.1494-.778-6.3105-.778-2.8526 0-9.6817 0-14.5226 0l3.2849 4.4086h17.8939c1.8154 0 3.3714.3458 4.8409 1.2967.1729.0864.3458.0864.5187 0z" fill="#2e90fa"/><path d="m44 25.4263c-.4322-.4323-.8645-.8645-1.2967-1.2967-1.2966-1.3831-2.6797-2.7662-4.4086-3.6307-1.9882-1.0373-4.1493-.7779-6.3104-.7779-2.6798 0-8.558 0-13.3124 0l3.2848 4.4086h16.5973c1.8153 0 3.3713.3458 4.8409 1.2967.2593.0864.4322.1729.6051 0z" fill="#1570ef"/><path d="m7.60742 37.0961c.43222.4322.86444.8644 1.29666 1.2966 1.29662 1.3831 2.67972 2.7662 4.40862 3.6307 1.9882 1.0373 4.1493.778 6.3104.778h16.338l-3.2849-4.4087c-5.9646 0-15.3006 0-19.6228 0-1.8153 0-3.37132-.3457-4.84087-1.2966-.25933-.0865-.43222-.0865-.60511 0z" fill="#53b1fd"/><path d="m3.97656 30.0079c.43222.4323.86444.8645 1.29666 1.2967 1.29667 1.3831 2.67976 2.7662 4.40864 3.6307 1.98824 1.0373 4.14934.778 6.31044.778h14.5226l-3.2849-4.4087c-5.8782 0-13.9175 0-17.89391 0-1.81532 0-3.37132-.3458-4.84087-1.2967-.17289-.0864-.34577-.0864-.51866 0z" fill="#2e90fa"/><path d="m0 23.0058c.43222.4322.864441.8644 1.29666 1.2966 1.29666 1.3831 2.67977 2.7662 4.40866 3.6307 1.98821 1.0373 4.1493.778 6.31038.778h13.3124l-3.2849-4.4087c-5.7053 0-12.96657 0-16.59722 0-1.81533 0-3.37132-.3458-4.840874-1.2966-.259332-.0865-.432218-.0865-.605106 0z" fill="#1570ef"/></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 44 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#fff"><path d="m36.3068 11.4224c-.4322-.4323-.8644-.8645-1.2967-1.2967-1.2966-1.38311-2.6797-2.76621-4.4086-3.63065-1.9882-1.03733-4.1493-.778-6.3104-.778-3.2849 0-11.4971 0-16.33798 0l3.28488 4.40865h19.6228c1.8153 0 3.3713.3458 4.8409 1.2967.2593.0864.5186.0864.6051 0z" opacity=".5"/><path d="m39.9368 18.511c-.4322-.4322-.8645-.8645-1.2967-1.2967-1.2967-1.3831-2.6797-2.7662-4.4086-3.6306-1.9882-1.0374-4.1494-.778-6.3105-.778-2.8526 0-9.6817 0-14.5226 0l3.2849 4.4086h17.8939c1.8154 0 3.3714.3458 4.8409 1.2967.1729.0864.3458.0864.5187 0z" opacity=".7"/><path d="m44 25.4263c-.4322-.4323-.8645-.8645-1.2967-1.2967-1.2966-1.3831-2.6797-2.7662-4.4086-3.6307-1.9882-1.0373-4.1493-.7779-6.3104-.7779-2.6798 0-8.558 0-13.3124 0l3.2848 4.4086h16.5973c1.8153 0 3.3713.3458 4.8409 1.2967.2593.0864.4322.1729.6051 0z"/><path d="m7.60742 37.0961c.43222.4322.86444.8644 1.29666 1.2966 1.29662 1.3832 2.67972 2.7662 4.40862 3.6307 1.9882 1.0373 4.1493.778 6.3104.778h16.338l-3.2849-4.4087c-5.9646 0-15.3006 0-19.6228 0-1.8153 0-3.37132-.3457-4.84087-1.2966-.25933-.0865-.43222-.0865-.60511 0z" opacity=".5"/><path d="m3.97656 30.0079c.43222.4323.86444.8645 1.29666 1.2967 1.29667 1.3831 2.67976 2.7662 4.40864 3.6307 1.98824 1.0373 4.14934.778 6.31044.778h14.5226l-3.2849-4.4087c-5.8782 0-13.9175 0-17.89391 0-1.81532 0-3.37132-.3458-4.84087-1.2967-.17289-.0864-.34577-.0864-.51866 0z" opacity=".7"/><path d="m0 23.0058c.43222.4322.864441.8644 1.29666 1.2966 1.29666 1.3831 2.67977 2.7662 4.40866 3.6307 1.98821 1.0373 4.1493.778 6.31038.778h13.3124l-3.2849-4.4087c-5.7053 0-12.96657 0-16.59722 0-1.81533 0-3.37132-.3458-4.840874-1.2966-.259332-.0865-.432218-.0865-.605106 0z"/></g></svg>`
  },
  {
    id: "flora-fauna",
    name: "Flora&Fauna",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path clip-rule="evenodd" d="m13.7146 4c-2.2564 0-4.4203.89634-6.01579 2.49183l-7.69881 7.69877v3.524c0 2.4897 1.06944 4.7296 2.77401 6.2854-1.70457 1.5558-2.77401 3.7957-2.77401 6.2854v3.524l7.69881 7.6988c1.59549 1.5955 3.75939 2.4918 6.01579 2.4918 2.4897 0 4.7296-1.0694 6.2854-2.774 1.5558 1.7046 3.7957 2.774 6.2854 2.774 2.2564 0 4.4203-.8963 6.0158-2.4918l7.6988-7.6988v-3.524c0-2.4897-1.0694-4.7296-2.774-6.2854 1.7046-1.5558 2.774-3.7957 2.774-6.2854v-3.524l-7.6988-7.69877c-1.5955-1.59549-3.7594-2.49183-6.0158-2.49183-2.4897 0-4.7296 1.06944-6.2854 2.77401-1.5558-1.70457-3.7957-2.77401-6.2854-2.77401zm12.0442 20c-.0959-.0875-.19-.1774-.2822-.2696l-5.4766-5.4766-5.4766 5.4766c-.0922.0922-.1863.1821-.2822.2696.0959.0875.19.1774.2822.2696l5.4766 5.4766 5.4766-5.4766c.0922-.0922.1863-.1821.2822-.2696zm-3.5366 9.8094v1.683c0 2.244 1.8192 4.0632 4.0632 4.0632 1.0776 0 2.1111-.4281 2.8731-1.1901l6.3971-6.3971v-1.683c0-2.244-1.8192-4.0632-4.0632-4.0632-1.0776 0-2.1111.4281-2.8731 1.1901zm-4.4444 0-6.3971-6.3971c-.762-.762-1.79546-1.1901-2.87308-1.1901-2.24403 0-4.06318 1.8192-4.06318 4.0632v1.683l6.39706 6.3971c.762.762 1.7955 1.1901 2.8731 1.1901 2.244 0 4.0632-1.8192 4.0632-4.0632zm0-21.3018v1.683l-6.3971 6.3971c-.762.762-1.79546 1.1901-2.87308 1.1901-2.24403 0-4.06318-1.8192-4.06318-4.0632v-1.683l6.39706-6.39708c.762-.76199 1.7955-1.19007 2.8731-1.19007 2.244 0 4.0632 1.81915 4.0632 4.06315zm10.8415 8.0801-6.3971-6.3971v-1.683c0-2.244 1.8192-4.06315 4.0632-4.06315 1.0776 0 2.1111.42808 2.8731 1.19007l6.3971 6.39708v1.683c0 2.244-1.8192 4.0632-4.0632 4.0632-1.0776 0-2.1111-.4281-2.8731-1.1901z" fill="#155eef" fill-rule="evenodd"/></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path clip-rule="evenodd" d="m13.7146 4c-2.2564 0-4.4203.89634-6.01579 2.49183l-7.69881 7.69877v3.524c0 2.4897 1.06944 4.7296 2.77401 6.2854-1.70457 1.5558-2.77401 3.7957-2.77401 6.2854v3.524l7.69881 7.6988c1.59549 1.5955 3.75939 2.4918 6.01579 2.4918 2.4897 0 4.7296-1.0694 6.2854-2.774 1.5558 1.7046 3.7957 2.774 6.2854 2.774 2.2564 0 4.4203-.8963 6.0158-2.4918l7.6988-7.6988v-3.524c0-2.4897-1.0694-4.7296-2.774-6.2854 1.7046-1.5558 2.774-3.7957 2.774-6.2854v-3.524l-7.6988-7.69877c-1.5955-1.59549-3.7594-2.49183-6.0158-2.49183-2.4897 0-4.7296 1.06944-6.2854 2.77401-1.5558-1.70457-3.7957-2.77401-6.2854-2.77401zm12.0442 20c-.0959-.0875-.19-.1774-.2822-.2696l-5.4766-5.4766-5.4766 5.4766c-.0922.0922-.1863.1821-.2822.2696.0959.0875.19.1774.2822.2696l5.4766 5.4766 5.4766-5.4766c.0922-.0922.1863-.1821.2822-.2696zm-3.5366 9.8094v1.683c0 2.244 1.8192 4.0632 4.0632 4.0632 1.0776 0 2.1111-.4281 2.8731-1.1901l6.3971-6.3971v-1.683c0-2.244-1.8192-4.0632-4.0632-4.0632-1.0776 0-2.1111.4281-2.8731 1.1901zm-4.4444 0-6.3971-6.3971c-.762-.762-1.79546-1.1901-2.87308-1.1901-2.24403 0-4.06318 1.8192-4.06318 4.0632v1.683l6.39706 6.3971c.762.762 1.7955 1.1901 2.8731 1.1901 2.244 0 4.0632-1.8192 4.0632-4.0632zm0-21.3018v1.683l-6.3971 6.3971c-.762.762-1.79546 1.1901-2.87308 1.1901-2.24403 0-4.06318-1.8192-4.06318-4.0632v-1.683l6.39706-6.39708c.762-.76199 1.7955-1.19007 2.8731-1.19007 2.244 0 4.0632 1.81915 4.0632 4.06315zm10.8415 8.0801-6.3971-6.3971v-1.683c0-2.244 1.8192-4.06315 4.0632-4.06315 1.0776 0 2.1111.42808 2.8731 1.19007l6.3971 6.39708v1.683c0 2.244-1.8192 4.0632-4.0632 4.0632-1.0776 0-2.1111-.4281-2.8731-1.1901z" fill="#fff" fill-rule="evenodd"/></svg>`
  },
  {
    id: "focal-point",
    name: "FocalPoint",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path d="m10.7788 6.1817 4.6901 17.5036v-19.24382c.3719-.08679.7478-.16322 1.1273-.22897v19.47459l5.2752-19.6871c.3801.03442.7572.07945 1.1309.13479l-5.3176 19.84571 10.5701-18.30794c.3443.15492.6835.31927 1.0172.49274l-10.6095 18.3763 15.1464-15.1465c.2731.25824.5389.52407.7971.7972l-15.1486 15.1487 18.3784-10.6108c.1734.3337.3377.6729.4926 1.0173l-18.3034 10.5675 19.8403-5.3162c.0553.3737.1003.7508.1347 1.1309l-19.6869 5.2751h19.4741c-.0658.3796-.1422.7554-.229 1.1273h-19.2481l17.507 4.691c-.1798.3443-.3693.6827-.5681 1.0149l-17.2257-4.6156 14.3874 8.3066c-.2723.2801-.5528.5522-.8411.8161l-14.1087-8.1457 10.6759 10.6758c-.3377.1973-.6817.385-1.0316.5628l-10.4426-10.4426 6.8421 11.8508c-.3746.1059-.7537.2012-1.1368.2855l-6.6825-11.5744 3.2219 12.0243c-.2872.0122-.5759.0184-.8661.0184-.0991 0-.198-.0007-.2967-.0022l-3.1483-11.7497v11.4569c-.3795-.0657-.7554-.1421-1.1273-.2289v-11.2261l-2.7759 10.36c-.3541-.1396-.7033-.289-1.0471-.4478l2.7337-10.2024-5.13175 8.8884c-.3177-.2034-.62928-.4156-.9344-.6361l5.09135-8.8186-7.1301 7.1302c-.2731-.2583-.53893-.5241-.79717-.7971l7.12787-7.1279-8.81599 5.0899c-.22059-.3051-.4328-.6167-.6363-.9344l8.89259-5.1341-10.20737 2.735c-.15888-.3438-.3083-.693-.44793-1.047l10.3599-2.776h-11.226124c-.086806-.3719-.163256-.7477-.22903-1.1273h11.452154l-11.74511583-3.1471c-.00145443-.0995-.00218417-.1991-.00218417-.2989 0-.2894.00613487-.5774.0182816-.8639l12.0258184 3.2224-11.57621-6.6836c.084291-.3832.179549-.7623.285427-1.1369l11.855683 6.8449-10.44698-10.447c.17774-.3499.36544-.6939.56273-1.0315l10.68025 10.6802-8.14896-14.1144c.26387-.2882.53605-.56863.81617-.84096l8.30809 14.38996-4.61634-17.22828c.33214-.1988.67064-.38826 1.01484-.56802z" fill="#155eef"/></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path d="m10.7788 6.1817 4.6901 17.5036v-19.24382c.3719-.08679.7478-.16322 1.1273-.22897v19.47459l5.2752-19.6871c.3801.03442.7572.07945 1.1309.13479l-5.3176 19.84571 10.5701-18.30794c.3443.15492.6835.31927 1.0172.49274l-10.6095 18.3763 15.1464-15.1465c.2731.25824.5389.52407.7971.7972l-15.1486 15.1487 18.3784-10.6108c.1734.3337.3377.6729.4926 1.0173l-18.3034 10.5675 19.8403-5.3162c.0553.3737.1003.7508.1347 1.1309l-19.6869 5.2751h19.4741c-.0658.3796-.1422.7554-.229 1.1273h-19.2481l17.507 4.691c-.1798.3443-.3693.6827-.5681 1.0149l-17.2257-4.6156 14.3874 8.3066c-.2723.2801-.5528.5522-.8411.8161l-14.1087-8.1457 10.6759 10.6758c-.3377.1973-.6817.385-1.0316.5628l-10.4426-10.4426 6.8421 11.8508c-.3746.1059-.7537.2012-1.1368.2855l-6.6825-11.5744 3.2219 12.0243c-.2872.0122-.5759.0184-.8661.0184-.0991 0-.198-.0007-.2967-.0022l-3.1483-11.7497v11.4569c-.3795-.0657-.7554-.1421-1.1273-.2289v-11.2261l-2.7759 10.36c-.3541-.1396-.7033-.289-1.0471-.4478l2.7337-10.2024-5.13174 8.8884c-.31771-.2034-.62929-.4156-.93441-.6361l5.09135-8.8186-7.1301 7.1302c-.2731-.2583-.53893-.5241-.79717-.7971l7.12787-7.1279-8.81599 5.0899c-.22059-.3051-.4328-.6167-.6363-.9344l8.89259-5.1341-10.20737 2.735c-.15888-.3438-.3083-.693-.44793-1.047l10.3599-2.776h-11.226124c-.086806-.3719-.163256-.7477-.22903-1.1273h11.452154l-11.74511583-3.1471c-.00145443-.0995-.00218417-.1991-.00218417-.2989 0-.2894.00613486-.5774.0182816-.8639l12.0258184 3.2224-11.57621-6.6836c.084291-.3832.179549-.7623.285427-1.1369l11.855683 6.8449-10.44698-10.447c.17774-.3499.36544-.6939.56273-1.0315l10.68025 10.6802-8.14896-14.1144c.26387-.2882.53605-.56863.81617-.84096l8.30809 14.38996-4.61634-17.22828c.33214-.1988.67064-.38826 1.01484-.56802z" fill="#fff"/></svg>`
  },
  {
    id: "foresight",
    name: "Foresight",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 31 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#444ce7"><path d="m-.00195312 17.8433 30.90545312-17.8433-.8189 12.6994-26.32058 15.1961z"/><path d="m3.76367 27.8951 21.73573-12.5492-.8189 12.6994-17.15086 9.902z" opacity=".5"/><path d="m7.52734 37.9477 12.56596-7.255-.8189 12.6994-7.9811 4.6079z" opacity=".25"/></g></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 31 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#fff"><path d="m-.00195312 17.8433 30.90545312-17.8433-.8189 12.6994-26.32058 15.1961z"/><path d="m3.76367 27.8951 21.73573-12.5492-.8189 12.6994-17.15086 9.902z" opacity=".5"/><path d="m7.52734 37.9477 12.56596-7.255-.8189 12.6994-7.9811 4.6079z" opacity=".25"/></g></svg>`
  },
  {
    id: "galileo",
    name: "Galileo",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path d="m29.5411 6.41772c2.6913 5.27688 4.209 11.25228 4.209 17.58218s-1.5177 12.3054-4.2091 17.5823c6.2304-3.3881 10.4593-9.9914 10.4593-17.5823s-4.2289-14.19404-10.4592-17.58218z" fill="#6172f3"/><path d="m20.5481 5.99826c-.9047-1.28153-2.4457-1.9717-3.9913-1.70349-9.40496 1.63214-16.5568 9.83343-16.5568 19.70503 0 9.8717 7.1518 18.0729 16.5567 19.7051 1.5456.2682 3.0867-.4219 3.9913-1.7035 3.5923-5.0889 5.7025-11.2988 5.7025-18.0016 0-6.7027-2.1101-12.9126-5.7024-18.00154z" fill="#444ce7"/></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#fff"><path d="m29.5411 6.41772c2.6913 5.27688 4.209 11.25228 4.209 17.58218s-1.5177 12.3054-4.2091 17.5823c6.2304-3.3881 10.4593-9.9914 10.4593-17.5823s-4.2289-14.19404-10.4592-17.58218z" opacity=".7"/><path d="m20.5481 5.99826c-.9047-1.28153-2.4457-1.9717-3.9913-1.70349-9.40496 1.63214-16.5568 9.83343-16.5568 19.70503 0 9.8717 7.1518 18.0729 16.5567 19.7051 1.5456.2682 3.0867-.4219 3.9913-1.7035 3.5923-5.0889 5.7025-11.2988 5.7025-18.0016 0-6.7027-2.1101-12.9126-5.7024-18.00154z"/></g></svg>`
  },
  {
    id: "global-bank",
    name: "GlobalBank",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path d="m27.6627 4h-15.3253l-12.3374 12.3373v15.3253l12.3374 12.3374h15.3253l12.3373-12.3374v-15.3253zm-13.2049 27.8554-7.90357-7.9036 7.90357-7.9036c2.988-2.988 7.9037-2.988 10.8916 0l7.9036 7.9036-7.9036 7.9036c-2.9879 2.988-7.8072 2.988-10.8916 0z" fill="#444ce7"/></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path d="m27.6627 4h-15.3253l-12.3374 12.3373v15.3253l12.3374 12.3374h15.3253l12.3373-12.3374v-15.3253zm-13.2049 27.8554-7.90357-7.9036 7.90357-7.9036c2.988-2.988 7.9037-2.988 10.8916 0l7.9036 7.9036-7.9036 7.9036c-2.9879 2.988-7.8072 2.988-10.8916 0z" fill="#fff"/></svg>`
  },
  {
    id: "hexsmith",
    name: "Hexsmith",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#155eef"><path d="m9.72461 41.7983h18.49589c1.2717 0 2.4469-.6785 3.0827-1.7798l4.1102-7.1191h-20.5481z" opacity=".7"/><path d="m25.1445 15.1015h-20.55661l4.11021-7.11909c.63585-1.10133 1.811-1.77977 3.0827-1.77977h18.4959z" opacity=".4"/><path d="m39.5272 25.7801c.6358-1.1014.6358-2.4582 0-3.5596l-4.1102-7.1191-5.1378 8.8989h-20.55068l5.13718 8.8989h20.5481l.0016-.0027.0016.0027z" opacity=".4"/><path d="m14.8634 32.8992-5.13775-8.8988-5.13776 8.8988 5.13776 8.8989z"/><path d="m25.1445 15.1014h-20.55593l-4.108166 7.1192c-.635516 1.1013-.635318 2.458.000521 3.5591l4.111125 7.1195 5.13775-8.8989h20.55l.0013-.0021z" opacity=".7"/><path d="m35.4181 15.1015-5.1378-8.89886-5.1377 8.89886 5.1377 8.8989z"/></g></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#fff"><path d="m9.72461 41.7983h18.49589c1.2717 0 2.4469-.6785 3.0827-1.7798l4.1102-7.1191h-20.5481z" opacity=".7"/><path d="m25.1445 15.1015h-20.55661l4.11021-7.11909c.63585-1.10133 1.811-1.77977 3.0827-1.77977h18.4959z" opacity=".4"/><path d="m39.5272 25.7801c.6358-1.1013.6358-2.4582 0-3.5596l-4.1102-7.1191-5.1378 8.8989h-20.55068l5.13718 8.8989h20.5481l.0016-.0027.0016.0027z" opacity=".4"/><path d="m14.8634 32.8992-5.13775-8.8988-5.13776 8.8988 5.13776 8.8989z"/><path d="m25.1445 15.1014h-20.55593l-4.108166 7.1192c-.635516 1.1013-.635318 2.458.000521 3.5591l4.111125 7.1195 5.13775-8.8989h20.55l.0013-.0022z" opacity=".7"/><path d="m35.4181 15.1015-5.1378-8.89886-5.1377 8.89886 5.1377 8.8989z"/></g></svg>`
  },
  {
    id: "hourglass",
    name: "Hourglass",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 30 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path d="m0 41.2222c0 1.5341 1.24365 2.7778 2.77778 2.7778h24.44442c1.5341 0 2.7778-1.2437 2.7778-2.7778v-7.2222c0-8.2843-6.7157-15-15-15-8.28427 0-15 6.7157-15 15z" fill="#1570ef"/><path d="m0 6.77778c0-1.53413 1.24365-2.77778 2.77778-2.77778h24.44442c1.5341 0 2.7778 1.24365 2.7778 2.77778v7.22222c0 8.2843-6.7157 15-15 15-8.28427 0-15-6.7157-15-15z" fill="#53b1fd" opacity=".5"/></svg>`,
    darkSvg: `<svg width="100%" height="100%" viewBox="0 0 30 48" fill="none" xmlns="http://www.w3.org/2000/svg"><path opacity="0.7" d="M0 41.2222C0 42.7563 1.24365 44 2.77778 44H27.2222C28.7563 44 30 42.7563 30 41.2222V34C30 25.7157 23.2843 19 15 19C6.71573 19 0 25.7157 0 34V41.2222Z" fill="white"/><path opacity="0.7" d="M0 6.77778C0 5.24365 1.24365 4 2.77778 4H27.2222C28.7563 4 30 5.24365 30 6.77778V14C30 22.2843 23.2843 29 15 29C6.71573 29 0 22.2843 0 14V6.77778Z" fill="white"/></svg>`
  },
  {
    id: "kintsugi",
    name: "Kintsugi",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path d="m20 4 4.2861 9.6525 9.856-3.79464-3.7946 9.85604 9.6525 4.2861-9.6525 4.2861 3.7946 9.856-9.856-3.7946-4.2861 9.6525-4.2861-9.6525-9.85604 3.7946 3.79469-9.856-9.65255-4.2861 9.65255-4.2861-3.79469-9.85604 9.85604 3.79464z" fill="#155eef"/></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path d="m20 4 4.2861 9.6525 9.856-3.79464-3.7946 9.85604 9.6525 4.2861-9.6525 4.2861 3.7946 9.856-9.856-3.7946-4.2861 9.6525-4.2861-9.6525-9.85604 3.7946 3.79469-9.856-9.65255-4.2861 9.65255-4.2861-3.79469-9.85604 9.85604 3.79464z" fill="#155eef"/></svg>`
  },
  {
    id: "layers",
    name: "Layers",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#155eef"><path d="m5.03741 15.4637c.7506-2.8008 3.62961-5.67985 6.43049-6.43044l17.4617-4.67957c2.8009-.7506 4.4629.91146 3.7123 3.71231l-4.6795 17.4617c-.7506 2.8009-3.6297 5.6799-6.4305 6.4305l-17.46175 4.6796c-2.80085.7505-4.462904-.9115-3.712306-3.7124z" opacity=".7"/><path d="m12.0355 22.4642c.7506-2.8008 3.6296-5.6799 6.4304-6.4305l17.4617-4.6795c2.8009-.7506 4.4629.9114 3.7123 3.7123l-4.6795 17.4617c-.7506 2.8009-3.6296 5.6799-6.4305 6.4305l-17.4617 4.6795c-2.80085.7506-4.46291-.9114-3.71231-3.7123z" opacity=".7"/></g></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#fff"><path d="m5.03741 15.4637c.7506-2.8008 3.62961-5.67985 6.43049-6.43044l17.4617-4.67957c2.8009-.7506 4.4629.91146 3.7123 3.71231l-4.6795 17.4617c-.7506 2.8009-3.6297 5.6799-6.4305 6.4305l-17.46175 4.6795c-2.80085.7506-4.462904-.9114-3.712306-3.7123z" opacity=".7"/><path d="m12.0355 22.4642c.7506-2.8008 3.6296-5.6799 6.4304-6.4305l17.4617-4.6795c2.8009-.7506 4.4629.9114 3.7123 3.7123l-4.6795 17.4617c-.7506 2.8009-3.6296 5.6799-6.4305 6.4305l-17.4617 4.6795c-2.80085.7506-4.46291-.9114-3.71231-3.7123z" opacity=".7"/></g></svg>`
  },
  {
    id: "lightspeed",
    name: "Lightspeed",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 48 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path d="m0 24c0 6.6274 5.37258 12 12 12v-12c0 6.6274 5.3726 12 12 12v-12c0 6.6274 5.3726 12 12 12s12-5.3726 12-12-5.3726-12-12-12-12 5.3726-12 12v-12c-6.6274 0-12 5.3726-12 12v-12c-6.62742 0-12 5.3726-12 12z" fill="#155eef"/></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 48 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path d="m0 24c0 6.6274 5.37258 12 12 12v-12c0 6.6274 5.3726 12 12 12v-12c0 6.6274 5.3726 12 12 12s12-5.3726 12-12-5.3726-12-12-12-12 5.3726-12 12v-12c-6.6274 0-12 5.3726-12 12v-12c-6.62742 0-12 5.3726-12 12z" fill="#155eef"/></svg>`
  },
  {
    id: "luminescence",
    name: "Luminescence",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#155eef"><path d="m32.3008 36h-.1015c-.0261.0402-.0523.0804-.0787.1204-2.7604 1.8201-6.0668 2.8794-9.6206 2.8794-9.665 0-17.5-7.835-17.5-17.5 0-3.5538 1.05931-6.8602 2.87939-9.6206.04009-.0264.08029-.0527.12061-.0788v-.1017c-.04056.0599-.08077.1201-.12061.1805-4.7469 3.1299-7.87939 8.5094-7.87939 14.6206 0 9.665 7.83502 17.5 17.5 17.5 6.1112 0 11.4907-3.1325 14.6206-7.8794.0603-.0398.1204-.0799.1802-.1204z"/><g opacity=".5"><path d="m40.0003 21.5c0 6.1112-3.1325 11.4907-7.8794 14.6206 1.8201-2.7604 2.8794-6.0668 2.8794-9.6206 0-9.665-7.835-17.5-17.5-17.5-3.5538 0-6.8602 1.0593-9.6206 2.8794 3.1299-4.74691 8.5094-7.8794 14.6206-7.8794 9.665 0 17.5 7.835 17.5 17.5z"/><path d="m32.0003 36.1994c.0403-.0261.0805-.0524.1206-.0788-.0398.0604-.08.1206-.1206.1805z"/><path d="m7.80088 12c.02611-.0403.05238-.0805.07882-.1206-.06043.0398-.12059.08-.18048.1206z"/></g></g></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#fff"><path d="m32.3008 36h-.1015c-.0261.0402-.0523.0804-.0787.1204-2.7604 1.8201-6.0668 2.8794-9.6206 2.8794-9.665 0-17.5-7.835-17.5-17.5 0-3.5538 1.05931-6.8602 2.87939-9.6206.04009-.0264.08029-.0527.12061-.0788v-.1017c-.04056.0599-.08077.1201-.12061.1805-4.7469 3.1299-7.87939 8.5094-7.87939 14.6206 0 9.665 7.83502 17.5 17.5 17.5 6.1112 0 11.4907-3.1325 14.6206-7.8794.0603-.0398.1204-.0799.1802-.1204z"/><g opacity=".5"><path d="m40.0003 21.5c0 6.1112-3.1325 11.4907-7.8794 14.6206 1.8201-2.7604 2.8794-6.0668 2.8794-9.6206 0-9.665-7.835-17.5-17.5-17.5-3.5538 0-6.8602 1.0593-9.6206 2.8794 3.1299-4.74691 8.5094-7.8794 14.6206-7.8794 9.665 0 17.5 7.835 17.5 17.5z"/><path d="m32.0003 36.1994c.0403-.0261.0805-.0524.1206-.0788-.0398.0604-.08.1206-.1206.1805z"/><path d="m7.80088 12c.02611-.0403.05238-.0805.07882-.1206-.06043.0398-.12059.08-.18048.1206z"/></g></g></svg>`
  },
  {
    id: "luminous",
    name: "Luminous",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 42 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#155eef"><path d="m14.1061 19.6565c5.499-2.6299 9.8025-7.0929 12.2731-12.67168-1.5939-1.67362-3.666-2.86907-5.8975-3.58634l-1.1954-.39848c-.0797.15939-.1594.39849-.1594.55788-1.9127 5.41936-5.8178 9.80262-11.07766 12.27322-3.66599 1.7533-6.37564 4.9412-7.650763 8.7666l-.398477 1.1955c.159391.0797.39848.1593.557871.1593 1.514209.5579 3.028419 1.2752 4.462939 2.1519 1.99238-3.5864 5.18019-6.6148 9.08529-8.4479z"/><path d="m37.2173 19.9753c-2.9487 4.463-7.0132 8.0494-12.034 10.4403-4.0645 1.9127-7.1726 5.499-8.6071 9.8026l-.3985 1.3549c1.5142 1.3548 3.3472 2.3909 5.3396 3.0284l1.1955.3985c.0796-.1594.1593-.3985.1593-.5579 1.9127-5.4193 5.8178-9.8026 11.0777-12.2732 3.666-1.7533 6.4553-4.9412 7.6507-8.7666l.3985-1.1954c-1.6736-.4782-3.2675-1.2752-4.7817-2.2316z" opacity=".6"/><path d="m12.9903 37.4284c1.9924-4.7818 5.6584-8.6869 10.3604-10.9184 4.3035-2.0721 7.8898-5.26 10.3604-9.1651-1.833-1.7533-3.3472-3.7458-4.463-6.1366-2.9487 5.4193-7.571 9.8026-13.2294 12.5123-3.2675 1.5142-5.8974 4.1442-7.49136 7.3321 1.75326 1.6736 3.18786 3.7457 4.30356 6.0569 0 0 .0797.1594.1594.3188z" opacity=".8"/></g></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 42 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#fff"><path d="m14.1061 19.6565c5.499-2.6299 9.8025-7.0929 12.2731-12.67168-1.5939-1.67362-3.666-2.86907-5.8975-3.58634l-1.1954-.39848c-.0797.15939-.1594.39849-.1594.55788-1.9127 5.41936-5.8178 9.80262-11.07766 12.27322-3.66599 1.7533-6.37564 4.9412-7.650763 8.7666l-.398477 1.1955c.159391.0797.39848.1593.557871.1593 1.514209.5579 3.028419 1.2752 4.462939 2.1519 1.99238-3.5864 5.18019-6.6148 9.08529-8.4479z"/><path d="m37.2173 19.9753c-2.9487 4.463-7.0132 8.0494-12.034 10.4403-4.0645 1.9127-7.1726 5.499-8.6071 9.8026l-.3985 1.3549c1.5142 1.3548 3.3472 2.3909 5.3396 3.0284l1.1955.3985c.0796-.1594.1593-.3985.1593-.5579 1.9127-5.4193 5.8178-9.8026 11.0777-12.2732 3.666-1.7533 6.4553-4.9412 7.6507-8.7666l.3985-1.1954c-1.6736-.4782-3.2675-1.2752-4.7817-2.2316z" opacity=".5"/><path d="m12.9903 37.4284c1.9924-4.7818 5.6584-8.6869 10.3604-10.9184 4.3035-2.0721 7.8898-5.26 10.3604-9.1651-1.833-1.7533-3.3472-3.7458-4.463-6.1366-2.9487 5.4193-7.571 9.8026-13.2294 12.5123-3.2675 1.5142-5.8974 4.1442-7.49136 7.3321 1.75326 1.6736 3.18786 3.7457 4.30356 6.0569 0 0 .0797.1594.1594.3188z" opacity=".7"/></g></svg>`
  },
  {
    id: "pollinate",
    name: "Pollinate",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 38 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#155eef"><path d="m25.0008 24c0 3.3137-2.6863 6-6 6s-6-2.6863-6-6 2.6863-6 6-6 6 2.6863 6 6z"/><path d="m25.0008 10c0 3.3137-2.6863 6-6 6s-6-2.6863-6-6c0-3.31371 2.6863-6 6-6s6 2.68629 6 6z"/><path d="m37.125 31c0 3.3137-2.6863 6-6 6s-6-2.6863-6-6 2.6863-6 6-6 6 2.6863 6 6z"/><path d="m37.127 17.0002c0 3.3137-2.6863 6-6 6-3.3138 0-6-2.6863-6-6s2.6862-6 6-6c3.3137 0 6 2.6863 6 6z"/><path d="m25.0008 38c0 3.3137-2.6863 6-6 6s-6-2.6863-6-6 2.6863-6 6-6 6 2.6863 6 6z"/><path d="m12.877 17c0 3.3137-2.6863 6-6.00005 6-3.31371 0-5.999997-2.6863-5.999997-6s2.686287-6 5.999997-6c3.31375 0 6.00005 2.6863 6.00005 6z"/><path d="m12.875 30.9997c0 3.3137-2.6863 6-6 6-3.31371 0-6-2.6863-6-6s2.68629-6 6-6c3.3137 0 6 2.6863 6 6z"/></g></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 38 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#fff"><path d="m25.0008 24c0 3.3137-2.6863 6-6 6s-6-2.6863-6-6 2.6863-6 6-6 6 2.6863 6 6z"/><path d="m25.0008 10c0 3.3137-2.6863 6-6 6s-6-2.6863-6-6c0-3.31371 2.6863-6 6-6s6 2.68629 6 6z"/><path d="m37.125 31c0 3.3137-2.6863 6-6 6s-6-2.6863-6-6 2.6863-6 6-6 6 2.6863 6 6z"/><path d="m37.127 17.0002c0 3.3137-2.6863 6-6 6-3.3138 0-6-2.6863-6-6s2.6862-6 6-6c3.3137 0 6 2.6863 6 6z"/><path d="m25.0008 38c0 3.3137-2.6863 6-6 6s-6-2.6863-6-6 2.6863-6 6-6 6 2.6863 6 6z"/><path d="m12.877 17c0 3.3137-2.6863 6-6.00005 6-3.31371 0-5.999997-2.6863-5.999997-6s2.686287-6 5.999997-6c3.31375 0 6.00005 2.6863 6.00005 6z"/><path d="m12.875 30.9997c0 3.3137-2.6863 6-6 6-3.31371 0-6-2.6863-6-6s2.68629-6 6-6c3.3137 0 6 2.6863 6 6z"/></g></svg>`
  },
  {
    id: "polymath",
    name: "Polymath",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 38 48" width="100%" xmlns="http://www.w3.org/2000/svg"><circle cx="19" cy="24" r="16" stroke="#155eef" stroke-width="6"/></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 38 48" width="100%" xmlns="http://www.w3.org/2000/svg"><circle cx="19" cy="24" r="16" stroke="#fff" stroke-width="6"/></svg>`
  },
  {
    id: "prometheus",
    name: "Prometheus",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 44 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#155eef"><path d="m10.4993 16.5h-7.29875c-1.76731 0-3.20055 1.4327-3.20055 3.2v2.8h11c2.7614 0 5-2.2386 5-5s2.2386-5 5-5h19c2.2091 0 4-1.7909 4-4v-3h-22.5c-3.0376 0-5.5 2.46243-5.5 5.5 0 3.0376-2.4631 5.5-5.5007 5.5z"/><path d="m10.4993 26.5h-7.29875c-1.76731 0-3.20055 1.4327-3.20055 3.2v2.8h11c2.7614 0 5-2.2386 5-5s2.2386-5 5-5h13c2.2091 0 4-1.7909 4-4v-3h-16.5c-3.0376 0-5.5 2.4624-5.5 5.5s-2.4631 5.5-5.5007 5.5z" opacity=".7"/><path d="m10.4993 36.5h-7.29875c-1.76731 0-3.20055 1.4327-3.20055 3.2v2.8h11c2.7614 0 5-2.2386 5-5s2.2386-5 5-5h7.8c1.7673 0 3.2-1.4327 3.2-3.2v-3.8h-10.5c-3.0376 0-5.5 2.4624-5.5 5.5s-2.4631 5.5-5.5007 5.5z" opacity=".5"/></g></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 44 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#fff"><path d="m10.4993 16.5h-7.29875c-1.76731 0-3.20055 1.4327-3.20055 3.2v2.8h11c2.7614 0 5-2.2386 5-5s2.2386-5 5-5h19c2.2091 0 4-1.7909 4-4v-3h-22.5c-3.0376 0-5.5 2.46243-5.5 5.5 0 3.0376-2.4631 5.5-5.5007 5.5z"/><path d="m10.4993 26.5h-7.29875c-1.76731 0-3.20055 1.4327-3.20055 3.2v2.8h11c2.7614 0 5-2.2386 5-5s2.2386-5 5-5h13c2.2091 0 4-1.7909 4-4v-3h-16.5c-3.0376 0-5.5 2.4624-5.5 5.5s-2.4631 5.5-5.5007 5.5z" opacity=".75"/><path d="m10.4993 36.5h-7.29875c-1.76731 0-3.20055 1.4327-3.20055 3.2v2.8h11c2.7614 0 5-2.2386 5-5s2.2386-5 5-5h7.8c1.7673 0 3.2-1.4327 3.2-3.2v-3.8h-10.5c-3.0376 0-5.5 2.4624-5.5 5.5s-2.4631 5.5-5.5007 5.5z" opacity=".5"/></g></svg>`
  },
  {
    id: "quantum",
    name: "Quantum",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 39 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#155eef"><path d="m9 23c0-5.5228 4.4772-10 10-10 5.5229 0 10 4.4772 10 10h9c0-10.4934-8.5066-19-19-19-10.49341 0-18.99999908 8.5066-19 19s8.50659 19 19 19v-9c-5.5228 0-10-4.4771-10-10z"/><path d="m29 23c0 5.5228 4.4772 10 10 10v9c-10.4934 0-19-8.5066-19-19z" opacity=".5"/></g></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 39 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#fff"><path d="m9 23c0-5.5228 4.4772-10 10-10 5.5229 0 10 4.4772 10 10h9c0-10.4934-8.5066-19-19-19-10.49341 0-18.99999908 8.5066-19 19s8.50659 19 19 19v-9c-5.5228 0-10-4.4771-10-10z"/><path d="m29 23c0 5.5228 4.4772 10 10 10v9c-10.4934 0-19-8.5066-19-19z" opacity=".5"/></g></svg>`
  },
  {
    id: "quartz-ai",
    name: "QuartzAI",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 44 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path clip-rule="evenodd" d="m17.6264 6.5h14.8017l11.4661 18.6661-15.7786 15.9489-22.68835-4.0459-5.157719-19.2098zm.5273 4.9692-6.816 15.105 6.4504 5.3411 8.8246-3.7975zm12.3276 15.3 9.2139-2.7073-7.1983-11.7184zm-.6163-17.2692h-9.3468l7.3309 14.4284zm6.9795 18.5263-6.779 1.9919-.5448 5.4109zm-10.5005 9.008.5824-5.7856-6.0573 2.6067zm-6.8394-.5022-10.91261-1.9459 1.64741-5.0264 6.438 5.3308zm-11.69782-9.1824-2.7037-3.0571 1.66868 6.215zm-3.53432-8.5248 4.81433 5.4437 5.50351-12.1963z" fill="#155eef" fill-rule="evenodd"/></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 44 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path clip-rule="evenodd" d="m17.6264 6.5h14.8017l11.4661 18.6661-15.7786 15.9489-22.68835-4.0459-5.157719-19.2098zm.5273 4.9692-6.816 15.105 6.4504 5.3411 8.8246-3.7975zm12.3276 15.3 9.2139-2.7073-7.1983-11.7184zm-.6163-17.2692h-9.3468l7.3309 14.4284zm6.9795 18.5263-6.779 1.9919-.5448 5.4109zm-10.5005 9.008.5824-5.7856-6.0573 2.6067zm-6.8394-.5022-10.91261-1.9459 1.64741-5.0264 6.438 5.3308zm-11.69782-9.1824-2.7037-3.0571 1.66868 6.215zm-3.53432-8.5248 4.81433 5.4437 5.50351-12.1963z" fill="#fff" fill-rule="evenodd"/></svg>`
  },
  {
    id: "radius",
    name: "Radius",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g clip-rule="evenodd" fill="#155eef" fill-rule="evenodd"><path d="m18.5 19v-15h3v15z"/><path d="m18.5 44v-15h3v15z"/><path d="m22.4754 19.404 10.6066-10.60664 2.1214 2.12134-8.4853 8.4853z"/><path d="m4.79776 37.0816 10.60664-10.6066 2.1213 2.1214-10.60662 10.6066z"/><path d="m26.7178 28.5963 8.4853 8.4852-2.1213 2.1214-10.6066-10.6066z"/><path d="m6.91885 8.79727 10.60665 10.60663-2.1214 2.1213-10.60657-10.6066z"/><path d="m18.5 22.5h21.5v3h-21.5z"/><path d="m.00000026 22.5h14.99999974v3h-15z"/></g></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 40 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g clip-rule="evenodd" fill="#155eef" fill-rule="evenodd"><path d="m18.5 19v-15h3v15z"/><path d="m18.5 44v-15h3v15z"/><path d="m22.4754 19.404 10.6066-10.60664 2.1214 2.12134-8.4853 8.4853z"/><path d="m4.79776 37.0816 10.60664-10.6066 2.1213 2.1214-10.60662 10.6066z"/><path d="m26.7178 28.5963 8.4853 8.4852-2.1213 2.1214-10.6066-10.6066z"/><path d="m6.91885 8.79727 10.60665 10.60663-2.1214 2.1213-10.60657-10.6066z"/><path d="m18.5 22.5h21.5v3h-21.5z"/><path d="m.00000026 22.5h14.99999974v3h-15z"/></g></svg>`
  },
  {
    id: "railspeed",
    name: "Railspeed",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 36 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#155eef"><path d="m0 7.5h28.8c2.5202 0 3.7804 0 4.743.49047.8467.43143 1.5351 1.11984 1.9665 1.96657.4905.96256.4905 2.22276.4905 4.74296v1.8h-28.8c-2.52024 0-3.78035 0-4.74296-.4905-.84673-.4314-1.535139-1.1198-1.966569-1.9665-.490471-.9626-.490471-2.2228-.490471-4.743z"/><path d="m0 28.5h28.8c2.5202 0 3.7804 0 4.743-.4905.8467-.4314 1.5351-1.1198 1.9665-1.9665.4905-.9626.4905-2.2228.4905-4.743v-1.8h-28.8c-2.52024 0-3.78035 0-4.74296.4905-.84673.4314-1.535139 1.1198-1.966569 1.9665-.490471.9626-.490471 2.2228-.490471 4.743z"/><path d="m14 31.5h14.8c2.5202 0 3.7804 0 4.743.4905.8467.4314 1.5351 1.1198 1.9665 1.9665.4905.9626.4905 2.2228.4905 4.743v1.8h-14.8c-2.5202 0-3.7804 0-4.743-.4905-.8467-.4314-1.5351-1.1198-1.9665-1.9665-.4905-.9626-.4905-2.2228-.4905-4.743z"/></g></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 36 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#fff"><path d="m0 7.5h28.8c2.5202 0 3.7804 0 4.743.49047.8467.43143 1.5351 1.11984 1.9665 1.96657.4905.96256.4905 2.22276.4905 4.74296v1.8h-28.8c-2.52024 0-3.78035 0-4.74296-.4905-.84673-.4314-1.535139-1.1198-1.966569-1.9665-.490471-.9626-.490471-2.2228-.490471-4.743z"/><path d="m0 28.5h28.8c2.5202 0 3.7804 0 4.743-.4905.8467-.4314 1.5351-1.1198 1.9665-1.9665.4905-.9626.4905-2.2228.4905-4.743v-1.8h-28.8c-2.52024 0-3.78035 0-4.74296.4905-.84673.4314-1.535139 1.1198-1.966569 1.9665-.490471.9626-.490471 2.2228-.490471 4.743z"/><path d="m14 31.5h14.8c2.5202 0 3.7804 0 4.743.4905.8467.4314 1.5351 1.1198 1.9665 1.9665.4905.9626.4905 2.2228.4905 4.743v1.8h-14.8c-2.5202 0-3.7804 0-4.743-.4905-.8467-.4314-1.5351-1.1198-1.9665-1.9665-.4905-.9626-.4905-2.2228-.4905-4.743z"/></g></svg>`
  },
  {
    id: "refractional",
    name: "Refractional",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 48 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path d="m48 11h-17.0775c-1.2151 0-2.3644.5524-3.1235 1.5012l-1.598 1.9976c-.7591.9488-1.9084 1.5012-3.1235 1.5012h-15.0775l-4 5h17.0775c1.2151 0 2.3644-.5524 3.1235-1.5012l1.598-1.9976c.7591-.9488 1.9084-1.5012 3.1235-1.5012h15.0775z" fill="#444ce7"/><path d="m46 19h-17.0775c-1.2151 0-2.3644.5524-3.1235 1.5012l-1.598 1.9976c-.7591.9488-1.9084 1.5012-3.1235 1.5012h-15.0775l-4 5h17.0775c1.2151 0 2.3644-.5524 3.1235-1.5012l1.598-1.9976c.7591-.9488 1.9084-1.5012 3.1235-1.5012h15.0775z" fill="#155eef"/><path d="m44 27h-17.0775c-1.2151 0-2.3644.5524-3.1235 1.5012l-1.598 1.9976c-.7591.9488-1.9084 1.5012-3.1235 1.5012h-15.0775l-4 5h17.0775c1.2151 0 2.3644-.5524 3.1235-1.5012l1.598-1.9976c.7591-.9488 1.9084-1.5012 3.1235-1.5012h15.0775z" fill="#8098f9"/></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 48 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#fff"><path d="m48 11h-17.0775c-1.2151 0-2.3644.5524-3.1235 1.5012l-1.598 1.9976c-.7591.9488-1.9084 1.5012-3.1235 1.5012h-15.0775l-4 5h17.0775c1.2151 0 2.3644-.5524 3.1235-1.5012l1.598-1.9976c.7591-.9488 1.9084-1.5012 3.1235-1.5012h15.0775z"/><path d="m46 19h-17.0775c-1.2151 0-2.3644.5524-3.1235 1.5012l-1.598 1.9976c-.7591.9488-1.9084 1.5012-3.1235 1.5012h-15.0775l-4 5h17.0775c1.2151 0 2.3644-.5524 3.1235-1.5012l1.598-1.9976c.7591-.9488 1.9084-1.5012 3.1235-1.5012h15.0775z"/><path d="m44 27h-17.0775c-1.2151 0-2.3644.5524-3.1235 1.5012l-1.598 1.9976c-.7591.9488-1.9084 1.5012-3.1235 1.5012h-15.0775l-4 5h17.0775c1.2151 0 2.3644-.5524 3.1235-1.5012l1.598-1.9976c.7591-.9488 1.9084-1.5012 3.1235-1.5012h15.0775z"/></g></svg>`
  },
  {
    id: "renaissance",
    name: "Renaissance",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 35 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path clip-rule="evenodd" d="m12.7018 5c1.841 0 3.4172 1.31967 3.7408 3.13199l.4648 2.60271c.3236 1.8123 1.8998 3.132 3.7408 3.132h3.1518c4.8969 0 8.8667 3.9697 8.8667 8.8666 0 2.9333-1.4244 5.5339-3.6191 7.1479.92.3126 1.6466.809 2.1799 1.461.549.7191.9411 1.7411 1.1764 3.028.0392.3406.0883.6718.1373 1.003s.098.6624.1372 1.003c.0408.3538.0709.6566.096.9083.0232.233.042.4223.0609.5679.0784 1.0598.1961 1.9303.3529 2.5738.1655.9048.4994 1.7867.9727 2.5738h-6.6982c-.3137-.6056-.5098-1.3248-.6666-2.1196-.1349-.6836-.2408-1.5352-.3676-2.5548-.0207-.1659-.0418-.3362-.0638-.5111l-.2353-1.7411c-.1961-1.3247-.4314-2.271-.6667-2.8766-.2745-.5677-.7058-.9841-1.2941-1.2112-.6274-.2271-1.5686-.3856-2.9019-.3856h-.3018c-1.841 0-3.4172-1.3197-3.7408-3.132l-.4648-2.6027c-.3236-1.8123-1.8998-3.132-3.7408-3.132h-5.68517v10.1334h-6.33333v-27.8667zm13.6315 17.7333c0 1.3992-1.1342 2.5334-2.5333 2.5334h-3.1518c-1.841 0-3.4172-1.3197-3.7408-3.132l-.4648-2.6027c-.3236-1.8123-1.8998-3.132-3.7408-3.132h-5.36847v-5.0667h5.68517c1.841 0 3.4172 1.3197 3.7408 3.132l.4647 2.6027c.3237 1.8123 1.8999 3.132 3.7409 3.132h2.8351c1.3991 0 2.5333 1.1342 2.5333 2.5333z" fill="#1849a9" fill-rule="evenodd"/></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 35 48" width="100%" xmlns="http://www.w3.org/2000/svg"><path clip-rule="evenodd" d="m12.7018 5c1.841 0 3.4172 1.31967 3.7408 3.13199l.4648 2.60271c.3236 1.8123 1.8998 3.132 3.7408 3.132h3.1518c4.8969 0 8.8667 3.9697 8.8667 8.8666 0 2.9333-1.4244 5.5339-3.6191 7.1479.92.3126 1.6466.809 2.1799 1.461.549.7191.9411 1.7411 1.1764 3.028.0392.3406.0883.6718.1373 1.003s.098.6624.1372 1.003c.0408.3538.0709.6566.096.9083.0232.233.042.4223.0609.5679.0784 1.0598.1961 1.9303.3529 2.5738.1655.9048.4994 1.7867.9727 2.5738h-6.6982c-.3137-.6056-.5098-1.3247-.6666-2.1196-.1349-.6836-.2408-1.5352-.3676-2.5548-.0207-.1659-.0418-.3362-.0638-.5111l-.2353-1.7411c-.1961-1.3247-.4314-2.271-.6667-2.8766-.2745-.5677-.7058-.9841-1.2941-1.2112-.6274-.2271-1.5686-.3856-2.9019-.3856h-.3018c-1.841 0-3.4172-1.3197-3.7408-3.132l-.4648-2.6027c-.3236-1.8123-1.8998-3.132-3.7408-3.132h-5.68517v10.1334h-6.33333v-27.8667zm13.6315 17.7333c0 1.3992-1.1342 2.5334-2.5333 2.5334h-3.1518c-1.841 0-3.4172-1.3197-3.7408-3.132l-.4648-2.6027c-.3236-1.8123-1.8998-3.132-3.7408-3.132h-5.36847v-5.0667h5.68517c1.841 0 3.4172 1.3197 3.7408 3.132l.4647 2.6027c.3237 1.8123 1.8999 3.132 3.7409 3.132h2.8351c1.3991 0 2.5333 1.1342 2.5333 2.5333z" fill="#fff" fill-rule="evenodd"/></svg>`
  },
  {
    id: "sisyphus",
    name: "Sisyphus",
    lightSvg: `<svg fill="none" height="100%" viewBox="0 0 32 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#155eef"><path d="m.599609 19.2002h9.59998v9.59999h-9.59998z"/><path d="m31.4004 28.7998h9.6v9.59999h-9.6z" transform="matrix(-1 0 -0 -1 62.8008 57.5996)"/><path d="m10.1992 19.2001 11.6-9.6v9.6l-11.6 9.6z" opacity=".2"/><path d="m21.7988 28.7999-11.6 9.6v-9.6l11.6-9.6z" opacity=".5"/><path d="m.599609 19.2 21.199991-19.2v9.59999l-11.6 9.60001z" opacity=".6"/><path d="m31.4004 28.8-21.2 19.2v-9.6l11.6-9.6z" opacity=".7"/></g></svg>`,
    darkSvg: `<svg fill="none" height="100%" viewBox="0 0 32 48" width="100%" xmlns="http://www.w3.org/2000/svg"><g fill="#155eef"><path d="m.599609 19.2002h9.59998v9.59999h-9.59998z"/><path d="m31.4004 28.7998h9.6v9.59999h-9.6z" transform="matrix(-1 0 -0 -1 62.8008 57.5996)"/><path d="m10.1992 19.2001 11.6-9.6v9.6l-11.6 9.6z" opacity=".2"/><path d="m21.7988 28.7999-11.6 9.6v-9.6l11.6-9.6z" opacity=".5"/><path d="m.599609 19.2 21.199991-19.2v9.59999l-11.6 9.60001z" opacity=".6"/><path d="m31.4004 28.8-21.2 19.2v-9.6l11.6-9.6z" opacity=".7"/></g></svg>`
  },
  {
    id: "solaris-energy",
    name: "Solaris Energy",
    lightSvg: `<svg width="100%" height="100%" viewBox="0 0 40 48" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M20 4V16.3604C20 19.087 16.6569 20.3998 14.8016 18.4017L7 10M40 24H27.6396C24.913 24 23.6002 20.6569 25.5983 18.8016L34 11M20 44V31.6396C20 28.913 23.3431 27.6002 25.1984 29.5983L33 38M0 24L12.3604 24C15.087 24 16.3998 27.3431 14.4017 29.1984L6 37" stroke="#175CD3" stroke-width="4"/></svg>`,
    darkSvg: `<svg width="100%" height="100%" viewBox="0 0 40 48" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M20 4V16.3604C20 19.087 16.6569 20.3998 14.8016 18.4017L7 10M40 24H27.6396C24.913 24 23.6002 20.6569 25.5983 18.8016L34 11M20 44V31.6396C20 28.913 23.3431 27.6002 25.1984 29.5983L33 38M0 24L12.3604 24C15.087 24 16.3998 27.3431 14.4017 29.1984L6 37" stroke="white" stroke-width="4"/></svg>`
  }
];

// features/platform/store-settings/lib/store-logo.ts
var DEFAULT_STORE_LOGO_ICON = LOGO_ICONS.find((icon) => icon.id === "solaris-energy").lightSvg;
var DEFAULT_STORE_LOGO_COLOR = "180";
function normalizeStoreLogoColor(value) {
  const numeric = Number.parseFloat(String(value ?? DEFAULT_STORE_LOGO_COLOR));
  if (!Number.isFinite(numeric)) return DEFAULT_STORE_LOGO_COLOR;
  return String((numeric % 360 + 360) % 360);
}

// features/keystone/utils/storeLogo.ts
var ALLOWED_ELEMENTS = /* @__PURE__ */ new Set([
  "svg",
  "g",
  "path",
  "defs",
  "lineargradient",
  "radialgradient",
  "stop",
  "clippath",
  "rect",
  "circle",
  "ellipse",
  "line",
  "polyline",
  "polygon",
  "title",
  "desc"
]);
var ALLOWED_ATTRIBUTES = /* @__PURE__ */ new Set([
  "xmlns",
  "fill",
  "fill-rule",
  "clip-rule",
  "height",
  "width",
  "viewbox",
  "d",
  "clip-path",
  "id",
  "x1",
  "x2",
  "y1",
  "y2",
  "gradientunits",
  "gradienttransform",
  "offset",
  "stop-color",
  "stop-opacity",
  "opacity",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "x",
  "y",
  "transform",
  "stroke",
  "stroke-width",
  "stroke-linecap",
  "stroke-linejoin",
  "points",
  "role",
  "aria-hidden",
  "aria-label",
  "preserveaspectratio"
]);
var ATTRIBUTE_PATTERN = /\s+([A-Za-z_:][\w:.-]*)\s*=\s*("[^"]*"|'[^']*')/g;
var TAG_PATTERN = /<\/?\s*([A-Za-z][\w:-]*)([^<>]*)>/g;
function sanitizeStoreLogoSvg(svg) {
  const source = svg.trim();
  if (!source.startsWith("<svg") || !source.endsWith("</svg>") || source.length > 1e5) {
    return "";
  }
  if (/<!|<\?|\b(?:javascript|data|vbscript):|\bon[a-z]+\s*=|\b(?:href|src|style)\s*=/i.test(source)) {
    return "";
  }
  let tagCount = 0;
  let match;
  TAG_PATTERN.lastIndex = 0;
  while (match = TAG_PATTERN.exec(source)) {
    tagCount += 1;
    const element = match[1].toLowerCase();
    if (!ALLOWED_ELEMENTS.has(element)) return "";
    if (match[0].startsWith("</")) continue;
    const attributes = match[2];
    let consumed = "";
    ATTRIBUTE_PATTERN.lastIndex = 0;
    let attributeMatch;
    while (attributeMatch = ATTRIBUTE_PATTERN.exec(attributes)) {
      consumed += attributeMatch[0];
      const attribute = attributeMatch[1].toLowerCase();
      const value = attributeMatch[2].slice(1, -1);
      if (!ALLOWED_ATTRIBUTES.has(attribute)) return "";
      if (attribute === "id" && !/^[A-Za-z_][\w:.-]*$/.test(value)) return "";
      if (/url\(/i.test(value) && !/^url\(#[A-Za-z_][\w:.-]*\)$/.test(value)) return "";
    }
    const remainder = attributes.replace(consumed, "").replace(/\//g, "").trim();
    if (remainder) return "";
  }
  TAG_PATTERN.lastIndex = 0;
  if (tagCount === 0 || source.replace(TAG_PATTERN, "").trim()) return "";
  return source;
}

// features/keystone/models/storeLogoFields.ts
var storeLogoFields = {
  logoIcon: (0, import_fields36.text)({
    defaultValue: DEFAULT_STORE_LOGO_ICON,
    hooks: {
      resolveInput: ({ resolvedData, fieldKey }) => {
        const value = resolvedData[fieldKey];
        if (value === void 0 || value === null || value === "") return value;
        return typeof value === "string" ? sanitizeStoreLogoSvg(value) : "";
      },
      validate: ({ inputData, resolvedData, fieldKey, addValidationError }) => {
        const submitted = inputData?.[fieldKey];
        if (typeof submitted === "string" && submitted.trim() && !resolvedData?.[fieldKey]) {
          addValidationError("Logo must be a valid, safe SVG document");
        }
      }
    }
  }),
  logoColor: (0, import_fields36.text)({
    defaultValue: DEFAULT_STORE_LOGO_COLOR,
    hooks: {
      resolveInput: ({ resolvedData, fieldKey }) => {
        const value = resolvedData[fieldKey];
        return value === void 0 ? value : normalizeStoreLogoColor(value);
      }
    }
  })
};

// features/keystone/models/AgencySettings.ts
var AgencySettings = (0, import_core37.list)({
  graphql: { plural: "AgencySettingsRecords" },
  access: { ...domainAccess("canManageSettings", false) },
  fields: {
    name: (0, import_fields37.text)(),
    address: (0, import_fields37.text)(),
    email: (0, import_fields37.text)(),
    phone: (0, import_fields37.text)(),
    defaultPlanningFeeCents: cents(),
    refundApprovalThresholdCents: (0, import_fields37.integer)({ defaultValue: 5e4, validation: { min: 0 } }),
    hostAgencySplitBps: bps(),
    currencyCode: currency(),
    // What the public site says about the agency. Empty fields are left off the page.
    tagline: (0, import_fields37.text)(),
    heroTitle: (0, import_fields37.text)(),
    heroText: (0, import_fields37.text)({ ui: { displayMode: "textarea" } }),
    heroPhoto: (0, import_fields37.image)({ storage: "my_images" }),
    testimonialQuote: (0, import_fields37.text)({ ui: { displayMode: "textarea" } }),
    testimonialAuthor: (0, import_fields37.text)(),
    testimonialStars: (0, import_fields37.integer)({ defaultValue: 0, validation: { min: 0, max: 5 } }),
    testimonialPhoto: (0, import_fields37.image)({ storage: "my_images" }),
    // One reason per line, shown as a checklist.
    reasons: (0, import_fields37.text)({ ui: { displayMode: "textarea" } }),
    ...storeLogoFields,
    ...trackingFields
  }
});

// features/keystone/models/AuditEvent.ts
var import_core38 = require("@keystone-6/core");
var import_fields38 = require("@keystone-6/core/fields");
init_access();
var AuditEvent = (0, import_core38.list)({
  access: { ...domainAccess("canReadAudit", true) },
  fields: {
    action: (0, import_fields38.text)(),
    targetList: (0, import_fields38.text)(),
    targetId: (0, import_fields38.text)(),
    reason: (0, import_fields38.text)(),
    requestId: (0, import_fields38.text)(),
    before: (0, import_fields38.json)(),
    after: (0, import_fields38.json)(),
    actor: (0, import_fields38.relationship)({ ref: "User.auditEvents", many: false, isFilterable: permissions.canReadAudit }),
    ...trackingFields
  }
});

// features/keystone/models/PaymentProvider.ts
var import_core39 = require("@keystone-6/core");
var import_fields39 = require("@keystone-6/core/fields");
init_access();
var canConfigureProvider = (args) => isSignedIn(args) && permissions.canManagePayments(args);
var PaymentProvider = (0, import_core39.list)({
  access: {
    operation: {
      query: ({ session }) => permissions.canReadPayments({ session }) || permissions.canManagePayments({ session }),
      create: canConfigureProvider,
      update: canConfigureProvider,
      delete: canConfigureProvider
    }
  },
  ui: {
    hideCreate: (args) => !canConfigureProvider(args),
    listView: {
      initialColumns: ["name", "code", "isInstalled"]
    }
  },
  fields: {
    name: (0, import_fields39.text)({
      validation: { isRequired: true }
    }),
    code: (0, import_fields39.text)({
      isIndexed: "unique",
      validation: {
        isRequired: true,
        match: {
          regex: /^pp_[a-zA-Z0-9-_]+$/,
          explanation: 'Payment provider code must start with "pp_" followed by alphanumeric characters, hyphens or underscores'
        }
      }
    }),
    isInstalled: (0, import_fields39.checkbox)({
      defaultValue: true
    }),
    credentials: (0, import_fields39.json)({
      access: { read: () => false, create: canConfigureProvider, update: canConfigureProvider },
      defaultValue: {}
    }),
    metadata: (0, import_fields39.json)({
      defaultValue: {}
    }),
    createPaymentFunction: (0, import_fields39.text)({
      validation: { isRequired: true },
      ui: {
        description: "Name of the adapter function to create payments"
      }
    }),
    capturePaymentFunction: (0, import_fields39.text)({
      validation: { isRequired: true },
      ui: {
        description: "Name of the adapter function to capture payments"
      }
    }),
    refundPaymentFunction: (0, import_fields39.text)({
      validation: { isRequired: true },
      ui: {
        description: "Name of the adapter function to refund payments"
      }
    }),
    getPaymentStatusFunction: (0, import_fields39.text)({
      validation: { isRequired: true },
      ui: {
        description: "Name of the adapter function to check payment status"
      }
    }),
    generatePaymentLinkFunction: (0, import_fields39.text)({
      validation: { isRequired: true },
      ui: {
        description: "Name of the adapter function to generate payment dashboard links"
      }
    }),
    handleWebhookFunction: (0, import_fields39.text)({
      validation: { isRequired: true },
      ui: {
        description: "Name of the adapter function to handle provider webhooks"
      }
    }),
    payments: (0, import_fields39.relationship)({ ref: "Payment.paymentProvider", many: true }),
    sessions: (0, import_fields39.relationship)({
      ref: "PaymentSession.paymentProvider",
      many: true
    }),
    ...trackingFields
  }
});

// features/keystone/models/PaymentCollection.ts
var import_core40 = require("@keystone-6/core");
var import_fields40 = require("@keystone-6/core/fields");
init_access();
var PaymentCollection = (0, import_core40.list)({
  access: {
    operation: {
      query: ({ session }) => permissions.canManageOrders({ session }),
      create: () => false,
      update: () => false,
      delete: () => false
    }
  },
  fields: {
    currencyCode: (0, import_fields40.text)({ defaultValue: "USD" }),
    description: (0, import_fields40.select)({
      type: "enum",
      options: [
        { label: "Default", value: "default" },
        { label: "Refund", value: "refund" }
      ],
      defaultValue: "default"
    }),
    amount: (0, import_fields40.integer)({
      validation: { isRequired: true }
    }),
    authorizedAmount: (0, import_fields40.integer)({
      defaultValue: 0
    }),
    refundedAmount: (0, import_fields40.integer)({
      defaultValue: 0
    }),
    metadata: (0, import_fields40.json)(),
    paymentSessions: (0, import_fields40.relationship)({
      ref: "PaymentSession.paymentCollection",
      many: true
    }),
    payments: (0, import_fields40.relationship)({
      ref: "Payment.paymentCollection",
      many: true
    }),
    invoice: (0, import_fields40.relationship)({
      ref: "ClientInvoice.paymentCollection"
    }),
    ...trackingFields
  }
});

// features/keystone/models/PaymentSession.ts
var import_core41 = require("@keystone-6/core");
var import_fields41 = require("@keystone-6/core/fields");
init_access();
var PaymentSession = (0, import_core41.list)({
  access: {
    operation: {
      query: ({ session }) => permissions.canManageOrders({ session }),
      create: () => false,
      update: () => false,
      delete: () => false
    }
  },
  fields: {
    currencyCode: (0, import_fields41.text)({ defaultValue: "USD" }),
    isSelected: (0, import_fields41.checkbox)({
      defaultValue: false
    }),
    isInitiated: (0, import_fields41.checkbox)({
      defaultValue: false
    }),
    amount: (0, import_fields41.integer)({
      validation: { isRequired: true }
    }),
    data: (0, import_fields41.json)({
      defaultValue: {}
    }),
    idempotencyKey: (0, import_fields41.text)({
      validation: { isRequired: true },
      isIndexed: "unique"
    }),
    paymentCollection: (0, import_fields41.relationship)({
      ref: "PaymentCollection.paymentSessions"
    }),
    paymentProvider: (0, import_fields41.relationship)({
      ref: "PaymentProvider.sessions",
      many: false
    }),
    paymentAuthorizedAt: (0, import_fields41.timestamp)(),
    ...trackingFields
  }
});

// features/keystone/models/Payment.ts
var import_core42 = require("@keystone-6/core");
var import_fields42 = require("@keystone-6/core/fields");
init_access();
var Payment = (0, import_core42.list)({
  access: {
    operation: {
      query: ({ session }) => permissions.canReadPayments({ session }) || permissions.canManagePayments({ session }),
      create: () => false,
      update: () => false,
      delete: () => false
    }
  },
  ui: {
    listView: {
      initialColumns: ["amountShown", "status", "paymentMethod", "order", "createdAt"]
    }
  },
  fields: {
    refunds: (0, import_fields42.relationship)({ ref: "Refund.payment", many: true }),
    webhookEvents: (0, import_fields42.relationship)({ ref: "PaymentWebhookEvent.payment", many: true }),
    idempotencyKey: (0, import_fields42.text)({ validation: { isRequired: true }, isIndexed: "unique" }),
    reservedAt: (0, import_fields42.timestamp)(),
    refundedAmount: (0, import_fields42.integer)({ defaultValue: 0, validation: { min: 0 } }),
    amountShown: moneyShown("amount"),
    amount: (0, import_fields42.integer)({
      label: "Amount in cents",
      validation: { isRequired: true },
      ui: {
        description: "Payment amount in cents"
      }
    }),
    data: (0, import_fields42.json)({
      ui: {
        description: "Payment provider data (clientSecret, paymentIntentId, orderId, etc.)"
      }
    }),
    currencyCode: (0, import_fields42.text)({
      defaultValue: "USD",
      ui: { description: "ISO 4217 currency code for this payment" }
    }),
    status: (0, import_fields42.select)({
      type: "string",
      options: [
        { label: "Pending", value: "pending" },
        { label: "Processing", value: "processing" },
        { label: "Authorized", value: "authorized" },
        { label: "Unknown", value: "unknown" },
        { label: "Succeeded", value: "succeeded" },
        { label: "Failed", value: "failed" },
        { label: "Cancelled", value: "cancelled" },
        { label: "Refunded", value: "refunded" },
        { label: "Partially Refunded", value: "partially_refunded" }
      ],
      defaultValue: "pending",
      validation: { isRequired: true }
    }),
    paymentMethod: (0, import_fields42.select)({
      type: "string",
      options: [
        { label: "Credit Card", value: "credit_card" },
        { label: "Debit Card", value: "debit_card" },
        { label: "Cash", value: "cash" },
        { label: "Gift Card", value: "gift_card" },
        { label: "PayPal", value: "paypal" },
        { label: "Apple Pay", value: "apple_pay" },
        { label: "Google Pay", value: "google_pay" }
      ],
      defaultValue: "credit_card"
    }),
    paymentProvider: (0, import_fields42.relationship)({
      ref: "PaymentProvider.payments",
      ui: {
        displayMode: "select",
        description: "Optional provider backing this payment"
      }
    }),
    providerPaymentId: (0, import_fields42.text)({
      ui: {
        description: "Provider payment identifier (Stripe/PayPal/etc.)"
      }
    }),
    // Card details (last 4 digits for reference)
    cardLast4: (0, import_fields42.text)({
      ui: {
        description: "Last 4 digits of card"
      }
    }),
    cardBrand: (0, import_fields42.text)({
      ui: {
        description: "Card brand (visa, mastercard, etc.)"
      }
    }),
    // Tip handling
    tipAmount: (0, import_fields42.integer)({
      defaultValue: 0,
      ui: {
        description: "Tip amount included in payment in cents"
      }
    }),
    // Split payment support
    isSplitPayment: (0, import_fields42.checkbox)({
      defaultValue: false,
      ui: {
        description: "Whether this payment is part of a split bill"
      }
    }),
    splitPaymentIndex: (0, import_fields42.integer)({
      ui: {
        description: "Index of this payment in split (1, 2, 3, etc.)"
      }
    }),
    splitTotal: (0, import_fields42.integer)({
      ui: {
        description: "Total number of split payments for this order"
      }
    }),
    processedAt: (0, import_fields42.timestamp)({
      ui: {
        description: "When payment was successfully processed"
      }
    }),
    // Metadata for errors or additional info
    errorMessage: (0, import_fields42.text)({
      ui: {
        description: "Error message if payment failed"
      }
    }),
    notes: (0, import_fields42.text)({
      ui: {
        displayMode: "textarea",
        description: "Internal notes about this payment"
      }
    }),
    // Relationships
    order: (0, import_fields42.relationship)({
      ref: "ClientInvoice.payments",
      ui: {
        displayMode: "select"
      }
    }),
    paymentCollection: (0, import_fields42.relationship)({
      ref: "PaymentCollection.payments",
      ui: {
        displayMode: "select",
        description: "Payment collection this payment belongs to"
      }
    }),
    processedBy: (0, import_fields42.relationship)({
      ref: "User.processedPayments",
      ui: {
        displayMode: "select",
        description: "Staff member who processed payment"
      }
    }),
    ...trackingFields
  }
});

// features/keystone/models/Refund.ts
var import_core43 = require("@keystone-6/core");
var import_fields43 = require("@keystone-6/core/fields");
init_access();
var Refund = (0, import_core43.list)({
  access: {
    operation: {
      query: ({ session }) => permissions.canReadPayments({ session }) || permissions.canManagePayments({ session }),
      create: () => false,
      update: () => false,
      delete: () => false
    }
  },
  // The idempotency key is an internal retry guard; staff see the refund, not the key.
  ui: { listView: { initialColumns: ["amountShown", "status", "reason", "order", "createdAt"] } },
  fields: {
    idempotencyKey: (0, import_fields43.text)({ validation: { isRequired: true }, isIndexed: "unique" }),
    amount: (0, import_fields43.integer)({ label: "Amount in cents", validation: { isRequired: true, min: 1 } }),
    amountShown: moneyShown("amount"),
    currencyCode: (0, import_fields43.text)({ validation: { isRequired: true } }),
    status: (0, import_fields43.select)({
      type: "string",
      options: [
        { label: "Processing", value: "processing" },
        { label: "Succeeded", value: "succeeded" },
        { label: "Failed", value: "failed" },
        { label: "Unknown", value: "unknown" }
      ],
      defaultValue: "processing",
      validation: { isRequired: true }
    }),
    reason: (0, import_fields43.text)({ validation: { isRequired: true }, ui: { displayMode: "textarea" } }),
    providerRefundId: (0, import_fields43.text)(),
    providerData: (0, import_fields43.json)(),
    processedAt: (0, import_fields43.timestamp)(),
    payment: (0, import_fields43.relationship)({ ref: "Payment.refunds" }),
    order: (0, import_fields43.relationship)({ ref: "ClientInvoice.refunds" }),
    requestedBy: (0, import_fields43.relationship)({ ref: "User.requestedRefunds" }),
    approvedBy: (0, import_fields43.relationship)({ ref: "User.approvedRefunds" }),
    ...trackingFields
  }
});

// features/keystone/models/PaymentWebhookEvent.ts
var import_core44 = require("@keystone-6/core");
var import_fields44 = require("@keystone-6/core/fields");
init_access();
var PaymentWebhookEvent = (0, import_core44.list)({
  access: {
    operation: {
      query: permissions.canManagePayments,
      create: () => false,
      update: () => false,
      delete: () => false
    }
  },
  fields: {
    eventKey: (0, import_fields44.text)({ validation: { isRequired: true }, isIndexed: "unique" }),
    providerCode: (0, import_fields44.text)({ validation: { isRequired: true }, isIndexed: true }),
    providerEventId: (0, import_fields44.text)({ isIndexed: true }),
    eventType: (0, import_fields44.text)({ isIndexed: true }),
    status: (0, import_fields44.select)({
      type: "string",
      options: [
        { label: "Received", value: "received" },
        { label: "Processed", value: "processed" },
        { label: "Ignored", value: "ignored" },
        { label: "Failed", value: "failed" }
      ],
      defaultValue: "received"
    }),
    payload: (0, import_fields44.json)(),
    rawBody: (0, import_fields44.text)({ ui: { displayMode: "textarea" } }),
    error: (0, import_fields44.text)({ ui: { displayMode: "textarea" } }),
    attempts: (0, import_fields44.integer)({ defaultValue: 0 }),
    receivedAt: (0, import_fields44.timestamp)({ defaultValue: { kind: "now" }, isIndexed: true }),
    processedAt: (0, import_fields44.timestamp)(),
    payment: (0, import_fields44.relationship)({ ref: "Payment.webhookEvents" }),
    ...trackingFields
  }
});

// features/keystone/models/IdempotencyKey.ts
var import_core45 = require("@keystone-6/core");
var import_fields45 = require("@keystone-6/core/fields");
var IdempotencyKey = (0, import_core45.list)({
  access: {
    operation: {
      query: () => false,
      create: () => false,
      update: () => false,
      delete: () => false
    }
  },
  ui: { isHidden: true },
  fields: {
    idempotencyKey: (0, import_fields45.text)({
      isIndexed: "unique",
      validation: { isRequired: true }
    }),
    requestMethod: (0, import_fields45.text)({ validation: { isRequired: true } }),
    requestParams: (0, import_fields45.json)(),
    requestPath: (0, import_fields45.text)({ validation: { isRequired: true } }),
    responseCode: (0, import_fields45.integer)(),
    responseBody: (0, import_fields45.json)(),
    recoveryPoint: (0, import_fields45.text)({
      defaultValue: "started",
      validation: { isRequired: true }
    }),
    lockedAt: (0, import_fields45.timestamp)(),
    ...trackingFields
  }
});

// features/keystone/models/ManagerApproval.ts
var import_core46 = require("@keystone-6/core");
var import_fields46 = require("@keystone-6/core/fields");
init_access();
var ManagerApproval = (0, import_core46.list)({
  access: {
    operation: {
      query: ({ session }) => permissions.canIssueRefunds({ session }) || permissions.canManageCommissions({ session }) || permissions.canManageSettings({ session }),
      create: () => false,
      update: () => false,
      delete: () => false
    }
  },
  fields: {
    actionType: (0, import_fields46.select)({
      type: "enum",
      options: [
        { label: "Refund payment", value: "refund_payment" },
        { label: "Commission over-payment", value: "commission_overpayment" },
        { label: "Commission write-off", value: "commission_writeoff" }
      ],
      validation: { isRequired: true },
      isIndexed: true
    }),
    targetId: (0, import_fields46.text)({ validation: { isRequired: true }, isIndexed: true }),
    amountCents: (0, import_fields46.integer)(),
    reason: (0, import_fields46.text)({ validation: { isRequired: true }, ui: { displayMode: "textarea" } }),
    requestFingerprint: (0, import_fields46.text)({ validation: { isRequired: true } }),
    requestPayload: (0, import_fields46.json)(),
    status: (0, import_fields46.select)({
      type: "enum",
      options: [
        { label: "Requested", value: "requested" },
        { label: "Approved", value: "approved" },
        { label: "Rejected", value: "rejected" },
        { label: "Consumed", value: "consumed" }
      ],
      defaultValue: "requested",
      validation: { isRequired: true },
      isIndexed: true,
      access: { create: () => false, update: () => false }
    }),
    requestedAt: (0, import_fields46.timestamp)({ defaultValue: { kind: "now" }, isIndexed: true }),
    decidedAt: (0, import_fields46.timestamp)(),
    consumedAt: (0, import_fields46.timestamp)(),
    expiresAt: (0, import_fields46.timestamp)({ validation: { isRequired: true }, isIndexed: true }),
    consumedEntityType: (0, import_fields46.text)(),
    consumedEntityId: (0, import_fields46.text)(),
    requestedBy: (0, import_fields46.relationship)({ ref: "User.requestedApprovals" }),
    approvedBy: (0, import_fields46.relationship)({ ref: "User.approvedApprovals" }),
    ...trackingFields
  }
});

// features/keystone/models/index.ts
var rawModels = {
  User,
  Role,
  OAuthApp,
  OAuthToken,
  Client,
  Traveler,
  Inquiry,
  Destination,
  Trip,
  Journey,
  JourneyDeparture,
  Subscriber,
  Proposal,
  ProposalOption,
  ProposalItem,
  TripComponent,
  ItineraryDay,
  ItineraryItem,
  Supplier,
  SupplierContact,
  ClientInvoice,
  ClientInvoiceLine,
  TripParty,
  TripRoom,
  InsuranceOffer,
  PaymentSchedule,
  ClientFundsEntry,
  SupplierPayment,
  CommissionReceipt,
  CommissionAllocation,
  AdvisorCommissionLedger,
  Document,
  Task,
  AgencySettings,
  AuditEvent,
  PaymentProvider,
  PaymentCollection,
  PaymentSession,
  Payment,
  Refund,
  PaymentWebhookEvent,
  IdempotencyKey,
  ManagerApproval
};
var models = Object.fromEntries(Object.entries(rawModels).map(([key, config3]) => {
  const operationQuery = config3?.access?.operation?.query;
  const filterQuery = config3?.access?.filter?.query;
  if (typeof operationQuery !== "function" && typeof filterQuery !== "function") return [key, config3];
  const existing = config3?.ui?.isHidden;
  const isHidden = (args) => {
    if (existing === true || typeof existing === "function" && existing(args)) return true;
    if (typeof operationQuery === "function" && !operationQuery(args)) return true;
    return typeof filterQuery === "function" && filterQuery(args) === false;
  };
  return [key, { ...config3, ui: { ...config3.ui ?? {}, isHidden } }];
}));

// features/keystone/index.ts
init_access();
var import_session = require("@keystone-6/core/session");

// features/keystone/mutations/index.ts
var import_schema = require("@graphql-tools/schema");

// features/keystone/mutations/redirectToInit.ts
async function redirectToInit(root, args, context) {
  const userCount = await context.sudo().query.User.count({});
  if (userCount === 0) {
    return true;
  }
  return false;
}
var redirectToInit_default = redirectToInit;

// features/keystone/mutations/storeLogo.ts
var storeLogoTypeDefs = `
  type StoreLogo { logoIcon: String! logoColor: String! }
  extend type Query { storeLogo: StoreLogo! }
`;
async function storeLogo(_root, _args, context) {
  const row = await context.prisma.agencySettings.findFirst({ select: { logoIcon: true, logoColor: true } });
  return { logoIcon: row?.logoIcon || DEFAULT_STORE_LOGO_ICON, logoColor: row?.logoColor || DEFAULT_STORE_LOGO_COLOR };
}

// features/keystone/mutations/onboarding.ts
var import_node_crypto3 = require("node:crypto");
init_access();
init_travel_money();
init_prisma_result();

// features/platform/onboarding/lib/seed.json
var seed_default = {
  agency: {
    name: "Wayfarer & Co.",
    address: "418 Harbor Street, Portland, OR 97201",
    email: "hello@wayfarer.example",
    phone: "+1 503 555 0140",
    defaultPlanningFeeCents: 45e3,
    refundApprovalThresholdCents: 1e5,
    hostAgencySplitBps: 2e3,
    currencyCode: "USD"
  },
  advisors: [
    {
      name: "Maya Okafor",
      email: "maya@wayfarer.example",
      role: "Advisor"
    },
    {
      name: "Theo Lindqvist",
      email: "theo@wayfarer.example",
      role: "Advisor"
    },
    {
      name: "Priya Raman",
      email: "priya@wayfarer.example",
      role: "Advisor"
    }
  ],
  suppliers: [
    {
      name: "Aurelia Hotels & Resorts",
      kind: "hotel",
      defaultCommissionBps: 1200,
      commissionPaymentTermsDays: 30,
      bookingPortalUrl: "",
      iataCliaNotes: "",
      contacts: [
        {
          name: "Aurelia Trade Desk",
          email: "trade@aureliahotelsr.example",
          phone: "",
          title: "Agency support"
        }
      ]
    },
    {
      name: "Cobalt Island Hotels",
      kind: "hotel",
      defaultCommissionBps: 1e3,
      commissionPaymentTermsDays: 30,
      bookingPortalUrl: "",
      iataCliaNotes: "",
      contacts: [
        {
          name: "Cobalt Trade Desk",
          email: "trade@cobaltislandho.example",
          phone: "",
          title: "Agency support"
        }
      ]
    },
    {
      name: "Kyoto Ryokan Collective",
      kind: "hotel",
      defaultCommissionBps: 1100,
      commissionPaymentTermsDays: 30,
      bookingPortalUrl: "",
      iataCliaNotes: "",
      contacts: [
        {
          name: "Kyoto Trade Desk",
          email: "trade@kyotoryokancol.example",
          phone: "",
          title: "Agency support"
        }
      ]
    },
    {
      name: "Marlowe Grand Hotel Group",
      kind: "hotel",
      defaultCommissionBps: 1400,
      commissionPaymentTermsDays: 30,
      bookingPortalUrl: "",
      iataCliaNotes: "",
      contacts: [
        {
          name: "Marlowe Trade Desk",
          email: "trade@marlowegrandho.example",
          phone: "",
          title: "Agency support"
        }
      ]
    },
    {
      name: "Northstar Cruise Line",
      kind: "cruise_line",
      defaultCommissionBps: 1500,
      commissionPaymentTermsDays: 60,
      bookingPortalUrl: "",
      iataCliaNotes: "CLIA member",
      contacts: [
        {
          name: "Northstar Trade Desk",
          email: "trade@northstarcruis.example",
          phone: "",
          title: "Agency support"
        }
      ]
    },
    {
      name: "Meridian River Cruises",
      kind: "cruise_line",
      defaultCommissionBps: 1600,
      commissionPaymentTermsDays: 60,
      bookingPortalUrl: "",
      iataCliaNotes: "CLIA member",
      contacts: [
        {
          name: "Meridian Trade Desk",
          email: "trade@meridianriverc.example",
          phone: "",
          title: "Agency support"
        }
      ]
    },
    {
      name: "Bella Italia DMC",
      kind: "dmc",
      defaultCommissionBps: 1200,
      commissionPaymentTermsDays: 30,
      bookingPortalUrl: "",
      iataCliaNotes: "",
      contacts: [
        {
          name: "Bella Trade Desk",
          email: "trade@bellaitaliadmc.example",
          phone: "",
          title: "Agency support"
        }
      ]
    },
    {
      name: "Nippon Journeys DMC",
      kind: "dmc",
      defaultCommissionBps: 1300,
      commissionPaymentTermsDays: 30,
      bookingPortalUrl: "",
      iataCliaNotes: "",
      contacts: [
        {
          name: "Nippon Trade Desk",
          email: "trade@nipponjourneys.example",
          phone: "",
          title: "Agency support"
        }
      ]
    },
    {
      name: "Pura Vida Costa Rica DMC",
      kind: "dmc",
      defaultCommissionBps: 1200,
      commissionPaymentTermsDays: 30,
      bookingPortalUrl: "",
      iataCliaNotes: "",
      contacts: [
        {
          name: "Pura Trade Desk",
          email: "trade@puravidacostar.example",
          phone: "",
          title: "Agency support"
        }
      ]
    },
    {
      name: "Summit Adventure Tours",
      kind: "tour_operator",
      defaultCommissionBps: 1e3,
      commissionPaymentTermsDays: 30,
      bookingPortalUrl: "",
      iataCliaNotes: "",
      contacts: [
        {
          name: "Summit Trade Desk",
          email: "trade@summitadventur.example",
          phone: "",
          title: "Agency support"
        }
      ]
    },
    {
      name: "Lumen Rail Journeys",
      kind: "tour_operator",
      defaultCommissionBps: 800,
      commissionPaymentTermsDays: 30,
      bookingPortalUrl: "",
      iataCliaNotes: "",
      contacts: [
        {
          name: "Lumen Trade Desk",
          email: "trade@lumenrailjourn.example",
          phone: "",
          title: "Agency support"
        }
      ]
    },
    {
      name: "Atlas Consolidated Air",
      kind: "consolidator",
      defaultCommissionBps: 300,
      commissionPaymentTermsDays: 30,
      bookingPortalUrl: "",
      iataCliaNotes: "",
      contacts: [
        {
          name: "Atlas Trade Desk",
          email: "trade@atlasconsolida.example",
          phone: "",
          title: "Agency support"
        }
      ]
    },
    {
      name: "Skyward Airlines",
      kind: "airline",
      defaultCommissionBps: 0,
      commissionPaymentTermsDays: 0,
      bookingPortalUrl: "",
      iataCliaNotes: "IATA 1AB",
      contacts: [
        {
          name: "Skyward Trade Desk",
          email: "trade@skywardairline.example",
          phone: "",
          title: "Agency support"
        }
      ]
    },
    {
      name: "Safeguard Travel Insurance",
      kind: "insurer",
      defaultCommissionBps: 1500,
      commissionPaymentTermsDays: 30,
      bookingPortalUrl: "",
      iataCliaNotes: "",
      contacts: [
        {
          name: "Safeguard Trade Desk",
          email: "trade@safeguardtrave.example",
          phone: "",
          title: "Agency support"
        }
      ]
    },
    {
      name: "Curbside Private Transfers",
      kind: "transfer",
      defaultCommissionBps: 1e3,
      commissionPaymentTermsDays: 30,
      bookingPortalUrl: "",
      iataCliaNotes: "",
      contacts: [
        {
          name: "Curbside Trade Desk",
          email: "trade@curbsideprivat.example",
          phone: "",
          title: "Agency support"
        }
      ]
    }
  ],
  destinations: [
    {
      name: "Italy",
      slug: "italy",
      country: "IT",
      specialty: "Culinary and culture"
    },
    {
      name: "Japan",
      slug: "japan",
      country: "JP",
      specialty: "Culture and rail"
    },
    {
      name: "Costa Rica",
      slug: "costa-rica",
      country: "CR",
      specialty: "Adventure and wellness"
    },
    {
      name: "Greece",
      slug: "greece",
      country: "GR",
      specialty: "Islands"
    },
    {
      name: "Alaska",
      slug: "alaska",
      country: "US",
      specialty: "Cruise"
    },
    {
      name: "Iceland",
      slug: "iceland",
      country: "IS",
      specialty: "Adventure"
    },
    {
      name: "Portugal",
      slug: "portugal",
      country: "PT",
      specialty: "Wine and coast"
    },
    {
      name: "Peru",
      slug: "peru",
      country: "PE",
      specialty: "Andes and history"
    }
  ],
  clients: [
    {
      name: "Hannah Whitaker",
      email: "hannah.whitaker@mail.example",
      phone: "+1 206 555 0100",
      source: "Referral",
      preferences: "Aisle seats; quiet rooms",
      preferenceTags: [
        "seat"
      ],
      marketingConsent: false,
      loyaltyNumbers: {
        airline: "SK9000"
      }
    },
    {
      name: "Marcus Delgado",
      email: "marcus.delgado@mail.example",
      phone: "+1 206 555 0101",
      source: "Website",
      preferences: "Vegetarian",
      preferenceTags: [
        "dietary"
      ],
      marketingConsent: true,
      loyaltyNumbers: {
        airline: "SK9001"
      }
    },
    {
      name: "Elena Rossi",
      email: "elena.rossi@mail.example",
      phone: "+1 206 555 0102",
      source: "Instagram",
      preferences: "Step-free access",
      preferenceTags: [
        "accessibility"
      ],
      marketingConsent: true,
      loyaltyNumbers: {
        airline: "SK9002"
      }
    },
    {
      name: "Samir Haddad",
      email: "samir.haddad@mail.example",
      phone: "+1 206 555 0103",
      source: "Repeat client",
      preferences: "Late checkout",
      preferenceTags: [
        "room"
      ],
      marketingConsent: false,
      loyaltyNumbers: {
        airline: "SK9003"
      }
    },
    {
      name: "Grace Nakamura",
      email: "grace.nakamura@mail.example",
      phone: "+1 206 555 0104",
      source: "Referral",
      preferences: "Aisle seats; quiet rooms",
      preferenceTags: [
        "seat"
      ],
      marketingConsent: true,
      loyaltyNumbers: {
        airline: "SK9004"
      }
    },
    {
      name: "Jonas Berg",
      email: "jonas.berg@mail.example",
      phone: "+1 206 555 0105",
      source: "Website",
      preferences: "Vegetarian",
      preferenceTags: [
        "dietary"
      ],
      marketingConsent: true,
      loyaltyNumbers: {
        airline: "SK9005"
      }
    },
    {
      name: "Alicia Sutherland",
      email: "alicia.sutherland@mail.example",
      phone: "+1 206 555 0106",
      source: "Instagram",
      preferences: "Step-free access",
      preferenceTags: [
        "accessibility"
      ],
      marketingConsent: false,
      loyaltyNumbers: {
        airline: "SK9006"
      }
    },
    {
      name: "Dmitri Volkov",
      email: "dmitri.volkov@mail.example",
      phone: "+1 206 555 0107",
      source: "Repeat client",
      preferences: "Late checkout",
      preferenceTags: [
        "room"
      ],
      marketingConsent: true,
      loyaltyNumbers: {
        airline: "SK9007"
      }
    },
    {
      name: "Noor Aziz",
      email: "noor.aziz@mail.example",
      phone: "+1 206 555 0108",
      source: "Referral",
      preferences: "Aisle seats; quiet rooms",
      preferenceTags: [
        "seat"
      ],
      marketingConsent: true,
      loyaltyNumbers: {
        airline: "SK9008"
      }
    },
    {
      name: "Caleb Brennan",
      email: "caleb.brennan@mail.example",
      phone: "+1 206 555 0109",
      source: "Website",
      preferences: "Vegetarian",
      preferenceTags: [
        "dietary"
      ],
      marketingConsent: false,
      loyaltyNumbers: {
        airline: "SK9009"
      }
    },
    {
      name: "Freya Larsen",
      email: "freya.larsen@mail.example",
      phone: "+1 206 555 0110",
      source: "Instagram",
      preferences: "Step-free access",
      preferenceTags: [
        "accessibility"
      ],
      marketingConsent: true,
      loyaltyNumbers: {
        airline: "SK9010"
      }
    },
    {
      name: "Ravi Menon",
      email: "ravi.menon@mail.example",
      phone: "+1 206 555 0111",
      source: "Repeat client",
      preferences: "Late checkout",
      preferenceTags: [
        "room"
      ],
      marketingConsent: true,
      loyaltyNumbers: {
        airline: "SK9011"
      }
    },
    {
      name: "Isla Fraser",
      email: "isla.fraser@mail.example",
      phone: "+1 206 555 0112",
      source: "Referral",
      preferences: "Aisle seats; quiet rooms",
      preferenceTags: [
        "seat"
      ],
      marketingConsent: false,
      loyaltyNumbers: {
        airline: "SK9012"
      }
    },
    {
      name: "Tomas Novak",
      email: "tomas.novak@mail.example",
      phone: "+1 206 555 0113",
      source: "Website",
      preferences: "Vegetarian",
      preferenceTags: [
        "dietary"
      ],
      marketingConsent: true,
      loyaltyNumbers: {
        airline: "SK9013"
      }
    },
    {
      name: "Leah Cohen",
      email: "leah.cohen@mail.example",
      phone: "+1 206 555 0114",
      source: "Instagram",
      preferences: "Step-free access",
      preferenceTags: [
        "accessibility"
      ],
      marketingConsent: true,
      loyaltyNumbers: {
        airline: "SK9014"
      }
    },
    {
      name: "Omar Farouk",
      email: "omar.farouk@mail.example",
      phone: "+1 206 555 0115",
      source: "Repeat client",
      preferences: "Late checkout",
      preferenceTags: [
        "room"
      ],
      marketingConsent: false,
      loyaltyNumbers: {
        airline: "SK9015"
      }
    },
    {
      name: "Chloe Dubois",
      email: "chloe.dubois@mail.example",
      phone: "+1 206 555 0116",
      source: "Referral",
      preferences: "Aisle seats; quiet rooms",
      preferenceTags: [
        "seat"
      ],
      marketingConsent: true,
      loyaltyNumbers: {
        airline: "SK9016"
      }
    },
    {
      name: "Mateo Castillo",
      email: "mateo.castillo@mail.example",
      phone: "+1 206 555 0117",
      source: "Website",
      preferences: "Vegetarian",
      preferenceTags: [
        "dietary"
      ],
      marketingConsent: true,
      loyaltyNumbers: {
        airline: "SK9017"
      }
    },
    {
      name: "Sana Qureshi",
      email: "sana.qureshi@mail.example",
      phone: "+1 206 555 0118",
      source: "Instagram",
      preferences: "Step-free access",
      preferenceTags: [
        "accessibility"
      ],
      marketingConsent: false,
      loyaltyNumbers: {
        airline: "SK9018"
      }
    },
    {
      name: "Benji Abbott",
      email: "benji.abbott@mail.example",
      phone: "+1 206 555 0119",
      source: "Repeat client",
      preferences: "Late checkout",
      preferenceTags: [
        "room"
      ],
      marketingConsent: true,
      loyaltyNumbers: {
        airline: "SK9019"
      }
    }
  ],
  inquiries: [
    {
      name: "Rhea Gallagher",
      email: "rhea.gallagher.lead@mail.example",
      phone: "",
      tripType: "honeymoon",
      destinations: "Santorini and Crete",
      travelWindowStartOffset: 120,
      travelWindowEndOffset: 132,
      partySize: 2,
      budgetCents: 6e5,
      status: "new",
      source: "Website",
      advisor: 0
    },
    {
      name: "Victor Ibarra",
      email: "victor.ibarra.lead@mail.example",
      phone: "",
      tripType: "family",
      destinations: "Patagonia",
      travelWindowStartOffset: 140,
      travelWindowEndOffset: 152,
      partySize: 3,
      budgetCents: 75e4,
      status: "new",
      source: "Website",
      advisor: 1
    },
    {
      name: "Amara Obi",
      email: "amara.obi.lead@mail.example",
      phone: "",
      tripType: "group",
      destinations: "Safari in Kenya",
      travelWindowStartOffset: 160,
      travelWindowEndOffset: 172,
      partySize: 4,
      budgetCents: 9e5,
      status: "qualifying",
      source: "Website",
      advisor: 2
    },
    {
      name: "Lena Hoffmann",
      email: "lena.hoffmann.lead@mail.example",
      phone: "",
      tripType: "corporate",
      destinations: "Rhine river cruise",
      travelWindowStartOffset: 180,
      travelWindowEndOffset: 192,
      partySize: 5,
      budgetCents: 105e4,
      status: "qualifying",
      source: "Website",
      advisor: 0
    },
    {
      name: "Jun Park",
      email: "jun.park.lead@mail.example",
      phone: "",
      tripType: "cruise",
      destinations: "Kyoto and Osaka",
      travelWindowStartOffset: 200,
      travelWindowEndOffset: 212,
      partySize: 2,
      budgetCents: 12e5,
      status: "proposal",
      source: "Website",
      advisor: 1
    },
    {
      name: "Sofia Marchetti",
      email: "sofia.marchetti.lead@mail.example",
      phone: "",
      tripType: "adventure",
      destinations: "Amalfi coast",
      travelWindowStartOffset: 220,
      travelWindowEndOffset: 232,
      partySize: 3,
      budgetCents: 135e4,
      status: "lost",
      source: "Website",
      advisor: 2
    }
  ],
  trips: [
    {
      title: "Tuscany honeymoon",
      status: "planning",
      client: "Hannah Whitaker",
      advisor: 0,
      destinations: [
        "Italy"
      ],
      startOffset: 150,
      endOffset: 160,
      planningFeeCents: 45e3,
      travelers: [
        [
          "Hannah",
          "Whitaker"
        ],
        [
          "Daniel",
          "Whitaker"
        ]
      ],
      proposals: [],
      components: [],
      invoices: [],
      receipts: [],
      itinerary: []
    },
    {
      title: "Kyoto and Tokyo family trip",
      status: "proposal_sent",
      client: "Marcus Delgado",
      advisor: 1,
      destinations: [
        "Japan"
      ],
      startOffset: 170,
      endOffset: 184,
      planningFeeCents: 45e3,
      travelers: [
        [
          "Marcus",
          "Delgado"
        ],
        [
          "Inez",
          "Delgado"
        ]
      ],
      proposals: [
        {
          version: 1,
          status: "superseded",
          introNote: "First draft built around Kyoto.",
          options: [
            {
              title: "Option A",
              items: [
                {
                  kind: "hotel",
                  supplier: "Kyoto Ryokan Collective",
                  title: "Kyoto ryokan, 5 nights",
                  sellCents: 48e4,
                  estimatedCommissionBps: 1100,
                  details: ""
                },
                {
                  kind: "tour",
                  supplier: "Nippon Journeys DMC",
                  title: "Private temple day",
                  sellCents: 9e4,
                  estimatedCommissionBps: 1300,
                  details: ""
                }
              ]
            }
          ]
        },
        {
          version: 2,
          status: "sent",
          introNote: "Revised with Tokyo and a rail pass.",
          options: [
            {
              title: "Option A",
              items: [
                {
                  kind: "hotel",
                  supplier: "Kyoto Ryokan Collective",
                  title: "Kyoto ryokan, 5 nights",
                  sellCents: 48e4,
                  estimatedCommissionBps: 1100,
                  details: ""
                },
                {
                  kind: "hotel",
                  supplier: "Marlowe Grand Hotel Group",
                  title: "Tokyo city hotel, 4 nights",
                  sellCents: 36e4,
                  estimatedCommissionBps: 1400,
                  details: ""
                },
                {
                  kind: "tour",
                  supplier: "Lumen Rail Journeys",
                  title: "Rail pass, 7 days",
                  sellCents: 58e3,
                  estimatedCommissionBps: 800,
                  details: ""
                }
              ]
            },
            {
              title: "Option B",
              items: [
                {
                  kind: "hotel",
                  supplier: "Kyoto Ryokan Collective",
                  title: "Kyoto ryokan, 4 nights",
                  sellCents: 384e3,
                  estimatedCommissionBps: 1100,
                  details: ""
                },
                {
                  kind: "hotel",
                  supplier: "Marlowe Grand Hotel Group",
                  title: "Tokyo city hotel, 3 nights",
                  sellCents: 27e4,
                  estimatedCommissionBps: 1400,
                  details: ""
                }
              ]
            },
            {
              title: "Option C",
              items: [
                {
                  kind: "tour",
                  supplier: "Nippon Journeys DMC",
                  title: "Guided Japan highlights, 10 days",
                  sellCents: 98e4,
                  estimatedCommissionBps: 1300,
                  details: ""
                }
              ]
            }
          ]
        }
      ],
      components: [],
      invoices: [],
      receipts: [],
      itinerary: []
    },
    {
      title: "Amalfi coast anniversary",
      status: "accepted",
      client: "Elena Rossi",
      advisor: 2,
      destinations: [
        "Italy"
      ],
      startOffset: 130,
      endOffset: 140,
      planningFeeCents: 45e3,
      travelers: [
        [
          "Elena",
          "Rossi"
        ],
        [
          "Paolo",
          "Rossi"
        ]
      ],
      proposals: [
        {
          version: 1,
          status: "accepted",
          introNote: "Seven nights on the coast.",
          acceptedBy: "Elena Rossi",
          options: [
            {
              title: "Option A",
              items: [
                {
                  kind: "hotel",
                  supplier: "Aurelia Hotels & Resorts",
                  title: "Amalfi cliff hotel, 6 nights",
                  sellCents: 72e4,
                  estimatedCommissionBps: 1200,
                  details: ""
                },
                {
                  kind: "transfer",
                  supplier: "Curbside Private Transfers",
                  title: "Private transfers",
                  sellCents: 42e3,
                  estimatedCommissionBps: 1e3,
                  details: ""
                }
              ]
            }
          ]
        }
      ],
      components: [
        {
          supplier: "Aurelia Hotels & Resorts",
          kind: "hotel",
          title: "Amalfi cliff hotel, 6 nights",
          sellCents: 72e4,
          netCostCents: 61e4,
          paymentModel: "client_pays_supplier",
          bookingStatus: "quoted",
          commissionBps: 1200,
          commissionStatus: "expected",
          startOffset: 130,
          endOffset: 136,
          depositCents: 0,
          depositDueOffset: null,
          finalDueOffset: null,
          supplierPaidCents: 0,
          cancellationPolicy: "Full refund to 60 days before arrival; 50% to 30 days; none after.",
          cancelPenaltySchedule: [
            {
              daysBefore: 60,
              penaltyBps: 0
            },
            {
              daysBefore: 30,
              penaltyBps: 5e3
            },
            {
              daysBefore: 0,
              penaltyBps: 1e4
            }
          ]
        },
        {
          supplier: "Curbside Private Transfers",
          kind: "transfer",
          title: "Private transfers",
          sellCents: 42e3,
          netCostCents: 33e3,
          paymentModel: "agency_collects",
          bookingStatus: "quoted",
          commissionBps: 1e3,
          commissionStatus: "expected",
          startOffset: 130,
          endOffset: 140,
          depositCents: 0,
          depositDueOffset: null,
          finalDueOffset: null,
          supplierPaidCents: 0,
          cancellationPolicy: "Full refund to 60 days before arrival; 50% to 30 days; none after.",
          cancelPenaltySchedule: [
            {
              daysBefore: 60,
              penaltyBps: 0
            },
            {
              daysBefore: 30,
              penaltyBps: 5e3
            },
            {
              daysBefore: 0,
              penaltyBps: 1e4
            }
          ]
        }
      ],
      invoices: [],
      receipts: [],
      itinerary: []
    },
    {
      title: "Costa Rica adventure week",
      status: "booked",
      client: "Samir Haddad",
      advisor: 0,
      destinations: [
        "Costa Rica"
      ],
      startOffset: 90,
      endOffset: 97,
      planningFeeCents: 45e3,
      travelers: [
        [
          "Samir",
          "Haddad"
        ],
        [
          "Layla",
          "Haddad"
        ],
        [
          "Omar",
          "Haddad"
        ]
      ],
      proposals: [
        {
          version: 1,
          status: "accepted",
          introNote: "Volcano, cloud forest and coast.",
          acceptedBy: "Samir Haddad",
          options: [
            {
              title: "Option A",
              items: [
                {
                  kind: "tour",
                  supplier: "Pura Vida Costa Rica DMC",
                  title: "Seven-day guided itinerary",
                  sellCents: 54e4,
                  estimatedCommissionBps: 1200,
                  details: ""
                }
              ]
            }
          ]
        }
      ],
      components: [
        {
          supplier: "Pura Vida Costa Rica DMC",
          kind: "tour",
          title: "Seven-day guided itinerary",
          sellCents: 54e4,
          netCostCents: 45e4,
          paymentModel: "agency_collects",
          bookingStatus: "booked",
          commissionBps: 1200,
          commissionStatus: "expected",
          startOffset: 90,
          endOffset: 97,
          depositCents: 108e3,
          depositDueOffset: -5,
          finalDueOffset: 45,
          supplierPaidCents: 0,
          cancellationPolicy: "Full refund to 60 days before arrival; 50% to 30 days; none after.",
          cancelPenaltySchedule: [
            {
              daysBefore: 60,
              penaltyBps: 0
            },
            {
              daysBefore: 30,
              penaltyBps: 5e3
            },
            {
              daysBefore: 0,
              penaltyBps: 1e4
            }
          ]
        },
        {
          supplier: "Skyward Airlines",
          kind: "flight",
          title: "Return flights, three travellers",
          sellCents: 18e4,
          netCostCents: 172e3,
          paymentModel: "client_pays_supplier",
          bookingStatus: "ticketed",
          commissionBps: 0,
          commissionStatus: "expected",
          startOffset: 90,
          endOffset: 97,
          depositCents: 0,
          depositDueOffset: null,
          finalDueOffset: null,
          supplierPaidCents: 0,
          cancellationPolicy: "Full refund to 60 days before arrival; 50% to 30 days; none after.",
          cancelPenaltySchedule: [
            {
              daysBefore: 60,
              penaltyBps: 0
            },
            {
              daysBefore: 30,
              penaltyBps: 5e3
            },
            {
              daysBefore: 0,
              penaltyBps: 1e4
            }
          ]
        }
      ],
      invoices: [
        {
          lines: [
            [
              "planning_fee",
              "Planning fee",
              45e3
            ],
            [
              "component_deposit",
              "Deposit: Costa Rica itinerary",
              108e3
            ]
          ],
          paidCents: 153e3
        }
      ],
      receipts: [],
      itinerary: []
    },
    {
      title: "Alaska cruise with grandparents",
      status: "final_payment_due",
      client: "Grace Nakamura",
      advisor: 1,
      destinations: [
        "Alaska"
      ],
      startOffset: 35,
      endOffset: 42,
      planningFeeCents: 45e3,
      travelers: [
        [
          "Grace",
          "Nakamura"
        ],
        [
          "Ken",
          "Nakamura"
        ],
        [
          "Yuki",
          "Nakamura"
        ]
      ],
      proposals: [],
      components: [
        {
          supplier: "Northstar Cruise Line",
          kind: "cruise",
          title: "Inside Passage, balcony cabin",
          sellCents: 64e4,
          netCostCents: 54e4,
          paymentModel: "agency_collects",
          bookingStatus: "booked",
          commissionBps: 1500,
          commissionStatus: "expected",
          startOffset: 35,
          endOffset: 42,
          depositCents: 16e4,
          depositDueOffset: -60,
          finalDueOffset: 7,
          supplierPaidCents: 0,
          cancellationPolicy: "Full refund to 60 days before arrival; 50% to 30 days; none after.",
          cancelPenaltySchedule: [
            {
              daysBefore: 60,
              penaltyBps: 0
            },
            {
              daysBefore: 30,
              penaltyBps: 5e3
            },
            {
              daysBefore: 0,
              penaltyBps: 1e4
            }
          ]
        },
        {
          supplier: "Safeguard Travel Insurance",
          kind: "insurance",
          title: "Trip protection",
          sellCents: 38e3,
          netCostCents: 3e4,
          paymentModel: "agency_collects",
          bookingStatus: "booked",
          commissionBps: 1500,
          commissionStatus: "expected",
          startOffset: 35,
          endOffset: 42,
          depositCents: 38e3,
          depositDueOffset: -60,
          finalDueOffset: -60,
          supplierPaidCents: 0,
          cancellationPolicy: "Full refund to 60 days before arrival; 50% to 30 days; none after.",
          cancelPenaltySchedule: [
            {
              daysBefore: 60,
              penaltyBps: 0
            },
            {
              daysBefore: 30,
              penaltyBps: 5e3
            },
            {
              daysBefore: 0,
              penaltyBps: 1e4
            }
          ]
        }
      ],
      invoices: [
        {
          lines: [
            [
              "planning_fee",
              "Planning fee",
              45e3
            ],
            [
              "component_deposit",
              "Deposit: Northstar cruise",
              16e4
            ],
            [
              "insurance",
              "Trip protection",
              38e3
            ]
          ],
          paidCents: 243e3
        },
        {
          lines: [
            [
              "component_final",
              "Final payment: Northstar cruise",
              48e4
            ]
          ],
          paidCents: 0
        }
      ],
      receipts: [],
      itinerary: []
    },
    {
      title: "Iceland ring road",
      status: "paid_in_full",
      client: "Jonas Berg",
      advisor: 2,
      destinations: [
        "Iceland"
      ],
      startOffset: 12,
      endOffset: 22,
      planningFeeCents: 45e3,
      travelers: [
        [
          "Jonas",
          "Berg"
        ],
        [
          "Astrid",
          "Berg"
        ]
      ],
      proposals: [],
      components: [
        {
          supplier: "Summit Adventure Tours",
          kind: "tour",
          title: "Ring road self-drive package",
          sellCents: 46e4,
          netCostCents: 395e3,
          paymentModel: "agency_collects",
          bookingStatus: "booked",
          commissionBps: 1e3,
          commissionStatus: "invoiced",
          startOffset: 12,
          endOffset: 22,
          depositCents: 1e5,
          depositDueOffset: -90,
          finalDueOffset: -20,
          supplierPaidCents: 395e3,
          cancellationPolicy: "Full refund to 60 days before arrival; 50% to 30 days; none after.",
          cancelPenaltySchedule: [
            {
              daysBefore: 60,
              penaltyBps: 0
            },
            {
              daysBefore: 30,
              penaltyBps: 5e3
            },
            {
              daysBefore: 0,
              penaltyBps: 1e4
            }
          ]
        },
        {
          supplier: "Skyward Airlines",
          kind: "flight",
          title: "Return flights",
          sellCents: 16e4,
          netCostCents: 152e3,
          paymentModel: "client_pays_supplier",
          bookingStatus: "ticketed",
          commissionBps: 0,
          commissionStatus: "expected",
          startOffset: 12,
          endOffset: 22,
          depositCents: 0,
          depositDueOffset: null,
          finalDueOffset: null,
          supplierPaidCents: 0,
          cancellationPolicy: "Full refund to 60 days before arrival; 50% to 30 days; none after.",
          cancelPenaltySchedule: [
            {
              daysBefore: 60,
              penaltyBps: 0
            },
            {
              daysBefore: 30,
              penaltyBps: 5e3
            },
            {
              daysBefore: 0,
              penaltyBps: 1e4
            }
          ]
        }
      ],
      invoices: [
        {
          lines: [
            [
              "planning_fee",
              "Planning fee",
              45e3
            ],
            [
              "component_deposit",
              "Deposit: ring road",
              1e5
            ]
          ],
          paidCents: 145e3
        },
        {
          lines: [
            [
              "component_final",
              "Final: ring road",
              36e4
            ]
          ],
          paidCents: 36e4
        }
      ],
      receipts: [],
      itinerary: []
    },
    {
      title: "Lisbon and Douro wine trip",
      status: "traveling",
      client: "Alicia Sutherland",
      advisor: 0,
      destinations: [
        "Portugal"
      ],
      startOffset: -3,
      endOffset: 5,
      planningFeeCents: 45e3,
      travelers: [
        [
          "Alicia",
          "Sutherland"
        ],
        [
          "Grant",
          "Sutherland"
        ]
      ],
      proposals: [],
      components: [
        {
          supplier: "Marlowe Grand Hotel Group",
          kind: "hotel",
          title: "Lisbon riverside hotel, 4 nights",
          sellCents: 42e4,
          netCostCents: 36e4,
          paymentModel: "client_pays_supplier",
          bookingStatus: "booked",
          commissionBps: 1400,
          commissionStatus: "invoiced",
          startOffset: -3,
          endOffset: 1,
          depositCents: 0,
          depositDueOffset: null,
          finalDueOffset: null,
          supplierPaidCents: 0,
          cancellationPolicy: "Full refund to 60 days before arrival; 50% to 30 days; none after.",
          cancelPenaltySchedule: [
            {
              daysBefore: 60,
              penaltyBps: 0
            },
            {
              daysBefore: 30,
              penaltyBps: 5e3
            },
            {
              daysBefore: 0,
              penaltyBps: 1e4
            }
          ]
        },
        {
          supplier: "Meridian River Cruises",
          kind: "cruise",
          title: "Douro river cruise, 4 nights",
          sellCents: 78e4,
          netCostCents: 66e4,
          paymentModel: "agency_collects",
          bookingStatus: "booked",
          commissionBps: 1600,
          commissionStatus: "invoiced",
          startOffset: 1,
          endOffset: 5,
          depositCents: 2e5,
          depositDueOffset: -100,
          finalDueOffset: -30,
          supplierPaidCents: 66e4,
          cancellationPolicy: "Full refund to 60 days before arrival; 50% to 30 days; none after.",
          cancelPenaltySchedule: [
            {
              daysBefore: 60,
              penaltyBps: 0
            },
            {
              daysBefore: 30,
              penaltyBps: 5e3
            },
            {
              daysBefore: 0,
              penaltyBps: 1e4
            }
          ]
        }
      ],
      invoices: [
        {
          lines: [
            [
              "planning_fee",
              "Planning fee",
              45e3
            ],
            [
              "component_deposit",
              "Deposit: Douro cruise",
              2e5
            ],
            [
              "component_final",
              "Final: Douro cruise",
              58e4
            ]
          ],
          paidCents: 825e3
        }
      ],
      receipts: [
        {
          supplier: "Marlowe Grand Hotel Group",
          amountCents: 58800,
          allocations: [
            [
              "Lisbon riverside hotel, 4 nights",
              58800
            ]
          ]
        }
      ],
      itinerary: [
        {
          dayOffset: -3,
          title: "Arrival and transfer",
          items: [
            {
              time: "09:00",
              title: "Breakfast at the hotel",
              location: "Hotel"
            },
            {
              time: "10:30",
              title: "Private transfer",
              location: "Meeting point at the lobby"
            },
            {
              time: "19:30",
              title: "Dinner reservation",
              location: "Chef's table"
            }
          ]
        },
        {
          dayOffset: -2,
          title: "Old town walking tour",
          items: [
            {
              time: "09:00",
              title: "Breakfast at the hotel",
              location: "Hotel"
            },
            {
              time: "10:30",
              title: "Guided walk",
              location: "Meeting point at the lobby"
            },
            {
              time: "19:30",
              title: "Dinner reservation",
              location: "Chef's table"
            }
          ]
        },
        {
          dayOffset: -1,
          title: "Market and cooking class",
          items: [
            {
              time: "09:00",
              title: "Breakfast at the hotel",
              location: "Hotel"
            },
            {
              time: "10:30",
              title: "Cooking class",
              location: "Meeting point at the lobby"
            },
            {
              time: "19:30",
              title: "Dinner reservation",
              location: "Chef's table"
            }
          ]
        },
        {
          dayOffset: 0,
          title: "Coastal day trip",
          items: [
            {
              time: "09:00",
              title: "Breakfast at the hotel",
              location: "Hotel"
            },
            {
              time: "10:30",
              title: "Boat excursion",
              location: "Meeting point at the lobby"
            },
            {
              time: "19:30",
              title: "Dinner reservation",
              location: "Chef's table"
            }
          ]
        },
        {
          dayOffset: 1,
          title: "Free morning, evening tasting",
          items: [
            {
              time: "09:00",
              title: "Breakfast at the hotel",
              location: "Hotel"
            },
            {
              time: "10:30",
              title: "Free time",
              location: "Meeting point at the lobby"
            },
            {
              time: "19:30",
              title: "Dinner reservation",
              location: "Chef's table"
            }
          ]
        },
        {
          dayOffset: 2,
          title: "Museum and gardens",
          items: [
            {
              time: "09:00",
              title: "Breakfast at the hotel",
              location: "Hotel"
            },
            {
              time: "10:30",
              title: "Guided visit",
              location: "Meeting point at the lobby"
            },
            {
              time: "19:30",
              title: "Dinner reservation",
              location: "Chef's table"
            }
          ]
        },
        {
          dayOffset: 3,
          title: "Scenic train",
          items: [
            {
              time: "09:00",
              title: "Breakfast at the hotel",
              location: "Hotel"
            },
            {
              time: "10:30",
              title: "Rail transfer",
              location: "Meeting point at the lobby"
            },
            {
              time: "19:30",
              title: "Dinner reservation",
              location: "Chef's table"
            }
          ]
        },
        {
          dayOffset: 4,
          title: "Departure",
          items: [
            {
              time: "09:00",
              title: "Breakfast at the hotel",
              location: "Hotel"
            },
            {
              time: "10:30",
              title: "Airport transfer",
              location: "Meeting point at the lobby"
            },
            {
              time: "19:30",
              title: "Dinner reservation",
              location: "Chef's table"
            }
          ]
        }
      ]
    },
    {
      title: "Peru and Machu Picchu",
      status: "completed",
      client: "Dmitri Volkov",
      advisor: 1,
      destinations: [
        "Peru"
      ],
      startOffset: -40,
      endOffset: -30,
      planningFeeCents: 45e3,
      travelers: [
        [
          "Dmitri",
          "Volkov"
        ],
        [
          "Anya",
          "Volkov"
        ]
      ],
      proposals: [],
      components: [
        {
          supplier: "Aurelia Hotels & Resorts",
          kind: "hotel",
          title: "Cusco hotel, 5 nights",
          sellCents: 35e4,
          netCostCents: 3e5,
          paymentModel: "client_pays_supplier",
          bookingStatus: "booked",
          commissionBps: 1200,
          commissionStatus: "received",
          startOffset: -40,
          endOffset: -35,
          depositCents: 0,
          depositDueOffset: null,
          finalDueOffset: null,
          supplierPaidCents: 0,
          cancellationPolicy: "Full refund to 60 days before arrival; 50% to 30 days; none after.",
          cancelPenaltySchedule: [
            {
              daysBefore: 60,
              penaltyBps: 0
            },
            {
              daysBefore: 30,
              penaltyBps: 5e3
            },
            {
              daysBefore: 0,
              penaltyBps: 1e4
            }
          ]
        },
        {
          supplier: "Lumen Rail Journeys",
          kind: "rail",
          title: "Machu Picchu rail and entry",
          sellCents: 96e3,
          netCostCents: 8e4,
          paymentModel: "agency_collects",
          bookingStatus: "booked",
          commissionBps: 800,
          commissionStatus: "short_paid",
          startOffset: -36,
          endOffset: -35,
          depositCents: 96e3,
          depositDueOffset: -120,
          finalDueOffset: -120,
          supplierPaidCents: 8e4,
          cancellationPolicy: "Full refund to 60 days before arrival; 50% to 30 days; none after.",
          cancelPenaltySchedule: [
            {
              daysBefore: 60,
              penaltyBps: 0
            },
            {
              daysBefore: 30,
              penaltyBps: 5e3
            },
            {
              daysBefore: 0,
              penaltyBps: 1e4
            }
          ]
        }
      ],
      invoices: [
        {
          lines: [
            [
              "planning_fee",
              "Planning fee",
              45e3
            ],
            [
              "component_deposit",
              "Rail and entry",
              96e3
            ]
          ],
          paidCents: 141e3
        }
      ],
      receipts: [
        {
          supplier: "Aurelia Hotels & Resorts",
          amountCents: 42e3,
          allocations: [
            [
              "Cusco hotel, 5 nights",
              42e3
            ]
          ]
        },
        {
          supplier: "Lumen Rail Journeys",
          amountCents: 5e3,
          allocations: [
            [
              "Machu Picchu rail and entry",
              5e3
            ]
          ]
        }
      ],
      itinerary: [
        {
          dayOffset: -40,
          title: "Arrival and transfer",
          items: [
            {
              time: "09:00",
              title: "Breakfast at the hotel",
              location: "Hotel"
            },
            {
              time: "10:30",
              title: "Private transfer",
              location: "Meeting point at the lobby"
            },
            {
              time: "19:30",
              title: "Dinner reservation",
              location: "Chef's table"
            }
          ]
        },
        {
          dayOffset: -39,
          title: "Old town walking tour",
          items: [
            {
              time: "09:00",
              title: "Breakfast at the hotel",
              location: "Hotel"
            },
            {
              time: "10:30",
              title: "Guided walk",
              location: "Meeting point at the lobby"
            },
            {
              time: "19:30",
              title: "Dinner reservation",
              location: "Chef's table"
            }
          ]
        },
        {
          dayOffset: -38,
          title: "Market and cooking class",
          items: [
            {
              time: "09:00",
              title: "Breakfast at the hotel",
              location: "Hotel"
            },
            {
              time: "10:30",
              title: "Cooking class",
              location: "Meeting point at the lobby"
            },
            {
              time: "19:30",
              title: "Dinner reservation",
              location: "Chef's table"
            }
          ]
        },
        {
          dayOffset: -37,
          title: "Coastal day trip",
          items: [
            {
              time: "09:00",
              title: "Breakfast at the hotel",
              location: "Hotel"
            },
            {
              time: "10:30",
              title: "Boat excursion",
              location: "Meeting point at the lobby"
            },
            {
              time: "19:30",
              title: "Dinner reservation",
              location: "Chef's table"
            }
          ]
        },
        {
          dayOffset: -36,
          title: "Free morning, evening tasting",
          items: [
            {
              time: "09:00",
              title: "Breakfast at the hotel",
              location: "Hotel"
            },
            {
              time: "10:30",
              title: "Free time",
              location: "Meeting point at the lobby"
            },
            {
              time: "19:30",
              title: "Dinner reservation",
              location: "Chef's table"
            }
          ]
        },
        {
          dayOffset: -35,
          title: "Museum and gardens",
          items: [
            {
              time: "09:00",
              title: "Breakfast at the hotel",
              location: "Hotel"
            },
            {
              time: "10:30",
              title: "Guided visit",
              location: "Meeting point at the lobby"
            },
            {
              time: "19:30",
              title: "Dinner reservation",
              location: "Chef's table"
            }
          ]
        },
        {
          dayOffset: -34,
          title: "Scenic train",
          items: [
            {
              time: "09:00",
              title: "Breakfast at the hotel",
              location: "Hotel"
            },
            {
              time: "10:30",
              title: "Rail transfer",
              location: "Meeting point at the lobby"
            },
            {
              time: "19:30",
              title: "Dinner reservation",
              location: "Chef's table"
            }
          ]
        },
        {
          dayOffset: -33,
          title: "Departure",
          items: [
            {
              time: "09:00",
              title: "Breakfast at the hotel",
              location: "Hotel"
            },
            {
              time: "10:30",
              title: "Airport transfer",
              location: "Meeting point at the lobby"
            },
            {
              time: "19:30",
              title: "Dinner reservation",
              location: "Chef's table"
            }
          ]
        }
      ]
    },
    {
      title: "Greek islands",
      status: "cancelled",
      client: "Noor Aziz",
      advisor: 2,
      destinations: [
        "Greece"
      ],
      startOffset: 60,
      endOffset: 68,
      planningFeeCents: 45e3,
      travelers: [
        [
          "Noor",
          "Aziz"
        ]
      ],
      proposals: [],
      components: [
        {
          supplier: "Cobalt Island Hotels",
          kind: "hotel",
          title: "Naxos beach resort, 7 nights",
          sellCents: 56e4,
          netCostCents: 47e4,
          paymentModel: "client_pays_supplier",
          bookingStatus: "cancelled",
          commissionBps: 1e3,
          commissionStatus: "written_off",
          startOffset: 60,
          endOffset: 67,
          depositCents: 0,
          depositDueOffset: null,
          finalDueOffset: null,
          supplierPaidCents: 0,
          cancellationPolicy: "Full refund to 60 days before arrival; 50% to 30 days; none after.",
          cancelPenaltySchedule: [
            {
              daysBefore: 60,
              penaltyBps: 0
            },
            {
              daysBefore: 30,
              penaltyBps: 5e3
            },
            {
              daysBefore: 0,
              penaltyBps: 1e4
            }
          ]
        }
      ],
      invoices: [
        {
          lines: [
            [
              "planning_fee",
              "Planning fee",
              45e3
            ]
          ],
          paidCents: 45e3
        }
      ],
      receipts: [],
      itinerary: []
    }
  ],
  paymentProviders: [
    {
      name: "Stripe",
      code: "pp_stripe",
      adapter: "stripe"
    },
    {
      name: "Manual (check or wire)",
      code: "pp_manual",
      adapter: "manual"
    }
  ],
  managers: [
    {
      name: "Jordan Ellis",
      email: "jordan@wayfarer.example",
      role: "Manager"
    }
  ]
};

// features/keystone/mutations/onboarding.ts
var DAY = 864e5;
var PHASES = ["agency", "advisors", "suppliers", "destinations", "clients", "inquiries", "trips", "providers"];
var MINIMAL = { advisors: 1, suppliers: 1, clients: 1, inquiries: 0, trips: 1 };
var at = (offset) => offset == null ? null : new Date(Date.now() + offset * DAY);
function pick(template) {
  if (template === "full") return seed_default;
  const s = JSON.parse(JSON.stringify(seed_default));
  s.advisors = s.advisors.slice(0, MINIMAL.advisors);
  s.suppliers = s.suppliers.slice(0, MINIMAL.suppliers);
  s.clients = s.clients.slice(0, MINIMAL.clients);
  s.inquiries = [];
  const supplier = s.suppliers[0].name;
  s.trips = [{ title: "First proposal", status: "proposal_sent", client: s.clients[0].name, advisor: 0, destinations: [s.destinations[0].name], startOffset: 150, endOffset: 160, planningFeeCents: s.agency.defaultPlanningFeeCents, travelers: [[s.clients[0].name.split(" ")[0], s.clients[0].name.split(" ").slice(1).join(" ")]], proposals: [{ version: 1, status: "sent", introNote: "", options: [{ title: "Option A", items: [{ kind: "hotel", supplier, title: "Hotel, 5 nights", sellCents: 3e5, estimatedCommissionBps: 1200, details: "" }] }] }], components: [], invoices: [], receipts: [], itinerary: [] }];
  s.destinations = s.destinations.slice(0, 1);
  return s;
}
async function ensureTravelOnboardingPhase(context, { phase, template }) {
  if (!permissions.canManageOnboarding({ session: context.session })) throw new Error("Not authorized");
  if (!PHASES.includes(phase) || !["full", "minimal"].includes(template)) throw new Error("Unknown setup phase");
  const s = pick(template);
  const db = guardKeystonePrismaResults(context.prisma);
  const advisorIds = async () => {
    const users = await db.user.findMany({ where: { email: { in: s.advisors.map((a) => a.email) } } });
    return s.advisors.map((a) => users.find((u) => u.email === a.email)?.id);
  };
  let count = 0;
  if (phase === "agency") {
    const existing = await db.agencySettings.findFirst();
    const a = s.agency;
    const data = { name: a.name, address: a.address, email: a.email, phone: a.phone, defaultPlanningFeeCents: a.defaultPlanningFeeCents, refundApprovalThresholdCents: a.refundApprovalThresholdCents, hostAgencySplitBps: a.hostAgencySplitBps, currencyCode: a.currencyCode };
    const logo = { logoIcon: a.logoIcon || DEFAULT_STORE_LOGO_ICON, logoColor: a.logoColor || DEFAULT_STORE_LOGO_COLOR };
    if (existing) await db.agencySettings.update({ where: { id: existing.id }, data: existing.logoIcon ? data : { ...data, ...logo } });
    else await db.agencySettings.create({ data: { ...data, ...logo } });
    count = 1;
  }
  if (phase === "advisors") {
    const roles = {};
    const perms = { canAccessDashboard: true, canSeeOtherPeople: true, canManageTrips: true, canManageClients: true, canManageSuppliers: true, canManageCommissions: true, canManageDocuments: true, canManageTasks: true, canReadPayments: true, canManagePayments: true };
    let role = await db.role.findFirst({ where: { name: "Advisor" } });
    if (!role) role = await db.role.create({ data: { name: "Advisor", ...perms } });
    roles.Advisor = role.id;
    let manager = await db.role.findFirst({ where: { name: "Manager" } });
    if (!manager) manager = await db.role.create({ data: { name: "Manager", ...perms, canIssueRefunds: true, canManageSettings: true, canReadAudit: true } });
    for (const m of s.managers || []) {
      if (await db.user.findUnique({ where: { email: m.email } })) continue;
      await context.sudo().query.User.createOne({ data: { name: m.name, email: m.email, password: (0, import_node_crypto3.randomBytes)(24).toString("base64url"), role: { connect: { id: manager.id } }, onboardingStatus: "dismissed" }, query: "id" });
      count++;
    }
    const customer = await db.role.findFirst({ where: { name: "Customer" } });
    if (!customer) await db.role.create({ data: { name: "Customer" } });
    for (const a of s.advisors) {
      if (await db.user.findUnique({ where: { email: a.email } })) continue;
      await context.sudo().query.User.createOne({ data: { name: a.name, email: a.email, password: (0, import_node_crypto3.randomBytes)(24).toString("base64url"), role: { connect: { id: role.id } }, onboardingStatus: "dismissed" }, query: "id" });
      count++;
    }
  }
  if (phase === "suppliers") {
    for (const sp of s.suppliers) {
      let row = await db.supplier.findFirst({ where: { name: sp.name } });
      if (!row) row = await db.supplier.create({ data: { name: sp.name, kind: sp.kind, defaultCommissionBps: sp.defaultCommissionBps, commissionPaymentTermsDays: sp.commissionPaymentTermsDays, bookingPortalUrl: sp.bookingPortalUrl, iataCliaNotes: sp.iataCliaNotes } });
      for (const c of sp.contacts) if (!await db.supplierContact.findFirst({ where: { supplierId: row.id, email: c.email } })) await db.supplierContact.create({ data: { ...c, supplierId: row.id } });
      count++;
    }
  }
  if (phase === "destinations") {
    for (const d of s.destinations) {
      if (!await db.destination.findFirst({ where: { slug: d.slug } })) await db.destination.create({ data: d });
      count++;
    }
  }
  if (phase === "clients") {
    for (const c of s.clients) {
      if (!await db.client.findFirst({ where: { email: c.email } })) await db.client.create({ data: c });
      count++;
    }
  }
  if (phase === "inquiries") {
    const ids = await advisorIds();
    for (const i of s.inquiries) {
      if (await db.inquiry.findFirst({ where: { email: i.email } })) continue;
      await db.inquiry.create({ data: { name: i.name, email: i.email, phone: i.phone, tripType: i.tripType, destinations: i.destinations, travelWindowStart: at(i.travelWindowStartOffset), travelWindowEnd: at(i.travelWindowEndOffset), partySize: i.partySize, budgetCents: i.budgetCents, status: i.status, source: i.source, assignedAdvisorId: ids[i.advisor] || null } });
      count++;
    }
  }
  if (phase === "trips") {
    const ids = await advisorIds();
    for (const t of s.trips) {
      if (await db.$transaction((tx) => seedTrip(tx, s, t, ids), { timeout: 6e4 })) count++;
    }
  }
  if (phase === "providers") {
    for (const p2 of s.paymentProviders) {
      if (await db.paymentProvider.findUnique({ where: { code: p2.code } })) continue;
      await db.paymentProvider.create({ data: { name: p2.name, code: p2.code, isInstalled: true, createPaymentFunction: p2.adapter, capturePaymentFunction: p2.adapter, refundPaymentFunction: p2.adapter, getPaymentStatusFunction: p2.adapter, generatePaymentLinkFunction: p2.adapter, handleWebhookFunction: p2.adapter } });
      count++;
    }
  }
  return { phase, count };
}
async function seedTrip(db, s, t, advisorIds) {
  const client = await db.client.findFirst({ where: { name: t.client } });
  if (!client) throw new Error(`Missing client ${t.client}`);
  if (await db.trip.findFirst({ where: { title: t.title, clientId: client.id } })) return false;
  const advisorId = advisorIds[t.advisor] || advisorIds[0] || null;
  const destinations = await db.destination.findMany({ where: { name: { in: t.destinations } } });
  const trip2 = await db.trip.create({ data: { tripNumber: `TR-${(0, import_node_crypto3.randomBytes)(8).toString("hex").toUpperCase()}`, title: t.title, status: t.status, clientId: client.id, advisorId, startDate: at(t.startOffset), endDate: at(t.endOffset), planningFeeCents: t.planningFeeCents, currencyCode: "USD", destinations: { connect: destinations.map((d) => ({ id: d.id })) } } });
  const travelers = [];
  for (const [i, [firstName, lastName]] of t.travelers.entries()) travelers.push(await db.traveler.create({ data: { firstName, lastName, clientId: client.id, nationality: "US", passportOnFile: i === 0, passportExpiresAt: at(900 + i * 30), trips: { connect: { id: trip2.id } } } }));
  const supplierId = async (name) => name ? (await db.supplier.findFirst({ where: { name } }))?.id || null : null;
  for (const p2 of t.proposals) {
    const prop = await db.proposal.create({ data: { tripId: trip2.id, version: p2.version, status: p2.status, introNote: p2.introNote, sentAt: p2.status !== "draft" ? /* @__PURE__ */ new Date() : null, acceptedAt: p2.status === "accepted" ? /* @__PURE__ */ new Date() : null, acceptedByName: p2.acceptedBy || "" } });
    for (const [oi, o] of p2.options.entries()) {
      const opt2 = await db.proposalOption.create({ data: { proposalId: prop.id, title: o.title, sort: oi } });
      for (const [ii, it] of o.items.entries()) await db.proposalItem.create({ data: { optionId: opt2.id, kind: it.kind, supplierId: await supplierId(it.supplier), title: it.title, details: it.details, sellCents: it.sellCents, estimatedCommissionBps: it.estimatedCommissionBps, sort: ii, currencyCode: "USD" } });
    }
    if (p2.status === "accepted") {
      const snap = { proposalId: prop.id, version: p2.version, acceptedAt: (/* @__PURE__ */ new Date()).toISOString(), name: p2.acceptedBy };
      await db.proposal.update({ where: { id: prop.id }, data: { acceptedSnapshot: snap, acceptedSnapshotHash: (0, import_node_crypto3.createHash)("sha256").update(JSON.stringify(snap)).digest("hex") } });
    }
  }
  const comps = {};
  for (const c of t.components) {
    const cents14 = commissionCents(c.sellCents, c.commissionBps);
    comps[c.title] = await db.tripComponent.create({ data: { tripId: trip2.id, supplierId: await supplierId(c.supplier), kind: c.kind, title: c.title, startAt: at(c.startOffset), endAt: at(c.endOffset), confirmationNumber: c.bookingStatus === "quoted" ? "" : `CF${(0, import_node_crypto3.randomBytes)(4).toString("hex").toUpperCase()}`, sellCents: c.sellCents, netCostCents: c.netCostCents, paymentModel: c.paymentModel, bookingStatus: c.bookingStatus, depositCents: c.depositCents, depositDueAt: at(c.depositDueOffset), finalDueAt: at(c.finalDueOffset), cancellationPolicy: c.cancellationPolicy, cancelPenaltySchedule: c.cancelPenaltySchedule, commissionBps: c.commissionBps, commissionCents: cents14, commissionStatus: c.commissionStatus, currencyCode: "USD", travelers: { connect: travelers.map((x) => ({ id: x.id })) }, purchaseSnapshot: { title: c.title, sellCents: c.sellCents, netCostCents: c.netCostCents, quantity: 1, feesCents: 0, taxCents: 0, commissionCents: cents14, currencyCode: "USD" } } });
    for (const [kind, amount, due] of [["component_deposit", c.depositCents, c.depositDueOffset], ["component_final", c.sellCents - c.depositCents, c.finalDueOffset]]) {
      if (c.paymentModel !== "agency_collects" || !amount || due == null) continue;
      const key = `${comps[c.title].id}:${kind}`;
      await db.paymentSchedule.create({ data: { scheduleKey: key, tripId: trip2.id, componentId: comps[c.title].id, kind, amountCents: amount, dueAt: at(due), status: t.status === "cancelled" ? "cancelled" : due < 0 ? "paid" : "due", currencyCode: "USD" } });
      await db.task.create({ data: { taskKey: `reminder:${key}`, tripId: trip2.id, assigneeId: advisorId, title: kind === "component_final" ? "Final payment due" : "Deposit due", type: kind === "component_final" ? "final_due" : "deposit_due", dueAt: at(due - 7), status: t.status === "cancelled" ? "cancelled" : due < 0 ? "completed" : "open" } });
    }
    if (c.supplierPaidCents) await db.supplierPayment.create({ data: { componentId: comps[c.title].id, amountCents: c.supplierPaidCents, paidAt: /* @__PURE__ */ new Date(), method: "wire", reference: `WIRE-${(0, import_node_crypto3.randomBytes)(4).toString("hex").toUpperCase()}`, currencyCode: "USD" } });
  }
  let received = 0, supplierPaid = 0;
  for (const inv of t.invoices) {
    const total = inv.lines.reduce((n, l) => n + l[2], 0);
    const status = inv.paidCents >= total ? "paid" : inv.paidCents > 0 ? "partially_paid" : "sent";
    const collection = await db.paymentCollection.create({ data: { amount: total, currencyCode: "USD" } });
    const row = await db.clientInvoice.create({ data: { tripId: trip2.id, number: `INV-${(0, import_node_crypto3.randomBytes)(8).toString("hex").toUpperCase()}`, status, totalCents: total, collectedCents: inv.paidCents, dueAt: /* @__PURE__ */ new Date(), currencyCode: "USD", paymentCollectionId: collection.id } });
    for (const [kind, description, amount] of inv.lines) await db.clientInvoiceLine.create({ data: { invoiceId: row.id, kind, description, amountCents: amount, unitPriceCents: amount, quantity: 1, feesCents: 0, taxCents: 0, currencyCode: "USD", snapshot: { description, amountCents: amount, quantity: 1, feesCents: 0, taxCents: 0, kind } } });
    if (inv.paidCents > 0) {
      const pay = await db.payment.create({ data: { orderId: row.id, paymentCollectionId: collection.id, amount: inv.paidCents, currencyCode: "USD", status: "succeeded", paymentMethod: "credit_card", idempotencyKey: `seed:${row.id}`, processedAt: /* @__PURE__ */ new Date() } });
      await db.clientFundsEntry.create({ data: { tripId: trip2.id, entryType: "receipt", amountCents: inv.paidCents, currencyCode: "USD", reference: pay.id, reason: "", occurredAt: /* @__PURE__ */ new Date(), entryKey: `receipt:${pay.id}` } });
      received += inv.paidCents;
      const fee = inv.lines.find((l) => l[0] === "planning_fee");
      if (fee && status === "paid") await db.clientFundsEntry.create({ data: { tripId: trip2.id, entryType: "transfer_planning_fee", amountCents: fee[2], currencyCode: "USD", reference: row.id, reason: "Planning fee earned", occurredAt: /* @__PURE__ */ new Date(), entryKey: `fee:${row.id}` } });
    }
  }
  for (const c of t.components) if (c.supplierPaidCents) await db.clientFundsEntry.create({ data: { tripId: trip2.id, componentId: comps[c.title].id, entryType: "supplier_payment", amountCents: c.supplierPaidCents, currencyCode: "USD", reference: "supplier payment", reason: "", occurredAt: /* @__PURE__ */ new Date(), entryKey: `sp:${comps[c.title].id}` } });
  for (const r of t.receipts) {
    const sid = await supplierId(r.supplier);
    const receipt = await db.commissionReceipt.create({ data: { supplierId: sid, amountCents: r.amountCents, receivedAt: /* @__PURE__ */ new Date(), reference: `CR-${(0, import_node_crypto3.randomBytes)(4).toString("hex").toUpperCase()}`, currencyCode: "USD" } });
    for (const [title, amount] of r.allocations) {
      const comp = comps[title];
      await db.commissionAllocation.create({ data: { receiptId: receipt.id, componentId: comp.id, amountCents: amount, currencyCode: "USD" } });
      const split = advisorSplit(amount, s.agency.hostAgencySplitBps);
      await db.advisorCommissionLedger.create({ data: { advisorId, componentId: comp.id, entryType: "allocation", amountCents: split.advisorCents, currencyCode: "USD", reference: receipt.id, occurredAt: /* @__PURE__ */ new Date() } });
      if (amount < comp.commissionCents) await db.task.create({ data: { taskKey: `short-paid:${comp.id}`, tripId: trip2.id, assigneeId: advisorId, title: `Commission short-paid: ${title}`, type: "commission_overdue", status: "open", dueAt: /* @__PURE__ */ new Date() } });
    }
  }
  if (t.itinerary.length) {
    for (const d of t.itinerary) {
      const day = await db.itineraryDay.create({ data: { tripId: trip2.id, date: at(d.dayOffset), title: d.title } });
      for (const [i, it] of d.items.entries()) await db.itineraryItem.create({ data: { dayId: day.id, title: it.title, time: it.time, location: it.location, notes: "", sort: i } });
    }
  }
  return true;
}
async function setOnboardingStatus(_root, { status }, context) {
  if (!permissions.canManageOnboarding({ session: context.session })) throw new Error("Not authorized");
  if (!["not_started", "in_progress", "completed", "dismissed"].includes(status)) throw new Error("Invalid status");
  const u = await context.prisma.user.update({ where: { id: context.session.itemId }, data: { onboardingStatus: status } });
  return { id: u.id, onboardingStatus: u.onboardingStatus };
}

// features/keystone/mutations/index.ts
init_managerApproval();
init_travel();

// features/keystone/mutations/journeys.ts
var import_graphql3 = require("graphql");
init_prisma_result();
init_constraint_errors();
init_travel_money();
init_agency_workflow();
init_trip_planning();
init_client_mail();

// features/keystone/lib/journey-booking.ts
init_passport_check();
var DAY4 = 864e5;
var MAX_PARTY = 12;
var HOLD_MINUTES = 120;
var clean2 = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
var realDay = (v, label) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean2(v));
  const d = m ? /* @__PURE__ */ new Date(`${m[1]}-${m[2]}-${m[3]}T12:00:00.000Z`) : null;
  if (!d || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== clean2(v)) throw new Error(`${label} must be a real date`);
  return d;
};
function journeySlug(title) {
  const s = title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70);
  if (!s) throw new Error("Title needs at least one letter or number");
  return s;
}
function parseItinerary(value, days) {
  const rows = String(value ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const i = l.indexOf(":");
    const title = clean2(i > 0 ? l.slice(0, i) : l), details = clean2(i > 0 ? l.slice(i + 1) : "");
    if (title.length > 120) throw new Error("A day title must be 120 characters or fewer");
    if (details.length > 600) throw new Error("A day description must be 600 characters or fewer");
    return { title, details };
  });
  if (rows.length > days) throw new Error(`The plan has ${rows.length} days but the trip is ${days} days long`);
  return rows;
}
function bookingTerms(j, travelers, start, now = /* @__PURE__ */ new Date()) {
  if (!Number.isInteger(travelers) || travelers < 1 || travelers > MAX_PARTY) throw new Error(`Book 1 to ${MAX_PARTY} travelers online`);
  if (!Number.isSafeInteger(j.pricePerTravelerCents) || j.pricePerTravelerCents <= 0) throw new Error("This trip has no price yet");
  const totalCents = j.pricePerTravelerCents * travelers;
  const balanceDueAt = new Date(start.getTime() - (j.balanceDueDays || 0) * DAY4);
  const payInFull = !(j.depositBps > 0 && j.depositBps < 1e4) || balanceDueAt.getTime() <= now.getTime();
  const dueNowCents = payInFull ? totalCents : Math.round(totalCents * j.depositBps / 1e4);
  return { totalCents, dueNowCents, balanceCents: totalCents - dueNowCents, balanceDueAt: payInFull ? null : balanceDueAt, payInFull };
}
function seatsLeft(capacity, bookings, now = /* @__PURE__ */ new Date()) {
  const taken = bookings.filter((b) => b.status !== "cancelled" && (b.paid || now.getTime() - new Date(b.createdAt).getTime() < HOLD_MINUTES * 6e4)).reduce((n, b) => n + b.travelers, 0);
  return Math.max(0, capacity - taken);
}
function parseBookingTravelers(raw, start, now = /* @__PURE__ */ new Date()) {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > MAX_PARTY) throw new Error(`Book 1 to ${MAX_PARTY} travelers online`);
  const out = raw.map((t, i) => {
    const who = `Traveler ${i + 1}`;
    const firstName = clean2(t?.firstName), lastName = clean2(t?.lastName);
    if (!firstName || !lastName || firstName.length > 80 || lastName.length > 80) throw new Error(`${who}: first and last name are required, as on the passport`);
    const dateOfBirth = realDay(t?.dateOfBirth, `${who}: date of birth`);
    if (dateOfBirth.getTime() >= now.getTime() || dateOfBirth.getUTCFullYear() < now.getUTCFullYear() - 120) throw new Error(`${who}: date of birth must be a real date in the past`);
    const nationality = clean2(t?.nationality).toUpperCase();
    if (!/^[A-Z]{2}$/.test(nationality)) throw new Error(`${who}: choose a nationality`);
    let passportExpiresAt = null;
    if (clean2(t?.passportExpiresAt)) {
      try {
        passportExpiresAt = parsePassportExpiry(clean2(t.passportExpiresAt), now);
      } catch (e) {
        throw new Error(`${who}: ${e.message}`);
      }
      if (passportExpiresAt.getTime() <= dateOfBirth.getTime()) throw new Error(`${who}: passport expiry must be after the date of birth`);
    }
    return { firstName, lastName, dateOfBirth, nationality, passportExpiresAt };
  });
  const adult = new Date(start.getTime());
  adult.setUTCFullYear(adult.getUTCFullYear() - 18);
  if (!out.some((t) => t.dateOfBirth.getTime() <= adult.getTime())) throw new Error("At least one traveler must be 18 or older on the departure day");
  return out;
}
function parseBookingContact(input) {
  const name = clean2(input?.name), email = clean2(input?.email).toLowerCase(), phone = clean2(input?.phone);
  if (name.length < 2 || name.length > 120) throw new Error("Your full name is required");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new Error("A valid email is required");
  if (phone.replace(/\D/g, "").length < 7 || phone.length > 40) throw new Error("A phone number is required so the agency can reach you about the trip");
  return { name, email, phone };
}

// features/keystone/mutations/journeys.ts
init_travel();
var DAY5 = 864e5;
var opt = (v, label, max) => {
  const t = String(v ?? "").trim();
  if (t.length > max) throw new Error(`${label} must be ${max} characters or fewer`);
  return t;
};
var whole = (v, label, min, max) => {
  const t = String(v ?? "").trim();
  if (!/^\d{1,4}$/.test(t) || Number(t) < min || Number(t) > max) throw new Error(`${label}: enter a whole number from ${min} to ${max}`);
  return Number(t);
};
var percentBps = (v, label) => {
  const t = String(v ?? "").trim() || "0";
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t) || Number(t) > 100) throw new Error(`${label}: enter a percent from 0 to 100 with at most two decimals`);
  return Math.round(Number(t) * 100);
};
var departureDay = (v) => {
  const t = String(v ?? "").trim();
  const d = /^\d{4}-\d{2}-\d{2}$/.test(t) ? /* @__PURE__ */ new Date(`${t}T12:00:00.000Z`) : null;
  if (!d || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== t) throw new Error("Departure date must be a real date");
  return d;
};
async function placesLeft(tx, dep) {
  const rows = await tx.trip.findMany({ where: { departureId: dep.id }, select: { status: true, createdAt: true, travelers: { select: { id: true } }, invoices: { select: { collectedCents: true } } } });
  return seatsLeft(dep.capacity, rows.map((r) => ({ status: r.status, createdAt: r.createdAt, travelers: r.travelers.length, paid: r.invoices.some((i) => i.collectedCents > 0) })));
}
async function releaseUnpaid(tx, context, departureId) {
  const stale = await tx.trip.findMany({ where: { departureId, status: "accepted", createdAt: { lt: new Date(Date.now() - HOLD_MINUTES * 6e4) }, invoices: { every: { collectedCents: 0 } }, components: { every: { bookingStatus: "quoted" } } }, select: { id: true } });
  for (const t of stale) {
    await lockTransactionKey(tx, `travel-trip:${t.id}`);
    const paid = await tx.clientInvoice.count({ where: { tripId: t.id, collectedCents: { gt: 0 } } });
    if (paid) continue;
    const open = await tx.clientInvoice.findMany({ where: { tripId: t.id, status: { in: ["draft", "sent"] } }, select: { id: true } });
    for (const i of open) {
      await tx.clientInvoice.updateMany({ where: { id: i.id, status: { in: ["draft", "sent"] }, collectedCents: 0 }, data: { status: "void" } });
      await releaseScheduleRows(tx, i.id);
    }
    await tx.paymentSchedule.updateMany({ where: { tripId: t.id, status: "due" }, data: { status: "cancelled" } });
    await tx.task.updateMany({ where: { tripId: t.id, status: "open" }, data: { status: "cancelled" } });
    await tx.tripComponent.updateMany({ where: { tripId: t.id, bookingStatus: "quoted" }, data: { bookingStatus: "cancelled" } });
    const reason = `Not paid within ${HOLD_MINUTES / 60} hours of booking online`;
    await tx.trip.update({ where: { id: t.id }, data: { status: "cancelled", cancelReason: reason, cancelledAt: /* @__PURE__ */ new Date() } });
    await audit(tx, context, "cancel", "Trip", t.id, { status: "accepted" }, { status: "cancelled", reason });
  }
}
var journeyOperators = {
  /** Create or edit a set trip. A new one starts as a draft; nothing shows on the site until it is published. */
  saveJourney: (context, input) => command(context, "saveJourney", input, "canManageTrips", async (tx) => {
    const title = requiredText(input.title, "Title", 3, 120);
    const days = whole(input.days, "Length in days", 1, 120);
    const price = input.pricePerTravelerCents;
    if (!Number.isSafeInteger(price) || price <= 0 || price > 1e8) throw new Error("Price per traveler: enter an amount above zero");
    const pick2 = async (list45, id, label) => {
      if (!id) return null;
      const row2 = await tx[list45].findUnique({ where: { id: String(id) }, select: { id: true } });
      if (!row2) throw new Error(`${label} not found`);
      return row2.id;
    };
    const data = {
      title,
      days,
      pricePerTravelerCents: price,
      summary: opt(input.summary, "Short description", 160).replace(/\s+/g, " "),
      description: opt(input.description, "Description", 4e3),
      included: opt(input.included, "What is included", 2e3),
      cancellationPolicy: opt(input.cancellationPolicy, "Cancellation terms", 2e3),
      itinerary: parseItinerary(input.itinerary, days),
      depositBps: percentBps(input.depositPercent, "Deposit"),
      balanceDueDays: whole(input.balanceDueDays ?? "60", "Balance due (days before departure)", 0, 365),
      commissionBps: percentBps(input.commissionPercent, "Commission"),
      destinationId: await pick2("destination", input.destinationId, "Destination"),
      supplierId: await pick2("supplier", input.supplierId, "Supplier"),
      advisorId: await pick2("user", input.advisorId, "Advisor") || context.session.itemId
    };
    if (!data.cancellationPolicy) throw new Error("Cancellation terms are required: travelers accept them when they book");
    if (input.journeyId) {
      const old = await tx.journey.findUnique({ where: { id: String(input.journeyId) } });
      if (!old) throw new Error("Journey not found");
      const row2 = await tx.journey.update({ where: { id: old.id }, data });
      await audit(tx, context, "edit", "Journey", row2.id, { title: old.title, pricePerTravelerCents: old.pricePerTravelerCents, depositBps: old.depositBps, days: old.days }, { title, pricePerTravelerCents: price, depositBps: data.depositBps, days });
      return { id: row2.id };
    }
    let slug = journeySlug(title);
    for (let n = 2; await tx.journey.findUnique({ where: { slug }, select: { id: true } }); n++) slug = `${journeySlug(title)}-${n}`;
    const settings = await tx.agencySettings.findFirst({ select: { currencyCode: true } });
    const row = await tx.journey.create({ data: { ...data, slug, status: "draft", currencyCode: settings?.currencyCode || "USD" } });
    await audit(tx, context, "create", "Journey", row.id, null, { title, slug, pricePerTravelerCents: price });
    return { id: row.id };
  }),
  /** Publish puts the journey on the site; archive takes it off. Bookings already made are not touched. */
  setJourneyStatus: (context, input) => command(context, "setJourneyStatus", input, "canManageTrips", async (tx) => {
    const j = await tx.journey.findUnique({ where: { id: String(input.journeyId || "") } });
    if (!j) throw new Error("Journey not found");
    const next = String(input.status || "");
    if (!["draft", "published", "archived"].includes(next) || next === j.status) throw new Error("Choose a different status");
    if (next === "published" && !await tx.journeyDeparture.count({ where: { journeyId: j.id, status: "open", startDate: { gt: /* @__PURE__ */ new Date() } } })) throw new Error("Add a departure date that is still ahead before publishing");
    await tx.journey.update({ where: { id: j.id }, data: { status: next } });
    await audit(tx, context, "move", "Journey", j.id, { status: j.status }, { status: next });
    return { id: j.id, status: next };
  }),
  /** Add a dated departure, or change the date or number of places of one. */
  saveDeparture: (context, input) => command(context, "saveDeparture", input, "canManageTrips", async (tx) => {
    const startDate = departureDay(input.startDate), capacity = whole(input.capacity, "Places", 1, 500);
    if (input.departureId) {
      await lockTransactionKey(tx, `journey-departure:${input.departureId}`);
      const d = await tx.journeyDeparture.findUnique({ where: { id: String(input.departureId) } });
      if (!d) throw new Error("Departure not found");
      const live = await tx.trip.findMany({ where: { departureId: d.id, status: { not: "cancelled" } }, select: { travelers: { select: { id: true } } } });
      const booked = live.reduce((n, t) => n + t.travelers.length, 0);
      if (live.length && startDate.getTime() !== new Date(d.startDate).getTime()) throw new Error("This departure has bookings, so its date cannot change. Close it and add a new date instead.");
      if (capacity < booked) throw new Error(`${booked} places are already booked on this departure`);
      await tx.journeyDeparture.update({ where: { id: d.id }, data: { startDate, capacity } });
      await audit(tx, context, "edit", "JourneyDeparture", d.id, { startDate: d.startDate, capacity: d.capacity }, { startDate, capacity });
      return { id: d.id };
    }
    const j = await tx.journey.findUnique({ where: { id: String(input.journeyId || "") }, select: { id: true } });
    if (!j) throw new Error("Journey not found");
    if (startDate.getTime() <= Date.now()) throw new Error("Departure date must be ahead");
    if (await tx.journeyDeparture.findFirst({ where: { journeyId: j.id, startDate }, select: { id: true } })) throw new Error("This journey already has a departure on that date");
    const row = await tx.journeyDeparture.create({ data: { journeyId: j.id, startDate, capacity, status: "open" } });
    await audit(tx, context, "create", "JourneyDeparture", row.id, null, { journeyId: j.id, startDate, capacity });
    return { id: row.id };
  }),
  /** Close stops new bookings on a date; open puts it back on sale. */
  setDepartureStatus: (context, input) => command(context, "setDepartureStatus", input, "canManageTrips", async (tx) => {
    const d = await tx.journeyDeparture.findUnique({ where: { id: String(input.departureId || "") } });
    if (!d) throw new Error("Departure not found");
    const next = String(input.status || "");
    if (!["open", "closed"].includes(next) || next === d.status) throw new Error("Choose a different status");
    await tx.journeyDeparture.update({ where: { id: d.id }, data: { status: next } });
    await audit(tx, context, "move", "JourneyDeparture", d.id, { status: d.status }, { status: next });
    return { id: d.id, status: next };
  })
};
var photoOf = (row) => row?.photo?.url ? row.photo : row?.destination?.photo?.url ? row.destination.photo : null;
async function journeyPhotos(context, ids) {
  const rows = ids.length ? await context.sudo().query.Journey.findMany({ where: { id: { in: ids } }, query: "id photo { url width height } destination { photo { url width height } }" }).catch(() => []) : [];
  return new Map(rows.map((r) => [r.id, photoOf(r)]));
}
var CARD = { id: true, slug: true, title: true, summary: true, days: true, pricePerTravelerCents: true, depositBps: true, currencyCode: true, destination: { select: { name: true, slug: true } } };
var onSale = () => ({ status: "open", startDate: { gt: /* @__PURE__ */ new Date() } });
async function publicJourneys(_root, _args, context) {
  const db = guardKeystonePrismaResults(context.prisma);
  const rows = await db.journey.findMany({ where: { status: "published" }, orderBy: { createdAt: "asc" }, take: 60, select: { ...CARD, departures: { where: onSale(), orderBy: { startDate: "asc" }, take: 1, select: { startDate: true } } } });
  const photos = await journeyPhotos(context, rows.map((r) => r.id));
  return rows.map(({ id, departures, ...r }) => ({ ...r, photo: photos.get(id) || null, nextDeparture: departures[0]?.startDate || null })).sort((a, b) => (a.nextDeparture ? new Date(a.nextDeparture).getTime() : Infinity) - (b.nextDeparture ? new Date(b.nextDeparture).getTime() : Infinity));
}
async function publicJourney(_root, { slug }, context) {
  if (!/^[a-z0-9-]{1,90}$/.test(slug || "")) return null;
  const db = guardKeystonePrismaResults(context.prisma);
  const j = await db.journey.findFirst({ where: { slug, status: "published" }, select: { ...CARD, description: true, included: true, cancellationPolicy: true, itinerary: true, balanceDueDays: true, departures: { where: onSale(), orderBy: { startDate: "asc" }, take: 40, select: { id: true, startDate: true, capacity: true } } } });
  if (!j) return null;
  const { id, departures, ...rest } = j;
  const dates = [];
  for (const d of departures) dates.push({ id: d.id, startDate: d.startDate, endDate: new Date(new Date(d.startDate).getTime() + (j.days - 1) * DAY5), placesLeft: await placesLeft(db, d) });
  return { ...rest, photo: (await journeyPhotos(context, [id])).get(id) || null, departures: dates, maxParty: MAX_PARTY, holdMinutes: HOLD_MINUTES };
}
async function bookJourney(_root, { input }, context) {
  const key = String(input?.idempotencyKey || "");
  let invoiceId = "";
  try {
    if (!/^[A-Za-z0-9-]{20,80}$/.test(key)) throw new Error("Booking key required");
    const token = hash2(`journey-booking:${key}`);
    const db = guardKeystonePrismaResults(context.prisma);
    const depId = String(input.departureId || "");
    const result = await db.$transaction(async (tx) => {
      await lockTransactionKey(tx, `journey-departure:${depId}`);
      const again = await tx.clientInvoice.findFirst({ where: { publicToken: hash2(token) }, select: { number: true, totalCents: true, trip: { select: { tripNumber: true } } } });
      if (again) return { invoiceToken: token, invoiceNumber: again.number, tripNumber: again.trip.tripNumber, dueNowCents: again.totalCents };
      if (input.acceptTerms !== true) throw new Error("Accept the booking and cancellation terms to continue");
      if (!["quote", "declined"].includes(input.insurance)) throw new Error("Choose an answer about travel insurance");
      const contact = parseBookingContact(input.contact);
      const dep = await tx.journeyDeparture.findUnique({ where: { id: depId }, include: { journey: true } });
      const now = /* @__PURE__ */ new Date();
      if (!dep || dep.status !== "open" || dep.journey?.status !== "published" || new Date(dep.startDate).getTime() <= now.getTime()) throw new Error("This departure is no longer on sale");
      const j = dep.journey, start = new Date(dep.startDate);
      await releaseUnpaid(tx, context, dep.id);
      const people = parseBookingTravelers(input.travelers, start, now);
      const left = await placesLeft(tx, dep);
      if (people.length > left) throw new Error(left ? `Only ${left} ${left === 1 ? "place is" : "places are"} left on this departure` : "This departure is sold out");
      const terms = bookingTerms(j, people.length, start, now);
      let client = await tx.client.findFirst({ where: { email: { equals: contact.email, mode: "insensitive" } }, orderBy: { createdAt: "asc" } });
      if (!client) client = await tx.client.create({ data: { name: contact.name, email: contact.email, phone: contact.phone, source: "website", marketingConsent: input.marketingConsent === true } });
      else if (input.marketingConsent === true && !client.marketingConsent) await tx.client.update({ where: { id: client.id }, data: { marketingConsent: true } });
      if (input.marketingConsent === true) await tx.subscriber.upsert({ where: { email: contact.email }, update: {}, create: { email: contact.email, source: "booking" } });
      const t = await tx.trip.create({ data: { tripNumber: code25("TR"), title: j.title, status: "accepted", clientId: client.id, advisorId: j.advisorId, departureId: dep.id, startDate: start, endDate: new Date(start.getTime() + (j.days - 1) * DAY5), planningFeeCents: 0, currencyCode: j.currencyCode, ...j.destinationId ? { destinations: { connect: [{ id: j.destinationId }] } } : {} } });
      const travelerIds = [];
      for (const p2 of people) travelerIds.push((await tx.traveler.create({ data: { firstName: p2.firstName, lastName: p2.lastName, nationality: p2.nationality, dateOfBirth: p2.dateOfBirth, ...p2.passportExpiresAt ? { passportExpiresAt: p2.passportExpiresAt, passportOnFile: true } : {}, clientId: client.id, trips: { connect: { id: t.id } } } })).id);
      const commission = commissionCents(terms.totalCents, j.commissionBps);
      const snapshot = { title: j.title, journeyId: j.id, departureId: dep.id, travelers: people.length, pricePerTravelerCents: j.pricePerTravelerCents, sellCents: terms.totalCents, quantity: people.length, feesCents: 0, taxCents: 0, currencyCode: j.currencyCode, commissionCents: commission, cancellationPolicy: j.cancellationPolicy, included: j.included };
      const comp = await tx.tripComponent.create({ data: { tripId: t.id, supplierId: j.supplierId, kind: "tour", title: `${j.title} \xB7 ${people.length} ${people.length === 1 ? "traveler" : "travelers"}`, startAt: start, endAt: t.endDate, sellCents: terms.totalCents, currencyCode: j.currencyCode, paymentModel: "agency_collects", bookingStatus: "quoted", depositCents: terms.payInFull ? 0 : terms.dueNowCents, depositDueAt: terms.payInFull ? null : now, finalDueAt: terms.payInFull ? now : terms.balanceDueAt, cancellationPolicy: j.cancellationPolicy, commissionBps: j.commissionBps, commissionCents: commission, commissionStatus: "expected", purchaseSnapshot: snapshot, travelers: { connect: travelerIds.map((id) => ({ id })) } } });
      const plan = Array.isArray(j.itinerary) ? j.itinerary : [];
      for (const [n, d] of plan.entries()) {
        const day = await tx.itineraryDay.create({ data: { tripId: t.id, title: String(d?.title || `Day ${n + 1}`).slice(0, 120), date: new Date(start.getTime() + n * DAY5) } });
        if (d?.details) await tx.itineraryItem.create({ data: { dayId: day.id, title: String(d.details).slice(0, 600), sort: 0 } });
      }
      for (const id of travelerIds) await tx.insuranceOffer.create({ data: { tripId: t.id, travelerId: id, decision: input.insurance === "declined" ? "declined" : "offered", waiverNote: input.insurance === "declined" ? `Declined at online checkout by ${contact.name}`.slice(0, 500) : "", recordedAt: now } });
      await syncPaymentSchedule(tx, t);
      const { invoice } = await createInvoice(tx, context, t, [{ description: terms.payInFull ? `${j.title} \xB7 ${people.length} \xD7 full price` : `${j.title} \xB7 deposit (${(j.depositBps / 100).toString()}%) for ${people.length}`, amountCents: terms.dueNowCents, kind: terms.payInFull ? "component_final" : "component_deposit" }], now, token);
      await audit(tx, context, "book_online", "Trip", t.id, null, { journeyId: j.id, departureId: dep.id, componentId: comp.id, travelers: people.length, totalCents: terms.totalCents, dueNowCents: terms.dueNowCents, balanceDueAt: terms.balanceDueAt, termsAccepted: true, termsAcceptedBy: contact.name, cancellationPolicy: j.cancellationPolicy, insurance: input.insurance });
      invoiceId = invoice.id;
      return { invoiceToken: token, invoiceNumber: invoice.number, tripNumber: t.tripNumber, dueNowCents: terms.dueNowCents };
    }, { timeout: 2e4 });
    if (invoiceId) void mailInvoice(context.prisma, invoiceId, result.invoiceToken);
    return result;
  } catch (e) {
    const refusal = constraintRefusal(e);
    if (refusal) throw new import_graphql3.GraphQLError(refusal.message, { extensions: { code: refusal.code } });
    if (e instanceof import_graphql3.GraphQLError) throw e;
    throw refuse(/prisma|invocation|constraint|\bsql\b/i.test(String(e?.message)) ? "The booking could not be saved. Please try again." : String(e?.message || "The booking could not be saved. Please try again."));
  }
}
async function subscribeNewsletter(_root, { email }, context) {
  const mail = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail) || mail.length > 200) throw refuse("A valid email is required");
  await guardKeystonePrismaResults(context.prisma).subscriber.upsert({ where: { email: mail }, update: {}, create: { email: mail, source: "website" } });
  return { ok: true };
}

// features/keystone/mutations/index.ts
var import_graphql4 = require("graphql");
var allOperators = { ...operators, ...journeyOperators };
var GraphQLJSON = new import_graphql4.GraphQLScalarType({ name: "TravelJSON", serialize: (v) => v, parseValue: (v) => v, parseLiteral: function lit(a) {
  switch (a.kind) {
    case import_graphql4.Kind.OBJECT:
      return Object.fromEntries(a.fields.map((f) => [f.name.value, lit(f.value)]));
    case import_graphql4.Kind.LIST:
      return a.values.map(lit);
    case import_graphql4.Kind.INT:
      return Number(a.value);
    case import_graphql4.Kind.FLOAT:
      return Number(a.value);
    case import_graphql4.Kind.NULL:
      return null;
    default:
      return a.value;
  }
} });
var graphql27 = String.raw;
function extendGraphqlSchema(baseSchema) {
  return (0, import_schema.mergeSchemas)({
    schemas: [baseSchema],
    typeDefs: graphql27`
      scalar TravelJSON
      type Query {
        redirectToInit: Boolean
        viewProposal(token:String!): TravelJSON
        viewItinerary(token:String!): TravelJSON
        viewTripPortal(token:String!): TravelJSON
        publicDestinations: TravelJSON
        publicDestination(slug:String!): TravelJSON
        publicAgency: TravelJSON
        viewInvoice(token:String!): TravelJSON
        lookupBooking(email:String!,code:String!): TravelJSON
        publicJourneys: TravelJSON
        publicJourney(slug:String!): TravelJSON
      }
      type Mutation {
        ${Object.keys(allOperators).map((name) => `${name}(input:TravelJSON!): TravelJSON`).join("\n")}
        submitInquiry(input:TravelJSON!): TravelJSON
        bookJourney(input:TravelJSON!): TravelJSON
        subscribeNewsletter(email:String!): TravelJSON
        requestManagerApproval(actionType:String!,targetId:String!,amountCents:Int,reason:String!): TravelJSON
        decideManagerApproval(approvalId:ID!,decision:String!): TravelJSON
        ensureTravelOnboardingPhase(phase:String!,template:String!): TravelJSON
        setOnboardingStatus(status:String!): TravelJSON
        acceptProposal(token:String!,optionId:ID!,name:String!,idempotencyKey:String!): TravelJSON
        payInvoice(token:String!,idempotencyKey:String!): TravelJSON
        confirmInvoicePayment(token:String!,paymentIntentId:String!): TravelJSON
      }
    ` + storeLogoTypeDefs,
    resolvers: {
      TravelJSON: GraphQLJSON,
      Query: { storeLogo, redirectToInit: redirectToInit_default, viewProposal, viewItinerary, viewTripPortal, publicDestinations, publicDestination, publicAgency, viewInvoice, lookupBooking, publicJourneys, publicJourney },
      Mutation: { requestManagerApproval, decideManagerApproval, ensureTravelOnboardingPhase: (_r, a, c) => ensureTravelOnboardingPhase(c, a), setOnboardingStatus, ...Object.fromEntries(Object.entries(allOperators).map(([name, handler]) => [name, (_root, { input }, context) => handler(context, input)])), submitInquiry, acceptProposal, payInvoice, confirmInvoicePayment, bookJourney, subscribeNewsletter }
    }
  });
}

// features/keystone/lib/mail.ts
var import_nodemailer2 = require("nodemailer");
init_email_layout();
function getBaseUrlForEmails() {
  if (process.env.SMTP_STORE_LINK) {
    return process.env.SMTP_STORE_LINK;
  }
  console.warn("SMTP_STORE_LINK not set. Please add SMTP_STORE_LINK to your environment variables for email links to work properly.");
  return "";
}
var transport2 = (0, import_nodemailer2.createTransport)({
  // @ts-ignore
  host: process.env.SMTP_HOST,
  port: process.env.SMTP_PORT,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD
  }
});
function passwordResetEmail({ url }) {
  return emailLayout({
    preheader: "Use this link to choose a new password.",
    title: "Reset your password",
    body: `${emailParagraph("We received a request to reset the password for your account. Use the button below to choose a new one.")}
${emailButton("Reset password", url)}
${emailMuted("If you did not request this, you can safely ignore this email. Your password will not change.")}`
  });
}
async function sendPasswordResetEmail(resetToken, to, baseUrl2) {
  const frontendUrl = baseUrl2 || getBaseUrlForEmails();
  const info = await transport2.sendMail({
    to,
    from: process.env.SMTP_FROM,
    subject: "Your password reset token!",
    html: passwordResetEmail({
      url: `${frontendUrl}/dashboard/reset?token=${resetToken}`
    })
  });
  if (process.env.MAIL_USER?.includes("ethereal.email")) {
    console.log(`\u{1F4E7} Message Sent!  Preview it at ${(0, import_nodemailer2.getTestMessageUrl)(info)}`);
  }
}

// features/keystone/mcp-oauth/session.ts
async function resolveMcpAccessToken(context, token, listKey = "User") {
  try {
    const sudo = context.sudo();
    const record = await sudo.db.OAuthToken.findOne({ where: { token: digestToken(token) } });
    if (!record || record.tokenType !== "access_token" || record.isRevoked !== "false" || !record.userId || !record.expiresAt || new Date(record.expiresAt).getTime() <= Date.now()) {
      return void 0;
    }
    const app = await sudo.db.OAuthApp.findOne({ where: { clientId: record.clientId } });
    if (!app || app.status !== "active") return void 0;
    const mcp = {
      clientId: record.clientId,
      scopes: storedScopes(record.scopes),
      tokenId: String(record.id)
    };
    return { itemId: String(record.userId), listKey, mcp };
  } catch {
    return void 0;
  }
}
function withMcpBearerSessions(strategy, listKey = "User") {
  return {
    ...strategy,
    async get({ context }) {
      const token = bearerToken(context?.req?.headers?.authorization);
      if (isMcpAccessToken(token)) return resolveMcpAccessToken(context, token, listKey);
      return strategy.get({ context });
    }
  };
}

// features/keystone/database-url.ts
var POOL_SIZES = { web: 5, worker: 2 };
var OVERRIDE_ENV = {
  web: "DATABASE_CONNECTION_LIMIT",
  worker: "DATABASE_CONNECTION_LIMIT_WORKER"
};
function pooledDatabaseUrl(url, role = "web") {
  if (!url || !/^postgres(ql)?:\/\//.test(url)) return url;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  if (!parsed.searchParams.has("statement_cache_size")) parsed.searchParams.set("statement_cache_size", "0");
  let options = parsed.searchParams.get("options") ?? "";
  if (!/\bjit\s*=/.test(options)) options = `${options} -c jit=off`.trim();
  if (!/\bidle_session_timeout\s*=/.test(options)) options = `${options} -c idle_session_timeout=60000`.trim();
  parsed.searchParams.set("options", options);
  if (!parsed.searchParams.has("max_idle_connection_lifetime")) parsed.searchParams.set("max_idle_connection_lifetime", "30");
  if (!parsed.searchParams.has("pool_timeout")) parsed.searchParams.set("pool_timeout", "20");
  const override = Number(process.env[OVERRIDE_ENV[role]]);
  if (!parsed.searchParams.has("connection_limit")) parsed.searchParams.set("connection_limit", String(Number.isInteger(override) && override > 0 ? override : POOL_SIZES[role]));
  return parsed.toString();
}

// features/keystone/lib/keystonePrismaErrors.ts
var RAW_METHOD = /^\$(queryRaw|executeRaw|queryRawUnsafe|executeRawUnsafe|queryRawTyped|runCommandRaw)$/;
var clients = /* @__PURE__ */ new WeakMap();
var delegates = /* @__PURE__ */ new WeakMap();
function isKeystonePrismaError(value) {
  return value instanceof Error && value.extensions?.code === "KS_PRISMA_ERROR";
}
function rethrowKeystonePrismaError(value) {
  if (!isKeystonePrismaError(value)) return value;
  const prisma = value.extensions.prisma ?? {};
  throw Object.assign(value, { code: prisma.code, meta: prisma.meta, clientVersion: prisma.clientVersion });
}
function throwing(result) {
  if (!result || typeof result.then !== "function") return rethrowKeystonePrismaError(result);
  const settled = () => result.then(rethrowKeystonePrismaError);
  return new Proxy(result, {
    get(target, key) {
      if (key === "then") return (ok, fail) => settled().then(ok, fail);
      if (key === "catch") return (fail) => settled().catch(fail);
      if (key === "finally") return (done) => settled().finally(done);
      const value = Reflect.get(target, key, target);
      return typeof value === "function" ? value.bind(target) : value;
    }
  });
}
function throwingDelegate(delegate) {
  const cached = delegates.get(delegate);
  if (cached) return cached;
  const wrapped = new Proxy(delegate, {
    get(target, key) {
      const value = Reflect.get(target, key, target);
      return typeof value === "function" ? (...args) => throwing(value.apply(target, args)) : value;
    }
  });
  delegates.set(delegate, wrapped);
  return wrapped;
}
function throwKeystonePrismaErrors(client) {
  const cached = clients.get(client);
  if (cached) return cached;
  const wrapped = new Proxy(client, {
    get(target, key) {
      const value = Reflect.get(target, key, target);
      if (key === "$transaction" && typeof value === "function") {
        return (work, ...options) => {
          if (typeof work === "function") return value.call(target, (tx) => work(throwKeystonePrismaErrors(tx)), ...options);
          return Promise.resolve(value.call(target, work, ...options)).then((results) => Array.isArray(results) ? results.map(rethrowKeystonePrismaError) : results);
        };
      }
      if (key === "$extends" && typeof value === "function") return (...args) => throwKeystonePrismaErrors(value.apply(target, args));
      if (typeof key === "string" && RAW_METHOD.test(key) && typeof value === "function") return (...args) => throwing(value.apply(target, args));
      if (typeof value === "function") return value.bind(target);
      if (typeof key === "string" && !key.startsWith("$") && value && typeof value === "object" && typeof value.findFirst === "function") return throwingDelegate(value);
      return value;
    }
  });
  clients.set(client, wrapped);
  return wrapped;
}

// features/keystone/index.ts
var databaseURL = process.env.DATABASE_URL || "file:./keystone.db";
var sessionConfig = {
  maxAge: 60 * 60 * 24 * 360,
  // How long they stay signed in?
  secret: process.env.SESSION_SECRET || "this secret should only be used in testing"
};
var {
  S3_BUCKET_NAME: bucketName = "keystone-test",
  S3_REGION: region = "ap-southeast-2",
  S3_ACCESS_KEY_ID: accessKeyId = "keystone",
  S3_SECRET_ACCESS_KEY: secretAccessKey = "keystone",
  S3_ENDPOINT: endpoint = "https://sfo3.digitaloceanspaces.com"
} = process.env;
var { withAuth } = (0, import_auth.createAuth)({
  listKey: "User",
  identityField: "email",
  secretField: "password",
  initFirstItem: {
    fields: ["name", "email", "password"],
    itemData: {
      role: {
        create: {
          name: "Admin",
          ...Object.fromEntries(permissionNames.map((name) => [name, true]))
        }
      }
    }
  },
  passwordResetLink: {
    async sendToken(args) {
      await sendPasswordResetEmail(args.token, args.identity);
    }
  },
  sessionData: `
    name
    email
    onboardingStatus
    role {
      id
      name
      ${permissionNames.join("\n")}
    }
  `
});
var keystone_default = withAuth(
  (0, import_core48.config)({
    db: {
      provider: "postgresql",
      url: pooledDatabaseUrl(databaseURL),
      // Keystone returns failed queries as values; this makes them throw so transactions roll back.
      extendPrismaClient: throwKeystonePrismaErrors
    },
    lists: models,
    storage: {
      my_images: {
        kind: "s3",
        type: "image",
        bucketName,
        region,
        accessKeyId,
        secretAccessKey,
        endpoint,
        signed: { expiry: 5e3 },
        forcePathStyle: true
      }
    },
    ui: {
      isAccessAllowed: ({ session }) => session?.data.role?.canAccessDashboard ?? false
    },
    // MCP OAuth bearer tokens resolve to the approving user; everything else is unchanged.
    session: withMcpBearerSessions((0, import_session.statelessSessions)(sessionConfig)),
    graphql: {
      extendGraphqlSchema
    }
  })
);

// keystone.ts
var keystone_default2 = keystone_default;
//# sourceMappingURL=config.js.map
