'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'

type Action = (form: FormData) => Promise<{ success: true } | { success: false; error: string }>

/** Pick a photo and it is saved straight away. */
export function PhotoUpload({ action, fields, label }: { action: Action; fields: Record<string, string>; label: string }) {
  const input = useRef<HTMLInputElement>(null)
  const [pending, start] = useTransition(), [error, setError] = useState(''), router = useRouter()
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label={label} onChange={(e) => {
        const file = e.target.files?.[0]; if (!file) return
        if (file.size > 5 * 1024 * 1024) { setError('The photo must be 5 MB or smaller'); e.target.value = ''; return }
        const form = new FormData(); form.set('photo', file); for (const [k, v] of Object.entries(fields)) form.set(k, v)
        setError('')
        start(async () => { const r = await action(form); if (!r.success) setError(r.error); else router.refresh(); if (input.current) input.current.value = '' })
      }} />
      <Button size="sm" variant="outline" disabled={pending} onClick={() => input.current?.click()}>{pending ? 'Uploading' : label}</Button>
      {error ? <span role="alert" className="text-xs text-red-600">{error}</span> : null}
    </span>
  )
}
