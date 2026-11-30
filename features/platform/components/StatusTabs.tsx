import Link from 'next/link'

/** Raised pill in a recessed track; URL-driven so it works from server pages. */
export function StatusTabs({ tabs, active, hrefFor }: { tabs: { key: string; label: string; count?: number | null }[]; active: string; hrefFor: (key: string) => string }) {
  return (
    <nav aria-label="Filter by status" className="max-w-full">
      {/* Wraps onto more rows on a phone so every tab stays in view. */}
      <div className="inline-flex max-w-full flex-wrap gap-1 rounded-lg bg-muted p-1">
        {tabs.map((tab) => (
          <Link key={tab.key} href={hrefFor(tab.key)} scroll={false}
            className={`whitespace-nowrap inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-3 text-sm ${active === tab.key ? 'bg-background font-medium shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>
            {tab.label}{typeof tab.count === 'number' ? <span className="ml-1.5 font-mono text-xs text-muted-foreground">{tab.count}</span> : null}
          </Link>
        ))}
      </div>
    </nav>
  )
}
