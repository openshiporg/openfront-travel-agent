import { list } from "@keystone-6/core";
import { integer, json, relationship, select, text, timestamp } from "@keystone-6/core/fields";
import { permissions } from "../access";
import { trackingFields } from "./trackingFields";
import { moneyShown } from "./domainFields";

export const Refund = list({
  access: {
    operation: {
      query: ({ session }) => permissions.canReadPayments({ session }) || permissions.canManagePayments({ session }),
      create: () => false,
      update: () => false,
      delete: () => false,
    },
  },
  // The idempotency key is an internal retry guard; staff see the refund, not the key.
  ui: { listView: { initialColumns: ["amountShown", "status", "reason", "order", "createdAt"] } },
  fields: {
    idempotencyKey: text({ validation: { isRequired: true }, isIndexed: "unique" }),
    amount: integer({ label: "Amount in cents", validation: { isRequired: true, min: 1 } }),
    amountShown: moneyShown("amount"),
    currencyCode: text({ validation: { isRequired: true } }),
    status: select({
      type: "string",
      options: [
        { label: "Processing", value: "processing" },
        { label: "Succeeded", value: "succeeded" },
        { label: "Failed", value: "failed" },
        { label: "Unknown", value: "unknown" },
      ],
      defaultValue: "processing",
      validation: { isRequired: true },
    }),
    reason: text({ validation: { isRequired: true }, ui: { displayMode: "textarea" } }),
    providerRefundId: text(),
    providerData: json(),
    processedAt: timestamp(),
    payment: relationship({ ref: "Payment.refunds" }),
    order: relationship({ ref: "ClientInvoice.refunds" }),
    requestedBy: relationship({ ref: "User.requestedRefunds" }),
    approvedBy: relationship({ ref: "User.approvedRefunds" }),
    ...trackingFields,
  },
});
