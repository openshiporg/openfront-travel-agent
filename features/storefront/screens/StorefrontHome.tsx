import Link from 'next/link'
import { ArrowRight, Check, Mail, Star } from 'lucide-react'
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
  const [headline, ...ending] = (agency.heroTitle || agency.name).split(', ')
  return (
    <div className="bleed">
      <section className="hero" aria-labelledby="hero-title">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {hero ? <img src={hero} alt="" fetchPriority="high" /> : null}
        <div className="wrap"><div className="inner">
          <h1 id="hero-title">{headline}{ending.length ? <>, <em>{ending.join(', ')}</em></> : null}</h1>
          {agency.heroText ? <p className="lede">{agency.heroText}</p> : null}
        </div>
        {journeys.length ? <>
          <TripSearch places={places} months={months} />
          <Link className="custom-trip" href="/inquiry">Ask an advisor to plan a custom trip</Link>
        </> : <Link href="/inquiry" className="btn btn-gold">Plan a custom trip<ArrowRight aria-hidden /></Link>}
        </div>
      </section>

      {destinations.length ? (
        <section className="band-white section" aria-labelledby="places">
          <div className="wrap">
            <div className="section-head">
              <h2 id="places">Explore by destination</h2>
              <Link href="/destinations" className="more-link">View all<ArrowRight aria-hidden /></Link>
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
              <h2 id="journeys" className="mt-2">Signature journeys</h2>
              <p className="text">Itineraries we run on fixed dates in small groups. Choose a departure, add your travelers and pay online.</p>
              <Link href="/journeys" className="btn btn-plum">Explore all trips<ArrowRight aria-hidden /></Link>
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
          <div><h2 id="news"><Mail aria-hidden />Travel inspiration</h2><p className="text">New journeys and departure dates from {name}, by email.</p></div>
          <NewsletterForm />
        </div></div>
      </section>
    </div>
  )
}
