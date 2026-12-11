import React, { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { KeyRound, Eye, EyeOff, RefreshCw, Copy, Mail, MessageCircle, Smartphone, Share2, Search, Check } from 'lucide-react'
import { useTableFilters, NoFilterMatches, TablePagination, type TableFiltersConfig } from '../../shared/TableFilters'
import { Modal, toast } from '../../ui'
import { SearchSuggest, suggestFields } from '../../shared/SearchSuggest'
import { ABadge } from '../adminUi'
import { adminPortalApi, authApi, setRefreshToken, setToken, type AdminAccountDetails, type AdminPortalUser } from '../../api'
import { roleMeta } from '../roleMeta'
import { errorMessage } from '../../async'
import { useAuth } from '../../auth'
import { formatPortalNumber, translatePortalText, translatePortalTemplate } from '../../i18n/runtime'

/*
  Password management — the admin sets a password for any account and shares it.

  Narrowed in steps, the way support works a call: which part of the platform
  (Marina), which kind of account in it (Marina staff), whose business, then
  the person. Each account type is fetched by its own role, so the 500-account
  cap of the directory never hides a worker here.
*/

interface Category { key: string; label: string; icon: string; types: string[] }

const CATEGORIES: Category[] = [
  { key: 'customers', label: 'Customers', icon: '🧑‍✈️', types: ['customer'] },
  { key: 'boat', label: 'Boat', icon: '⛵', types: ['boat_provider', 'boat_crew'] },
  { key: 'marina', label: 'Marina', icon: '⚓', types: ['marina_provider', 'marina_worker'] },
  { key: 'fuel', label: 'Fuel', icon: '⛽', types: ['fuel_provider', 'fuel_worker'] },
  { key: 'maintenance', label: 'Maintenance', icon: '🔧', types: ['maintenance_provider', 'maintenance_worker'] },
  { key: 'team', label: 'BoatPro team', icon: '🗂️', types: ['support_agent', 'admin_team', 'admin'] },
]

/** `admin_team` is an `admin` with `adminScope: 'team'` — the API knows only `admin`. */
const apiRole = (type: string) => (type === 'admin_team' ? 'admin' : type)

interface Row {
  id: string
  name: string
  email: string
  phone: string
  type: string
  typeLabel: string
  icon: string
  business: string
  context: string
  status: string
  deleted: boolean
}

const toRow = (u: AdminPortalUser, d?: AdminAccountDetails): Row => {
  const type = u.role === 'admin' && d?.adminTeam?.scope === 'team' ? 'admin_team' : u.role
  const job = d?.employment
  return {
    id: u.id || u._id,
    name: u.name,
    email: u.deletedIdentity?.email || u.email,
    phone: d?.phone || u.phone || '',
    type,
    typeLabel: translatePortalText(roleMeta(type).label),
    icon: roleMeta(type).icon,
    business: job?.employerName || d?.business?.name || '',
    context: job ? [job.staffRole, job.workplace].filter(Boolean).join(' · ') : d?.adminTeam?.department || '',
    status: u.deletedAt ? 'Deleted by user' : job?.approvalStatus === 'pending' ? 'Pending' : !u.isActive ? 'Blocked' : 'Active',
    deleted: !!u.deletedAt,
  }
}

/**
 * A password that passes the strictest policy the API can be set to: upper,
 * lower, digit and symbol, from the browser's CSPRNG. Look-alikes (O/0, l/1/I)
 * are left out — it is going to be read out over the phone.
 */
function generatePassword(length = 12): string {
  const sets = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnpqrstuvwxyz', '23456789', '!@#$%&*?']
  const all = sets.join('')
  const rand = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n
  const chars = sets.map(s => s[rand(s.length)])
  while (chars.length < length) chars.push(all[rand(all.length)])
  for (let i = chars.length - 1; i > 0; i--) { const j = rand(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]] }
  return chars.join('')
}

/** What gets shared — the same words whichever way it leaves. */
const shareText = (r: Row, password: string) => [
  translatePortalTemplate('Hello {{name}},', { name: r.name }),
  translatePortalText('Your BoatPro password has been changed by the BoatPro team.'),
  `${translatePortalText('Email')}: ${r.email}`,
  `${translatePortalText('New password')}: ${password}`,
  translatePortalText('Please sign in and change it from your profile.'),
].join('\n')

/** A placeholder some accounts carry instead of a real address — nothing to mail. */
const isRealEmail = (email: string) => !!email && !/@(deleted\.invalid|boatpro\.local)$/i.test(email)

/**
 * The signed-in admin's own password. The account list below refuses your own
 * row, so this is where it is changed, in two steps:
 *   1. current password + the new one twice,
 *   2. the 6-digit code the API emails to the admin's own address — the API
 *      refuses an admin's change without it, so an open session or a leaked
 *      password alone cannot take the account over.
 * The API then signs out every session and hands this browser fresh tokens.
 */
function MyPasswordCard() {
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<'passwords' | 'code'>('passwords')
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [code, setCode] = useState('')
  const [emailHint, setEmailHint] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown(c => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  const reset = () => { setStep('passwords'); setCurrent(''); setNext(''); setConfirm(''); setCode(''); setEmailHint(''); setShow(false) }

  const change = async (emailCode?: string) => {
    const res = await authApi.changePassword(current, next, emailCode)
    if (res.data?.accessToken) setToken(res.data.accessToken)
    if (res.data?.refreshToken) setRefreshToken(res.data.refreshToken)
    toast(translatePortalText('Your password was changed. Other devices have been signed out.'))
    reset()
    setOpen(false)
  }

  /** Step 1 → emails the code (or, for a role that needs none, changes straight away). */
  const sendCode = async () => {
    if (next.length < 8) { toast(translatePortalText('The new password needs at least 8 characters'), 'warn'); return }
    if (next !== confirm) { toast(translatePortalText('The two new passwords do not match'), 'warn'); return }
    if (next === current) { toast(translatePortalText('The new password must be different from the current one'), 'warn'); return }
    setBusy(true)
    try {
      const res = await authApi.sendPasswordChangeCode()
      if (!res.data?.required) { await change(); return }
      setEmailHint(res.data.emailHint || '')
      if (res.data.devCode) setCode(res.data.devCode) // development only, never sent in production
      setCooldown(res.data.resendAvailableIn ?? 60)
      setStep('code')
    } catch (err) {
      toast(errorMessage(err), 'warn')
    } finally {
      setBusy(false)
    }
  }

  const submitCode = async () => {
    if (!code.trim()) { toast(translatePortalText('Enter the code we emailed you'), 'warn'); return }
    setBusy(true)
    try {
      await change(code.trim())
    } catch (err) {
      toast(errorMessage(err), 'warn')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card mb-5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600"><KeyRound size={18} /></span>
          <div>
            <p className="text-sm font-extrabold text-deep-900">{translatePortalText('My password')}</p>
            <p className="text-xs text-slate-500">{translatePortalText('Change the password you use to sign in to this console.')}</p>
          </div>
        </div>
        {!open && (
          <button type="button" className="btn-admin" onClick={() => setOpen(true)}>
            <KeyRound size={14} /> {translatePortalText('Change my password')}
          </button>
        )}
      </div>

      {open && step === 'code' && (
        <div className="mt-4 space-y-3">
          <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
            {translatePortalTemplate('For your security we emailed a 6-digit code to {{email}}. It expires in 10 minutes.', { email: emailHint })}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="mb-1.5 block text-xs font-bold text-slate-600">{translatePortalText('Email code')}</label>
              <input value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} dir="ltr" inputMode="numeric"
                autoComplete="one-time-code" className="input font-mono tracking-[0.3em]" placeholder="••••••" />
            </div>
            <button type="button" className="btn-ghost text-xs disabled:opacity-50" disabled={busy || cooldown > 0} onClick={() => void sendCode()}>
              {cooldown > 0 ? translatePortalTemplate('Resend in {{s}}s', { s: String(cooldown) }) : translatePortalText('Resend code')}
            </button>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={() => { reset(); setOpen(false) }}>{translatePortalText('Cancel')}</button>
            <button type="button" className="btn-admin disabled:opacity-50" disabled={busy || code.length !== 6} onClick={() => void submitCode()}>
              <KeyRound size={14} /> {translatePortalText(busy ? 'Saving…' : 'Verify and change password')}
            </button>
          </div>
        </div>
      )}

      {open && step === 'passwords' && (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {([
            ['Current password', current, setCurrent, 'current-password'],
            ['New password', next, setNext, 'new-password'],
            ['Confirm new password', confirm, setConfirm, 'new-password'],
          ] as const).map(([label, value, set, autoComplete]) => (
            <div key={label}>
              <label className="mb-1.5 block text-xs font-bold text-slate-600">{translatePortalText(label)}</label>
              <input type={show ? 'text' : 'password'} value={value} onChange={e => set(e.target.value)} dir="ltr"
                autoComplete={autoComplete} spellCheck={false} className="input font-mono" />
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-3">
            <button type="button" className="btn-ghost !px-3 text-xs" onClick={() => setShow(s => !s)}>
              {show ? <EyeOff size={14} /> : <Eye size={14} />} {translatePortalText(show ? 'Hide' : 'Show')}
            </button>
            <div className="flex gap-2">
              <button type="button" className="btn-ghost" onClick={() => { reset(); setOpen(false) }}>{translatePortalText('Cancel')}</button>
              <button type="button" className="btn-admin disabled:opacity-50" disabled={busy || !current || next.length < 8 || !confirm} onClick={() => void sendCode()}>
                <Mail size={14} /> {translatePortalText(busy ? 'Sending…' : 'Send code to my email')}
              </button>
            </div>
          </div>
          <p className="text-[11px] text-slate-400 sm:col-span-3">
            {translatePortalText('Forgot the current one? Sign out and use "Forgot password?" on the sign-in page — a code is emailed to you.')}
          </p>
        </div>
      )}
    </div>
  )
}

export function PasswordManager() {
  const { user: me } = useAuth()
  const myId = me ? String(me.id || me._id) : ''
  const [category, setCategory] = useState('')
  const [type, setType] = useState('')
  const [business, setBusiness] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  /** Only an owner may set an admin's password — the API refuses team members. */
  const [iAmTeam, setIAmTeam] = useState(false)
  const [target, setTarget] = useState<Row | null>(null)

  const cat = CATEGORIES.find(c => c.key === category)

  const load = () => {
    setLoading(true)
    adminPortalApi.users({ limit: 500, withDetails: true, ...(type ? { role: apiRole(type) } : {}) })
      .then(res => {
        const details = res.data.details || {}
        const mine = details[myId]
        if (mine) setIAmTeam(mine.adminTeam?.scope === 'team')
        setRows(res.data.items.map(u => toRow(u, details[u.id || u._id])))
        setTotal(res.data.pagination?.total ?? res.data.items.length)
        setError(null)
      })
      .catch(err => setError(errorMessage(err)))
      .finally(() => setLoading(false))
  }
  // Refetched by role, so a type with more than 500 accounts is still complete.
  useEffect(load, [type])

  const pickCategory = (key: string) => {
    const next = key === category ? '' : key
    setCategory(next)
    const only = CATEGORIES.find(c => c.key === next)?.types
    setType(only && only.length === 1 ? only[0] : '')
    setBusiness('')
  }

  const scoped = useMemo(() => rows.filter(r =>
    (!cat || cat.types.includes(r.type)) && (!type || r.type === type) && (!business || r.business === business),
  ), [rows, cat, type, business])

  /** Businesses among the accounts on screen — for "Marina staff of Al Rasheed Marina". */
  const businesses = useMemo(() => [...new Set(rows
    .filter(r => (!cat || cat.types.includes(r.type)) && (!type || r.type === type))
    .map(r => r.business).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [rows, cat, type])

  const cfg: TableFiltersConfig<Row> = useMemo(() => ({
    searchFields: r => [r.name, r.email, r.phone, r.business, r.context, r.id],
    sortOptions: [{ key: 'name', label: translatePortalText('Name'), get: r => r.name, defaultDir: 'asc' }],
    pageParam: 'pwPage',
    limitParam: 'pwLimit',
  }), [])
  const tf = useTableFilters(scoped, cfg)

  const blockedReason = (r: Row) =>
    r.id === myId ? 'Change your own password from your profile'
      : r.deleted ? 'Deleted by its owner — no password to set'
      : r.type === 'admin' && iAmTeam ? 'Only a BoatPro owner can change an admin’s password'
      : ''

  return (
    <>
      <MyPasswordCard />

      {/* Step 1 — where on the platform. */}
      <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">{translatePortalText('1. Choose a category')}</p>
      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {CATEGORIES.map((c, i) => (
          <motion.button key={c.key} type="button" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
            onClick={() => pickCategory(c.key)}
            className={`card flex items-center gap-2.5 p-3 text-start transition ${category === c.key ? 'ring-2 ring-emerald-400' : 'hover:ring-2 hover:ring-emerald-200'}`}>
            <span className="text-lg">{c.icon}</span>
            <span className="truncate text-sm font-extrabold text-deep-900">{translatePortalText(c.label)}</span>
          </motion.button>
        ))}
      </div>

      {/* Step 2 — which kind of account in it, then whose business. */}
      {cat && cat.types.length > 1 && (
        <>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">{translatePortalText('2. Choose the account type')}</p>
          <div className="mb-4 flex flex-wrap gap-2">
            {['', ...cat.types].map(t => (
              <button key={t || 'all'} type="button" onClick={() => { setType(t); setBusiness('') }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${type === t ? 'bg-deep-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                {t ? <><span className="me-1">{roleMeta(t).icon}</span>{translatePortalText(roleMeta(t).plural)}</> : translatePortalText('All types')}
              </button>
            ))}
          </div>
        </>
      )}

      <div className="mb-4 flex flex-col gap-2.5 sm:flex-row">
        <SearchSuggest className="flex-1" inputClassName="input w-full ps-9" value={tf.query} onChange={tf.setQuery} tone="emerald"
          suggestions={(term: string) => suggestFields(scoped, [
            { kind: 'Name', icon: '👤', get: r => r.name, sub: r => r.email },
            { kind: 'Email', icon: '✉️', get: r => r.email, sub: r => r.name },
            { kind: 'Phone', icon: '📞', get: r => r.phone, sub: r => r.name },
            { kind: 'Business', icon: '🏢', get: r => r.business, sub: r => r.name },
          ], term)}
          placeholder="Search by name, email, phone or business…">
          <Search size={15} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" />
        </SearchSuggest>
        {businesses.length > 0 && (
          <select value={business} onChange={e => setBusiness(e.target.value)} className="input sm:max-w-xs">
            <option value="">{translatePortalText('Every business')}</option>
            {businesses.map(b => <option key={b} value={b}>{b}</option>)}
          </select>
        )}
      </div>

      {error && (
        <div className="card mb-4 !border-rose-200 !bg-rose-50 p-4 text-sm text-rose-600">
          {translatePortalText('Could not load the accounts')}: {error}{' '}
          <button className="font-bold underline" onClick={load}>{translatePortalText('Try again')}</button>
        </div>
      )}
      {total > rows.length && (
        <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700">
          {translatePortalTemplate('Showing the newest {{shown}} of {{total}} accounts. Choose an account type to see all of that type.', { shown: formatPortalNumber(rows.length), total: formatPortalNumber(total) })}
        </p>
      )}
      {scoped.length > 0 && tf.pagedRows.length === 0 && <NoFilterMatches noun={translatePortalText('accounts')} onClear={tf.clear} />}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <div className="min-w-[900px]">
            <div className="grid grid-cols-[1.5fr_1fr_1.2fr_0.7fr_auto] items-center gap-3 border-b border-slate-100 bg-sand px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <span>{translatePortalText('Account')}</span><span>{translatePortalText('Type')}</span><span>{translatePortalText('Works for / business')}</span>
              <span>{translatePortalText('Status')}</span><span className="text-end">{translatePortalText('Password')}</span>
            </div>
            {tf.pagedRows.map(r => {
              const why = blockedReason(r)
              return (
                <div key={r.id} className="grid grid-cols-[1.5fr_1fr_1.2fr_0.7fr_auto] items-center gap-3 border-b border-slate-50 px-5 py-3 transition hover:bg-sand/70">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-extrabold text-deep-900"><bdi dir="auto">{r.name}</bdi></p>
                    <p className="truncate text-[11px] text-slate-400">{[r.email, r.phone].filter(Boolean).join(' · ')}</p>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-600"><span className="me-1">{r.icon}</span>{r.typeLabel}</p>
                    {r.context && <p className="truncate text-[11px] text-slate-400"><bdi dir="auto">{r.context}</bdi></p>}
                  </div>
                  <p className="truncate text-xs font-semibold text-slate-700"><bdi dir="auto">{r.business || '—'}</bdi></p>
                  <div><ABadge dot={r.status === 'Active'}>{r.status}</ABadge></div>
                  <div className="flex justify-end">
                    <button type="button" disabled={!!why} onClick={() => setTarget(r)} title={why ? translatePortalText(why) : undefined}
                      className="btn-admin !px-3 !py-1.5 !text-xs disabled:cursor-not-allowed disabled:opacity-40">
                      <KeyRound size={13} /> {translatePortalText('Change password')}
                    </button>
                  </div>
                </div>
              )
            })}
            {loading && rows.length === 0 && <div className="px-4 py-14 text-center text-sm text-slate-400">{translatePortalText('Loading users…')}</div>}
            {!loading && !error && scoped.length === 0 && <div className="px-4 py-14 text-center text-sm text-slate-400">{translatePortalText('No accounts of this kind yet.')}</div>}
          </div>
          <TablePagination state={tf} noun={translatePortalText('accounts')} />
        </div>
      </div>

      <ChangePasswordModal target={target} onClose={() => setTarget(null)} />
    </>
  )
}

/** Set a password, then hand it over — BoatPro's email, the admin's own mail, WhatsApp, SMS or copy. */
function ChangePasswordModal({ target, onClose }: { target: Row | null; onClose: () => void }) {
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(true)
  const [emailIt, setEmailIt] = useState(true)
  const [busy, setBusy] = useState(false)
  /** Set once the server has changed it — the share step. */
  const [done, setDone] = useState<{ password: string; emailed: boolean; emailAsked: boolean } | null>(null)

  // Fresh for every account, and nothing of the last one left behind.
  useEffect(() => {
    if (!target) return
    setPassword(generatePassword()); setShow(true); setEmailIt(isRealEmail(target.email)); setDone(null); setBusy(false)
  }, [target])

  if (!target) return null
  const canEmail = isRealEmail(target.email)

  const submit = async () => {
    setBusy(true)
    try {
      const res = await adminPortalApi.setUserPassword(target.id, { password, emailToUser: canEmail && emailIt })
      setDone({ password, emailed: res.data.emailed, emailAsked: canEmail && emailIt })
      toast(translatePortalTemplate('Password changed for {{name}}', { name: target.name }))
    } catch (err) {
      toast(errorMessage(err), 'warn')
    } finally {
      setBusy(false)
    }
  }

  const text = done ? shareText(target, done.password) : ''
  const phoneDigits = target.phone.replace(/[^\d]/g, '')
  const copy = (value: string, what: string) =>
    navigator.clipboard.writeText(value)
      .then(() => toast(translatePortalText(what)))
      .catch(() => toast(translatePortalText('Could not copy — select the text and copy it instead'), 'warn'))
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  return (
    <Modal open onClose={onClose} title={<span className="flex items-center gap-2"><KeyRound size={18} className="text-emerald-500" />{translatePortalText('Change password')}</span>}>
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-2xl bg-sand p-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-lg shadow-sm">{target.icon}</span>
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold text-deep-900"><bdi dir="auto">{target.name}</bdi></p>
            <p className="truncate text-xs text-slate-500">{target.typeLabel}{target.business ? ` · ${target.business}` : ''}</p>
            <p className="truncate text-xs text-slate-400">{[target.email, target.phone].filter(Boolean).join(' · ')}</p>
          </div>
        </div>

        {!done ? (
          <>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-600">{translatePortalText('New password')}</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input type={show ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} dir="ltr"
                    autoComplete="new-password" spellCheck={false} className="input pe-10 font-mono" />
                  <button type="button" onClick={() => setShow(s => !s)} className="absolute end-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:bg-slate-100"
                    title={translatePortalText(show ? 'Hide' : 'Show')}>{show ? <EyeOff size={15} /> : <Eye size={15} />}</button>
                </div>
                <button type="button" onClick={() => setPassword(generatePassword())} className="btn-ghost !px-3" title={translatePortalText('Generate a strong password')}>
                  <RefreshCw size={14} /> {translatePortalText('Generate')}
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400">{translatePortalText('At least 8 characters. If the strong-password policy is on, it also needs an uppercase letter, a lowercase letter, a number and a symbol.')}</p>
            </div>

            <label className={`flex items-start gap-2.5 rounded-xl border p-3 text-sm ${canEmail ? 'cursor-pointer border-slate-200' : 'border-slate-100 opacity-60'}`}>
              <input type="checkbox" className="mt-0.5" checked={canEmail && emailIt} disabled={!canEmail} onChange={e => setEmailIt(e.target.checked)} />
              <span>
                <span className="font-bold text-deep-900">{translatePortalText('Email the new password from BoatPro')}</span>
                <span className="block text-xs text-slate-500">
                  {canEmail ? translatePortalTemplate('Sent to {{email}}. You can also share it by WhatsApp, SMS or copy on the next step.', { email: target.email }) : translatePortalText('This account has no email address to send to. Share it on the next step instead.')}
                </span>
              </span>
            </label>

            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700">
              {translatePortalText('They are signed out on every device and must use the new password to sign in.')}
            </p>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button type="button" className="btn-ghost" onClick={onClose}>{translatePortalText('Cancel')}</button>
              <button type="button" className="btn-admin disabled:opacity-50" disabled={busy || password.length < 8} onClick={() => void submit()}>
                <KeyRound size={14} /> {translatePortalText(busy ? 'Saving…' : 'Set password')}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
              <p className="flex items-center gap-1.5 text-sm font-extrabold text-emerald-700"><Check size={15} /> {translatePortalText('Password changed')}</p>
              <div className="mt-2 flex items-center gap-2">
                <code dir="ltr" className="flex-1 select-all truncate rounded-lg bg-white px-3 py-2 font-mono text-sm font-bold text-deep-900">{done.password}</code>
                <button type="button" className="btn-ghost !px-3" onClick={() => void copy(done.password, 'Password copied')}><Copy size={14} /></button>
              </div>
              {done.emailAsked && (
                <p className={`mt-2 text-xs font-semibold ${done.emailed ? 'text-emerald-700' : 'text-rose-600'}`}>
                  {done.emailed
                    ? translatePortalTemplate('BoatPro emailed it to {{email}}.', { email: target.email })
                    : translatePortalText('BoatPro could not send the email. Share it another way below.')}
                </p>
              )}
            </div>

            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">{translatePortalText('Share the password')}</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <button type="button" className="btn-ghost justify-center" onClick={() => void copy(text, 'Message copied')}><Copy size={14} /> {translatePortalText('Copy message')}</button>
                <a className={`btn-ghost justify-center ${phoneDigits ? '' : 'pointer-events-none opacity-40'}`} target="_blank" rel="noreferrer"
                  href={phoneDigits ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(text)}` : undefined}><MessageCircle size={14} /> WhatsApp</a>
                <a className={`btn-ghost justify-center ${phoneDigits ? '' : 'pointer-events-none opacity-40'}`}
                  href={phoneDigits ? `sms:+${phoneDigits}?body=${encodeURIComponent(text)}` : undefined}><Smartphone size={14} /> SMS</a>
                <a className={`btn-ghost justify-center ${canEmail ? '' : 'pointer-events-none opacity-40'}`}
                  href={canEmail ? `mailto:${target.email}?subject=${encodeURIComponent(translatePortalText('Your new BoatPro password'))}&body=${encodeURIComponent(text)}` : undefined}>
                  <Mail size={14} /> {translatePortalText('My email app')}
                </a>
                {canNativeShare && (
                  <button type="button" className="btn-ghost justify-center" onClick={() => void navigator.share({ title: 'BoatPro', text }).catch(() => undefined)}>
                    <Share2 size={14} /> {translatePortalText('More…')}
                  </button>
                )}
              </div>
              {!phoneDigits && <p className="mt-1.5 text-[11px] text-slate-400">{translatePortalText('No phone number on this account, so WhatsApp and SMS are off.')}</p>}
            </div>

            <div className="flex justify-end border-t border-slate-100 pt-4">
              <button type="button" className="btn-admin" onClick={onClose}>{translatePortalText('Done')}</button>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}
