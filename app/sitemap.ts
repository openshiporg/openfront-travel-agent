import type { MetadataRoute } from 'next'
import { getBaseUrl } from '@/features/dashboard/lib/getBaseUrl'
import { publicRequest } from '@/features/storefront/lib/graphql'

export const dynamic = 'force-dynamic'

/** Public pages only: home, the request form, the booking finder and every listed destination. Private client links are never listed. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = await getBaseUrl()
  let slugs: string[] = []
  try { slugs = ((await publicRequest<{ publicDestinations: { slug: string }[] }>(`{ publicDestinations }`)).publicDestinations || []).map((d) => d.slug).filter(Boolean) } catch {}
  return ['', '/destinations', '/inquiry', '/lookup', ...slugs.map((s) => `/destinations/${s}`)].map((path) => ({ url: `${base}${path}` }))
}
