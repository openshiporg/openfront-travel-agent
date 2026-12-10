'use server'

import { revalidatePath } from 'next/cache'
import { keystoneClient } from '@/features/dashboard/lib/keystoneClient'

export type SiteInput = { tagline: string; heroTitle: string; heroText: string; testimonialQuote: string; testimonialAuthor: string; testimonialStars: number; reasons: string }

/** Saves the words on the public home page. An empty field leaves that part off the page. */
export async function saveSiteCopy(id: string, input: SiteInput): Promise<{ success: true } | { success: false; error: string }> {
  const limits: [keyof SiteInput, string, number][] = [['tagline', 'Line above the heading', 60], ['heroTitle', 'Heading', 90], ['heroText', 'Text under the heading', 240], ['testimonialQuote', 'Client quote', 320], ['testimonialAuthor', 'Client name', 60], ['reasons', 'Reasons', 500]]
  for (const [k, label, max] of limits) if (String(input[k] ?? '').trim().length > max) return { success: false, error: `${label} must be ${max} characters or fewer` }
  if (!Number.isInteger(input.testimonialStars) || input.testimonialStars < 0 || input.testimonialStars > 5) return { success: false, error: 'Stars must be 0 to 5' }
  if (input.testimonialQuote.trim() && !input.testimonialAuthor.trim()) return { success: false, error: 'Add the name of the client who said it' }
  const res = await keystoneClient(
    `mutation($id: ID!, $data: AgencySettingsUpdateInput!) { updateAgencySettings(where: { id: $id }, data: $data) { id } }`,
    { id, data: { tagline: input.tagline.trim(), heroTitle: input.heroTitle.trim(), heroText: input.heroText.trim(), testimonialQuote: input.testimonialQuote.trim(), testimonialAuthor: input.testimonialAuthor.trim(), testimonialStars: input.testimonialStars, reasons: input.reasons.split(/\r?\n/).map((r) => r.trim()).filter(Boolean).slice(0, 6).join('\n') } }
  )
  if (!res.success) return { success: false, error: res.error }
  revalidatePath('/', 'layout')
  return { success: true }
}

export type AgencyInput = { name: string; address: string; email: string; phone: string; defaultPlanningFeeCents: number; refundApprovalThresholdCents: number; hostAgencySplitBps: number }

/** Saves the agency's own details and money defaults. Only people who may manage settings can save. */
export async function saveAgencySettings(id: string, input: AgencyInput): Promise<{ success: true } | { success: false; error: string }> {
  const name = input.name.trim(), email = input.email.trim()
  if (!name) return { success: false, error: 'Agency name is required' }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { success: false, error: 'Enter a valid email address' }
  for (const [label, v, max] of [['Default planning fee', input.defaultPlanningFeeCents, 100000000], ['Refund approval amount', input.refundApprovalThresholdCents, 100000000], ['Host agency split', input.hostAgencySplitBps, 10000]] as const) {
    if (!Number.isInteger(v) || v < 0 || v > max) return { success: false, error: `${label} is not a valid amount` }
  }
  const res = await keystoneClient(
    `mutation($id: ID!, $data: AgencySettingsUpdateInput!) { updateAgencySettings(where: { id: $id }, data: $data) { id } }`,
    { id, data: { name: name.slice(0, 200), address: input.address.trim().slice(0, 300), email: email.slice(0, 254), phone: input.phone.trim().slice(0, 80), defaultPlanningFeeCents: input.defaultPlanningFeeCents, refundApprovalThresholdCents: input.refundApprovalThresholdCents, hostAgencySplitBps: input.hostAgencySplitBps } }
  )
  if (!res.success) return { success: false, error: res.error }
  revalidatePath('/', 'layout')
  return { success: true }
}
