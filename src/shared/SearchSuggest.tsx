import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Clock, CornerDownLeft, Loader2, Search } from 'lucide-react'
import { translatePortalTemplate, translatePortalText } from '../i18n/runtime'
import { norm } from './TableFilters'

/**
 * Type-ahead suggestions under a search field — the one dropdown every search
 * box in the portal uses, so they all behave alike: matches appear as you
 * type, the typed text is bold in each, ↑/↓/Enter/Esc work, and an empty box
 * offers the searches made there before.
 *
 * Two sources, usable together:
 *   - `suggestions` — a list the page already holds (filtered and ranked here,
 *     with the same folding as the table search: case, accents, Arabic letter
 *     variants), or a function of the query that returns matches itself;
 *   - `fetchSuggestions` — a server call, debounced, whose previous answer
 *     stays on screen while the next one loads so the list does not flicker.
 *
 * The list is portalled to <body> with fixed positioning: many fields sit in
 * cards and modals that clip overflow, and a dropdown cut off at the card edge
 * is worse than none.
 */

export interface SuggestItem {
  /** Stable key; defaults to kind + label. */
  id?: string
  /** Main line — the typed text is highlighted in it. */
  label: string
  /** Secondary line (email, code, status…). */
  sub?: string
  /** Group name, English (translated when shown). Groups appear in first-seen order. */
  kind?: string
  /** Emoji or icon node shown in the leading square. */
  icon?: React.ReactNode
  /** Thumbnail URL, shown instead of the icon. */
  thumb?: string | null
  /** Text put in the box when picked; defaults to `label`. */
  value?: string
  /** When set, picking runs this (open the record) instead of filling the box. */
  onPick?: () => void
}

type Tone = 'ocean' | 'amber' | 'violet' | 'emerald'

const ACTIVE_ROW: Record<Tone, string> = {
  ocean: 'bg-ocean-50',
  amber: 'bg-amber-50',
  violet: 'bg-violet-50',
  emerald: 'bg-emerald-50',
}

export interface SearchSuggestProps {
  value: string
  onChange: (value: string) => void
  /** Runs the ordinary search for `value` — Enter, the "Search for" row, or a recent search. */
  onSearch?: (value: string) => void
  /** Client-side source: rows to match against the query, or a function returning matches already. */
  suggestions?: SuggestItem[] | ((query: string) => SuggestItem[])
  /** Server-side source, debounced. */
  fetchSuggestions?: (query: string) => Promise<SuggestItem[]>
  /** Characters before suggestions open. Defaults to 1, or 2 with a server source. */
  minChars?: number
  /** Debounce for `fetchSuggestions`, ms. */
  debounceMs?: number
  /** Most rows shown (the "Search for" row aside). */
  maxItems?: number
  /** First row "Search for “…”" that runs the ordinary search. Default true. */
  searchRow?: boolean
  /**
   * localStorage key for this field's recent searches. Defaults to the page's
   * route plus the placeholder; `false` turns recents off.
   */
  recentKey?: string | false
  /** Shown when a typed query has no matches (and no search row). English, translated. */
  emptyText?: string
  placeholder?: string
  ariaLabel?: string
  className?: string
  inputClassName?: string
  inputRef?: React.Ref<HTMLInputElement>
  tone?: Tone
  autoFocus?: boolean
  disabled?: boolean
  type?: string
  id?: string
  name?: string
  maxLength?: number
  dir?: string
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void
  onFocus?: (e: React.FocusEvent<HTMLInputElement>) => void
  onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void
  /** Adornments drawn inside the field's wrapper (icon, clear button, ⌘K hint). */
  children?: React.ReactNode
}

// ── matching ────────────────────────────────────────────────

/** Query → folded tokens, exactly as the table search splits it. */
export function searchTokens(query: string): string[] {
  return norm(query).split(/\s+/).filter(Boolean)
}

/** Whether every token of the query is in `text` (after folding). */
export function matchesSearch(text: string | null | undefined, query: string | string[]): boolean {
  const tokens = Array.isArray(query) ? query : searchTokens(query)
  if (!tokens.length) return true
  const hay = norm(text)
  return tokens.every(t => hay.includes(t))
}

/** 0: the label starts with the query, 1: a word in it does, 2: it only contains it. */
function rankOf(label: string, tokens: string[]): number {
  const folded = norm(label)
  const first = tokens[0] ?? ''
  if (folded.startsWith(first)) return 0
  if (folded.split(/[\s\-_/.,@()·|]+/).some(w => w.startsWith(first))) return 1
  return 2
}

/** Filters and ranks items against the query; ties keep their order. */
export function rankSuggestions(items: SuggestItem[], query: string, max = 8): SuggestItem[] {
  const tokens = searchTokens(query)
  if (!tokens.length) return items.slice(0, max)
  return items
    .map((item, i) => ({ item, i }))
    .filter(({ item }) => matchesSearch(`${item.label} ${item.sub ?? ''}`, tokens))
    .map(x => ({ ...x, rank: rankOf(x.item.label, tokens) }))
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .slice(0, max)
    .map(x => x.item)
}

/**
 * Distinct values from rows that match the query — what a table's search box
 * suggests: the names, codes and emails actually in the list. Each value is
 * matched on its own, so a suggestion is always something the row contains.
 */
export function suggestValues<T>(
  rows: T[],
  getValues: (row: T) => (string | number | null | undefined)[],
  query: string,
  max = 8,
): SuggestItem[] {
  const tokens = searchTokens(query)
  if (!tokens.length) return []
  const seen = new Set<string>()
  const found: { label: string; rank: number; i: number }[] = []
  let i = 0
  for (const row of rows) {
    let values: (string | number | null | undefined)[]
    try { values = getValues(row) } catch { continue }
    for (const raw of values) {
      if (raw === null || raw === undefined || raw === '') continue
      const label = String(raw).replace(/\s+/g, ' ').trim()
      // Ids, long notes and the like make poor suggestions.
      if (!label || label.length > 80) continue
      const key = norm(label)
      if (seen.has(key)) continue
      if (!tokens.every(t => key.includes(t))) continue
      seen.add(key)
      found.push({ label, rank: rankOf(label, tokens), i: i++ })
    }
    // Plenty to rank from; scanning every row of a long table on each keystroke is not needed.
    if (found.length >= max * 6) break
  }
  return found
    .sort((a, b) => a.rank - b.rank || a.label.length - b.label.length || a.i - b.i)
    .slice(0, max)
    .map(f => ({ id: `v:${f.label}`, label: f.label }))
}

/** One column of a list offered as a suggestion kind ("Boat", "Customer"…). */
export interface SuggestField<T> {
  /** Group name, English. */
  kind?: string
  icon?: React.ReactNode
  get: (row: T) => string | number | null | undefined
  sub?: (row: T) => string | null | undefined
  thumb?: (row: T) => string | null | undefined
}

/**
 * Distinct matching values per field, tagged with the field's kind — so a
 * bookings list suggests "Boat: Sea Breeze", "Customer: Ali", "Order: FB-12"
 * rather than undifferentiated strings.
 */
export function suggestFields<T>(rows: T[], fields: SuggestField<T>[], query: string, max = 8): SuggestItem[] {
  const tokens = searchTokens(query)
  if (!tokens.length) return []
  const seen = new Set<string>()
  const found: { item: SuggestItem; rank: number; i: number }[] = []
  let i = 0
  outer: for (const row of rows) {
    for (const field of fields) {
      let raw: string | number | null | undefined
      try { raw = field.get(row) } catch { continue }
      if (raw === null || raw === undefined || raw === '' || raw === '—') continue
      const label = String(raw).replace(/\s+/g, ' ').trim()
      if (!label || label.length > 80) continue
      const folded = norm(label)
      const key = `${field.kind ?? ''}|${folded}`
      if (seen.has(key) || !tokens.every(t => folded.includes(t))) continue
      seen.add(key)
      found.push({
        item: { id: `f:${key}`, label, kind: field.kind, icon: field.icon, sub: field.sub?.(row) ?? undefined, thumb: field.thumb?.(row) ?? undefined },
        rank: rankOf(label, tokens),
        i: i++,
      })
      if (found.length >= max * 6) break outer
    }
  }
  return found.sort((a, b) => a.rank - b.rank || a.i - b.i).slice(0, max).map(f => f.item)
}

// ── highlighting ────────────────────────────────────────────

/** One code point folded the way `norm` folds whole strings. */
function foldChar(ch: string): string {
  if (/\s/.test(ch)) return ' '
  return ch
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[ً-ٕـٰ]/g, '')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
}

/** The label with every query token in bold — matched on folded text, drawn on the original. */
export function Highlight({ text, query }: { text: string; query: string }) {
  const parts = useMemo(() => {
    const tokens = searchTokens(query)
    const chars = Array.from(text)
    if (!tokens.length || !chars.length) return [{ s: text, on: false }]
    let folded = ''
    const owner: number[] = []
    chars.forEach((ch, idx) => {
      const f = foldChar(ch)
      folded += f
      for (let k = 0; k < f.length; k++) owner.push(idx)
    })
    const marked = new Array<boolean>(chars.length).fill(false)
    for (const t of tokens) {
      let from = 0
      for (;;) {
        const at = folded.indexOf(t, from)
        if (at < 0) break
        for (let k = owner[at]; k <= owner[at + t.length - 1]; k++) marked[k] = true
        from = at + t.length
      }
    }
    const out: { s: string; on: boolean }[] = []
    chars.forEach((ch, idx) => {
      const last = out[out.length - 1]
      if (last && last.on === marked[idx]) last.s += ch
      else out.push({ s: ch, on: marked[idx] })
    })
    return out
  }, [text, query])
  return (
    <>
      {parts.map((p, i) => (p.on ? <strong key={i} className="font-extrabold text-deep-900">{p.s}</strong> : <React.Fragment key={i}>{p.s}</React.Fragment>))}
    </>
  )
}

// ── recent searches ─────────────────────────────────────────

const RECENT_PREFIX = 'boatpro.recentSearches.'
const RECENT_MAX = 8

function readRecent(key: string): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_PREFIX + key)
    const list = raw ? JSON.parse(raw) : []
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string').slice(0, RECENT_MAX) : []
  } catch {
    return []
  }
}

function writeRecent(key: string, list: string[]) {
  try {
    if (list.length) window.localStorage.setItem(RECENT_PREFIX + key, JSON.stringify(list.slice(0, RECENT_MAX)))
    else window.localStorage.removeItem(RECENT_PREFIX + key)
  } catch {
    // Storage full or blocked — recents are a convenience, not state.
  }
}

/** This field's recent searches, newest first. */
export function useRecentSearches(key: string | false) {
  const [items, setItems] = useState<string[]>(() => (key ? readRecent(key) : []))
  useEffect(() => { setItems(key ? readRecent(key) : []) }, [key])
  const add = useCallback((text: string) => {
    const t = text.replace(/\s+/g, ' ').trim()
    if (!key || !t) return
    const folded = norm(t)
    const next = [t, ...readRecent(key).filter(x => norm(x) !== folded)].slice(0, RECENT_MAX)
    writeRecent(key, next)
    setItems(next)
  }, [key])
  const clear = useCallback(() => {
    if (!key) return
    writeRecent(key, [])
    setItems([])
  }, [key])
  return { items, add, clear }
}

/** `value`, settled for `ms` — for server searches that should not fire per keystroke. */
export function useDebouncedValue<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return settled
}

function defaultRecentKey(placeholder?: string): string {
  const route = typeof window === 'undefined' ? '' : (window.location.hash || window.location.pathname).split('?')[0]
  return `${route}|${placeholder ?? ''}`
}

// ── the component ───────────────────────────────────────────

type Entry =
  | { type: 'search' }
  | { type: 'item'; item: SuggestItem }
  | { type: 'recent'; text: string }

export function SearchSuggest({
  value,
  onChange,
  onSearch,
  suggestions,
  fetchSuggestions,
  minChars,
  debounceMs = 200,
  maxItems = 8,
  searchRow = true,
  recentKey,
  emptyText,
  placeholder,
  ariaLabel,
  className = '',
  inputClassName = 'input w-full',
  inputRef,
  tone = 'ocean',
  autoFocus,
  disabled,
  type = 'text',
  id,
  name,
  maxLength,
  dir,
  onKeyDown,
  onFocus,
  onBlur,
  children,
}: SearchSuggestProps) {
  const listId = useId()
  const ownRef = useRef<HTMLInputElement | null>(null)
  const [focused, setFocused] = useState(false)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [remote, setRemote] = useState<SuggestItem[]>([])
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const [answered, setAnswered] = useState(false)
  const [rect, setRect] = useState<{ top: number; left: number; width: number } | null>(null)

  const storeKey = recentKey === false ? false : recentKey ?? defaultRecentKey(placeholder)
  const recent = useRecentSearches(storeKey)

  const query = value.trim()
  const min = minChars ?? (fetchSuggestions ? 2 : 1)
  const typed = query.length >= min

  // Server suggestions: debounced, last answer kept on screen while the next loads.
  const fetchRef = useRef(fetchSuggestions)
  fetchRef.current = fetchSuggestions
  const hasFetch = !!fetchSuggestions
  useEffect(() => {
    if (!hasFetch) return
    if (!typed) { setRemote([]); setLoading(false); setFailed(false); setAnswered(false); return }
    let stale = false
    setLoading(true)
    const t = setTimeout(() => {
      Promise.resolve()
        .then(() => fetchRef.current?.(query) ?? [])
        .then(items => { if (!stale) { setRemote(items); setFailed(false); setAnswered(true) } })
        .catch(() => { if (!stale) { setRemote([]); setFailed(true); setAnswered(true) } })
        .finally(() => { if (!stale) setLoading(false) })
    }, debounceMs)
    // A late answer for an older query must not overwrite the current one.
    return () => { stale = true; clearTimeout(t) }
  }, [query, typed, hasFetch, debounceMs])

  const local = useMemo(() => {
    if (!typed || !suggestions) return []
    if (typeof suggestions === 'function') return suggestions(query).slice(0, maxItems)
    return rankSuggestions(suggestions, query, maxItems)
  }, [suggestions, query, typed, maxItems])

  const items = useMemo(() => {
    if (!typed) return []
    const seen = new Set<string>()
    const out: SuggestItem[] = []
    for (const it of [...local, ...remote]) {
      const key = it.id ?? `${it.kind ?? ''}|${it.label}|${it.sub ?? ''}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push(it)
      if (out.length >= maxItems) break
    }
    // Grouped by kind, groups in the order they first appear.
    const order: string[] = []
    for (const it of out) if (!order.includes(it.kind ?? '')) order.push(it.kind ?? '')
    return order.length > 1 ? order.flatMap(k => out.filter(it => (it.kind ?? '') === k)) : out
  }, [local, remote, typed, maxItems])

  const entries: Entry[] = useMemo(() => {
    // Recents belong to an empty box; a query still short of `minChars` shows nothing yet.
    if (!typed) return query ? [] : recent.items.map(text => ({ type: 'recent' as const, text }))
    return [
      ...(searchRow ? [{ type: 'search' as const }] : []),
      ...items.map(item => ({ type: 'item' as const, item })),
    ]
  }, [typed, recent.items, searchRow, items])

  // Highlight the first row whenever the list changes under the user, so Enter
  // does what the top row says; recents start unhighlighted.
  useEffect(() => { setActive(typed && entries.length ? 0 : -1) }, [query, typed, items.length, entries.length])

  const statusLine = typed && !items.length
    ? failed
      ? translatePortalText('Search isn’t working right now. Please try again in a moment.')
      : loading || (hasFetch && !answered)
        ? translatePortalText('Searching…')
        : !searchRow
          ? emptyText
            ? translatePortalTemplate(emptyText, { query })
            : translatePortalTemplate('Nothing found for “{{query}}”.', { query })
          : ''
    : ''

  const visible = open && focused && !disabled && (entries.length > 0 || !!statusLine)

  // Position under the field, tracking scroll and resize while open.
  const place = useCallback(() => {
    const el = ownRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const vw = window.innerWidth
    const width = Math.min(Math.max(r.width, 288), vw - 16)
    const rtl = getComputedStyle(el).direction === 'rtl'
    let left = rtl ? r.right - width : r.left
    left = Math.max(8, Math.min(left, vw - width - 8))
    setRect({ top: r.bottom + 6, left, width })
  }, [])
  useLayoutEffect(() => {
    if (!visible) return
    place()
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    return () => { window.removeEventListener('scroll', place, true); window.removeEventListener('resize', place) }
  }, [visible, place])

  const setRefs = useCallback((el: HTMLInputElement | null) => {
    ownRef.current = el
    if (typeof inputRef === 'function') inputRef(el)
    else if (inputRef) (inputRef as React.MutableRefObject<HTMLInputElement | null>).current = el
  }, [inputRef])

  const runSearch = (text: string) => {
    if (text.trim()) recent.add(text)
    onSearch?.(text)
  }

  const pick = (entry: Entry) => {
    if (entry.type === 'search') {
      runSearch(value)
    } else if (entry.type === 'recent') {
      onChange(entry.text)
      runSearch(entry.text)
    } else {
      const { item } = entry
      recent.add(item.value ?? item.label)
      if (item.onPick) item.onPick()
      else {
        const text = item.value ?? item.label
        onChange(text)
        onSearch?.(text)
      }
    }
    setOpen(false)
  }

  const handleKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(e)
    if (e.defaultPrevented) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!open) { setOpen(true); return }
      if (entries.length) setActive(a => (a + 1) % entries.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (entries.length) setActive(a => (a <= 0 ? entries.length - 1 : a - 1))
    } else if (e.key === 'Enter') {
      if (visible && active >= 0 && entries[active]) {
        e.preventDefault()
        pick(entries[active])
      } else {
        runSearch(value)
        setOpen(false)
      }
    } else if (e.key === 'Escape') {
      if (visible) {
        e.preventDefault()
        e.stopPropagation()
        setOpen(false)
      }
    }
  }

  const optionId = (i: number) => `${listId}-o${i}`
  const activeRow = ACTIVE_ROW[tone]
  const showGroups = new Set(items.map(it => it.kind ?? '')).size > 1

  const dropdown = visible && rect ? createPortal(
    <div
      role="listbox"
      id={listId}
      aria-label={translatePortalText(typed ? 'Suggestions' : 'Recent searches')}
      // Keeps focus in the field, so a click is not first a blur that closes the list.
      onMouseDown={e => e.preventDefault()}
      style={{ position: 'fixed', top: rect.top, left: rect.left, width: rect.width }}
      className="z-[1000] max-h-[22rem] overflow-y-auto rounded-2xl border border-slate-100 bg-white p-1.5 text-start shadow-lift"
    >
      {!typed && entries.length > 0 && (
        <div className="flex items-center justify-between px-2.5 pb-1 pt-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{translatePortalText('Recent searches')}</span>
          <button type="button" onClick={() => { recent.clear(); setActive(-1) }} className="text-[11px] font-bold text-slate-400 transition hover:text-deep-900">
            {translatePortalText('Clear history')}
          </button>
        </div>
      )}
      {entries.map((entry, i) => {
        const on = i === active
        const rowClass = `flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-start transition ${on ? activeRow : 'hover:bg-slate-50'}`
        if (entry.type === 'search') {
          return (
            <div key="search" id={optionId(i)} role="option" aria-selected={on} onMouseEnter={() => setActive(i)} onClick={() => pick(entry)} className={rowClass}>
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500"><Search size={13} /></span>
              <span className="min-w-0 flex-1 truncate text-[13px] text-slate-600">
                {translatePortalTemplate('Search for “{{query}}”', { query })}
              </span>
              {on && <CornerDownLeft size={12} className="shrink-0 text-slate-400 rtl:-scale-x-100" />}
            </div>
          )
        }
        if (entry.type === 'recent') {
          return (
            <div key={`r:${entry.text}`} id={optionId(i)} role="option" aria-selected={on} onMouseEnter={() => setActive(i)} onClick={() => pick(entry)} className={rowClass}>
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400"><Clock size={13} /></span>
              <bdi dir="auto" className="min-w-0 flex-1 truncate text-[13px] font-semibold text-deep-900">{entry.text}</bdi>
            </div>
          )
        }
        const { item } = entry
        const prev = entries[i - 1]
        const groupStart = showGroups && (prev?.type !== 'item' || (prev.item.kind ?? '') !== (item.kind ?? ''))
        return (
          <React.Fragment key={item.id ?? `${item.kind ?? ''}|${item.label}|${item.sub ?? ''}|${i}`}>
            {groupStart && (
              <div role="presentation" className="px-2.5 pb-0.5 pt-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {translatePortalText(item.kind || 'Other')}
              </div>
            )}
            <div id={optionId(i)} role="option" aria-selected={on} onMouseEnter={() => setActive(i)} onClick={() => pick(entry)} className={rowClass}>
              {item.thumb
                ? <img src={item.thumb} alt="" className="h-7 w-7 shrink-0 rounded-lg object-cover" />
                : <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-sand text-[13px] text-slate-500">{item.icon ?? <Search size={12} />}</span>}
              <span className="min-w-0 flex-1">
                <bdi dir="auto" className="block truncate text-[13px] font-medium text-slate-700"><Highlight text={item.label} query={query} /></bdi>
                {item.sub && <bdi dir="auto" className="block truncate text-[11px] text-slate-400"><Highlight text={item.sub} query={query} /></bdi>}
              </span>
              {!showGroups && item.kind && (
                <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">{translatePortalText(item.kind)}</span>
              )}
            </div>
          </React.Fragment>
        )
      })}
      {statusLine && (
        <p className={`px-3 py-4 text-center text-[13px] ${failed ? 'text-rose-500' : 'text-slate-400'}`}>{statusLine}</p>
      )}
      {loading && items.length > 0 && (
        <p className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-[11px] text-slate-400">
          <Loader2 size={11} className="animate-spin" /> {translatePortalText('Searching…')}
        </p>
      )}
    </div>,
    document.body,
  ) : null

  return (
    <div className={`relative ${className}`}>
      <input
        ref={setRefs}
        id={id}
        name={name}
        type={type}
        value={value}
        dir={dir}
        maxLength={maxLength}
        autoFocus={autoFocus}
        disabled={disabled}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={visible}
        aria-controls={visible ? listId : undefined}
        aria-activedescendant={visible && active >= 0 ? optionId(active) : undefined}
        aria-label={ariaLabel ? translatePortalText(ariaLabel) : placeholder ? translatePortalText(placeholder) : undefined}
        placeholder={placeholder ? translatePortalText(placeholder) : undefined}
        className={inputClassName}
        onChange={e => { onChange(e.target.value); setOpen(true) }}
        onFocus={e => { setFocused(true); setOpen(true); onFocus?.(e) }}
        onBlur={e => { setFocused(false); setOpen(false); onBlur?.(e) }}
        onMouseDown={() => setOpen(true)}
        onKeyDown={handleKey}
      />
      {children}
      {dropdown}
    </div>
  )
}

export default SearchSuggest
