/**
 * Arabic for the admin's Marina Lists page (facilities, service categories,
 * berth classes) and the marina screens that now read those lists
 * (2026-12-11). The entries' own names come from the server in both
 * languages; this is only the page around them. Registered as fill-only in
 * runtime.ts, so wording an existing catalog already uses wins.
 */
export const MARINA_LIST_ARABIC_MESSAGES: Record<string, string> = {
  'Marina Lists': 'قوائم المراسي',
  'Facilities, service categories and berth classes — what every marina picks from. Rename, reorder, add, or switch an entry off.':
    'المرافق وفئات الخدمات وفئات المراسي — ما يختار منه كل مرسى. يمكنك إعادة التسمية أو الترتيب أو الإضافة أو إيقاف أي عنصر.',
  Facilities: 'المرافق',
  'Service categories': 'فئات الخدمات',
  'Berth classes': 'فئات المراسي',
  'What a marina can have on site. Each marina switches on the ones it has and adds its own note.':
    'ما يمكن أن يتوفر في المرسى. يفعّل كل مرسى ما لديه منها ويضيف ملاحظته الخاصة.',
  'The kinds of paid service a marina lists for boaters to book. Every service is filed under one.':
    'أنواع الخدمات المدفوعة التي يعرضها المرسى ليحجزها أصحاب القوارب. تندرج كل خدمة تحت فئة واحدة.',
  'The classes a berth can be. Marinas pick one for each berth; boaters filter by them.':
    'الفئات التي يمكن أن يكون عليها المرسى. يختار المرسى فئة لكل موقع رسو، ويصفّي أصحاب القوارب بحسبها.',
  'Prompt for the marina’s note': 'تلميح لملاحظة المرسى',
  'One line for marinas': 'سطر واحد للمراسي',
  Description: 'الوصف',
  'e.g. Grades & opening hours': 'مثال: أنواع الوقود وساعات العمل',
  'e.g. Vessels > 24m LOA': 'مثال: قوارب بطول كلي يزيد على ٢٤ م',
  Optional: 'اختياري',
  'Switch off "{{name}}"?': 'إيقاف «{{name}}»؟',
  'Marinas can no longer pick it. Marinas, services and berths that already have it keep it, and it is still named on them.':
    'لن تتمكن المراسي من اختياره بعد الآن. تحتفظ به المراسي والخدمات ومواقع الرسو التي لديها، ويبقى اسمه ظاهرًا عليها.',
  'Switch off': 'إيقاف',
  'Switch on': 'تشغيل',
  '"{{name}}" switched off': 'تم إيقاف «{{name}}»',
  '"{{name}}" is on again': '«{{name}}» يعمل من جديد',
  'Delete "{{name}}"?': 'حذف «{{name}}»؟',
  'Nothing uses this yet, so it can be removed for good.': 'لا شيء يستخدم هذا العنصر بعد، لذا يمكن حذفه نهائيًا.',
  '"{{name}}" deleted': 'تم حذف «{{name}}»',
  'Give it an English name': 'أدخل اسمًا بالإنجليزية',
  'Give it an Arabic name, in Arabic': 'أدخل اسمًا عربيًا بالحروف العربية',
  '"{{name}}" added — marinas can pick it now': 'تمت إضافة «{{name}}» — يمكن للمراسي اختياره الآن',
  '"{{name}}" saved': 'تم حفظ «{{name}}»',
  'Add an entry': 'إضافة عنصر',
  'Edit entry': 'تعديل العنصر',
  English: 'الإنجليزية',
  Arabic: 'العربية',
  'The stored key is made from the English name and never changes, so renaming later is safe.':
    'يُنشأ المفتاح المخزَّن من الاسم الإنجليزي ولا يتغير أبدًا، لذا فإن إعادة التسمية لاحقًا آمنة.',
  'Stored as': 'مخزَّن باسم',
  'this never changes, so renaming is safe.': 'هذا لا يتغير أبدًا، لذا فإن إعادة التسمية آمنة.',
  Icon: 'الأيقونة',
  Add: 'إضافة',
  'Not used yet': 'غير مستخدم بعد',
  marina: 'مرسى',
  marinas: 'مراسٍ',
  registration: 'طلب تسجيل',
  registrations: 'طلبات تسجيل',
  service: 'خدمة',
  services: 'خدمات',
  berth: 'موقع رسو',
  berths: 'مواقع رسو',
  'Pick a category': 'اختر فئة',
  'Add detail': 'إضافة تفصيل',
}
