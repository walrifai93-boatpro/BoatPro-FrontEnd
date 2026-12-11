import React, { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Check, Loader2, Pencil, Plus, Save, Trash2, X } from 'lucide-react'
import { maintenanceTradeApi, type MaintenanceTradeEntry, type ShopTradesPayload } from '../../api'
import type { ApiError } from '../../async/errors'
import { confirm } from '../../async'
import { formatPortalNumber, isPortalArabic, translatePortalTemplate, translatePortalText } from '../../i18n/runtime'
import {
  MaintTradeIcon, MaintTradeIconPicker, loadShopTrades, maintTradeName, offeredTrades, setShopTrades, sortTrades,
} from '../../shared/maintTrades'
import { maintToast } from '../maintUi'

// ══════════ A WORKSHOP'S TRADE LIST ══════════
//
// Which trades this workshop offers: the admin's main trades it switches on,
// plus trades of its own. A listed trade that no approved technician covers is
// not shown to boaters, so each one says so. Backed by
// /maintenance-portal/shop/trades; nothing here touches the older free-text
// `serviceCategories`, which the screens around it show read-only.

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((k, i) => k === b[i])

const errMessage = (e: unknown, fallback: string) => translatePortalText(e instanceof Error && e.message ? e.message : fallback)

/** State and actions for the editor, so a page can show a summary and the editor from the same copy. */
export function useShopTradesEditor() {
  const [payload, setPayload] = useState<ShopTradesPayload | null>(null)
  const [draft, setDraft] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [busyKey, setBusyKey] = useState<string | null>(null)

  /** A fresh payload from the server; `keepDraft` folds it into unsaved edits instead of replacing them. */
  const apply = useCallback((p: ShopTradesPayload, keepDraft?: (d: string[]) => string[]) => {
    setPayload(p)
    setShopTrades(p)
    setDraft((d) => (keepDraft ? keepDraft(d) : p.offered))
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const p = await loadShopTrades(true)
      if (p) apply(p)
    } catch (e) {
      setError(errMessage(e, 'Could not load your trades'))
    } finally {
      setLoading(false)
    }
  }, [apply])

  useEffect(() => { void load() }, [load])

  const dirty = !!payload && !sameList(draft, payload.offered)

  const toggle = (key: string) => setDraft((d) => (d.includes(key) ? d.filter((k) => k !== key) : [...d, key]))

  /** Back to what is saved. */
  const reset = () => { if (payload) setDraft(payload.offered) }

  const save = async (): Promise<boolean> => {
    if (!payload) return false
    if (draft.length === 0) {
      maintToast('Keep at least one trade on your list — boaters cannot find a workshop with none', 'warn')
      return false
    }
    setSaving(true)
    try {
      const res = await maintenanceTradeApi.setShop(draft)
      apply(res.data)
      maintToast('Your trades are saved', 'success')
      return true
    } catch (e) {
      maintToast(errMessage(e, 'Could not save your trades'), 'warn')
      return false
    } finally {
      setSaving(false)
    }
  }

  const createCustom = async (body: { nameEn?: string; nameAr?: string; icon?: string }): Promise<boolean> => {
    setBusyKey('new')
    try {
      const res = await maintenanceTradeApi.createCustom(body)
      const { trade, ...rest } = res.data
      apply(rest, (d) => (d.includes(trade.key) ? d : [...d, trade.key]))
      maintToast(translatePortalTemplate('"{{name}}" added to your trades', { name: maintTradeName(trade) }), 'success')
      return true
    } catch (e) {
      // The name matches a main trade: switch that one on instead of adding a near-duplicate.
      const details = (e as ApiError | undefined)?.details as { key?: string } | undefined
      const existing = details?.key && payload?.main.find((t) => t.key === details.key)
      if (existing && (e as ApiError).status === 409) {
        setDraft((d) => (d.includes(existing.key) ? d : [...d, existing.key]))
        maintToast(translatePortalTemplate('"{{name}}" is already on the main list — it is switched on below. Save to keep it.', { name: maintTradeName(existing) }), 'info')
        return true
      }
      maintToast(errMessage(e, 'Could not add that trade'), 'warn')
      return false
    } finally {
      setBusyKey(null)
    }
  }

  const updateCustom = async (key: string, body: { nameEn?: string; nameAr?: string; icon?: string }): Promise<boolean> => {
    setBusyKey(key)
    try {
      const res = await maintenanceTradeApi.updateCustom(key, body)
      const { trade, ...rest } = res.data
      apply(rest, (d) => d)
      maintToast(translatePortalTemplate('"{{name}}" saved', { name: maintTradeName(trade) }), 'success')
      return true
    } catch (e) {
      maintToast(errMessage(e, 'Could not save that trade'), 'warn')
      return false
    } finally {
      setBusyKey(null)
    }
  }

  const removeCustom = async (t: MaintenanceTradeEntry): Promise<void> => {
    const ok = await confirm({
      title: translatePortalTemplate('Delete "{{name}}"?', { name: maintTradeName(t) }),
      body: translatePortalText('It comes off your list and boaters stop seeing it. Jobs and technicians that already use it keep its name.'),
      confirmLabel: translatePortalText('Delete'),
      danger: true,
    })
    if (!ok) return
    setBusyKey(t.key)
    try {
      const res = await maintenanceTradeApi.removeCustom(t.key)
      const { archived, ...rest } = res.data
      apply(rest, (d) => d.filter((k) => k !== t.key))
      maintToast(
        archived
          ? translatePortalTemplate('"{{name}}" is switched off — past jobs still show it', { name: maintTradeName(t) })
          : translatePortalTemplate('"{{name}}" deleted', { name: maintTradeName(t) }),
        'success',
      )
    } catch (e) {
      maintToast(errMessage(e, 'Could not delete that trade'), 'warn')
    } finally {
      setBusyKey(null)
    }
  }

  /** The saved list as entries, for summaries. */
  const saved = payload ? offeredTrades(payload) : []

  return { payload, draft, saved, loading, error, saving, busyKey, dirty, load, toggle, reset, save, createCustom, updateCustom, removeCustom }
}

export type ShopTradesEditorState = ReturnType<typeof useShopTradesEditor>

/** "No technician yet" — boaters can still request a listed trade nobody covers; the workshop assigns someone on accepting. */
function UnstaffedHint() {
  return (
    <span className="mt-1 flex items-start gap-1 text-[10px] font-semibold leading-snug text-amber-700 dark:text-amber-300">
      <AlertTriangle size={11} className="mt-px shrink-0" />
      {translatePortalText("No technician yet — assign one when a request comes in")}
    </span>
  )
}

/** One trade as a switch: icon, name, on/off. */
function TradeToggle({ trade, on, staffed, onToggle, disabled, note }: {
  trade: MaintenanceTradeEntry; on: boolean; staffed: boolean; onToggle: () => void; disabled?: boolean; note?: string
}) {
  return (
    <button type="button" onClick={onToggle} disabled={disabled} aria-pressed={on}
      className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-start text-xs font-bold transition disabled:opacity-60 ${
        on
          ? 'border-violet-500 bg-violet-50/80 text-violet-900 dark:bg-violet-950/40 dark:text-violet-200'
          : 'border-slate-200 bg-white text-slate-600 hover:border-violet-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
      }`}>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg" style={{ backgroundColor: `${trade.tint}1A`, color: trade.tint }}>
        <MaintTradeIcon icon={trade.icon} size={16} />
      </span>
      <span className="min-w-0 flex-1">
        <bdi className="block leading-snug">{maintTradeName(trade)}</bdi>
        {note && <span className="mt-0.5 block text-[10px] font-semibold text-slate-400">{note}</span>}
        {on && !staffed && <UnstaffedHint />}
      </span>
      <span className={`mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full ${on ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-400 dark:bg-slate-800'}`}>
        {on ? <Check size={12} /> : <Plus size={12} />}
      </span>
    </button>
  )
}

/** A custom trade being renamed: both names and the icon. */
function CustomTradeEdit({ trade, busy, onSave, onCancel }: {
  trade: MaintenanceTradeEntry; busy: boolean; onSave: (b: { nameEn: string; nameAr: string; icon: string }) => void; onCancel: () => void
}) {
  const [nameEn, setNameEn] = useState(trade.nameEn)
  const [nameAr, setNameAr] = useState(trade.nameAr)
  const [icon, setIcon] = useState(trade.icon)
  return (
    <div className="space-y-2 rounded-xl border border-violet-200 bg-violet-50/40 p-3 dark:border-violet-900 dark:bg-violet-950/20">
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block"><span className="label">{translatePortalText('Name (English)')}</span>
          <input className="input text-xs" dir="ltr" maxLength={80} value={nameEn} onChange={(e) => setNameEn(e.target.value)} /></label>
        <label className="block"><span className="label">{translatePortalText('Name (Arabic)')}</span>
          <input className="input text-xs" dir="rtl" maxLength={80} value={nameAr} onChange={(e) => setNameAr(e.target.value)} /></label>
      </div>
      <MaintTradeIconPicker value={icon} onChange={setIcon} tint={trade.tint} size="sm" />
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-ghost !px-3 !py-1.5 !text-xs" disabled={busy} onClick={onCancel}>{translatePortalText('Cancel')}</button>
        <button type="button" className="btn-maint !px-3 !py-1.5 !text-xs" disabled={busy || (!nameEn.trim() && !nameAr.trim())}
          onClick={() => onSave({ nameEn: nameEn.trim(), nameAr: nameAr.trim(), icon })}>
          {busy ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} {translatePortalText('Save')}
        </button>
      </div>
    </div>
  )
}

/**
 * The editor: main trades to switch on and off, the workshop's own trades
 * (add, rename, delete), and a save button for the list. `compact` drops the
 * explanatory lines for the Settings page, where space is tighter.
 */
export function ShopTradesEditor({ ed, compact = false, onCancel, onSaved, addOpen, onAddOpenChange }: {
  ed: ShopTradesEditorState
  compact?: boolean
  onCancel?: () => void
  onSaved?: () => void
  /** Controlled "add your own trade" form, for pages that open it from their own button. */
  addOpen?: boolean
  onAddOpenChange?: (open: boolean) => void
}) {
  const [addOpenLocal, setAddOpenLocal] = useState(false)
  const adding = addOpen ?? addOpenLocal
  const setAdding = (v: boolean) => { if (onAddOpenChange) onAddOpenChange(v); else setAddOpenLocal(v) }
  const [newEn, setNewEn] = useState('')
  const [newAr, setNewAr] = useState('')
  const [newIcon, setNewIcon] = useState('construct')
  const [editingKey, setEditingKey] = useState<string | null>(null)

  if (ed.loading && !ed.payload) {
    return (
      <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-400">
        <Loader2 size={14} className="animate-spin" /> {translatePortalText('Loading services…')}
      </div>
    )
  }
  if (ed.error && !ed.payload) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
        <p className="font-bold">{ed.error}</p>
        <button type="button" className="btn-ghost mt-2 !px-3 !py-1 !text-xs" onClick={() => void ed.load()}>{translatePortalText('Try again')}</button>
      </div>
    )
  }
  const p = ed.payload
  if (!p) return null

  const staffed = new Set(p.staffed)
  const main = sortTrades(p.main)
  const ownActive = p.custom.filter((t) => t.isActive)
  const archived = p.custom.filter((t) => !t.isActive)
  const onCount = ed.draft.length
  const hiddenCount = ed.draft.filter((k) => !staffed.has(k)).length

  const submitNew = async () => {
    if (!newEn.trim() && !newAr.trim()) {
      maintToast('Type a name for the trade, in English or Arabic', 'warn')
      return
    }
    const ok = await ed.createCustom({ nameEn: newEn.trim() || undefined, nameAr: newAr.trim() || undefined, icon: newIcon })
    if (ok) { setNewEn(''); setNewAr(''); setNewIcon('construct'); setAdding(false) }
  }

  const doSave = async () => { if (await ed.save()) onSaved?.() }

  return (
    <div className="space-y-4 text-sm">
      {!compact && (
        <p className="text-xs leading-relaxed text-slate-500">
          {translatePortalText('Switch on the services your workshop offers. Boaters search and filter workshops by these. Removing a service hides it from boaters; past jobs keep theirs.')}
        </p>
      )}
      {p.usingDefaults && (
        <p className="rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2 text-[11px] leading-relaxed text-sky-800 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-200">
          {translatePortalText('You are on the standard list: it follows the services BoatPro adds to every workshop until you save your own.')}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
        <span className="rounded-lg bg-violet-100 px-2 py-0.5 text-violet-800 dark:bg-violet-950 dark:text-violet-200">
          {translatePortalTemplate('{{count}} on your list', { count: formatPortalNumber(onCount) })}
        </span>
        {hiddenCount > 0 && (
          <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-amber-800 dark:bg-amber-950 dark:text-amber-200">
            {translatePortalTemplate('{{count}} with no technician yet', { count: formatPortalNumber(hiddenCount) })}
          </span>
        )}
        {ed.dirty && <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">{translatePortalText('Unsaved changes')}</span>}
      </div>

      <div>
        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">{translatePortalText('Services on the BoatPro list')}</p>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {main.map((t) => {
            const on = ed.draft.includes(t.key)
            // A trade BoatPro switched off can still be removed, never added back.
            return (
              <TradeToggle key={t.key} trade={t} on={on} staffed={staffed.has(t.key)} onToggle={() => ed.toggle(t.key)}
                disabled={!t.isActive && !on} note={t.isActive ? undefined : translatePortalText('Switched off by BoatPro')} />
            )
          })}
        </div>
      </div>

      <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{translatePortalText('Your own services')}</p>
            {!compact && <p className="text-[11px] text-slate-400">{translatePortalText('For work the list above does not cover. Only your workshop offers these.')}</p>}
          </div>
          {!adding && (
            <button type="button" className="btn-ghost !px-2.5 !py-1 !text-xs font-bold" onClick={() => setAdding(true)}>
              <Plus size={12} /> {translatePortalText('Add your own service')}
            </button>
          )}
        </div>

        {adding && (
          <div className="mb-2 space-y-2 rounded-xl border border-violet-200 bg-violet-50/40 p-3 dark:border-violet-900 dark:bg-violet-950/20">
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="block"><span className="label">{translatePortalText('Name (English)')}</span>
                <input className="input text-xs" dir="ltr" maxLength={80} value={newEn} autoFocus={!isPortalArabic()}
                  placeholder={translatePortalText('e.g. Gyro stabilisers')}
                  onChange={(e) => setNewEn(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void submitNew()} /></label>
              <label className="block"><span className="label">{translatePortalText('Name (Arabic)')}</span>
                <input className="input text-xs" dir="rtl" maxLength={80} value={newAr} autoFocus={isPortalArabic()}
                  onChange={(e) => setNewAr(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void submitNew()} /></label>
            </div>
            <p className="text-[10px] text-slate-400">{translatePortalText('One name is enough — the other language is translated for you.')}</p>
            <MaintTradeIconPicker value={newIcon} onChange={setNewIcon} tint="#475569" size="sm" />
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost !px-3 !py-1.5 !text-xs" disabled={ed.busyKey === 'new'} onClick={() => setAdding(false)}>{translatePortalText('Cancel')}</button>
              <button type="button" className="btn-maint !px-3 !py-1.5 !text-xs" disabled={ed.busyKey === 'new'} onClick={() => void submitNew()}>
                {ed.busyKey === 'new' ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />} {translatePortalText('Add service')}
              </button>
            </div>
          </div>
        )}

        {ownActive.length === 0 && !adding ? (
          <p className="rounded-xl border border-dashed border-slate-200 p-3 text-center text-[11px] text-slate-400 dark:border-slate-700">{translatePortalText('No services of your own yet.')}</p>
        ) : (
          <div className="space-y-1.5">
            {ownActive.map((t) => editingKey === t.key ? (
              <CustomTradeEdit key={t.key} trade={t} busy={ed.busyKey === t.key} onCancel={() => setEditingKey(null)}
                onSave={async (b) => { if (await ed.updateCustom(t.key, b)) setEditingKey(null) }} />
            ) : (
              <div key={t.key} className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <TradeToggle trade={t} on={ed.draft.includes(t.key)} staffed={staffed.has(t.key)} onToggle={() => ed.toggle(t.key)} />
                </div>
                <button type="button" disabled={!!ed.busyKey} onClick={() => setEditingKey(t.key)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50 dark:hover:bg-slate-800"
                  title={translatePortalText('Rename')} aria-label={translatePortalText('Rename')}>
                  <Pencil size={13} />
                </button>
                <button type="button" disabled={!!ed.busyKey} onClick={() => void ed.removeCustom(t)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                  title={translatePortalText('Delete')} aria-label={translatePortalText('Delete')}>
                  {ed.busyKey === t.key ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                </button>
              </div>
            ))}
          </div>
        )}
        {archived.length > 0 && !compact && (
          <p className="mt-2 text-[10px] text-slate-400">
            {translatePortalText('Switched off (kept for past jobs):')}{' '}
            <bdi>{archived.map((t) => maintTradeName(t)).join(isPortalArabic() ? '، ' : ', ')}</bdi>
          </p>
        )}
      </div>

      <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        {onCancel ? (
          <button type="button" className="btn-ghost text-xs" disabled={ed.saving} onClick={() => { ed.reset(); onCancel() }}>{translatePortalText('Cancel')}</button>
        ) : ed.dirty && (
          <button type="button" className="btn-ghost text-xs" disabled={ed.saving} onClick={ed.reset}><X size={13} /> {translatePortalText('Undo changes')}</button>
        )}
        <button type="button" onClick={() => void doSave()} disabled={ed.saving || !ed.dirty}
          className="btn-maint flex items-center gap-1.5 text-xs disabled:opacity-60">
          <Save size={14} /> {ed.saving ? translatePortalText('Saving…') : translatePortalText('Save services')}
        </button>
      </div>
    </div>
  )
}
