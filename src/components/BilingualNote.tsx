import { translatePortalText } from '../i18n/runtime'
import type { BilingualFieldState } from '../hooks/useBilingualPair'

/** The small line under a paired English/Arabic input: "Translating…", "Auto-translated — check it", or "Translated from … · Undo". */
export function BilingualNote({ field, className = '' }: { field: BilingualFieldState | null | undefined; className?: string }) {
  if (!field) return null
  const base = `mt-1 block text-[11px] font-medium leading-snug ${className}`
  if (field.translating) {
    return <span className={`${base} text-slate-400`} aria-live="polite">{translatePortalText('Translating…')}</span>
  }
  const note = field.note
  if (!note) return null
  if (note.type === 'auto') {
    return <span className={`${base} text-slate-400 dark:text-slate-500`}>{translatePortalText('Auto-translated — check it')}</span>
  }
  return (
    <span className={`${base} text-slate-500 dark:text-slate-400`}>
      {translatePortalText(note.from === 'ar' ? 'Translated from Arabic' : 'Translated from English')}
      {' · '}
      <button
        type="button"
        className="font-bold text-ocean-600 underline-offset-2 hover:underline dark:text-ocean-300"
        onMouseDown={(e) => e.preventDefault()}
        onClick={note.undo}
      >
        {translatePortalText('Undo')}
      </button>
    </span>
  )
}

export default BilingualNote
