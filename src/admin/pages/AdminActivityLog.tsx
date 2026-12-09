import React, { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { History, RefreshCw, Download, ChevronDown } from 'lucide-react'
import { auditApi, type AuditEntry } from '../../api/adminTeam'
import { downloadCsv, toast } from '../../ui'
import { errorMessage } from '../../async'
import { translatePortalText, translatePortalTemplate, formatPortalDate, formatPortalTime, formatPortalNumber } from '../../i18n/runtime'

/**
 * Activity log — who changed what, and when.
 *
 * The API writes an audit entry for every admin decision (approvals,
 * refunds, payouts, suspensions, settings) and many provider ones, but no
 * screen read them. With head-office staff now working in the console,
 * owners need to see what each person did. Owners only.
 */

const ACTION_STYLE: Record<string, { label: string; cls: string }> = {
  create: { label: 'Created', cls: 'bg-emerald-50 text-emerald-700' },
  update: { label: 'Changed', cls: 'bg-sky-50 text-sky-700' },
  delete: { label: 'Deleted', cls: 'bg-rose-50 text-rose-600' },
  payment: { label: 'Payment', cls: 'bg-violet-50 text-violet-700' },
  commission: { label: 'Commission', cls: 'bg-amber-50 text-amber-700' },
  payout: { label: 'Payout', cls: 'bg-teal-50 text-teal-700' },
  renewal: { label: 'Renewal', cls: 'bg-indigo-50 text-indigo-700' },
}

/** "DocumentVerification" / "admin_team_member" → "Document verification" / "Admin team member". */
const humanize = (s: string) => {
  const words = s.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

const show = (v: unknown): string => {
  if (v === null || v === undefined || v === '') return '—'
  if (Array.isArray(v)) return v.length > 4 ? `${v.slice(0, 4).map(show).join(', ')} +${v.length - 4}` : v.map(show).join(', ')
  if (typeof v === 'object') return JSON.stringify(v).slice(0, 80)
  const text = String(v)
  // A status or enum value (`approved`, `pending_review`) reads as words in the admin's language.
  if (/^[a-z][a-z_]{1,30}$/.test(text)) return translatePortalText(humanize(text))
  return /^\d{4}-\d{2}-\d{2}T/.test(text) ? formatPortalDate(text) : text.length > 80 ? `${text.slice(0, 80)}…` : text
}

/** The fields an entry changed, before → after; for a create or delete, what it held. */
function changes(e: AuditEntry): { field: string; before?: string; after?: string }[] {
  const before = e.oldValue ?? {}
  const after = e.newValue ?? {}
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])]
  return keys
    .filter(k => JSON.stringify(before[k]) !== JSON.stringify(after[k]))
    .map(k => ({ field: humanize(k), before: k in before ? show(before[k]) : undefined, after: k in after ? show(after[k]) : undefined }))
}

const actorLabel = (e: AuditEntry) => {
  const a = e.actor
  if (!a) return translatePortalText('Deleted account')
  if (a.role === 'admin') return a.adminScope === 'team' ? `${translatePortalText('Admin team')} · ${a.adminTeam?.department ?? ''}` : translatePortalText('Owner')
  return translatePortalText(humanize(a.role))
}

export default function AdminActivityLog() {
  const [params, setParams] = useSearchParams()
  const actor = params.get('actor') ?? ''
  const [who, setWho] = useState<'team' | 'all'>(params.get('who') === 'all' ? 'all' : 'team')
  const [resource, setResource] = useState('')
  const [action, setAction] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [items, setItems] = useState<AuditEntry[]>([])
  const [resources, setResources] = useState<string[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)

  const query = useMemo(() => ({
    ...(actor ? { actor } : who === 'team' ? { scope: 'team' as const } : {}),
    ...(resource ? { resource } : {}), ...(action ? { action } : {}),
    ...(from ? { from } : {}), ...(to ? { to } : {}),
  }), [actor, who, resource, action, from, to])

  const load = (nextPage = 1) => {
    setLoading(true)
    auditApi.list({ ...query, page: nextPage, limit: 50 })
      .then(res => {
        setItems(prev => nextPage === 1 ? res.data.items : [...prev, ...res.data.items])
        setResources(res.data.resources ?? [])
        setTotal(res.data.pagination?.total ?? res.data.items.length)
        setPage(nextPage)
        setError(null)
      })
      .catch(err => setError(errorMessage(err)))
      .finally(() => setLoading(false))
  }
  useEffect(() => { load(1) }, [query])

  const actorName = actor ? items.find(e => e.actor?._id === actor)?.actor?.name : ''
  const clearActor = () => { const p = new URLSearchParams(params); p.delete('actor'); setParams(p, { replace: true }) }

  const exportCsv = () => {
    if (!items.length) { toast(translatePortalText('Nothing to export'), 'warn'); return }
    downloadCsv(`activity-log-${new Date().toISOString().slice(0, 10)}.csv`, [
      ['When', 'Who', 'Email', 'Role', 'Action', 'Record', 'Record ID', 'Changes', 'IP address'].map(h => translatePortalText(h)),
      ...items.map(e => [
        new Date(e.createdAt).toISOString(), e.actor?.name ?? '', e.actor?.email ?? '', actorLabel(e),
        translatePortalText(ACTION_STYLE[e.action]?.label ?? e.action), translatePortalText(humanize(e.resource)), e.resourceId,
        changes(e).map(c => `${c.field}: ${c.before ?? ''} → ${c.after ?? ''}`).join('; '), e.ipAddress ?? '',
      ]),
    ])
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-sky-400 to-indigo-500 text-white shadow-sm"><History size={20} /></span>
          <div>
            <h1 className="font-display text-2xl font-bold text-deep-900">{translatePortalText('Activity Log')}</h1>
            <p className="text-sm text-slate-500">{translatePortalText('Every approval, refund, payout, suspension and settings change — who did it and when.')}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={exportCsv}><Download size={14} /> {translatePortalText('Export')}</button>
          <button className="btn-ghost" disabled={loading} onClick={() => load(1)}><RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> {translatePortalText('Refresh')}</button>
        </div>
      </div>

      <div className="card flex flex-wrap items-end gap-3 p-4">
        {actor ? (
          <div className="text-sm">
            <p className="text-xs text-slate-500">{translatePortalText('Who')}</p>
            <p className="mt-1 flex items-center gap-2 font-semibold text-deep-900">{actorName || translatePortalText('One person')}
              <button className="text-xs font-bold text-emerald-600" onClick={clearActor}>{translatePortalText('Show everyone')}</button></p>
          </div>
        ) : (
          <label className="text-sm">{translatePortalText('Who')}
            <select className="input mt-1 block" value={who} onChange={e => setWho(e.target.value as 'team' | 'all')}>
              <option value="team">{translatePortalText('BoatPro owners and team')}</option>
              <option value="all">{translatePortalText('Everyone, providers included')}</option>
            </select>
          </label>
        )}
        <label className="text-sm">{translatePortalText('Record')}
          <select className="input mt-1 block" value={resource} onChange={e => setResource(e.target.value)}>
            <option value="">{translatePortalText('All records')}</option>
            {resources.map(r => <option key={r} value={r}>{translatePortalText(humanize(r))}</option>)}
          </select>
        </label>
        <label className="text-sm">{translatePortalText('Action')}
          <select className="input mt-1 block" value={action} onChange={e => setAction(e.target.value)}>
            <option value="">{translatePortalText('All actions')}</option>
            {Object.entries(ACTION_STYLE).map(([k, v]) => <option key={k} value={k}>{translatePortalText(v.label)}</option>)}
          </select>
        </label>
        <label className="text-sm">{translatePortalText('From')}<input type="date" className="input mt-1 block" value={from} onChange={e => setFrom(e.target.value)} /></label>
        <label className="text-sm">{translatePortalText('To')}<input type="date" className="input mt-1 block" value={to} onChange={e => setTo(e.target.value)} /></label>
        {(resource || action || from || to) && (
          <button className="btn-ghost !py-2 text-xs" onClick={() => { setResource(''); setAction(''); setFrom(''); setTo('') }}>{translatePortalText('Clear filters')}</button>
        )}
        <p className="ms-auto text-xs text-slate-400">{translatePortalTemplate('{{count}} entries', { count: formatPortalNumber(total) })}</p>
      </div>

      {error && (
        <div className="card !border-rose-200 !bg-rose-50 p-4 text-sm text-rose-600">
          {translatePortalText('Could not load the activity log')}: {error}{' '}
          <button className="font-bold underline" onClick={() => load(1)}>{translatePortalText('Try again')}</button>
        </div>
      )}

      <div className="card divide-y divide-slate-100">
        {items.map(e => {
          const style = ACTION_STYLE[e.action] ?? { label: humanize(e.action), cls: 'bg-slate-100 text-slate-600' }
          const diff = changes(e)
          const expanded = open === e._id
          return (
            <div key={e._id} className="px-4 py-3">
              <button type="button" className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 text-start" onClick={() => setOpen(expanded ? null : e._id)}>
                <span className="w-36 shrink-0 text-xs text-slate-500">{formatPortalDate(e.createdAt)} · {formatPortalTime(new Date(e.createdAt))}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-semibold text-deep-900"><bdi dir="auto">{e.actor?.name ?? translatePortalText('Deleted account')}</bdi></span>
                  <span className="ms-2 text-xs text-slate-400">{actorLabel(e)}</span>
                </span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${style.cls}`}>{translatePortalText(style.label)}</span>
                <span className="text-sm text-slate-700">{translatePortalText(humanize(e.resource))}</span>
                <span className="text-xs text-slate-400">{diff.length ? translatePortalTemplate('{{count}} fields', { count: formatPortalNumber(diff.length) }) : ''}</span>
                <ChevronDown size={14} className={`text-slate-400 transition-transform ${expanded ? 'rotate-180' : ''}`} />
              </button>
              {expanded && (
                <div className="mt-3 rounded-xl bg-sand p-3 text-xs">
                  <p className="mb-2 text-slate-500">{translatePortalTemplate('Record ID: {{id}}', { id: e.resourceId })}{e.actor?.email ? ` · ${e.actor.email}` : ''}{e.ipAddress ? ` · IP ${e.ipAddress}` : ''}</p>
                  {diff.length ? (
                    <table className="w-full">
                      <thead><tr className="text-start text-[10px] uppercase tracking-wide text-slate-400">
                        <th className="pb-1 text-start font-bold">{translatePortalText('Field')}</th>
                        <th className="pb-1 text-start font-bold">{translatePortalText('Before')}</th>
                        <th className="pb-1 text-start font-bold">{translatePortalText('After')}</th>
                      </tr></thead>
                      <tbody>{diff.map(c => (
                        <tr key={c.field} className="align-top">
                          <td className="py-0.5 pe-3 font-semibold text-deep-800">{translatePortalText(c.field)}</td>
                          <td className="py-0.5 pe-3 text-slate-500"><bdi dir="auto">{c.before ?? '—'}</bdi></td>
                          <td className="py-0.5 text-deep-900"><bdi dir="auto">{c.after ?? '—'}</bdi></td>
                        </tr>
                      ))}</tbody>
                    </table>
                  ) : <p className="text-slate-500">{translatePortalText('No field details were recorded for this action.')}</p>}
                </div>
              )}
            </div>
          )
        })}
        {loading && items.length === 0 && <p className="px-4 py-12 text-center text-sm text-slate-400">{translatePortalText('Loading activity…')}</p>}
        {!loading && !error && items.length === 0 && <p className="px-4 py-12 text-center text-sm text-slate-400">{translatePortalText('No activity matches these filters.')}</p>}
      </div>

      {items.length < total && (
        <div className="text-center">
          <button className="btn-ghost" disabled={loading} onClick={() => load(page + 1)}>{translatePortalText(loading ? 'Loading…' : 'Load more')}</button>
        </div>
      )}
    </div>
  )
}
