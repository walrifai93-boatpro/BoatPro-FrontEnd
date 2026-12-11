/**
 * Arabic for the type-ahead search suggestions (2026-12-11): the shared
 * dropdown under every search field (src/shared/SearchSuggest.tsx), the header
 * searches of the four consoles, and the fields wired to it. Registered as
 * fill-only in runtime.ts, so wording an existing catalog already uses for the
 * same English always wins.
 */
export const SEARCH_SUGGEST_ARABIC_MESSAGES: Record<string, string> = {
  // ── Shared dropdown ────────────────────────────────────────
  'Search for “{{query}}”': 'البحث عن «{{query}}»',
  'Recent searches': 'عمليات البحث الأخيرة',
  'Clear history': 'مسح السجل',
  'Suggestions': 'اقتراحات',
  'Nothing found for “{{query}}”.': 'لا توجد نتائج لـ «{{query}}».',

  // ── Header searches ────────────────────────────────────────
  'Search berths, bookings, boats, work orders…': 'ابحث في المراسي والحجوزات والقوارب وأوامر العمل…',
  'Search people by name, email or business…': 'ابحث عن الأشخاص بالاسم أو البريد الإلكتروني أو النشاط التجاري…',
  'Search work orders, requests, boats, customers…': 'ابحث في أوامر العمل والطلبات والقوارب والعملاء…',

  // ── Suggestion groups ──────────────────────────────────────
  'Registration number': 'رقم التسجيل',
  'Issue': 'المشكلة',
  'Field': 'حقل',
}
