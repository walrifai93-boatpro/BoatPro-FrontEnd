import { useCallback, useEffect, useMemo, useState } from 'react'
import { marinaListApi, type MarinaListEntry, type MarinaListKind } from '../api'
import { isPortalArabic } from '../i18n/runtime'

// ══════════ MARINA LISTS ══════════
//
// Facilities, service categories and berth classes. They used to be constants
// copied into api.ts, OpsMore, BerthModal, DockModal and Berths; the admin now
// manages them (Admin → Marinas → Marina Lists) and every screen reads them
// from here, so an entry the admin adds or renames shows up without a release.
// Until the list loads, a key reads as itself, humanised.

/** The icons an entry can carry: Ionicons names (mirrors MARINA_LIST_ICONS on the server), drawn here as emoji. */
export const MARINA_LIST_EMOJI: Record<string, string> = {
  flame: '⛽', flash: '⚡', water: '💧', trash: '🗑️', funnel: '🚰', rainy: '🚿', body: '🧍', 'male-female': '🚻',
  shirt: '🧺', wifi: '📶', restaurant: '🍽️', cafe: '☕', car: '🅿️', 'shield-checkmark': '🛡️', videocam: '📹',
  sunny: '🏊', barbell: '🏋️', cart: '🛒', boat: '⛴️', construct: '🔧', 'document-text': '🛃', moon: '🕌', tv: '🛋️',
  sparkles: '🧽', snow: '🧊', star: '⭐', diamond: '💎', resize: '↔️', time: '⏱️', build: '🛠️', medkit: '🧰',
  bed: '🛏️', basket: '🧺', storefront: '🏪', key: '🔑', 'lock-closed': '🔒', leaf: '🍃', umbrella: '⛱️',
  people: '👥', navigate: '🧭', 'battery-charging': '🔋', fish: '🐟', grid: '▫️',
}

export const marinaListEmoji = (icon?: string) => (icon && MARINA_LIST_EMOJI[icon]) || '▫️'

/** "prayer_room" → "Prayer room": what a key reads as before its list arrives. */
const humanise = (key: string) => key.replace(/_/g, ' ').replace(/^\w/, (m) => m.toUpperCase())

// One request for the whole portal session: every screen that names an entry
// asks, and the lists change only when an admin edits them (that page forces a reload).
type Lists = Record<MarinaListKind, MarinaListEntry[]>
const EMPTY: Lists = { facility: [], service_category: [], berth_class: [] }
let cache: Lists | null = null
let inflight: Promise<Lists> | null = null
const listeners = new Set<(lists: Lists) => void>()

export function loadMarinaLists(force = false): Promise<Lists> {
  if (cache && !force) return Promise.resolve(cache)
  if (inflight && !force) return inflight
  inflight = marinaListApi
    .lists()
    .then((res) => {
      const lists = { ...EMPTY, ...(res.data?.lists ?? {}) }
      cache = lists
      listeners.forEach((l) => l(lists))
      return lists
    })
    .catch(() => cache ?? EMPTY)
    .finally(() => { inflight = null })
  return inflight
}

const byOrder = (a: MarinaListEntry, b: MarinaListEntry) => a.sortOrder - b.sortOrder || a.nameEn.localeCompare(b.nameEn)

/** The entry for a key, or a stand-in named after the key (unknown, or not loaded yet). */
export function marinaListEntryOf(list: MarinaListKind, key: string, entries: MarinaListEntry[]): MarinaListEntry {
  return entries.find((e) => e.key === key) ?? {
    list, key, nameEn: humanise(key), nameAr: humanise(key), icon: 'grid', sortOrder: 9999, isActive: false, builtIn: false,
  }
}

/** The name in the portal's language. */
export const marinaListName = (e: MarinaListEntry) => ((isPortalArabic() ? e.nameAr : e.nameEn) || e.nameEn)
/** The hint (facility prompt, berth-class description) in the portal's language. */
export const marinaListHint = (e: MarinaListEntry) => ((isPortalArabic() ? e.hintAr || e.hintEn : e.hintEn) || '')

/**
 * One list, in the admin's order. `active` is what a new choice offers; `all`
 * names whatever a record already holds; `choices(held)` is `active` plus any
 * switched-off entry the record still holds, so editing it never drops it.
 */
export function useMarinaList(list: MarinaListKind) {
  const [lists, setLists] = useState<Lists>(cache ?? EMPTY)
  const [loading, setLoading] = useState(!cache)
  useEffect(() => {
    let alive = true
    const onChange = (next: Lists) => { if (alive) setLists(next) }
    listeners.add(onChange)
    loadMarinaLists().then((next) => { if (alive) { setLists(next); setLoading(false) } })
    return () => { alive = false; listeners.delete(onChange) }
  }, [])
  const all = useMemo(() => [...(lists[list] ?? [])].sort(byOrder), [lists, list])
  const active = useMemo(() => all.filter((e) => e.isActive), [all])
  const entry = useCallback((key: string) => marinaListEntryOf(list, key, all), [list, all])
  const name = useCallback((key?: string | null) => (key ? marinaListName(entry(key)) : ''), [entry])
  const choices = useCallback(
    (...held: (string | null | undefined)[]) => all.filter((e) => e.isActive || held.includes(e.key)),
    [all]
  )
  const reload = useCallback(() => loadMarinaLists(true), [])
  return { all, active, loading, entry, name, choices, reload }
}
