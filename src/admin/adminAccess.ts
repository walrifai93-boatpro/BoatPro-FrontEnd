// ---------------------------------------------------------------------------
// Which admin-console screens each team permission opens.
//
// One table, read by the route guard and the sidebar (AdminLayout.tsx) and by
// the Team & Access page, so they cannot disagree about what a grant means.
// The backend's adminTeamAccess firewall enforces the same grants on every
// endpoint behind these screens; this only decides what a member is shown.
//
// Owners (every admin from before the team existed) open everything.
// ---------------------------------------------------------------------------
import { useAuth } from '../auth'
import type { AdminAccess } from '../api/adminTeam'

export const ADMIN_VERTICALS = ['boat', 'marina', 'fuel', 'maintenance'] as const

/** `'owner'` = never grantable; otherwise any one of these opens the page. */
type Rule = { area?: string; any: readonly string[] } | 'owner'

const view = (area: string): Rule => ({ area, any: [`${area}:view`] })

const VERTICAL_PAGES: Record<string, string> = {
  providers: 'providers', 'addon-requests': 'addons', listings: 'listings', bookings: 'bookings',
  workers: 'workers', 'commission-revenue': 'revenue', 'package-revenue': 'revenue', reviews: 'reviews',
  kyc: 'kyc', approvals: 'approvals', analytics: 'analytics',
}

export const ADMIN_ROUTE_ACCESS: Record<string, Rule> = {
  '/admin': view('dashboard'),
  // The cross-vertical queue lists every vertical's requests.
  '/admin/addon-requests': { any: ADMIN_VERTICALS.map(v => `${v}.addons:view`) },
  '/admin/featured-listings': view('featured'),
  '/admin/calendar': view('calendar'),
  '/admin/reports': view('reports'),
  '/admin/payments': view('payments'),
  '/admin/subscriptions': view('packages'),
  '/admin/risk': view('risk'),
  '/admin/kyc': view('dashboard'),
  '/admin/reviews': view('reviews'),
  '/admin/support': view('support'),
  '/admin/support-agents': view('support_agents'),
  '/admin/notifications': view('notifications'),
  '/admin/emergency': view('emergency'),
  '/admin/ai': view('ai'),
  '/admin/users': view('users'),
  '/admin/security': 'owner',
  '/admin/team': 'owner',
  '/admin/activity': 'owner',
  '/admin/required-documents': view('required_documents'),
  '/admin/taxonomy': view('taxonomy'),
  '/admin/testing-tools': view('testing_tools'),
  '/admin/launch-mode': view('launch_mode'),
  '/admin/customers': view('customers'),
  '/admin/customer/bookings': view('customer_bookings'),
  '/admin/customer/reviews': view('customer_reviews'),
  // How to use the console: every member, whatever they were granted.
  '/admin/training': { any: [] },
  // Facilities, service categories, berth classes: what marinas list, so on the marina listings grant.
  '/admin/marina/lists': view('marina.listings'),
  '/admin/boat/featured-listings': view('featured'),
  // The shape of what the vertical lists, so it rides on its listings grant.
  '/admin/maintenance/categories': view('maintenance.listings'),
  // Same grant as the categories: the server gates /admin-portal/maintenance-trades on it.
  '/admin/maintenance/trades': view('maintenance.listings'),
  ...Object.fromEntries(ADMIN_VERTICALS.flatMap(v =>
    Object.entries(VERTICAL_PAGES).map(([slug, page]) => [`/admin/${v}/${slug}`, view(`${v}.${page}`)]))),
}

/** The cross-vertical add-on queue needs every vertical, not any. */
const NEEDS_EVERY = new Set(['/admin/addon-requests'])

/** Pages with nothing to change — a "view only" note would say nothing. */
const READ_ONLY_AREAS = new Set([
  'dashboard', 'calendar', 'customer_bookings',
  ...ADMIN_VERTICALS.flatMap(v => [`${v}.bookings`, `${v}.revenue`, `${v}.analytics`]),
])

/** The rule for a console path (`/admin/reports/fuel-sales` follows `/admin/reports`). */
export function adminRouteKey(path: string): string | null {
  let clean = (path.split(/[?#]/)[0] || '/admin').replace(/\/+$/, '') || '/admin'
  while (clean.startsWith('/admin')) {
    if (clean in ADMIN_ROUTE_ACCESS) return clean
    clean = clean.slice(0, clean.lastIndexOf('/'))
  }
  return null
}

export function adminRouteAllowed(path: string, access: AdminAccess | null): boolean {
  if (!access) return false
  if (access.isOwner) return true
  const key = adminRouteKey(path)
  // An unmapped console path is a page added after this table: owners only
  // until someone maps it, the same way the API treats an unmapped endpoint.
  if (!key) return false
  const rule = ADMIN_ROUTE_ACCESS[key]
  if (rule === 'owner') return false
  if (rule.any.length === 0) return true
  return NEEDS_EVERY.has(key) ? rule.any.every(p => access.permissions.includes(p)) : rule.any.some(p => access.permissions.includes(p))
}

/** A member who can open the page but change nothing on it. */
export function adminRouteViewOnly(path: string, access: AdminAccess | null): boolean {
  if (!access || access.isOwner) return false
  const key = adminRouteKey(path)
  const rule = key ? ADMIN_ROUTE_ACCESS[key] : null
  if (!rule || rule === 'owner' || !rule.area || READ_ONLY_AREAS.has(rule.area)) return false
  const area = rule.area
  return !access.permissions.some(p => p.startsWith(`${area}:`) && p !== `${area}:view`)
}

/** Where a member lands: the first page they hold, in sidebar order. */
export function firstAllowedAdminRoute(access: AdminAccess | null, order: string[]): string | null {
  return order.find(path => adminRouteAllowed(path, access)) ?? null
}

export interface AdminPermissionsView {
  loaded: boolean
  isOwner: boolean
  department: string
  /** True when any of `permissions` is held. Owners hold everything. */
  can: (...permissions: string[]) => boolean
}

export function useAdminPermissions(): AdminPermissionsView {
  const { adminAccess } = useAuth()
  return {
    loaded: !!adminAccess,
    isOwner: !!adminAccess?.isOwner,
    department: adminAccess?.department ?? '',
    can: (...permissions) => !!adminAccess && (adminAccess.isOwner || permissions.some(p => adminAccess.permissions.includes(p))),
  }
}
