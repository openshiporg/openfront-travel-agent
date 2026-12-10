import { ShieldCheck, Map, LayoutDashboard, Inbox, Plane, Percent, Users, Building2, FileText, ListChecks, CreditCard, Settings, LucideIcon, Store } from 'lucide-react'

export interface PlatformNavItem {
  title: string
  href: string
  color: string
  description: string
  icon: LucideIcon
  group?: string
}

export interface PlatformNavGroup {
  id: string
  title: string
  icon: LucideIcon
  items: PlatformNavItem[]
}

export const platformNavItems: PlatformNavItem[] = [
  { title: 'Dashboard',   href: '/platform/overview',    color: 'blue',    description: 'Payments due, commissions, trips traveling now and open inquiries.', icon: LayoutDashboard, group: 'standalone' },
  { title: 'Inquiries',   href: '/platform/inquiries',   color: 'orange',  description: 'Lead pipeline from first contact to won or lost.',                   icon: Inbox,           group: 'standalone' },
  { title: 'Trips',       href: '/platform/trips',       color: 'teal',    description: 'Trip workspaces: proposals, components, itinerary and payments.',   icon: Plane,           group: 'standalone' },
  { title: 'Journeys',    href: '/platform/journeys',    color: 'rose',    description: 'Set trips with dated departures that visitors book and pay for online.', icon: Map,           group: 'standalone' },
  { title: 'Commissions', href: '/platform/commissions', color: 'emerald', description: 'Expected, received and short-paid supplier commissions.',            icon: Percent,         group: 'standalone' },
  { title: 'Invoices',    href: '/platform/invoices',    color: 'indigo',  description: 'Client invoices and collection status.',                             icon: FileText,        group: 'standalone' },
  { title: 'Approvals',   href: '/platform/approvals',   color: 'amber',   description: 'Second-person approvals for refunds, over-payments and write-offs.', icon: ShieldCheck,      group: 'standalone' },
  { title: 'Tasks',       href: '/platform/tasks',       color: 'purple',  description: 'Payment reminders, passport checks and follow-ups.',                 icon: ListChecks,      group: 'standalone' },

  { title: 'Clients & Travelers', href: '/platform/clients',   color: 'cyan', description: 'Client households and their travelers.',                           icon: Users,     group: 'directory' },
  { title: 'Suppliers',           href: '/platform/suppliers', color: 'pink', description: 'Hotels, cruise lines, tour operators and their commission terms.', icon: Building2, group: 'directory' },

  { title: 'Payment Providers', href: '/platform/payment-providers', color: 'slate', description: 'Configure payment gateways.',                         icon: CreditCard, group: 'configuration' },
  { title: 'Settings',          href: '/platform/settings',          color: 'slate', description: 'Agency details, what your site says, planning fee and host-agency split.', icon: Settings,   group: 'configuration' },
  { title: 'Logo',           href: '/platform/store',          color: 'slate', description: 'The mark beside your agency name on the public site.', icon: Store,   group: 'configuration' },
]

export const platformStandaloneItems = platformNavItems.filter((item) => item.group === 'standalone')

export const platformNavGroups: PlatformNavGroup[] = [
  { id: 'directory',     title: 'Directory',     icon: Users,    items: platformNavItems.filter((i) => i.group === 'directory') },
  { id: 'configuration', title: 'Configuration', icon: Settings, items: platformNavItems.filter((i) => i.group === 'configuration') },
]

export function getPlatformNavItemsWithBasePath(basePath: string) {
  return platformNavItems.map((item) => ({ ...item, href: `${basePath}${item.href}` }))
}
