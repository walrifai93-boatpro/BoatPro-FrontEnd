import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowDown, ArrowUp, Eye, EyeOff, Layers, Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react'
import { PageWrap } from './_shared'
import { AdminHeader, ABadge } from '../adminUi'
import { Modal, Spinner, toast } from '../../ui'
import { confirm } from '../../async'
import { formatPortalNumber, isPortalArabic, translatePortalTemplate, translatePortalText } from '../../i18n/runtime'
import {
  maintenanceCategoryApi,
  type AdminMaintenanceCategory,
  type MaintenanceCategoryField,
  type MaintenanceCategoryFieldType,
  type MaintenanceCategoryInput,
} from '../../api'
import { MAINT_CATEGORY_ICONS, MaintCategoryIcon, loadMaintCategories } from '../../shared/maintCategories'
import { BilingualNote } from '../../components/BilingualNote'
import { useBilingualPairs } from '../../hooks/useBilingualPair'

// ══════════ MAINTENANCE SERVICE CATEGORIES ══════════
//
// The kinds of maintenance business a vendor registers as: "Normal
// maintenance", "Boat ramp", and whatever comes next. Each category has its
// own plans and add-ons (Packages & Pricing), its own menu of packages and
// extras, and its own workers on the vendor's side, and the boater app shows
// it as a filter with only the steps that apply. Nothing here is deleted once
// in use — deactivating hides a category from new vendors and from the app's
// filters, and vendors already in it keep their listing.

const TINTS = ['#0369A1', '#0F766E', '#7C3AED', '#C2410C', '#BE185D', '#15803D', '#A16207', '#475569']

const FEATURE_COPY: { key: 'trades' | 'workers' | 'slots'; label: string; hint: string }[] = [
  { key: 'trades', label: 'Trades', hint: 'Boaters pick trades (engine, hull, electrical…) and the app filters shops by them. Off for a ramp.' },
  { key: 'workers', label: 'Workers on staff', hint: 'Vendors assign workers to this category, and boaters see who is on staff.' },
  { key: 'slots', label: 'Time slots', hint: 'Boaters pick a day and a start time. Off: they send a request and the vendor schedules it.' },
]

const FIELD_TYPES: { key: MaintenanceCategoryFieldType; label: string }[] = [
  { key: 'number', label: 'Number' },
  { key: 'text', label: 'Text' },
  { key: 'boolean', label: 'Yes / no' },
]

/** The Arabic name has to be Arabic — Latin text would show untranslated in the Arabic apps. */
const isArabic = (s: string) => /[؀-ۿ]/.test(s)

/** The name in the console's language, for toasts and confirmations. */
const nameIn = (c: { nameEn: string; nameAr: string }) => (isPortalArabic() ? c.nameAr.trim() : c.nameEn.trim()) || c.nameEn.trim()

const slug = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40)

type Draft = {
  key: string
  nameEn: string; nameAr: string; shortEn: string; shortAr: string
  descriptionEn: string; descriptionAr: string
  icon: string; tint: string; isActive: boolean
  features: { trades: boolean; workers: boolean; slots: boolean }
  fields: Partial<MaintenanceCategoryField>[]
}

const emptyDraft = (): Draft => ({
  key: '', nameEn: '', nameAr: '', shortEn: '', shortAr: '', descriptionEn: '', descriptionAr: '',
  icon: 'construct', tint: TINTS[2], isActive: true,
  features: { trades: false, workers: true, slots: true }, fields: [],
})

const draftOf = (c: AdminMaintenanceCategory): Draft => ({
  key: c.key, nameEn: c.nameEn, nameAr: c.nameAr, shortEn: c.shortEn ?? '', shortAr: c.shortAr ?? '',
  descriptionEn: c.descriptionEn ?? '', descriptionAr: c.descriptionAr ?? '', icon: c.icon, tint: c.tint,
  isActive: c.isActive, features: { ...c.features }, fields: c.fields.map((f) => ({ ...f })),
})

function usageLine(c: AdminMaintenanceCategory): string {
  const u = c.usage
  if (!u) return ''
  const parts: string[] = []
  const add = (n: number, one: string, many: string) => { if (n > 0) parts.push(`${formatPortalNumber(n)} ${translatePortalText(n === 1 ? one : many)}`) }
  add(u.shops, 'vendor', 'vendors')
  add(u.plans, 'plan', 'plans')
  add(u.addOns, 'add-on', 'add-ons')
  add(u.menuItems, 'menu item', 'menu items')
  add(u.technicians, 'worker', 'workers')
  add(u.requests, 'booking', 'bookings')
  return parts.length ? parts.join(' · ') : translatePortalText('Not used yet')
}

const inUse = (c: AdminMaintenanceCategory) => !!c.usage && Object.values(c.usage).some((n) => n > 0)

export default function AdminMaintCategories() {
  const [rows, setRows] = useState<AdminMaintenanceCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [editing, setEditing] = useState<{ draft: Draft; isNew: boolean } | null>(null)
  const bilingual = useBilingualPairs()
  const [saving, setSaving] = useState(false)

  const load = async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const res = await maintenanceCategoryApi.adminList()
      setRows(res.data.categories)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load the categories')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { void load() }, [])

  /** After any change: this page, and every other screen's cached copy. */
  const refreshAll = async () => {
    await load()
    await loadMaintCategories(true)
  }

  const move = async (index: number, dir: -1 | 1) => {
    const next = [...rows]
    const target = index + dir
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    setRows(next)
    try {
      await maintenanceCategoryApi.reorder(next.map((c) => c.key))
      await loadMaintCategories(true)
    } catch (e) {
      toast(translatePortalText(e instanceof Error ? e.message : 'Could not save the order'), 'warn')
      await load()
    }
  }

  const toggleActive = async (c: AdminMaintenanceCategory) => {
    if (busyKey) return
    if (c.isActive) {
      const ok = await confirm({
        title: translatePortalTemplate('Deactivate "{{name}}"?', { name: nameIn(c) }),
        body: translatePortalText('New vendors can no longer choose it and the app stops showing it as a filter. Vendors already in it keep their listing, plans and bookings.'),
        confirmLabel: translatePortalText('Deactivate'),
      })
      if (!ok) return
    }
    setBusyKey(c.key)
    try {
      await maintenanceCategoryApi.update(c.key, { isActive: !c.isActive })
      toast(translatePortalTemplate(c.isActive ? '"{{name}}" deactivated' : '"{{name}}" is active again', { name: nameIn(c) }))
      await refreshAll()
    } catch (e) {
      toast(translatePortalText(e instanceof Error ? e.message : 'Could not update'), 'warn')
    } finally {
      setBusyKey(null)
    }
  }

  const remove = async (c: AdminMaintenanceCategory) => {
    const ok = await confirm({
      title: translatePortalTemplate('Delete "{{name}}"?', { name: nameIn(c) }),
      body: translatePortalText('Nothing uses this category yet, so it can be removed for good.'),
      confirmLabel: translatePortalText('Delete'),
      danger: true,
    })
    if (!ok) return
    setBusyKey(c.key)
    try {
      await maintenanceCategoryApi.remove(c.key)
      toast(translatePortalTemplate('"{{name}}" deleted', { name: nameIn(c) }))
      await refreshAll()
    } catch (e) {
      toast(translatePortalText(e instanceof Error ? e.message : 'Could not delete'), 'warn')
    } finally {
      setBusyKey(null)
    }
  }

  const save = async () => {
    if (!editing) return
    const d = editing.draft
    if (d.nameEn.trim().length < 2) return toast(translatePortalText('Give the category an English name'), 'warn')
    if (d.nameAr.trim().length < 2 || !isArabic(d.nameAr)) return toast(translatePortalText('Give the category an Arabic name, in Arabic'), 'warn')
    if (d.fields.some((f) => !f.labelEn?.trim())) return toast(translatePortalText('Every extra detail needs an English label'), 'warn')
    const body: MaintenanceCategoryInput = {
      nameEn: d.nameEn.trim(), nameAr: d.nameAr.trim(),
      shortEn: d.shortEn.trim() || undefined, shortAr: d.shortAr.trim() || undefined,
      descriptionEn: d.descriptionEn.trim() || undefined, descriptionAr: d.descriptionAr.trim() || undefined,
      icon: d.icon, tint: d.tint, features: d.features,
      fields: d.fields.map((f) => ({
        ...(f.key ? { key: f.key } : {}),
        labelEn: f.labelEn!.trim(), labelAr: f.labelAr?.trim() || undefined, type: f.type ?? 'text',
        unitEn: f.unitEn?.trim() || undefined, unitAr: f.unitAr?.trim() || undefined, required: !!f.required,
      })),
    }
    setSaving(true)
    try {
      if (editing.isNew) {
        await maintenanceCategoryApi.create({ ...body, key: d.key || slug(d.nameEn), isActive: d.isActive })
        toast(translatePortalTemplate('"{{name}}" added — vendors can choose it now', { name: nameIn(d) }))
      } else {
        await maintenanceCategoryApi.update(d.key, body)
        toast(translatePortalTemplate('"{{name}}" saved', { name: nameIn(d) }))
      }
      setEditing(null)
      await refreshAll()
    } catch (e) {
      toast(translatePortalText(e instanceof Error ? e.message : 'Could not save'), 'warn')
    } finally {
      setSaving(false)
    }
  }

  const setDraft = (patch: Partial<Draft>) => setEditing((cur) => (cur ? { ...cur, draft: { ...cur.draft, ...patch } } : cur))
  const setField = (i: number, patch: Partial<MaintenanceCategoryField>) =>
    setEditing((cur) => cur ? { ...cur, draft: { ...cur.draft, fields: cur.draft.fields.map((f, j) => (j === i ? { ...f, ...patch } : f)) } } : cur)

  // English/Arabic pairs fill each other by machine translation on blur.
  const draftNow = editing?.draft
  const namePair = bilingual.pair('name', { en: draftNow?.nameEn, ar: draftNow?.nameAr, setEn: (v) => setDraft({ nameEn: v }), setAr: (v) => setDraft({ nameAr: v }), kind: 'text' })
  const shortPair = bilingual.pair('short', { en: draftNow?.shortEn, ar: draftNow?.shortAr, setEn: (v) => setDraft({ shortEn: v }), setAr: (v) => setDraft({ shortAr: v }), kind: 'text' })
  const descriptionPair = bilingual.pair('description', { en: draftNow?.descriptionEn, ar: draftNow?.descriptionAr, setEn: (v) => setDraft({ descriptionEn: v }), setAr: (v) => setDraft({ descriptionAr: v }), kind: 'text' })
  const fieldPairs = (draftNow?.fields ?? []).map((f, i) => ({
    label: bilingual.pair(`label-${i}`, { en: f.labelEn, ar: f.labelAr, setEn: (v) => setField(i, { labelEn: v }), setAr: (v) => setField(i, { labelAr: v }), kind: 'text' }),
    unit: bilingual.pair(`unit-${i}`, { en: f.unitEn, ar: f.unitAr, setEn: (v) => setField(i, { unitEn: v }), setAr: (v) => setField(i, { unitAr: v }), kind: 'text' }),
  }))

  return (
    <PageWrap>
      <AdminHeader
        title="Service Categories"
        sub="The kinds of maintenance business vendors register as — normal maintenance, boat ramps and any you add. Each has its own plans, add-ons, menu and workers."
        icon={<Layers className="text-violet-600" />}
        actions={<>
          <button className="btn-ghost" onClick={() => void load()}><RefreshCw size={14} /> {translatePortalText('Refresh')}</button>
          <button className="btn-admin" onClick={() => setEditing({ draft: emptyDraft(), isNew: true })}>
            <Plus size={15} /> {translatePortalText('Add category')}
          </button>
        </>}
      />

      <p className="mb-4 rounded-2xl border border-violet-200 bg-violet-50/60 px-4 py-3 text-xs leading-relaxed text-slate-600 dark:border-violet-900/50 dark:bg-violet-950/20 dark:text-slate-300">
        {translatePortalText('Plans and add-ons for a category are set up in')}{' '}
        <Link to="/admin/subscriptions" className="font-bold text-violet-700 underline dark:text-violet-300">{translatePortalText('Packages & Pricing')}</Link>
        {' — '}{translatePortalText('choose Maintenance, then the category. Vendors list their own packages and extras for each category from their console.')}
      </p>

      {loading ? (
        <div className="grid place-items-center py-16"><Spinner /></div>
      ) : loadError ? (
        <div className="card p-6 text-sm text-rose-600">{translatePortalText(loadError)}</div>
      ) : (
        <div className="space-y-3">
          {rows.map((c, i) => (
            <motion.div key={c.key} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              className={`card flex flex-wrap items-center gap-4 p-4 ${c.isActive ? '' : 'opacity-70'}`}>
              <div className="flex flex-col gap-1">
                <button className="grid h-7 w-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                  disabled={i === 0} onClick={() => void move(i, -1)} aria-label={translatePortalText('Move up')}><ArrowUp size={14} /></button>
                <button className="grid h-7 w-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                  disabled={i === rows.length - 1} onClick={() => void move(i, 1)} aria-label={translatePortalText('Move down')}><ArrowDown size={14} /></button>
              </div>
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl" style={{ backgroundColor: `${c.tint}1A`, color: c.tint }}>
                <MaintCategoryIcon icon={c.icon} size={22} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {/* The console's language first; the other one beside it for checking. */}
                  <h3 className="font-display text-base font-extrabold text-deep-900 dark:text-white" dir="auto">{nameIn(c)}</h3>
                  {isPortalArabic()
                    ? (c.nameAr.trim() && <span className="text-sm font-bold text-slate-500" dir="ltr">{c.nameEn}</span>)
                    : <span className="text-sm font-bold text-slate-500" dir="rtl">{c.nameAr}</span>}
                  <ABadge>{c.isActive ? 'Active' : 'Inactive'}</ABadge>
                  {c.builtIn && <span className="chip bg-slate-100 text-slate-600">{translatePortalText('Built-in')}</span>}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800">{c.key}</code>
                </div>
                {c.descriptionEn && <p className="mt-0.5 text-xs text-slate-500">{(isPortalArabic() && c.descriptionAr) || translatePortalText(c.descriptionEn)}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {FEATURE_COPY.map((f) => (
                    <span key={f.key} className={`chip ${c.features[f.key] ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-400 line-through'}`}>
                      {translatePortalText(f.label)}
                    </span>
                  ))}
                  {c.fields.length > 0 && (
                    <span className="chip bg-violet-50 text-violet-700">
                      {formatPortalNumber(c.fields.length)} {translatePortalText(c.fields.length === 1 ? 'extra detail' : 'extra details')}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-[11px] font-semibold text-slate-400">{usageLine(c)}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button className="btn-ghost !px-3 !py-1.5 !text-xs" onClick={() => setEditing({ draft: draftOf(c), isNew: false })}>
                  <Pencil size={13} /> {translatePortalText('Edit')}
                </button>
                <button className="btn-ghost !px-3 !py-1.5 !text-xs" disabled={busyKey === c.key} onClick={() => void toggleActive(c)}>
                  {c.isActive ? <EyeOff size={13} /> : <Eye size={13} />} {translatePortalText(c.isActive ? 'Deactivate' : 'Activate')}
                </button>
                {!c.builtIn && !inUse(c) && (
                  <button className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    disabled={busyKey === c.key} onClick={() => void remove(c)} aria-label={translatePortalText('Delete')}><Trash2 size={14} /></button>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}

      <Modal open={!!editing} onClose={() => !saving && setEditing(null)} title={editing?.isNew ? 'Add a service category' : 'Edit service category'} wide>
        {editing && (
          <div className="space-y-5">
            <div className="grid gap-3 md:grid-cols-2">
              <label className="block"><span className="label">{translatePortalText('Name (English)')} *</span>
                <input className="input" dir="ltr" value={editing.draft.nameEn} placeholder={translatePortalText('e.g. Hull cleaning')}
                  onChange={(e) => setDraft({ nameEn: e.target.value })} onBlur={namePair.en.onBlur} /><BilingualNote field={namePair.en} /></label>
              <label className="block"><span className="label">{translatePortalText('Name (Arabic)')} *</span>
                <input className="input" dir="rtl" value={editing.draft.nameAr} onChange={(e) => setDraft({ nameAr: e.target.value })} onBlur={namePair.ar.onBlur} /><BilingualNote field={namePair.ar} /></label>
              <label className="block"><span className="label">{translatePortalText('Short name (English)')}</span>
                <input className="input" dir="ltr" maxLength={30} value={editing.draft.shortEn} placeholder={translatePortalText('For chips and badges')}
                  onChange={(e) => setDraft({ shortEn: e.target.value })} onBlur={shortPair.en.onBlur} /><BilingualNote field={shortPair.en} /></label>
              <label className="block"><span className="label">{translatePortalText('Short name (Arabic)')}</span>
                <input className="input" dir="rtl" maxLength={30} value={editing.draft.shortAr} onChange={(e) => setDraft({ shortAr: e.target.value })} onBlur={shortPair.ar.onBlur} /><BilingualNote field={shortPair.ar} /></label>
              <label className="block md:col-span-1"><span className="label">{translatePortalText('One line for vendors (English)')}</span>
                <textarea className="input min-h-[64px]" dir="ltr" maxLength={300} value={editing.draft.descriptionEn}
                  onChange={(e) => setDraft({ descriptionEn: e.target.value })} onBlur={descriptionPair.en.onBlur} /><BilingualNote field={descriptionPair.en} /></label>
              <label className="block md:col-span-1"><span className="label">{translatePortalText('One line for vendors (Arabic)')}</span>
                <textarea className="input min-h-[64px]" dir="rtl" maxLength={300} value={editing.draft.descriptionAr}
                  onChange={(e) => setDraft({ descriptionAr: e.target.value })} onBlur={descriptionPair.ar.onBlur} /><BilingualNote field={descriptionPair.ar} /></label>
            </div>
            {editing.isNew && (
              <p className="text-[11px] text-slate-400">
                {translatePortalText('Stored as')} <code className="rounded bg-slate-100 px-1">{editing.draft.key || slug(editing.draft.nameEn) || '…'}</code>
                {' — '}{translatePortalText('this never changes, so renaming later is safe.')}
              </p>
            )}

            <div>
              <span className="label">{translatePortalText('Icon and colour')}</span>
              <div className="flex flex-wrap gap-1.5">
                {Object.keys(MAINT_CATEGORY_ICONS).map((name) => (
                  <button key={name} type="button" onClick={() => setDraft({ icon: name })}
                    className={`grid h-10 w-10 place-items-center rounded-xl border transition ${editing.draft.icon === name ? 'border-transparent ring-2' : 'border-slate-200 dark:border-slate-700'}`}
                    style={editing.draft.icon === name ? { backgroundColor: `${editing.draft.tint}1A`, color: editing.draft.tint, boxShadow: `0 0 0 2px ${editing.draft.tint}` } : undefined}
                    aria-label={name}>
                    <MaintCategoryIcon icon={name} size={18} />
                  </button>
                ))}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {TINTS.map((t) => (
                  <button key={t} type="button" onClick={() => setDraft({ tint: t })} aria-label={t}
                    className="h-7 w-7 rounded-full border-2" style={{ backgroundColor: t, borderColor: editing.draft.tint === t ? '#0f172a' : 'transparent' }} />
                ))}
                <input type="color" className="h-7 w-10 cursor-pointer rounded" value={editing.draft.tint} onChange={(e) => setDraft({ tint: e.target.value.toUpperCase() })} />
              </div>
            </div>

            <div>
              <span className="label">{translatePortalText('What the booking asks for')}</span>
              <div className="grid gap-2 md:grid-cols-3">
                {FEATURE_COPY.map((f) => (
                  <label key={f.key} className={`flex cursor-pointer flex-col gap-1 rounded-2xl border p-3 text-xs ${editing.draft.features[f.key] ? 'border-emerald-300 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-950/20' : 'border-slate-200 dark:border-slate-700'}`}>
                    <span className="flex items-center gap-2 text-sm font-bold">
                      <input type="checkbox" checked={editing.draft.features[f.key]}
                        onChange={(e) => setDraft({ features: { ...editing.draft.features, [f.key]: e.target.checked } })} />
                      {translatePortalText(f.label)}
                    </span>
                    <span className="leading-relaxed text-slate-500">{translatePortalText(f.hint)}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <div>
                  <span className="label !mb-0">{translatePortalText('Extra details vendors fill in')}</span>
                  <p className="text-[11px] text-slate-400">{translatePortalText('Asked at registration and shown to boaters on the shop page — e.g. a ramp’s lanes or the longest boat it takes.')}</p>
                </div>
                <button type="button" className="btn-ghost !px-3 !py-1.5 !text-xs"
                  onClick={() => setDraft({ fields: [...editing.draft.fields, { labelEn: '', type: 'number', required: false }] })}>
                  <Plus size={13} /> {translatePortalText('Add detail')}
                </button>
              </div>
              {editing.draft.fields.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 p-3 text-center text-xs text-slate-400 dark:border-slate-700">{translatePortalText('No extra details.')}</p>
              ) : (
                <div className="space-y-2">
                  {editing.draft.fields.map((f, i) => (
                    <div key={i} className="grid grid-cols-2 items-end gap-2 rounded-2xl border border-slate-200 p-3 md:grid-cols-[1.4fr_1.4fr_0.9fr_0.7fr_0.7fr_auto_auto] dark:border-slate-700">
                      <label className="block"><span className="label">{translatePortalText('Label (English)')}</span>
                        <input className="input" dir="ltr" value={f.labelEn ?? ''} onChange={(e) => setField(i, { labelEn: e.target.value })} onBlur={fieldPairs[i]?.label.en.onBlur} /><BilingualNote field={fieldPairs[i]?.label.en} /></label>
                      <label className="block"><span className="label">{translatePortalText('Label (Arabic)')}</span>
                        <input className="input" dir="rtl" value={f.labelAr ?? ''} onChange={(e) => setField(i, { labelAr: e.target.value })} onBlur={fieldPairs[i]?.label.ar.onBlur} /><BilingualNote field={fieldPairs[i]?.label.ar} /></label>
                      <label className="block"><span className="label">{translatePortalText('Type')}</span>
                        <select className="input" value={f.type ?? 'text'} onChange={(e) => setField(i, { type: e.target.value as MaintenanceCategoryFieldType })}>
                          {FIELD_TYPES.map((t) => <option key={t.key} value={t.key}>{translatePortalText(t.label)}</option>)}
                        </select></label>
                      <label className="block"><span className="label">{translatePortalText('Unit')}</span>
                        <input className="input" dir="ltr" maxLength={20} value={f.unitEn ?? ''} placeholder="m" disabled={f.type === 'boolean'}
                          onChange={(e) => setField(i, { unitEn: e.target.value })} onBlur={fieldPairs[i]?.unit.en.onBlur} /><BilingualNote field={fieldPairs[i]?.unit.en} /></label>
                      <label className="block"><span className="label">{translatePortalText('Unit (Arabic)')}</span>
                        <input className="input" dir="rtl" maxLength={20} value={f.unitAr ?? ''} placeholder="م" disabled={f.type === 'boolean'}
                          onChange={(e) => setField(i, { unitAr: e.target.value })} onBlur={fieldPairs[i]?.unit.ar.onBlur} /><BilingualNote field={fieldPairs[i]?.unit.ar} /></label>
                      <label className="flex items-center gap-1.5 pb-2 text-xs font-bold">
                        <input type="checkbox" checked={!!f.required} onChange={(e) => setField(i, { required: e.target.checked })} />
                        {translatePortalText('Required')}
                      </label>
                      <button type="button" className="mb-1 grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        onClick={() => setDraft({ fields: editing.draft.fields.filter((_, j) => j !== i) })} aria-label={translatePortalText('Remove')}>
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {!editing.isNew && editing.draft.fields.some((f) => f.required) && (
                <p className="mt-2 text-[11px] text-amber-700">{translatePortalText('A required detail is asked of vendors at registration. Vendors already approved are not blocked by it.')}</p>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button className="btn-ghost" disabled={saving} onClick={() => setEditing(null)}>{translatePortalText('Cancel')}</button>
              <button className="btn-admin" disabled={saving} onClick={() => void save()}>
                {saving ? translatePortalText('Saving…') : translatePortalText(editing.isNew ? 'Add category' : 'Save changes')}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </PageWrap>
  )
}
