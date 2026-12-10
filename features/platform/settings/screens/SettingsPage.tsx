import { query, money } from '../../lib/data'
import { PlatformPage, Panel, Empty } from '../../components/PlatformPage'
import { AgencyEditor } from '../components/AgencyEditor'
import { SiteEditor } from '../components/SiteEditor'
import { PhotoUpload } from '../../journeys/components/PhotoUpload'
import { uploadSitePhoto } from '../../journeys/actions'

export async function SettingsPage() {
  const d = await query(`{ agencySettingsRecords(take: 1) { id name address email phone defaultPlanningFeeCents refundApprovalThresholdCents hostAgencySplitBps currencyCode tagline heroTitle heroText testimonialQuote testimonialAuthor testimonialStars reasons heroPhoto { url } testimonialPhoto { url } } me: authenticatedItem { ... on User { role { canManageSettings } } } }`)
  const s = d.agencySettingsRecords[0]
  const canEdit = !!(s && d.me?.role?.canManageSettings)
  return (
    <PlatformPage title="Settings" subtitle="Agency details and money defaults">
      <Panel title="Agency" action={canEdit ? <AgencyEditor settings={s} /> : undefined}>{s ? (
        <dl className="space-y-2 text-sm">
          {[['Name', s.name], ['Address', s.address], ['Email', s.email], ['Phone', s.phone], ['Default planning fee', money(s.defaultPlanningFeeCents, s.currencyCode)], ['Refund approval above', money(s.refundApprovalThresholdCents, s.currencyCode)], ['Host agency split', `${(s.hostAgencySplitBps / 100).toFixed(2)}%`], ['Currency', s.currencyCode]].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4"><dt className="text-muted-foreground">{k}</dt><dd className="text-right">{v}</dd></div>))}
        </dl>) : <Empty>Agency details are not set up yet</Empty>}</Panel>
      {s ? (
        <Panel title="Home page" action={canEdit ? <SiteEditor settings={s} /> : undefined}>
          <dl className="space-y-2 text-sm">
            {[['Line above the heading', s.tagline], ['Heading', s.heroTitle], ['Text under the heading', s.heroText], ['Client quote', s.testimonialQuote ? `“${s.testimonialQuote}” ${s.testimonialAuthor}${s.testimonialStars ? ` · ${s.testimonialStars} stars` : ''}` : ''], ['Reasons to travel with you', (s.reasons || '').split('\n').filter(Boolean).join(' · ')]].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4"><dt className="shrink-0 text-muted-foreground">{k}</dt><dd className="text-right">{v || 'Not written, so it is left off the page'}</dd></div>))}
          </dl>
          <div className="mt-4 grid gap-4 border-t pt-4 sm:grid-cols-2">
            {([['heroPhoto', 'Photo behind the heading', 'aspect-[16/9]'], ['testimonialPhoto', 'Photo beside the client quote', 'aspect-square max-w-40 rounded-full']] as const).map(([field, name, shape]) => (
              <div key={field} className="space-y-2">
                <p className="text-sm text-muted-foreground">{name}</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {s[field]?.url ? <img src={s[field].url} alt="" className={`w-full rounded-md object-cover ${shape}`} /> : <p className="text-sm">{field === 'heroPhoto' ? 'None yet. The first destination photo is used.' : 'None yet.'}</p>}
                {canEdit ? <PhotoUpload action={uploadSitePhoto} fields={{ id: s.id, field }} label={s[field]?.url ? 'Replace photo' : 'Upload photo'} /> : null}
              </div>))}
          </div>
        </Panel>) : null}
    </PlatformPage>
  )
}
