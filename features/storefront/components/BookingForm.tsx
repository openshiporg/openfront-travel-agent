'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { bookJourneyAction } from '../actions'
import { dollars, longDate, date } from '../lib/format'
import type { Departure } from '../lib/journey'

type J = { slug: string; title: string; days: number; pricePerTravelerCents: number; depositBps: number; balanceDueDays: number; currencyCode: string; cancellationPolicy: string; maxParty: number; holdMinutes: number }
type Person = { firstName: string; lastName: string; dateOfBirth: string; nationality: string; passportExpiresAt: string }
const blank = (): Person => ({ firstName: '', lastName: '', dateOfBirth: '', nationality: '', passportExpiresAt: '' })
const DAY = 86400000
const newKey = () => `web-${crypto.randomUUID()}`

/** Checkout for a set trip: who is travelling, the terms, the insurance answer, then the card page. */
export function BookingForm({ journey: j, departures, departureId, travelers, countries }: { journey: J; departures: Departure[]; departureId: string; travelers: number; countries: [string, string][] }) {
  const router = useRouter()
  const [depId, setDepId] = useState(departureId)
  const [people, setPeople] = useState<Person[]>(() => Array.from({ length: travelers }, blank))
  const [contact, setContact] = useState({ name: '', email: '', phone: '' })
  const [insurance, setInsurance] = useState(''), [terms, setTerms] = useState(false), [news, setNews] = useState(false)
  const [error, setError] = useState(''), [pending, start] = useTransition()
  // One key per attempt at this exact booking, so a double click cannot book twice.
  const [key, setKey] = useState(newKey)
  const [loadedAt] = useState(() => Date.now())
  const dep = departures.find((d) => d.id === depId) || departures[0]
  const max = Math.min(j.maxParty, dep.placesLeft)
  const money = useMemo(() => {
    const total = j.pricePerTravelerCents * people.length, startAt = new Date(dep.startDate).getTime()
    const balanceAt = startAt - j.balanceDueDays * DAY
    const full = !(j.depositBps > 0 && j.depositBps < 10000) || balanceAt <= loadedAt
    const now = full ? total : Math.round((total * j.depositBps) / 10000)
    return { total, now, balance: total - now, balanceAt: full ? null : new Date(balanceAt).toISOString() }
  }, [j, people.length, dep, loadedAt])
  const setCount = (n: number) => { setPeople((p) => (n > p.length ? [...p, ...Array.from({ length: n - p.length }, blank)] : p.slice(0, n))); setKey(newKey()) }
  const setPerson = (i: number, k: keyof Person, v: string) => setPeople((p) => p.map((x, n) => (n === i ? { ...x, [k]: v } : x)))
  const today = new Date().toISOString().slice(0, 10)

  return (
    <form className="grid gap-8 lg:grid-cols-[1fr_22rem] lg:items-start" onSubmit={(e) => {
      e.preventDefault(); setError('')
      if (!insurance) return setError('Choose an answer about travel insurance')
      if (!terms) return setError('Accept the booking and cancellation terms to continue')
      start(async () => {
        const r = await bookJourneyAction({ idempotencyKey: key, departureId: dep.id, acceptTerms: true, insurance, contact, travelers: people, marketingConsent: news })
        if (r.ok) router.push(`/invoice/${r.data.invoiceToken}`)
        else { setError(r.error); setKey(newKey()) }
      })
    }}>
      <div className="space-y-8">
        <fieldset className="space-y-4">
          <legend className="serif text-2xl">1. Departure and travelers</legend>
          <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
            <div><label className="lbl" htmlFor="departure">Departure</label><select id="departure" className="field" value={dep.id} onChange={(e) => { const d = departures.find((x) => x.id === e.target.value)!; setDepId(d.id); if (people.length > d.placesLeft) setCount(d.placesLeft); else setKey(newKey()) }}>{departures.map((d) => <option key={d.id} value={d.id}>{longDate(d.startDate)} · {d.placesLeft} {d.placesLeft === 1 ? 'place' : 'places'} left</option>)}</select></div>
            <div><label className="lbl" htmlFor="count">Travelers</label><select id="count" className="field" value={people.length} onChange={(e) => setCount(Number(e.target.value))}>{Array.from({ length: max }, (_, n) => <option key={n} value={n + 1}>{n + 1}</option>)}</select></div>
          </div>
          <p className="text-sm text-slate-700">Returns {date(dep.endDate)}. Booking more than {j.maxParty}? Ask an advisor on the Plan a trip page.</p>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="serif text-2xl">2. Who is travelling</legend>
          <p className="text-sm text-slate-700">Names exactly as on each passport. The supplier needs these to issue the booking. At least one traveler must be 18 or older.</p>
          {people.map((p, i) => (
            <div key={i} className="panel space-y-4" role="group" aria-label={`Traveler ${i + 1}`}>
              <p className="font-semibold">Traveler {i + 1}</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label className="lbl" htmlFor={`fn-${i}`}>First name</label><input id={`fn-${i}`} className="field" required maxLength={80} autoComplete={i ? 'off' : 'given-name'} value={p.firstName} onChange={(e) => setPerson(i, 'firstName', e.target.value)} /></div>
                <div><label className="lbl" htmlFor={`ln-${i}`}>Last name</label><input id={`ln-${i}`} className="field" required maxLength={80} autoComplete={i ? 'off' : 'family-name'} value={p.lastName} onChange={(e) => setPerson(i, 'lastName', e.target.value)} /></div>
                <div><label className="lbl" htmlFor={`dob-${i}`}>Date of birth</label><input id={`dob-${i}`} type="date" className="field" required max={today} autoComplete={i ? 'off' : 'bday'} value={p.dateOfBirth} onChange={(e) => setPerson(i, 'dateOfBirth', e.target.value)} /></div>
                <div><label className="lbl" htmlFor={`nat-${i}`}>Nationality</label><select id={`nat-${i}`} className="field" required value={p.nationality} onChange={(e) => setPerson(i, 'nationality', e.target.value)}><option value="">Choose</option>{countries.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></div>
                <div className="sm:col-span-2 sm:max-w-[calc(50%-0.5rem)]"><label className="lbl" htmlFor={`pp-${i}`}>Passport expiry (optional)</label><input id={`pp-${i}`} type="date" className="field" min={today} value={p.passportExpiresAt} onChange={(e) => setPerson(i, 'passportExpiresAt', e.target.value)} aria-describedby={`pp-help-${i}`} /><p id={`pp-help-${i}`} className="mt-1 text-sm text-slate-700">If you leave it empty your advisor will ask for it before departure.</p></div>
              </div>
            </div>))}
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="serif text-2xl">3. Your contact details</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><label className="lbl" htmlFor="c-name">Full name</label><input id="c-name" className="field" required minLength={2} maxLength={120} autoComplete="name" value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} /></div>
            <div><label className="lbl" htmlFor="c-email">Email</label><input id="c-email" type="email" className="field" required maxLength={200} autoComplete="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} /></div>
            <div><label className="lbl" htmlFor="c-phone">Phone</label><input id="c-phone" type="tel" className="field" required maxLength={40} autoComplete="tel" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} /></div>
          </div>
          <p className="text-sm text-slate-700">Your invoice and trip link go to this email. The phone is for your advisor to reach you about the trip.</p>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="serif text-2xl">4. Travel insurance</legend>
          <p className="text-sm text-slate-700">Insurance is not included in the price. We record your answer for every traveler.</p>
          <label className="choice"><input type="radio" name="insurance" value="quote" checked={insurance === 'quote'} onChange={() => { setInsurance('quote'); setError('') }} /><span><span className="font-semibold">Send me an insurance quote</span><span className="block text-sm text-slate-700">Your advisor sends a quote after you book. You decide then.</span></span></label>
          <label className="choice"><input type="radio" name="insurance" value="declined" checked={insurance === 'declined'} onChange={() => { setInsurance('declined'); setError('') }} /><span><span className="font-semibold">No thanks, I decline travel insurance</span><span className="block text-sm text-slate-700">I have my own cover or accept travelling without it.</span></span></label>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="serif text-2xl">5. Terms</legend>
          {j.cancellationPolicy ? <div className="panel text-sm"><p className="font-semibold">Cancellation terms</p><p className="mt-1 whitespace-pre-line text-slate-700">{j.cancellationPolicy}</p></div> : null}
          <label className="choice"><input type="checkbox" checked={terms} onChange={(e) => { setTerms(e.target.checked); setError('') }} /><span>I have read and accept the {j.cancellationPolicy ? 'cancellation terms above' : 'booking terms'}, and the traveler details are correct and match each passport.</span></label>
          <label className="choice"><input type="checkbox" checked={news} onChange={(e) => setNews(e.target.checked)} /><span>Email me new trips and departure dates (optional).</span></label>
        </fieldset>
      </div>

      <aside className="panel space-y-4 lg:sticky lg:top-6" aria-label="Your booking">
        <div><p className="serif text-xl">{j.title}</p><p className="mt-1 text-sm text-slate-700">{longDate(dep.startDate)} · {j.days} days</p></div>
        <dl className="space-y-2 border-t border-slate-200 pt-3 text-sm">
          <div className="flex justify-between gap-3"><dt>{people.length} × {dollars(j.pricePerTravelerCents, j.currencyCode)}</dt><dd>{dollars(money.total, j.currencyCode)}</dd></div>
          {money.balance > 0 ? <div className="flex justify-between gap-3 text-slate-700"><dt>Balance due {date(money.balanceAt)}</dt><dd>{dollars(money.balance, j.currencyCode)}</dd></div> : null}
          <div className="flex justify-between gap-3 border-t border-slate-200 pt-3 text-lg font-bold"><dt>{money.balance > 0 ? 'Deposit due now' : 'Due now'}</dt><dd>{dollars(money.now, j.currencyCode)}</dd></div>
        </dl>
        {error ? <p role="alert" className="text-sm font-medium text-red-700">{error}</p> : null}
        <button type="submit" disabled={pending} className="btn btn-plum w-full" style={{ minHeight: '3rem' }}>{pending ? 'Saving your booking' : 'Continue to payment'}</button>
        <p className="text-sm text-slate-700">Next you pay by card. Your places are kept for {j.holdMinutes >= 120 ? `${j.holdMinutes / 60} hours` : `${j.holdMinutes} minutes`} while you pay.</p>
      </aside>
    </form>
  )
}
