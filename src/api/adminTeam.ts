// ---------------------------------------------------------------------------
// Team & Access — BoatPro head-office staff (marketing, revenue, operations…)
// who work in the admin console with only the pages and actions an owner
// granted. The backend enforces every grant on every request; the portal
// only uses them to decide what to show.
// ---------------------------------------------------------------------------
import { del, get, patch, post, type Ok, type Paginated } from '../api'

/** `<area>:<action>`, e.g. `payments:payouts` or `marina.providers:approve`. */
export type AdminPermission = string

export interface AdminAccess {
  isOwner: boolean
  department: string
  title: string
  /** Expanded — every granted action brings its `<area>:view`. */
  permissions: AdminPermission[]
}

export type AdminPermissionGroup = 'platform' | 'boat' | 'marina' | 'fuel' | 'maintenance' | 'customers'

export interface AdminPermissionArea {
  key: string
  label: string
  group: AdminPermissionGroup
  description: string
  actions: { key: string; label: string }[]
}

export interface AdminDepartmentPreset { key: string; label: string; permissions: AdminPermission[] }

export type AdminMemberStatus = 'invited' | 'active' | 'disabled'

export interface AdminTeamMember {
  _id: string
  name: string
  email: string
  avatar?: string
  isActive: boolean
  createdAt?: string
  department: string
  title: string
  permissions: AdminPermission[]
  status: AdminMemberStatus
  updatedAt?: string
}

export interface AdminOwner { _id: string; name: string; email: string; avatar?: string; isActive: boolean; createdAt?: string }

export interface AdminMemberInput {
  department: string
  title?: string
  permissions: AdminPermission[]
}

type InviteResult = { emailSent: boolean; inviteUrl?: string }

export const adminTeamApi = {
  myAccess: () => get<Ok<AdminAccess>>('/admin-team/me'),
  catalog: () => get<Ok<{ areas: AdminPermissionArea[]; presets: AdminDepartmentPreset[] }>>('/admin-team/catalog'),
  list: () => get<Ok<{ items: AdminTeamMember[]; owners: AdminOwner[] }>>('/admin-team'),
  create: (body: AdminMemberInput & { name: string; email: string }) =>
    post<Ok<{ member: AdminTeamMember } & InviteResult>>('/admin-team', body),
  update: (id: string, body: Partial<AdminMemberInput> & { status?: 'active' | 'disabled' }) =>
    patch<Ok<{ member: AdminTeamMember }>>(`/admin-team/${id}`, body),
  resendInvite: (id: string) => post<Ok<InviteResult>>(`/admin-team/${id}/resend-invite`),
  withdrawInvite: (id: string) => del<Ok<{ removed: boolean }>>(`/admin-team/${id}`),
  inviteDetails: (token: string) => get<Ok<{ name: string; email: string; department: string }>>(`/admin-team/invite/${token}`),
  acceptInvite: (token: string, password: string) =>
    post<Ok<{ accepted: boolean; email: string }>>(`/admin-team/invite/${token}/accept`, { password }),
}

// ── Activity log (owners only) ─────────────────────────────────────────────

export type AuditAction = 'create' | 'update' | 'delete' | 'payment' | 'commission' | 'payout' | 'renewal'

export interface AuditEntry {
  _id: string
  actor?: { _id: string; name: string; email: string; avatar?: string; role: string; adminScope?: string; adminTeam?: { department?: string } } | null
  action: AuditAction
  resource: string
  resourceId: string
  oldValue?: Record<string, unknown>
  newValue?: Record<string, unknown>
  ipAddress?: string
  createdAt: string
}

export interface AuditQuery {
  scope?: 'team'
  actor?: string
  resource?: string
  action?: string
  from?: string
  to?: string
  page?: number
  limit?: number
}

export const auditApi = {
  list: (params: AuditQuery) =>
    get<Ok<Paginated<AuditEntry> & { resources: string[] }>>('/admin-portal/audit', params as Record<string, string | number>),
}
