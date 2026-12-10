import { cache } from 'react'
import { publicRequest } from './graphql'

type Photo = { url: string; width?: number; height?: number } | null
export type Agency = { name: string; address: string; email: string; phone: string; tagline: string; heroTitle: string; heroText: string; heroPhoto: Photo; testimonialQuote: string; testimonialAuthor: string; testimonialStars: number; testimonialPhoto: Photo; reasons: string[] }
const EMPTY: Agency = { name: '', address: '', email: '', phone: '', tagline: '', heroTitle: '', heroText: '', heroPhoto: null, testimonialQuote: '', testimonialAuthor: '', testimonialStars: 0, testimonialPhoto: null, reasons: [] }
/** The agency's own name and contact details from its settings. */
export const getAgency = cache(async (): Promise<Agency> => {
  try { return (await publicRequest<{ publicAgency: Agency }>(`{ publicAgency }`)).publicAgency || EMPTY } catch { return EMPTY }
})
