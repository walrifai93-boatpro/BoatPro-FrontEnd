import React from 'react'
import { Anchor, Fuel, Sailboat, Wrench } from 'lucide-react'
import { AIMG, type ABooking, type Provider } from '../adminData'
import { isPortalArabic } from '../../i18n/runtime'

// Keep route configuration outside the large provider screens. The app shell
// needs these labels before it needs any of the Admin panels.
export interface DomainCfg {
  kind: Provider['kind']
  slug: string
  name: string
  provPlural: string
  icon: React.ReactNode
  hero: string
  bookingKind: ABooking['kind']
  listLabel: string
  listSub: string
  /** The bookings page's title — the sidebar's own name for it. */
  bookingsLabel: string
}

export const CFGS: Record<string, DomainCfg> = {
  boat: { kind: 'Boat', slug: 'boat', name: 'Boat', provPlural: 'Boat Providers', icon: <Sailboat className="text-emerald-500" />, hero: AIMG.yacht, bookingKind: 'Boat rental', listLabel: 'Boat Listings', listSub: 'Boats offered by rental providers, their trips, and whether customers can see them', bookingsLabel: 'Boat Bookings' },
  marina: { kind: 'Marina', slug: 'marina', name: 'Marina', provPlural: 'Marina Providers', icon: <Anchor className="text-emerald-500" />, hero: AIMG.marina, bookingKind: 'Berth', listLabel: 'Marinas & Berths', listSub: 'Marinas run by marina providers, their berths, and whether customers can see them', bookingsLabel: 'Berth Bookings' },
  fuel: { kind: 'Fuel', slug: 'fuel', name: 'Fuel', provPlural: 'Fuel Providers', icon: <Fuel className="text-emerald-500" />, hero: AIMG.fuel, bookingKind: 'Fuel', listLabel: 'Fuel Stations', listSub: 'Fuel stations run by fuel providers, how much fuel they have and their prices', bookingsLabel: 'Fuel Orders' },
  maintenance: { kind: 'Maintenance', slug: 'maintenance', name: 'Maintenance', provPlural: 'Maintenance Providers', icon: <Wrench className="text-emerald-500" />, hero: AIMG.workshop, bookingKind: 'Maintenance', listLabel: 'Service Catalog', listSub: 'Services offered by maintenance workshops, their prices and how long each job takes', bookingsLabel: 'Work Orders' },
}

/** The sector's name inside a sentence: "boat" in English, "القوارب" in Arabic (the bare catalogue word reads "قارب"). */
const SECTOR_AR: Record<string, string> = { boat: 'القوارب', marina: 'المراسي', fuel: 'الوقود', maintenance: 'الصيانة' }
export const verticalWord = (cfg: DomainCfg): string =>
  (isPortalArabic() && SECTOR_AR[cfg.slug]) || cfg.name.toLowerCase()
