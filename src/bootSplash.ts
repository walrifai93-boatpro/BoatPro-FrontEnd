/**
 * The opening screen in index.html (#boot-splash).
 *
 * It paints before any of the app's code has downloaded, and stays until the
 * first screen is actually on the page. Without it a first visit showed a white
 * page while the main bundle downloaded, then a lone spinner while the shell
 * and then the page each fetched their own code.
 *
 * Every route-level loading state holds the splash while it is mounted
 * (`holdBootSplash`), and `releaseBootSplash` is called once the app has
 * rendered. The splash fades when nothing holds it — checked after a short
 * pause, because one loading state unmounts in the same commit the next one
 * mounts (the shell has loaded, the page inside it has not).
 *
 * After it has gone once, holds do nothing: later navigation shows the
 * in-app spinner as before.
 */

const SETTLE_MS = 140
/** Never leave someone looking at it: a hung chunk should show the app's own error. */
const GIVE_UP_MS = 20_000
/** Long enough to read as an opening, short enough never to feel like a wait. */
const MIN_VISIBLE_MS = 450

let holds = 0
let released = false
let gone = false
let timer: ReturnType<typeof setTimeout> | undefined

function splash(): HTMLElement | null {
  return typeof document === 'undefined' ? null : document.getElementById('boot-splash')
}

function hide() {
  if (gone) return
  gone = true
  if (timer) clearTimeout(timer)
  const el = splash()
  if (!el) return
  el.classList.add('bs-hide')
  el.setAttribute('aria-busy', 'false')
  setTimeout(() => el.remove(), 500)
}

function schedule() {
  if (gone || !released) return
  if (timer) clearTimeout(timer)
  const shownFor = typeof performance !== 'undefined' ? performance.now() : MIN_VISIBLE_MS
  const wait = Math.max(SETTLE_MS, MIN_VISIBLE_MS - shownFor)
  timer = setTimeout(() => {
    if (holds === 0) hide()
  }, wait)
}

/** Keep the opening screen up while a first-load section is still loading. Returns the release. */
export function holdBootSplash(): () => void {
  if (gone) return () => undefined
  holds += 1
  if (timer) clearTimeout(timer)
  let done = false
  return () => {
    if (done) return
    done = true
    holds -= 1
    schedule()
  }
}

/** The app has rendered: the splash may go as soon as nothing is loading. */
export function releaseBootSplash() {
  released = true
  schedule()
}

if (typeof window !== 'undefined') setTimeout(hide, GIVE_UP_MS)
