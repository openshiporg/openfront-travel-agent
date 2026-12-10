'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { runOperator } from '../../actions/operators'

type Row = { tripNumber: string; bookedBy: string; paid: boolean; firstName: string; lastName: string; dateOfBirth: string; nationality: string; passportOnFile: boolean }

/** The names, dates of birth and nationalities to send the supplier for one departure. Opening it is logged. */
export function TravelerList({ departureId, label }: { departureId: string; label: string }) {
  const [open, setOpen] = useState(false), [rows, setRows] = useState<Row[] | null>(null), [error, setError] = useState(''), [copied, setCopied] = useState(false), [pending, start] = useTransition()
  const load = () => start(async () => {
    setError(''); setCopied(false)
    const r = await runOperator('departureTravelers', { departureId })
    if (!r.success) return setError(r.error)
    setRows((r.data as any).travelers); setOpen(true)
  })
  const text = (rows || []).map((r) => [r.lastName, r.firstName, r.dateOfBirth, r.nationality, r.tripNumber, r.paid ? 'paid' : 'unpaid'].join('\t')).join('\n')
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button size="sm" variant="outline" disabled={pending} onClick={load}>{pending ? 'Opening' : 'Traveler list'}</Button>
      {error ? <span role="alert" className="text-xs text-red-600">{error}</span> : null}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] max-w-[min(44rem,calc(100vw-2rem))] overflow-y-auto">
          <DialogHeader><DialogTitle>Travelers departing {label}</DialogTitle><DialogDescription>For the supplier booking. Names are as typed from each passport. Each time this list is opened is recorded.</DialogDescription></DialogHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-muted-foreground"><tr><th className="py-2 pr-3 font-medium">Name</th><th className="py-2 pr-3 font-medium">Born</th><th className="py-2 pr-3 font-medium">Nationality</th><th className="py-2 pr-3 font-medium">Passport expiry</th><th className="py-2 font-medium">Booking</th></tr></thead>
              <tbody className="divide-y">{(rows || []).map((r, n) => <tr key={n}><td className="py-2 pr-3">{r.lastName}, {r.firstName}</td><td className="py-2 pr-3 tabular-nums">{r.dateOfBirth || 'Not given'}</td><td className="py-2 pr-3">{r.nationality}</td><td className="py-2 pr-3">{r.passportOnFile ? 'On file' : 'Missing'}</td><td className="py-2">{r.tripNumber} · {r.paid ? 'paid' : 'unpaid'}</td></tr>)}</tbody>
            </table>
          </div>
          <div className="flex justify-end"><Button variant="outline" size="sm" onClick={async () => { await navigator.clipboard.writeText(text); setCopied(true) }}>{copied ? 'Copied' : 'Copy list'}</Button></div>
        </DialogContent>
      </Dialog>
    </span>
  )
}
