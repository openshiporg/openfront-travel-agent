'use server'

import { revalidatePath } from 'next/cache'
import { keystoneClient } from '@/features/dashboard/lib/keystoneClient'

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
