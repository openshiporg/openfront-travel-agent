import { notFound } from 'next/navigation'
// Any address that is not a page shows the shop's own "page not found" with its header and footer.
export const dynamic = 'force-dynamic'
export default function Missing() { notFound() }
