/**
 * Arabic for admin console copy found by the wave-2 read-through of
 * admin/*.tsx and admin/pages/A–L: sentences that were built from fragments or
 * template literals (now whole `{{name}}` templates so Arabic can reorder
 * them), unit suffixes and button labels that printed English. Registered
 * fill-only in runtime.ts, so an earlier translation of the same phrase wins.
 */
export const GAP_PORTAL_7A_ARABIC_MESSAGES: Record<string, string> = {
  // ── Boat approvals ──
  '“{{name}}” approval revoked': 'تم سحب اعتماد «{{name}}»',
  '“{{name}}” rejected': 'تم رفض «{{name}}»',
  '“{{name}}” approved — now live': 'تم اعتماد «{{name}}» — أصبح نشطًا الآن',
  'Approve “{{name}}”?': 'اعتماد «{{name}}»؟',
  'Approve anyway': 'اعتماد على أي حال',
  'AI rejected or could not read: {{docs}}.': 'رفض الذكاء الاصطناعي المستندات التالية أو تعذّرت قراءتها: {{docs}}.',
  '{{count}} document has no AI reading.': 'مستند واحد بلا قراءة من الذكاء الاصطناعي.',
  '{{count}} documents have no AI reading.': '{{count}} مستندات بلا قراءة من الذكاء الاصطناعي.',
  'No boats in “{{status}}”.': 'لا توجد قوارب في حالة «{{status}}».',
  'extracted fields': 'حقول مستخرجة',
  'yrs': 'سنة',
  'kn': 'عقدة',
  'NM': 'ميل بحري',
  'L': 'لتر',
  'CH': 'القناة',

  // ── Provider sector pages (ProviderDomain / ProviderWorkers): {{vertical}} is verticalWord(cfg) ──
  'Every {{vertical}} payment — sourced live from the Payment ledger': 'جميع مدفوعات قطاع {{vertical}} — مباشرةً من سجل المدفوعات',
  'No {{vertical}} bookings in “{{status}}”.': 'لا توجد حجوزات في قطاع {{vertical}} بحالة «{{status}}».',
  'No {{vertical}} bookings.': 'لا توجد حجوزات في قطاع {{vertical}}.',
  'Failed to load {{vertical}} analytics': 'تعذّر تحميل تحليلات قطاع {{vertical}}',
  'Revenue, bookings & health across all {{vertical}} providers — sourced live from Payments': 'الإيرادات والحجوزات والأداء لجميع مزودي قطاع {{vertical}} — مباشرةً من المدفوعات',
  '{{vertical}} vertical — gross vs commission, trailing 12 months': 'قطاع {{vertical}} — الإجمالي مقابل العمولة خلال آخر ١٢ شهرًا',
  'Ratings & moderation for {{vertical}} providers': 'التقييمات والإشراف لمزودي قطاع {{vertical}}',
  'No {{vertical}} reviews match this filter.': 'لا توجد تقييمات في قطاع {{vertical}} تطابق هذا الفلتر.',
  'AI-powered document review for {{vertical}} providers': 'مراجعة المستندات بالذكاء الاصطناعي لمزودي قطاع {{vertical}}',
  'No {{vertical}} providers in the verification queue.': 'لا يوجد مزودون من قطاع {{vertical}} في قائمة التحقق.',
  'Failed to load {{vertical}} commission revenue': 'تعذّر تحميل إيرادات العمولة لقطاع {{vertical}}',
  'Track total platform commission earned per transaction from {{vertical}} providers': 'تتبّع إجمالي عمولة المنصة المكتسبة لكل معاملة من مزودي قطاع {{vertical}}',
  'No {{vertical}} providers earned commission revenue in this filter.': 'لم يحقق أي مزود من قطاع {{vertical}} إيرادات عمولة ضمن هذا الفلتر.',
  'Failed to load {{vertical}} package revenue': 'تعذّر تحميل إيرادات الباقات لقطاع {{vertical}}',
  'Track recurring subscription package revenue from {{vertical}} providers': 'تتبّع إيرادات باقات الاشتراك المتكررة من مزودي قطاع {{vertical}}',
  'No {{vertical}} providers on a subscription plan.': 'لا يوجد مزودون من قطاع {{vertical}} مشتركون في باقة.',
  'Review, verify, and approve staff access requests submitted by {{vertical}} providers.': 'راجِع طلبات وصول الموظفين المقدّمة من مزودي قطاع {{vertical}} وتحقق منها واعتمدها.',
  'Search {{vertical}} workers, email or business…': 'ابحث عن موظفي قطاع {{vertical}} أو البريد الإلكتروني أو النشاط التجاري…',
  'Loading {{vertical}} worker requests…': 'جارٍ تحميل طلبات موظفي قطاع {{vertical}}…',
  'There are no pending {{vertical}} worker approvals.': 'لا توجد طلبات معلّقة لاعتماد موظفي قطاع {{vertical}}.',
  'No workers registered under {{status}} status.': 'لا يوجد موظفون مسجلون بحالة {{status}}.',

  // ── Customer broadcast (AdminCustomers) ──
  'Goes to all {{count}} active customer account as an in-app notification. Providers are not included.': 'يُرسل إلى حساب العميل النشط الوحيد كإشعار داخل التطبيق. لا يشمل مزودي الخدمة.',
  'Goes to all {{count}} active customer accounts as an in-app notification. Providers are not included.': 'يُرسل إلى جميع حسابات العملاء النشطة ({{count}}) كإشعار داخل التطبيق. لا يشمل مزودي الخدمة.',
  'Sent to {{count}} customer': 'أُرسل إلى عميل واحد',
  'Sent to {{count}} customers': 'أُرسل إلى {{count}} من العملاء',

  // ── Taxonomy hide confirmation (AdminTaxonomy) ──
  '{{count}} boat uses it today.': 'يستخدمه قارب واحد حاليًا.',
  '{{count}} boats use it today.': 'يستخدمه {{count}} من القوارب حاليًا.',
  '{{count}} trip uses it today.': 'تستخدمه رحلة واحدة حاليًا.',
  '{{count}} trips use it today.': 'تستخدمه {{count}} من الرحلات حاليًا.',
  'Providers can no longer pick it. Only the list changes — listings already saved with it are not modified.': 'لن يتمكن مزودو الخدمة من اختياره بعد الآن. تتغير القائمة فقط — ولا تُعدَّل الإعلانات المحفوظة به مسبقًا.',

  // ── Dock creation (DockModal) ──
  '{{field}} must be more than 0 m': 'يجب أن يكون {{field}} أكبر من ٠ م',
  'Dock {{dock}} created, but {{failed}} of {{total}} berths could not be added': 'تم إنشاء الرصيف {{dock}}، لكن تعذّرت إضافة {{failed}} من أصل {{total}} من المواقف',

  // ── Payouts & packages (AdminMoney) ──
  'Package History — {{name}}': 'سجل الباقات — {{name}}',
  'Bank Transfer Receipt — {{name}}': 'إيصال التحويل البنكي — {{name}}',
}
