import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { AlertTriangle, Ban, Check, Eye, Rocket, Sparkles, Type } from 'lucide-react'
import { AdminHeader } from '../adminUi'
import { PageWrap } from './_shared'
import { Spinner, toast } from '../../ui'
import { translatePortalText, translatePortalTemplate, formatPortalDate } from '../../i18n/runtime'
import { confirm } from '../../async'
import { errorMessage } from '../../async/errors'
import { useAdminPermissions } from '../adminAccess'
import { launchModeApi, type ApiLaunchMode } from '../../api'
import { BilingualNote } from '../../components/BilingualNote'
import { useBilingualPair, type BilingualFieldState } from '../../hooks/useBilingualPair'

// ══════════ LAUNCH MODE ══════════
//
// Pre-launch "Coming soon" mode for the customer app. While it is on, customers
// can browse but not book or pay: every listing carries a Coming soon badge, a
// banner runs across the app, and the server refuses customer bookings and
// payments too (COMING_SOON), so an old app version cannot get through. The
// provider app and this portal keep working, so providers can list before
// launch. The app reads the switch at start and when brought back to the
// foreground — no deploy, no app update.

const BANNER_MAX = 160

const SEES = [
  'A "Coming soon" badge on every boat and trip',
  'A banner across the top of the app',
  'Book and pay buttons replaced by a disabled "Coming soon" state',
  'The demo showcase of sample boats, trips and promo cards, if switched on',
]

const OPEN = [
  'Browsing boats, trips, marinas and services',
  'Sign-up and sign-in',
  'Favourites',
  'The provider app and this web portal',
  'Providers adding and editing their listings',
]

const BLOCKED = [
  'Trip and boat bookings',
  'Berth, fuel and maintenance bookings by customers',
  'Card and Tamara checkout',
  'Refused by the server too, so older app versions cannot get through',
]

type Saving = null | 'enabled' | 'showDemo' | 'banner'

export function AdminLaunchMode() {
  const { can } = useAdminPermissions()
  const canManage = can('launch_mode:manage')
  const [data, setData] = useState<ApiLaunchMode | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState<Saving>(null)
  const [bannerEn, setBannerEn] = useState('')
  const [bannerAr, setBannerAr] = useState('')
  const bannerPair = useBilingualPair({ en: bannerEn, ar: bannerAr, setEn: setBannerEn, setAr: setBannerAr, kind: 'text' })

  const apply = (next: ApiLaunchMode) => {
    setData(next)
    setBannerEn(next.bannerEn ?? '')
    setBannerAr(next.bannerAr ?? '')
  }

  const load = () => {
    setLoadError(null)
    launchModeApi
      .adminGet()
      .then((res) => apply(res.data))
      .catch((err) => setLoadError(errorMessage(err)))
  }
  useEffect(load, [])

  const save = async (patch: Partial<Pick<ApiLaunchMode, 'enabled' | 'showDemo' | 'bannerEn' | 'bannerAr'>>, which: Exclude<Saving, null>, done: string) => {
    setSaving(which)
    try {
      const res = await launchModeApi.update(patch)
      setData((d) => ({ ...(d ?? ({} as ApiLaunchMode)), ...res.data }))
      if (which === 'banner') {
        setBannerEn(res.data.bannerEn ?? '')
        setBannerAr(res.data.bannerAr ?? '')
      }
      toast(translatePortalText(done))
      // Picks up "who changed it" quietly: the save already succeeded, and
      // `load()` would swap the page for a load error if this read failed.
      launchModeApi.adminGet().then((r) => setData(r.data)).catch(() => {})
    } catch (err) {
      toast(translatePortalTemplate('Could not save the change ({{error}}). Please try again.', { error: errorMessage(err) }), 'warn')
    } finally {
      setSaving(null)
    }
  }

  const setEnabled = async (next: boolean) => {
    if (!data || saving) return
    // Both directions change what every customer can do, so both ask first.
    // (confirm() translates its own copy.)
    const ok = await confirm(next
      ? {
          title: 'Turn on Coming soon mode?',
          body:
            'Customers will be able to browse the app, sign up and save favourites, but not book or pay. Every listing shows a "Coming soon" badge and a banner runs across the app. The server refuses customer bookings and payments too. Providers and this portal keep working normally.',
          confirmLabel: 'Turn on',
        }
      : {
          title: 'Turn off Coming soon mode?',
          body:
            'Bookings and payments open immediately for every customer. The badges, the banner and the demo showcase disappear the next time the app starts or is brought back to the foreground.',
          confirmLabel: 'Turn off',
        })
    if (!ok) return
    await save({ enabled: next }, 'enabled', next ? 'Coming soon mode is on — customers can browse but not book or pay' : 'Coming soon mode is off — bookings and payments are open')
  }

  const setShowDemo = (next: boolean) => {
    if (!data || saving || !data.enabled) return
    void save({ showDemo: next }, 'showDemo', next ? 'Demo showcase is on' : 'Demo showcase is off')
  }

  const saveBanner = () => {
    if (!data || saving) return
    void save({ bannerEn: bannerEn.trim(), bannerAr: bannerAr.trim() }, 'banner', 'Banner text saved')
  }

  if (loadError) {
    return (
      <PageWrap>
        <Header />
        <div className="card flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="text-sm text-rose-600">{translatePortalTemplate('Could not load launch mode ({{error}}). Please try again.', { error: loadError })}</p>
          <button className="btn-ghost" onClick={load}>{translatePortalText('Try again')}</button>
        </div>
      </PageWrap>
    )
  }
  if (!data) {
    return (
      <PageWrap>
        <Header />
        <div className="card flex items-center gap-3 p-6 text-sm text-slate-500"><Spinner /> {translatePortalText('Loading launch mode…')}</div>
      </PageWrap>
    )
  }

  const on = data.enabled
  const demo = data.showDemo
  const changedBy = data.updatedBy?.name || data.updatedBy?.email
  const bannerDirty = bannerEn.trim() !== (data.bannerEn ?? '').trim() || bannerAr.trim() !== (data.bannerAr ?? '').trim()
  const bannerTooLong = bannerEn.length > BANNER_MAX || bannerAr.length > BANNER_MAX

  return (
    <PageWrap>
      <Header />

      {on && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <p>
            <b>{translatePortalText('Coming soon mode is on.')}</b>{' '}
            {translatePortalText('Customers can browse the app but cannot book or pay. Providers and this portal work normally.')}
          </p>
        </div>
      )}

      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card p-5">
        {/* Main switch */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 basis-72 items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:ring-amber-900/50">
              <Rocket size={18} />
            </span>
            <div className="min-w-0">
              <p className="flex items-center gap-2 font-display text-[16px] font-extrabold text-deep-900">
                {translatePortalText('Coming soon mode')}
                {on
                  ? <span className="chip bg-amber-100 text-amber-800 ring-1 ring-amber-200">{translatePortalText('On')}</span>
                  : <span className="chip bg-slate-100 text-slate-600">{translatePortalText('Off')}</span>}
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-slate-600">
                {translatePortalText(
                  'For the run-up to launch. The customer app becomes browse-only: customers can look around, sign up and save favourites, but every booking, checkout and payment is switched off — in the app and on the server. Turn it off to open bookings and payments for everyone.',
                )}
              </p>
            </div>
          </div>

          <Switch
            on={on}
            label={translatePortalText('Coming soon mode')}
            busy={saving === 'enabled'}
            disabled={!!saving || !canManage}
            onClick={() => setEnabled(!on)}
          />
        </div>

        {/* Demo showcase */}
        <div className={`mt-5 flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200/70 p-4 ${on ? '' : 'opacity-60'}`}>
          <div className="flex min-w-0 flex-1 basis-72 items-start gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800">
              <Sparkles size={15} />
            </span>
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-[14px] font-bold text-deep-900">
                {translatePortalText('Show demo showcase')}
                {on && demo && <span className="chip bg-amber-100 text-amber-800 ring-1 ring-amber-200">{translatePortalText('On')}</span>}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                {translatePortalText(
                  'Also shows a sample catalogue of boats, trips and promo cards so the app does not look empty. The samples are built into the app and are never saved in the database.',
                )}
              </p>
              {!on && (
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  {translatePortalText('Only available while Coming soon mode is on.')}
                </p>
              )}
            </div>
          </div>
          <Switch
            on={on && demo}
            label={translatePortalText('Show demo showcase')}
            busy={saving === 'showDemo'}
            disabled={!on || !!saving || !canManage}
            onClick={() => setShowDemo(!demo)}
          />
        </div>

        {/* Banner text */}
        <div className="mt-4 rounded-xl border border-slate-200/70 p-4">
          <p className="flex items-center gap-2 text-[14px] font-bold text-deep-900">
            <Type size={15} className="text-slate-400" />
            {translatePortalText('Banner text')}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {translatePortalText('An optional line shown at the top of the customer app while Coming soon mode is on. Leave it blank to use the app\'s default text.')}
          </p>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <BannerField
              label={translatePortalText('English')}
              value={bannerEn}
              onChange={setBannerEn}
              bilingual={bannerPair.en}
              disabled={!canManage || saving === 'banner'}
              placeholder={translatePortalText('e.g. BoatPro is launching soon — bookings open shortly')}
            />
            <BannerField
              label={translatePortalText('Arabic')}
              value={bannerAr}
              onChange={setBannerAr}
              bilingual={bannerPair.ar}
              disabled={!canManage || saving === 'banner'}
              placeholder="مثال: بوت برو قريبًا — يفتح الحجز قريبًا"
              rtl
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-end gap-3">
            {bannerTooLong && (
              <p className="text-xs text-rose-600">{translatePortalTemplate('Each line can be at most {{count}} characters.', { count: BANNER_MAX })}</p>
            )}
            <button
              type="button"
              className="btn-primary"
              disabled={!canManage || !bannerDirty || bannerTooLong || !!saving}
              onClick={saveBanner}
            >
              {saving === 'banner' ? <Spinner size={14} /> : null} {translatePortalText('Save banner')}
            </button>
          </div>
        </div>

        {/* What it does */}
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <InfoList title={translatePortalText('What customers see')} items={SEES} icon={<Eye size={13} className="mt-0.5 shrink-0 text-amber-500" />} />
          <InfoList title={translatePortalText('What stays open')} items={OPEN} icon={<Check size={13} className="mt-0.5 shrink-0 text-emerald-500" />} />
          <InfoList title={translatePortalText('What is blocked')} items={BLOCKED} icon={<Ban size={13} className="mt-0.5 shrink-0 text-rose-500" />} />
        </div>

        <p className="mt-4 text-[11px] text-slate-400">
          {translatePortalText('The customer app picks up a change the next time it starts or is brought back to the foreground — no deploy or app update needed.')}
          {data.updatedAt && <> {changedBy
            ? translatePortalTemplate('Last changed {{date}} by {{name}}.', { date: formatPortalDate(new Date(data.updatedAt), { dateStyle: 'medium', timeStyle: 'short' }), name: changedBy })
            : translatePortalTemplate('Last changed {{date}}.', { date: formatPortalDate(new Date(data.updatedAt), { dateStyle: 'medium', timeStyle: 'short' }) })}</>}
        </p>
      </motion.div>
    </PageWrap>
  )
}

function Switch({ on, label, busy, disabled, onClick }: { on: boolean; label: string; busy: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${on ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-600'}`}
    >
      <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-6 rtl:-translate-x-6' : 'translate-x-1 rtl:-translate-x-1'}`} />
      {busy && <span className="absolute -end-7"><Spinner size={14} /></span>}
    </button>
  )
}

function BannerField({ label, value, onChange, disabled, placeholder, rtl, bilingual }: {
  label: string; value: string; onChange: (v: string) => void; disabled: boolean; placeholder: string; rtl?: boolean
  bilingual?: BilingualFieldState
}) {
  const over = value.length > BANNER_MAX
  return (
    <label className="block">
      <span className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-600">
        <span>{label}</span>
        <span className={over ? 'text-rose-600' : 'text-slate-400'}>{value.length}/{BANNER_MAX}</span>
      </span>
      <input
        className="input w-full"
        dir={rtl ? 'rtl' : 'ltr'}
        lang={rtl ? 'ar' : 'en'}
        value={value}
        maxLength={BANNER_MAX}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onBlur={bilingual?.onBlur}
      />
      <BilingualNote field={bilingual} />
    </label>
  )
}

function InfoList({ title, items, icon }: { title: string; items: string[]; icon: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200/70 p-4">
      <p className="mb-2 text-[10px] font-extrabold uppercase tracking-[0.2em] text-slate-400">{title}</p>
      <ul className="space-y-1 text-xs text-slate-600">
        {items.map((f) => <li key={f} className="flex items-start gap-1.5">{icon}{translatePortalText(f)}</li>)}
      </ul>
    </div>
  )
}

function Header() {
  return (
    <AdminHeader
      title={translatePortalText('Launch Mode')}
      sub={translatePortalText('Run the customer app in "Coming soon" mode before launch')}
      icon={<Rocket className="text-amber-500" />}
    />
  )
}
