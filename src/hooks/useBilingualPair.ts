import { useCallback, useEffect, useRef, useState } from 'react'
import { getToken, translateApi } from '../api'

/**
 * Auto-translation for paired English/Arabic inputs (businessNameEn/Ar,
 * nameEn/nameAr, labelEn/labelAr, name/nameAr…).
 *
 * On blur of the field the user edited:
 * - text typed in the wrong language (Arabic in the English field or the other
 *   way round) is translated into that field's language, and the original goes
 *   into the empty counterpart; the field shows "Translated from … · Undo";
 * - otherwise the counterpart is filled with a translation when it is empty or
 *   still holds what this hook put there last time — never over text typed by
 *   hand — and shows "Auto-translated — check it".
 *
 * Failures, `configured: false` and a signed-out session do nothing. Notes are
 * rendered with <BilingualNote field={pair.en} /> (components/BilingualNote).
 */

export type BilingualSide = 'en' | 'ar'
export type BilingualKind = 'name' | 'text'

export type BilingualNoteView =
  | { type: 'auto' }
  | { type: 'swapped'; from: BilingualSide; undo: () => void }

export interface BilingualFieldState {
  /** Spread or pass to the input's onBlur. */
  onBlur: () => void
  /** A translation into this field is in flight. */
  translating: boolean
  /** The note to show under this field, if any. */
  note: BilingualNoteView | null
}

export interface BilingualPair {
  en: BilingualFieldState
  ar: BilingualFieldState
}

export interface BilingualPairOptions {
  en: string | null | undefined
  ar: string | null | undefined
  setEn: (value: string) => void
  setAr: (value: string) => void
  /** 'name' for proper names (brand words are transliterated), 'text' for prose. Default 'text'. */
  kind?: BilingualKind
}

const isArabicLetter = (cp: number) =>
  (cp >= 0x0600 && cp <= 0x06ff) ||
  (cp >= 0x0750 && cp <= 0x077f) ||
  (cp >= 0x08a0 && cp <= 0x08ff) ||
  (cp >= 0xfb50 && cp <= 0xfdff) ||
  (cp >= 0xfe70 && cp <= 0xfeff)

const isLatinLetter = (cp: number) =>
  (cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a) || (cp >= 0xc0 && cp <= 0x24f)

const LETTER = /\p{L}/u

/** The language of `text` by the script most of its letters use; null for no letters or a tie. */
export function detectScriptLanguage(text: string | null | undefined): BilingualSide | null {
  if (!text) return null
  let arabic = 0
  let latin = 0
  for (const ch of text) {
    if (!LETTER.test(ch)) continue
    const cp = ch.codePointAt(0) ?? 0
    if (isArabicLetter(cp)) arabic += 1
    else if (isLatinLetter(cp)) latin += 1
  }
  if (arabic === latin) return null
  return arabic > latin ? 'ar' : 'en'
}

/**
 * The English text of an API-localized field, for a row labelled English: the
 * API swaps `field` for the reader's language and keeps the author's text in
 * `<field>Original` (and an English source in `<field>En`).
 */
export function englishOf(record: any, field: string): string {
  if (!record || typeof record !== 'object') return ''
  const candidates = [record[`${field}Original`], record[`${field}En`], record[field]]
    .filter((v): v is string => typeof v === 'string' && v.trim() !== '')
  return candidates.find((v) => detectScriptLanguage(v) === 'en') ?? candidates[0] ?? ''
}

const other = (side: BilingualSide): BilingualSide => (side === 'en' ? 'ar' : 'en')

type StoredNote =
  | { type: 'auto'; value: string }
  | { type: 'swapped'; value: string; from: BilingualSide; original: string; counterpartFilled: string | null }

interface PairState {
  notes: Partial<Record<BilingualSide, StoredNote>>
  translating: Partial<Record<BilingualSide, boolean>>
}

interface PairMemory {
  /** What this hook last wrote into each side. */
  autoFilled: Partial<Record<BilingualSide, string>>
  /** The source text each side's auto-fill was translated from. */
  filledFrom: Partial<Record<BilingualSide, string>>
  /** A wrong-language value the user undid: not swapped again. */
  keepAsTyped: Partial<Record<BilingualSide, string>>
  /** Latest request per target side; older answers are dropped. */
  seq: Partial<Record<BilingualSide, number>>
}

interface PairLive {
  values: Record<BilingualSide, string>
  setters: Record<BilingualSide, (value: string) => void>
  kind: BilingualKind
}

async function translate(text: string, to: BilingualSide, kind: BilingualKind): Promise<string | null> {
  if (!getToken()) return null
  try {
    const res = await translateApi.text(text, to, kind)
    const data = res?.data
    if (!data?.configured) return null
    const out = typeof data.translation === 'string' ? data.translation.trim() : ''
    return out || null
  } catch {
    return null
  }
}

/**
 * Several pairs keyed by id — for rows rendered in a loop. `pair(key, opts)` is
 * called during render, once per row.
 */
export function useBilingualPairs(): { pair: (key: string, opts: BilingualPairOptions) => BilingualPair; reset: () => void } {
  const [states, setStates] = useState<Record<string, PairState>>({})
  const memory = useRef<Record<string, PairMemory>>({})
  const live = useRef<Record<string, PairLive>>({})
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  const mem = (key: string): PairMemory =>
    (memory.current[key] ??= { autoFilled: {}, filledFrom: {}, keepAsTyped: {}, seq: {} })

  const patch = useCallback((key: string, fn: (s: PairState) => PairState) => {
    if (!mounted.current) return
    setStates((all) => ({ ...all, [key]: fn(all[key] ?? { notes: {}, translating: {} }) }))
  }, [])

  const setTranslating = useCallback((key: string, side: BilingualSide, on: boolean) => {
    patch(key, (s) => ({ ...s, translating: { ...s.translating, [side]: on } }))
  }, [patch])

  const write = (key: string, side: BilingualSide, value: string) => {
    const l = live.current[key]
    if (!l) return
    l.values[side] = value // so a second blur before re-render sees it
    l.setters[side](value)
  }

  const handleBlur = useCallback((key: string, field: BilingualSide) => {
    const l = live.current[key]
    if (!l) return
    const m = mem(key)
    const counterpart = other(field)
    const raw = l.values[field] ?? ''
    const value = raw.trim()
    const lang = detectScriptLanguage(value)
    if (!lang) return

    if (lang !== field) {
      // Wrong language for this field: translate it in place.
      if (m.keepAsTyped[field] === raw) return
      const seq = (m.seq[field] = (m.seq[field] ?? 0) + 1)
      setTranslating(key, field, true)
      void translate(value, field, l.kind).then((translation) => {
        if (m.seq[field] !== seq) return
        setTranslating(key, field, false)
        const now = live.current[key]
        if (!translation || !now || now.values[field] !== raw) return
        if (detectScriptLanguage(translation) !== field) return
        write(key, field, translation)
        m.autoFilled[field] = translation
        m.filledFrom[field] = value
        let counterpartFilled: string | null = null
        if (!(now.values[counterpart] ?? '').trim()) {
          write(key, counterpart, value)
          m.autoFilled[counterpart] = value
          m.filledFrom[counterpart] = translation
          counterpartFilled = value
        }
        patch(key, (s) => ({
          ...s,
          notes: {
            ...s.notes,
            [field]: { type: 'swapped', value: translation, from: lang, original: raw, counterpartFilled },
            [counterpart]: undefined,
          },
        }))
      })
      return
    }

    // Right language: fill the counterpart unless the user wrote it by hand.
    const current = l.values[counterpart] ?? ''
    const ownedByHook = current.trim() === '' || current === m.autoFilled[counterpart]
    if (!ownedByHook) return
    if (current !== '' && current === m.autoFilled[counterpart] && m.filledFrom[counterpart] === value) return
    const seq = (m.seq[counterpart] = (m.seq[counterpart] ?? 0) + 1)
    setTranslating(key, counterpart, true)
    void translate(value, counterpart, l.kind).then((translation) => {
      if (m.seq[counterpart] !== seq) return
      setTranslating(key, counterpart, false)
      const now = live.current[key]
      if (!translation || !now) return
      // Dropped when the target was edited, or the source changed, meanwhile.
      if (now.values[counterpart] !== current || (now.values[field] ?? '').trim() !== value) return
      // Came back untranslated (still in the source script): leave the field alone.
      if (detectScriptLanguage(translation) === field) return
      write(key, counterpart, translation)
      m.autoFilled[counterpart] = translation
      m.filledFrom[counterpart] = value
      patch(key, (s) => ({ ...s, notes: { ...s.notes, [counterpart]: { type: 'auto', value: translation } } }))
    })
  }, [patch, setTranslating])

  const undo = useCallback((key: string, field: BilingualSide) => {
    const l = live.current[key]
    const s = states[key]
    const note = s?.notes[field]
    if (!l || !note || note.type !== 'swapped') return
    const m = mem(key)
    const counterpart = other(field)
    write(key, field, note.original)
    m.keepAsTyped[field] = note.original
    delete m.autoFilled[field]
    delete m.filledFrom[field]
    if (note.counterpartFilled !== null && l.values[counterpart] === note.counterpartFilled) {
      write(key, counterpart, '')
      delete m.autoFilled[counterpart]
      delete m.filledFrom[counterpart]
    }
    patch(key, (st) => ({ ...st, notes: { ...st.notes, [field]: undefined } }))
  }, [states, patch])

  const reset = useCallback(() => {
    memory.current = {}
    setStates({})
  }, [])

  const pair = (key: string, opts: BilingualPairOptions): BilingualPair => {
    const values = { en: opts.en ?? '', ar: opts.ar ?? '' }
    live.current[key] = {
      values,
      setters: { en: opts.setEn, ar: opts.setAr },
      kind: opts.kind ?? 'text',
    }
    const s = states[key]
    const view = (side: BilingualSide): BilingualFieldState => {
      const stored = s?.notes[side]
      let note: BilingualNoteView | null = null
      // A note lasts while the field still holds the text it describes.
      if (stored && values[side] === stored.value) {
        note = stored.type === 'auto'
          ? { type: 'auto' }
          : { type: 'swapped', from: stored.from, undo: () => undo(key, side) }
      }
      return { onBlur: () => handleBlur(key, side), translating: !!s?.translating[side], note }
    }
    return { en: view('en'), ar: view('ar') }
  }

  return { pair, reset }
}

/** One English/Arabic pair. */
export function useBilingualPair(opts: BilingualPairOptions): BilingualPair {
  return useBilingualPairs().pair('pair', opts)
}
