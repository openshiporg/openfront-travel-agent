'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { saveAgencySettings } from '../actions'

type Settings = { id: string; name: string; address: string; email: string; phone: string; defaultPlanningFeeCents: number; refundApprovalThresholdCents: number; hostAgencySplitBps: number; currencyCode: string }

/** "450" or "450.50" to cents; zero is allowed. */
const cents = (v: string) => (/^\d+(\.\d{1,2})?$/.test(v.trim()) ? Math.round(Number(v) * 100) : null)

export function AgencyEditor({ settings }: { settings: Settings }) {
  const start0 = () => ({ name: settings.name || '', address: settings.address || '', email: settings.email || '', phone: settings.phone || '', fee: (settings.defaultPlanningFeeCents / 100).toFixed(2), threshold: (settings.refundApprovalThresholdCents / 100).toFixed(2), split: String(settings.hostAgencySplitBps / 100) })
  const [open, setOpen] = useState(false), [v, setV] = useState(start0), [error, setError] = useState(''), [pending, start] = useTransition(), router = useRouter()
  const field = (key: keyof ReturnType<typeof start0>, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-1"><Label htmlFor={`agency-${key}`}>{label}</Label><Input id={`agency-${key}`} value={v[key]} onChange={(e) => setV({ ...v, [key]: e.target.value })} {...props} /></div>
  )
  const submit = () => start(async () => {
    setError('')
    const fee = cents(v.fee), threshold = cents(v.threshold)
    if (fee === null) return setError('Default planning fee: enter an amount with at most two decimals')
    if (threshold === null) return setError('Refund approval amount: enter an amount with at most two decimals')
    if (!/^\d+(\.\d{1,2})?$/.test(v.split.trim()) || Number(v.split) > 100) return setError('Host agency split must be 0 to 100 percent with at most two decimals')
    const r = await saveAgencySettings(settings.id, { name: v.name, address: v.address, email: v.email, phone: v.phone, defaultPlanningFeeCents: fee, refundApprovalThresholdCents: threshold, hostAgencySplitBps: Math.round(Number(v.split) * 100) })
    if (!r.success) return setError(r.error)
    setOpen(false); router.refresh()
  })
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => { setV(start0()); setError(''); setOpen(true) }}>Edit</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] max-w-[min(30rem,calc(100vw-2rem))] overflow-y-auto">
          <DialogHeader><DialogTitle>Agency details</DialogTitle><DialogDescription>Clients see the name, address, email and phone on your site and in emails.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            {field('name', 'Agency name', { maxLength: 200, autoComplete: 'organization' })}
            {field('address', 'Address', { maxLength: 300, autoComplete: 'street-address' })}
            {field('email', 'Email clients reply to', { type: 'email', maxLength: 254, autoComplete: 'email' })}
            {field('phone', 'Phone', { type: 'tel', maxLength: 80, autoComplete: 'tel' })}
            {field('fee', `Default planning fee (${settings.currencyCode})`, { inputMode: 'decimal' })}
            {field('threshold', `Refunds above this need a second person (${settings.currencyCode})`, { inputMode: 'decimal' })}
            {field('split', 'Host agency split (%)', { inputMode: 'decimal' })}
            {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null}
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={pending} onClick={submit}>{pending ? 'Saving' : 'Save'}</Button></div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
