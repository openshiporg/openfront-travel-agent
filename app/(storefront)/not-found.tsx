import Link from 'next/link'

export const metadata = { title: 'Page not found', robots: { index: false } }

export default function NotFound() {
  return (
    <div className="max-w-xl space-y-4 py-8">
      <h1 className="text-3xl font-bold tracking-tight">Page not found</h1>
      <p className="text-base text-slate-700">This address does not match a page. A trip, proposal or invoice link only works when it is copied in full from the email your advisor sent.</p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <Link href="/" className="cta">Go to the home page</Link>
        <Link href="/lookup" className="link inline-flex min-h-11 items-center text-sm font-medium">Find my booking</Link>
      </div>
    </div>
  )
}
