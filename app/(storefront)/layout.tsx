import Link from 'next/link'
import type { Metadata } from 'next'
import { Figtree, Source_Serif_4 } from 'next/font/google'
import { CalendarDays } from 'lucide-react'
import { StoreLogoMark } from '@/features/storefront/components/StoreLogoMark'
import { MobileNav } from '@/features/storefront/components/MobileNav'
import { getAgency } from '@/features/storefront/lib/agency'
import '@/features/storefront/storefront.css'

const sans = Figtree({ subsets: ['latin'], variable: '--font-shop-sans' })
const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-shop-serif', style: ['normal', 'italic'] })

export async function generateMetadata(): Promise<Metadata> {
  const agency = await getAgency()
  const name = agency.name || 'Travel agency'
  const description = agency.heroText || `Book a set trip or plan your own with ${name.replace(/\.$/, '')}. Choose a departure and pay online, or tell an advisor where you want to go.`
  return { title: { default: name, template: `%s | ${name}` }, description, openGraph: { type: 'website', siteName: name, title: name, description }, twitter: { card: 'summary', title: name, description } }
}

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const agency = await getAgency()
  const tel = agency.phone ? `tel:${agency.phone.replace(/[^+\d]/g, '')}` : ''
  return (
    <div className={`shop ${sans.variable} ${serif.variable}`}>
      <header className="site-header">
        <div className="wrap bar">
          <Link href="/" className="brand">
            <StoreLogoMark className="size-7 sm:size-8" />
            <span className="min-w-0"><span className="brand-name">{agency.name}</span>{agency.tagline ? <span className="brand-tag">{agency.tagline}</span> : null}</span>
          </Link>
          <nav aria-label="Main" className="main">
            <Link href="/destinations">Destinations</Link>
            <Link href="/journeys">Journeys</Link>
            <Link href="/inquiry">Plan a trip</Link>
            <Link href="/lookup">Find my booking</Link>
          </nav>
          <Link href="/inquiry" className="btn btn-plum header-cta"><CalendarDays aria-hidden />Plan My Trip</Link>
          <MobileNav name={agency.name} phone={agency.phone} email={agency.email} />
        </div>
      </header>
      <main className="shop-main">{children}</main>
      <footer className="site-footer on-dark">
        <div className="wrap grid">
          <div className="brandbox"><p className="brand-name flex items-center gap-2"><StoreLogoMark className="size-6 shrink-0" />{agency.name}</p>{agency.tagline ? <p className="brand-tag">{agency.tagline}</p> : null}</div>
          <div className="about">{agency.heroText ? <p>{agency.heroText}</p> : null}{agency.address ? <p className={agency.heroText ? 'mt-3' : ''}>{agency.address}</p> : null}</div>
          <div className="cols">
            <nav aria-label="Explore"><h2>Explore</h2><ul><li><Link href="/destinations">Destinations</Link></li><li><Link href="/journeys">Journeys</Link></li></ul></nav>
            <nav aria-label="Your trip"><h2>Your trip</h2><ul><li><Link href="/inquiry">Plan a trip</Link></li><li><Link href="/lookup">Find my booking</Link></li></ul></nav>
            {tel || agency.email ? <div><h2>Contact</h2><ul>{tel ? <li><a href={tel}>{agency.phone}</a></li> : null}{agency.email ? <li><a className="break-all" href={`mailto:${agency.email}`}>{agency.email}</a></li> : null}</ul></div> : null}
          </div>
        </div>
      </footer>
    </div>
  )
}
