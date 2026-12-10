import { list } from "@keystone-6/core";
import { text } from "@keystone-6/core/fields";
import { trackingFields } from "./trackingFields";
import { domainAccess } from "./domainFields";

/** Someone who asked on the public site to hear about new trips. Written only by the public sign-up form. */
export const Subscriber = list({
  access: { ...domainAccess("canManageClients", true) },
  fields: {
    email: text({ isIndexed: "unique", validation: { isRequired: true } }),
    source: text(),
    ...trackingFields,
  },
});
