import Link from 'next/link'
import { publicRequest } from '../lib/graphql'
import { JourneyCard, type JourneyCardData } from '../components/JourneyCard'

const monthName = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })

export async function JourneyList({ searchParams }: { searchParams: Promise<{ destination?: string | string[]; month?: string | string[]; travelers?: string }> }) {
  const q = await searchParams
  const { publicJourneys: all } = await publicRequest<{ publicJourneys: JourneyCardData[] }>(`{ publicJourneys }`)
  // Empty selects mean Anywhere / Any month. A stale or ambiguous filter
  // must not silently expand the search to unrelated trips.
  const destination = q.destination ?? ''
  const month = q.month ?? ''
  const place = destination ? all.find((j) => j.destination?.slug === destination)?.destination : null
  const missingPlace = typeof destination !== 'string' || (destination !== '' && !place)
  if (missingPlace ||
      typeof month !== 'string' || (month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month))) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl md:text-4xl">Journeys</h1>
        <p role="status" className="text-base text-slate-700">{missingPlace
          ? 'The selected destination could not be matched.'
          : 'Choose a valid departure month.'} <Link href="/journeys" className="link font-medium">Show all trips</Link></p>
      </div>
    )
  }
  const travelers = Math.min(12, Math.max(1, Number(q.travelers) || 0)) || 0
  const shown = all.filter((j) => (!place || j.destination?.slug === place.slug) && (!month || j.departureDates.some((d) => String(d).startsWith(month))))
  const filtered = !!(place || month)
  const pass = travelers ? `?travelers=${travelers}` : ''
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl md:text-4xl">Journeys</h1>
        <p className="text-base text-slate-700">{filtered ? `${shown.length} ${shown.length === 1 ? 'trip' : 'trips'}${place ? ` to ${place.name}` : ''}${month ? ` departing in ${monthName(month)}` : ''}.` : 'Set trips on fixed dates. Choose a departure, add your travelers and pay online.'} {filtered ? <Link href="/journeys" className="link font-medium">Show all trips</Link> : null}</p>
      </div>
      {shown.length
        ? <ul className="cards lg:!grid-cols-3">{shown.map((j) => <li key={j.slug}><JourneyCard j={j} month={month} query={pass} /></li>)}</ul>
        : <p className="text-base text-slate-700">{all.length ? 'No set trip matches that.' : 'No set trips are on sale right now.'}</p>}
      <p className="text-base text-slate-700">Want different dates or a private trip? <Link href={`/inquiry${place ? `?destination=${encodeURIComponent(place.name)}` : ''}`} className="link inline-flex min-h-11 items-center font-medium">Ask an advisor to plan it</Link>.</p>
    </div>
  )
}
