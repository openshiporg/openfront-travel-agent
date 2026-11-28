import type { MetadataRoute } from 'next'

/** Search engines may read the public pages; staff pages and private client links stay out of the index. */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: '*', allow: '/', disallow: ['/dashboard', '/api', '/oauth', '/proposal', '/invoice', '/itinerary', '/trip'] }] }
}
