import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { GraduationCap, PlayCircle, Clock, Languages, AlertTriangle, Maximize2, Minimize2 } from 'lucide-react'
import { useAuth } from '../../auth'
import { formatPortalNumber, isPortalArabic, translatePortalText, translatePortalTemplate } from '../../i18n/runtime'
import { fetchTutorialLinks, tutorialsFor, type Tutorial, type TutorialConsole, type TutorialLanguage, type TutorialLinks } from './catalogue'

/**
 * Training & tutorials, for one console.
 *
 * Shows only that console's videos (see `catalogue.ts`), and of those only the
 * ones the server signed links for. Titles and descriptions follow the portal's
 * language; the video starts in the same language and the viewer can switch to
 * the other cut. The chosen video rides in `?v=` so a link opens the same one.
 *
 * The videos are for watching here, not for taking away: the links expire
 * within minutes and name the viewer, the player offers no download, save or
 * picture-in-picture, and the viewer's own name drifts across the picture —
 * fullscreen included, which is why fullscreen is this page's own rather than
 * the browser's (that would leave the watermark behind).
 */
export default function TrainingPage({ portal }: { portal: TutorialConsole }) {
  const uiLanguage: TutorialLanguage = isPortalArabic() ? 'ar' : 'en'
  const [links, setLinks] = useState<TutorialLinks | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [params, setParams] = useSearchParams()
  const [language, setLanguage] = useState<TutorialLanguage>(uiLanguage)
  const playerRef = useRef<HTMLDivElement>(null)

  const refreshLinks = useCallback(async () => {
    const next = await fetchTutorialLinks()
    setLinks(next)
    setLoadError(false)
    return next
  }, [])

  useEffect(() => {
    refreshLinks().catch(() => setLoadError(true))
  }, [refreshLinks])

  const tutorials = tutorialsFor(portal).filter(t => !links || links[t.slug])
  const selected = tutorials.find(t => t.slug === params.get('v')) ?? tutorials[0]

  const choose = (t: Tutorial) => {
    setParams(p => { p.set('v', t.slug); return p }, { replace: true })
    playerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="border-b border-slate-200/70 pb-5">
        <h1 className="flex items-center gap-3 font-display text-2xl font-extrabold tracking-tight text-deep-900 md:text-3xl">
          <GraduationCap className="text-ocean-500" />{translatePortalText('Training & tutorials')}
        </h1>
        <p className="mt-1 text-sm text-slate-500">{translatePortalText('Short videos that show you how to use this portal. Each one is available in English and Arabic.')}</p>
      </motion.div>

      {loadError ? (
        <div className="card flex flex-col items-center gap-3 p-10 text-center text-sm text-slate-500">
          <AlertTriangle className="text-amber-500" />
          {translatePortalText('Couldn’t load the tutorials. Please try again.')}
          <button type="button" className="btn-ghost" onClick={() => refreshLinks().catch(() => setLoadError(true))}>{translatePortalText('Try again')}</button>
        </div>
      ) : !links ? (
        <div className="card aspect-video animate-pulse bg-slate-100" />
      ) : !selected ? (
        <div className="card p-10 text-center text-sm text-slate-500">{translatePortalText('No tutorials for this portal yet.')}</div>
      ) : (
        <>
          <div ref={playerRef} className="card scroll-mt-24 overflow-hidden">
            <Player tutorial={selected} language={language} links={links} refreshLinks={refreshLinks} />
            <div className="flex flex-wrap items-start gap-4 p-5">
              <div className="min-w-[min(100%,18rem)] flex-1">
                <h2 className="font-display text-lg font-bold text-deep-900">{selected.title[uiLanguage]}</h2>
                <p className="mt-1 text-sm text-slate-500">{selected.description[uiLanguage]}</p>
              </div>
              <LanguageSwitch value={language} onChange={setLanguage} />
            </div>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-400">
              {translatePortalTemplate('{{count}} videos for this portal', { count: formatPortalNumber(tutorials.length) })}
            </h3>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {tutorials.map(t => {
                const active = t.slug === selected.slug
                return (
                  <button key={t.slug} type="button" onClick={() => choose(t)} aria-current={active ? 'true' : undefined}
                    className={`card card-hover overflow-hidden text-start ${active ? 'ring-2 ring-ocean-400' : ''}`}>
                    <div className="relative aspect-video bg-slate-900" onContextMenu={e => e.preventDefault()}>
                      <img src={links[t.slug][uiLanguage].poster} alt="" loading="lazy" draggable={false} className="h-full w-full select-none object-cover opacity-90"
                        onError={e => ((e.target as HTMLImageElement).style.visibility = 'hidden')} />
                      <PlayCircle size={40} className="absolute inset-0 m-auto text-white drop-shadow-lg" />
                      {active && (
                        <span className="absolute top-2 start-2 rounded-full bg-ocean-500 px-2 py-0.5 text-[10px] font-extrabold text-white">
                          {translatePortalText('Now playing')}
                        </span>
                      )}
                      {t.minutes[uiLanguage] > 0 && (
                        <span className="absolute bottom-2 end-2 flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white">
                          <Clock size={10} />{translatePortalTemplate('{{count}} min', { count: formatPortalNumber(t.minutes[uiLanguage]) })}
                        </span>
                      )}
                    </div>
                    <div className="p-4">
                      <p className="font-display text-sm font-bold text-deep-900">{t.title[uiLanguage]}</p>
                      <p className="mt-1 line-clamp-3 text-xs text-slate-500">{t.description[uiLanguage]}</p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

/** The corners and middle the watermark moves between, so no one spot can be cropped out. */
const MARK_SPOTS = [
  // Clear of the BoatPro mark (top start) and the fullscreen button (top end).
  'top-[20%] start-[8%]', 'top-[20%] end-[8%]', 'top-[42%] start-[30%]', 'bottom-[22%] start-[6%]', 'bottom-[22%] end-[6%]',
]

function Player({ tutorial, language, links, refreshLinks }: {
  tutorial: Tutorial
  language: TutorialLanguage
  links: TutorialLinks
  refreshLinks: () => Promise<TutorialLinks>
}) {
  const { user } = useAuth()
  const frameRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const resumeRef = useRef<{ at: number; playing: boolean } | null>(null)
  const lastRefreshRef = useRef(0)
  // Where the viewer had got to: a failed load can already have reset `currentTime`.
  const lastTimeRef = useRef(0)
  const [failed, setFailed] = useState(false)
  const [spot, setSpot] = useState(0)
  const [fullscreen, setFullscreen] = useState(false)
  const files = links[tutorial.slug]?.[language]

  // A new video or language is a new source; forget the last one's failure.
  useEffect(() => {
    setFailed(false)
    lastTimeRef.current = 0
  }, [tutorial.slug, language])

  useEffect(() => {
    const id = window.setInterval(() => setSpot(s => (s + 1) % MARK_SPOTS.length), 7000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === frameRef.current)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  /**
   * A link expires while the video is still open — usually on a seek long after
   * it started. Fetch fresh links and carry on from the same moment; give up
   * only if that happens again straight away (the file itself is missing).
   */
  const onError = async () => {
    const v = videoRef.current
    if (Date.now() - lastRefreshRef.current < 30_000) return setFailed(true)
    lastRefreshRef.current = Date.now()
    resumeRef.current = { at: Math.max(v?.currentTime ?? 0, lastTimeRef.current), playing: !!v && !v.paused }
    try {
      await refreshLinks()
    } catch {
      setFailed(true)
    }
  }

  const onLoadedMetadata = () => {
    const v = videoRef.current
    const resume = resumeRef.current
    if (!v || !resume) return
    resumeRef.current = null
    v.currentTime = resume.at
    if (resume.playing) void v.play().catch(() => {})
  }

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void frameRef.current?.requestFullscreen?.()
  }

  if (failed || !files) {
    return (
      <div className="flex aspect-video flex-col items-center justify-center gap-2 bg-slate-900 p-6 text-center text-sm text-white/80">
        <AlertTriangle className="text-amber-300" />
        {translatePortalText('This video isn’t available right now. Please try again later.')}
      </div>
    )
  }
  const mark = [user?.name, user?.email].filter(Boolean).join(' · ')
  return (
    <div ref={frameRef} onContextMenu={e => e.preventDefault()}
      className={`relative select-none bg-black ${fullscreen ? 'flex h-full w-full items-center' : ''}`}>
      <video ref={videoRef} key={`${tutorial.slug}-${language}`} src={files.video} poster={files.poster}
        controls preload="metadata" playsInline disablePictureInPicture disableRemotePlayback
        controlsList="nodownload nofullscreen noremoteplayback" draggable={false}
        onError={() => void onError()} onLoadedMetadata={onLoadedMetadata}
        onTimeUpdate={e => { if (e.currentTarget.currentTime > 0) lastTimeRef.current = e.currentTarget.currentTime }}
        className={`block w-full bg-black ${fullscreen ? 'h-full' : 'aspect-video'}`} />
      {/* The BoatPro mark, fixed, so any recording carries the brand as well as the viewer. */}
      <span aria-hidden className="pointer-events-none absolute top-3 start-3 grid h-9 w-9 place-items-center rounded-full bg-white/75 shadow-sm md:h-11 md:w-11">
        <img src="logo.png" alt="" draggable={false} className="h-[80%] w-[80%] object-contain" />
      </span>
      {/* Drawn over the picture, so a screen recording carries the viewer's name. */}
      {mark && (
        <span aria-hidden className={`pointer-events-none absolute ${MARK_SPOTS[spot]} max-w-[60%] truncate rounded bg-black/25 px-2 py-0.5 text-[11px] font-semibold text-white/60 transition-all duration-1000 md:text-xs`}>
          {mark}
        </span>
      )}
      <button type="button" onClick={toggleFullscreen}
        title={translatePortalText(fullscreen ? 'Exit full screen' : 'Full screen')}
        aria-label={translatePortalText(fullscreen ? 'Exit full screen' : 'Full screen')}
        className="absolute top-3 end-3 grid h-9 w-9 place-items-center rounded-full bg-black/50 text-white transition hover:bg-black/70">
        {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
      </button>
    </div>
  )
}

/** The two cuts by their own names, so each reads right whatever the portal's language. */
function LanguageSwitch({ value, onChange }: { value: TutorialLanguage; onChange: (v: TutorialLanguage) => void }) {
  const options: { k: TutorialLanguage; label: string }[] = [{ k: 'en', label: 'English' }, { k: 'ar', label: 'العربية' }]
  return (
    <div className="flex items-center gap-2">
      <Languages size={16} className="text-slate-400" aria-hidden />
      <div role="radiogroup" aria-label={translatePortalText('Video language')} className="inline-flex rounded-full border border-slate-200 bg-white p-0.5">
        {options.map(o => (
          <button key={o.k} type="button" role="radio" aria-checked={value === o.k} lang={o.k} onClick={() => onChange(o.k)}
            className={`rounded-full px-3 py-1 text-xs font-bold transition ${value === o.k ? 'bg-ocean-500 text-white' : 'text-slate-500 hover:text-deep-900'}`}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}
