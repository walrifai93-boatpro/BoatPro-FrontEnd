import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Crown, RefreshCw, UserCog, Check, Copy } from 'lucide-react'
import {
  adminTeamApi, type AdminDepartmentPreset, type AdminOwner, type AdminPermissionArea,
  type AdminPermissionGroup, type AdminTeamMember,
} from '../../api/adminTeam'
import { toast, Spinner } from '../../ui'
import { confirmAndRun } from '../../async'
import { translatePortalText, translatePortalTemplate, formatPortalNumber, formatPortalDate } from '../../i18n/runtime'

/**
 * Team & Access — BoatPro owners add head-office staff (marketing, revenue,
 * operations…) to this console and choose, per person, which pages they can
 * open and which actions they can take on each. The server enforces every
 * box on every request; see adminTeamAccess.ts in the backend.
 */

const GROUPS: { key: AdminPermissionGroup; label: string }[] = [
  { key: 'platform', label: 'Platform' },
  { key: 'boat', label: 'Boat providers' },
  { key: 'marina', label: 'Marina providers' },
  { key: 'fuel', label: 'Fuel providers' },
  { key: 'maintenance', label: 'Maintenance' },
  { key: 'customers', label: 'Customers' },
]

const STATUS_STYLE: Record<AdminTeamMember['status'], { label: string; cls: string }> = {
  invited: { label: 'Invitation pending', cls: 'bg-amber-50 text-amber-700' },
  active: { label: 'Active', cls: 'bg-emerald-50 text-emerald-700' },
  disabled: { label: 'Disabled', cls: 'bg-slate-100 text-slate-500' },
}

const viewKey = (area: string) => `${area}:view`

/** Pages a member can open — one per area that holds `view`. */
const pageCount = (perms: string[]) => new Set(perms.map(p => p.split(':')[0])).size

export default function AdminTeam() {
  const [members, setMembers] = useState<AdminTeamMember[]>([])
  const [owners, setOwners] = useState<AdminOwner[]>([])
  const [areas, setAreas] = useState<AdminPermissionArea[]>([])
  const [presets, setPresets] = useState<AdminDepartmentPreset[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [editing, setEditing] = useState<AdminTeamMember | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [department, setDepartment] = useState('')
  const [title, setTitle] = useState('')
  const [perms, setPerms] = useState<Set<string>>(new Set())
  const [openGroup, setOpenGroup] = useState<AdminPermissionGroup>('platform')
  const [saving, setSaving] = useState(false)
  const [inviteUrl, setInviteUrl] = useState('')
  const [copied, setCopied] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      const [list, catalog] = await Promise.all([adminTeamApi.list(), adminTeamApi.catalog()])
      setMembers(list.data.items)
      setOwners(list.data.owners)
      setAreas(catalog.data.areas)
      setPresets(catalog.data.presets)
      setLoadError(null)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'The team could not be loaded'
      setLoadError(msg)
      toast(msg, 'warn')
    } finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [])

  const areaByKey = useMemo(() => new Map(areas.map(a => [a.key, a])), [areas])
  const areaLabel = (key: string) => areaByKey.get(key)?.label ?? key

  const reset = () => {
    setEditing(null); setName(''); setEmail(''); setDepartment(''); setTitle('')
    setPerms(new Set()); setInviteUrl(''); setCopied(false); setOpenGroup('platform')
  }
  const selectMember = (m: AdminTeamMember) => {
    reset()
    setEditing(m)
    setName(m.name); setEmail(m.email); setDepartment(m.department); setTitle(m.title)
    // Stored grants may omit `view` (an action implies it) — show it ticked.
    const next = new Set(m.permissions)
    m.permissions.forEach(p => next.add(viewKey(p.split(':')[0])))
    setPerms(next)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const applyPreset = (preset: AdminDepartmentPreset) => {
    const next = new Set(preset.permissions)
    preset.permissions.forEach(p => next.add(viewKey(p.split(':')[0])))
    setPerms(next)
    if (!department.trim()) setDepartment(preset.label)
  }

  const toggle = (area: string, action: string, on: boolean) => setPerms(prev => {
    const next = new Set(prev)
    if (action === 'view') {
      // Without the page, none of its actions mean anything.
      if (on) next.add(viewKey(area))
      else areaByKey.get(area)?.actions.forEach(a => next.delete(`${area}:${a.key}`))
    } else if (on) {
      next.add(`${area}:${action}`); next.add(viewKey(area))
    } else next.delete(`${area}:${action}`)
    return next
  })
  const setGroup = (group: AdminPermissionGroup, mode: 'none' | 'view' | 'all') => setPerms(prev => {
    const next = new Set(prev)
    for (const area of areas.filter(a => a.group === group)) {
      area.actions.forEach(a => next.delete(`${area.key}:${a.key}`))
      if (mode === 'view') next.add(viewKey(area.key))
      if (mode === 'all') area.actions.forEach(a => next.add(`${area.key}:${a.key}`))
    }
    return next
  })

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!department.trim()) { toast('Choose a department.', 'warn'); return }
    if (!editing && perms.size === 0) { toast('Give them at least one page.', 'warn'); return }
    setSaving(true)
    try {
      const body = { department: department.trim(), title: title.trim(), permissions: [...perms] }
      if (editing) {
        await adminTeamApi.update(editing._id, body)
        toast(translatePortalTemplate('Access updated for {{name}}. It applies on their next click.', { name: editing.name }))
        reset()
      } else {
        const created = await adminTeamApi.create({ name: name.trim(), email: email.trim(), ...body })
        if (created.data.emailSent) {
          toast(translatePortalTemplate('Invitation emailed to {{email}}', { email: email.trim() }))
          reset()
        } else {
          setInviteUrl(created.data.inviteUrl || '')
          toast('Member added — email is unavailable, so copy the invitation link below', 'warn')
        }
      }
      await load()
    } catch (err) { toast(err instanceof Error ? err.message : 'The team member could not be saved', 'warn') }
    finally { setSaving(false) }
  }

  const changeStatus = async (m: AdminTeamMember) => {
    if (busyId) return
    const disabling = m.status === 'active'
    setBusyId(m._id)
    try {
      await confirmAndRun({
        title: disabling ? `Disable ${m.name}?` : `Enable ${m.name}?`,
        body: disabling
          ? 'They are signed out everywhere straight away and cannot sign in again until you enable them. Their history stays attached to the account.'
          : 'They can sign in again with the pages and actions they had.',
        confirmLabel: disabling ? 'Disable' : 'Enable',
        busyLabel: disabling ? 'Disabling…' : 'Enabling…',
        danger: disabling,
        success: disabling ? `${m.name} disabled` : `${m.name} enabled`,
        run: async () => { await adminTeamApi.update(m._id, { status: disabling ? 'disabled' : 'active' }) },
      })
    } finally { setBusyId(null); await load() }
  }
  const resend = async (m: AdminTeamMember) => {
    if (busyId) return
    setBusyId(m._id)
    try {
      const r = await adminTeamApi.resendInvite(m._id)
      setInviteUrl(r.data.inviteUrl || '')
      toast(r.data.emailSent ? 'Invitation resent' : 'Email is unavailable — copy the invitation link below', r.data.emailSent ? undefined : 'warn')
    } catch (err) { toast(err instanceof Error ? err.message : 'The invitation could not be resent', 'warn') }
    finally { setBusyId(null) }
  }
  const withdraw = async (m: AdminTeamMember) => {
    if (busyId) return
    setBusyId(m._id)
    try {
      await confirmAndRun({
        title: `Withdraw the invitation to ${m.name}?`,
        body: 'The link stops working and the pending account is removed. You can invite them again later.',
        confirmLabel: 'Withdraw', busyLabel: 'Withdrawing…', danger: true,
        success: 'Invitation withdrawn',
        run: async () => { await adminTeamApi.withdrawInvite(m._id) },
      })
      if (editing?._id === m._id) reset()
    } finally { setBusyId(null); await load() }
  }
  const copyInvite = async () => {
    try { await navigator.clipboard.writeText(inviteUrl); setCopied(true) }
    catch { toast('Copy the link by selecting it', 'warn') }
  }

  const groupCount = (group: AdminPermissionGroup) =>
    areas.filter(a => a.group === group && perms.has(viewKey(a.key))).length

  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-sm"><UserCog size={20} /></span>
        <div>
          <h1 className="font-display text-2xl font-bold text-deep-900">{translatePortalText('Team & Access')}</h1>
          <p className="text-sm text-slate-500">{translatePortalText('Add your marketing, revenue, operations and other staff, and choose exactly which pages and actions each person can use.')}</p>
        </div>
      </div>
      <button className="btn-ghost" disabled={loading} onClick={() => void load()}><RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> {translatePortalText('Refresh')}</button>
    </div>

    {loadError && <div className="card !border-rose-200 !bg-rose-50 p-3 text-sm text-rose-600">
      {translatePortalText('The team could not be loaded')}: {loadError}{' '}
      <button className="font-bold underline" onClick={() => void load()}>{translatePortalText('Retry')}</button></div>}

    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(420px,560px)]">
      <div className="space-y-5">
        <section className="card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bold text-deep-900">{translatePortalText('Team members')}</h2>
            <span className="text-xs text-slate-400">{formatPortalNumber(members.length)}</span>
          </div>
          {loading && members.length === 0 ? <Spinner /> : members.length === 0 ? (
            <p className="text-sm text-slate-500">{translatePortalText('No team members yet. Invite someone with the form — pick a department to start from, then adjust their pages.')}</p>
          ) : (
            <div className="space-y-2">{members.map(m => {
              const st = STATUS_STYLE[m.status]
              return (
                <div key={m._id} className={`rounded-xl border p-3 transition ${editing?._id === m._id ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-100'}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <strong className="block truncate text-deep-900"><bdi dir="auto">{m.name}</bdi></strong>
                      <p className="truncate text-xs text-slate-500">{m.email}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${st.cls}`}>{translatePortalText(st.label)}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="rounded-full bg-deep-900/5 px-2 py-0.5 font-semibold text-deep-800">{m.department}</span>
                    {m.title && <span className="text-slate-500">{m.title}</span>}
                    <span className="text-slate-400">· {formatPortalNumber(pageCount(m.permissions))} {translatePortalText(pageCount(m.permissions) === 1 ? 'page' : 'pages')}</span>
                  </div>
                  {m.permissions.length > 0 && <p className="mt-1.5 line-clamp-2 text-xs text-slate-500">
                    {[...new Set(m.permissions.map(p => p.split(':')[0]))].slice(0, 6).map(a => translatePortalText(areaLabel(a))).join(' · ')}
                    {pageCount(m.permissions) > 6 ? ' …' : ''}
                  </p>}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button className="btn-ghost !px-2 !py-1 !text-xs" onClick={() => selectMember(m)}>{translatePortalText('Edit access')}</button>
                    {m.status !== 'invited' && <Link className="btn-ghost !px-2 !py-1 !text-xs" to={`/admin/activity?actor=${m._id}`}>{translatePortalText('Activity')}</Link>}
                    {m.status === 'invited' ? <>
                      <button className="btn-ghost !px-2 !py-1 !text-xs" disabled={!!busyId} onClick={() => void resend(m)}>{translatePortalText(busyId === m._id ? 'Sending…' : 'Resend invite')}</button>
                      <button className="btn-ghost !px-2 !py-1 !text-xs !text-rose-600" disabled={!!busyId} onClick={() => void withdraw(m)}>{translatePortalText('Withdraw invite')}</button>
                    </> : <button className="btn-ghost !px-2 !py-1 !text-xs" disabled={!!busyId} onClick={() => void changeStatus(m)}>
                      {translatePortalText(m.status === 'active' ? 'Disable' : 'Enable')}</button>}
                  </div>
                </div>
              )
            })}</div>
          )}
        </section>

        <section className="card p-4">
          <h2 className="mb-1 flex items-center gap-2 font-bold text-deep-900"><Crown size={15} className="text-amber-500" /> {translatePortalText('Owners')}</h2>
          <p className="mb-3 text-xs text-slate-500">{translatePortalText('Owners see every page, and only owners can manage this team or the security settings.')}</p>
          <div className="space-y-1.5">{owners.map(o => (
            <div key={o._id} className="flex items-center justify-between gap-2 text-sm">
              <span className="min-w-0 truncate"><bdi dir="auto">{o.name}</bdi> <span className="text-xs text-slate-400">{o.email}</span></span>
              {o.createdAt && <span className="shrink-0 text-xs text-slate-400">{formatPortalDate(o.createdAt, { year: 'numeric', month: 'short' })}</span>}
            </div>
          ))}</div>
        </section>
      </div>

      <form onSubmit={submit} className="card space-y-4 p-4 xl:sticky xl:top-28">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-deep-900">{editing ? translatePortalTemplate('Access for {{name}}', { name: editing.name }) : translatePortalText('Invite a team member')}</h2>
          {editing && <button type="button" className="text-xs font-semibold text-emerald-600" onClick={reset}>{translatePortalText('New member')}</button>}
        </div>

        {!editing && <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">{translatePortalText('Full name')}<input required minLength={2} className="input mt-1 w-full" value={name} onChange={e => setName(e.target.value)} /></label>
          <label className="block text-sm">{translatePortalText('Work email')}<input required type="email" className="input mt-1 w-full" value={email} onChange={e => setEmail(e.target.value)} /></label>
        </div>}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">{translatePortalText('Department')}
            <input required minLength={2} list="admin-team-departments" className="input mt-1 w-full" value={department} onChange={e => setDepartment(e.target.value)} placeholder={translatePortalText('e.g. Marketing')} />
            <datalist id="admin-team-departments">{presets.map(p => <option key={p.key} value={p.label} />)}</datalist>
          </label>
          <label className="block text-sm">{translatePortalText('Job title (optional)')}<input className="input mt-1 w-full" value={title} onChange={e => setTitle(e.target.value)} placeholder={translatePortalText('e.g. Growth lead')} /></label>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-slate-500">{translatePortalText('Start from a department (you can change any box after)')}</p>
          <div className="flex flex-wrap gap-1.5">{presets.map(p => (
            <button key={p.key} type="button" onClick={() => applyPreset(p)}
              className="rounded-full border border-slate-200 px-2.5 py-1 text-xs font-semibold text-deep-800 transition hover:border-emerald-300 hover:bg-emerald-50">
              {translatePortalText(p.label)}
            </button>
          ))}</div>
        </div>

        <div className="rounded-xl border border-slate-200">
          <div className="flex flex-wrap gap-1 border-b border-slate-100 p-2">{GROUPS.map(g => {
            const n = groupCount(g.key)
            return (
              <button key={g.key} type="button" onClick={() => setOpenGroup(g.key)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${openGroup === g.key ? 'bg-deep-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
                {translatePortalText(g.label)}{n > 0 && <span className={`ms-1.5 rounded-full px-1.5 text-[10px] ${openGroup === g.key ? 'bg-white/20' : 'bg-emerald-100 text-emerald-700'}`}>{formatPortalNumber(n)}</span>}
              </button>
            )
          })}</div>
          <div className="flex items-center justify-end gap-3 px-3 pt-2 text-[11px] font-semibold">
            <button type="button" className="text-slate-500 hover:text-deep-900" onClick={() => setGroup(openGroup, 'none')}>{translatePortalText('None')}</button>
            <button type="button" className="text-slate-500 hover:text-deep-900" onClick={() => setGroup(openGroup, 'view')}>{translatePortalText('View all pages')}</button>
            <button type="button" className="text-emerald-600 hover:text-emerald-700" onClick={() => setGroup(openGroup, 'all')}>{translatePortalText('Everything')}</button>
          </div>
          <div className="max-h-[440px] divide-y divide-slate-100 overflow-y-auto px-3 pb-2">
            {loading && areas.length === 0 ? <div className="py-6"><Spinner /></div> : areas.filter(a => a.group === openGroup).map(area => {
              const hasPage = perms.has(viewKey(area.key))
              return (
                <div key={area.key} className="py-2.5">
                  <label className="flex cursor-pointer items-start gap-2.5">
                    <input type="checkbox" className="mt-0.5" checked={hasPage} onChange={e => toggle(area.key, 'view', e.target.checked)} />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-deep-900">{translatePortalText(area.label)}</span>
                      <span className="block text-xs text-slate-500">{translatePortalText(area.description)}</span>
                    </span>
                  </label>
                  {area.actions.length > 1 && <div className="ms-6 mt-1.5 flex flex-wrap gap-1.5">
                    {area.actions.filter(a => a.key !== 'view').map(action => {
                      const on = perms.has(`${area.key}:${action.key}`)
                      return (
                        <button key={action.key} type="button" onClick={() => toggle(area.key, action.key, !on)} title={translatePortalText(action.label)}
                          className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold transition ${on ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}>
                          {on && <Check size={11} />}{translatePortalText(action.label)}
                        </button>
                      )
                    })}
                  </div>}
                </div>
              )
            })}
          </div>
        </div>

        <p className="text-xs text-slate-500">
          {translatePortalTemplate('{{count}} pages selected.', { count: formatPortalNumber(areas.filter(a => perms.has(viewKey(a.key))).length) })}{' '}
          {translatePortalText('Security & Sign-in and Team & Access always stay with owners.')}
        </p>

        <button className="btn-admin w-full" disabled={saving}>
          {translatePortalText(saving ? 'Saving…' : editing ? 'Save access' : 'Send invitation')}
        </button>

        {inviteUrl && <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs">
          <p className="mb-1.5 font-semibold text-amber-800">{translatePortalText('Email delivery was unavailable. Share this single-use link with them privately — it expires in 7 days.')}</p>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 break-all text-amber-900">{inviteUrl}</code>
            <button type="button" className="btn-ghost !p-1.5" onClick={() => void copyInvite()} title={translatePortalText('Copy link')}>{copied ? <Check size={14} /> : <Copy size={14} />}</button>
          </div>
        </div>}
      </form>
    </div>
  </div>
}
