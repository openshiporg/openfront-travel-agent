'use client'

import { useState } from 'react'
import Link from 'next/link'
import * as Dialog from '@radix-ui/react-dialog'
import { Menu, X } from 'lucide-react'

const LINKS: [string, string][] = [['/', 'Home'], ['/destinations', 'Destinations'], ['/journeys', 'Journeys'], ['/inquiry', 'Plan a trip'], ['/lookup', 'Find my booking']]
const icon = 'grid size-11 place-items-center rounded-lg hover:bg-black/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-current'

/** Phone menu: a full-height drawer with every page and the agency's contact details. */
export function MobileNav({ name, phone, email }: { name: string; phone?: string; email?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className={`${icon} -mr-2.5 min-[900px]:hidden`} aria-label="Open menu"><Menu className="size-6" aria-hidden /></Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-900/40 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 min-[900px]:hidden" />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 right-0 z-50 flex h-dvh w-full max-w-xs flex-col bg-slate-50 text-slate-900 shadow-xl duration-200 focus:outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-right data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right min-[900px]:hidden">
          <div className="flex items-center justify-between py-4 pl-5 pr-2.5">
            <Dialog.Title className="serif text-xl">{name || 'Menu'}</Dialog.Title>
            <Dialog.Close className={icon} aria-label="Close menu"><X className="size-6" aria-hidden /></Dialog.Close>
          </div>
          <nav aria-label="Main" className="flex-1 overflow-y-auto px-5">
            <ul className="divide-y divide-slate-200 border-y border-slate-200">
              {LINKS.map(([href, label]) => <li key={href}><Link href={href} onClick={() => setOpen(false)} className="flex min-h-14 items-center text-base font-medium focus:outline-none focus-visible:underline">{label}</Link></li>)}
            </ul>
          </nav>
          {phone || email ? (
            <div className="space-y-1 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 text-sm text-slate-700">
              {phone ? <a className="flex min-h-11 items-center underline decoration-slate-300 underline-offset-4" href={`tel:${phone.replace(/[^+\d]/g, '')}`}>{phone}</a> : null}
              {email ? <a className="flex min-h-11 items-center break-all underline decoration-slate-300 underline-offset-4" href={`mailto:${email}`}>{email}</a> : null}
            </div>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
