import { useEffect, useState } from 'react'
import { get, type Ok } from '../api'
import { isPortalArabic } from '../i18n/runtime'

// ══════════ FUEL TYPES ══════════
//
// One admin-managed list for what a boat's engine runs on and what a station
// sells (`fuelTypes` on GET /content/taxonomy). `gasoline` is the key; `petrol`,
// which boats were saved with, is one of its aliases — so every screen resolves
// a stored value through `resolveFuelType` instead of matching the key alone,
// or a boat saved as `petrol` (or `gasoline`) shows a blank fuel.

export interface FuelTypeEntry {
  key: string
  labelEn: string
  labelAr: string
  /** A station can stock it (hybrid and "none" describe an engine only). */
  sellable: boolean
  /** Other fuels an engine on this one may also take. */
  fills: string[]
  /** Normalised spellings that mean this entry (`petrol` for gasoline). */
  aliases: string[]
}

const entry = (key: string, labelEn: string, labelAr: string, sellable: boolean, fills: string[], aliases: string[]): FuelTypeEntry =>
  ({ key, labelEn, labelAr, sellable, fills, aliases })

/** The built-ins as the server ships them — used until the list loads, or when it cannot. */
export const BUILT_IN_FUEL_TYPES: FuelTypeEntry[] = [
  entry('gasoline', 'Gasoline (petrol)', 'بنزين', true, ['premium_gasoline'], ['petrol', 'benzine', 'unleaded', 'gasoline91', 'petrol91']),
  entry('premium_gasoline', 'Premium gasoline', 'بنزين ممتاز', true, [], ['premium', 'super95', 'gasoline95', 'petrol95']),
  entry('diesel', 'Diesel', 'ديزل', true, [], ['mgo', 'mdo', 'marinediesel', 'gasoil']),
  entry('jet_fuel', 'Jet fuel', 'وقود نفاث', true, [], ['jeta1', 'kerosene']),
  entry('electric', 'Electric', 'كهرباء', true, [], ['ev', 'evcharging', 'electricity']),
  entry('lpg', 'LPG', 'غاز مسال', true, [], ['autogas', 'propane']),
  entry('hybrid', 'Hybrid', 'هجين', false, ['gasoline', 'premium_gasoline', 'diesel'], []),
  entry('none', 'None', 'لا يوجد', false, [], []),
]

/** The comparison form the server uses for aliases: lower case, letters and digits only. */
export function normalizeFuelTerm(value: string): string {
  return value.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9؀-ۿ]+/g, '')
}

/** The list entry a stored value means — its key, an alias, or a spelling of the key. */
export function resolveFuelType(list: readonly FuelTypeEntry[], value: string | null | undefined): FuelTypeEntry | undefined {
  if (!value) return undefined
  const raw = value.trim().toLowerCase()
  const exact = list.find((f) => f.key === raw)
  if (exact) return exact
  const n = normalizeFuelTerm(raw)
  if (!n) return undefined
  return list.find((f) => f.aliases.includes(n) || normalizeFuelTerm(f.key) === n)
}

/** Display name for a stored value; an unknown key de-snaked rather than blank. */
export function fuelTypeName(list: readonly FuelTypeEntry[], value: string | null | undefined, arabic = isPortalArabic()): string {
  if (!value) return ''
  const hit = resolveFuelType(list, value)
  if (hit) return arabic && hit.labelAr ? hit.labelAr : hit.labelEn
  const words = value.replace(/[_-]+/g, ' ').trim()
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : ''
}

let cached: FuelTypeEntry[] | null = null
let inflight: Promise<FuelTypeEntry[]> | null = null

function loadFuelTypes(): Promise<FuelTypeEntry[]> {
  if (cached) return Promise.resolve(cached)
  if (!inflight) {
    inflight = get<Ok<{ fuelTypes?: FuelTypeEntry[] }>>('/content/taxonomy')
      .then((res) => {
        const list = res?.data?.fuelTypes
        cached = Array.isArray(list) && list.length
          ? list.map((f) => ({ ...f, fills: f.fills ?? [], aliases: f.aliases ?? [] }))
          : BUILT_IN_FUEL_TYPES
        return cached
      })
      .catch(() => BUILT_IN_FUEL_TYPES)
      .finally(() => { inflight = null })
  }
  return inflight
}

/** The shared fuel list: the built-ins at once, then the server's list (cached for the session). */
export function useFuelTypes(): FuelTypeEntry[] {
  const [list, setList] = useState<FuelTypeEntry[]>(cached ?? BUILT_IN_FUEL_TYPES)
  useEffect(() => {
    let live = true
    void loadFuelTypes().then((next) => { if (live) setList(next) })
    return () => { live = false }
  }, [])
  return list
}
