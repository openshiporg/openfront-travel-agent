import { notFound } from 'next/navigation'
import { query, money, day } from '../../lib/data'
import { PlatformPage, Panel, Empty, RowList, Row } from '../../components/PlatformPage'
import { StatusLabel } from '../../components/StatusLabel'
import { ActionButton } from '../../components/ActionButton'
import { EntryDialog } from '../../components/EntryDialog'
import { itineraryText } from '@/features/keystone/lib/journey-booking'
import { JourneyEditor } from '../components/JourneyEditor'
import { PhotoUpload } from '../components/PhotoUpload'
import { uploadJourneyPhoto } from '../actions'
import { TravelerList } from '../components/TravelerList'
import { journeyOptions, bookedPlaces } from './JourneyListPage'

const iso = (v: string) => new Date(v).toISOString().slice(0, 10)

export async function JourneyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const d = await query(`query($id: ID!) { journey(where: { id: $id }) { id title slug status summary description included cancellationPolicy itinerary days pricePerTravelerCents depositBps balanceDueDays commissionBps currencyCode photo { url } destination { id name photo { url } } supplier { id name } advisor { id name }
    departures(orderBy: { startDate: asc }) { id startDate capacity status trips(orderBy: { createdAt: desc }) { id tripNumber status createdAt client { name email } travelers { id } totalCollectedCents balanceDueCents currencyCode } } } ${journeyOptions} }`, { id })
  const j = d.journey
  if (!j) notFound()
  const canEdit = !!d.me?.role?.canManageTrips, now = new Date().getTime()
  const photo = j.photo?.url || j.destination?.photo?.url
  const terms = j.depositBps > 0 && j.depositBps < 10000 ? `${j.depositBps / 100}% deposit at booking, balance ${j.balanceDueDays} days before departure` : 'Whole price paid at booking'
  const bookings = j.departures.flatMap((x: any) => x.trips.map((t: any) => ({ ...t, startDate: x.startDate })))
  return (
    <PlatformPage title={j.title} subtitle={[j.destination?.name, `${j.days} days`, `${money(j.pricePerTravelerCents, j.currencyCode)} per traveler`].filter(Boolean).join(' · ')} crumbs={[{ label: 'Journeys', href: '/dashboard/platform/journeys' }, { label: j.title }]}
      actions={canEdit ? <div className="flex flex-wrap items-start gap-2">
        <JourneyEditor trigger="Edit" destinations={d.destinations} suppliers={d.suppliers} advisors={d.users} currency={j.currencyCode} initial={{ id: j.id, title: j.title, summary: j.summary, description: j.description, included: j.included, itinerary: itineraryText(j.itinerary), cancellationPolicy: j.cancellationPolicy, days: String(j.days), price: (j.pricePerTravelerCents / 100).toFixed(2), depositPercent: String(j.depositBps / 100), balanceDueDays: String(j.balanceDueDays), commissionPercent: String(j.commissionBps / 100), destinationId: j.destination?.id || '', supplierId: j.supplier?.id || '', advisorId: j.advisor?.id || '' }} />
        {j.status === 'published' ? <ActionButton operator="setJourneyStatus" input={{ journeyId: j.id, status: 'archived' }} confirm="Take this journey off your site? Bookings already made are kept.">Take off the site</ActionButton> : <ActionButton operator="setJourneyStatus" input={{ journeyId: j.id, status: 'published' }} variant="default">Publish on the site</ActionButton>}
      </div> : undefined}>
      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <Panel title="On your site" action={<StatusLabel status={j.status} />}>
          <dl className="space-y-2 text-sm">
            {[['Card line', j.summary || 'Not written yet'], ['Payment', terms], ['Supplier', j.supplier?.name || 'None'], ['Commission', `${(j.commissionBps / 100).toFixed(2)}%`], ['Bookings go to', j.advisor?.name || 'Nobody yet'], ['Day-by-day plan', `${(j.itinerary || []).length} of ${j.days} days written`], ['Cancellation terms', j.cancellationPolicy]].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4"><dt className="shrink-0 text-muted-foreground">{k}</dt><dd className="text-right">{v}</dd></div>))}
          </dl>
          {j.status === 'published' ? <p className="pt-3 text-sm"><a className="underline underline-offset-4" href={`/journeys/${j.slug}`} target="_blank" rel="noreferrer">Open the public page</a></p> : null}
        </Panel>
        <Panel title="Photo" action={canEdit ? <PhotoUpload action={uploadJourneyPhoto} fields={{ id: j.id }} label={j.photo?.url ? 'Replace photo' : 'Upload photo'} /> : undefined}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photo ? <img src={photo} alt="" className="aspect-[3/2] w-full rounded-md object-cover" /> : <Empty>No photo yet</Empty>}
          {!j.photo?.url && photo ? <p className="pt-2 text-xs text-muted-foreground">Showing the destination photo until this journey has its own.</p> : null}
        </Panel>
      </div>
      <Panel title="Departures" action={canEdit ? <EntryDialog title="Add departure" trigger="Add departure" operator="saveDeparture" base={{ journeyId: j.id }} fields={[{ name: 'startDate', label: 'Departure date', kind: 'date' }, { name: 'capacity', label: 'Places', initial: '12' }]} /> : undefined}>
        {j.departures.length ? <RowList>{j.departures.map((x: any) => {
          const booked = bookedPlaces(x.trips), past = new Date(x.startDate).getTime() <= now
          return (
            <Row key={x.id}>
              <div className="min-w-0"><p className="flex items-center gap-2 text-sm font-medium">{day(x.startDate)}<StatusLabel status={past ? 'departed' : x.status === 'open' ? 'on_sale' : 'closed'} /></p><p className="text-xs text-muted-foreground">{booked} of {x.capacity} places booked</p></div>
              <div className="flex flex-wrap items-start gap-2">
                {canEdit && booked ? <TravelerList departureId={x.id} label={day(x.startDate)} /> : null}
              {canEdit && !past ? <>
                <EntryDialog title={`Edit ${day(x.startDate)}`} trigger="Edit" operator="saveDeparture" base={{ departureId: x.id }} fields={[{ name: 'startDate', label: 'Departure date', kind: 'date', initial: iso(x.startDate) }, { name: 'capacity', label: 'Places', initial: String(x.capacity) }]} />
                <ActionButton operator="setDepartureStatus" input={{ departureId: x.id, status: x.status === 'open' ? 'closed' : 'open' }}>{x.status === 'open' ? 'Stop selling' : 'Put back on sale'}</ActionButton>
              </> : null}
              </div>
            </Row>)
        })}</RowList> : <Empty>No departures yet. Add a date before publishing.</Empty>}
      </Panel>
      <Panel title="Bookings">
        {bookings.length ? <RowList>{bookings.map((t: any) => (
          <Row key={t.id} href={`/dashboard/platform/trips/${t.id}`}>
            <div className="min-w-0"><p className="flex items-center gap-2 text-sm font-medium"><span className="truncate">{t.client?.name || 'Client'}</span><StatusLabel status={t.status} /></p><p className="truncate text-xs text-muted-foreground">{[t.tripNumber, `Departs ${day(t.startDate)}`, `${t.travelers.length} ${t.travelers.length === 1 ? 'traveler' : 'travelers'}`, `Booked ${day(t.createdAt)}`].join(' · ')}</p></div>
            <div className="text-xs sm:text-right"><p className="text-sm font-medium">{money(t.totalCollectedCents, t.currencyCode)} paid</p><p className="text-muted-foreground">{money(t.balanceDueCents, t.currencyCode)} due</p></div>
          </Row>))}</RowList> : <Empty>No bookings yet. A booking made on your site appears here and in Trips, with a task for its advisor once it is paid.</Empty>}
      </Panel>
    </PlatformPage>
  )
}
