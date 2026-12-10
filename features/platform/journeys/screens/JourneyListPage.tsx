import { query, money, day } from '../../lib/data'
import { PlatformPage, Panel, Empty, RowList, Row } from '../../components/PlatformPage'
import { StatusLabel } from '../../components/StatusLabel'
import { JourneyEditor, type JourneyValues } from '../components/JourneyEditor'

export const journeyOptions = `destinations(orderBy: { name: asc }, take: 200) { id name } suppliers(orderBy: { name: asc }, take: 200) { id name } users(orderBy: { name: asc }, take: 100) { id name } agencySettingsRecords(take: 1) { currencyCode } me: authenticatedItem { ... on User { role { canManageTrips } } }`
export const blankJourney: JourneyValues = { title: '', summary: '', description: '', included: '', itinerary: '', cancellationPolicy: '', days: '7', price: '', depositPercent: '25', balanceDueDays: '60', commissionPercent: '10', destinationId: '', supplierId: '', advisorId: '' }
const live = (trips: any[]) => trips.filter((t) => t.status !== 'cancelled')
export const bookedPlaces = (trips: any[]) => live(trips).reduce((n, t) => n + t.travelers.length, 0)

export async function JourneyListPage() {
  const d = await query(`{ journeys(orderBy: { createdAt: asc }, take: 200) { id title status days pricePerTravelerCents currencyCode destination { name } departures(orderBy: { startDate: asc }) { id startDate capacity status trips { status travelers { id } } } } ${journeyOptions} }`)
  const canEdit = !!d.me?.role?.canManageTrips, now = new Date().getTime()
  return (
    <PlatformPage title="Journeys" subtitle="Set trips with dated departures that visitors book and pay for on your site" actions={canEdit ? <JourneyEditor trigger="New journey" initial={blankJourney} destinations={d.destinations} suppliers={d.suppliers} advisors={d.users} currency={d.agencySettingsRecords[0]?.currencyCode || 'USD'} /> : undefined}>
      <Panel>{d.journeys.length ? <RowList>{d.journeys.map((j: any) => {
        const ahead = j.departures.filter((x: any) => new Date(x.startDate).getTime() > now && x.status === 'open')
        const booked = j.departures.reduce((n: number, x: any) => n + bookedPlaces(x.trips), 0)
        return (
          <Row key={j.id} href={`/dashboard/platform/journeys/${j.id}`}>
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-sm font-medium"><span className="truncate">{j.title}</span><StatusLabel status={j.status} /></p>
              <p className="truncate text-xs text-muted-foreground">{[j.destination?.name, `${j.days} days`, ahead.length ? `Next departure ${day(ahead[0].startDate)}` : 'No departure ahead'].filter(Boolean).join(' · ')}</p>
            </div>
            <div className="text-xs sm:text-right"><p className="text-sm font-medium">{money(j.pricePerTravelerCents, j.currencyCode)} per traveler</p><p className="text-muted-foreground">{ahead.length} {ahead.length === 1 ? 'date' : 'dates'} on sale · {booked} {booked === 1 ? 'place' : 'places'} booked</p></div>
          </Row>)
      })}</RowList> : <Empty>No journeys yet. Add a set trip with a price and dates, publish it, and visitors can book it on your site.</Empty>}</Panel>
    </PlatformPage>
  )
}
