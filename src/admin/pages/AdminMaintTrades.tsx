import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Archive, ArrowDown, ArrowUp, ArrowUpCircle, Eye, EyeOff, Hammer, Pencil, Plus, RefreshCw, RotateCcw, Sparkles, Store, Trash2 } from 'lucide-react'
import { PageWrap } from './_shared'
import { AdminHeader, ABadge } from '../adminUi'
import { Modal, Spinner, toast } from '../../ui'
import { confirm } from '../../async'
import { formatPortalNumber, isPortalArabic, translatePortalTemplate, translatePortalText } from '../../i18n/runtime'
import {
  maintenanceTradeApi,
  type AdminCustomMaintenanceTrade,
  type AdminMaintenanceTrade,
  type MaintenanceTradeInput,
  type MaintenanceTradeUsage,
} from '../../api'
import { MaintTradeIcon, MaintTradeIconPicker, loadMaintTrades, maintTradeName } from '../../shared/maintTrades'
import { BilingualNote } from '../../components/BilingualNote'
import { useBilingualPairs } from '../../hooks/useBilingualPair'

// ══════════ MAINTENANCE TRADES ══════════
//
// The trades a workshop offers — "Engine & Propulsion", "Safety Equipment",
// and whatever the admin adds. This is the main list. Trades marked "Added to
// new workshops" are on every workshop's list by default (a workshop that never
// edited its list follows the current defaults). A workshop can remove any
// trade from its list and add its own; those show on the second tab, where the
// admin can promote one to the main list. Nothing here erases history:
// switching a trade off hides it from boaters and new picks, and past jobs keep
// its name. Only an unused, non-built-in trade can be deleted.

const TINTS = ['#C2410C', '#A16207', '#15803D', '#1D4ED8', '#0E7490', '#6D28D9', '#BE185D', '#475569']

/** The name in the console's language, for toasts and confirmations. */
const nameIn = (t: { nameEn: string; nameAr: string }) => maintTradeName(t) || t.nameEn

type Draft = {
  key: string
  nameEn: string; nameAr: string; shortEn: string; shortAr: string
  icon: string; tint: string; isActive: boolean; isDefault: boolean
}

const emptyDraft = (): Draft => ({
  key: '', nameEn: '', nameAr: '', shortEn: '', shortAr: '', icon: 'construct', tint: TINTS[5], isActive: true, isDefault: true,
})

const draftOf = (t: AdminMaintenanceTrade): Draft => ({
  key: t.key, nameEn: t.nameEn, nameAr: t.nameAr, shortEn: t.shortEn ?? '', shortAr: t.shortAr ?? '',
  icon: t.icon, tint: t.tint, isActive: t.isActive, isDefault: t.isDefault,
})

function usageLine(u?: MaintenanceTradeUsage): string {
  if (!u) return ''
  const parts: string[] = []
  const add = (n: number | undefined, one: string, many: string) => {
    if (n && n > 0) parts.push(`${formatPortalNumber(n)} ${translatePortalText(n === 1 ? one : many)}`)
  }
  add(u.shops, 'workshop lists it', 'workshops list it')
  add(u.technicians, 'technician', 'technicians')
  add(u.roles, 'role', 'roles')
  add(u.requests, 'booking', 'bookings')
  add(u.workOrders, 'work order', 'work orders')
  add(u.menuItems, 'menu item', 'menu items')
  add(u.history, 'service record', 'service records')
  return parts.length ? parts.join(' · ') : translatePortalText('Not used yet')
}

/** The other language beside the console's, for checking a translation. */
function OtherName({ t }: { t: { nameEn: string; nameAr: string } }) {
  return isPortalArabic()
    ? (t.nameEn.trim() ? <span className="text-sm font-bold text-slate-500" dir="ltr">{t.nameEn}</span> : null)
    : (t.nameAr.trim() ? <span className="text-sm font-bold text-slate-500" dir="rtl">{t.nameAr}</span> : null)
}

export default function AdminMaintTrades() {
  const [tab, setTab] = useState<'main' | 'custom' | 'archived'>('main')
  const [rows, setRows] = useState<AdminMaintenanceTrade[]>([])
  const [custom, setCustom] = useState<AdminCustomMaintenanceTrade[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [editing, setEditing] = useState<{ draft: Draft; isNew: boolean; builtIn: boolean } | null>(null)
  const [saving, setSaving] = useState(false)
  const bilingual = useBilingualPairs()

  const load = async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const [main, own] = await Promise.all([maintenanceTradeApi.adminList(), maintenanceTradeApi.adminListCustom()])
      setRows(main.data.trades)
      setCustom(own.data.trades)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load the trades')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { void load() }, [])

  /** After any change: this page, and every other screen's cached copy. */
  const refreshAll = async () => {
    await load()
    await loadMaintTrades(true)
  }

  const fail = (e: unknown, fallback: string) => toast(translatePortalText(e instanceof Error && e.message ? e.message : fallback), 'warn')

  const move = async (index: number, dir: -1 | 1) => {
    const next = rows.filter((t) => !t.archived)
    const target = index + dir
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    setRows([...next, ...rows.filter((t) => t.archived)])
    try {
      await maintenanceTradeApi.reorder(next.map((t) => t.key))
      await loadMaintTrades(true)
    } catch (e) {
      fail(e, 'Could not save the order')
      await load()
    }
  }

  const toggleActive = async (t: AdminMaintenanceTrade | AdminCustomMaintenanceTrade) => {
    if (busyKey) return
    if (t.isActive) {
      const ok = await confirm({
        title: translatePortalTemplate('Switch off "{{name}}"?', { name: nameIn(t) }),
        body: translatePortalText('Boaters stop seeing it and workshops can no longer pick it. Past jobs, technicians and roles keep its name. You can switch it back on any time.'),
        confirmLabel: translatePortalText('Switch off'),
      })
      if (!ok) return
    }
    setBusyKey(t.key)
    try {
      await maintenanceTradeApi.update(t.key, { isActive: !t.isActive })
      toast(translatePortalTemplate(t.isActive ? '"{{name}}" switched off' : '"{{name}}" is on again', { name: nameIn(t) }))
      await refreshAll()
    } catch (e) {
      fail(e, 'Could not update')
    } finally {
      setBusyKey(null)
    }
  }

  const toggleDefault = async (t: AdminMaintenanceTrade) => {
    if (busyKey) return
    setBusyKey(t.key)
    try {
      await maintenanceTradeApi.update(t.key, { isDefault: !t.isDefault })
      toast(translatePortalTemplate(
        t.isDefault ? '"{{name}}" is no longer added to new workshops' : '"{{name}}" is now added to new workshops',
        { name: nameIn(t) },
      ))
      await refreshAll()
    } catch (e) {
      fail(e, 'Could not update')
    } finally {
      setBusyKey(null)
    }
  }

  const remove = async (t: AdminMaintenanceTrade | AdminCustomMaintenanceTrade) => {
    const ok = await confirm({
      title: translatePortalTemplate('Delete "{{name}}"?', { name: nameIn(t) }),
      body: translatePortalText("It disappears from every workshop's list and from boaters. If any job, invoice or service history used it, it moves to Archived so their records keep its name, and you can restore it from there."),
      confirmLabel: translatePortalText('Delete'),
      danger: true,
    })
    if (!ok) return
    setBusyKey(t.key)
    try {
      const res = await maintenanceTradeApi.remove(t.key)
      toast(translatePortalTemplate(res.data.archived ? '"{{name}}" moved to Archived' : '"{{name}}" deleted', { name: nameIn(t) }))
      await refreshAll()
    } catch (e) {
      fail(e, 'Could not delete')
    } finally {
      setBusyKey(null)
    }
  }

  const restore = async (t: AdminMaintenanceTrade | AdminCustomMaintenanceTrade) => {
    if (busyKey) return
    setBusyKey(t.key)
    try {
      await maintenanceTradeApi.restore(t.key)
      toast(translatePortalTemplate('"{{name}}" restored', { name: nameIn(t) }))
      await refreshAll()
    } catch (e) {
      fail(e, 'Could not update')
    } finally {
      setBusyKey(null)
    }
  }

  const promote = async (t: AdminCustomMaintenanceTrade) => {
    const ok = await confirm({
      title: translatePortalTemplate('Promote "{{name}}" to the main list?', { name: nameIn(t) }),
      body: translatePortalText('Every workshop can then switch it on. The workshop that made it keeps it on its list, with its technicians and jobs. It is not added to new workshops until you turn that on.'),
      confirmLabel: translatePortalText('Promote'),
    })
    if (!ok) return
    setBusyKey(t.key)
    try {
      await maintenanceTradeApi.promote(t.key)
      toast(translatePortalTemplate('"{{name}}" is on the main list now', { name: nameIn(t) }))
      await refreshAll()
    } catch (e) {
      fail(e, 'Could not promote')
    } finally {
      setBusyKey(null)
    }
  }

  const save = async () => {
    if (!editing) return
    const d = editing.draft
    if (d.nameEn.trim().length < 2) return toast(translatePortalText('Give the trade an English name'), 'warn')
    const body: MaintenanceTradeInput = {
      nameEn: d.nameEn.trim(),
      nameAr: d.nameAr.trim() || undefined,
      shortEn: d.shortEn.trim() || undefined,
      shortAr: d.shortAr.trim() || undefined,
      icon: d.icon, tint: d.tint, isActive: d.isActive, isDefault: d.isDefault,
    }
    setSaving(true)
    try {
      if (editing.isNew) {
        await maintenanceTradeApi.create({ ...body, nameEn: d.nameEn.trim() })
        toast(translatePortalTemplate(
          d.isDefault ? '"{{name}}" added — new workshops get it on their list' : '"{{name}}" added — workshops can switch it on',
          { name: nameIn(d) },
        ))
      } else {
        await maintenanceTradeApi.update(d.key, body)
        toast(translatePortalTemplate('"{{name}}" saved', { name: nameIn(d) }))
      }
      setEditing(null)
      bilingual.reset()
      await refreshAll()
    } catch (e) {
      fail(e, 'Could not save')
    } finally {
      setSaving(false)
    }
  }

  const setDraft = (patch: Partial<Draft>) => setEditing((cur) => (cur ? { ...cur, draft: { ...cur.draft, ...patch } } : cur))

  // English/Arabic pairs fill each other by machine translation on blur.
  const draftNow = editing?.draft
  const namePair = bilingual.pair('name', { en: draftNow?.nameEn, ar: draftNow?.nameAr, setEn: (v) => setDraft({ nameEn: v }), setAr: (v) => setDraft({ nameAr: v }), kind: 'text' })
  const shortPair = bilingual.pair('short', { en: draftNow?.shortEn, ar: draftNow?.shortAr, setEn: (v) => setDraft({ shortEn: v }), setAr: (v) => setDraft({ shortAr: v }), kind: 'text' })

  const liveMain = rows.filter((t) => !t.archived)
  const liveCustom = custom.filter((t) => !t.archived)
  const archivedRows: (AdminMaintenanceTrade | AdminCustomMaintenanceTrade)[] = [
    ...rows.filter((t) => t.archived),
    ...custom.filter((t) => t.archived),
  ]
  const activeCustom = liveCustom.filter((t) => t.isActive).length

  return (
    <PageWrap>
      <AdminHeader
        title="Maintenance trades"
        sub="The trades workshops offer and boaters search by. Trades added to new workshops are on every workshop's list until it edits its own; a workshop can remove any trade and add its own."
        icon={<Hammer className="text-violet-600" />}
        actions={<>
          <button className="btn-ghost" onClick={() => void load()}><RefreshCw size={14} /> {translatePortalText('Refresh')}</button>
          {tab === 'main' && (
            <button className="btn-admin" onClick={() => { bilingual.reset(); setEditing({ draft: emptyDraft(), isNew: true, builtIn: false }) }}>
              <Plus size={15} /> {translatePortalText('Add trade')}
            </button>
          )}
        </>}
      />

      <p className="mb-4 rounded-2xl border border-violet-200 bg-violet-50/60 px-4 py-3 text-xs leading-relaxed text-slate-600 dark:border-violet-900/50 dark:bg-violet-950/20 dark:text-slate-300">
        {translatePortalText('Removing a trade from a workshop, or switching one off here, only hides it from boaters. Bookings, work orders and service history keep the trade they were made with.')}
      </p>

      <div className="mb-4 flex w-fit gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        {([
          ['main', 'Main list', liveMain.length],
          ['custom', 'Workshop trades', activeCustom],
          ['archived', 'Archived', archivedRows.length],
        ] as const).map(([key, label, count]) => (
          <button key={key} type="button" onClick={() => setTab(key)}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${tab === key ? 'bg-white text-deep-900 shadow-sm dark:bg-slate-900 dark:text-white' : 'text-slate-500'}`}>
            {key === 'main' ? <Hammer size={13} /> : key === 'custom' ? <Store size={13} /> : <Archive size={13} />}
            {translatePortalText(label)}
            <span className="rounded-md bg-slate-200/70 px-1.5 text-[10px] dark:bg-slate-700">{formatPortalNumber(count)}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid place-items-center py-16"><Spinner /></div>
      ) : loadError ? (
        <div className="card p-6 text-sm text-rose-600">{translatePortalText(loadError)}</div>
      ) : tab === 'main' ? (
        <div className="space-y-3">
          {liveMain.map((t, i) => {
            return (
              <motion.div key={t.key} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                className={`card flex flex-wrap items-center gap-4 p-4 ${t.isActive ? '' : 'opacity-70'}`}>
                <div className="flex flex-col gap-1">
                  <button className="grid h-7 w-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                    disabled={i === 0} onClick={() => void move(i, -1)} aria-label={translatePortalText('Move up')}><ArrowUp size={14} /></button>
                  <button className="grid h-7 w-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                    disabled={i === liveMain.length - 1} onClick={() => void move(i, 1)} aria-label={translatePortalText('Move down')}><ArrowDown size={14} /></button>
                </div>
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl" style={{ backgroundColor: `${t.tint}1A`, color: t.tint }}>
                  <MaintTradeIcon icon={t.icon} size={22} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base font-extrabold text-deep-900 dark:text-white" dir="auto">{nameIn(t)}</h3>
                    <OtherName t={t} />
                    <ABadge>{t.isActive ? 'Active' : 'Inactive'}</ABadge>
                    {t.builtIn && <span className="chip bg-slate-100 text-slate-600">{translatePortalText('Built-in')}</span>}
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800">{t.key}</code>
                  </div>
                  {(t.shortEn || t.shortAr) && (
                    <p className="mt-0.5 text-xs text-slate-500">
                      {translatePortalText('Short name:')} <bdi>{maintTradeName(t, true)}</bdi>
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button type="button" disabled={busyKey === t.key} onClick={() => void toggleDefault(t)}
                      title={translatePortalText('Trades added to new workshops are on every new workshop’s list, and on the list of any workshop that never edited its own.')}
                      className={`chip ${t.isDefault ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-400 line-through'}`}>
                      <Sparkles size={11} /> {translatePortalText('Added to new workshops')}
                    </button>
                  </div>
                  <p className="mt-1.5 text-[11px] font-semibold text-slate-400">{usageLine(t.usage)}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button className="btn-ghost !px-3 !py-1.5 !text-xs" onClick={() => { bilingual.reset(); setEditing({ draft: draftOf(t), isNew: false, builtIn: t.builtIn }) }}>
                    <Pencil size={13} /> {translatePortalText('Edit')}
                  </button>
                  <button className="btn-ghost !px-3 !py-1.5 !text-xs" disabled={busyKey === t.key} onClick={() => void toggleActive(t)}>
                    {t.isActive ? <EyeOff size={13} /> : <Eye size={13} />} {translatePortalText(t.isActive ? 'Switch off' : 'Switch on')}
                  </button>
                  <button className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                    title={translatePortalText('Delete')}
                    disabled={busyKey === t.key} onClick={() => void remove(t)} aria-label={translatePortalText('Delete')}><Trash2 size={14} /></button>
                </div>
              </motion.div>
            )
          })}
        </div>
      ) : tab === 'archived' ? (
        <div className="space-y-3">
          <p className="text-xs leading-relaxed text-slate-500">
            {translatePortalText('Deleted trades. Jobs, invoices and service history that used them keep their names. Restore one to put it back — a main trade marked "added to new workshops" returns to every workshop still on the defaults, and a workshop trade returns to its workshop.')}
          </p>
          {archivedRows.length === 0 ? (
            <div className="card p-8 text-center text-sm text-slate-400">{translatePortalText('Nothing is archived.')}</div>
          ) : archivedRows.map((t) => (
            <motion.div key={t.key} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              className="card flex flex-wrap items-center gap-4 p-4 opacity-80">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl grayscale" style={{ backgroundColor: `${t.tint}1A`, color: t.tint }}>
                <MaintTradeIcon icon={t.icon} size={22} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-base font-extrabold text-deep-900 dark:text-white" dir="auto">{nameIn(t)}</h3>
                  <OtherName t={t} />
                  {t.builtIn && <span className="chip bg-slate-100 text-slate-600">{translatePortalText('Built-in')}</span>}
                </div>
                <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-slate-500">
                  {'shopName' in t
                    ? <><Store size={12} /> <bdi>{t.shopName || translatePortalText('Unknown workshop')}</bdi></>
                    : <><Hammer size={12} /> {translatePortalText('Main trade')}</>}
                </p>
                <p className="mt-1.5 text-[11px] font-semibold text-slate-400">{usageLine(t.usage)}</p>
              </div>
              <button className="btn-ghost !px-3 !py-1.5 !text-xs" disabled={busyKey === t.key} onClick={() => void restore(t)}>
                <RotateCcw size={13} /> {translatePortalText('Restore')}
              </button>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs leading-relaxed text-slate-500">
            {translatePortalText('Trades workshops added for themselves. Only that workshop offers one. Promote a trade to put it on the main list for every workshop; switch it off to hide it from boaters.')}
          </p>
          {liveCustom.length === 0 ? (
            <div className="card p-8 text-center text-sm text-slate-400">{translatePortalText('No workshop has added a trade of its own yet.')}</div>
          ) : liveCustom.map((t) => (
            <motion.div key={t.key} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              className={`card flex flex-wrap items-center gap-4 p-4 ${t.isActive ? '' : 'opacity-70'}`}>
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl" style={{ backgroundColor: `${t.tint}1A`, color: t.tint }}>
                <MaintTradeIcon icon={t.icon} size={22} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-base font-extrabold text-deep-900 dark:text-white" dir="auto">{nameIn(t)}</h3>
                  <OtherName t={t} />
                  <ABadge>{t.isActive ? 'Active' : 'Inactive'}</ABadge>
                </div>
                <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-slate-500">
                  <Store size={12} /> <bdi>{t.shopName || translatePortalText('Unknown workshop')}</bdi>
                </p>
                <p className="mt-1.5 text-[11px] font-semibold text-slate-400">{usageLine(t.usage)}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button className="btn-ghost !px-3 !py-1.5 !text-xs" disabled={busyKey === t.key} onClick={() => void promote(t)}>
                  <ArrowUpCircle size={13} /> {translatePortalText('Promote to main list')}
                </button>
                <button className="btn-ghost !px-3 !py-1.5 !text-xs" disabled={busyKey === t.key} onClick={() => void toggleActive(t)}>
                  {t.isActive ? <EyeOff size={13} /> : <Eye size={13} />} {translatePortalText(t.isActive ? 'Switch off' : 'Switch on')}
                </button>
                <button className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                  title={translatePortalText('Delete')}
                  disabled={busyKey === t.key} onClick={() => void remove(t)} aria-label={translatePortalText('Delete')}><Trash2 size={14} /></button>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      <Modal open={!!editing} onClose={() => !saving && setEditing(null)} title={translatePortalText(editing?.isNew ? 'Add a trade' : 'Edit trade')} wide>
        {editing && (
          <div className="space-y-5">
            <div className="grid gap-3 md:grid-cols-2">
              <label className="block"><span className="label">{translatePortalText('Name (English)')} *</span>
                <input className="input" dir="ltr" maxLength={80} value={editing.draft.nameEn} placeholder={translatePortalText('e.g. Gyro stabilisers')}
                  onChange={(e) => setDraft({ nameEn: e.target.value })} onBlur={namePair.en.onBlur} /><BilingualNote field={namePair.en} /></label>
              <label className="block"><span className="label">{translatePortalText('Name (Arabic)')}</span>
                <input className="input" dir="rtl" maxLength={80} value={editing.draft.nameAr} onChange={(e) => setDraft({ nameAr: e.target.value })} onBlur={namePair.ar.onBlur} /><BilingualNote field={namePair.ar} /></label>
              <label className="block"><span className="label">{translatePortalText('Short name (English)')}</span>
                <input className="input" dir="ltr" maxLength={30} value={editing.draft.shortEn} placeholder={translatePortalText('For chips and badges')}
                  onChange={(e) => setDraft({ shortEn: e.target.value })} onBlur={shortPair.en.onBlur} /><BilingualNote field={shortPair.en} /></label>
              <label className="block"><span className="label">{translatePortalText('Short name (Arabic)')}</span>
                <input className="input" dir="rtl" maxLength={30} value={editing.draft.shortAr} onChange={(e) => setDraft({ shortAr: e.target.value })} onBlur={shortPair.ar.onBlur} /><BilingualNote field={shortPair.ar} /></label>
            </div>
            {editing.isNew ? (
              <p className="text-[11px] text-slate-400">{translatePortalText('The stored key is made from the English name and never changes, so renaming later is safe. Leave the Arabic blank and it is translated for you.')}</p>
            ) : (
              <p className="text-[11px] text-slate-400">
                {translatePortalText('Stored as')} <code className="rounded bg-slate-100 px-1">{editing.draft.key}</code>
                {' — '}{translatePortalText('this never changes, so renaming later is safe.')}
              </p>
            )}

            <div>
              <span className="label">{translatePortalText('Icon and colour')}</span>
              <MaintTradeIconPicker value={editing.draft.icon} onChange={(icon) => setDraft({ icon })} tint={editing.draft.tint} />
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {TINTS.map((c) => (
                  <button key={c} type="button" onClick={() => setDraft({ tint: c })} aria-label={c}
                    className="h-7 w-7 rounded-full border-2" style={{ backgroundColor: c, borderColor: editing.draft.tint === c ? '#0f172a' : 'transparent' }} />
                ))}
                <input type="color" className="h-7 w-10 cursor-pointer rounded" value={editing.draft.tint} onChange={(e) => setDraft({ tint: e.target.value.toUpperCase() })} />
              </div>
            </div>

            <div className="grid gap-2 md:grid-cols-2">
              <label className={`flex cursor-pointer flex-col gap-1 rounded-2xl border p-3 text-xs ${editing.draft.isActive ? 'border-emerald-300 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-950/20' : 'border-slate-200 dark:border-slate-700'}`}>
                <span className="flex items-center gap-2 text-sm font-bold">
                  <input type="checkbox" checked={editing.draft.isActive} onChange={(e) => setDraft({ isActive: e.target.checked })} />
                  {translatePortalText('On')}
                </span>
                <span className="leading-relaxed text-slate-500">{translatePortalText('Off: boaters do not see it and workshops cannot pick it. Past jobs keep its name.')}</span>
              </label>
              <label className={`flex cursor-pointer flex-col gap-1 rounded-2xl border p-3 text-xs ${editing.draft.isDefault ? 'border-emerald-300 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-950/20' : 'border-slate-200 dark:border-slate-700'}`}>
                <span className="flex items-center gap-2 text-sm font-bold">
                  <input type="checkbox" checked={editing.draft.isDefault} onChange={(e) => setDraft({ isDefault: e.target.checked })} />
                  {translatePortalText('Added to new workshops')}
                </span>
                <span className="leading-relaxed text-slate-500">{translatePortalText('On every new workshop’s list, and on the list of any workshop that never edited its own. Workshops can still remove it.')}</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button className="btn-ghost" disabled={saving} onClick={() => setEditing(null)}>{translatePortalText('Cancel')}</button>
              <button className="btn-admin" disabled={saving} onClick={() => void save()}>
                {saving ? translatePortalText('Saving…') : translatePortalText(editing.isNew ? 'Add trade' : 'Save changes')}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </PageWrap>
  )
}
