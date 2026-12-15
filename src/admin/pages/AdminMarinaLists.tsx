import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowDown, ArrowUp, Eye, EyeOff, ListChecks, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { PageWrap } from './_shared'
import { AdminHeader, ABadge } from '../adminUi'
import { Modal, Spinner, toast } from '../../ui'
import { confirm } from '../../async'
import { formatPortalNumber, isPortalArabic, translatePortalTemplate, translatePortalText } from '../../i18n/runtime'
import { marinaListApi, type AdminMarinaListEntry, type MarinaListKind } from '../../api'
import { MARINA_LIST_EMOJI, loadMarinaLists, marinaListEmoji } from '../../shared/marinaLists'
import { BilingualNote } from '../../components/BilingualNote'
import { useBilingualPairs } from '../../hooks/useBilingualPair'

// ══════════ MARINA LISTS ══════════
//
// Facilities, service categories and berth classes — the lists every marina
// picks from. A marina switches on the facilities it has, files each service
// under a category and gives each berth a class; the admin decides what is on
// offer. Nothing here is deleted once in use: switching an entry off hides it
// from new picks, and marinas, services and berths that hold it keep it.

const TABS: { list: MarinaListKind; label: string; sub: string; hint: string; hintPlaceholder: string }[] = [
  {
    list: 'facility',
    label: 'Facilities',
    sub: 'What a marina can have on site. Each marina switches on the ones it has and adds its own note.',
    hint: 'Prompt for the marina’s note',
    hintPlaceholder: 'e.g. Grades & opening hours',
  },
  {
    list: 'service_category',
    label: 'Service categories',
    sub: 'The kinds of paid service a marina lists for boaters to book. Every service is filed under one.',
    hint: 'One line for marinas',
    hintPlaceholder: 'Optional',
  },
  {
    list: 'berth_class',
    label: 'Berth classes',
    sub: 'The classes a berth can be. Marinas pick one for each berth; boaters filter by them.',
    hint: 'Description',
    hintPlaceholder: 'e.g. Vessels > 24m LOA',
  },
]

/** The Arabic name has to be Arabic — Latin text would show untranslated in the Arabic apps. */
const isArabic = (s: string) => /[؀-ۿ]/.test(s)

/** The name in the console's language, for toasts and confirmations. */
const nameIn = (c: { nameEn: string; nameAr: string }) => (isPortalArabic() ? c.nameAr.trim() : c.nameEn.trim()) || c.nameEn.trim()

type Draft = { key: string; nameEn: string; nameAr: string; hintEn: string; hintAr: string; icon: string }

const emptyDraft = (): Draft => ({ key: '', nameEn: '', nameAr: '', hintEn: '', hintAr: '', icon: 'grid' })
const draftOf = (c: AdminMarinaListEntry): Draft => ({
  key: c.key, nameEn: c.nameEn, nameAr: c.nameAr, hintEn: c.hintEn ?? '', hintAr: c.hintAr ?? '', icon: c.icon,
})

const USAGE_WORDS: Record<string, [string, string]> = {
  marinas: ['marina', 'marinas'],
  registrations: ['registration', 'registrations'],
  services: ['service', 'services'],
  berths: ['berth', 'berths'],
}

function usageLine(c: AdminMarinaListEntry): string {
  const parts = Object.entries(c.usage ?? {})
    .filter(([, n]) => n > 0)
    .map(([k, n]) => `${formatPortalNumber(n)} ${translatePortalText((USAGE_WORDS[k] ?? [k, k])[n === 1 ? 0 : 1])}`)
  return parts.length ? parts.join(' · ') : translatePortalText('Not used yet')
}

const inUse = (c: AdminMarinaListEntry) => Object.values(c.usage ?? {}).some((n) => n > 0)

export default function AdminMarinaLists() {
  const [tab, setTab] = useState<MarinaListKind>('facility')
  const [rows, setRows] = useState<AdminMarinaListEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [editing, setEditing] = useState<{ draft: Draft; isNew: boolean } | null>(null)
  const [saving, setSaving] = useState(false)
  const bilingual = useBilingualPairs()
  const current = TABS.find((t) => t.list === tab)!

  const load = async (list = tab) => {
    setLoading(true)
    setLoadError(null)
    try {
      const res = await marinaListApi.adminList(list)
      setRows(res.data.items)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load the list')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { void load(tab) }, [tab]) // eslint-disable-line react-hooks/exhaustive-deps

  /** After any change: this page, and every other screen's cached copy. */
  const refreshAll = async () => {
    await load()
    await loadMarinaLists(true)
  }

  const move = async (index: number, dir: -1 | 1) => {
    const next = [...rows]
    const target = index + dir
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    setRows(next)
    try {
      await marinaListApi.reorder(tab, next.map((c) => c.key))
      await loadMarinaLists(true)
    } catch (e) {
      toast(translatePortalText(e instanceof Error ? e.message : 'Could not save the order'), 'warn')
      await load()
    }
  }

  const toggleActive = async (c: AdminMarinaListEntry) => {
    if (busyKey) return
    if (c.isActive) {
      const ok = await confirm({
        title: translatePortalTemplate('Switch off "{{name}}"?', { name: nameIn(c) }),
        body: translatePortalText('Marinas can no longer pick it. Marinas, services and berths that already have it keep it, and it is still named on them.'),
        confirmLabel: translatePortalText('Switch off'),
      })
      if (!ok) return
    }
    setBusyKey(c.key)
    try {
      await marinaListApi.update(tab, c.key, { isActive: !c.isActive })
      toast(translatePortalTemplate(c.isActive ? '"{{name}}" switched off' : '"{{name}}" is on again', { name: nameIn(c) }))
      await refreshAll()
    } catch (e) {
      toast(translatePortalText(e instanceof Error ? e.message : 'Could not update'), 'warn')
    } finally {
      setBusyKey(null)
    }
  }

  const remove = async (c: AdminMarinaListEntry) => {
    const ok = await confirm({
      title: translatePortalTemplate('Delete "{{name}}"?', { name: nameIn(c) }),
      body: translatePortalText('Nothing uses this yet, so it can be removed for good.'),
      confirmLabel: translatePortalText('Delete'),
      danger: true,
    })
    if (!ok) return
    setBusyKey(c.key)
    try {
      await marinaListApi.remove(tab, c.key)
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
    if (d.nameEn.trim().length < 2) return toast(translatePortalText('Give it an English name'), 'warn')
    if (!d.nameAr.trim() || !isArabic(d.nameAr)) return toast(translatePortalText('Give it an Arabic name, in Arabic'), 'warn')
    const body = {
      nameEn: d.nameEn.trim(), nameAr: d.nameAr.trim(),
      hintEn: d.hintEn.trim(), hintAr: d.hintAr.trim(), icon: d.icon,
    }
    setSaving(true)
    try {
      if (editing.isNew) {
        await marinaListApi.create(tab, { ...body, hintEn: body.hintEn || undefined, hintAr: body.hintAr || undefined })
        toast(translatePortalTemplate('"{{name}}" added — marinas can pick it now', { name: nameIn(d) }))
      } else {
        await marinaListApi.update(tab, d.key, body)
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

  // English/Arabic pairs fill each other by machine translation on blur.
  const draftNow = editing?.draft
  const namePair = bilingual.pair('name', { en: draftNow?.nameEn, ar: draftNow?.nameAr, setEn: (v) => setDraft({ nameEn: v }), setAr: (v) => setDraft({ nameAr: v }), kind: 'text' })
  const hintPair = bilingual.pair('hint', { en: draftNow?.hintEn, ar: draftNow?.hintAr, setEn: (v) => setDraft({ hintEn: v }), setAr: (v) => setDraft({ hintAr: v }), kind: 'text' })

  return (
    <PageWrap>
      <AdminHeader
        title="Marina Lists"
        sub="Facilities, service categories and berth classes — what every marina picks from. Rename, reorder, add, or switch an entry off."
        icon={<ListChecks className="text-teal-600" />}
        actions={<>
          <button className="btn-ghost" onClick={() => void load()}><RefreshCw size={14} /> {translatePortalText('Refresh')}</button>
          <button className="btn-admin" onClick={() => setEditing({ draft: emptyDraft(), isNew: true })}>
            <Plus size={15} /> {translatePortalText('Add')}
          </button>
        </>}
      />

      <div className="mb-4 flex flex-wrap gap-2" role="tablist">
        {TABS.map((t) => (
          <button key={t.list} role="tab" aria-selected={tab === t.list}
            className={`rounded-full px-4 py-1.5 text-sm font-bold transition ${tab === t.list ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'}`}
            onClick={() => { if (tab !== t.list) { setRows([]); setTab(t.list) } }}>
            {translatePortalText(t.label)}
          </button>
        ))}
      </div>
      <p className="mb-4 rounded-2xl border border-teal-200 bg-teal-50/60 px-4 py-3 text-xs leading-relaxed text-slate-600 dark:border-teal-900/50 dark:bg-teal-950/20 dark:text-slate-300">
        {translatePortalText(current.sub)}
      </p>

      {loading ? (
        <div className="grid place-items-center py-16"><Spinner /></div>
      ) : loadError ? (
        <div className="card p-6 text-sm text-rose-600">{translatePortalText(loadError)}</div>
      ) : (
        <div className="space-y-2">
          {rows.map((c, i) => (
            <motion.div key={c.key} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              className={`card flex flex-wrap items-center gap-4 p-3 ${c.isActive ? '' : 'opacity-70'}`}>
              <div className="flex flex-col gap-1">
                <button className="grid h-6 w-6 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                  disabled={i === 0} onClick={() => void move(i, -1)} aria-label={translatePortalText('Move up')}><ArrowUp size={13} /></button>
                <button className="grid h-6 w-6 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                  disabled={i === rows.length - 1} onClick={() => void move(i, 1)} aria-label={translatePortalText('Move down')}><ArrowDown size={13} /></button>
              </div>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-teal-50 text-xl dark:bg-teal-950/30">{marinaListEmoji(c.icon)}</span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {/* The console's language first; the other one beside it for checking. */}
                  <h3 className="font-display text-base font-extrabold text-deep-900 dark:text-white" dir="auto">{nameIn(c)}</h3>
                  {isPortalArabic()
                    ? <span className="text-sm font-bold text-slate-500" dir="ltr">{c.nameEn}</span>
                    : <span className="text-sm font-bold text-slate-500" dir="rtl">{c.nameAr}</span>}
                  <ABadge>{c.isActive ? 'Active' : 'Inactive'}</ABadge>
                  {c.builtIn && <span className="chip bg-slate-100 text-slate-600">{translatePortalText('Built-in')}</span>}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800">{c.key}</code>
                </div>
                {(c.hintEn || c.hintAr) && (
                  <p className="mt-0.5 text-xs text-slate-500" dir="auto">{(isPortalArabic() ? c.hintAr || c.hintEn : c.hintEn || c.hintAr)}</p>
                )}
                <p className="mt-1 text-[11px] font-semibold text-slate-400">{usageLine(c)}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button className="btn-ghost !px-3 !py-1.5 !text-xs" onClick={() => setEditing({ draft: draftOf(c), isNew: false })}>
                  <Pencil size={13} /> {translatePortalText('Edit')}
                </button>
                <button className="btn-ghost !px-3 !py-1.5 !text-xs" disabled={busyKey === c.key} onClick={() => void toggleActive(c)}>
                  {c.isActive ? <EyeOff size={13} /> : <Eye size={13} />} {translatePortalText(c.isActive ? 'Switch off' : 'Switch on')}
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

      <Modal open={!!editing} onClose={() => !saving && setEditing(null)}
        title={translatePortalText(editing?.isNew ? 'Add an entry' : 'Edit entry')} wide>
        {editing && (
          <div className="space-y-5">
            <div className="grid gap-3 md:grid-cols-2">
              <label className="block"><span className="label">{translatePortalText('Name (English)')} *</span>
                <input className="input" dir="ltr" maxLength={80} value={editing.draft.nameEn}
                  onChange={(e) => setDraft({ nameEn: e.target.value })} onBlur={namePair.en.onBlur} /><BilingualNote field={namePair.en} /></label>
              <label className="block"><span className="label">{translatePortalText('Name (Arabic)')} *</span>
                <input className="input" dir="rtl" maxLength={80} value={editing.draft.nameAr}
                  onChange={(e) => setDraft({ nameAr: e.target.value })} onBlur={namePair.ar.onBlur} /><BilingualNote field={namePair.ar} /></label>
              <label className="block"><span className="label">{translatePortalText(current.hint)} ({translatePortalText('English')})</span>
                <input className="input" dir="ltr" maxLength={120} value={editing.draft.hintEn} placeholder={translatePortalText(current.hintPlaceholder)}
                  onChange={(e) => setDraft({ hintEn: e.target.value })} onBlur={hintPair.en.onBlur} /><BilingualNote field={hintPair.en} /></label>
              <label className="block"><span className="label">{translatePortalText(current.hint)} ({translatePortalText('Arabic')})</span>
                <input className="input" dir="rtl" maxLength={120} value={editing.draft.hintAr}
                  onChange={(e) => setDraft({ hintAr: e.target.value })} onBlur={hintPair.ar.onBlur} /><BilingualNote field={hintPair.ar} /></label>
            </div>
            {editing.isNew ? (
              <p className="text-[11px] text-slate-400">
                {translatePortalText('The stored key is made from the English name and never changes, so renaming later is safe.')}
              </p>
            ) : (
              <p className="text-[11px] text-slate-400">
                {translatePortalText('Stored as')} <code className="rounded bg-slate-100 px-1">{editing.draft.key}</code>
                {' — '}{translatePortalText('this never changes, so renaming is safe.')}
              </p>
            )}

            <div>
              <span className="label">{translatePortalText('Icon')}</span>
              <div className="flex flex-wrap gap-1.5">
                {Object.keys(MARINA_LIST_EMOJI).map((name) => (
                  <button key={name} type="button" onClick={() => setDraft({ icon: name })} aria-label={name} title={name}
                    className={`grid h-10 w-10 place-items-center rounded-xl border text-lg transition ${editing.draft.icon === name ? 'border-teal-500 bg-teal-50 ring-2 ring-teal-500 dark:bg-teal-950/30' : 'border-slate-200 dark:border-slate-700'}`}>
                    {MARINA_LIST_EMOJI[name]}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button className="btn-ghost" disabled={saving} onClick={() => setEditing(null)}>{translatePortalText('Cancel')}</button>
              <button className="btn-admin" disabled={saving} onClick={() => void save()}>
                {saving ? translatePortalText('Saving…') : translatePortalText(editing.isNew ? 'Add' : 'Save changes')}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </PageWrap>
  )
}
