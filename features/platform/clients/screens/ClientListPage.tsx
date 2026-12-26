import { query, money } from '../../lib/data'
import { PlatformPage, Panel, Empty, RowList, Row } from '../../components/PlatformPage'
import { DirectoryPager, directoryWindow, type DirectoryProps } from '../../components/DirectoryPager'
import { EntryDialog, type EntryField } from '../../components/EntryDialog'

const fields = (c?: any): EntryField[] => [
  { name: 'name', label: 'Name', initial: c?.name || '' },
  { name: 'email', label: 'Email', initial: c?.email || '' },
  { name: 'phone', label: 'Phone', optional: true, sendEmpty: true, initial: c?.phone || '' },
  { name: 'address', label: 'Address', optional: true, sendEmpty: true, initial: c?.address || '' },
  { name: 'source', label: 'How they found you', optional: true, sendEmpty: true, initial: c?.source || '' },
  { name: 'preferences', label: 'Notes', optional: true, sendEmpty: true, initial: c?.preferences || '' },
]

export async function ClientListPage({ searchParams }: DirectoryProps) {
  const { current, take, skip } = directoryWindow((await searchParams).page)
  const d = await query(`query($take: Int!, $skip: Int!) {
    total: clientsCount
    clients(orderBy: [{ name: asc }, { id: asc }], take: $take, skip: $skip) { id name email phone address source preferences lifetimeValueCents travelers { id } trips { id } }
    me: authenticatedItem { ... on User { role { canManageClients } } }
  }`, { take, skip })
  const canEdit = !!d.me?.role?.canManageClients
  return (
    <PlatformPage title="Clients & Travelers" subtitle={`${d.total} client households`} actions={canEdit ? <EntryDialog title="Add client" trigger="Add client" operator="saveClient" base={{}} fields={fields()} /> : undefined}>
      <Panel>{d.clients.length ? <RowList>{d.clients.map((c: any) => (
        <Row key={c.id}>
          <div className="min-w-0"><p className="truncate text-sm font-medium">{c.name}</p><p className="truncate text-xs text-muted-foreground">{c.email} · {c.phone || 'No phone'} · {c.source || 'No source'}</p>{c.preferences ? <p className="truncate text-xs text-muted-foreground">{c.preferences}</p> : null}</div>
          <div className="flex items-center gap-3 sm:justify-end"><div className="text-xs sm:text-right"><p className="text-sm font-medium">{money(c.lifetimeValueCents)}</p><p className="text-muted-foreground">{c.trips.length} {c.trips.length === 1 ? 'trip' : 'trips'} · {c.travelers.length} {c.travelers.length === 1 ? 'traveler' : 'travelers'}</p></div>{canEdit ? <EntryDialog title={`Edit ${c.name}`} trigger="Edit" operator="saveClient" base={{ clientId: c.id }} fields={fields(c)} /> : null}</div>
        </Row>))}</RowList> : d.total ? <Empty>No clients on this page.</Empty> : <Empty>No clients yet. Add one, or they appear here when an inquiry becomes a trip.</Empty>}</Panel>
      <DirectoryPager directory="clients" current={current} total={d.total} />
    </PlatformPage>
  )
}
