import { list, graphql } from "@keystone-6/core";
import { text, integer, json, timestamp, checkbox, relationship, virtual, image } from "@keystone-6/core/fields";
import { trackingFields } from "./trackingFields";
import { storeLogoFields } from "./storeLogoFields";
import { cents, bps, currency, state, code, domainAccess, tripSum } from "./domainFields";
export const AgencySettings = list({
  graphql: {plural:"AgencySettingsRecords"},
  access: {...domainAccess("canManageSettings", false),},
  fields: {
    name: text(),
    address: text(),
    email: text(),
    phone: text(),
    defaultPlanningFeeCents: cents(),
    refundApprovalThresholdCents: integer({defaultValue:50000,validation:{min:0}}),
    hostAgencySplitBps: bps(),
    currencyCode: currency(),
    // What the public site says about the agency. Empty fields are left off the page.
    tagline: text(),
    heroTitle: text(),
    heroText: text({ ui: { displayMode: "textarea" } }),
    heroPhoto: image({ storage: "my_images" }),
    testimonialQuote: text({ ui: { displayMode: "textarea" } }),
    testimonialAuthor: text(),
    testimonialStars: integer({ defaultValue: 0, validation: { min: 0, max: 5 } }),
    testimonialPhoto: image({ storage: "my_images" }),
    // One reason per line, shown as a checklist.
    reasons: text({ ui: { displayMode: "textarea" } }),
    ...storeLogoFields,
    ...trackingFields,
  },
});
