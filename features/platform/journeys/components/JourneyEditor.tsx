'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { runOperator } from '../../actions/operators'
import { toCents } from '../../lib/cents'

type Option = { id: string; name: string }
export type JourneyValues = { id?: string; title: string; summary: string; description: string; included: string; itinerary: string; cancellationPolicy: string; days: string; price: string; depositPercent: string; balanceDueDays: string; commissionPercent: string; destinationId: string; supplierId: string; advisorId: string }

const select = 'h-11 w-full rounded-md border bg-background px-3 text-base md:text-sm'

/** Everything a visitor reads about a set trip, and the money terms they accept when they book it. */
export function JourneyEditor({ trigger, initial, destinations, suppliers, advisors, currency }: { trigger: string; initial: JourneyValues; destinations: Option[]; suppliers: Option[]; advisors: Option[]; currency: string }) {
  const [open, setOpen] = useState(false), [v, setV] = useState(initial), [error, setError] = useState(''), [pending, start] = useTransition(), router = useRouter()
  const set = (k: keyof JourneyValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value })
  const text = (k: keyof JourneyValues, label: string, props: React.ComponentProps<typeof Input> = {}) => <div className="space-y-1"><Label htmlFor={`journey-${k}`}>{label}</Label><Input id={`journey-${k}`} value={v[k] as string} onChange={set(k)} {...props} /></div>
  const area = (k: keyof JourneyValues, label: string, rows: number, help?: string) => <div className="space-y-1"><Label htmlFor={`journey-${k}`}>{label}</Label><Textarea id={`journey-${k}`} rows={rows} value={v[k] as string} onChange={set(k)} />{help ? <p className="text-xs text-muted-foreground">{help}</p> : null}</div>
  const pick = (k: keyof JourneyValues, label: string, options: Option[], none: string) => <div className="space-y-1"><Label htmlFor={`journey-${k}`}>{label}</Label><select id={`journey-${k}`} className={select} value={v[k] as string} onChange={set(k)}><option value="">{none}</option>{options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></div>
  const submit = () => start(async () => {
    setError('')
    const price = toCents(v.price)
    if (price === null) return setError('Price per traveler: enter an amount above zero with at most two decimals')
    const r = await runOperator('saveJourney', { ...(v.id ? { journeyId: v.id } : {}), title: v.title, summary: v.summary, description: v.description, included: v.included, itinerary: v.itinerary, cancellationPolicy: v.cancellationPolicy, days: v.days, pricePerTravelerCents: price, depositPercent: v.depositPercent, balanceDueDays: v.balanceDueDays, commissionPercent: v.commissionPercent, destinationId: v.destinationId || null, supplierId: v.supplierId || null, advisorId: v.advisorId || null })
    if (!r.success) return setError(r.error)
    setOpen(false)
    const id = (r.data as any)?.id
    if (!v.id && id) router.push(`/dashboard/platform/journeys/${id}`); else router.refresh()
  })
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => { setV(initial); setError(''); setOpen(true) }}>{trigger}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] max-w-[min(40rem,calc(100vw-2rem))] overflow-y-auto">
          <DialogHeader><DialogTitle>{v.id ? 'Edit journey' : 'New journey'}</DialogTitle><DialogDescription>A set trip visitors can book and pay for on your site. It stays a draft until you publish it.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            {text('title', 'Title', { maxLength: 120 })}
            {text('summary', 'One-line description (shown on the card)', { maxLength: 160 })}
            <div className="grid gap-4 sm:grid-cols-2">
              {pick('destinationId', 'Destination', destinations, 'None')}
              {pick('supplierId', 'Supplier who runs it', suppliers, 'None')}
              {text('days', 'Length in days', { inputMode: 'numeric' })}
              {text('price', `Price per traveler (${currency})`, { inputMode: 'decimal' })}
              {text('depositPercent', 'Deposit at booking (%)', { inputMode: 'decimal' })}
              {text('balanceDueDays', 'Balance due (days before departure)', { inputMode: 'numeric' })}
              {text('commissionPercent', 'Supplier commission (%)', { inputMode: 'decimal' })}
              {pick('advisorId', 'Advisor who looks after bookings', advisors, 'Me')}
            </div>
            <p className="text-xs text-muted-foreground">Deposit 0 or 100 means the whole price is paid at booking. A booking made after the balance date also pays in full.</p>
            {area('description', 'About the trip', 4)}
            {area('included', 'What is included', 4, 'One item per line.')}
            {area('itinerary', 'Day by day', 6, 'One day per line, as "Title: what happens". It becomes the itinerary of every booking.')}
            {area('cancellationPolicy', 'Cancellation terms', 3, 'Travelers must accept these before they pay. They are saved with each booking.')}
            {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null}
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={pending} onClick={submit}>{pending ? 'Saving' : 'Save'}</Button></div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
