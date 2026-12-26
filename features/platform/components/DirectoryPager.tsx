const PAGE_SIZE = 200

export type DirectoryProps = { searchParams: Promise<{ page?: string | string[] }> }

export function directoryWindow(value: string | string[] | undefined) {
  const page = typeof value === 'string' && /^[1-9][0-9]*$/.test(value) ? Number(value) : 1
  // Keep skip within GraphQL's signed Int range.
  const current = page <= 1 + Math.floor(2147483647 / PAGE_SIZE) ? page : 1
  return { current, take: PAGE_SIZE, skip: (current - 1) * PAGE_SIZE }
}

export function DirectoryPager({ directory, current, total }: {
  directory: 'clients' | 'suppliers'
  current: number
  total: number
}) {
  const last = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const href = (page: number) => `/dashboard/platform/${directory}?page=${page}`
  const link = 'inline-flex min-h-11 items-center underline'
  if (current > last) return <a className={link} href={href(last)}>Back to {directory}</a>
  if (last === 1) return null
  return (
    <nav aria-label={directory + ' pages'} className="flex flex-wrap items-center gap-4 text-sm">
      {current > 1 ? <a className={link} href={href(current - 1)}>Previous {directory}</a> : null}
      <span className="text-muted-foreground">Page {current} of {last}</span>
      {current < last ? <a className={link} href={href(current + 1)}>Next {directory}</a> : null}
    </nav>
  )
}
