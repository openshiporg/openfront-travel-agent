import { cache } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { publicRequest } from '../lib/graphql'
import { placeLine } from '../lib/format'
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
  const { publicDestinations: all } = await publicRequest<{ publicDestinations: Destination[] }>(`{ publicDestinations }`)
  const others = all.filter((o) => o.slug !== d.slug)
  return (
    <div className="space-y-14">
      <section className="space-y-5">
        <div className="space-y-1">
          <p className="text-sm text-slate-600">{placeLine(d)}</p>
          <h1 className="text-4xl font-bold tracking-tight md:text-5xl">{d.name}</h1>
        </div>
        <DestinationPhoto d={d} eager className="aspect-[3/2] w-full rounded-xl md:aspect-[21/9]" />
        <div className="max-w-2xl space-y-4">
          <p className="text-base text-slate-700">An advisor plans each {d.name} trip around your dates, party and budget, then sends options with prices for you to choose from.</p>
          <Link href={`/inquiry?destination=${encodeURIComponent(d.name)}`} className="cta">Plan a trip to {d.name}</Link>
        </div>
      </section>
      {others.length ? (
        <section aria-labelledby="more" className="space-y-6">
          <h2 id="more" className="text-2xl font-bold tracking-tight">Other destinations</h2>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:gap-x-6 sm:gap-y-8 lg:grid-cols-3">{others.map((o) => <li key={o.slug}><DestinationCard d={o} /></li>)}</ul>
        </section>
      ) : null}
    </div>
  )
}
