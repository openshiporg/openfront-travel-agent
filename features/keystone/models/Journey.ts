import { list } from "@keystone-6/core";
import { text, integer, json, relationship, image } from "@keystone-6/core/fields";
import { trackingFields } from "./trackingFields";
import { cents, bps, currency, state, domainAccess } from "./domainFields";

/** A set trip the agency sells as it is: fixed length, a price per traveler and dated departures a visitor can book and pay for online. */
export const Journey = list({
  access: { ...domainAccess("canManageTrips", false) },
  fields: {
    title: text({ validation: { isRequired: true } }),
    slug: text({ isIndexed: "unique", access: { update: () => false } }),
    summary: text(),
    description: text({ ui: { displayMode: "textarea" } }),
    included: text({ ui: { displayMode: "textarea" } }),
    cancellationPolicy: text({ ui: { displayMode: "textarea" } }),
    days: integer({ defaultValue: 7, validation: { min: 1, max: 120 } }),
    // [{ title, details }] in day order; copied onto the trip's day-by-day plan when someone books.
    itinerary: json({ defaultValue: [] }),
    pricePerTravelerCents: cents(),
    // Share of the price taken at booking. 10000 means the whole price is paid at booking.
    depositBps: bps(),
    // The balance is due this many days before departure; a booking made later than that pays in full.
    balanceDueDays: integer({ defaultValue: 60, validation: { min: 0, max: 365 } }),
    commissionBps: bps(),
    photo: image({ storage: "my_images" }),
    destination: relationship({ ref: "Destination.journeys", many: false }),
    supplier: relationship({ ref: "Supplier", many: false }),
    advisor: relationship({ ref: "User", many: false }),
    departures: relationship({ ref: "JourneyDeparture.journey", many: true }),
    status: state(["draft", "published", "archived"]),
    currencyCode: currency(),
    ...trackingFields,
  },
});
