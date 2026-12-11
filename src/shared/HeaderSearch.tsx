import React, { useEffect, useRef, useState } from 'react'
import { Search } from 'lucide-react'
import { SearchSuggest, type SuggestItem } from './SearchSuggest'

/**
 * The search box in a console's top bar — marina, fuel, admin and maintenance
 * all use this one, so they behave alike: ⌘K / Ctrl+K focuses it, results
 * drop down while typing (grouped, with the typed text in bold), an empty box
 * offers recent searches, and picking a result opens it.
 *
 * Each console supplies only what differs: how to ask its server, and where a
 * result leads (`SuggestItem.onPick`).
 */
export function HeaderSearch({
  fetchResults,
  localResults,
  onSearch,
  placeholder,
  emptyText,
  tone = 'ocean',
  className = 'relative hidden flex-1 max-w-md sm:block',
  inputClassName = 'input !rounded-full ps-10 pe-14',
  iconSize = 16,
  iconClassName = 'pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-slate-400',
  kbdClassName = 'pointer-events-none absolute end-3.5 top-1/2 -translate-y-1/2 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-400',
  recentKey,
  minChars = 2,
}: {
  fetchResults?: (query: string) => Promise<SuggestItem[]>
  /** Matches from what the console already holds, shown alongside the server's. */
  localResults?: (query: string) => SuggestItem[]
  /** Enter with nothing highlighted, or the "Search for" row, when the console has a results page. */
  onSearch?: (query: string) => void
  placeholder: string
  emptyText?: string
  tone?: 'ocean' | 'amber' | 'violet' | 'emerald'
  className?: string
  inputClassName?: string
  iconSize?: number
  iconClassName?: string
  kbdClassName?: string
  recentKey: string
  minChars?: number
}) {
  const [q, setQ] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); inputRef.current?.focus() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // A picked result navigates away; the box empties so the next search starts clean.
  const wrapPick = (items: SuggestItem[]) => items.map(it => (it.onPick
    ? { ...it, onPick: () => { setQ(''); inputRef.current?.blur(); it.onPick!() } }
    : it))

  return (
    <SearchSuggest
      className={className}
      inputClassName={inputClassName}
      inputRef={inputRef}
      value={q}
      onChange={setQ}
      onSearch={onSearch ? (text => { if (text.trim()) { onSearch(text.trim()); setQ(''); inputRef.current?.blur() } }) : undefined}
      searchRow={!!onSearch}
      fetchSuggestions={fetchResults ? (term => fetchResults(term).then(wrapPick)) : undefined}
      suggestions={localResults ? (term => wrapPick(localResults(term))) : undefined}
      minChars={minChars}
      debounceMs={220}
      emptyText={emptyText}
      placeholder={placeholder}
      recentKey={recentKey}
      tone={tone}
    >
      <Search size={iconSize} className={iconClassName} />
      <kbd className={kbdClassName}>⌘K</kbd>
    </SearchSuggest>
  )
}

export default HeaderSearch
