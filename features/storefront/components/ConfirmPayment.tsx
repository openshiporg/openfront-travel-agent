'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { PUBLIC_REQUEST_ERROR } from '@/features/dashboard/lib/security'
import { confirmInvoicePaymentAction } from '../actions'

export function ConfirmPayment({ token, paymentIntentId }: { token: string; paymentIntentId: string }) {
  const router = useRouter()
  const [state, setState] = useState<{ status: string; number?: string; error?: string } | null>(null)
  useEffect(() => {
    let active = true
    let timer: ReturnType<typeof setTimeout> | undefined
    let tries = 0
    setState(null)
    const attempt = async () => {
      if (!active) return
      let r
      try {
        r = await confirmInvoicePaymentAction(token, paymentIntentId)
      } catch {
        if (active) setState({ status: 'error', error: PUBLIC_REQUEST_ERROR })
        return
      }
      if (!active) return
      if (!r.ok) return setState({ status: 'error', error: r.error })
      if (r.data.status === 'refunded') return setState({ status: 'refunded', error: r.data.message })
      if (r.data.status === 'succeeded') { setState({ status: 'succeeded', number: r.data.number }); router.refresh(); return }
      if (++tries < 8) timer = setTimeout(attempt, 1500); else setState({ status: r.data.status })
    }
    attempt()
    return () => {
      active = false
      if (timer !== undefined) clearTimeout(timer)
    }
  }, [token, paymentIntentId, router])
  if (!state) return <p role="status" className="text-sm">Confirming your payment…</p>
  if (state.status === 'succeeded') return <p role="status" className="text-sm font-medium">Payment received.</p>
  if (state.status === 'error' && (state.error === PUBLIC_REQUEST_ERROR || state.error === 'Request failed')) {
    return <p role="alert" className="text-sm text-red-700">We couldn’t confirm your payment. Contact your advisor before paying again.</p>
  }
  return <p role="alert" className="text-sm text-red-700">{state.error || `Payment is ${state.status}. Refresh in a moment or contact your advisor.`}</p>
}
