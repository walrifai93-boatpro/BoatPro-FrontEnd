// ---------------------------------------------------------------------------
// Every kind of account on BoatPro, as the admin console names and groups it.
//
// One table for the dashboard's "Users by role" and User Management's role
// tiles, filter and rows — they each kept their own list, and each was
// missing a different set (support agents, marina staff, the admin team).
// `admin_team` is not a backend role: it is an `admin` with `adminScope:
// 'team'`, split out so owners and department staff are counted apart.
// ---------------------------------------------------------------------------

export type RoleGroup = 'customers' | 'providers' | 'staff' | 'team'

export interface RoleMeta { label: string; plural: string; icon: string; group: RoleGroup }

export const ROLE_META: Record<string, RoleMeta> = {
  customer: { label: 'Customer', plural: 'Customers', icon: '🧑‍✈️', group: 'customers' },
  boat_provider: { label: 'Boat Provider', plural: 'Boat providers', icon: '⛵', group: 'providers' },
  marina_provider: { label: 'Marina Provider', plural: 'Marina providers', icon: '⚓', group: 'providers' },
  fuel_provider: { label: 'Fuel Provider', plural: 'Fuel providers', icon: '⛽', group: 'providers' },
  maintenance_provider: { label: 'Maintenance Provider', plural: 'Maintenance providers', icon: '🔧', group: 'providers' },
  boat_crew: { label: 'Boat Crew', plural: 'Boat crew', icon: '🧭', group: 'staff' },
  marina_worker: { label: 'Marina Staff', plural: 'Marina staff', icon: '🪝', group: 'staff' },
  fuel_worker: { label: 'Fuel Worker', plural: 'Fuel workers', icon: '🛢️', group: 'staff' },
  maintenance_worker: { label: 'Maintenance Worker', plural: 'Maintenance workers', icon: '🛠️', group: 'staff' },
  support_agent: { label: 'Support Agent', plural: 'Support agents', icon: '🎧', group: 'team' },
  admin_team: { label: 'Admin Team', plural: 'Admin team', icon: '🗂️', group: 'team' },
  admin: { label: 'Owner Admin', plural: 'Owner admins', icon: '🛡️', group: 'team' },
}

export const ROLE_GROUPS: { key: RoleGroup; label: string }[] = [
  { key: 'customers', label: 'Customers' },
  { key: 'providers', label: 'Providers' },
  { key: 'staff', label: 'Provider staff' },
  { key: 'team', label: 'BoatPro team' },
]

/** Display order: the table above, then anything newer the API sends. */
const ORDER = Object.keys(ROLE_META)

export function roleMeta(key: string): RoleMeta {
  return ROLE_META[key] ?? {
    // A role this list does not know yet still reads as words, not "new_role".
    label: key.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase()),
    plural: key.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase()),
    icon: '🧑‍💻',
    group: 'customers',
  }
}

export interface RoleCount { key: string; count: number; meta: RoleMeta }

/**
 * The API's `roleCounts`, with admins split into owners and the team when the
 * team size is known. Every known role is listed, zero or not, so a vertical
 * with no staff yet reads "0" rather than vanishing.
 */
export function roleCountsFrom(roleCounts: Record<string, number> | undefined, adminTeamMembers?: number): RoleCount[] {
  const counts: Record<string, number> = { ...(roleCounts ?? {}) }
  if (typeof adminTeamMembers === 'number') {
    counts.admin_team = adminTeamMembers
    counts.admin = Math.max(0, (counts.admin ?? 0) - adminTeamMembers)
  }
  // Without the team figure, "Owner admins" would be a guess — call them admins.
  const split = counts.admin_team !== undefined
  const keys = [...ORDER, ...Object.keys(counts).filter(k => !ORDER.includes(k))]
  return keys
    .filter(k => (k !== 'boat_owner' || counts[k]) && (split || k !== 'admin_team'))
    .map(key => ({
      key,
      count: counts[key] ?? 0,
      meta: key === 'admin' && !split ? { ...ROLE_META.admin, label: 'Admin', plural: 'Admins' } : roleMeta(key),
    }))
}
