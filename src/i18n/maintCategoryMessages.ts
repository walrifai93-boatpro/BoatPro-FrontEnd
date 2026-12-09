/**
 * Arabic for the maintenance-category screens (2026-10-27): the admin's
 * Service Categories page, category scoping on Packages & Pricing, and the
 * vendor's registration step, profile, menu and workers. Registered as
 * fill-only in runtime.ts, so wording an existing catalog already uses for the
 * same English always wins over these.
 */
export const MAINT_CATEGORY_ARABIC_MESSAGES: Record<string, string> = {
  // ── Admin: Service Categories ──────────────────────────────
  'Service Categories': 'فئات الخدمة',
  'The kinds of maintenance business vendors register as — normal maintenance, boat ramps and any you add. Each has its own plans, add-ons, menu and workers.':
    'أنواع أعمال الصيانة التي يسجّل بها المزوّدون — الصيانة العادية ومنزلقات القوارب وأي فئة تضيفها. لكل فئة باقاتها وإضافاتها وقائمة خدماتها وعمّالها.',
  'Add category': 'إضافة فئة',
  'Plans and add-ons for a category are set up in': 'تُعدّ باقات الفئة وإضافاتها في',
  'choose Maintenance, then the category. Vendors list their own packages and extras for each category from their console.':
    'اختر الصيانة ثم الفئة. ويضيف المزوّدون باقاتهم وإضافاتهم لكل فئة من لوحة التحكم الخاصة بهم.',
  'Could not load the categories': 'تعذّر تحميل الفئات',
  'Could not save the order': 'تعذّر حفظ الترتيب',
  'Trades': 'التخصصات',
  'Workers on staff': 'العمّال',
  'Time slots': 'المواعيد',
  'Boaters pick trades (engine, hull, electrical…) and the app filters shops by them. Off for a ramp.':
    'يختار ملاك القوارب التخصصات (المحرك، الهيكل، الكهرباء…) ويصفّي التطبيق الورش بها. تُطفأ للمنزلق.',
  'Vendors assign workers to this category, and boaters see who is on staff.':
    'يعيّن المزوّدون عمّالاً لهذه الفئة، ويرى ملاك القوارب من يعمل فيها.',
  'Boaters pick a day and a start time. Off: they send a request and the vendor schedules it.':
    'يختار ملاك القوارب يوماً ووقت بدء. عند الإيقاف: يرسلون طلباً ويحدّد المزوّد الموعد.',
  'Number': 'رقم',
  'Text': 'نص',
  'Yes / no': 'نعم / لا',
  'vendor': 'مزوّد',
  'vendors': 'مزوّدين',
  'plan': 'باقة',
  'plans': 'باقات',
  'add-on': 'إضافة',
  'add-ons': 'إضافات',
  'menu item': 'عنصر في القائمة',
  'menu items': 'عناصر في القائمة',
  'worker': 'عامل',
  'workers': 'عمّال',
  'booking': 'حجز',
  'bookings': 'حجوزات',
  'Not used yet': 'غير مستخدمة بعد',
  'Built-in': 'أساسية',
  'Inactive': 'غير مفعّلة',
  'extra detail': 'تفصيل إضافي',
  'extra details': 'تفاصيل إضافية',
  'Move up': 'نقل لأعلى',
  'Move down': 'نقل لأسفل',
  'Deactivate': 'إيقاف',
  'Activate': 'تفعيل',
  'Deactivate "{{name}}"?': 'إيقاف «{{name}}»؟',
  '"{{name}}" deactivated': 'تم إيقاف «{{name}}»',
  '"{{name}}" is active again': '«{{name}}» مفعّلة من جديد',
  'Delete "{{name}}"?': 'حذف «{{name}}»؟',
  '"{{name}}" deleted': 'تم حذف «{{name}}»',
  '"{{name}}" added — vendors can choose it now': 'تمت إضافة «{{name}}» — يمكن للمزوّدين اختيارها الآن',
  '"{{name}}" saved': 'تم حفظ «{{name}}»',
  'New vendors can no longer choose it and the app stops showing it as a filter. Vendors already in it keep their listing, plans and bookings.':
    'لن يتمكن المزوّدون الجدد من اختيارها ولن يعرضها التطبيق كفلتر. ويحتفظ المزوّدون الحاليون فيها بإدراجهم وباقاتهم وحجوزاتهم.',
  'Nothing uses this category yet, so it can be removed for good.': 'لا يستخدم أحد هذه الفئة بعد، لذا يمكن حذفها نهائياً.',
  'Give the category an English name': 'أدخل اسماً إنجليزياً للفئة',
  'Give the category an Arabic name, in Arabic': 'أدخل اسماً عربياً للفئة بالحروف العربية',
  'Every extra detail needs an English label': 'كل تفصيل إضافي يحتاج إلى اسم بالإنجليزية',
  'Add a service category': 'إضافة فئة خدمة',
  'Edit service category': 'تعديل فئة الخدمة',
  'Name (English)': 'الاسم (بالإنجليزية)',
  'Name (Arabic)': 'الاسم (بالعربية)',
  'Short name (English)': 'الاسم المختصر (بالإنجليزية)',
  'Short name (Arabic)': 'الاسم المختصر (بالعربية)',
  'For chips and badges': 'للشارات والوسوم',
  'One line for vendors (English)': 'سطر تعريفي للمزوّدين (بالإنجليزية)',
  'One line for vendors (Arabic)': 'سطر تعريفي للمزوّدين (بالعربية)',
  'e.g. Hull cleaning': 'مثال: تنظيف الهيكل',
  'Stored as': 'تُحفظ باسم',
  'this never changes, so renaming later is safe.': 'لا يتغيّر هذا أبداً، لذا تغيير الاسم لاحقاً آمن.',
  'Icon and colour': 'الأيقونة واللون',
  'What the booking asks for': 'ما يطلبه الحجز',
  'Extra details vendors fill in': 'تفاصيل إضافية يملؤها المزوّدون',
  'Asked at registration and shown to boaters on the shop page — e.g. a ramp’s lanes or the longest boat it takes.':
    'تُطلب عند التسجيل وتظهر لملاك القوارب في صفحة المزوّد — مثل مسارات المنزلق أو أطول قارب يستقبله.',
  'Add detail': 'إضافة تفصيل',
  'No extra details.': 'لا توجد تفاصيل إضافية.',
  'Label (English)': 'الاسم (بالإنجليزية)',
  'Label (Arabic)': 'الاسم (بالعربية)',
  'Unit': 'الوحدة',
  'Unit (Arabic)': 'الوحدة (بالعربية)',
  'Required': 'مطلوب',
  'A required detail is asked of vendors at registration. Vendors already approved are not blocked by it.':
    'يُطلب التفصيل المطلوب من المزوّدين عند التسجيل، ولا يُمنع به المزوّدون المعتمدون مسبقاً.',
  'Save changes': 'حفظ التغييرات',

  // ── Packages & Pricing ─────────────────────────────────────
  'Category:': 'الفئة:',
  'Sold to': 'مخصّصة لـ',
  'Every maintenance category': 'كل فئات الصيانة',
  'inactive': 'غير مفعّلة',
  'Only vendors in this category see it. "Every category" is shown to all maintenance vendors.':
    'لا يراها إلا مزوّدو هذه الفئة. أما «كل الفئات» فتظهر لجميع مزوّدي الصيانة.',

  // ── Vendor: registration and profile ───────────────────────
  'Boaters filter by this, so pick what you actually operate. Choose every one you offer — the first is your main category.':
    'يصفّي ملاك القوارب بهذا، فاختر ما تقدّمه فعلياً. اختر كل ما تقدّمه — الأول هو فئتك الرئيسية.',
  'Main': 'رئيسية',
  'Make main': 'اجعلها رئيسية',
  'details': 'التفاصيل',
  'Still needed:': 'ما زال مطلوباً:',
  'Service Type': 'نوع الخدمة',
  'Boat owners filter the directory by this, so it decides who finds you. Pick every category you offer — each gets its own packages, add-ons and workers.':
    'يصفّي ملاك القوارب الدليل بهذا، فهو يحدّد من يجدك. اختر كل فئة تقدّمها — لكل فئة باقاتها وإضافاتها وعمّالها.',

  // ── Vendor: service menu and workers ───────────────────────
  'Add add-on': 'إضافة إضافة',
  'Add package': 'إضافة باقة',
  'Boaters booking {{category}} pick one package and any add-ons. The prices shown are "from" prices — you still quote the final job.':
    'يختار ملاك القوارب عند حجز {{category}} باقة واحدة وأي إضافات. الأسعار المعروضة أسعار «تبدأ من» — ويبقى عرض السعر النهائي عليك.',
  'Add-on': 'إضافة',
  'Package': 'باقة',
  '🧩 Add an add-on': '🧩 إضافة إضافة',
  '🧰 Add a package': '🧰 إضافة باقة',
  'An extra a boater can tick on top of a package — e.g. a trailer wash or a fuel top-up.':
    'خدمة إضافية يختارها مالك القارب مع الباقة — مثل غسيل المقطورة أو تعبئة الوقود.',
  'What a boater books — e.g. "Launch and retrieve" or "Annual engine service".':
    'ما يحجزه مالك القارب — مثل «الإنزال والإخراج» أو «الصيانة السنوية للمحرك».',
  'Add-on name': 'اسم الإضافة',
  'Package name': 'اسم الباقة',
  'e.g. Trailer wash': 'مثال: غسيل المقطورة',
  "What's included (optional)": 'ما يشمله (اختياري)',
  'Works in': 'يعمل في',
  "Bookings in a category only count the workers in it, so a ramp booking never takes a mechanic's slot.":
    'لا تُحتسب في حجوزات الفئة إلا عمّالها، فلا يأخذ حجز المنزلق موعد الميكانيكي.',
  'from': 'من',

  // ── Admin lists and the vendor's job board ─────────────────
  'Service type': 'نوع الخدمة',
  'Packages': 'الباقات',
  'Add-ons': 'الإضافات',
  'Works in every category of their shop': 'يعمل في كل فئات المزوّد',
  'Service type details': 'تفاصيل نوع الخدمة',
  'All service types': 'كل أنواع الخدمة',
  'Add Details': 'إضافة التفاصيل',
  'Showing the workers in this category — {{count}} others work elsewhere in your shop.':
    'يُعرض عمّال هذه الفئة فقط — ويعمل {{count}} آخرون في فئات أخرى لديك.',
}
