'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { runOperator } from '../actions/operators'

/** `done` hides the button once the action can no longer run, while the client link it produced stays on screen. */
export function ActionButton({ operator, input, children, variant = 'outline', confirm, linkPrefix, done }: { operator: string; input: Record<string, unknown>; children: React.ReactNode; variant?: 'outline' | 'default'; confirm?: string; linkPrefix?: string; done?: boolean }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [link, setLink] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [emailed, setEmailed] = useState<string | null>(null)
  if (done && !link && !error) return null
  return (
    <span className="inline-flex flex-col items-start gap-1">
      {done ? null : <Button size="sm" variant={variant} disabled={pending} onClick={() => {
        if (confirm && !window.confirm(confirm)) return
        setError(null)
        start(async () => { const r = await runOperator(operator, input); if (!r.success) setError(r.error); else { if (linkPrefix && (r.data as any)?.token) { setCopied(false); setEmailed((r.data as any).emailedTo || null); setLink(`${window.location.origin}${linkPrefix}${(r.data as any).token}`) }; router.refresh() } })
      }}>{pending ? 'Working' : children}</Button>}
      {link ? <span className="flex flex-wrap items-center gap-2 text-xs"><span className="break-all">Client link: {link}</span><Button size="sm" variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(link); setCopied(true) } catch { setCopied(false) } }}>{copied ? 'Copied' : 'Copy link'}</Button></span> : null}
      {link && emailed ? <span className="text-xs text-muted-foreground">Emailed to {emailed}</span> : null}
      {error ? <span className="text-xs text-red-600">{error}</span> : null}
    </span>
  )
}
