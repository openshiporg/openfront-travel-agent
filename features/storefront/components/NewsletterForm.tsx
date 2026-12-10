'use client'

import { useState, useTransition } from 'react'
import { subscribeAction } from '../actions'

export function NewsletterForm() {
  const [pending, start] = useTransition(), [done, setDone] = useState(''), [error, setError] = useState('')
  if (done) return <p role="status" className="note font-semibold">{done} is on the list.</p>
  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); const email = String(new FormData(e.currentTarget).get('email') || '').trim(); setError(''); start(async () => { const r = await subscribeAction(email); if (r.ok) setDone(email); else setError(r.error) }) }}>
        <label htmlFor="news-email" className="sr-only">Your email address</label>
        <input id="news-email" name="email" type="email" required autoComplete="email" maxLength={200} placeholder="Your email address" className="field" />
        <button type="submit" disabled={pending} className="btn btn-plum">{pending ? 'Sending' : 'Subscribe'}</button>
      </form>
      {error ? <p role="alert" className="note text-red-700">{error}</p> : null}
    </div>
  )
}
