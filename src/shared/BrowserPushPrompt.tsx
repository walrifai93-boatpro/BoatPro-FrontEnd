import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../auth'
import { translatePortalText } from '../i18n/runtime'
import {
  browserPushState,
  disableBrowserNotifications,
  enableBrowserNotifications,
  type BrowserPushState,
} from '../webPush'

/** When the card was last dismissed; it comes back after `REASK_MS`. */
const DISMISSED_KEY = 'bp.webpush.dismissedAt'
const REASK_MS = 14 * 24 * 60 * 60 * 1000

/**
 * @param active Only checked while true — the server key needs a session, so a
 *   check made on the login page is refused and would stick as "unavailable".
 */
function useBrowserPush(active = true) {
  const [state, setState] = useState<BrowserPushState | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!active) { setState(null); return }
    let alive = true
    browserPushState().then((s) => alive && setState(s)).catch(() => alive && setState('unsupported'))
    return () => { alive = false }
  }, [active])

  const enable = useCallback(async () => {
    setBusy(true)
    try { setState(await enableBrowserNotifications()) } catch { setState(await browserPushState().catch(() => 'off' as const)) } finally { setBusy(false) }
  }, [])

  const disable = useCallback(async () => {
    setBusy(true)
    try { await disableBrowserNotifications(); setState('off') } finally { setBusy(false) }
  }, [])

  return { state, busy, enable, disable }
}

/**
 * A one-time card, bottom corner, on every console: "Get notified even when
 * BoatPro is closed". Shown only while notifications are off and the browser
 * can do them; the browser's permission prompt appears only after a click.
 */
export function BrowserPushPrompt() {
  const { status } = useAuth()
  const { state, busy, enable } = useBrowserPush(status === 'authed')
  const [dismissed, setDismissed] = useState(() => {
    const at = Number(localStorage.getItem(DISMISSED_KEY) || 0)
    return at > 0 && Date.now() - at < REASK_MS
  })

  if (status !== 'authed' || state !== 'off' || dismissed) return null

  const dismiss = () => {
    localStorage.setItem(DISMISSED_KEY, String(Date.now()))
    setDismissed(true)
  }

  return (
    <div role="dialog" aria-live="polite"
      className="fixed bottom-4 end-4 z-[90] w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-slate-100 bg-white p-4 shadow-lift">
      <div className="flex gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ocean-50 text-lg">🔔</span>
        <div className="min-w-0">
          <p className="text-sm font-bold text-deep-800">{translatePortalText('Get notified even when BoatPro is closed')}</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {translatePortalText('New bookings, messages, payments and emergencies appear on this computer as they happen.')}
          </p>
          <div className="mt-3 flex gap-2">
            <button className="btn-primary !py-1.5 !px-3 text-xs disabled:opacity-50" disabled={busy} onClick={() => void enable()}>
              {translatePortalText('Turn on')}
            </button>
            <button className="btn-ghost !py-1.5 !px-3 text-xs" onClick={dismiss}>{translatePortalText('Not now')}</button>
          </div>
        </div>
      </div>
    </div>
  )
}

/** The on/off switch for this browser, for a notifications drawer or settings page. */
export function BrowserPushToggle() {
  const { state, busy, enable, disable } = useBrowserPush()
  if (state === null || state === 'unsupported' || state === 'unavailable') return null

  if (state === 'blocked') {
    return (
      <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700">
        {translatePortalText('Desktop notifications are blocked for this site. Allow them in your browser’s site settings to turn them on.')}
      </p>
    )
  }

  const on = state === 'on'
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2">
      <span className="text-xs font-semibold text-deep-800">{translatePortalText('Desktop notifications on this computer')}</span>
      <input type="checkbox" className="h-4 w-4 accent-ocean-500" checked={on} disabled={busy}
        onChange={() => void (on ? disable() : enable())} />
    </label>
  )
}
