import { GraphQLError } from 'graphql';
import { guardKeystonePrismaResults } from '../lib/prisma-result';
import { constraintRefusal } from '../lib/constraint-errors';
import { commissionCents } from '../lib/travel-money';
import { requiredText } from '../lib/agency-workflow';
import { syncPaymentSchedule, releaseScheduleRows } from '../lib/trip-planning';
import { mailInvoice } from '../lib/client-mail';
import { bookingTerms, seatsLeft, parseBookingTravelers, parseBookingContact, parseItinerary, journeySlug, HOLD_MINUTES, MAX_PARTY } from '../lib/journey-booking';
import { permissions } from '../access';
import { command, createInvoice, audit, refuse, hash, code, lockTransactionKey } from './travel';

const DAY = 86400000;
const opt = (v: any, label: string, max: number) => { const t = String(v ?? '').trim(); if (t.length > max) throw new Error(`${label} must be ${max} characters or fewer`); return t; };
const whole = (v: any, label: string, min: number, max: number) => { const t = String(v ?? '').trim(); if (!/^\d{1,4}$/.test(t) || Number(t) < min || Number(t) > max) throw new Error(`${label}: enter a whole number from ${min} to ${max}`); return Number(t); };
const percentBps = (v: any, label: string) => { const t = String(v ?? '').trim() || '0'; if (!/^\d{1,3}(\.\d{1,2})?$/.test(t) || Number(t) > 100) throw new Error(`${label}: enter a percent from 0 to 100 with at most two decimals`); return Math.round(Number(t) * 100); };
const departureDay = (v: any) => { const t = String(v ?? '').trim(); const d = /^\d{4}-\d{2}-\d{2}$/.test(t) ? new Date(`${t}T12:00:00.000Z`) : null; if (!d || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== t) throw new Error('Departure date must be a real date'); return d; };

/** Places still on sale on a departure. Call under the departure lock when the answer decides a booking. */
async function placesLeft(tx: any, dep: { id: string; capacity: number }) {
  const rows = await tx.trip.findMany({ where: { departureId: dep.id }, select: { status: true, createdAt: true, travelers: { select: { id: true } }, invoices: { select: { collectedCents: true } } } });
  return seatsLeft(dep.capacity, rows.map((r: any) => ({ status: r.status, createdAt: r.createdAt, travelers: r.travelers.length, paid: r.invoices.some((i: any) => i.collectedCents > 0) })));
}

/** Online bookings nobody paid for within the hold time are cancelled so they stop cluttering the trip list. Nothing was charged on them. */
async function releaseUnpaid(tx: any, context: any, departureId: string) {
  const stale = await tx.trip.findMany({ where: { departureId, status: 'accepted', createdAt: { lt: new Date(Date.now() - HOLD_MINUTES * 60000) }, invoices: { every: { collectedCents: 0 } }, components: { every: { bookingStatus: 'quoted' } } }, select: { id: true } });
  for (const t of stale) {
    await lockTransactionKey(tx, `travel-trip:${t.id}`);
    const paid = await tx.clientInvoice.count({ where: { tripId: t.id, collectedCents: { gt: 0 } } });
    if (paid) continue;
    const open = await tx.clientInvoice.findMany({ where: { tripId: t.id, status: { in: ['draft', 'sent'] } }, select: { id: true } });
    for (const i of open) { await tx.clientInvoice.updateMany({ where: { id: i.id, status: { in: ['draft', 'sent'] }, collectedCents: 0 }, data: { status: 'void' } }); await releaseScheduleRows(tx, i.id); }
    await tx.paymentSchedule.updateMany({ where: { tripId: t.id, status: 'due' }, data: { status: 'cancelled' } });
    await tx.task.updateMany({ where: { tripId: t.id, status: 'open' }, data: { status: 'cancelled' } });
    await tx.tripComponent.updateMany({ where: { tripId: t.id, bookingStatus: 'quoted' }, data: { bookingStatus: 'cancelled' } });
    const reason = `Not paid within ${HOLD_MINUTES / 60} hours of booking online`;
    await tx.trip.update({ where: { id: t.id }, data: { status: 'cancelled', cancelReason: reason, cancelledAt: new Date() } });
    await audit(tx, context, 'cancel', 'Trip', t.id, { status: 'accepted' }, { status: 'cancelled', reason });
  }
}

export const journeyOperators: Record<string, (context: any, input: any) => Promise<any>> = {
  /** Create or edit a set trip. A new one starts as a draft; nothing shows on the site until it is published. */
  saveJourney: (context, input) => command(context, 'saveJourney', input, 'canManageTrips', async (tx) => {
    const title = requiredText(input.title, 'Title', 3, 120);
    const days = whole(input.days, 'Length in days', 1, 120);
    const price = input.pricePerTravelerCents;
    if (!Number.isSafeInteger(price) || price <= 0 || price > 100000000) throw new Error('Price per traveler: enter an amount above zero');
    const pick = async (list: 'destination' | 'supplier' | 'user', id: any, label: string) => { if (!id) return null; const row = await tx[list].findUnique({ where: { id: String(id) }, select: { id: true } }); if (!row) throw new Error(`${label} not found`); return row.id; };
    const data: any = {
      title, days, pricePerTravelerCents: price,
      summary: opt(input.summary, 'Short description', 160).replace(/\s+/g, ' '),
      description: opt(input.description, 'Description', 4000),
      included: opt(input.included, 'What is included', 2000),
      cancellationPolicy: opt(input.cancellationPolicy, 'Cancellation terms', 2000),
      itinerary: parseItinerary(input.itinerary, days),
      depositBps: percentBps(input.depositPercent, 'Deposit'),
      balanceDueDays: whole(input.balanceDueDays ?? '60', 'Balance due (days before departure)', 0, 365),
      commissionBps: percentBps(input.commissionPercent, 'Commission'),
      destinationId: await pick('destination', input.destinationId, 'Destination'),
      supplierId: await pick('supplier', input.supplierId, 'Supplier'),
      advisorId: (await pick('user', input.advisorId, 'Advisor')) || context.session.itemId,
    };
    if (!data.cancellationPolicy) throw new Error('Cancellation terms are required: travelers accept them when they book');
    if (input.journeyId) {
      const old = await tx.journey.findUnique({ where: { id: String(input.journeyId) } }); if (!old) throw new Error('Journey not found');
      const row = await tx.journey.update({ where: { id: old.id }, data });
      await audit(tx, context, 'edit', 'Journey', row.id, { title: old.title, pricePerTravelerCents: old.pricePerTravelerCents, depositBps: old.depositBps, days: old.days }, { title, pricePerTravelerCents: price, depositBps: data.depositBps, days });
      return { id: row.id };
    }
    let slug = journeySlug(title);
    for (let n = 2; await tx.journey.findUnique({ where: { slug }, select: { id: true } }); n++) slug = `${journeySlug(title)}-${n}`;
    const settings = await tx.agencySettings.findFirst({ select: { currencyCode: true } });
    const row = await tx.journey.create({ data: { ...data, slug, status: 'draft', currencyCode: settings?.currencyCode || 'USD' } });
    await audit(tx, context, 'create', 'Journey', row.id, null, { title, slug, pricePerTravelerCents: price });
    return { id: row.id };
  }),
  /** Publish puts the journey on the site; archive takes it off. Bookings already made are not touched. */
  setJourneyStatus: (context, input) => command(context, 'setJourneyStatus', input, 'canManageTrips', async (tx) => {
    const j = await tx.journey.findUnique({ where: { id: String(input.journeyId || '') } }); if (!j) throw new Error('Journey not found');
    const next = String(input.status || ''); if (!['draft', 'published', 'archived'].includes(next) || next === j.status) throw new Error('Choose a different status');
    if (next === 'published' && !(await tx.journeyDeparture.count({ where: { journeyId: j.id, status: 'open', startDate: { gt: new Date() } } }))) throw new Error('Add a departure date that is still ahead before publishing');
    await tx.journey.update({ where: { id: j.id }, data: { status: next } });
    await audit(tx, context, 'move', 'Journey', j.id, { status: j.status }, { status: next });
    return { id: j.id, status: next };
  }),
  /** Add a dated departure, or change the date or number of places of one. */
  saveDeparture: (context, input) => command(context, 'saveDeparture', input, 'canManageTrips', async (tx) => {
    const startDate = departureDay(input.startDate), capacity = whole(input.capacity, 'Places', 1, 500);
    if (input.departureId) {
      await lockTransactionKey(tx, `journey-departure:${input.departureId}`);
      const d = await tx.journeyDeparture.findUnique({ where: { id: String(input.departureId) } }); if (!d) throw new Error('Departure not found');
      const live = await tx.trip.findMany({ where: { departureId: d.id, status: { not: 'cancelled' } }, select: { travelers: { select: { id: true } } } });
      const booked = live.reduce((n: number, t: any) => n + t.travelers.length, 0);
      if (live.length && startDate.getTime() !== new Date(d.startDate).getTime()) throw new Error('This departure has bookings, so its date cannot change. Close it and add a new date instead.');
      if (capacity < booked) throw new Error(`${booked} places are already booked on this departure`);
      await tx.journeyDeparture.update({ where: { id: d.id }, data: { startDate, capacity } });
      await audit(tx, context, 'edit', 'JourneyDeparture', d.id, { startDate: d.startDate, capacity: d.capacity }, { startDate, capacity });
      return { id: d.id };
    }
    const j = await tx.journey.findUnique({ where: { id: String(input.journeyId || '') }, select: { id: true } }); if (!j) throw new Error('Journey not found');
    if (startDate.getTime() <= Date.now()) throw new Error('Departure date must be ahead');
    if (await tx.journeyDeparture.findFirst({ where: { journeyId: j.id, startDate }, select: { id: true } })) throw new Error('This journey already has a departure on that date');
    const row = await tx.journeyDeparture.create({ data: { journeyId: j.id, startDate, capacity, status: 'open' } });
    await audit(tx, context, 'create', 'JourneyDeparture', row.id, null, { journeyId: j.id, startDate, capacity });
    return { id: row.id };
  }),
  /** Close stops new bookings on a date; open puts it back on sale. */
  setDepartureStatus: (context, input) => command(context, 'setDepartureStatus', input, 'canManageTrips', async (tx) => {
    const d = await tx.journeyDeparture.findUnique({ where: { id: String(input.departureId || '') } }); if (!d) throw new Error('Departure not found');
    const next = String(input.status || ''); if (!['open', 'closed'].includes(next) || next === d.status) throw new Error('Choose a different status');
    await tx.journeyDeparture.update({ where: { id: d.id }, data: { status: next } });
    await audit(tx, context, 'move', 'JourneyDeparture', d.id, { status: d.status }, { status: next });
    return { id: d.id, status: next };
  }),
  /**
   * The list a supplier needs to issue the booking: each traveler's passport name, date of birth and nationality.
   * Dates of birth are not readable anywhere else, so every look at this list is written to the audit log.
   */
  departureTravelers: async (context, input) => {
    // Not run through the replay store: that would keep a copy of the dates of birth.
    if (!permissions.canManageTrips({ session: context.session })) throw refuse('Not authorized');
    return guardKeystonePrismaResults(context.prisma as any).$transaction(async (tx: any) => {
    const d = await tx.journeyDeparture.findUnique({ where: { id: String(input.departureId || '') }, select: { id: true, startDate: true, journey: { select: { title: true } }, trips: { where: { status: { not: 'cancelled' } }, orderBy: { createdAt: 'asc' }, select: { tripNumber: true, invoices: { select: { collectedCents: true } }, client: { select: { name: true } }, travelers: { orderBy: { createdAt: 'asc' }, select: { firstName: true, lastName: true, dateOfBirth: true, nationality: true, passportOnFile: true } } } } } });
    if (!d) throw refuse('Departure not found');
    const rows = d.trips.flatMap((t: any) => t.travelers.map((p: any) => ({ tripNumber: t.tripNumber, bookedBy: t.client?.name || '', paid: t.invoices.some((i: any) => i.collectedCents > 0), firstName: p.firstName, lastName: p.lastName, dateOfBirth: p.dateOfBirth ? new Date(p.dateOfBirth).toISOString().slice(0, 10) : '', nationality: p.nationality, passportOnFile: p.passportOnFile })));
    await audit(tx, context, 'view_travelers', 'JourneyDeparture', d.id, null, { travelers: rows.length });
    return { title: d.journey?.title || '', startDate: d.startDate, travelers: rows };
    });
  },
};

const photoOf = (row: any) => row?.photo?.url ? row.photo : row?.destination?.photo?.url ? row.destination.photo : null;
async function journeyPhotos(context: any, ids: string[]) {
  const rows: any[] = ids.length ? await context.sudo().query.Journey.findMany({ where: { id: { in: ids } }, query: 'id photo { url width height } destination { photo { url width height } }' }).catch(() => []) : [];
  return new Map(rows.map((r: any) => [r.id, photoOf(r)]));
}
const CARD = { id: true, slug: true, title: true, summary: true, days: true, pricePerTravelerCents: true, depositBps: true, currencyCode: true, destination: { select: { name: true, slug: true } } };
const onSale = () => ({ status: 'open', startDate: { gt: new Date() } });

/** Set trips on sale, soonest departure first. */
export async function publicJourneys(_root: any, _args: any, context: any) {
  const db = guardKeystonePrismaResults(context.prisma as any);
  const rows = await db.journey.findMany({ where: { status: 'published' }, orderBy: { createdAt: 'asc' }, take: 60, select: { ...CARD, departures: { where: onSale(), orderBy: { startDate: 'asc' }, take: 24, select: { startDate: true } } } });
  const photos = await journeyPhotos(context, rows.map((r: any) => r.id));
  return rows.map(({ id, departures, ...r }: any) => ({ ...r, photo: photos.get(id) || null, nextDeparture: departures[0]?.startDate || null, departureDates: departures.map((d: any) => d.startDate) }))
    .sort((a: any, b: any) => (a.nextDeparture ? new Date(a.nextDeparture).getTime() : Infinity) - (b.nextDeparture ? new Date(b.nextDeparture).getTime() : Infinity));
}

/** One set trip with its dates, places left and the terms a traveler accepts at booking. */
export async function publicJourney(_root: any, { slug }: any, context: any) {
  if (!/^[a-z0-9-]{1,90}$/.test(slug || '')) return null;
  const db = guardKeystonePrismaResults(context.prisma as any);
  const j = await db.journey.findFirst({ where: { slug, status: 'published' }, select: { ...CARD, description: true, included: true, cancellationPolicy: true, itinerary: true, balanceDueDays: true, departures: { where: onSale(), orderBy: { startDate: 'asc' }, take: 40, select: { id: true, startDate: true, capacity: true } } } });
  if (!j) return null;
  const { id, departures, ...rest } = j as any;
  const dates = [];
  for (const d of departures) dates.push({ id: d.id, startDate: d.startDate, endDate: new Date(new Date(d.startDate).getTime() + (j.days - 1) * DAY), placesLeft: await placesLeft(db, d) });
  return { ...rest, photo: (await journeyPhotos(context, [id])).get(id) || null, departures: dates, maxParty: MAX_PARTY, holdMinutes: HOLD_MINUTES };
}

/**
 * A visitor books a set departure: the client, the trip, its travelers, the supplier booking to make, the payment schedule and the
 * first invoice are written together. The places are kept while the invoice is unpaid for the hold time; payment settles through
 * the same invoice path as every other client payment.
 */
export async function bookJourney(_root: any, { input }: any, context: any) {
  const key = String(input?.idempotencyKey || '');
  let invoiceId = '';
  try {
    if (!/^[A-Za-z0-9-]{20,80}$/.test(key)) throw new Error('Booking key required');
    const token = hash(`journey-booking:${key}`);
    const db = guardKeystonePrismaResults(context.prisma as any);
    const depId = String(input.departureId || '');
    const result = await db.$transaction(async (tx: any) => {
      await lockTransactionKey(tx, `journey-departure:${depId}`);
      // The same booking sent twice (a double click, a retry) returns the first booking.
      const again = await tx.clientInvoice.findFirst({ where: { publicToken: hash(token) }, select: { number: true, totalCents: true, trip: { select: { tripNumber: true } } } });
      if (again) return { invoiceToken: token, invoiceNumber: again.number, tripNumber: again.trip.tripNumber, dueNowCents: again.totalCents };
      if (input.acceptTerms !== true) throw new Error('Accept the booking and cancellation terms to continue');
      if (!['quote', 'declined'].includes(input.insurance)) throw new Error('Choose an answer about travel insurance');
      const contact = parseBookingContact(input.contact);
      const dep = await tx.journeyDeparture.findUnique({ where: { id: depId }, include: { journey: true } });
      const now = new Date();
      if (!dep || dep.status !== 'open' || dep.journey?.status !== 'published' || new Date(dep.startDate).getTime() <= now.getTime()) throw new Error('This departure is no longer on sale');
      const j = dep.journey, start = new Date(dep.startDate);
      await releaseUnpaid(tx, context, dep.id);
      const people = parseBookingTravelers(input.travelers, start, now);
      const left = await placesLeft(tx, dep);
      if (people.length > left) throw new Error(left ? `Only ${left} ${left === 1 ? 'place is' : 'places are'} left on this departure` : 'This departure is sold out');
      const terms = bookingTerms(j, people.length, start, now);
      let client = await tx.client.findFirst({ where: { email: { equals: contact.email, mode: 'insensitive' } }, orderBy: { createdAt: 'asc' } });
      if (!client) client = await tx.client.create({ data: { name: contact.name, email: contact.email, phone: contact.phone, source: 'website', marketingConsent: input.marketingConsent === true } });
      else if (input.marketingConsent === true && !client.marketingConsent) await tx.client.update({ where: { id: client.id }, data: { marketingConsent: true } });
      if (input.marketingConsent === true) await tx.subscriber.upsert({ where: { email: contact.email }, update: {}, create: { email: contact.email, source: 'booking' } });
      const t = await tx.trip.create({ data: { tripNumber: code('TR'), title: j.title, status: 'accepted', clientId: client.id, advisorId: j.advisorId, departureId: dep.id, startDate: start, endDate: new Date(start.getTime() + (j.days - 1) * DAY), planningFeeCents: 0, currencyCode: j.currencyCode, ...(j.destinationId ? { destinations: { connect: [{ id: j.destinationId }] } } : {}) } });
      const travelerIds: string[] = [];
      for (const p of people) travelerIds.push((await tx.traveler.create({ data: { firstName: p.firstName, lastName: p.lastName, nationality: p.nationality, dateOfBirth: p.dateOfBirth, ...(p.passportExpiresAt ? { passportExpiresAt: p.passportExpiresAt, passportOnFile: true } : {}), clientId: client.id, trips: { connect: { id: t.id } } } })).id);
      const commission = commissionCents(terms.totalCents, j.commissionBps);
      const snapshot = { title: j.title, journeyId: j.id, departureId: dep.id, travelers: people.length, pricePerTravelerCents: j.pricePerTravelerCents, sellCents: terms.totalCents, quantity: people.length, feesCents: 0, taxCents: 0, currencyCode: j.currencyCode, commissionCents: commission, cancellationPolicy: j.cancellationPolicy, included: j.included };
      const comp = await tx.tripComponent.create({ data: { tripId: t.id, supplierId: j.supplierId, kind: 'tour', title: `${j.title} · ${people.length} ${people.length === 1 ? 'traveler' : 'travelers'}`, startAt: start, endAt: t.endDate, sellCents: terms.totalCents, currencyCode: j.currencyCode, paymentModel: 'agency_collects', bookingStatus: 'quoted', depositCents: terms.payInFull ? 0 : terms.dueNowCents, depositDueAt: terms.payInFull ? null : now, finalDueAt: terms.payInFull ? now : terms.balanceDueAt, cancellationPolicy: j.cancellationPolicy, commissionBps: j.commissionBps, commissionCents: commission, commissionStatus: 'expected', purchaseSnapshot: snapshot, travelers: { connect: travelerIds.map((id) => ({ id })) } } });
      const plan: any[] = Array.isArray(j.itinerary) ? j.itinerary : [];
      for (const [n, d] of plan.entries()) {
        const day = await tx.itineraryDay.create({ data: { tripId: t.id, title: String(d?.title || `Day ${n + 1}`).slice(0, 120), date: new Date(start.getTime() + n * DAY) } });
        if (d?.details) await tx.itineraryItem.create({ data: { dayId: day.id, title: String(d.details).slice(0, 600), sort: 0 } });
      }
      for (const id of travelerIds) await tx.insuranceOffer.create({ data: { tripId: t.id, travelerId: id, decision: input.insurance === 'declined' ? 'declined' : 'offered', waiverNote: input.insurance === 'declined' ? `Declined at online checkout by ${contact.name}`.slice(0, 500) : '', recordedAt: now } });
      await syncPaymentSchedule(tx, t);
      const { invoice } = await createInvoice(tx, context, t, [{ description: terms.payInFull ? `${j.title} · ${people.length} × full price` : `${j.title} · deposit (${(j.depositBps / 100).toString()}%) for ${people.length}`, amountCents: terms.dueNowCents, kind: terms.payInFull ? 'component_final' : 'component_deposit' }], now, token);
      await audit(tx, context, 'book_online', 'Trip', t.id, null, { journeyId: j.id, departureId: dep.id, componentId: comp.id, travelers: people.length, totalCents: terms.totalCents, dueNowCents: terms.dueNowCents, balanceDueAt: terms.balanceDueAt, termsAccepted: true, termsAcceptedBy: contact.name, cancellationPolicy: j.cancellationPolicy, insurance: input.insurance });
      invoiceId = invoice.id;
      return { invoiceToken: token, invoiceNumber: invoice.number, tripNumber: t.tripNumber, dueNowCents: terms.dueNowCents };
    }, { timeout: 20000 });
    if (invoiceId) void mailInvoice(context.prisma, invoiceId, result.invoiceToken);
    return result;
  } catch (e: any) {
    const refusal = constraintRefusal(e);
    if (refusal) throw new GraphQLError(refusal.message, { extensions: { code: refusal.code } });
    if (e instanceof GraphQLError) throw e;
    // Rule violations above are written for the visitor; anything from the database is not shown.
    throw refuse(/prisma|invocation|constraint|\bsql\b/i.test(String(e?.message)) ? 'The booking could not be saved. Please try again.' : String(e?.message || 'The booking could not be saved. Please try again.'));
  }
}

/** Newsletter sign-up from the public site. Signing up twice is not an error. */
export async function subscribeNewsletter(_root: any, { email }: any, context: any) {
  const mail = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail) || mail.length > 200) throw refuse('A valid email is required');
  await guardKeystonePrismaResults(context.prisma as any).subscriber.upsert({ where: { email: mail }, update: {}, create: { email: mail, source: 'website' } });
  return { ok: true };
}
