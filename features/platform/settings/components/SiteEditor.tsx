'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { saveSiteCopy } from '../actions'

type Site = { id: string; tagline: string; heroTitle: string; heroText: string; testimonialQuote: string; testimonialAuthor: string; testimonialStars: number | null; reasons: string }

/** The agency's own words on the public home page. */
export function SiteEditor({ settings }: { settings: Site }) {
  const start0 = () => ({ tagline: settings.tagline || '', heroTitle: settings.heroTitle || '', heroText: settings.heroText || '', testimonialQuote: settings.testimonialQuote || '', testimonialAuthor: settings.testimonialAuthor || '', testimonialStars: String(settings.testimonialStars || 0), reasons: settings.reasons || '' })
  const [open, setOpen] = useState(false), [v, setV] = useState(start0), [error, setError] = useState(''), [pending, start] = useTransition(), router = useRouter()
  const set = (k: keyof ReturnType<typeof start0>) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value })
  const submit = () => start(async () => {
    setError('')
    const r = await saveSiteCopy(settings.id, { ...v, testimonialStars: Number(v.testimonialStars) || 0 })
    if (!r.success) return setError(r.error)
    setOpen(false); router.refresh()
  })
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => { setV(start0()); setError(''); setOpen(true) }}>Edit</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] max-w-[min(34rem,calc(100vw-2rem))] overflow-y-auto">
          <DialogHeader><DialogTitle>Home page</DialogTitle><DialogDescription>What visitors read on your site. Leave a field empty to leave that part off the page.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1"><Label htmlFor="site-tagline">Line above the heading</Label><Input id="site-tagline" value={v.tagline} onChange={set('tagline')} maxLength={60} /></div>
            <div className="space-y-1"><Label htmlFor="site-title">Heading</Label><Input id="site-title" value={v.heroTitle} onChange={set('heroTitle')} maxLength={90} /></div>
            <div className="space-y-1"><Label htmlFor="site-text">Text under the heading</Label><Textarea id="site-text" rows={2} value={v.heroText} onChange={set('heroText')} maxLength={240} /></div>
            <div className="space-y-1"><Label htmlFor="site-quote">Client quote</Label><Textarea id="site-quote" rows={3} value={v.testimonialQuote} onChange={set('testimonialQuote')} maxLength={320} /><p className="text-xs text-muted-foreground">Use a real client&apos;s words, with their permission.</p></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1"><Label htmlFor="site-author">Client name</Label><Input id="site-author" value={v.testimonialAuthor} onChange={set('testimonialAuthor')} maxLength={60} /></div>
              <div className="space-y-1"><Label htmlFor="site-stars">Stars they gave</Label><select id="site-stars" className="h-11 w-full rounded-md border bg-background px-3 text-base md:text-sm" value={v.testimonialStars} onChange={set('testimonialStars')}>{[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n === 0 ? 'Do not show stars' : n}</option>)}</select></div>
            </div>
            <div className="space-y-1"><Label htmlFor="site-reasons">Reasons to travel with you</Label><Textarea id="site-reasons" rows={4} value={v.reasons} onChange={set('reasons')} maxLength={500} /><p className="text-xs text-muted-foreground">One per line, up to six.</p></div>
            {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null}
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={pending} onClick={submit}>{pending ? 'Saving' : 'Save'}</Button></div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
