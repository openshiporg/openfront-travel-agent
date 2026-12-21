import { cache } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { publicRequest } from '../lib/graphql'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { InquiryForm } from '../components/InquiryForm'
import type { JourneyCardData } from '../components/JourneyCard'
import { date, placeLine, price } from '../lib/format'
import { DestinationCard, DestinationPhoto, type Destination } from '../components/DestinationCard'

const getDestination = cache(async (slug: string) => (await publicRequest<{ publicDestination: Destination | null }>(`query($slug: String!) { publicDestination(slug: $slug) }`, { slug })).publicDestination)

export async function destinationMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const d = await getDestination((await params).slug).catch(() => null)
  return d ? { title: d.name, description: `Plan a trip to ${d.name} with an advisor: options with prices, built around your dates, party and budget.` } : { title: 'Page not found' }
}

export async function DestinationDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const d = await getDestination(slug)
  if (!d) notFound()
  const { publicJourneys, publicDestinations } = await publicRequest<{ publicJourneys: JourneyCardData[]; publicDestinations: Destination[] }>(`{ publicJourneys publicDestinations }`)
  const dated = publicJourneys.filter((j) => j.departureDates.length)
  const local = dated.filter((j) => j.destination?.slug === slug)
  const alternatives = dated.filter((j) => j.destination?.slug !== slug)
  const others = publicDestinations.filter((o) => o.slug !== slug).slice(0, 3)
  return (
    <div className="bleed destination">
      <div className="wrap">
        <Link className="more-link" href={publicDestinations.some(item => item.slug === slug) ? `/destinations#destination-${encodeURIComponent(slug)}` : "/destinations"}><ArrowLeft aria-hidden />All destinations</Link>
        <div className="destination-grid">
          <section className="postcard">
            {d.photo?.url ? <DestinationPhoto d={d} eager /> : null}
            <div><p className="eyebrow">{placeLine(d)}</p><h1>{d.name}</h1></div>
          </section>
          <section className="trip-request" aria-labelledby="request-title">
            <h2 id="request-title">Plan your {d.name} trip</h2>
            <p>An advisor will email you a custom itinerary and prices. No payment is needed to ask.</p>
            {dated.length > 0 && <a href="#departures" className="more-link compare-jump">Compare group departures ↓</a>}
            <InquiryForm key={slug} destination={d.name} />
          </section>
          <section id="departures" className="compare">
            <h2>{local.length ? `Set departures in ${d.name}` : 'Group departures'}</h2>
            {!local.length && <p>No fixed dates for {d.name} right now. Request a custom trip{alternatives.length ? ' or compare trips to other destinations below' : ''}.</p>}
            {local.length > 0 && <JourneyRows trips={local} />}
            {alternatives.length > 0 && <>
              {local.length > 0 && <h2>Other destinations with set dates</h2>}
              <JourneyRows trips={alternatives.slice(0, 3)} />
            </>}
            <Link className="more-link" href="/journeys">All journeys<ArrowRight aria-hidden /></Link>
          </section>
        </div>
        {others.length > 0 && <section className="section">
          <h2>More destinations</h2>
          <ul className="cards">{others.map((o) => <li key={o.slug}><DestinationCard d={o} /></li>)}</ul>
        </section>}
      </div>
    </div>
  )
}

function JourneyRows({ trips }: { trips: JourneyCardData[] }) {
  return (
    <ul>{trips.map((j) => <li key={j.slug}>
      <Link href={`/journeys/${j.slug}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {j.photo?.url && <img src={j.photo.url} loading="lazy" alt="" />}
        <div>
          <h3>{j.title}</h3>
          <p>{j.days} {j.days === 1 ? 'day' : 'days'} · <strong>{price(j.pricePerTravelerCents, j.currencyCode)} {j.currencyCode}</strong> per traveler</p>
          <p>Departs {j.departureDates.map((day, index) => (
            <span key={index}>{index > 0 && ' · '}<span className="whitespace-nowrap">{date(day)}</span></span>
          ))}</p>
        </div>
        <ArrowRight aria-hidden />
      </Link>
    </li>)}</ul>
  )
}
