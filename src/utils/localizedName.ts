import { isPortalArabic } from '../i18n/runtime'

/**
 * A provider's trading name in the console's language: the Arabic name they
 * wrote (`businessNameAr`) on the Arabic console, otherwise `businessName`.
 * The API never machine-translates business names (a brand), so this is the
 * only way an Arabic screen shows one in Arabic. For display only — never feed
 * it back into a form.
 */
export function businessNameOf(business: any): string | undefined {
  if (!business || typeof business !== 'object') return undefined
  const ar = typeof business.businessNameAr === 'string' ? business.businessNameAr.trim() : ''
  if (isPortalArabic() && ar) return ar
  return (typeof business.businessName === 'string' && business.businessName) || undefined
}
