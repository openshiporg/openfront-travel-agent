import { parsePassportExpiry } from './passport-check'

const DAY = 86400000
export const MAX_PARTY = 12
/** An unpaid booking keeps its places this long; after that they go back on sale until it is paid. */
export const HOLD_MINUTES = 120

export type BookingTraveler = { firstName: string; lastName: string; dateOfBirth: Date; nationality: string; passportExpiresAt: Date | null }
export type BookingTerms = { totalCents: number; dueNowCents: number; balanceCents: number; balanceDueAt: Date | null; payInFull: boolean }

const clean = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim()
const realDay = (v: unknown, label: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean(v))
  const d = m ? new Date(`${m[1]}-${m[2]}-${m[3]}T12:00:00.000Z`) : null
  if (!d || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== clean(v)) throw new Error(`${label} must be a real date`)
  return d
}

/** "my-trip-title" for the public address of a journey. */
export function journeySlug(title: string) {
  const s = title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70)
  if (!s) throw new Error('Title needs at least one letter or number')
  return s
}

/** Day-by-day plan typed one day per line as "Title: details". Blank lines are skipped. */
export function parseItinerary(value: unknown, days: number) {
  const rows = String(value ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const i = l.indexOf(':')
    const title = clean(i > 0 ? l.slice(0, i) : l), details = clean(i > 0 ? l.slice(i + 1) : '')
    if (title.length > 120) throw new Error('A day title must be 120 characters or fewer')
    if (details.length > 600) throw new Error('A day description must be 600 characters or fewer')
    return { title, details }
  })
  if (rows.length > days) throw new Error(`The plan has ${rows.length} days but the trip is ${days} days long`)
  return rows
}
export const itineraryText = (rows: unknown) => (Array.isArray(rows) ? rows : []).map((r: any) => (r?.details ? `${r.title}: ${r.details}` : String(r?.title || ''))).join('\n')

/** Whole days from now until the departure day, never negative. */
export const daysUntil = (start: Date, now = new Date()) => Math.max(0, Math.floor((start.getTime() - now.getTime()) / DAY))

/**
 * What is charged at booking and what is left. The whole price is charged when the journey takes no deposit
 * (0% or 100%) or when the balance would already be due on the booking day.
 */
export function bookingTerms(j: { pricePerTravelerCents: number; depositBps: number; balanceDueDays: number }, travelers: number, start: Date, now = new Date()): BookingTerms {
  if (!Number.isInteger(travelers) || travelers < 1 || travelers > MAX_PARTY) throw new Error(`Book 1 to ${MAX_PARTY} travelers online`)
  if (!Number.isSafeInteger(j.pricePerTravelerCents) || j.pricePerTravelerCents <= 0) throw new Error('This trip has no price yet')
  const totalCents = j.pricePerTravelerCents * travelers
  const balanceDueAt = new Date(start.getTime() - (j.balanceDueDays || 0) * DAY)
  const payInFull = !(j.depositBps > 0 && j.depositBps < 10000) || balanceDueAt.getTime() <= now.getTime()
  const dueNowCents = payInFull ? totalCents : Math.round((totalCents * j.depositBps) / 10000)
  return { totalCents, dueNowCents, balanceCents: totalCents - dueNowCents, balanceDueAt: payInFull ? null : balanceDueAt, payInFull }
}

/** Places still on sale: a booking counts once it is paid, or while it is inside its hold time. */
export function seatsLeft(capacity: number, bookings: { status: string; createdAt: Date | string; travelers: number; paid: boolean }[], now = new Date()) {
  const taken = bookings.filter((b) => b.status !== 'cancelled' && (b.paid || now.getTime() - new Date(b.createdAt).getTime() < HOLD_MINUTES * 60000)).reduce((n, b) => n + b.travelers, 0)
  return Math.max(0, capacity - taken)
}

/** The traveler details a supplier needs to issue a booking, as typed at checkout. */
export function parseBookingTravelers(raw: unknown, start: Date, now = new Date()): BookingTraveler[] {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > MAX_PARTY) throw new Error(`Book 1 to ${MAX_PARTY} travelers online`)
  const out = raw.map((t: any, i: number) => {
    const who = `Traveler ${i + 1}`
    const firstName = clean(t?.firstName), lastName = clean(t?.lastName)
    if (!firstName || !lastName || firstName.length > 80 || lastName.length > 80) throw new Error(`${who}: first and last name are required, as on the passport`)
    const dateOfBirth = realDay(t?.dateOfBirth, `${who}: date of birth`)
    if (dateOfBirth.getTime() >= now.getTime() || dateOfBirth.getUTCFullYear() < now.getUTCFullYear() - 120) throw new Error(`${who}: date of birth must be a real date in the past`)
    const nationality = clean(t?.nationality).toUpperCase()
    if (!/^[A-Z]{2}$/.test(nationality)) throw new Error(`${who}: choose a nationality`)
    let passportExpiresAt: Date | null = null
    if (clean(t?.passportExpiresAt)) {
      try { passportExpiresAt = parsePassportExpiry(clean(t.passportExpiresAt), now) } catch (e: any) { throw new Error(`${who}: ${e.message}`) }
      if (passportExpiresAt.getTime() <= dateOfBirth.getTime()) throw new Error(`${who}: passport expiry must be after the date of birth`)
    }
    return { firstName, lastName, dateOfBirth, nationality, passportExpiresAt }
  })
  const adult = new Date(start.getTime()); adult.setUTCFullYear(adult.getUTCFullYear() - 18)
  if (!out.some((t) => t.dateOfBirth.getTime() <= adult.getTime())) throw new Error('At least one traveler must be 18 or older on the departure day')
  return out
}

/** Who is booking and how the agency reaches them. */
export function parseBookingContact(input: any) {
  const name = clean(input?.name), email = clean(input?.email).toLowerCase(), phone = clean(input?.phone)
  if (name.length < 2 || name.length > 120) throw new Error('Your full name is required')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new Error('A valid email is required')
  if (phone.replace(/\D/g, '').length < 7 || phone.length > 40) throw new Error('A phone number is required so the agency can reach you about the trip')
  return { name, email, phone }
}
