import { useCallback, useEffect, useState } from 'react'
import {
  Box, Car, Construction, Gauge, Hammer, Navigation, Palette, Settings, ShieldCheck, Ship, Snowflake,
  Sparkles, Store, Waves, Wrench, Zap, type LucideIcon,
} from 'lucide-react'
import { maintenanceCategoryApi, type MaintenanceCategory, type MaintenanceCategoryField } from '../api'
import { isPortalArabic, translatePortalText as translateCategoryCopy } from '../i18n/runtime'

// ══════════ MAINTENANCE CATEGORIES ══════════
//
// "Normal maintenance", "Boat ramp" and whatever the admin adds next. They
// used to be two string literals typed into every screen; they are now rows
// the admin manages (Admin → Maintenance → Service Categories), each with its
// own plans, add-ons, menu and workers. Every portal screen reads them from
// here, so a category the admin adds shows up in registration, the vendor
// console and the admin filters without a release.

/** The categories a shop has before any are loaded — the two that always exist. */
export const BUILT_IN_MAINT_CATEGORIES: MaintenanceCategory[] = [
  {
    key: 'maintenance', nameEn: 'Normal maintenance', nameAr: 'صيانة عادية', shortEn: 'Maintenance', shortAr: 'صيانة',
    descriptionEn: 'Repairs, servicing and inspections — the trades your technicians hold.',
    descriptionAr: 'إصلاح وصيانة وفحص — التخصصات التي يمتلكها فنيوك.',
    icon: 'construct', tint: '#0369A1', sortOrder: 0, isActive: true, builtIn: true,
    features: { trades: true, workers: true, slots: true }, fields: [],
  },
  {
    key: 'boat_ramp', nameEn: "Boat's ramp", nameAr: 'منزلق القوارب', shortEn: 'Boat ramp', shortAr: 'منزلق القوارب',
    descriptionEn: 'Launching and retrieving boats to and from the water by trailer.',
    descriptionAr: 'إنزال القوارب إلى الماء وإخراجها منها بواسطة المقطورة.',
    icon: 'boat', tint: '#0F766E', sortOrder: 1, isActive: true, builtIn: true,
    features: { trades: false, workers: true, slots: true }, fields: [],
  },
]

export const DEFAULT_MAINT_CATEGORY = 'maintenance'

/**
 * The icons an admin can pick, keyed by the Ionicons name the app draws.
 * Mirrors MAINTENANCE_CATEGORY_ICONS on the server.
 */
export const MAINT_CATEGORY_ICONS: Record<string, LucideIcon> = {
  construct: Wrench, boat: Ship, water: Waves, car: Car, build: Construction, hammer: Hammer,
  sparkles: Sparkles, 'color-palette': Palette, flash: Zap, settings: Settings, 'shield-checkmark': ShieldCheck,
  snow: Snowflake, speedometer: Gauge, navigate: Navigation, cube: Box, storefront: Store,
}

export function MaintCategoryIcon({ icon, size = 16, className, color }: { icon?: string; size?: number; className?: string; color?: string }) {
  const Icon = (icon && MAINT_CATEGORY_ICONS[icon]) || Wrench
  return <Icon size={size} className={className} color={color} />
}

// One request for the whole portal session: every screen that shows a
// category asks, and the list changes only when an admin edits it.
let cache: MaintenanceCategory[] | null = null
let inflight: Promise<MaintenanceCategory[]> | null = null
const listeners = new Set<(list: MaintenanceCategory[]) => void>()

export function loadMaintCategories(force = false): Promise<MaintenanceCategory[]> {
  if (cache && !force) return Promise.resolve(cache)
  if (inflight && !force) return inflight
  inflight = maintenanceCategoryApi
    .list()
    .then((res) => {
      const list = res.data?.categories?.length ? res.data.categories : BUILT_IN_MAINT_CATEGORIES
      cache = list
      listeners.forEach((l) => l(list))
      return list
    })
    // Before the backend that serves categories is deployed, or offline: the
    // two built-ins, so nothing that offers a choice is left with none.
    .catch(() => cache ?? BUILT_IN_MAINT_CATEGORIES)
    .finally(() => { inflight = null })
  return inflight
}

/** Tell every mounted screen the list changed (after an admin edit). */
export function setMaintCategories(list: MaintenanceCategory[]) {
  cache = list
  listeners.forEach((l) => l(list))
}

/**
 * Every category, in the admin's order. `active` is what a new choice or a
 * filter offers; `all` is for naming whatever a shop already has.
 */
export function useMaintCategories() {
  const [all, setAll] = useState<MaintenanceCategory[]>(cache ?? BUILT_IN_MAINT_CATEGORIES)
  const [loading, setLoading] = useState(!cache)
  useEffect(() => {
    let alive = true
    const onChange = (list: MaintenanceCategory[]) => { if (alive) setAll(list) }
    listeners.add(onChange)
    loadMaintCategories().then((list) => { if (alive) { setAll(list); setLoading(false) } })
    return () => { alive = false; listeners.delete(onChange) }
  }, [])
  const reload = useCallback(() => loadMaintCategories(true), [])
  const sorted = [...all].sort((a, b) => a.sortOrder - b.sortOrder || a.nameEn.localeCompare(b.nameEn))
  return { all: sorted, active: sorted.filter((c) => c.isActive), loading, reload }
}

/** The category for a key, falling back to a neutral one named after the key. */
export function maintCategoryOf(key: string | undefined | null, list: MaintenanceCategory[]): MaintenanceCategory {
  const k = key || DEFAULT_MAINT_CATEGORY
  return (
    list.find((c) => c.key === k) ??
    BUILT_IN_MAINT_CATEGORIES.find((c) => c.key === k) ?? {
      ...BUILT_IN_MAINT_CATEGORIES[0],
      key: k,
      nameEn: k.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()),
      nameAr: k.replace(/_/g, ' '),
      shortEn: undefined,
      shortAr: undefined,
      builtIn: false,
    }
  )
}

/** The name in the portal's language. `short` for chips and badges. */
export function maintCategoryName(c: MaintenanceCategory, short = false): string {
  const ar = isPortalArabic()
  if (short) return (ar ? c.shortAr || c.nameAr : c.shortEn || c.nameEn) || c.nameEn
  return (ar ? c.nameAr : c.nameEn) || c.nameEn
}

export function maintCategoryBlurb(c: MaintenanceCategory): string {
  return (isPortalArabic() ? c.descriptionAr || c.descriptionEn : c.descriptionEn) || ''
}

export function maintFieldLabel(f: MaintenanceCategoryField): string {
  const label = (isPortalArabic() ? f.labelAr || f.labelEn : f.labelEn) || f.labelEn
  const unit = isPortalArabic() ? f.unitAr || f.unitEn : f.unitEn
  return unit ? `${label} (${unit})` : label
}

/** Every category a shop offers, primary first. A shop that predates the field is a workshop. */
export function shopCategoryKeys(shop?: { serviceType?: string | null; serviceTypes?: string[] | null } | null): string[] {
  const keys = [shop?.serviceType || DEFAULT_MAINT_CATEGORY, ...(shop?.serviceTypes ?? [])].filter(Boolean) as string[]
  return [...new Set(keys)]
}

/** A small filled badge: icon and short name, in the category's colour. */
export function MaintCategoryBadge({ category, className = '' }: { category: MaintenanceCategory; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold ${className}`}
      style={{ backgroundColor: `${category.tint}1A`, color: category.tint }}
    >
      <MaintCategoryIcon icon={category.icon} size={12} />
      {maintCategoryName(category, true)}
    </span>
  )
}

/**
 * Inputs for a category's extra details (a ramp's lanes, say), as the admin
 * defined them. `values` is that category's slice of `categoryDetails`.
 */
export function MaintCategoryFieldsEditor({
  category, values, onChange,
}: {
  category: MaintenanceCategory
  values: Record<string, string | number | boolean> | undefined
  onChange: (next: Record<string, string | number | boolean>) => void
}) {
  if (!category.fields.length) return null
  const set = (key: string, v: string | number | boolean | undefined) => {
    const next = { ...(values ?? {}) }
    if (v === undefined || v === '') delete next[key]
    else next[key] = v
    onChange(next)
  }
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {category.fields.map((f) => {
        const v = values?.[f.key]
        const label = (
          <span className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
            {maintFieldLabel(f)} {f.required && <span className="text-rose-500">*</span>}
          </span>
        )
        if (f.type === 'boolean') {
          return (
            <label key={f.key} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700">
              <input type="checkbox" checked={v === true} onChange={(e) => set(f.key, e.target.checked)} />
              <span className="font-semibold">{maintFieldLabel(f)}</span>
              {f.required && <span className="text-rose-500">*</span>}
            </label>
          )
        }
        return (
          <label key={f.key} className="block">
            {label}
            <input
              className="input"
              type={f.type === 'number' ? 'number' : 'text'}
              min={f.type === 'number' ? 0 : undefined}
              value={v === undefined ? '' : String(v)}
              onChange={(e) => set(f.key, f.type === 'number' ? (e.target.value === '' ? undefined : Number(e.target.value)) : e.target.value)}
            />
          </label>
        )
      })}
    </div>
  )
}

/**
 * Which maintenance category a plan or add-on is sold to: one of them, or all
 * (blank). For Packages & Pricing. A deactivated category stays listed while
 * it is the one selected, so editing an old plan does not silently move it.
 */
export function MaintPlanCategorySelect({ value, onChange }: { value: string; onChange: (key: string) => void }) {
  const { all, active } = useMaintCategories()
  const options = value && !active.some((c) => c.key === value) ? [...active, maintCategoryOf(value, all)] : active
  return (
    <div>
      <label className="label">{translateCategoryCopy('Sold to')}</label>
      <select className="input font-bold" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{translateCategoryCopy('Every maintenance category')}</option>
        {options.map((c) => (
          <option key={c.key} value={c.key}>{maintCategoryName(c)}{c.isActive ? '' : ` (${translateCategoryCopy('inactive')})`}</option>
        ))}
      </select>
      <p className="mt-1 text-[11px] text-slate-400">
        {translateCategoryCopy('Only vendors in this category see it. "Every category" is shown to all maintenance vendors.')}
      </p>
    </div>
  )
}
