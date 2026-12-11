import { useCallback, useEffect, useState } from 'react'
import {
  BatteryCharging, BriefcaseMedical, CheckCircle2, Compass, Fish, Flame, GitBranch, Key, Leaf, Radio,
  RefreshCw, Search, Thermometer, Brush, Wrench, type LucideIcon,
} from 'lucide-react'
import { maintenanceTradeApi, type MaintenanceTradeEntry, type ShopTradesPayload } from '../api'
import { isPortalArabic } from '../i18n/runtime'
import { MAINT_CATEGORY_ICONS } from './maintCategories'

// ══════════ MAINTENANCE TRADES ══════════
//
// "Engine & Propulsion", "Safety Equipment", … — the admin's main list — plus
// the trades a workshop adds for itself. They used to be constants in
// maintData.ts (`MAINT_CATEGORIES`); the server now owns them, and every screen
// that names a trade key resolves it from here, falling back to the old
// constants when the list cannot be loaded.

/** The icons a trade can carry: Ionicons names, mirroring MAINTENANCE_TRADE_ICONS on the server. */
export const MAINT_TRADE_ICON_NAMES = [
  'settings', 'flash', 'boat', 'compass', 'water', 'snow', 'speedometer', 'navigate',
  'shield-checkmark', 'color-palette', 'git-branch', 'sparkles', 'checkmark-circle', 'search',
  'fish', 'sync', 'construct', 'build', 'hammer', 'cube', 'thermometer', 'battery-charging',
  'radio', 'key', 'brush', 'flame', 'leaf', 'medkit',
] as const

/** Ionicons name → the portal's glyph. Extends the service-category map with the trade-only names. */
export const MAINT_TRADE_ICONS: Record<string, LucideIcon> = {
  ...MAINT_CATEGORY_ICONS,
  compass: Compass, 'git-branch': GitBranch, 'checkmark-circle': CheckCircle2, search: Search, fish: Fish,
  sync: RefreshCw, thermometer: Thermometer, 'battery-charging': BatteryCharging, radio: Radio, key: Key,
  brush: Brush, flame: Flame, leaf: Leaf, medkit: BriefcaseMedical,
}

/** The same icons as emoji, for the older screens that draw a trade as text. */
export const MAINT_TRADE_EMOJI: Record<string, string> = {
  settings: '⚙️', flash: '⚡', boat: '🛥️', compass: '🧭', water: '💧', snow: '❄️', speedometer: '⛽', navigate: '📡',
  'shield-checkmark': '🦺', 'color-palette': '🎨', 'git-branch': '⛵', sparkles: '🧼', 'checkmark-circle': '📋', search: '🔍',
  fish: '🐟', sync: '🔄', construct: '🔧', build: '🛠️', hammer: '🔨', cube: '📦', thermometer: '🌡️', 'battery-charging': '🔋',
  radio: '📻', key: '🔑', brush: '🖌️', flame: '🔥', leaf: '🍃', medkit: '🧰',
}

export function MaintTradeIcon({ icon, size = 16, className, color }: { icon?: string; size?: number; className?: string; color?: string }) {
  const Icon = (icon && MAINT_TRADE_ICONS[icon]) || Wrench
  return <Icon size={size} className={className} color={color} />
}

const builtIn = (key: string, nameEn: string, nameAr: string, shortEn: string, shortAr: string, icon: string, tint: string, sortOrder: number): MaintenanceTradeEntry =>
  ({ key, nameEn, nameAr, shortEn, shortAr, icon, tint, sortOrder, isActive: true, builtIn: true, isDefault: true, provider: null })

/** The seventeen built-ins, as the server seeds them — used before the list loads or when it cannot. */
export const BUILT_IN_MAINT_TRADES: MaintenanceTradeEntry[] = [
  builtIn('engine', 'Engine & Propulsion', 'المحركات ونظام الدفع', 'Engines', 'المحركات', 'settings', '#C2410C', 0),
  builtIn('electrical', 'Electrical & Lithium Systems', 'الأنظمة الكهربائية وأنظمة الليثيوم', 'Electrical', 'الكهرباء', 'flash', '#A16207', 1),
  builtIn('safety', 'Safety Equipment', 'معدات السلامة', 'Safety', 'السلامة', 'shield-checkmark', '#15803D', 2),
  builtIn('hull', 'Hull & Gelcoat Refit', 'إصلاح الهيكل والطلاء الجلّي', 'Hull', 'الهيكل', 'boat', '#1D4ED8', 3),
  builtIn('plumbing', 'Plumbing, Heads & Watermakers', 'السباكة والمراحيض وأجهزة تحلية المياه', 'Plumbing', 'السباكة', 'water', '#0E7490', 4),
  builtIn('hvac', 'Marine HVAC & Climate Control', 'التكييف والتحكم بالمناخ البحري', 'HVAC', 'التكييف', 'snow', '#06B6D4', 5),
  builtIn('steering', 'Hydraulics & Steering Systems', 'الأنظمة الهيدروليكية والتوجيه', 'Steering', 'التوجيه', 'compass', '#6D28D9', 6),
  builtIn('fuel', 'Fuel System', 'نظام الوقود', 'Fuel', 'الوقود', 'speedometer', '#B45309', 7),
  builtIn('navigation', 'Marine Electronics & Radar', 'الإلكترونيات البحرية والرادار', 'Electronics', 'الإلكترونيات', 'navigate', '#0369A1', 8),
  builtIn('paint', 'Paint & Varnish', 'الطلاء والورنيش', 'Paint', 'الطلاء', 'color-palette', '#BE185D', 9),
  builtIn('rigging', 'Rigging & Sail Maintenance', 'تجهيزات القارب وصيانة الأشرعة', 'Rigging', 'التجهيزات', 'git-branch', '#4338CA', 10),
  builtIn('cleaning', 'Cleaning & Detailing', 'التنظيف والتلميع', 'Cleaning', 'التنظيف', 'sparkles', '#0F766E', 11),
  builtIn('inspection', 'Inspection & Compliance', 'الفحص والامتثال', 'Inspection', 'الفحص', 'checkmark-circle', '#047857', 12),
  builtIn('survey', 'Diagnostic Survey', 'المعاينة التشخيصية', 'Survey', 'المعاينة', 'search', '#F43F5E', 13),
  builtIn('antifouling', 'Underwater Antifouling & Zincs', 'مكافحة الحشف وقطع الزنك تحت الماء', 'Antifouling', 'مكافحة الحشف', 'fish', '#0284C7', 14),
  builtIn('propeller', 'Propeller & Drive Alignment', 'محاذاة المروحة ونظام الدفع', 'Propeller', 'المروحة', 'sync', '#EC4899', 15),
  builtIn('other', 'General Maintenance', 'صيانة عامة', 'General', 'عام', 'construct', '#475569', 16),
]

// ── The admin's main list: localStorage first, then the network ──
//
// `GET /maintenance-portal/trades` returns only the main list (switched-off
// trades included). A copy is kept in localStorage and shown at once on the
// next load, then refreshed in the background once per page load
// (stale-while-revalidate). Workshops' own trades are not in it; they come
// from the workshop's `/shop/trades` payload or are fetched by key (below).

const STORAGE_KEY = 'boatpro.maintTrades.v1'

function readStored(): MaintenanceTradeEntry[] | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { trades?: MaintenanceTradeEntry[] }
    return Array.isArray(parsed?.trades) && parsed.trades.length ? parsed.trades : null
  } catch {
    return null
  }
}

function writeStored(list: MaintenanceTradeEntry[]) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ savedAt: Date.now(), trades: list }))
  } catch { /* storage full or disabled: the in-memory copy still works */ }
}

/** The main list. Seeded from localStorage, so it may be stale until `revalidated`. */
let mainCache: MaintenanceTradeEntry[] | null = readStored()
let revalidated = false
let inflight: Promise<MaintenanceTradeEntry[]> | null = null
/** Custom (workshop) trades by key, from shop payloads and `?keys=` lookups. */
const customCache = new Map<string, MaintenanceTradeEntry>()
const listeners = new Set<(list: MaintenanceTradeEntry[]) => void>()

/** Main and known custom trades together, for lookups and the hook. */
function everything(): MaintenanceTradeEntry[] {
  const main = mainCache ?? []
  const mainKeys = new Set(main.map((t) => t.key))
  return [...main, ...[...customCache.values()].filter((t) => !mainKeys.has(t.key))]
}

function notify() {
  const list = everything()
  listeners.forEach((l) => l(list))
}

function fetchMain(): Promise<MaintenanceTradeEntry[]> {
  if (inflight) return inflight
  inflight = maintenanceTradeApi
    .list()
    .then((res) => {
      const list = res.data?.trades?.length ? res.data.trades : BUILT_IN_MAINT_TRADES
      revalidated = true
      setMaintTrades(list)
      return list
    })
    // Before the backend that serves trades is deployed, or offline: the
    // stored copy or the built-ins, and callers fall back to the old
    // constants for anything else.
    .catch(() => mainCache ?? BUILT_IN_MAINT_TRADES)
    .finally(() => { inflight = null })
  return inflight
}

/**
 * The main list. A stored copy answers at once and is refreshed in the
 * background (once per page load); `force` waits for the network.
 */
export function loadMaintTrades(force = false): Promise<MaintenanceTradeEntry[]> {
  if (force) { revalidated = false; inflight = null; return fetchMain() }
  if (mainCache) {
    if (!revalidated) void fetchMain()
    return Promise.resolve(mainCache)
  }
  return fetchMain()
}

/** Replace the main list (custom trades are kept), store it, and tell every mounted screen. */
export function setMaintTrades(list: MaintenanceTradeEntry[]) {
  const main = list.filter((t) => !t.provider)
  for (const t of list) if (t.provider) customCache.set(t.key, t)
  // A promoted trade is main now: drop its custom copy.
  for (const t of main) customCache.delete(t.key)
  mainCache = main
  writeStored(main)
  notify()
}

/** Merge trades a screen already has (a shop payload) so their names resolve everywhere. */
export function mergeMaintTrades(extra: MaintenanceTradeEntry[]) {
  if (!extra.length) return
  const mainByKey = new Map((mainCache ?? []).map((t) => [t.key, t]))
  let changed = false
  let mainChanged = false
  const same = (a: MaintenanceTradeEntry | undefined, b: MaintenanceTradeEntry) =>
    !!a && a.nameEn === b.nameEn && a.nameAr === b.nameAr && a.icon === b.icon && a.tint === b.tint && a.isActive === b.isActive && a.provider === b.provider
  for (const t of extra) {
    if (t.provider) {
      if (!same(customCache.get(t.key), t)) { customCache.set(t.key, t); changed = true }
    } else if (!same(mainByKey.get(t.key), t)) {
      mainByKey.set(t.key, t); customCache.delete(t.key); mainChanged = true
    }
  }
  if (mainChanged) { mainCache = [...mainByKey.values()]; writeStored(mainCache) }
  if (changed || mainChanged) notify()
}

// Custom keys met while rendering (a job booked against another trade, say)
// are fetched in one batch with `?keys=`, and each key is asked for once.
const requestedKeys = new Set<string>()
let pendingKeys: string[] = []
let batchTimer: ReturnType<typeof setTimeout> | null = null

function flushKeyBatch() {
  batchTimer = null
  const keys = pendingKeys.splice(0, pendingKeys.length)
  for (let i = 0; i < keys.length; i += 100) {
    const chunk = keys.slice(i, i + 100)
    maintenanceTradeApi
      .list({ keys: chunk.join(',') })
      .then((res) => mergeMaintTrades(res.data?.trades ?? []))
      .catch(() => { /* the key keeps its fallback name */ })
  }
}

/** Ask the server for trades by key (custom ones are not in the main list). Batched; each key once. */
export function requestMaintTradeKeys(keys: string[]) {
  for (const key of keys) {
    if (!key || requestedKeys.has(key) || customCache.has(key) || mainCache?.some((t) => t.key === key)) continue
    requestedKeys.add(key)
    pendingKeys.push(key)
  }
  if (pendingKeys.length && !batchTimer) batchTimer = setTimeout(flushKeyBatch, 30)
}

/**
 * The server's entry for a key, if known. Synchronous, for render-time
 * lookups. An unknown custom key (`c_…`) is fetched in the background, and
 * screens using `useMaintTrades` re-render when it arrives.
 */
export function cachedMaintTrade(key: string | undefined | null): MaintenanceTradeEntry | undefined {
  if (!key) return undefined
  const hit = mainCache?.find((t) => t.key === key) ?? customCache.get(key)
  if (!hit && key.startsWith('c_')) requestMaintTradeKeys([key])
  return hit
}

/**
 * Every trade known here (the main list, plus the custom trades this screen
 * has met), in the admin's order. Subscribing re-renders the screen when the
 * list arrives or refreshes, so names looked up through `catByKey` update too.
 */
export function useMaintTrades() {
  const [all, setAll] = useState<MaintenanceTradeEntry[]>(() => (mainCache ? everything() : BUILT_IN_MAINT_TRADES))
  const [loading, setLoading] = useState(!mainCache)
  useEffect(() => {
    let alive = true
    const onChange = (list: MaintenanceTradeEntry[]) => { if (alive) setAll(list) }
    listeners.add(onChange)
    loadMaintTrades().then(() => { if (alive) { setAll(everything()); setLoading(false) } })
    return () => { alive = false; listeners.delete(onChange) }
  }, [])
  const reload = useCallback(() => loadMaintTrades(true), [])
  const sorted = sortTrades(all)
  return { all: sorted, active: sorted.filter((t) => t.isActive), loading, reload }
}

export function sortTrades<T extends MaintenanceTradeEntry>(list: T[]): T[] {
  return [...list].sort((a, b) => a.sortOrder - b.sortOrder || a.nameEn.localeCompare(b.nameEn))
}

/** The trade for a key, falling back to a neutral one named after the key. */
export function maintTradeOf(key: string, list?: MaintenanceTradeEntry[]): MaintenanceTradeEntry {
  return (
    list?.find((t) => t.key === key) ??
    cachedMaintTrade(key) ??
    BUILT_IN_MAINT_TRADES.find((t) => t.key === key) ?? {
      key,
      nameEn: key.replace(/^c_[a-z0-9]{6}_?/, '').replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()) || key,
      nameAr: '',
      icon: 'construct',
      tint: '#475569',
      sortOrder: 9999,
      isActive: false,
      builtIn: false,
      isDefault: false,
      provider: null,
    }
  )
}

/** The name in the portal's language (the other one when a custom trade has only one). `short` for chips. */
export function maintTradeName(t: Pick<MaintenanceTradeEntry, 'nameEn' | 'nameAr' | 'shortEn' | 'shortAr'>, short = false): string {
  const ar = isPortalArabic()
  if (short) {
    const s = ar ? t.shortAr || t.nameAr : t.shortEn || t.nameEn
    if (s) return s
  }
  return (ar ? t.nameAr || t.nameEn : t.nameEn || t.nameAr) || ''
}

/** A small filled badge: icon and name, in the trade's colour. */
export function MaintTradeBadge({ trade, short = false, className = '' }: { trade: MaintenanceTradeEntry; short?: boolean; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold ${className}`}
      style={{ backgroundColor: `${trade.tint}1A`, color: trade.tint }}
    >
      <MaintTradeIcon icon={trade.icon} size={12} />
      <bdi>{maintTradeName(trade, short)}</bdi>
    </span>
  )
}

/** A row of the fixed trade icons to pick from. */
export function MaintTradeIconPicker({ value, onChange, tint = '#7C3AED', size = 'md' }: {
  value: string; onChange: (icon: string) => void; tint?: string; size?: 'sm' | 'md'
}) {
  const box = size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-10 w-10 rounded-xl'
  return (
    <div className="flex flex-wrap gap-1.5">
      {MAINT_TRADE_ICON_NAMES.map((name) => (
        <button key={name} type="button" onClick={() => onChange(name)} aria-label={name} aria-pressed={value === name}
          className={`grid ${box} place-items-center border transition ${value === name ? 'border-transparent' : 'border-slate-200 text-slate-500 hover:border-slate-300 dark:border-slate-700'}`}
          style={value === name ? { backgroundColor: `${tint}1A`, color: tint, boxShadow: `0 0 0 2px ${tint}` } : undefined}>
          <MaintTradeIcon icon={name} size={size === 'sm' ? 15 : 18} />
        </button>
      ))}
    </div>
  )
}

// ── The signed-in workshop's own list ──

let shopCache: ShopTradesPayload | null = null
let shopInflight: Promise<ShopTradesPayload | null> | null = null
const shopListeners = new Set<(p: ShopTradesPayload | null) => void>()

/** Store a fresh shop payload (after any edit) and tell every mounted screen. */
export function setShopTrades(p: ShopTradesPayload | null) {
  shopCache = p
  if (p) mergeMaintTrades([...p.main, ...p.custom])
  shopListeners.forEach((l) => l(p))
}

export function loadShopTrades(force = false): Promise<ShopTradesPayload | null> {
  if (shopCache && !force) return Promise.resolve(shopCache)
  if (shopInflight && !force) return shopInflight
  shopInflight = maintenanceTradeApi
    .shop()
    .then((res) => { setShopTrades(res.data); return res.data })
    .finally(() => { shopInflight = null })
  return shopInflight
}

/**
 * The trades a workshop may pick for a role or a menu item: the ones on its
 * list, resolved to full entries in its order. `failed` means the list could
 * not be loaded (backend not deployed, offline) and callers should fall back
 * to the old constants.
 */
export function useShopTradeOptions() {
  const [payload, setPayload] = useState<ShopTradesPayload | null>(shopCache)
  const [failed, setFailed] = useState(false)
  const [loading, setLoading] = useState(!shopCache)
  useEffect(() => {
    let alive = true
    const onChange = (p: ShopTradesPayload | null) => { if (alive) setPayload(p) }
    shopListeners.add(onChange)
    loadShopTrades()
      .then((p) => { if (alive) { setPayload(p); setFailed(!p) } })
      .catch(() => { if (alive) setFailed(true) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false; shopListeners.delete(onChange) }
  }, [])
  const options = payload ? offeredTrades(payload) : []
  return { payload, options, loading, failed: failed || (!loading && !payload) }
}

/**
 * Trade keys for a picker on a workshop screen: the active trades on its list,
 * or `fallback` (the old fixed list) when that cannot be loaded. `current` is
 * kept as an option so editing an older record never silently changes it.
 */
export function useShopTradeKeys(fallback: string[], current?: string): string[] {
  const { payload, options, failed } = useShopTradeOptions()
  const keys = failed || !payload ? fallback : options.filter((t) => t.isActive).map((t) => t.key)
  const list = keys.length ? keys : fallback
  return current && !list.includes(current) ? [...list, current] : list
}

/** The shop's listed keys as entries (main and active custom ones), in its order. */
export function offeredTrades(p: ShopTradesPayload): MaintenanceTradeEntry[] {
  const pool = [...p.main, ...p.custom]
  return p.offered
    .map((k) => pool.find((t) => t.key === k) ?? cachedMaintTrade(k))
    .filter((t): t is MaintenanceTradeEntry => !!t)
}
