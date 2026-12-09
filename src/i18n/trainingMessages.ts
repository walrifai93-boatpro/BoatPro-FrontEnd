/**
 * Arabic for Training & tutorials (2026-11-04): the sidebar entry in every
 * console and the shared page in `shared/tutorials/`. The videos' own titles
 * and descriptions carry their Arabic in `shared/tutorials/catalogue.ts`.
 * Registered as fill-only in runtime.ts, so a short key another catalog
 * already uses ('Help') keeps its wording.
 */
export const TRAINING_ARABIC_MESSAGES: Record<string, string> = {
  'Help': 'المساعدة',
  'Training & tutorials': 'التدريب والشروحات',
  'Short videos that show you how to use this portal. Each one is available in English and Arabic.': 'مقاطع فيديو تشرح لك طريقة استخدام هذه البوابة، وكل مقطع متاح بالعربية والإنجليزية.',
  'No tutorials for this portal yet.': 'لا توجد شروحات لهذه البوابة بعد.',
  '{{count}} videos for this portal': 'مقاطع هذه البوابة: {{count}}',
  '{{count}} min': '{{count}} دقيقة',
  'Now playing': 'قيد التشغيل',
  'Video language': 'لغة الفيديو',
  'This video isn’t available right now. Please try again later.': 'هذا الفيديو غير متاح حالياً. يُرجى المحاولة لاحقاً.',
  'Couldn’t load the tutorials. Please try again.': 'تعذّر تحميل الشروحات. يُرجى المحاولة مرة أخرى.',
  'Try again': 'حاول مرة أخرى',
  'Full screen': 'ملء الشاشة',
  'Exit full screen': 'الخروج من ملء الشاشة',
}
