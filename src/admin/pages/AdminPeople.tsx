import React, { useEffect, useState, useMemo } from 'react'
import { businessNameOf } from '../../utils/localizedName'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Users, BadgeCheck, ShieldAlert, Plus, Download, Check, X, Eye, EyeOff, KeyRound, Ban, Trash2, Pencil, RefreshCw, Loader2, AlertTriangle } from 'lucide-react'
import { TableToolbar, useTableFilters, NoFilterMatches, TablePagination, type TableFiltersConfig } from '../../shared/TableFilters'
import { money, type KycItem, avatar } from '../adminData'
import { listingPhoto } from '../../images'
import { PageWrap, toKycItem } from './_shared'
import { Section, Modal, toast, Stars, Counter, Img, downloadCsv } from '../../ui'
import { AdminHeader, ABadge } from '../adminUi'
import { adminPortalApi, authApi, documentsApi, fileUrl, monetizationApi, type AdminAccountDetails, type AdminPortalUser, type AdminUserStats, type AdminWorkerApproval, type ApiVendor, type ApiKycDocument, type CommissionPackageData, type SubscriptionPackageData } from '../../api'
import { roleCountsFrom, roleMeta, type RoleCount } from '../roleMeta'
import { useAdminPermissions } from '../adminAccess'
import { confirm, confirmAndRun, errorMessage } from '../../async'
import { useAuth } from '../../auth'
import { formatPortalDate, formatPortalNumber, formatPortalPercent, translatePortalText, translatePortalTemplate } from '../../i18n/runtime'
import { label as plainLabel } from './risk/riskShared'
import { PasswordManager } from './AdminPasswords'

type UsersTab = 'accounts' | 'staff' | 'passwords'

/** Roles an admin can create or edit directly in User Management. */
const ADMIN_USER_ROLE_KEYS = ['customer', 'boat_provider', 'marina_provider', 'fuel_provider', 'maintenance_provider', 'admin'] as const

function generateStrongPassword(length = 12): string {
  const sets = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnpqrstuvwxyz', '23456789', '!@#$%&*?']
  const all = sets.join('')
  const rand = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n
  const chars = sets.map(s => s[rand(s.length)])
  while (chars.length < length) chars.push(all[rand(all.length)])
  for (let i = chars.length - 1; i > 0; i--) { const j = rand(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]] }
  return chars.join('')
}

/** Roles whose `onboarding.status` is enforced — the only ones "Suspend" means anything for. */
const PROVIDER_ROLE_KEYS = ['boat_provider', 'marina_provider', 'fuel_provider', 'maintenance_provider']

const vendorCategoryLabels: Record<string, string> = { spare_parts: 'Spare Parts', cleaning: 'Cleaning', rescue: 'Rescue', provisioning: 'Provisioning', media: 'Media', other: 'Other' }
const vendorStatusLabels: Record<string, 'Approved' | 'Pending' | 'Suspended'> = { approved: 'Approved', pending: 'Pending', suspended: 'Suspended' }
const vendorDocsLabels: Record<string, 'Complete' | 'Missing'> = { complete: 'Complete', missing: 'Missing' }

interface UiVendor { id: string; name: string; category: string; icon: string; status: 'Approved' | 'Pending' | 'Suspended'; rating: number; revenue: number; commission: number; branches: number; docs: 'Complete' | 'Missing' }
const mapVendor = (v: ApiVendor): UiVendor => ({
  id: v.id || v._id,
  name: v.name,
  category: translatePortalText(vendorCategoryLabels[v.category] || v.category),
  icon: v.icon || '🧰',
  status: vendorStatusLabels[v.status] || 'Pending',
  rating: v.rating || 0,
  revenue: v.revenueTotal || 0,
  commission: v.commissionPct || 0,
  branches: v.branches || 1,
  docs: vendorDocsLabels[v.docsStatus] || 'Missing',
})

/**
 * One account, as this directory shows it — with what kind of account it is:
 * who a worker works for, a provider's business, an admin's department.
 */
const mapUser = (u: AdminPortalUser, stats?: AdminUserStats, d?: AdminAccountDetails): any => {
  const roleKey = u.role === 'admin' && d?.adminTeam?.scope === 'team' ? 'admin_team' : u.role
  const job = d?.employment
  const team = d?.adminTeam
  /*
    A worker or a team member has a lifecycle of their own before they can
    sign in — awaiting BoatPro's approval, an invitation not yet accepted — and
    their login sits switched off meanwhile. That read as "Blocked", which
    sent admins to "unblock" people who simply had not been approved yet.
  */
  /*
    Deleted by its owner from the app: final, so it outranks every other state
    — nothing here can reactivate it (the API refuses), unlike Blocked.
  */
  const status =
    u.deletedAt ? 'Deleted by user'
      : team?.status === 'invited' ? 'Invited'
      : team?.status === 'disabled' ? 'Disabled'
      : job?.approvalStatus === 'pending' ? 'Pending'
      : job?.approvalStatus === 'rejected' ? 'Rejected'
      : !u.isActive ? 'Blocked'
      : u.onboarding?.status === 'suspended' ? 'Suspended'
      : u.onboarding?.status === 'pending' ? 'Pending'
      : 'Active'
  /** The second line under the role: where this person fits. */
  const context = job
    ? [job.staffRole, job.employerName].filter(Boolean).join(' · ')
    : team?.scope === 'team' ? [team.department, team.title].filter(Boolean).join(' · ')
    : d?.business?.name || (d?.supportAgent ? translatePortalTemplate('{{count}} help desks', { count: formatPortalNumber(d.supportAgent.desks.length) }) : '')
  return {
    id: u.id || u._id,
    name: u.name,
    // A deleted provider's live email is a placeholder; the original is kept for us.
    email: u.deletedIdentity?.email || u.email,
    phone: d?.phone || u.phone || u.deletedIdentity?.phone || '',
    deleted: !!u.deletedAt,
    deletedAt: u.deletedAt ?? null,
    addedByAdmin: !!u.createdBy,
    rawBusinessName: d?.business?.name ?? u.business?.businessName ?? '',
    rawBusinessNameAr: u.business?.businessNameAr ?? '',
    contactNumber: u.business?.contactNumber ?? '',
    address: u.business?.address ?? '',
    description: u.business?.description ?? '',
    hasVatCertificate: !!u.business?.hasVatCertificate,
    city: d?.city ?? u.business?.city ?? '',
    rawCountry: d?.country ?? u.business?.country ?? '',
    providerKind: u.providerKind ?? 'standard',
    onboardingStatus: d?.business?.onboardingStatus ?? u.onboarding?.status ?? 'approved',
    billingModel: d?.business?.billingModel ?? u.onboarding?.billingModel ?? '',
    subscriptionPackageId: u.onboarding?.subscriptionPackageId ?? '',
    commissionPackageId: u.onboarding?.commissionPackageId ?? '',
    subscriptionPaid: !!u.onboarding?.subscriptionPaid,
    missingFields: (() => {
      if (!u.createdBy || u.deletedAt) return [] as string[]
      const missing: string[] = []
      const ph = d?.phone || u.phone || u.business?.contactNumber || ''
      const cty = d?.city ?? u.business?.city ?? ''
      const ctry = d?.country ?? u.business?.country ?? ''
      if (!ph) missing.push('Phone')
      if (!cty) missing.push('City')
      if (!ctry) missing.push('Country')
      if (PROVIDER_ROLE_KEYS.includes(roleKey)) {
        const bName = d?.business?.name ?? u.business?.businessName ?? ''
        const addr = u.business?.address ?? ''
        const bModel = d?.business?.billingModel ?? u.onboarding?.billingModel ?? ''
        const subId = u.onboarding?.subscriptionPackageId ?? ''
        if (!bName) missing.push('Business name')
        if (!addr) missing.push('Business address')
        if (!bModel || (bModel === 'subscription' && !subId)) missing.push('Plan')
      }
      return missing
    })(),
    avatar: fileUrl(u.avatar) || avatar(1),
    role: translatePortalText(roleMeta(roleKey).label),
    roleKey,
    roleIcon: roleMeta(roleKey).icon,
    context,
    isActive: u.isActive,
    status,
    verified: u.onboarding?.status === 'approved' || job?.approvalStatus === 'approved',
    joinedAt: u.createdAt || '',
    joined: u.createdAt ? formatPortalDate(u.createdAt) : '—',
    lastActiveAt: d?.lastActiveAt ?? null,
    bookings: stats?.bookings ?? 0,
    spend: stats?.spend ?? 0,
    lastOrderAt: stats?.lastOrderAt ?? null,
    country: [d?.city, d?.country || u.business?.country].filter(Boolean).join(', ') || '—',
    employerName: job?.employerName ?? '',
    details: d ?? {},
    tags: u.onboarding?.status === 'pending' ? ['New'] : [],
  }
}

/** Where each vertical's staff are managed — the worker pages under each provider panel. */
const STAFF_PAGE: Record<string, string> = {
  fuel: '/admin/fuel/workers', maintenance: '/admin/maintenance/workers', marina: '/admin/marina/workers', boat: '/admin/boat/workers',
}
const STAFF_KIND_LABEL: Record<string, string> = {
  fuel: 'Fuel staff', maintenance: 'Maintenance technician', marina: 'Marina worker', boat: 'Boat crew',
}
const STAFF_KIND_ICON: Record<string, string> = { fuel: '⛽', maintenance: '🔧', marina: '⚓', boat: '🧭' }
const APPROVAL_LABEL: Record<string, string> = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' }
const STAGE_LABEL: Record<string, string> = {
  invited: 'Invitation sent', pending_approval: 'Waiting for BoatPro', active: 'Working', disabled: 'Switched off by provider',
  revoked: 'Invitation withdrawn', removed: 'Removed',
}

/** Approve or decline one staff member — shared by the queue and the staff directory. */
async function reviewStaff(worker: AdminWorkerApproval, decision: 'approved' | 'rejected', onDone: () => void) {
  await confirmAndRun({
    title: decision === 'approved'
      ? translatePortalTemplate('Approve {{name}}?', { name: worker.name })
      : translatePortalTemplate('Decline {{name}}?', { name: worker.name }),
    body:
      decision === 'approved'
        ? translatePortalTemplate('{{name}} will be able to sign in and work for {{business}}.', { name: worker.name, business: worker.providerName })
        : translatePortalTemplate('{{name}} will see your reason, so tell them what to fix.', { name: worker.name }),
    confirmLabel: decision === 'approved' ? translatePortalText('Approve') : translatePortalText('Decline'),
    busyLabel: decision === 'approved' ? translatePortalText('Approving…') : translatePortalText('Declining…'),
    danger: decision === 'rejected',
    input:
      decision === 'rejected'
        ? {
            label: translatePortalText('Reason (shown to the worker)'),
            placeholder: translatePortalText('e.g. The licence photo is unreadable — please upload a clearer copy.'),
            required: true,
            multiline: true,
            maxLength: 500,
          }
        : undefined,
    success: decision === 'approved'
      ? translatePortalTemplate('{{name}} is approved', { name: worker.name })
      : translatePortalTemplate('{{name}} was declined', { name: worker.name }),
    run: async reason => {
      await adminPortalApi.reviewWorker(worker.kind, worker.id, decision, reason.trim() || undefined)
      onDone()
    },
  })
}

// ══════════ USER MANAGEMENT (§2) — platform-wide master account directory ══════════
// Every account across every role — customers, providers, their staff and the
// BoatPro team — plus every provider's staff roster, login or not.
export function AdminUsers() {
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab')
  const tab: UsersTab = raw === 'staff' || raw === 'passwords' ? raw : 'accounts'
  const setTab = (next: UsersTab) => {
    const p = new URLSearchParams(params)
    if (next !== 'accounts') p.set('tab', next); else p.delete('tab')
    setParams(p, { replace: true })
  }
  return <UsersPage tab={tab} setTab={setTab} />
}

function WorkerApprovalQueue({ onChange }: { onChange?: () => void }) {
  const [items, setItems] = useState<AdminWorkerApproval[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = () => {
    setLoading(true)
    adminPortalApi.workerApprovals('pending')
      // Say what went wrong — "please refresh" was all it said, and refreshing
      // never helped when the server itself was failing.
      .catch(err => { toast(`${translatePortalText('Could not load the staff waiting for approval')}: ${errorMessage(err)}`, 'warn'); return null })
      .then(res => { if (res) setItems(res.data.items) })
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  const review = async (worker: AdminWorkerApproval, decision: 'approved' | 'rejected') => {
    setBusyId(worker.id)
    try {
      await reviewStaff(worker, decision, () => {
        setItems(current => current.filter(item => !(item.id === worker.id && item.kind === worker.kind)))
        onChange?.()
      })
    } finally {
      setBusyId(null)
    }
  }

  if (!loading && items.length === 0) return null
  return (
    <Section title={translatePortalText('Staff waiting for approval')} sub={translatePortalText('Staff added by a provider cannot sign in to the staff app until you approve them.')} className="mb-5">
      {loading ? (
        <div className="py-5 text-center text-sm text-slate-400">{translatePortalText('Loading staff waiting for approval…')}</div>
      ) : (
        <div className="space-y-2">
          {items.map(worker => (
            <div key={`${worker.kind}-${worker.id}`} className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50/50 p-3 sm:flex-row sm:items-center">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-lg shadow-sm">
                {STAFF_KIND_ICON[worker.kind] ?? '🧑‍🔧'}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-extrabold text-deep-900">{worker.name}</p>
                <p className="truncate text-xs text-slate-500">{worker.email || translatePortalText('No email')} · {plainLabel(worker.role)} · {worker.providerName}{worker.location ? ` · ${worker.location}` : ''}</p>
                <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700">
                  {translatePortalText(STAFF_KIND_LABEL[worker.kind] ?? 'Staff')} · {translatePortalTemplate('Added {{date}}', { date: formatPortalDate(worker.createdAt) })}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button disabled={busyId === worker.id} onClick={() => review(worker, 'approved')} className="btn-admin !py-1.5 !text-xs disabled:opacity-60"><Check size={13} /> {translatePortalText('Approve')}</button>
                <button disabled={busyId === worker.id} onClick={() => review(worker, 'rejected')} className="btn-ghost !py-1.5 !text-xs !text-rose-600 disabled:opacity-60"><X size={13} /> {translatePortalText('Reject')}</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Section>
  )
}

/**
 * Every provider's staff, across all four verticals — including people with
 * no BoatPro login yet (a technician kept on the roster, an invite nobody has
 * accepted), who never appear among the accounts.
 */
function StaffDirectory() {
  const [items, setItems] = useState<AdminWorkerApproval[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const nav = useNavigate()

  const load = () => {
    setLoading(true)
    adminPortalApi.workerApprovals('all', 'all')
      .then(res => { setItems(res.data.items); setError(null) })
      .catch(err => setError(errorMessage(err)))
      .finally(() => setLoading(false))
  }
  useEffect(load, [])

  const rows = useMemo(() => items.map(w => ({
    ...w,
    kindLabel: translatePortalText(STAFF_KIND_LABEL[w.kind] ?? 'Staff'),
    approval: APPROVAL_LABEL[w.status] ?? 'Pending',
    login: w.hasLogin === false ? translatePortalText('No login yet') : translatePortalText('Has a login'),
  })), [items])

  const cfg: TableFiltersConfig<(typeof rows)[number]> = useMemo(() => ({
    searchFields: (w) => [w.name, w.email ?? '', w.phone ?? '', w.providerName, w.location ?? '', w.role],
    filters: [
      { key: 'kind', label: translatePortalText('Vertical'), get: (w) => w.kindLabel },
      { key: 'approval', label: translatePortalText('Approval'), get: (w) => translatePortalText(w.approval) },
      { key: 'login', label: translatePortalText('Login'), get: (w) => w.login },
      { key: 'added', label: translatePortalText('Added'), kind: 'dateRange', get: (w) => w.createdAt },
    ],
    sortOptions: [
      { key: 'added', label: translatePortalText('Added'), get: (w) => w.createdAt, defaultDir: 'desc' },
      { key: 'name', label: translatePortalText('Name'), get: (w) => w.name, defaultDir: 'asc' },
      { key: 'business', label: translatePortalText('Works for'), get: (w) => w.providerName, defaultDir: 'asc' },
    ],
    defaultSort: 'added',
  }), [])
  const tf = useTableFilters(rows, cfg)

  const counts = useMemo(() => (['fuel', 'maintenance', 'marina', 'boat'] as const).map(k => ({
    kind: k, total: items.filter(w => w.kind === k).length, pending: items.filter(w => w.kind === k && w.status === 'pending').length,
  })), [items])

  const review = async (w: AdminWorkerApproval, decision: 'approved' | 'rejected') => {
    setBusyId(w.id)
    try { await reviewStaff(w, decision, load) } finally { setBusyId(null) }
  }

  return (
    <>
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {counts.map((c, i) => (
          <motion.button key={c.kind} type="button" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
            onClick={() => tf.setValue('kind', translatePortalText(STAFF_KIND_LABEL[c.kind]))}
            className="card flex items-center gap-3 p-3.5 text-start transition hover:ring-2 hover:ring-emerald-200">
            <span className="text-xl">{STAFF_KIND_ICON[c.kind]}</span>
            <div className="min-w-0">
              <p className="font-display text-lg font-extrabold text-deep-900"><Counter value={c.total} /></p>
              <p className="truncate text-[10px] font-bold uppercase tracking-wide text-slate-400">{translatePortalText(STAFF_KIND_LABEL[c.kind])}</p>
              {c.pending > 0 && <p className="text-[10px] font-bold text-amber-600">{translatePortalTemplate('{{count}} waiting', { count: formatPortalNumber(c.pending) })}</p>}
            </div>
          </motion.button>
        ))}
      </div>

      <TableToolbar state={tf} config={cfg} rows={rows} noun={translatePortalText('staff')}
        searchPlaceholder={translatePortalText('Search by name, email, phone or business…')} />

      {error && (
        <div className="card mb-4 !border-rose-200 !bg-rose-50 p-4 text-sm text-rose-600">
          {translatePortalText('Could not load provider staff')}: {error}{' '}
          <button className="font-bold underline" onClick={load}>{translatePortalText('Try again')}</button>
        </div>
      )}
      {rows.length > 0 && tf.pagedRows.length === 0 && <NoFilterMatches noun={translatePortalText('staff')} onClear={tf.clear} />}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <div className="min-w-[1040px]">
            <div className="grid grid-cols-[1.4fr_1fr_1.3fr_0.8fr_0.8fr_0.7fr_auto] items-center gap-3 border-b border-slate-100 bg-sand px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <span>{translatePortalText('Staff member')}</span><span>{translatePortalText('Role')}</span><span>{translatePortalText('Works for')}</span>
              <span>{translatePortalText('Approval')}</span><span>{translatePortalText('Login')}</span><span>{translatePortalText('Added')}</span><span className="text-end">{translatePortalText('Actions')}</span>
            </div>
            {tf.pagedRows.map(w => (
              <div key={`${w.kind}-${w.id}`} className="grid grid-cols-[1.4fr_1fr_1.3fr_0.8fr_0.8fr_0.7fr_auto] items-center gap-3 border-b border-slate-50 px-5 py-3 transition hover:bg-sand/70">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sand text-base">{STAFF_KIND_ICON[w.kind]}</span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-extrabold text-deep-900"><bdi dir="auto">{w.name}</bdi></p>
                    <p className="truncate text-[11px] text-slate-400">{[w.email, w.phone].filter(Boolean).join(' · ') || translatePortalText('No contact details')}</p>
                  </div>
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-700">{plainLabel(w.role)}</p>
                  <p className="truncate text-[11px] text-slate-400">{w.kindLabel}</p>
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-700"><bdi dir="auto">{w.providerName}</bdi></p>
                  {w.location && <p className="truncate text-[11px] text-slate-400"><bdi dir="auto">{w.location}</bdi></p>}
                </div>
                <div className="min-w-0">
                  <ABadge>{w.approval}</ABadge>
                  {w.stage && STAGE_LABEL[w.stage] && <p className="mt-0.5 truncate text-[10px] text-slate-400">{translatePortalText(STAGE_LABEL[w.stage])}</p>}
                </div>
                <div className={`text-xs font-semibold ${w.hasLogin === false ? 'text-slate-400' : 'text-emerald-600'}`}>{w.login}</div>
                <div className="whitespace-nowrap text-xs text-slate-500">{formatPortalDate(w.createdAt)}</div>
                <div className="flex justify-end gap-1.5 whitespace-nowrap">
                  {w.status === 'pending' && <>
                    <button disabled={busyId === w.id} onClick={() => void review(w, 'approved')} className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 disabled:opacity-50" title={translatePortalText('Approve')}><Check size={13} /></button>
                    <button disabled={busyId === w.id} onClick={() => void review(w, 'rejected')} className="grid h-8 w-8 place-items-center rounded-lg bg-rose-50 text-rose-500 hover:bg-rose-100 disabled:opacity-50" title={translatePortalText('Reject')}><X size={13} /></button>
                  </>}
                  <button onClick={() => nav(STAFF_PAGE[w.kind])} className="grid h-8 w-8 place-items-center rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200" title={translatePortalText('Open this vertical’s staff page')}><Eye size={13} /></button>
                </div>
              </div>
            ))}
            {loading && rows.length === 0 && <div className="px-4 py-14 text-center text-sm text-slate-400">{translatePortalText('Loading provider staff…')}</div>}
            {!loading && !error && rows.length === 0 && <div className="px-4 py-14 text-center text-sm text-slate-400">{translatePortalText('No provider staff yet. They appear here as soon as a provider adds someone.')}</div>}
          </div>
          <TablePagination state={tf} noun={translatePortalText('staff')} />
        </div>
      </div>
    </>
  )
}

/** Label / value pairs in the account drawer; empty values are left out. */
function DetailList({ title, rows, action }: { title: string; rows: [string, React.ReactNode][]; action?: React.ReactNode }) {
  const shown = rows.filter(([, v]) => v !== undefined && v !== null && v !== '')
  if (!shown.length) return null
  return (
    <div className="rounded-2xl border border-slate-100 p-4">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{translatePortalText(title)}</p>
        {action}
      </div>
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {shown.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-[11px] text-slate-400">{translatePortalText(k)}</dt>
            <dd className="truncate text-[13px] font-semibold text-deep-900">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function UsersPage({ tab, setTab }: { tab: UsersTab; setTab: (t: UsersTab) => void }) {
  const [sel, setSel] = useState<any | null>(null)
  const [users, setUsers] = useState<any[]>([])
  const [roleCounts, setRoleCounts] = useState<RoleCount[]>([])
  // There was no loading or error state: while loading, and after a failed
  // load, the table rendered its header over nothing — no rows, no message.
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  /** Accounts on the platform matching the query — the list holds at most 500. */
  const [total, setTotal] = useState(0)
  const { user: me } = useAuth()
  const myId = me ? String(me.id || me._id) : ''
  const { isOwner } = useAdminPermissions()
  const nav = useNavigate()

  const [userModalOpen, setUserModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<any | null>(null)
  const [fName, setFName] = useState('')
  const [fEmail, setFEmail] = useState('')
  const [fPassword, setFPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fPhone, setFPhone] = useState('')
  const [fRole, setFRole] = useState<string>('customer')
  const [fProviderKind, setFProviderKind] = useState<'standard' | 'scuba_diver'>('standard')
  const [fBusinessName, setFBusinessName] = useState('')
  const [fBusinessNameAr, setFBusinessNameAr] = useState('')
  const [fContactNumber, setFContactNumber] = useState('')
  const [fAddress, setFAddress] = useState('')
  const [fDescription, setFDescription] = useState('')
  const [fHasVat, setFHasVat] = useState(false)
  const [fCity, setFCity] = useState('')
  const [fCountry, setFCountry] = useState('')
  const [fIsActive, setFIsActive] = useState(true)
  const [fOnboardingStatus, setFOnboardingStatus] = useState<'approved' | 'pending' | 'incomplete'>('approved')
  const [fBillingModel, setFBillingModel] = useState<'skip' | 'commission' | 'subscription'>('skip')
  const [fSubscriptionPackageId, setFSubscriptionPackageId] = useState('')
  const [fCommissionPackageId, setFCommissionPackageId] = useState('')
  const [fFirstPeriod, setFFirstPeriod] = useState<'complimentary' | 'require_payment'>('complimentary')
  const [pkgCache, setPkgCache] = useState<Record<string, { sub: SubscriptionPackageData[]; comm: CommissionPackageData[] }>>({})
  const [loadingPkgs, setLoadingPkgs] = useState(false)
  const [savingUser, setSavingUser] = useState(false)

  useEffect(() => {
    if (!userModalOpen || !PROVIDER_ROLE_KEYS.includes(fRole)) return
    if (pkgCache[fRole]) return
    let alive = true
    setLoadingPkgs(true)
    Promise.all([
      monetizationApi.listSubscriptionPackages(fRole, true),
      monetizationApi.listCommissionPackages(fRole, true),
    ])
      .then(([subRes, commRes]) => {
        if (!alive) return
        setPkgCache(prev => ({
          ...prev,
          [fRole]: { sub: subRes.data.packages || [], comm: commRes.data.packages || [] },
        }))
      })
      .catch(() => {
        if (alive) toast(translatePortalText('Could not load plans for this provider type'), 'warn')
      })
      .finally(() => { if (alive) setLoadingPkgs(false) })
    return () => { alive = false }
  }, [userModalOpen, fRole, pkgCache])

  const rolePkgs = pkgCache[fRole] ?? { sub: [], comm: [] }

  const openCreateModal = () => {
    setEditingUser(null)
    setFName('')
    setFEmail('')
    setFPassword('')
    setShowPassword(false)
    setFPhone('')
    setFRole('customer')
    setFProviderKind('standard')
    setFBusinessName('')
    setFBusinessNameAr('')
    setFContactNumber('')
    setFAddress('')
    setFDescription('')
    setFHasVat(false)
    setFCity('')
    setFCountry('')
    setFIsActive(true)
    setFOnboardingStatus('approved')
    setFBillingModel('skip')
    setFSubscriptionPackageId('')
    setFCommissionPackageId('')
    setFFirstPeriod('complimentary')
    setUserModalOpen(true)
  }

  const openEditModal = (u: any) => {
    if (!u.addedByAdmin || u.deleted || u.id === myId) return
    setEditingUser(u)
    setFName(u.name || '')
    setFEmail(u.email || '')
    setFPassword('')
    setShowPassword(false)
    setFPhone(u.phone || '')
    setFRole(u.roleKey === 'admin_team' ? 'admin' : (u.roleKey || 'customer'))
    setFProviderKind(u.providerKind === 'scuba_diver' ? 'scuba_diver' : 'standard')
    setFBusinessName(u.rawBusinessName || '')
    setFBusinessNameAr(u.rawBusinessNameAr || '')
    setFContactNumber(u.contactNumber || '')
    setFAddress(u.address || '')
    setFDescription(u.description || '')
    setFHasVat(!!u.hasVatCertificate)
    setFCity(u.city || '')
    setFCountry(u.rawCountry || '')
    setFIsActive(!!u.isActive)
    const os = u.onboardingStatus
    setFOnboardingStatus(os === 'pending' || os === 'incomplete' ? os : 'approved')
    setFBillingModel(u.billingModel === 'subscription' ? 'subscription' : u.billingModel === 'commission' ? 'commission' : 'skip')
    setFSubscriptionPackageId(u.subscriptionPackageId || '')
    setFCommissionPackageId(u.commissionPackageId || '')
    setFFirstPeriod(u.subscriptionPaid ? 'complimentary' : 'require_payment')
    setUserModalOpen(true)
  }

  /*
    One loader for the first read and every refresh after an action. The
    refresh used to skip the role tiles, so after blocking or unblocking they
    still described the page as first loaded.
  */
  const load = () =>
    adminPortalApi.users({ limit: 500, withStats: true, withDetails: true })
      .then(res => {
        const stats = res.data.stats || {}
        const details = res.data.details || {}
        setUsers(res.data.items.map(u => mapUser(u, stats[u.id || u._id], details[u.id || u._id])))
        setTotal(res.data.pagination?.total ?? res.data.items.length)
        setError(null)
        // Every role, in a fixed order — it showed the five largest, so fuel
        // providers, marina staff, support agents and admins were never counted.
        if (res.data.roleCounts) setRoleCounts(roleCountsFrom(res.data.roleCounts).filter(r => r.count > 0))
      })
      .catch(err => setError(errorMessage(err)))
      .finally(() => setLoading(false))

  useEffect(() => { void load() }, [])

  const reload = () => load()

  /**
   * Sends the account holder a real password-reset code.
   *
   * The button used to say "Password reset sent to X" and send nothing, so an
   * admin could tell a locked-out provider on the phone that a reset was on its
   * way and be wrong. `forgotPassword` is the same endpoint the login screen
   * uses, and it emails the code to the address on the account — the admin never
   * sees it, which is the property that makes this safe to expose here.
   */
  /*
    The success toast said "Reset code emailed to X" — but the endpoint answers
    the same way whether or not the email could be delivered (it is the public
    login-screen endpoint, built not to reveal anything), so the console cannot
    know it arrived. The copy now claims only what the server confirmed.
  */
  const resetPassword = async (u: any) =>
    confirmAndRun({
      title: translatePortalTemplate('Send a password reset to {{name}}?', { name: u.name }),
      body: translatePortalTemplate('A reset code goes to {{email}}. You will not see the code — only they can use it.', { email: u.email }),
      confirmLabel: 'Send reset',
      busyLabel: 'Sending…',
      success: translatePortalTemplate('Reset requested. If the email can be delivered, {{email}} will get a code.', { email: u.email }),
      run: async () => { await authApi.forgotPassword(u.email) },
    })

  /** Block or unblock for real, via the `isActive` flag. */
  const toggleBlocked = async (u: any) => {
    const blocking = u.isActive
    // The server refuses it ("You cannot change your own account status");
    // the button is disabled for your own row, and this is the backstop.
    if (u.id === myId) { toast(translatePortalText('You cannot block your own account'), 'warn'); return }
    if (u.deleted) { toast(translatePortalText('This account was deleted by its owner and cannot be changed'), 'warn'); return }
    return confirmAndRun({
      title: blocking
        ? translatePortalTemplate('Block {{name}}?', { name: u.name })
        : translatePortalTemplate('Unblock {{name}}?', { name: u.name }),
      body: blocking
        ? u.roleKey === 'admin' || u.roleKey === 'admin_team'
          ? 'This is an admin account. They lose access to this console and cannot sign in until you unblock them.'
          : 'They will not be able to sign in until you unblock them.'
        : 'They will be able to sign in again.',
      confirmLabel: blocking ? 'Block' : 'Unblock',
      busyLabel: blocking ? 'Blocking…' : 'Unblocking…',
      danger: blocking,
      success: blocking
        ? translatePortalTemplate('{{name}} is blocked', { name: u.name })
        : translatePortalTemplate('{{name}} is unblocked', { name: u.name }),
      run: async () => {
        await adminPortalApi.updateUser(u.id, { isActive: !blocking })
        await reload()
      },
    })
  }

  /** Permanently close an account from User Management after explicit confirmation. */
  const deleteUser = async (u: any) => {
    if (u.id === myId) { toast(translatePortalText('You cannot delete your own account'), 'warn'); return }
    if (u.deleted) { toast(translatePortalText('This account is already deleted'), 'warn'); return }
    return confirmAndRun({
      title: translatePortalTemplate('Delete {{name}}?', { name: u.name }),
      body: u.roleKey === 'admin' || u.roleKey === 'admin_team'
        ? 'Do you want to delete this admin account? They will lose access immediately and this cannot be undone.'
        : 'Do you want to delete this account? They will no longer be able to sign in and this cannot be undone.',
      confirmLabel: 'Delete',
      busyLabel: 'Deleting…',
      danger: true,
      success: translatePortalTemplate('{{name}} was deleted', { name: u.name }),
      run: async () => {
        await adminPortalApi.deleteUser(u.id)
        setSel(prev => (prev?.id === u.id ? null : prev))
        await reload()
      },
    })
  }

  /*
    Suspend via onboarding status — what the provider apps actually read.
    Only providers: for a customer, worker or admin `onboarding.status` is
    read by nothing, so "Suspend" reported success and changed nothing they
    could feel (Customers says the same). Block is the action for them.
  */
  const canSuspend = (u: any) => PROVIDER_ROLE_KEYS.includes(u.roleKey) && u.id !== myId && !u.deleted
  const setSuspended = async (u: any, suspend: boolean) =>
    confirmAndRun({
      title: suspend
        ? translatePortalTemplate('Suspend {{name}}?', { name: u.name })
        : translatePortalTemplate('Reinstate {{name}}?', { name: u.name }),
      body: suspend
        ? 'The account is kept but marked as suspended. Bookings already made are not affected.'
        : 'The account goes back to normal.',
      confirmLabel: suspend ? 'Suspend' : 'Reinstate',
      busyLabel: suspend ? 'Suspending…' : 'Reinstating…',
      danger: suspend,
      success: suspend
        ? translatePortalTemplate('{{name}} is suspended', { name: u.name })
        : translatePortalTemplate('{{name}} is reinstated', { name: u.name }),
      run: async () => {
        await adminPortalApi.updateUser(u.id, { onboardingStatus: suspend ? 'suspended' : 'approved' })
        setSel(null)
        await reload()
      },
    })

  /**
   * The directory's filters. Role and status were already declared; the two
   * date ranges and the ordering are new — with 500 accounts in one table there
   * was no way to ask "who joined this month" or "who spends the most".
   */
  const userCfg: TableFiltersConfig<any> = useMemo(() => ({
    searchFields: (u) => [u.name, u.email, u.id, u.country, u.phone, u.context],
    filters: [
      { key: 'role', label: translatePortalText('Role'), get: (u) => u.role },
      { key: 'status', label: translatePortalText('Status'), get: (u) => translatePortalText(u.status) },
      { key: 'employer', label: translatePortalText('Works for'), get: (u) => u.employerName },
      { key: 'joined', label: translatePortalText('Joined'), kind: 'dateRange', get: (u) => u.joinedAt },
      { key: 'lastActive', label: translatePortalText('Last active'), kind: 'dateRange', get: (u) => u.lastActiveAt },
      { key: 'lastOrder', label: translatePortalText('Last order'), kind: 'dateRange', get: (u) => u.lastOrderAt },
      {
        key: 'spend',
        label: translatePortalText('Spending'),
        options: [
          { value: 'any', label: translatePortalText('Has ordered') },
          { value: 'none', label: translatePortalText('Never ordered') },
          { value: 'over1000', label: translatePortalTemplate('Spent over {{amount}}', { amount: money(1000) }) },
        ],
        get: (u) => String(u.spend),
        match: (u, v) => v === 'none' ? u.spend <= 0 : v === 'over1000' ? u.spend > 1000 : u.spend > 0,
      },
    ],
    sortOptions: [
      { key: 'joined', label: translatePortalText('Joined'), get: (u) => u.joinedAt, defaultDir: 'desc' },
      { key: 'lastActive', label: translatePortalText('Last active'), get: (u) => u.lastActiveAt ?? '', defaultDir: 'desc' },
      { key: 'spend', label: translatePortalText('Total spent'), get: (u) => u.spend, defaultDir: 'desc' },
      { key: 'bookings', label: translatePortalText('Bookings'), get: (u) => u.bookings, defaultDir: 'desc' },
      { key: 'name', label: translatePortalText('Name'), get: (u) => u.name, defaultDir: 'asc' },
    ],
    defaultSort: 'joined',
  }), [])
  const tf = useTableFilters(users, userCfg)
  const list = tf.pagedRows
  const activeRole = tf.values.role ?? ''

  /*
    The header search lands here as `?q=<text>`, and a person picked from its
    dropdown as `&open=<id>`. The text used to go into the URL and never be
    read, so the list opened unfiltered. Both are consumed once applied, so
    searching the same text again from the header still re-applies it.
  */
  const [urlParams, setUrlParams] = useSearchParams()
  const urlQ = urlParams.get('q')
  const urlOpen = urlParams.get('open')
  useEffect(() => {
    if (urlQ === null) return
    tf.setQuery(urlQ)
    if (!urlOpen) setUrlParams(prev => { const p = new URLSearchParams(prev); p.delete('q'); return p }, { replace: true })
  }, [urlQ])
  useEffect(() => {
    if (!urlOpen || loading) return
    const hit = users.find(u => u.id === urlOpen)
    if (hit) setSel(hit)
    setUrlParams(prev => { const p = new URLSearchParams(prev); p.delete('open'); p.delete('q'); return p }, { replace: true })
  }, [urlOpen, loading, users])

  const d = (sel?.details ?? {}) as AdminAccountDetails
  return (
    <PageWrap>
      <AdminHeader
        title={translatePortalText('User Management')}
        sub={translatePortalText('Every account on BoatPro — customers, providers, their staff and the BoatPro team.')}
        icon={<Users className="text-emerald-500" />}
        actions={tab === 'accounts' ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                if (tf.filtered.length === 0) { toast(translatePortalText('Nothing to export'), 'warn'); return }
                downloadCsv(`users-${new Date().toISOString().slice(0, 10)}.csv`, [
                  ['Name', 'Email', 'Phone', 'Role', 'Works for / department', 'Status', 'Location', 'Joined', 'Last active', 'Bookings', 'Lifetime spend', 'Last order'],
                  ...tf.filtered.map(u => [
                    u.name, u.email, u.phone, u.role, u.context, u.status, u.country, u.joined,
                    u.lastActiveAt ? new Date(u.lastActiveAt).toISOString().slice(0, 10) : '',
                    u.bookings, u.spend, u.lastOrderAt ? new Date(u.lastOrderAt).toISOString().slice(0, 10) : '',
                  ]),
                ])
                toast(translatePortalTemplate('Accounts exported: {{count}}', { count: formatPortalNumber(tf.filtered.length) }))
              }}
            >
              <Download size={15} /> {translatePortalText('Export')}
            </button>
            <button type="button" className="btn-admin" onClick={openCreateModal}>
              <Plus size={15} /> {translatePortalText('Add user')}
            </button>
          </div>
        ) : undefined} />

      <WorkerApprovalQueue onChange={reload} />

      <div className="mb-5 inline-flex rounded-xl bg-slate-100 p-1">
        {([['accounts', 'All accounts'], ['staff', 'Provider staff'], ['passwords', 'Passwords']] as const).map(([key, label]) => (
          <button key={key} type="button" onClick={() => setTab(key)}
            className={`rounded-lg px-4 py-1.5 text-sm font-bold transition ${tab === key ? 'bg-white text-deep-900 shadow-sm' : 'text-slate-500 hover:text-deep-800'}`}>
            {translatePortalText(label)}
          </button>
        ))}
      </div>

      {tab === 'passwords' ? <PasswordManager /> : tab === 'staff' ? <StaffDirectory /> : <>
      {/* Every role on the platform — click one to list just those accounts. */}
      <div className="mb-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {roleCounts.map((r, i) => {
          const label = translatePortalText(r.meta.label)
          const on = activeRole === label
          return (
            <motion.button key={r.key} type="button" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
              onClick={() => tf.setValue('role', on ? '' : label)}
              className={`card flex items-center gap-2.5 p-3 text-start transition ${on ? 'ring-2 ring-emerald-400' : 'hover:ring-2 hover:ring-emerald-200'}`}>
              <span className="text-lg">{r.meta.icon}</span>
              <div className="min-w-0">
                <p className="font-display text-base font-extrabold leading-tight text-deep-900"><Counter value={r.count} /></p>
                <p className="truncate text-[10px] font-bold uppercase tracking-wide text-slate-400" title={translatePortalText(r.meta.plural)}>{translatePortalText(r.meta.plural)}</p>
              </div>
            </motion.button>
          )
        })}
      </div>

      <TableToolbar
        state={tf}
        config={userCfg}
        rows={users}
        noun={translatePortalText('accounts')}
        searchPlaceholder={translatePortalText('Search by name, email, phone, business or account ID…')}
      />

      {error && (
        <div className="card mb-4 !border-rose-200 !bg-rose-50 p-4 text-sm text-rose-600">
          {translatePortalText('Could not load the accounts')}: {error}{' '}
          <button className="font-bold underline" onClick={() => { setLoading(true); void load() }}>{translatePortalText('Try again')}</button>
        </div>
      )}
      {/* Search and filters run in the browser over what was loaded, so an
          account past the newest 500 could not be found and nothing said so. */}
      {total > users.length && (
        <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700">
          {translatePortalTemplate('Showing the newest {{shown}} of {{total}} accounts. Search and filters only look at these.', { shown: formatPortalNumber(users.length), total: formatPortalNumber(total) })}
        </p>
      )}

      {users.length > 0 && list.length === 0 && <NoFilterMatches noun={translatePortalText('accounts')} onClear={tf.clear} />}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <div className="min-w-[1060px]">
            <div className="grid grid-cols-[1.5fr_1.2fr_0.8fr_0.8fr_0.8fr_0.8fr_auto] items-center gap-3 border-b border-slate-100 bg-sand px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <span>{translatePortalText('Account')}</span><span>{translatePortalText('Role')}</span><span>{translatePortalText('Status')}</span><span>{translatePortalText('Last active')}</span><span>{translatePortalText('Last order')}</span><span>{translatePortalText('Total spent')}</span><span className="text-right">{translatePortalText('Actions')}</span>
            </div>
            {list.map((u, i) => (
              <motion.div key={u.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
                className="grid grid-cols-[1.5fr_1.2fr_0.8fr_0.8fr_0.8fr_0.8fr_auto] items-center gap-3 border-b border-slate-50 px-5 py-3.5 transition hover:bg-sand/70">
                <div className="flex items-center gap-3 min-w-0">
                  <img src={u.avatar} className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-white shadow-soft" />
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate text-[13px] font-extrabold text-deep-900">
                      {u.name}
                      {u.verified && <BadgeCheck size={13} className="shrink-0 text-emerald-500" />}
                      {u.addedByAdmin && <span className="shrink-0 rounded-full bg-ocean-50 px-2 py-0.5 text-[10px] font-bold text-ocean-700 ring-1 ring-ocean-200">{translatePortalText('Added by admin')}</span>}
                      {u.missingFields?.length > 0 && (
                        <span
                          className="shrink-0 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 ring-1 ring-amber-200"
                          title={translatePortalTemplate('Missing details: {{fields}}', { fields: u.missingFields.map((f: string) => translatePortalText(f)).join(', ') })}
                        >
                          <AlertTriangle size={10} /> {translatePortalText('Missing details')}
                        </span>
                      )}
                    </p>
                    <p className="truncate text-[11px] text-slate-400">{u.email} · {u.country}</p>
                  </div>
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-600"><span className="me-1">{u.roleIcon}</span>{u.role}</p>
                  {u.context && <p className="truncate text-[11px] text-slate-400" title={u.context}><bdi dir="auto">{u.context}</bdi></p>}
                </div>
                <div className="whitespace-nowrap">
                  <ABadge dot={u.status === 'Active'}>{u.status}</ABadge>
                  {u.deletedAt && <p className="mt-0.5 text-[10.5px] text-slate-400">{formatPortalDate(u.deletedAt)}</p>}
                </div>
                <div className="text-xs text-slate-500 whitespace-nowrap">{u.lastActiveAt ? formatPortalDate(u.lastActiveAt) : '—'}</div>
                <div className="text-xs text-slate-500 whitespace-nowrap">{u.lastOrderAt ? formatPortalDate(u.lastOrderAt) : '—'}</div>
                <div className="text-[13px] font-extrabold text-deep-900 whitespace-nowrap">{u.spend > 0 ? money(u.spend) : '—'}</div>
                <div className="flex justify-end gap-1.5 whitespace-nowrap">
                  <button onClick={() => setSel(u)} className="grid h-8 w-8 place-items-center rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200" title={translatePortalText('View account')}><Eye size={13} /></button>
                  <button
                    onClick={() => openEditModal(u)}
                    disabled={!u.addedByAdmin || u.id === myId || u.deleted}
                    className="grid h-8 w-8 place-items-center rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40"
                    title={u.deleted ? translatePortalText('Deleted account — cannot be edited') : u.id === myId ? translatePortalText('You cannot edit your own account here') : !u.addedByAdmin ? translatePortalText('Only users added by an admin can be edited') : translatePortalText('Edit user')}
                  >
                    <Pencil size={13} />
                  </button>
                  <button onClick={() => void resetPassword(u)} disabled={u.deleted} className="grid h-8 w-8 place-items-center rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40" title={translatePortalText(u.deleted ? 'Deleted account — no password to reset' : 'Send password reset')}><KeyRound size={13} /></button>
                  {/* Unblock looked identical to Block — same red ban icon. */}
                  <button onClick={() => void toggleBlocked(u)} disabled={u.id === myId || u.deleted}
                    className={`grid h-8 w-8 place-items-center rounded-lg disabled:cursor-not-allowed disabled:opacity-40 ${!u.isActive ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100' : 'bg-rose-50 text-rose-500 hover:bg-rose-100'}`}
                    title={u.id === myId ? translatePortalText('You cannot block your own account') : u.deleted ? translatePortalText('Deleted by its owner — cannot be reactivated') : !u.isActive ? translatePortalText('Unblock — let them sign in again') : translatePortalText('Block — stop them signing in')}>
                    {!u.isActive ? <Check size={13} /> : <Ban size={13} />}
                  </button>
                  <button onClick={() => void deleteUser(u)} disabled={u.id === myId || u.deleted}
                    className="grid h-8 w-8 place-items-center rounded-lg bg-rose-50 text-rose-500 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-40"
                    title={u.id === myId ? translatePortalText('You cannot delete your own account') : u.deleted ? translatePortalText('This account is already deleted') : translatePortalText('Delete — permanently remove this account')}>
                    <Trash2 size={13} />
                  </button>
                </div>
              </motion.div>
            ))}
            {loading && users.length === 0 && <div className="px-4 py-14 text-center text-sm text-slate-400">{translatePortalText('Loading users…')}</div>}
            {!loading && !error && users.length === 0 && <div className="px-4 py-14 text-center text-sm text-slate-400">{translatePortalText('No accounts yet. They appear here as soon as people sign up.')}</div>}
          </div>
          <TablePagination state={tf} noun={translatePortalText('accounts')} />
        </div>
      </div>
      </>}

      <Modal open={!!sel} onClose={() => setSel(null)} title={sel ? `${sel.roleIcon} ${sel.name}` : ''} wide>
        {sel && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <img src={sel.avatar} className="h-16 w-16 rounded-2xl object-cover" />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 font-display text-lg font-extrabold text-deep-900">{sel.name}{sel.verified && <BadgeCheck size={16} className="text-emerald-500" />}</p>
                <p className="text-xs text-slate-400">{sel.role}{sel.context ? ` · ${sel.context}` : ''}</p>
                <p className="text-xs text-slate-400">{sel.email} · {translatePortalTemplate('Account ID: {{id}}', { id: sel.id })} · {translatePortalTemplate('Joined {{date}}', { date: sel.joined })}</p>
                <div className="mt-1.5 flex gap-1.5">{sel.tags.map((t: string) => <span key={t} className="chip bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 !text-[10px]">{translatePortalText(t)}</span>)}</div>
              </div>
              <ABadge dot={sel.status === 'Active'}>{sel.status}</ABadge>
            </div>
            {sel.addedByAdmin && sel.missingFields?.length > 0 && !sel.deleted && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
                <div className="flex items-start gap-2">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-600" />
                  <div>
                    <p className="font-extrabold">{translatePortalText('Some user details are still missing')}</p>
                    <p className="mt-0.5 text-amber-700">
                      {translatePortalTemplate('Missing: {{fields}}', { fields: sel.missingFields.map((f: string) => translatePortalText(f)).join(', ') })}
                    </p>
                  </div>
                </div>
                {sel.id !== myId && (
                  <button type="button" className="btn-ghost !bg-white !py-1.5 !text-xs !text-amber-800" onClick={() => openEditModal(sel)}>
                    <Pencil size={12} /> {translatePortalText('Complete details')}
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                [translatePortalText('Bookings'), sel.bookings ? formatPortalNumber(sel.bookings) : '—'],
                [translatePortalText('Total spent'), sel.spend ? money(sel.spend) : '—'],
                [translatePortalText('Joined'), sel.joined],
                [translatePortalText('Last order'), sel.lastOrderAt ? formatPortalDate(sel.lastOrderAt) : '—']
              ].map(([l, v]) => (
                <div key={l} className="rounded-xl bg-sand p-3 text-center"><p className="text-[10px] font-bold uppercase text-slate-400">{l}</p><p className="font-display text-base font-extrabold text-deep-900">{v}</p></div>
              ))}
            </div>

            <DetailList title="Contact" rows={[
              ['Email', sel.email],
              ['Phone', sel.phone ? <bdi dir="ltr">{sel.phone}</bdi> : ''],
              ['Location', sel.country !== '—' ? sel.country : ''],
              ['Last active', sel.lastActiveAt ? formatPortalDate(sel.lastActiveAt) : translatePortalText('Not signed in recently')],
              ['Login', sel.isActive ? translatePortalText('Can sign in') : translatePortalText('Cannot sign in')],
              ['Deleted', sel.deletedAt ? translatePortalTemplate('By the account owner on {{date}}. Records are kept; the account cannot be reactivated.', { date: formatPortalDate(sel.deletedAt) }) : ''],
            ]} />

            {d.employment && (
              <DetailList title="Works for" rows={[
                ['Business', <bdi dir="auto">{d.employment.employerName}</bdi>],
                ['Vertical', translatePortalText(STAFF_KIND_LABEL[d.employment.kind] ?? 'Staff')],
                ['Job', d.employment.staffRole ? plainLabel(d.employment.staffRole) : ''],
                ['Workplace', d.employment.workplace ? <bdi dir="auto">{d.employment.workplace}</bdi> : ''],
                ['BoatPro approval', translatePortalText(APPROVAL_LABEL[d.employment.approvalStatus] ?? d.employment.approvalStatus)],
                ['Staff status', d.employment.staffStatus ? STAGE_LABEL[d.employment.staffStatus] ? translatePortalText(STAGE_LABEL[d.employment.staffStatus]) : plainLabel(d.employment.staffStatus) : ''],
                ['Reason declined', d.employment.rejectionReason ?? ''],
              ]} action={
                <button className="text-xs font-bold text-emerald-600 hover:underline" onClick={() => { setSel(null); nav(STAFF_PAGE[d.employment!.kind]) }}>{translatePortalText('Open staff page')}</button>
              } />
            )}

            {d.business && (
              <DetailList title="Business" rows={[
                ['Business name', d.business.name ? <bdi dir="auto">{d.business.name}</bdi> : ''],
                ['City', d.business.city ?? ''],
                ['Approval', d.business.onboardingStatus ? plainLabel(d.business.onboardingStatus) : ''],
                ['Billing', d.business.billingModel ? translatePortalText(d.business.billingModel === 'subscription' ? 'Subscription' : 'Commission') : ''],
                ['Commission rate', typeof d.business.commissionRate === 'number' ? formatPortalPercent(d.business.commissionRate) : ''],
                ['Provider type', d.business.providerKind === 'scuba_diver' ? translatePortalText('Scuba diving') : ''],
              ]} action={
                PROVIDER_PANEL[sel.roleKey]
                  ? <button className="text-xs font-bold text-emerald-600 hover:underline" onClick={() => { setSel(null); nav(PROVIDER_PANEL[sel.roleKey]) }}>{translatePortalText('Open provider directory')}</button>
                  : undefined
              } />
            )}

            {d.adminTeam && (
              <DetailList title="BoatPro team" rows={[
                ['Access', translatePortalText(d.adminTeam.scope === 'owner' ? 'Owner — every page' : 'Team member — chosen pages')],
                ['Department', d.adminTeam.department ?? ''],
                ['Job title', d.adminTeam.title ?? ''],
                ['Pages', d.adminTeam.scope === 'team' ? formatPortalNumber(d.adminTeam.pages) : ''],
                ['Team status', d.adminTeam.status ? plainLabel(d.adminTeam.status) : ''],
              ]} action={
                d.adminTeam.scope === 'team'
                  ? <button className="text-xs font-bold text-emerald-600 hover:underline" onClick={() => { setSel(null); nav('/admin/team') }}>{translatePortalText('Manage access')}</button>
                  : undefined
              } />
            )}

            {d.supportAgent && (
              <DetailList title="Support agent" rows={[
                ['Agent status', plainLabel(d.supportAgent.status)],
                ['Taking cases', translatePortalText(d.supportAgent.available ? 'Yes' : 'No')],
                ['Case limit', formatPortalNumber(d.supportAgent.capacity)],
                ['Help desks', d.supportAgent.desks.map(desk => plainLabel(desk)).join(', ')],
              ]} action={
                <button className="text-xs font-bold text-emerald-600 hover:underline" onClick={() => { setSel(null); nav('/admin/support-agents') }}>{translatePortalText('Open support agents')}</button>
              } />
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
              {!canSuspend(sel) && (
                <p className="me-auto text-[11px] text-slate-400">
                  {translatePortalText(sel.id === myId ? 'This is your own account.' : sel.deleted ? 'This account was deleted by its owner and cannot be changed.' : 'Only provider accounts can be suspended. To stop this person signing in, use Block in the list.')}
                </p>
              )}
              {sel.addedByAdmin && !sel.deleted && sel.id !== myId && (
                <button className="btn-ghost" onClick={() => openEditModal(sel)}>
                  <Pencil size={13} /> {translatePortalText('Edit user')}
                </button>
              )}
              {sel.status === 'Suspended' ? (
                <button className="btn-admin disabled:opacity-50" disabled={!canSuspend(sel)} onClick={() => void setSuspended(sel, false)}>{translatePortalText('Reinstate')}</button>
              ) : (
                <button className="btn-ghost !text-amber-600 disabled:opacity-50" disabled={!canSuspend(sel)} onClick={() => void setSuspended(sel, true)}>{translatePortalText('Suspend')}</button>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={userModalOpen}
        onClose={() => { if (!savingUser) setUserModalOpen(false) }}
        title={editingUser ? translatePortalTemplate('Edit {{name}}', { name: editingUser.name }) : translatePortalText('Add user')}
        wide={PROVIDER_ROLE_KEYS.includes(fRole)}
      >
        {(() => {
          const isProv = PROVIDER_ROLE_KEYS.includes(fRole)
          const missingFormDetails: string[] = []
          if (!fPhone.trim() && !fContactNumber.trim()) missingFormDetails.push('Phone')
          if (!fCity.trim()) missingFormDetails.push('City')
          if (!fCountry.trim()) missingFormDetails.push('Country')
          if (isProv) {
            if (!fBusinessName.trim()) missingFormDetails.push('Business name')
            if (!fAddress.trim()) missingFormDetails.push('Business address')
            if (fBillingModel === 'skip' || (fBillingModel === 'subscription' && !fSubscriptionPackageId)) {
              missingFormDetails.push('Plan')
            }
          }
          const missingListText = missingFormDetails.map(f => translatePortalText(f)).join(', ')
          const effectiveBillingModel =
            fBillingModel === 'commission' || (fBillingModel === 'subscription' && fSubscriptionPackageId)
              ? fBillingModel
              : undefined
          return (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault()
            if (savingUser) return
            const name = fName.trim()
            const email = fEmail.trim()
            if (name.length < 2) { toast(translatePortalText('Name must be at least 2 characters'), 'warn'); return }
            if (!email || !email.includes('@')) { toast(translatePortalText('Enter a valid email address'), 'warn'); return }
            if (!editingUser && fPassword.length < 8) { toast(translatePortalText('Password must be at least 8 characters'), 'warn'); return }

            if (missingFormDetails.length > 0) {
              const proceed = await confirm({
                title: editingUser ? 'Save with missing details?' : 'Create user with missing details?',
                body: translatePortalTemplate('These details are still missing: {{fields}}. You can skip them now and edit this user later.', { fields: missingListText }),
                confirmLabel: editingUser ? 'Save anyway' : 'Create anyway',
                cancelLabel: 'Fill details',
              })
              if (!proceed) return
            }

            setSavingUser(true)
            try {
              if (editingUser) {
                await adminPortalApi.updateUser(editingUser.id, {
                  name,
                  email,
                  phone: fPhone.trim(),
                  role: fRole,
                  providerKind: fRole === 'boat_provider' ? fProviderKind : undefined,
                  businessName: isProv ? fBusinessName.trim() : '',
                  businessNameAr: isProv ? fBusinessNameAr.trim() : '',
                  contactNumber: isProv ? fContactNumber.trim() : '',
                  address: isProv ? fAddress.trim() : '',
                  description: isProv ? fDescription.trim() : '',
                  hasVatCertificate: isProv ? fHasVat : undefined,
                  city: fCity.trim(),
                  country: fCountry.trim(),
                  isActive: fIsActive,
                  ...(isProv
                    ? {
                        onboardingStatus: fOnboardingStatus,
                        ...(effectiveBillingModel
                          ? {
                              billingModel: effectiveBillingModel,
                              subscriptionPackageId: effectiveBillingModel === 'subscription' ? fSubscriptionPackageId : '',
                              commissionPackageId: effectiveBillingModel === 'commission' ? fCommissionPackageId : '',
                              ...(effectiveBillingModel === 'subscription' ? { firstPeriod: fFirstPeriod } : {}),
                            }
                          : {}),
                      }
                    : {}),
                })
                toast(
                  missingFormDetails.length > 0
                    ? translatePortalTemplate('{{name}} was updated — reminder: some details are still missing', { name })
                    : translatePortalTemplate('{{name}} was updated', { name })
                )
              } else {
                await adminPortalApi.createUser({
                  name,
                  email,
                  password: fPassword,
                  phone: fPhone.trim() || undefined,
                  role: fRole,
                  providerKind: fRole === 'boat_provider' ? fProviderKind : undefined,
                  businessName: isProv && fBusinessName.trim() ? fBusinessName.trim() : undefined,
                  businessNameAr: isProv && fBusinessNameAr.trim() ? fBusinessNameAr.trim() : undefined,
                  contactNumber: isProv && fContactNumber.trim() ? fContactNumber.trim() : undefined,
                  address: isProv && fAddress.trim() ? fAddress.trim() : undefined,
                  description: isProv && fDescription.trim() ? fDescription.trim() : undefined,
                  hasVatCertificate: isProv ? fHasVat : undefined,
                  city: fCity.trim() || undefined,
                  country: fCountry.trim() || undefined,
                  isActive: fIsActive,
                  ...(isProv
                    ? {
                        onboardingStatus: fOnboardingStatus,
                        ...(effectiveBillingModel
                          ? {
                              billingModel: effectiveBillingModel,
                              subscriptionPackageId: effectiveBillingModel === 'subscription' ? fSubscriptionPackageId : undefined,
                              commissionPackageId: effectiveBillingModel === 'commission' && fCommissionPackageId ? fCommissionPackageId : undefined,
                              ...(effectiveBillingModel === 'subscription' ? { firstPeriod: fFirstPeriod } : {}),
                            }
                          : {}),
                      }
                    : {}),
                })
                toast(
                  missingFormDetails.length > 0
                    ? translatePortalTemplate('{{name}} was added — reminder: complete missing details later', { name })
                    : translatePortalTemplate('{{name}} was added', { name })
                )
              }
              setUserModalOpen(false)
              setSel(null)
              await reload()
            } catch (err) {
              toast(errorMessage(err), 'warn')
            } finally {
              setSavingUser(false)
            }
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">{translatePortalText('Full name')} <span className="text-rose-500">*</span></label>
              <input className="input" value={fName} onChange={e => setFName(e.target.value)} placeholder={translatePortalText('e.g. Ramzi Aladmawi')} maxLength={100} required />
            </div>
            <div>
              <label className="label">{translatePortalText('Email')} <span className="text-rose-500">*</span></label>
              <input type="email" className="input" value={fEmail} onChange={e => setFEmail(e.target.value)} placeholder={translatePortalText('name@example.com')} maxLength={150} required />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">{translatePortalText('Role')} <span className="text-rose-500">*</span></label>
              <select
                className="input"
                value={fRole}
                onChange={e => {
                  const next = e.target.value
                  setFRole(next)
                  setFSubscriptionPackageId('')
                  setFCommissionPackageId('')
                }}
              >
                {ADMIN_USER_ROLE_KEYS.filter(r => r !== 'admin' || isOwner).map(r => (
                  <option key={r} value={r}>{roleMeta(r).icon} {translatePortalText(roleMeta(r).label)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">{translatePortalText('Phone')}</label>
              <input className="input" dir="ltr" value={fPhone} onChange={e => setFPhone(e.target.value)} placeholder="+9665XXXXXXXX" maxLength={30} />
            </div>
          </div>

          {!editingUser && (
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="label !mb-0">{translatePortalText('Password')} <span className="text-rose-500">*</span></label>
                <button
                  type="button"
                  onClick={() => { setFPassword(generateStrongPassword()); setShowPassword(true) }}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 hover:underline"
                >
                  <RefreshCw size={11} /> {translatePortalText('Generate')}
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="input pe-10"
                  value={fPassword}
                  onChange={e => setFPassword(e.target.value)}
                  placeholder={translatePortalText('At least 8 characters')}
                  minLength={8}
                  maxLength={72}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(s => !s)}
                  className="absolute inset-y-0 end-0 grid w-10 place-items-center text-slate-400 hover:text-deep-900"
                  aria-label={translatePortalText(showPassword ? 'Hide password' : 'Show password')}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>
          )}

          {PROVIDER_ROLE_KEYS.includes(fRole) && (
            <div className="space-y-3 rounded-2xl border border-slate-100 bg-sand/50 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {translatePortalText('Business & onboarding')}
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label">{translatePortalText('Business name')}</label>
                  <input className="input" value={fBusinessName} onChange={e => setFBusinessName(e.target.value)} placeholder={translatePortalText('e.g. Red Sea Charters')} maxLength={150} />
                </div>
                <div>
                  <label className="label">{translatePortalText('Business name (Arabic)')}</label>
                  <input className="input" dir="rtl" value={fBusinessNameAr} onChange={e => setFBusinessNameAr(e.target.value)} placeholder={translatePortalText('مثال: رحلات البحر الأحمر')} maxLength={150} />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label">{translatePortalText('Business contact number')}</label>
                  <input className="input" dir="ltr" value={fContactNumber} onChange={e => setFContactNumber(e.target.value)} placeholder={translatePortalText('Defaults to phone if blank')} maxLength={30} />
                </div>
                <div>
                  <label className="label">{translatePortalText('Business address')}</label>
                  <input className="input" value={fAddress} onChange={e => setFAddress(e.target.value)} placeholder={translatePortalText('e.g. Obhur North Marina')} maxLength={300} />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label">{translatePortalText('Approval')}</label>
                  <select className="input" value={fOnboardingStatus} onChange={e => setFOnboardingStatus(e.target.value as 'approved' | 'pending' | 'incomplete')}>
                    <option value="approved">{translatePortalText('Approved')}</option>
                    <option value="pending">{translatePortalText('Pending')}</option>
                    <option value="incomplete">{translatePortalText('Incomplete')}</option>
                  </select>
                </div>
                {fRole === 'boat_provider' ? (
                  <div>
                    <label className="label">{translatePortalText('Provider type')}</label>
                    <select className="input" value={fProviderKind} onChange={e => setFProviderKind(e.target.value as 'standard' | 'scuba_diver')}>
                      <option value="standard">{translatePortalText('Standard boat provider')}</option>
                      <option value="scuba_diver">{translatePortalText('Scuba diving')}</option>
                    </select>
                  </div>
                ) : (
                  <div className="flex items-end">
                    <label className="flex w-full items-center gap-2.5 rounded-xl bg-white px-3.5 py-2.5 text-xs font-semibold text-deep-900 ring-1 ring-slate-200/80">
                      <input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={fHasVat} onChange={e => setFHasVat(e.target.checked)} />
                      {translatePortalText('Has VAT certificate')}
                    </label>
                  </div>
                )}
              </div>

              {fRole === 'boat_provider' && (
                <label className="flex items-center gap-2.5 rounded-xl bg-white px-3.5 py-2.5 text-xs font-semibold text-deep-900 ring-1 ring-slate-200/80">
                  <input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={fHasVat} onChange={e => setFHasVat(e.target.checked)} />
                  {translatePortalText('Has VAT certificate')}
                </label>
              )}

              <div>
                <label className="label">{translatePortalText('About the business')}</label>
                <textarea className="input min-h-[64px]" value={fDescription} onChange={e => setFDescription(e.target.value)} placeholder={translatePortalText('Optional short description shown to customers')} maxLength={2000} />
              </div>

              <div className="space-y-2.5 border-t border-slate-200/70 pt-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="label !mb-0">{translatePortalText('Plan & billing model')}</label>
                  {loadingPkgs && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Loader2 size={11} className="animate-spin" /> {translatePortalText('Loading plans…')}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {([
                    ['skip', 'Skip for now'],
                    ['commission', 'Commission'],
                    ['subscription', 'Subscription'],
                  ] as const).map(([model, label]) => (
                    <button
                      key={model}
                      type="button"
                      onClick={() => setFBillingModel(model)}
                      className={`rounded-xl border px-3 py-2 text-start text-xs font-bold transition ${
                        fBillingModel === model
                          ? model === 'skip'
                            ? 'border-amber-400 bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                            : 'border-emerald-500 bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {translatePortalText(label)}
                    </button>
                  ))}
                </div>

                {fBillingModel === 'commission' && (
                  <div>
                    <label className="label">{translatePortalText('Commission plan')}</label>
                    <select className="input" value={fCommissionPackageId} onChange={e => setFCommissionPackageId(e.target.value)}>
                      <option value="">{translatePortalText('Platform default commission rate')}</option>
                      {rolePkgs.comm.map(p => {
                        const pid = p.id || p._id || ''
                        const rateLabel = p.commissionType === 'fixed'
                          ? `${money(p.fixedAmountSar ?? 0)} / ${translatePortalText('booking')}`
                          : formatPortalPercent(p.commissionPercentage ?? 0)
                        return <option key={pid} value={pid}>{p.name} — {rateLabel}</option>
                      })}
                    </select>
                  </div>
                )}

                {fBillingModel === 'subscription' && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="label">{translatePortalText('Subscription plan')}</label>
                      <select
                        className="input"
                        value={fSubscriptionPackageId}
                        onChange={e => setFSubscriptionPackageId(e.target.value)}
                      >
                        <option value="">{translatePortalText('Choose a subscription plan…')}</option>
                        {rolePkgs.sub.map(p => {
                          const pid = p.id || p._id || ''
                          const mo = p.durationMonths || 1
                          return (
                            <option key={pid} value={pid}>
                              {p.name} — {money(p.price)} / {formatPortalNumber(mo)} {translatePortalText(mo === 1 ? 'month' : 'months')}
                            </option>
                          )
                        })}
                      </select>
                      {!loadingPkgs && rolePkgs.sub.length === 0 && (
                        <p className="mt-1 text-[11px] text-amber-600">
                          {translatePortalText('No active subscription plans for this provider type. Create one in Packages & Pricing or switch to Commission.')}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="label">{translatePortalText('First period')}</label>
                      <select
                        className="input"
                        value={fFirstPeriod}
                        onChange={e => setFFirstPeriod(e.target.value as 'complimentary' | 'require_payment')}
                      >
                        <option value="complimentary">{translatePortalText('Complimentary (active now, SAR 0)')}</option>
                        <option value="require_payment">{translatePortalText('Require payment (provider pays)')}</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">{translatePortalText('City')}</label>
              <input className="input" value={fCity} onChange={e => setFCity(e.target.value)} placeholder={translatePortalText('e.g. Jeddah')} maxLength={120} />
            </div>
            <div>
              <label className="label">{translatePortalText('Country')}</label>
              <input className="input" value={fCountry} onChange={e => setFCountry(e.target.value)} placeholder={translatePortalText('e.g. Saudi Arabia')} maxLength={80} />
            </div>
          </div>

          <label className="flex items-center gap-2.5 rounded-xl bg-sand px-3.5 py-2.5 text-xs font-semibold text-deep-900">
            <input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={fIsActive} onChange={e => setFIsActive(e.target.checked)} />
            {translatePortalText('Account is active (can sign in)')}
          </label>

          {missingFormDetails.length > 0 && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-800">
              <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-600" />
              <p>
                {translatePortalTemplate('Reminder — missing details ({{fields}}). You can still save now and fill them in later.', { fields: missingListText })}
              </p>
            </div>
          )}

          {editingUser && (
            <p className="text-[11px] text-slate-400">
              {translatePortalText('To change this account’s password, use the key icon or the Passwords tab.')}
            </p>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button type="button" className="btn-ghost" onClick={() => setUserModalOpen(false)} disabled={savingUser}>
              {translatePortalText('Cancel')}
            </button>
            <button type="submit" className="btn-admin" disabled={savingUser}>
              {savingUser && <Loader2 size={14} className="animate-spin" />}
              {translatePortalText(savingUser ? 'Saving…' : editingUser ? 'Save changes' : 'Create user')}
            </button>
          </div>
        </form>
          )
        })()}
      </Modal>
    </PageWrap>
  )
}

/** Each provider role's directory, for the account drawer's shortcut. */
const PROVIDER_PANEL: Record<string, string> = {
  boat_provider: '/admin/boat/providers', marina_provider: '/admin/marina/providers',
  fuel_provider: '/admin/fuel/providers', maintenance_provider: '/admin/maintenance/providers',
}

// ══════════ PROVIDERS & VENDORS (§3, §4) ══════════
export function AdminProviders() { return <ProvidersPage /> }
function ProvidersPage() {
  const [tab, setTab] = useState<'Providers' | 'Vendors'>('Providers')
  const [providers, setProviders] = useState<any[]>([])
  const [vendors, setVendors] = useState<UiVendor[]>([])
  const [addVendor, setAddVendor] = useState(false)
  const [vName, setVName] = useState('')
  const [vCategory, setVCategory] = useState('spare_parts')
  const [vCommission, setVCommission] = useState('15')
  const [vBranches, setVBranches] = useState('1')
  const nav = useNavigate()

  const loadVendors = () => {
    adminPortalApi.vendors({ limit: 200 })
      .then(res => setVendors(res.data.items.map(mapVendor)))
      .catch(() => toast(translatePortalText('Could not load the vendors. Please refresh the page.'), 'warn'))
  }

  /**
   * Named so a decision can refresh the list it just changed.
   *
   * `revenue`, `bookings`, `rating`, `staff`, `plan` and `manager` are no longer
   * invented here. They were the literals `0`, `0`, `0`, `1`, `'Free'` and
   * `'Admin'`, so every provider card claimed no revenue, no bookings, one
   * staff member and a Free plan regardless of the truth — and a provider on a
   * paid package, with money owed to them, looked identical to a dormant one.
   * The real figures live on the vertical consoles and on Packages &
   * Settlements, which read them from the ledger.
   */
  const reloadProviders = () =>
    adminPortalApi.users({ limit: 500 })
      .then(res => {
        const provUsers = res.data.items.filter(u => u.role.endsWith('_provider'))
        setProviders(provUsers.map((u): any => ({
          id: u.id || u._id,
          name: businessNameOf(u.business) || u.name,
          kind: u.role === 'marina_provider' ? 'Marina' : u.role === 'boat_provider' ? 'Boat' : u.role === 'fuel_provider' ? 'Fuel' : 'Maintenance',
          icon: u.role === 'marina_provider' ? '⚓' : u.role === 'boat_provider' ? '⛵' : u.role === 'fuel_provider' ? '⛽' : '🔧',
          owner: u.name,
          email: u.deletedIdentity?.email || u.email,
          avatar: fileUrl(u.avatar) || avatar(1),
          deletedAt: u.deletedAt ?? null,
          status: u.deletedAt ? 'Deleted by user' : !u.isActive ? 'Blocked' : u.onboarding?.status === 'suspended' ? 'Suspended' : u.onboarding?.status === 'pending' ? 'Pending' : u.onboarding?.status === 'approved' ? 'Live' : 'Pending',
          verified: u.onboarding?.status === 'approved',
          joinedAt: u.createdAt || '',
          joined: u.createdAt ? formatPortalDate(new Date(u.createdAt)) : '—',
          image: listingPhoto(
            businessNameOf(u.business) || u.name,
            u.role === 'marina_provider' ? 'marina' : u.role === 'boat_provider' ? 'boat' : u.role === 'maintenance_provider' ? 'workshop' : 'fuel'
          )
        })))
      })
      .catch(() => toast(translatePortalText('Could not load the providers. Please refresh the page.'), 'warn'))

  useEffect(() => {
    void reloadProviders()
    loadVendors()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /**
   * Approve, decline, suspend or reinstate a provider — for real.
   *
   * Every one of these four buttons used to be a bare toast: "X approved — now
   * live", "X rejected", "X suspended", "X re-activated". No request was made
   * in any case, so an admin could work through the pending queue, be told each
   * business was live, and leave every one of them still waiting. The vendor
   * buttons a few lines below have always called the API, which is what made
   * the difference invisible — the two halves of this page looked identical and
   * only one of them worked.
   */
  const decideProvider = async (
    prov: { id: string; name: string },
    action: 'approve' | 'reject' | 'suspend' | 'reinstate'
  ) => {
    const copy = {
      approve: { title: translatePortalTemplate('Approve {{name}}?', { name: prov.name }), body: 'They can start taking bookings straight away.', label: 'Approve', done: translatePortalTemplate('{{name}} is approved and now live', { name: prov.name }), danger: false },
      reject: { title: translatePortalTemplate('Decline {{name}}?', { name: prov.name }), body: 'They will not be able to take bookings. You can still approve them later.', label: 'Decline', done: translatePortalTemplate('The application from {{name}} was declined', { name: prov.name }), danger: true },
      suspend: { title: translatePortalTemplate('Suspend {{name}}?', { name: prov.name }), body: 'They cannot take new bookings. Bookings customers already paid for go ahead as normal.', label: 'Suspend', done: translatePortalTemplate('{{name}} is suspended', { name: prov.name }), danger: true },
      reinstate: { title: translatePortalTemplate('Reinstate {{name}}?', { name: prov.name }), body: 'They can take bookings again.', label: 'Reinstate', done: translatePortalTemplate('{{name}} is reinstated', { name: prov.name }), danger: false },
    }[action]
    const onboardingStatus =
      action === 'approve' || action === 'reinstate' ? 'approved' : action === 'suspend' ? 'suspended' : 'rejected'

    return confirmAndRun({
      title: copy.title,
      body: copy.body,
      confirmLabel: copy.label,
      busyLabel: 'Saving…',
      danger: copy.danger,
      success: copy.done,
      run: async () => {
        await adminPortalApi.updateUser(prov.id, { onboardingStatus })
        await reloadProviders()
      },
    })
  }

  const setVendorStatus = (v: UiVendor, status: 'approved' | 'suspended') => {
    adminPortalApi.updateVendor(v.id, { status })
      .then(() => {
        const done = status === 'approved'
          ? (v.status === 'Suspended' ? '{{name}} is reinstated' : '{{name}} is approved')
          : (v.status === 'Pending' ? '{{name}} was rejected' : '{{name}} is suspended')
        toast(translatePortalTemplate(done, { name: v.name }), status === 'approved' ? 'success' : 'warn'); loadVendors()
      })
      .catch(() => toast(translatePortalText('Could not update the vendor. Please try again.'), 'warn'))
  }
  const removeVendor = (v: UiVendor) => {
    adminPortalApi.removeVendor(v.id)
      .then(() => { toast(translatePortalTemplate('{{name}} was removed', { name: v.name }), 'warn'); setVendors(list => list.filter(x => x.id !== v.id)) })
      .catch(() => toast(translatePortalText('Could not remove the vendor. Please try again.'), 'warn'))
  }
  const submitVendor = () => {
    if (!vName.trim()) { toast(translatePortalText('Enter the vendor name.'), 'warn'); return }
    adminPortalApi.createVendor({ name: vName.trim(), category: vCategory as any, commissionPct: Number(vCommission) || 0, branches: Number(vBranches) || 1 })
      .then(() => { toast(translatePortalText('Vendor added')); setAddVendor(false); setVName(''); setVCommission('15'); setVBranches('1'); loadVendors() })
      .catch(() => toast(translatePortalText('Could not add the vendor. Please try again.'), 'warn'))
  }

  return (
    <PageWrap>
      <AdminHeader
        title={translatePortalText('Providers & Vendors')}
        sub={translatePortalText('Approve new businesses, and suspend or reinstate the ones already on BoatPro.')}
        icon={<BadgeCheck className="text-emerald-500" />}
        actions={tab === 'Vendors'
          ? <button className="btn-admin" onClick={() => setAddVendor(true)}><Plus size={15} /> {translatePortalText('Add vendor')}</button>
          : (
            <button className="btn-admin" onClick={() => nav('/admin/subscriptions?tab=invites')}><Plus size={15} /> {translatePortalText('Invite provider')}</button>
          )}
      />

      <div className="mb-4 flex gap-1.5 rounded-2xl bg-white p-1.5 shadow-soft w-fit">
        {(['Providers', 'Vendors'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} className={`relative rounded-xl px-4 py-2 text-[13px] font-bold transition ${tab === t ? 'text-white' : 'text-slate-500 hover:text-deep-900'}`}>
            {tab === t && <motion.span layoutId="prov-tab" className="absolute inset-0 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500" />}
            <span className="relative z-10">{translatePortalText(t)}</span>
          </button>
        ))}
      </div>

      {tab === 'Providers' ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {providers.map((p, i) => (
            <motion.div key={p.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
              className={`card card-hover overflow-hidden ${p.status === 'Pending' ? 'ring-2 ring-amber-300' : ''}`}>
              <div className="relative h-28">
                <Img src={p.image} className="h-full w-full" />
                <div className="absolute inset-0 bg-gradient-to-t from-deep-950/80 via-deep-950/20 to-transparent" />
                <div className="absolute bottom-2 start-3 flex items-center gap-2 text-white">
                  <span className="text-lg">{p.icon}</span>
                  <div><p className="font-display text-[15px] font-extrabold leading-tight">{p.name}</p><p className="text-[10px] text-white/70">{translatePortalTemplate('{{kind}} provider · joined {{date}}', { kind: translatePortalText(p.kind), date: p.joined })}</p></div>
                </div>
                <span className="absolute end-2 top-2"><ABadge dot={p.status === 'Live'}>{translatePortalText(p.status)}</ABadge></span>
              </div>
              <div className="p-4">
                <div className="flex items-center gap-2.5">
                  <img src={p.avatar} className="h-8 w-8 rounded-full object-cover" />
                  <div className="min-w-0 flex-1"><p className="flex items-center gap-1 truncate text-xs font-extrabold text-deep-900">{p.owner}{p.verified && <BadgeCheck size={12} className="text-emerald-500" />}</p><p className="truncate text-[10px] text-slate-400">{p.email || '—'}</p></div>
                  <ABadge>{translatePortalText(p.kind)}</ABadge>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-center">
                  <div className="rounded-xl bg-sand py-2"><p className="font-display text-sm font-extrabold text-deep-900">{p.joined}</p><p className="text-[9px] font-bold uppercase text-slate-400">{translatePortalText('Joined')}</p></div>
                  <div className="rounded-xl bg-sand py-2"><p className="font-display text-sm font-extrabold text-deep-900">{translatePortalText(p.status)}</p><p className="text-[9px] font-bold uppercase text-slate-400">{translatePortalText('Account status')}</p></div>
                </div>
                <div className="mt-3 flex gap-1.5 border-t border-slate-100 pt-3">
                  {p.deletedAt ? (
                    <p className="flex-1 py-1.5 text-center text-[11px] text-slate-400">{translatePortalTemplate('Deleted by its owner on {{date}}', { date: formatPortalDate(p.deletedAt) })}</p>
                  ) : p.status === 'Pending' ? (<>
                    <button onClick={() => void decideProvider(p, 'approve')} className="btn-admin flex-1 !justify-center !py-1.5 !text-[11px]"><Check size={12} /> {translatePortalText('Approve')}</button>
                    <button onClick={() => void decideProvider(p, 'reject')} className="btn-ghost flex-1 !justify-center !py-1.5 !text-[11px] !text-rose-500"><X size={12} /> {translatePortalText('Reject')}</button>
                  </>) : p.status === 'Suspended' ? (
                    <button onClick={() => void decideProvider(p, 'reinstate')} className="btn-admin flex-1 !justify-center !py-1.5 !text-[11px]">{translatePortalText('Reinstate')}</button>
                  ) : (
                    <button onClick={() => void decideProvider(p, 'suspend')} className="btn-ghost flex-1 !justify-center !py-1.5 !text-[11px] !text-amber-600">{translatePortalText('Suspend')}</button>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto custom-scrollbar">
            <div className="min-w-[960px]">
              <div className="grid grid-cols-[1.6fr_1fr_0.9fr_1fr_0.7fr_160px] items-center gap-3 border-b border-slate-100 bg-sand px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <span>{translatePortalText('Vendor')}</span><span>{translatePortalText('Category')}</span><span>{translatePortalText('Status')}</span><span>{translatePortalText('Revenue · commission')}</span><span>{translatePortalText('Documents')}</span><span className="text-right">{translatePortalText('Actions')}</span>
              </div>
              {vendors.map((v, i) => (
                <motion.div key={v.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                  className="grid grid-cols-[1.6fr_1fr_0.9fr_1fr_0.7fr_160px] items-center gap-3 border-b border-slate-50 px-5 py-3.5 transition hover:bg-sand/70">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-lg">{v.icon}</span>
                    <div className="min-w-0"><p className="truncate text-[13px] font-extrabold text-deep-900">{v.name}</p><p className="truncate text-[11px] text-slate-400">{translatePortalTemplate('Branches: {{count}}', { count: formatPortalNumber(v.branches) })} · <Stars n={v.rating} size={10} /></p></div>
                  </div>
                  <div className="text-xs font-semibold text-slate-600 truncate">{translatePortalText(v.category)}</div>
                  <div className="whitespace-nowrap"><ABadge dot={v.status === 'Approved'}>{translatePortalText(v.status)}</ABadge></div>
                  <div className="text-xs whitespace-nowrap"><b className="text-deep-900">{v.revenue ? money(v.revenue) : '—'}</b> <span className="text-slate-400">· {formatPortalPercent(v.commission)}</span></div>
                  <div className="whitespace-nowrap"><ABadge>{translatePortalText(v.docs === 'Complete' ? 'Documents complete' : 'Documents missing')}</ABadge></div>
                  <div className="flex justify-end gap-1.5 whitespace-nowrap">
                    {v.status === 'Pending' ? (<>
                      <button onClick={() => setVendorStatus(v, 'approved')} className="btn-admin !py-1.5 !px-2.5 !text-[11px]">{translatePortalText('Approve')}</button>
                      <button onClick={() => setVendorStatus(v, 'suspended')} className="btn-ghost !py-1.5 !px-2.5 !text-[11px] !text-rose-500">{translatePortalText('Reject')}</button>
                    </>) : (<>
                      {v.status === 'Suspended'
                        ? <button onClick={() => setVendorStatus(v, 'approved')} className="btn-admin !py-1.5 !px-2.5 !text-[11px]">{translatePortalText('Reinstate')}</button>
                        : <button onClick={() => setVendorStatus(v, 'suspended')} className="btn-ghost !py-1.5 !px-2.5 !text-[11px] !text-amber-600">{translatePortalText('Suspend')}</button>}
                      <button onClick={() => removeVendor(v)} className="grid h-7 w-7 place-items-center rounded-lg bg-rose-50 text-rose-500 hover:bg-rose-100" title={translatePortalText('Remove vendor')}><Trash2 size={12} /></button>
                    </>)}
                  </div>
                </motion.div>
              ))}
              {vendors.length === 0 && <div className="px-4 py-14 text-center text-sm text-slate-400">{translatePortalText('No vendors yet — add one to get started.')}</div>}
            </div>
          </div>
        </div>
      )}

      <Modal open={addVendor} onClose={() => setAddVendor(false)} title={`🧰 ${translatePortalText('Add vendor')}`}>
        <div className="space-y-4">
          <div><label className="label">{translatePortalText('Vendor name')}</label><input className="input" value={vName} onChange={e => setVName(e.target.value)} placeholder={translatePortalText("e.g. Marine Parts Co.")} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">{translatePortalText('Category')}</label>
              <select className="input" value={vCategory} onChange={e => setVCategory(e.target.value)}>
                {Object.entries(vendorCategoryLabels).map(([k, l]) => <option key={k} value={k}>{translatePortalText(l)}</option>)}
              </select>
            </div>
            <div><label className="label">{translatePortalText('BoatPro commission (%)')}</label><input type="number" className="input" value={vCommission} onChange={e => setVCommission(e.target.value)} /></div>
          </div>
          <div><label className="label">{translatePortalText('Branches')}</label><input type="number" min={1} className="input" value={vBranches} onChange={e => setVBranches(e.target.value)} /></div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setAddVendor(false)} className="btn-ghost">{translatePortalText('Cancel')}</button>
            <button onClick={submitVendor} className="btn-admin">{translatePortalText('Add vendor')}</button>
          </div>
        </div>
      </Modal>
    </PageWrap>
  )
}

// ══════════ KYC & VERIFICATION (§16) — shared building blocks ══════════
// Reused by the global Users panel AND each provider vertical's own KYC page.
export function KycStatCards({ items }: { items: KycItem[] }) {
  const stats: [string, number, string][] = [
    ['Waiting for review', items.filter(k => k.status === 'Pending').length, '🗂️'],
    ['Approved', items.filter(k => k.status === 'Approved').length, '✅'],
    ['Rejected', items.filter(k => k.status === 'Rejected').length, '❌'],
    ['Expiring soon', items.filter(k => k.status === 'Expiring').length, '⏳'],
  ]
  return (
    <div className="mb-5 grid grid-cols-2 gap-4 md:grid-cols-4">
      {stats.map(([l, v, icon], i) => (
        <motion.div key={l} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="card p-4 flex items-center gap-3">
          <span className="text-2xl">{icon}</span>
          <div><p className="font-display text-2xl font-extrabold text-deep-900"><Counter value={v} /></p><p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{translatePortalText(l)}</p></div>
        </motion.div>
      ))}
    </div>
  )
}

export function KycBoard({ items, emptyLabel, onView, onApprove, onReject, onRemind }: {
  items: KycItem[]; emptyLabel: string
  onView?: (id: string) => void; onApprove?: (id: string) => void; onReject?: (id: string) => void
  onRemind?: (id: string) => void
}) {
  return (
    <div className="space-y-3">
      {items.map((k, i) => (
        <motion.div key={k.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
          className={`card flex flex-wrap items-center gap-4 p-4 ${k.status === 'Rejected' ? 'ring-1 ring-rose-200' : ''}`}>
          <img src={k.avatar} className="h-11 w-11 shrink-0 rounded-full object-cover" />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-extrabold text-deep-900">{k.who}</p>
            <p className="text-xs text-slate-400">{translatePortalText(k.kind)} · {translatePortalText(k.doc)} · {translatePortalTemplate('Sent {{date}}', { date: k.submitted })}</p>
            {k.note && <p className="mt-1 rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 w-fit">⚠️ {k.note}</p>}
          </div>
          <ABadge dot={k.status === 'Pending'}>{translatePortalText(k.status === 'Pending' ? 'Waiting for review' : k.status === 'Expiring' ? 'Expiring soon' : k.status)}</ABadge>
          <div className="flex gap-1.5">
            {onView && <button onClick={() => onView(k.id)} className="btn-ghost !py-1.5 !px-2.5 !text-[11px]"><Eye size={12} /> {translatePortalText('Open document')}</button>}
            {k.status === 'Pending' && (<>
              {onApprove && <button onClick={() => onApprove(k.id)} className="btn-admin !py-1.5 !px-2.5 !text-[11px]"><Check size={12} /> {translatePortalText('Approve')}</button>}
              {onReject && <button onClick={() => onReject(k.id)} className="btn-ghost !py-1.5 !px-2.5 !text-[11px] !text-rose-500"><X size={12} /> {translatePortalText('Reject')}</button>}
            </>)}
            {k.status === 'Expiring' && onRemind && <button onClick={() => onRemind(k.id)} className="btn-ghost !py-1.5 !px-2.5 !text-[11px] !text-amber-600">{translatePortalText('Ask for a new copy')}</button>}
          </div>
        </motion.div>
      ))}
      {items.length === 0 && <div className="rounded-2xl border border-dashed border-slate-200 py-14 text-center text-sm text-slate-400">{emptyLabel}</div>}
    </div>
  )
}

// ══════════ KYC & VERIFICATION — Users panel master queue (§16) ══════════
export function AdminKyc() { return <KycPage /> }
function KycPage() {
  const [docs, setDocs] = useState<ApiKycDocument[]>([])
  const [loading, setLoading] = useState(true)

  const load = () => {
    setLoading(true)
    documentsApi.all({ limit: 200 })
      .then(res => setDocs(res.data.items))
      .catch(() => toast(translatePortalText('Could not load the documents. Please refresh the page.'), 'warn'))
      .finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [])

  const items = docs.map(toKycItem)
  const viewDoc = (id: string) => {
    const doc = docs.find(d => d._id === id)
    if (doc) window.open(doc.fileUrl, '_blank')
  }
  const approve = (id: string) => {
    documentsApi.verify(id, { status: 'approved' }).then(() => { toast(translatePortalText('Document approved')); load() }).catch(() => toast(translatePortalText('Could not approve the document. Please try again.'), 'warn'))
  }
  const reject = (id: string) =>
    confirmAndRun({
      title: translatePortalText('Reject this document?'),
      body: translatePortalText('The holder is told why and can upload a replacement.') || 'The holder is told why and can upload a replacement.',
      input: { label: translatePortalText('Reason for rejection'), placeholder: translatePortalText('Shown to the document holder') || 'Shown to the document holder', required: true, multiline: true, maxLength: 400 },
      confirmLabel: translatePortalText('Reject'),
      busyLabel: translatePortalText('Rejecting...') || 'Rejecting...',
      danger: true,
      run: async (reason) => {
        await documentsApi.verify(id, { status: 'rejected', rejectionReason: reason })
        load()
      },
      success: translatePortalText('Document rejected'),
      error: 'Could not reject the document. Please try again.',
    })

  const expiring = useMemo(() => items.filter(k => k.status === 'Expiring'), [items])

  const remind = (id: string) =>
    void confirmAndRun({
      title: translatePortalText('Ask for a fresh copy?'),
      body: translatePortalText('They get a message asking them to upload a current copy of this document.'),
      confirmLabel: translatePortalText('Send request'),
      busyLabel: translatePortalText('Sending…'),
      input: {
        label: translatePortalText('Message to the holder'),
        initial: translatePortalText('This document is about to expire — please upload a current copy.'),
        required: true,
        multiline: true,
        maxLength: 400,
      },
      success: translatePortalText('New copy requested'),
      run: async (message) => {
        await documentsApi.requestReupload(id, message.trim())
        load()
      },
    })

  const remindAllExpiring = () =>
    confirmAndRun({
      title: translatePortalTemplate('Ask for fresh copies of {{count}} expiring documents?', { count: formatPortalNumber(expiring.length) }),
      body: translatePortalTemplate('The owner of each expiring document is asked to upload a current copy. Requests to send: {{count}}.', { count: formatPortalNumber(expiring.length) }),
      confirmLabel: translatePortalText('Send all'),
      busyLabel: translatePortalText('Sending…'),
      input: {
        label: translatePortalText('Message'),
        initial: translatePortalText('This document is about to expire — please upload a current copy.'),
        required: true,
        multiline: true,
        maxLength: 400,
      },
      run: async (message) => {
        const text = message.trim()
        let sent = 0
        for (const k of expiring) {
          await documentsApi.requestReupload(k.id, text)
          sent++
        }
        load()
        return sent
      },
      success: (sent) => translatePortalTemplate('New copies requested: {{count}}', { count: formatPortalNumber(Number(sent) || 0) }),
    })

  return (
    <PageWrap>
      <AdminHeader
        title={translatePortalText('KYC & Verification')}
        sub={translatePortalText('Identity and business checks (KYC): every ID, business registration, licence, insurance and tax document sent to BoatPro, in one queue.')}
        icon={<ShieldAlert className="text-emerald-500" />}
        actions={
          <button
            className="btn-ghost"
            disabled={expiring.length === 0}
            onClick={() => void remindAllExpiring()}
          >
            {translatePortalText('Ask for renewed documents')}{expiring.length > 0 ? ` (${formatPortalNumber(expiring.length)})` : ''}
          </button>
        }
      />

      {loading ? (
        <div className="card py-14 text-center text-sm text-slate-400">{translatePortalText('Loading documents…')}</div>
      ) : (<>
        <KycStatCards items={items} />
        <KycBoard items={items} emptyLabel={translatePortalText('No documents to check. New uploads will appear here.')} onView={viewDoc} onApprove={approve} onReject={reject} onRemind={remind} />
      </>)}

      {/* verification workflow */}
      <Section title={translatePortalText('How a provider gets onto BoatPro')} sub={translatePortalText('Sign-up → document checks → your approval → live')} className="mt-5">
        <div className="flex items-center gap-1 overflow-x-auto pb-1">
          {['Sign-up', 'ID & business document checks', 'Admin approval', 'Provider goes live', 'Bookings & services', 'Payments & commission', 'Ongoing checks'].map((s, i, arr) => (
            <React.Fragment key={s}>
              <div className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold ${i < 3 ? 'bg-gradient-to-r from-emerald-600 to-teal-500 text-white' : 'bg-slate-100 text-slate-400'}`}>
                {i < 3 && <Check size={12} />}{translatePortalText(s)}
              </div>
              {i < arr.length - 1 && <span className={`h-0.5 w-4 shrink-0 ${i < 2 ? 'bg-emerald-400' : 'bg-slate-200'}`} />}
            </React.Fragment>
          ))}
        </div>
      </Section>
    </PageWrap>
  )
}
