import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getJourney } from '../lib/journey'
import { BookingForm } from '../components/BookingForm'

export async function BookJourney({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ departure?: string; travelers?: string }> }) {
  const [{ slug }, q] = await Promise.all([params, searchParams])
  const j = await getJourney(slug)
  if (!j) notFound()
  const open = j.departures.filter((d) => d.placesLeft > 0)
  if (!open.length) redirect(`/journeys/${j.slug}`)
  const first = open.find((d) => d.id === q.departure) || open[0]
  const regions = new Intl.DisplayNames(['en'], { type: 'region' })
  const countries = COUNTRY_CODES.map((c) => [c, regions.of(c) || c] as [string, string]).sort((a, b) => a[1].localeCompare(b[1]))
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-sm"><Link href={`/journeys/${j.slug}`} className="link">Back to {j.title}</Link></p>
        <h1 className="text-3xl md:text-4xl">Book {j.title}</h1>
      </div>
      <BookingForm journey={{ slug: j.slug, title: j.title, days: j.days, pricePerTravelerCents: j.pricePerTravelerCents, depositBps: j.depositBps, balanceDueDays: j.balanceDueDays, currencyCode: j.currencyCode, cancellationPolicy: j.cancellationPolicy, maxParty: j.maxParty, holdMinutes: j.holdMinutes }} departures={open} departureId={first.id} travelers={Math.min(first.placesLeft, j.maxParty, Math.max(1, Number(q.travelers) || 2))} countries={countries} />
    </div>
  )
}

// ISO 3166-1 alpha-2 codes for the nationality list.
const COUNTRY_CODES = 'AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI CV KH CM CA CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HK HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG MK NO OM PK PW PS PA PG PY PE PH PL PT QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW'.split(' ')
