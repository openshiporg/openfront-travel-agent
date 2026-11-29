import Link from 'next/link'
import { PageContainer } from '@/features/dashboard/components/PageContainer'

export const metadata = { title: 'Page not found' }

/** Shown inside the staff layout, so the menu stays: a mistyped address, a deleted record, or a page this role cannot open. */
export default function DashboardNotFound() {
  return (
    <PageContainer breadcrumbs={[{ type: 'link', label: 'Dashboard', href: '/dashboard' }, { type: 'page', label: 'Page not found' }]} header={<h1 className="text-xl font-semibold md:text-2xl">Page not found</h1>}>
      <div className="max-w-xl space-y-4 px-4 pb-6 pt-2 md:px-6">
        <p className="text-sm text-muted-foreground">This address does not match a page you can open. It may be mistyped, the record may be gone, or the page may belong to another role. Ask the agency owner if you need access.</p>
        <p><Link href="/dashboard" className="inline-flex min-h-11 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted">Back to the dashboard</Link></p>
      </div>
    </PageContainer>
  )
}
