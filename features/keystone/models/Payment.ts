import { list } from "@keystone-6/core";
import { allOperations } from "@keystone-6/core/access";
import {
  text,
  relationship,
  select,
  timestamp,
  decimal,
  checkbox,
  integer,
  json
} from "@keystone-6/core/fields";

import { isSignedIn, permissions } from "../access";
import { trackingFields } from "./trackingFields";
import { moneyShown } from "./domainFields";

export const Payment = list({
  access: {
    operation: {
      query: ({ session }) =>
        permissions.canReadPayments({ session }) ||
        permissions.canManagePayments({ session }),
      create: () => false,
      update: () => false,
      delete: () => false,
    },
  },
  ui: {
    listView: {
      initialColumns: ["amountShown", "status", "paymentMethod", "order", "createdAt"],
    },
  },
  fields: {
    refunds: relationship({ref:"Refund.payment",many:true}),
    webhookEvents: relationship({ref:"PaymentWebhookEvent.payment",many:true}),
    idempotencyKey: text({ validation: { isRequired: true }, isIndexed: "unique" }),
    reservedAt: timestamp(),
    refundedAmount: integer({ defaultValue: 0, validation: { min: 0 } }),
    amountShown: moneyShown("amount"),
    amount: integer({
      label: "Amount in cents",
      validation: { isRequired: true },
      ui: {
        description: "Payment amount in cents",
      },
    }),

    data: json({
      ui: {
        description: "Payment provider data (clientSecret, paymentIntentId, orderId, etc.)",
      },
    }),

    currencyCode: text({
      defaultValue: "USD",
      ui: { description: "ISO 4217 currency code for this payment" },

    }),

    status: select({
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
        { label: "Partially Refunded", value: "partially_refunded" },
      ],
      defaultValue: "pending",
      validation: { isRequired: true },
    }),

    paymentMethod: select({
      type: "string",
      options: [
        { label: "Credit Card", value: "credit_card" },
        { label: "Debit Card", value: "debit_card" },
        { label: "Cash", value: "cash" },
        { label: "Gift Card", value: "gift_card" },
        { label: "PayPal", value: "paypal" },
        { label: "Apple Pay", value: "apple_pay" },
        { label: "Google Pay", value: "google_pay" },
      ],
      defaultValue: "credit_card",
    }),

    paymentProvider: relationship({
      ref: "PaymentProvider.payments",
      ui: {
        displayMode: "select",
        description: "Optional provider backing this payment",
      },
    }),

    providerPaymentId: text({
      ui: {
        description: "Provider payment identifier (Stripe/PayPal/etc.)",
      },
    }),

    // Card details (last 4 digits for reference)
    cardLast4: text({
      ui: {
        description: "Last 4 digits of card",
      },
    }),

    cardBrand: text({
      ui: {
        description: "Card brand (visa, mastercard, etc.)",
      },
    }),

    // Tip handling
    tipAmount: integer({
      defaultValue: 0,
      ui: {
        description: "Tip amount included in payment in cents",
      },
    }),

    // Split payment support
    isSplitPayment: checkbox({
      defaultValue: false,
      ui: {
        description: "Whether this payment is part of a split bill",
      },
    }),

    splitPaymentIndex: integer({
      ui: {
        description: "Index of this payment in split (1, 2, 3, etc.)",
      },
    }),

    splitTotal: integer({
      ui: {
        description: "Total number of split payments for this order",
      },
    }),

    processedAt: timestamp({
      ui: {
        description: "When payment was successfully processed",
      },
    }),

    // Metadata for errors or additional info
    errorMessage: text({
      ui: {
        description: "Error message if payment failed",
      },
    }),

    notes: text({
      ui: {
        displayMode: "textarea",
        description: "Internal notes about this payment",
      },
    }),

    // Relationships
    order: relationship({
      ref: "ClientInvoice.payments",
      ui: {
        displayMode: "select",
      },
    }),

    paymentCollection: relationship({
      ref: "PaymentCollection.payments",
      ui: {
        displayMode: "select",
        description: "Payment collection this payment belongs to",
      },
    }),

    processedBy: relationship({
      ref: "User.processedPayments",
      ui: {
        displayMode: "select",
        description: "Staff member who processed payment",
      },
    }),
    ...trackingFields,
  },
});
