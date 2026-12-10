import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Check } from 'lucide-react'
import { getJourney, paymentLine } from '../lib/journey'
import { price, longDate, date } from '../lib/format'

export async function journeyMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const j = await getJourney((await params).slug).catch(() => null)
  return j ? { title: j.title, description: j.summary || `${j.days} days, from ${price(j.pricePerTravelerCents, j.currencyCode)} per traveler.` } : { title: 'Page not found' }
}

export async function JourneyDetail({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ travelers?: string }> }) {
  const [{ slug }, q] = await Promise.all([params, searchParams])
  const j = await getJourney(slug)
  if (!j) notFound()
  const travelers = Math.min(j.maxParty, Math.max(1, Number(q.travelers) || 0)) || 0
  const included = j.included.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  const plan = j.itinerary || []
  const book = (id: string) => `/journeys/${j.slug}/book?departure=${id}${travelers ? `&travelers=${travelers}` : ''}`
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <p className="text-sm"><Link href="/journeys" className="link">Journeys</Link>{j.destination ? <> · <Link href={`/destinations/${j.destination.slug}`} className="link">{j.destination.name}</Link></> : null}</p>
        <h1 className="text-3xl md:text-5xl">{j.title}</h1>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-base"><span className="pill">{j.days} {j.days === 1 ? 'Day' : 'Days'}</span><span>From <strong>{price(j.pricePerTravelerCents, j.currencyCode)}</strong> per traveler</span></p>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {j.photo?.url ? <img src={j.photo.url} alt="" className="aspect-[3/2] w-full rounded-xl object-cover md:aspect-[21/9]" /> : null}
      <div className="grid gap-8 lg:grid-cols-[1fr_24rem] lg:items-start">
        <div className="space-y-8">
          {j.description || j.summary ? <section className="space-y-3"><h2 className="text-2xl">About this trip</h2><p className="whitespace-pre-line text-base text-slate-700">{j.description || j.summary}</p></section> : null}
          {included.length ? <section className="space-y-3"><h2 className="text-2xl">What is included</h2><ul className="ticks text-base">{included.map((l) => <li key={l}><Check aria-hidden />{l}</li>)}</ul></section> : null}
          {plan.length ? <section className="space-y-3"><h2 className="text-2xl">Day by day</h2><ol className="divide-y divide-slate-200 border-y border-slate-200">{plan.map((d, n) => <li key={n} className="grid grid-cols-[4rem_1fr] gap-3 py-3 text-base"><span className="text-sm font-semibold uppercase tracking-wide text-slate-600">Day {n + 1}</span><span><span className="font-semibold">{d.title}</span>{d.details ? <span className="block text-slate-700">{d.details}</span> : null}</span></li>)}</ol></section> : null}
          {j.cancellationPolicy ? <section className="space-y-3"><h2 className="text-2xl">Cancellation terms</h2><p className="whitespace-pre-line text-base text-slate-700">{j.cancellationPolicy}</p></section> : null}
        </div>
        <aside className="panel space-y-4 lg:sticky lg:top-6" aria-labelledby="dates">
          <div><h2 id="dates" className="text-2xl">Departures</h2><p className="mt-1 text-sm text-slate-700">{paymentLine(j)}.</p></div>
          {j.departures.length ? <ul className="space-y-3">{j.departures.map((d) => {
            const short = travelers > d.placesLeft
            return (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-slate-200 pt-3">
                <div><p className="font-semibold">{longDate(d.startDate)}</p><p className="text-sm text-slate-700">Returns {date(d.endDate)} · {d.placesLeft ? `${d.placesLeft} ${d.placesLeft === 1 ? 'place' : 'places'} left` : 'Sold out'}</p></div>
                {d.placesLeft && !short ? <Link href={book(d.id)} className="btn btn-plum" aria-label={`Book the ${date(d.startDate)} departure`}>Book</Link> : d.placesLeft ? <span className="text-sm text-slate-700">Not enough places for {travelers}</span> : null}
              </li>)
          })}</ul> : <p className="text-base text-slate-700">No departure is on sale right now.</p>}
          <p className="border-t border-slate-200 pt-3 text-sm text-slate-700">Other dates or a private departure? <Link href={`/inquiry?destination=${encodeURIComponent(j.destination?.name || j.title)}`} className="link font-medium">Ask an advisor</Link>.</p>
        </aside>
      </div>
    </div>
  )
}
