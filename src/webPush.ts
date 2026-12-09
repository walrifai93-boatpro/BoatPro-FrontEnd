import { get, post, request } from './api'

/**
 * Browser (Web Push) notifications for the portal.
 *
 * The backend pushes every notification to the browsers a user has subscribed
 * (`/profile/web-push`), so an admin or a marina, fuel or maintenance desk gets
 * a desktop notification with the portal tab closed — the way the mobile apps
 * get a phone notification. `public/sw.js` shows it and opens the right page.
 *
 * Permission is only ever asked from a click (`enableBrowserNotifications`):
 * browsers penalise sites that prompt on load, and a refusal is permanent.
 */

export type BrowserPushState =
  /** This browser cannot do Web Push (old browser, http, iOS outside a home-screen app). */
  | 'unsupported'
  /** The server has no VAPID keys configured. */
  | 'unavailable'
  /** The user refused permission; only the browser's site settings can undo it. */
  | 'blocked'
  | 'off'
  | 'on'

const SW_URL = './sw.js'

export function browserPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

let keyPromise: Promise<string | null> | null = null
/** The server's VAPID public key, or null when Web Push is not configured there. */
function publicKey(): Promise<string | null> {
  keyPromise ??= get<{ data: { enabled: boolean; publicKey: string | null } }>('/profile/web-push/public-key', undefined, { silent: true })
    .then((r) => (r.data.enabled ? r.data.publicKey : null))
    .catch(() => {
      keyPromise = null
      return null
    })
  return keyPromise
}

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(padded)
  const out = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration(SW_URL)
  return existing ?? navigator.serviceWorker.register(SW_URL)
}

/** The endpoint registered for the signed-in account, so sign-out can detach it without awaiting anything. */
let registeredEndpoint: string | null = null

async function sendToServer(sub: PushSubscription): Promise<void> {
  const json = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } }
  await post('/profile/web-push', { endpoint: json.endpoint, keys: json.keys })
  registeredEndpoint = sub.endpoint
}

export async function browserPushState(): Promise<BrowserPushState> {
  if (!browserPushSupported()) return 'unsupported'
  if (!(await publicKey())) return 'unavailable'
  if (Notification.permission === 'denied') return 'blocked'
  if (Notification.permission !== 'granted') return 'off'
  const reg = await navigator.serviceWorker.getRegistration(SW_URL)
  const sub = await reg?.pushManager.getSubscription()
  return sub ? 'on' : 'off'
}

/** Asks for permission (call from a click), subscribes and registers with the server. */
export async function enableBrowserNotifications(): Promise<BrowserPushState> {
  if (!browserPushSupported()) return 'unsupported'
  const key = await publicKey()
  if (!key) return 'unavailable'
  const permission = await Notification.requestPermission()
  if (permission === 'denied') return 'blocked'
  if (permission !== 'granted') return 'off'

  const reg = await registration()
  await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  // A subscription made with another server key cannot be used; replace it.
  const current = sub?.options.applicationServerKey
  if (sub && current) {
    const a = new Uint8Array(current)
    const b = urlBase64ToUint8Array(key)
    if (a.length !== b.length || a.some((v, i) => v !== b[i])) {
      await sub.unsubscribe().catch(() => undefined)
      sub = null
    }
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) as BufferSource })
  await sendToServer(sub)
  return 'on'
}

/** Turns browser notifications off for this browser and tells the server. */
export async function disableBrowserNotifications(): Promise<void> {
  if (!browserPushSupported()) return
  const reg = await navigator.serviceWorker.getRegistration(SW_URL)
  const sub = await reg?.pushManager.getSubscription()
  if (!sub) return
  await request('/profile/web-push', { method: 'DELETE', body: JSON.stringify({ endpoint: sub.endpoint }), silent: true }).catch(() => undefined)
  registeredEndpoint = null
  await sub.unsubscribe().catch(() => undefined)
}

/**
 * Re-registers an existing subscription after sign-in, silently.
 *
 * Sign-out removes this browser from the previous account, and a push service
 * may rotate an endpoint at any time; neither should make a user who already
 * said yes go and find the switch again. Never prompts.
 */
export async function resumeBrowserNotifications(): Promise<void> {
  try {
    if (!browserPushSupported() || Notification.permission !== 'granted') return
    if (!(await publicKey())) return
    const reg = await navigator.serviceWorker.getRegistration(SW_URL)
    const sub = await reg?.pushManager.getSubscription()
    if (sub) await sendToServer(sub)
  } catch {
    /* best-effort */
  }
}

/**
 * Detaches this browser from the account that is signing out — before the
 * token is dropped, since the server needs to know whose subscription it is.
 * The browser subscription itself is kept, so the next sign-in on this
 * browser can resume it without a new permission prompt.
 */
export function detachBrowserNotifications(): void {
  // Synchronous up to the request on purpose: `request` reads the access token
  // when it is called, and sign-out clears it on the very next line.
  const endpoint = registeredEndpoint
  registeredEndpoint = null
  if (!endpoint) return
  request('/profile/web-push', { method: 'DELETE', body: JSON.stringify({ endpoint }), silent: true }).catch(() => {
    /* best-effort: the server also moves an endpoint to whoever registers it next */
  })
}
