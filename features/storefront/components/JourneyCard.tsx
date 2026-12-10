import Link from 'next/link'
import { price } from '../lib/format'

export type Photo = { url: string; width?: number; height?: number } | null
export type JourneyCardData = { slug: string; title: string; summary: string; days: number; pricePerTravelerCents: number; depositBps: number; currencyCode: string; destination?: { name: string; slug: string } | null; photo: Photo; nextDeparture: string | null; departureDates: string[] }

/** A set trip: photo with its length in days, title, one line and the price per traveler. */
export function JourneyCard({ j, query = '' }: { j: JourneyCardData; query?: string }) {
  return (
    <Link href={`/journeys/${j.slug}${query}`} className="card-j">
      <span className="ph">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {j.photo?.url ? <img src={j.photo.url} alt="" loading="lazy" /> : null}
        <span className="days">{j.days} {j.days === 1 ? 'Day' : 'Days'}</span>
      </span>
      <span className="body">
        <h3>{j.title}</h3>
        {j.summary ? <span className="sum">{j.summary}</span> : null}
        <span className="price">From <strong>{price(j.pricePerTravelerCents, j.currencyCode)}</strong> per traveler</span>
      </span>
    </Link>
  )
}
