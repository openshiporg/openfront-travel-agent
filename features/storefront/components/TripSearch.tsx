import { CalendarDays, MapPin, Search, Users } from 'lucide-react'

type Place = { slug: string; name: string }
const monthName = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })

export function TripSearch({ places, months }: { places: Place[]; months: string[] }) {
  return (
    <form className="trip-finder" role="search" aria-label="Small-group journeys" action="/journeys" method="get">
      <label><MapPin aria-hidden />Destination
        <select name="destination" defaultValue="">
          <option value="">Anywhere</option>
          {places.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}
        </select>
      </label>
      <label><CalendarDays aria-hidden />Departure
        <select name="month" defaultValue="">
          <option value="">Any month</option>
          {months.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
        </select>
      </label>
      <label><Users aria-hidden />Travelers
        <select name="travelers" defaultValue="2">
          {Array.from({ length: 12 }, (_, n) => <option key={n} value={n + 1}>{n + 1} {n ? 'travelers' : 'traveler'}</option>)}
        </select>
      </label>
      <button className="btn btn-plum" type="submit"><Search aria-hidden />Find trips</button>
    </form>
  )
}
