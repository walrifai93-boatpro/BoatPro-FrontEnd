/**
 * Arabic for coupon codes: a business's own booking codes (marina, fuel and
 * maintenance portals) and BoatPro's plan codes (admin). Registered fill-only
 * in runtime.ts, so wording an existing catalog already uses wins.
 */
export const COUPON_ARABIC_MESSAGES: Record<string, string> = {
  // ── Menus and page headers ──
  'Coupons': 'القسائم',
  'Coupons & plan codes': 'القسائم ورموز الخطط',
  'Coupon codes': 'رموز الخصم',
  'Coupons & promotions': 'القسائم والعروض',
  'Discount codes boat providers enter when they lease a berth, book one by the day or hour, or book a marina service.':
    'رموز خصم يُدخلها مقدمو خدمات القوارب عند استئجار مرسى أو حجزه باليوم أو بالساعة أو عند حجز خدمة من المرسى.',
  'Discount codes boat providers enter when they lease a berth or book one by the day or hour.':
    'رموز خصم يُدخلها مقدمو خدمات القوارب عند استئجار مرسى أو حجزه باليوم أو بالساعة.',
  'Discount codes boat providers enter when they request work. The discount is worked out on your quote and taken off the invoice before VAT.':
    'رموز خصم يُدخلها مقدمو خدمات القوارب عند طلب العمل. يُحسب الخصم على عرض السعر الذي تقدمه ويُخصم من الفاتورة قبل ضريبة القيمة المضافة.',
  'Discount codes boat providers enter when they book with you. Taken off before VAT.':
    'رموز خصم يُدخلها مقدمو خدمات القوارب عند الحجز لديك. تُخصم قبل ضريبة القيمة المضافة.',
  'Codes boat providers enter when they order fuel. Taken off the fuel before levies and VAT.':
    'رموز يُدخلها مقدمو خدمات القوارب عند طلب الوقود. تُخصم من سعر الوقود قبل الرسوم وضريبة القيمة المضافة.',

  // ── What a code applies to ──
  'Berth leases': 'عقود استئجار المراسي',
  'Hourly and daily berth bookings': 'حجوزات المراسي بالساعة واليوم',
  'Berth bookings': 'حجوزات المراسي',
  'Marina services': 'خدمات المرسى',
  'Fuel orders': 'طلبات الوقود',
  'Maintenance jobs': 'أعمال الصيانة',
  'Provider plans': 'خطط مقدمي الخدمات',
  'Everything': 'الكل',
  'Trips': 'الرحلات',
  'Berth lease': 'عقد استئجار مرسى',
  'Berth booking': 'حجز مرسى',
  'Marina service': 'خدمة مرسى',
  'Fuel order': 'طلب وقود',
  'Maintenance job': 'عمل صيانة',
  'Trip': 'رحلة',
  'Plan': 'الخطة',

  // ── Code cards ──
  'New code': 'رمز جديد',
  '{{amount}} off': 'خصم {{amount}}',
  '{{pct}}% off': 'خصم {{pct}}٪',
  'up to {{amount}}': 'بحد أقصى {{amount}}',
  'expires {{date}}': 'ينتهي في {{date}}',
  'no expiry': 'بلا تاريخ انتهاء',
  '{{n}} per customer': '{{n}} لكل عميل',
  'used': 'مستخدم',
  'Who used it': 'من استخدمه',
  'Switch off': 'إيقاف',
  'Switch on': 'تشغيل',
  'Active': 'نشط',
  'Off': 'متوقف',
  'Expired': 'منتهي',
  'Loading codes…': 'جارٍ تحميل الرموز…',
  'No codes yet. Create one to offer boat providers a discount.': 'لا توجد رموز بعد. أنشئ رمزًا لتقديم خصم لمقدمي خدمات القوارب.',
  '{{code}} switched off': 'تم إيقاف {{code}}',
  '{{code}} switched on': 'تم تشغيل {{code}}',
  'Code {{code}} created': 'تم إنشاء الرمز {{code}}',
  'Delete {{code}}?': 'حذف {{code}}؟',
  'This code has been used, so it will be switched off and kept for the orders that used it.':
    'تم استخدام هذا الرمز، لذا سيتم إيقافه والاحتفاظ به للطلبات التي استخدمته.',
  'Boat providers will no longer be able to use it.': 'لن يتمكن مقدمو خدمات القوارب من استخدامه بعد الآن.',
  'Could not load your codes': 'تعذر تحميل رموزك',
  'Could not create the code': 'تعذر إنشاء الرمز',
  'Could not update the code': 'تعذر تحديث الرمز',
  'Could not delete the code': 'تعذر حذف الرمز',

  // ── New code form ──
  '🎟️ New coupon code': '🎟️ رمز خصم جديد',
  'e.g. SUMMER10': 'مثال: SUMMER10',
  'Codes are unique across BoatPro. If one is taken, try another.': 'الرموز فريدة على مستوى BoatPro. إذا كان الرمز مستخدمًا، جرّب رمزًا آخر.',
  'e.g. Summer season offer': 'مثال: عرض موسم الصيف',
  'Percentage off': 'نسبة خصم',
  'Amount off (SAR)': 'مبلغ خصم (ريال)',
  'Max SAR off (optional)': 'الحد الأقصى للخصم بالريال (اختياري)',
  'Applies to': 'ينطبق على',
  'Total uses': 'إجمالي مرات الاستخدام',
  'Per customer': 'لكل عميل',
  'Create code': 'إنشاء الرمز',
  'Enter a code of at least 2 characters': 'أدخل رمزًا من حرفين على الأقل',
  'Enter a percentage between 1 and 100': 'أدخل نسبة بين 1 و100',
  'Enter the amount off in SAR': 'أدخل مبلغ الخصم بالريال',

  // ── Who used a code ──
  'Who used {{code}}': 'من استخدم {{code}}',
  'Nobody has used this code yet.': 'لم يستخدم أحد هذا الرمز بعد.',
  'A boat provider': 'مقدم خدمة قوارب',
  'Cancelled · use given back': 'أُلغي · أُعيدت مرة الاستخدام',

  // ── Admin: plan codes ──
  'Plan codes': 'رموز الخطط',
  'Plan codes lower a provider’s subscription price or commission. Booking codes belong to each business.':
    'تخفّض رموز الخطط سعر اشتراك مقدم الخدمة أو عمولته. أما رموز الحجز فتخص كل نشاط تجاري.',
  'Providers enter these at registration or on their plan screen. One plan offer at a time; codes do not stack.':
    'يُدخلها مقدمو الخدمات عند التسجيل أو في شاشة الخطة. عرض واحد للخطة في كل مرة، ولا تُجمع الرموز.',
  'Booking codes': 'رموز الحجز',
  'Issued by marinas, fuel stations, workshops and boat providers for their own sales. Each one works only with the business that issued it.':
    'تصدرها المراسي ومحطات الوقود والورش ومقدمو خدمات القوارب لمبيعاتهم. يعمل كل رمز فقط لدى النشاط الذي أصدره.',
  'New plan code': 'رمز خطة جديد',
  '🎟️ New plan code': '🎟️ رمز خطة جديد',
  'Create plan code': 'إنشاء رمز الخطة',
  'Plan code {{code}} created': 'تم إنشاء رمز الخطة {{code}}',
  'No plan codes yet.': 'لا توجد رموز خطط بعد.',
  'No booking codes yet.': 'لا توجد رموز حجز بعد.',
  'Gives': 'يمنح',
  'Never': 'أبدًا',
  'e.g. LAUNCH20': 'مثال: LAUNCH20',
  'Title shown to the provider': 'العنوان الذي يظهر لمقدم الخدمة',
  'e.g. Launch offer': 'مثال: عرض الإطلاق',
  'Discounts': 'يخفّض',
  'Subscription price': 'سعر الاشتراك',
  'Commission rate': 'نسبة العمولة',
  'Offer': 'العرض',
  'Value': 'القيمة',
  'Billing periods': 'فترات الفوترة',
  'Months': 'الأشهر',
  'iOS product id': 'معرّف منتج iOS',
  'iOS product': 'منتج iOS',
  'Per provider': 'لكل مقدم خدمة',
  'New plan price': 'سعر الخطة الجديد',
  'Percentage off the price': 'نسبة خصم من السعر',
  'Amount off the price': 'مبلغ خصم من السعر',
  'New commission rate': 'نسبة العمولة الجديدة',
  'Percentage off the commission': 'نسبة خصم من العمولة',
  'New fee per booking (flat-fee plans)': 'رسوم جديدة لكل حجز (خطط الرسوم الثابتة)',
  'Subscription at {{amount}}': 'الاشتراك بسعر {{amount}}',
  '{{amount}} off the subscription': 'خصم {{amount}} من الاشتراك',
  'Commission at {{pct}}%': 'عمولة بنسبة {{pct}}٪',
  'Fee of {{amount}} per booking': 'رسوم {{amount}} لكل حجز',
  '{{pct}}% off the subscription': 'خصم {{pct}}٪ من الاشتراك',
  '{{pct}}% off the commission': 'خصم {{pct}}٪ من العمولة',
  'for {{n}} billing period(s)': 'لمدة {{n}} فترة فوترة',
  'for {{n}} month(s)': 'لمدة {{n}} شهر',
  'On iPhone, a discounted plan is bought as its own App Store product at the discounted price. Without one, iPhone providers pay the regular price.':
    'على iPhone، تُشترى الخطة المخفّضة كمنتج مستقل في App Store بالسعر المخفّض. بدونه يدفع مقدمو الخدمات على iPhone السعر العادي.',
  'Enter the offer value': 'أدخل قيمة العرض',
  'Enter how many billing periods it lasts': 'أدخل عدد فترات الفوترة التي يستمر خلالها',
  'Enter how many months it lasts': 'أدخل عدد الأشهر التي يستمر خلالها',
  'It has been used, so it will be switched off and kept.': 'تم استخدامه، لذا سيتم إيقافه والاحتفاظ به.',
  'Nobody will be able to use it.': 'لن يتمكن أحد من استخدامه.',
  'Could not load the codes': 'تعذر تحميل الرموز',
}
