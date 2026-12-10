'use server'

import { revalidatePath } from 'next/cache'
import { keystoneClient } from '@/features/dashboard/lib/keystoneClient'

const MAX_BYTES = 5 * 1024 * 1024
type Saved = { success: true } | { success: false; error: string }

function photoFrom(form: FormData): File | string {
  const file = form.get('photo')
  if (!(file instanceof File) || !file.size) return 'Choose a photo'
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return 'Use a JPG, PNG or WebP photo'
  if (file.size > MAX_BYTES) return 'The photo must be 5 MB or smaller'
  return file
}

/** The photo on the journey's card and page. */
export async function uploadJourneyPhoto(form: FormData): Promise<Saved> {
  const file = photoFrom(form), id = String(form.get('id') || '')
  if (typeof file === 'string') return { success: false, error: file }
  const res = await keystoneClient(`mutation($id: ID!, $photo: ImageFieldInput) { updateJourney(where: { id: $id }, data: { photo: $photo }) { id } }`, { id, photo: { upload: file } })
  if (!res.success) return { success: false, error: res.error }
  revalidatePath('/', 'layout')
  return { success: true }
}

/** The large photo behind the home page heading, or the photo beside the client quote. */
export async function uploadSitePhoto(form: FormData): Promise<Saved> {
  const file = photoFrom(form), id = String(form.get('id') || ''), field = String(form.get('field') || '')
  if (typeof file === 'string') return { success: false, error: file }
  if (!['heroPhoto', 'testimonialPhoto'].includes(field)) return { success: false, error: 'Unknown photo' }
  const res = await keystoneClient(`mutation($id: ID!, $data: AgencySettingsUpdateInput!) { updateAgencySettings(where: { id: $id }, data: $data) { id } }`, { id, data: { [field]: { upload: file } } })
  if (!res.success) return { success: false, error: res.error }
  revalidatePath('/', 'layout')
  return { success: true }
}
