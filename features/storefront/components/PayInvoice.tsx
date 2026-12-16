'use client'

import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { PUBLIC_REQUEST_ERROR } from '@/features/dashboard/lib/security'
import { startInvoicePayment } from '../actions'

declare global { interface Window { Stripe?: any } }

function loadStripe(): Promise<any> {
  if (window.Stripe) return Promise.resolve(window.Stripe)
  return new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://js.stripe.com/v3'
    s.onload = () => resolve(window.Stripe)
    s.onerror = () => reject(new Error('Payment form could not load'))
    document.head.appendChild(s)
  })
}

export function PayInvoice({ token, publishableKey, amount }: { token: string; publishableKey: string; amount: string }) {
  const mount = useRef<HTMLDivElement>(null)
  const state = useRef<{ stripe: any; elements: any } | null>(null)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        if (!publishableKey) throw new Error('Payments are not configured')
        const uncertain = 'We couldn’t confirm the payment request. Contact your advisor before paying again.'
        let started
        try {
          started = await startInvoicePayment(token)
        } catch {
          throw new Error(uncertain)
        }
        if (!started.ok) {
          const message = started.error
          throw new Error(!message || message === PUBLIC_REQUEST_ERROR || message === 'Request failed' ? uncertain : message)
        }
        const Stripe = await loadStripe()
        const stripe = Stripe(publishableKey)
        // The card form matches the page: dark when the visitor's device is set to dark.
        const dark = window.matchMedia('(prefers-color-scheme: dark)').matches
        const elements = stripe.elements({ clientSecret: started.data.clientSecret, appearance: { theme: dark ? 'night' : 'stripe', variables: { colorPrimary: dark ? '#3b82f6' : '#1d4ed8', borderRadius: '12px', ...(dark ? { colorBackground: '#111a2e' } : {}) } } })
        if (cancelled || !mount.current) return
        elements.create('payment').mount(mount.current)
        state.current = { stripe, elements }
        setReady(true)
      } catch (e: any) { if (!cancelled) setError(e?.message || 'Payment form could not load') }
    })()
    return () => { cancelled = true }
  }, [token, publishableKey])

  return (
    <div className="space-y-3">
      <h2 className="text-lg font-semibold">Pay by card</h2>
      {!ready && !error ? <p role="status" className="text-sm text-slate-600">Loading the card form…</p> : null}
      <div ref={mount} />
      {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
      {ready ? (
        <Button disabled={busy} onClick={async () => {
          if (!state.current) return
          setBusy(true); setError(null)
          const { stripe, elements } = state.current
          const res = await stripe.confirmPayment({ elements, confirmParams: { return_url: `${window.location.origin}/invoice/${token}` } })
          if (res?.error) { setError(res.error.message || 'Payment failed'); setBusy(false) }
        }}>{busy ? 'Paying…' : `Pay ${amount}`}</Button>
      ) : null}
    </div>
  )
}
