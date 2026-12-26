import { query, label } from '../../lib/data'
import { PlatformPage, Panel, Empty, RowList, Row } from '../../components/PlatformPage'
import { DirectoryPager, directoryWindow, type DirectoryProps } from '../../components/DirectoryPager'
import { EntryDialog, type EntryField } from '../../components/EntryDialog'

const KINDS = ['hotel', 'cruise_line', 'tour_operator', 'dmc', 'airline', 'consolidator', 'insurer', 'transfer']
const kindName = (k: string) => (k === 'dmc' ? 'Destination company (DMC)' : label(k).replace(/^./, (c) => c.toUpperCase()))
const fields = (s?: any): EntryField[] => [
  { name: 'name', label: 'Name', initial: s?.name || '' },
  { name: 'kind', label: 'Kind', kind: 'select', options: KINDS.map((k) => ({ value: k, label: kindName(k) })), initial: s?.kind || '' },
  { name: 'commissionPercent', label: 'Commission %', initial: s ? String(s.defaultCommissionBps / 100) : '' },
  { name: 'paymentTermsDays', label: 'Commission is paid within (days)', initial: s ? String(s.commissionPaymentTermsDays) : '30' },
  { name: 'contactName', label: 'Contact name', optional: true, initial: s?.contacts?.[0]?.name || '' },
  { name: 'contactEmail', label: 'Contact email', optional: true, initial: s?.contacts?.[0]?.email || '' },
  { name: 'bookingPortalUrl', label: 'Booking site', optional: true, sendEmpty: true, initial: s?.bookingPortalUrl || '' },
  { name: 'notes', label: 'IATA / CLIA notes', optional: true, sendEmpty: true, initial: s?.iataCliaNotes || '' },
]

export async function SupplierListPage({ searchParams }: DirectoryProps) {
  const { current, take, skip } = directoryWindow((await searchParams).page)
  const d = await query(`query($take: Int!, $skip: Int!) {
    total: suppliersCount
    suppliers(orderBy: [{ name: asc }, { id: asc }], take: $take, skip: $skip) { id name kind defaultCommissionBps commissionPaymentTermsDays iataCliaNotes bookingPortalUrl contacts(orderBy: { createdAt: asc }) { id name email } components { id } }
    me: authenticatedItem { ... on User { role { canManageSuppliers } } }
  }`, { take, skip })
  const canEdit = !!d.me?.role?.canManageSuppliers
  return (
    <PlatformPage title="Suppliers" subtitle={`${d.total} suppliers`} actions={canEdit ? <EntryDialog title="Add supplier" trigger="Add supplier" operator="saveSupplier" base={{}} fields={fields()} /> : undefined}>
      <Panel>{d.suppliers.length ? <RowList>{d.suppliers.map((s: any) => (
        <Row key={s.id}>
          <div className="min-w-0"><p className="truncate text-sm font-medium">{s.name}</p><p className="truncate font-mono text-xs uppercase tracking-wide text-muted-foreground">{label(s.kind)}{s.iataCliaNotes ? ` · ${s.iataCliaNotes}` : ''}</p><p className="truncate text-xs text-muted-foreground">{s.contacts.map((c: any) => c.email).filter(Boolean).join(', ')}</p></div>
          <div className="flex items-center gap-3 sm:justify-end"><div className="text-xs sm:text-right"><p className="text-sm font-medium">{(s.defaultCommissionBps / 100).toFixed(2)}% commission</p><p className="text-muted-foreground">Paid within {s.commissionPaymentTermsDays} days · {s.components.length} {s.components.length === 1 ? 'component' : 'components'}</p></div>{canEdit ? <EntryDialog title={`Edit ${s.name}`} trigger="Edit" operator="saveSupplier" base={{ supplierId: s.id }} fields={fields(s)} /> : null}</div>
        </Row>))}</RowList> : d.total ? <Empty>No suppliers on this page.</Empty> : <Empty>No suppliers yet. Add the hotels, cruise lines and operators you book with.</Empty>}</Panel>
      <DirectoryPager directory="suppliers" current={current} total={d.total} />
    </PlatformPage>
  )
}
