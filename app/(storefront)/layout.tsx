import Link from 'next/link'
import type { Metadata } from 'next'
import { StoreLogoMark } from '@/features/storefront/components/StoreLogoMark'
import { MobileNav } from '@/features/storefront/components/MobileNav'
import { getAgency } from '@/features/storefront/lib/agency'
import '@/features/storefront/storefront.css'

export async function generateMetadata(): Promise<Metadata> {
  const name = (await getAgency()).name || 'Travel agency'
  const description = `Plan a trip with ${name.replace(/\.$/, '')}. Tell an advisor where you want to go, pick from priced options, pay the deposit online and follow your itinerary.`
  return { title: { default: name, template: `%s | ${name}` }, description, openGraph: { type: 'website', siteName: name, title: name, description }, twitter: { card: 'summary', title: name, description } }
}

const nav = 'inline-flex min-h-11 items-center hover:underline underline-offset-4'

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const agency = await getAgency()
  return (
    <div className="shop min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-5 md:px-8">
        <header className="flex items-center justify-between gap-x-6 py-4">
          <Link href="/" className="flex min-h-11 min-w-0 items-center gap-2 text-lg font-semibold tracking-tight"><StoreLogoMark />{agency.name}</Link>
          <nav aria-label="Main" className="hidden items-center gap-x-6 text-sm font-medium text-slate-700 md:flex">
            <Link href="/destinations" className={nav}>Destinations</Link>
            <Link href="/inquiry" className={nav}>Plan a trip</Link>
            <Link href="/lookup" className={nav}>Find my booking</Link>
          </nav>
          <MobileNav name={agency.name} phone={agency.phone} email={agency.email} />
        </header>
        <main className="flex-1 pb-16 pt-6 md:pt-10">{children}</main>
        <footer className="flex flex-wrap justify-between gap-x-8 items-center gap-y-1 border-t border-slate-200 py-4 text-sm text-slate-600">
          <p><span className="font-medium text-slate-900">{agency.name}</span>{agency.address ? <> · {agency.address}</> : null}</p>
          <p className="flex flex-wrap gap-x-5">
            {agency.phone ? <a className="link inline-flex min-h-11 items-center" href={`tel:${agency.phone.replace(/[^+\d]/g, '')}`}>{agency.phone}</a> : null}
            {agency.email ? <a className="link inline-flex min-h-11 items-center" href={`mailto:${agency.email}`}>{agency.email}</a> : null}
          </p>
        </footer>
      </div>
    </div>
  )
}
