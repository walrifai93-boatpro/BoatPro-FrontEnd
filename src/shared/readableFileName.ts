/**
 * A stored upload name as a person would read it.
 *
 * Uploads from phones arrive percent-encoded (an Arabic name is one unbroken
 * line of %D8%A8…), often wrapped in invisible direction marks (LRM, FSI/PDI)
 * that the phone's file picker adds around right-to-left text. The review
 * screens printed that raw string, so a reviewer saw
 * "%E2%80%8E%E2%81%A8%D8%AA%D8%B1…" where the file was called «ترخيص …».
 */
const DIRECTION_MARKS = /[‎‏‪-‮⁦-⁩]/g;

export function readableFileName(raw?: string | null): string {
  if (!raw) return '';
  let name = raw;
  try {
    name = decodeURIComponent(raw);
  } catch {
    // Not valid percent-encoding: it is already a plain name.
  }
  return name.replace(DIRECTION_MARKS, '').trim();
}
