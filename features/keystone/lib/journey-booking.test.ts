import test from 'node:test'
import assert from 'node:assert/strict'
import { bookingTerms, seatsLeft, parseBookingTravelers, parseBookingContact, parseItinerary, itineraryText, journeySlug } from './journey-booking'

const now = new Date('2026-12-10T12:00:00Z')
const start = new Date('2027-05-10T12:00:00Z')
const j = { pricePerTravelerCents: 420000, depositBps: 2500, balanceDueDays: 60 }

test('deposit now, balance due before departure', () => {
  const t = bookingTerms(j, 2, start, now)
  assert.deepEqual([t.totalCents, t.dueNowCents, t.balanceCents, t.payInFull], [840000, 210000, 630000, false])
  assert.equal(t.balanceDueAt?.toISOString().slice(0, 10), '2027-03-11')
})
test('whole price when no deposit is set or the balance is already due', () => {
  assert.equal(bookingTerms({ ...j, depositBps: 0 }, 1, start, now).dueNowCents, 420000)
  assert.equal(bookingTerms({ ...j, depositBps: 10000 }, 1, start, now).balanceDueAt, null)
  const late = bookingTerms(j, 1, new Date('2027-01-15T12:00:00Z'), now)
  assert.deepEqual([late.payInFull, late.dueNowCents, late.balanceCents], [true, 420000, 0])
})
test('refuses a party that is empty, too large or unpriced', () => {
  assert.throws(() => bookingTerms(j, 0, start, now)); assert.throws(() => bookingTerms(j, 13, start, now))
  assert.throws(() => bookingTerms({ ...j, pricePerTravelerCents: 0 }, 1, start, now))
})
test('places: paid bookings always count, unpaid ones only inside the hold', () => {
  const b = (minutes: number, paid: boolean, status = 'accepted') => ({ status, paid, travelers: 2, createdAt: new Date(now.getTime() - minutes * 60000) })
  assert.equal(seatsLeft(10, [b(5, false), b(500, true), b(500, false), b(5, false, 'cancelled')], now), 6)
  assert.equal(seatsLeft(2, [b(1, true), b(1, true)], now), 0)
})
test('travelers: names, birth date, nationality and one adult', () => {
  const ok = { firstName: ' Ana ', lastName: 'Ruiz', dateOfBirth: '1990-04-02', nationality: 'us', passportExpiresAt: '2031-01-01' }
  const [t] = parseBookingTravelers([ok], start, now)
  assert.deepEqual([t.firstName, t.nationality, t.passportExpiresAt?.toISOString().slice(0, 10)], ['Ana', 'US', '2031-01-01'])
  assert.throws(() => parseBookingTravelers([{ ...ok, lastName: '' }], start, now), /Traveler 1/)
  assert.throws(() => parseBookingTravelers([{ ...ok, dateOfBirth: '2030-01-01' }], start, now), /past/)
  assert.throws(() => parseBookingTravelers([{ ...ok, dateOfBirth: '1990-02-31' }], start, now), /real date/)
  assert.throws(() => parseBookingTravelers([{ ...ok, nationality: 'USA' }], start, now), /nationality/)
  assert.throws(() => parseBookingTravelers([{ ...ok, dateOfBirth: '2015-01-01', passportExpiresAt: '' }], start, now), /18 or older/)
  assert.throws(() => parseBookingTravelers([], start, now))
})
test('contact needs a name, an email and a phone', () => {
  assert.deepEqual(parseBookingContact({ name: 'Ana Ruiz', email: 'ANA@x.co', phone: '+1 503 555 0100' }), { name: 'Ana Ruiz', email: 'ana@x.co', phone: '+1 503 555 0100' })
  assert.throws(() => parseBookingContact({ name: 'Ana Ruiz', email: 'nope', phone: '5035550100' }), /email/)
  assert.throws(() => parseBookingContact({ name: 'Ana Ruiz', email: 'a@x.co', phone: '12' }), /phone/)
})
test('day plan round-trips and cannot be longer than the trip', () => {
  const rows = parseItinerary('Arrive in Athens: Private transfer\n\nAcropolis', 8)
  assert.deepEqual(rows, [{ title: 'Arrive in Athens', details: 'Private transfer' }, { title: 'Acropolis', details: '' }])
  assert.equal(itineraryText(rows), 'Arrive in Athens: Private transfer\nAcropolis')
  assert.throws(() => parseItinerary('a\nb\nc', 2), /2 days long/)
})
test('slug', () => { assert.equal(journeySlug('Greece: Islands & Sea!'), 'greece-islands-sea'); assert.throws(() => journeySlug('!!!')) })
