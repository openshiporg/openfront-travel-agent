'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { CalendarDays, MapPin, Search, Sparkles, Users } from 'lucide-react'

type Place = { slug: string; name: string }
const TABS = [['custom', 'Plan a Custom Trip', CalendarDays], ['browse', 'Browse Trips', MapPin], ['inspire', 'Get Inspired', Sparkles]] as const
const monthName = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })

function Travelers({ id, max }: { id: string; max: number }) {
  return (
    <div><label htmlFor={id}>Travelers</label>
      <div className="with-icon"><Users aria-hidden /><select id={id} name="travelers" className="field" defaultValue="2">{Array.from({ length: max }, (_, n) => <option key={n} value={n + 1}>{n + 1} {n ? 'travelers' : 'traveler'}</option>)}</select></div>
    </div>
  )
}

/** The card under the hero: ask an advisor for a trip of your own, find a set trip by place and month, or pick a destination. */
export function TripSearch({ destinations, journeyPlaces, months }: { destinations: Place[]; journeyPlaces: Place[]; months: string[] }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('custom'), id = useId(), today = new Date().toISOString().slice(0, 10)
  return (
    <div className="search">
      <div role="tablist" aria-label="Find a trip">
        {TABS.map(([key, label, Icon]) => <button key={key} type="button" role="tab" id={`${id}-${key}-tab`} aria-controls={`${id}-${key}`} aria-selected={tab === key} tabIndex={tab === key ? 0 : -1} onClick={() => setTab(key)}
          onKeyDown={(e) => { const i = TABS.findIndex((t) => t[0] === key), n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -1; if (n < 0) return; const next = TABS[(n + TABS.length) % TABS.length][0]; setTab(next); document.getElementById(`${id}-${next}-tab`)?.focus() }}><Icon aria-hidden />{label}</button>)}
      </div>
      <div className="card" role="tabpanel" id={`${id}-${tab}`} aria-labelledby={`${id}-${tab}-tab`}>
        {tab === 'custom' ? (
          <form action="/inquiry" method="get">
            <div><label htmlFor={`${id}-where`}>Where to?</label><div className="with-icon"><MapPin aria-hidden /><input id={`${id}-where`} name="destination" className="field" list={`${id}-places`} maxLength={200} placeholder={destinations.length ? `e.g. ${destinations.slice(0, 3).map((d) => d.name).join(', ')}` : ''} /><datalist id={`${id}-places`}>{destinations.map((d) => <option key={d.slug} value={d.name} />)}</datalist></div></div>
            <div><label htmlFor={`${id}-when`}>When?</label><div className="with-icon"><CalendarDays aria-hidden /><input id={`${id}-when`} name="from" type="date" min={today} className="field" /></div></div>
            <Travelers id={`${id}-party`} max={20} />
            <button type="submit" className="btn btn-plum" style={{ minHeight: '2.9rem' }}><Search aria-hidden />Plan My Trip</button>
          </form>
        ) : tab === 'browse' ? (
          <form action="/journeys" method="get">
            <div><label htmlFor={`${id}-place`}>Where to?</label><div className="with-icon"><MapPin aria-hidden /><select id={`${id}-place`} name="destination" className="field" defaultValue=""><option value="">Anywhere</option>{journeyPlaces.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}</select></div></div>
            <div><label htmlFor={`${id}-month`}>When?</label><div className="with-icon"><CalendarDays aria-hidden /><select id={`${id}-month`} name="month" className="field" defaultValue=""><option value="">Any month</option>{months.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}</select></div></div>
            <Travelers id={`${id}-seats`} max={12} />
            <button type="submit" className="btn btn-plum" style={{ minHeight: '2.9rem' }}><Search aria-hidden />Find Trips</button>
          </form>
        ) : (
          <div><p className="lbl" style={{ marginBottom: '0.75rem' }}>Pick a place to start from</p><div className="chips">{destinations.map((d) => <Link key={d.slug} href={`/destinations/${d.slug}`}>{d.name}</Link>)}<Link href="/destinations">All destinations</Link></div></div>
        )}
      </div>
    </div>
  )
}
