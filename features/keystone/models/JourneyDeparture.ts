import { list } from "@keystone-6/core";
import { integer, timestamp, relationship } from "@keystone-6/core/fields";
import { trackingFields } from "./trackingFields";
import { state, domainAccess } from "./domainFields";

/** One dated departure of a journey with a fixed number of places. Bookings are trips linked to it. */
export const JourneyDeparture = list({
  access: { ...domainAccess("canManageTrips", true) },
  fields: {
    journey: relationship({ ref: "Journey.departures", many: false }),
    startDate: timestamp({ validation: { isRequired: true } }),
    capacity: integer({ defaultValue: 12, validation: { min: 1, max: 500 } }),
    status: state(["open", "closed"]),
    trips: relationship({ ref: "Trip.departure", many: true }),
    ...trackingFields,
  },
});
