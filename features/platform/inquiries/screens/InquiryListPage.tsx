import { query, money, day, label } from '../../lib/data'
import { PlatformPage, Panel, Empty, RowList, Row } from '../../components/PlatformPage'
import { StatusLabel } from '../../components/StatusLabel'
import { StatusTabs } from '../../components/StatusTabs'
import { ActionButton } from '../../components/ActionButton'
import { EntryDialog } from '../../components/EntryDialog'

const TABS = ['all', 'new', 'qualifying', 'proposal', 'won', 'lost']
const PAGE_SIZE = 100

export async function InquiryListPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const { status = 'all', page = '1' } = await searchParams
  const active = TABS.includes(status) ? status : 'all'
  const where = active === 'all' ? '{}' : `{ status: { equals: ${active} } }`
  const current = /^[1-9]\d{0,4}$/.test(page) ? Number(page) : 1
  const d = await query(`{
    inquiries(where: ${where}, orderBy: [{ createdAt: desc }, { id: desc }], take: ${PAGE_SIZE}, skip: ${(current - 1) * PAGE_SIZE}) { id name email phone tripType destinations travelWindowStart partySize budgetCents status source lostReason assignedAdvisor { name } trips(orderBy: [{ createdAt: asc }, { id: asc }]) { id tripNumber title status } }
    matching: inquiriesCount(where: ${where})
    ${TABS.slice(1).map((t) => `${t}: inquiriesCount(where: { status: { equals: ${t} } })`).join('\n')}
  }`)
  const lastPage = Math.max(1, Math.ceil(d.matching / PAGE_SIZE))
  const pageHref = (n: number) => `/dashboard/platform/inquiries?status=${active}&page=${n}`
  return (
    <PlatformPage title="Inquiries" subtitle="Lead pipeline">
      <StatusTabs active={active} hrefFor={(k) => `/dashboard/platform/inquiries?status=${k}`} tabs={TABS.map((k) => ({ key: k, label: label(k), count: k === 'all' ? null : d[k] }))} />
      <Panel>
        {d.inquiries.length ? <RowList>{d.inquiries.map((i: any) => (
          <Row key={i.id}>
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-sm font-medium"><span className="truncate">{i.name}</span><StatusLabel status={i.status} /></p>
              <p className="truncate text-xs text-muted-foreground">{label(i.tripType)} · {i.destinations || 'Destination open'} · {i.partySize} travelers · {i.budgetCents ? money(i.budgetCents) : 'No budget'} · from {day(i.travelWindowStart)}</p>
              <p className="truncate text-xs text-muted-foreground">{i.email} · {i.assignedAdvisor?.name || 'Unassigned'}</p>
              {i.status === 'lost' && i.lostReason ? <p className="truncate text-xs text-muted-foreground">Lost: {i.lostReason}</p> : null}
              {/* An inquiry can have several trips; staff choose which one to open. */}
              {i.trips.length > 1 ? i.trips.map((t: any) => (
                <p key={t.id} className="flex items-center gap-2 text-sm"><a className="inline-flex min-h-11 min-w-0 items-center underline" href={`/dashboard/platform/trips/${t.id}`}><span className="truncate">Open trip {[t.title, t.tripNumber].filter(Boolean).join(' · ')}</span></a><StatusLabel status={t.status} /></p>
              )) : null}
            </div>
            <div className="flex flex-wrap items-start gap-2">
              {i.trips.length === 1 ? <a className="inline-flex min-h-11 items-center text-sm underline" href={`/dashboard/platform/trips/${i.trips[0].id}`}>Open trip</a> : !i.trips.length && ['new', 'qualifying', 'proposal'].includes(i.status) ? <ActionButton operator="createTripFromInquiry" input={{ inquiryId: i.id }}>Create trip</ActionButton> : null}
              <EntryDialog title={`Edit ${i.name}`} trigger="Edit" operator="editInquiry" base={{ inquiryId: i.id }} fields={[{ name: 'name', label: 'Name', initial: i.name || '' }, { name: 'email', label: 'Email', initial: i.email || '' }, { name: 'phone', label: 'Phone', optional: true, sendEmpty: true, initial: i.phone || '' }, { name: 'destinations', label: 'Where they want to go', optional: true, sendEmpty: true, initial: i.destinations || '' }]} />
              {i.status === 'new' ? <ActionButton operator="moveInquiry" input={{ inquiryId: i.id, status: 'qualifying' }}>Qualify</ActionButton> : null}
              {['new', 'qualifying', 'proposal'].includes(i.status) && !i.trips.some((t: any) => !['planning', 'proposal_sent', 'cancelled'].includes(t.status)) ? <EntryDialog title={`Mark lost · ${i.name}`} trigger="Mark lost" operator="moveInquiry" base={{ inquiryId: i.id, status: 'lost' }} fields={[{ name: 'reason', label: 'Why was it lost' }]} /> : null}
              {i.status === 'lost' ? <ActionButton operator="moveInquiry" input={{ inquiryId: i.id, status: 'qualifying' }}>Reopen</ActionButton> : null}
            </div>
          </Row>))}</RowList> : <Empty>{d.matching ? 'No inquiries on this page' : 'No inquiries'}</Empty>}
      </Panel>
      {lastPage > 1 || current > 1 ? (
        <nav aria-label="Inquiry pages" className="flex flex-wrap items-center gap-4 text-sm">
          {current > 1 ? <a className="inline-flex min-h-11 items-center underline" href={pageHref(Math.min(current - 1, lastPage))}>Newer inquiries</a> : null}
          <span className="text-muted-foreground">Page {current} of {lastPage} · {d.matching} inquiries</span>
          {current < lastPage ? <a className="inline-flex min-h-11 items-center underline" href={pageHref(current + 1)}>Older inquiries</a> : null}
        </nav>
      ) : null}
    </PlatformPage>
  )
}
