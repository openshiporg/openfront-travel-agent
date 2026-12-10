import Link from 'next/link'
import { ArrowRight, Check, Compass, CreditCard, Mail, Map, Star, Ticket, Users } from 'lucide-react'
import { publicRequest } from '../lib/graphql'
import { getAgency } from '../lib/agency'
import type { Destination } from '../components/DestinationCard'
import { JourneyCard, type JourneyCardData } from '../components/JourneyCard'
import { TripSearch } from '../components/TripSearch'
import { NewsletterForm } from '../components/NewsletterForm'

export async function StorefrontHome() {
  const [agency, { publicDestinations: destinations, publicJourneys: journeys }] = await Promise.all([
    getAgency(),
    publicRequest<{ publicDestinations: Destination[]; publicJourneys: JourneyCardData[] }>(`{ publicDestinations publicJourneys }`),
  ])
  const name = agency.name.replace(/\.$/, '')
  const hero = agency.heroPhoto?.url || destinations.find((d) => d.photo?.url)?.photo?.url
  const months = [...new Set(journeys.flatMap((j) => j.departureDates.map((d) => String(d).slice(0, 7))))].sort()
  const places = [...new globalThis.Map(journeys.filter((j) => j.destination).map((j) => [j.destination!.slug, j.destination!])).values()].sort((a, b) => a.name.localeCompare(b.name))
  const smallest = journeys.length ? Math.min(...journeys.map((j) => j.depositBps > 0 && j.depositBps < 10000 ? j.depositBps : 10000)) : 10000
  const facts = [
    { icon: Compass, title: 'Tailor-Made Travel', text: 'Planned around your dates and budget' },
    journeys.length ? { icon: Users, title: 'Small-Group Journeys', text: `${journeys.length} set ${journeys.length === 1 ? 'trip' : 'trips'} with dated departures` } : { icon: Map, title: `${destinations.length} destinations`, text: 'Each one planned by an advisor' },
    { icon: CreditCard, title: 'Pay Online', text: smallest < 10000 ? `Book with a ${smallest / 100}% deposit by card` : 'Deposits and balances by card' },
    { icon: Ticket, title: 'Your Trip in One Place', text: 'Itinerary, invoices and payments' },
  ]
  return (
    <div className="bleed">
      <section className="hero" aria-labelledby="hero-title">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {hero ? <img src={hero} alt="" fetchPriority="high" /> : null}
        <div className="wrap"><div className="inner">
          {agency.tagline ? <p className="eyebrow">{agency.tagline}</p> : null}
          <h1 id="hero-title">{agency.heroTitle || agency.name}</h1>
          {agency.heroText ? <p className="lede">{agency.heroText}</p> : null}
          <div className="actions on-dark">
            <Link href="/inquiry" className="btn btn-gold"><Compass aria-hidden />Plan Your Journey</Link>
            {journeys.length ? <Link href="/journeys" className="btn btn-ghost"><Map aria-hidden />Browse Journeys</Link> : null}
          </div>
        </div></div>
      </section>

      <TripSearch destinations={destinations.map((d) => ({ slug: d.slug, name: d.name }))} journeyPlaces={places} months={months} />

      <div className="wrap"><ul className="facts">{facts.map((f) => <li key={f.title}><f.icon aria-hidden /><h3>{f.title}</h3><p>{f.text}</p></li>)}</ul></div>

      {destinations.length ? (
        <section className="band-white section" aria-labelledby="places">
          <div className="wrap">
            <div className="section-head">
              <div><h2 id="places">Explore Our Favorite Destinations</h2><p>Places {name} advisors know first-hand.</p></div>
              <Link href="/destinations" className="more-link">View All Destinations<ArrowRight aria-hidden /></Link>
            </div>
            <ul className="tiles">{destinations.slice(0, 5).map((d) => (
              <li key={d.slug}><Link href={`/destinations/${d.slug}`} className="tile">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {d.photo?.url ? <img src={d.photo.url} alt="" loading="lazy" /> : null}
                <span className="txt"><span><span className="name serif">{d.name}</span>{d.specialty ? <span className="sub">{d.specialty}</span> : null}</span><ArrowRight aria-hidden /></span>
              </Link></li>))}</ul>
          </div>
        </section>) : null}

      {journeys.length ? (
        <section className="journeys-band" aria-labelledby="journeys">
          <div className="wrap journeys-grid">
            <div className="journeys-intro">
              <p className="eyebrow">Set departures</p>
              <h2 id="journeys" className="mt-2">Signature Journeys</h2>
              <p className="text">Itineraries we run on fixed dates in small groups. Choose a departure, add your travelers and pay online.</p>
              <Link href="/journeys" className="btn btn-plum">Explore All Trips<ArrowRight aria-hidden /></Link>
            </div>
            <ul className="cards">{journeys.slice(0, 3).map((j) => <li key={j.slug}><JourneyCard j={j} /></li>)}</ul>
          </div>
        </section>) : null}

      {agency.testimonialQuote || agency.reasons.length ? (
        <section className="quote-band on-dark" aria-label={`Why travel with ${name}`}>
          <div className={`wrap quote-grid ${agency.testimonialPhoto?.url && agency.testimonialQuote ? '' : 'no-face'}`}>
            {agency.testimonialQuote ? (
              <blockquote><span className="mark" aria-hidden>“</span><div>
                <q>{agency.testimonialQuote}</q>
                <p className="by"><span>— {agency.testimonialAuthor}</span>{agency.testimonialStars ? <span className="stars" role="img" aria-label={`${agency.testimonialStars} out of 5 stars`}>{Array.from({ length: agency.testimonialStars }, (_, n) => <Star key={n} aria-hidden />)}</span> : null}</p>
              </div></blockquote>) : null}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {agency.testimonialPhoto?.url && agency.testimonialQuote ? <img className="face" src={agency.testimonialPhoto.url} alt="" loading="lazy" /> : null}
            {agency.reasons.length ? (
              <div className="why"><h2>Why Travel with {name}?</h2><ul>{agency.reasons.map((r) => <li key={r}><Check aria-hidden />{r}</li>)}</ul></div>) : null}
          </div>
        </section>) : null}

      <section className="news" aria-labelledby="news">
        <div className="wrap"><div className="news-grid">
          <div><h2 id="news"><Mail aria-hidden />Get Travel Inspiration</h2><p className="text">New journeys and departure dates from {name}, by email.</p></div>
          <NewsletterForm />
        </div></div>
      </section>
    </div>
  )
}
