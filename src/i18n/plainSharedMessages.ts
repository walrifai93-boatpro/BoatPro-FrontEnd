/**
 * Arabic for the plain-language rewrite of the shared reports, inbox, support, async and UI
 * (2026-10-26): English reworded so non-technical people can read it. Keys are
 * the new English exactly as written in the source. Registered fill-only in
 * runtime.ts.
 */
export const PLAIN_SHARED_ARABIC_MESSAGES: Record<string, string> = {
  // ── Errors (async/errors.ts) ──
  "We couldn't find this. It may have been removed — refresh the page and try again.": 'لم نعثر على هذا العنصر. ربما تمت إزالته — حدّث الصفحة وحاول مرة أخرى.',
  "Your account isn't allowed to do this. Ask your account owner or BoatPro support if you need access.": 'لا يُسمح لحسابك بتنفيذ هذا الإجراء. اطلب الصلاحية من مالك الحساب أو من دعم BoatPro إذا كنت بحاجة إليها.',
  'Longest boat accepted': 'أطول قارب مقبول',
  'Boat length': 'طول القارب',
  'Boat width': 'عرض القارب',
  'Depth below waterline': 'العمق تحت خط الماء',
  'Service type': 'نوع الخدمة',
  'Item code': 'رمز الصنف',
  'Delivery time (days)': 'مدة التوريد (بالأيام)',
  'Expected arrival': 'موعد الوصول المتوقع',
  'Expected departure': 'موعد المغادرة المتوقع',
  'This is required': 'هذا الحقل مطلوب',
  'Enter a whole number': 'أدخل رقمًا صحيحًا بدون كسور',
  'Enter a number': 'أدخل رقمًا',
  'Enter a valid date': 'أدخل تاريخًا صحيحًا',
  'Choose yes or no': 'اختر نعم أو لا',
  'Must be {{value}} or more': 'يجب أن يكون {{value}} أو أكثر',
  'Must be more than {{value}}': 'يجب أن يكون أكبر من {{value}}',
  'Must be {{value}} or less': 'يجب أن يكون {{value}} أو أقل',
  'Must be less than {{value}}': 'يجب أن يكون أقل من {{value}}',
  'Must be at least {{count}} characters long': 'يجب ألا يقل عن {{count}} أحرف',
  'Must be {{count}} characters or fewer': 'يجب ألا يزيد على {{count}} حرفًا',
  'Add at least {{count}}': 'أضف {{count}} على الأقل',
  'Add no more than {{count}}': 'لا تضف أكثر من {{count}}',
  'Choose one of the options in the list': 'اختر أحد الخيارات من القائمة',
  'Enter a valid email address': 'أدخل بريدًا إلكترونيًا صحيحًا',
  'Enter a full web address, starting with https://': 'أدخل عنوان الموقع كاملًا، بدءًا بـ https://',
  '(and {{count}} more to fix)': '(و{{count}} أخرى تحتاج إلى تصحيح)',

  // ── Uploads and confirm dialogs ──
  'Finishing up…': 'جارٍ الإنهاء…',
  'Upload progress for {{name}}': 'تقدم رفع {{name}}',
  '{{done}} of {{total}} files uploaded': 'تم رفع {{done}} من أصل {{total}} ملفات',
  '{{count}} could not be uploaded': 'تعذر رفع {{count}}',
  'Try the failed ones again': 'أعد محاولة الملفات التي تعذر رفعها',

  // ── Reports Center: topics and report descriptions ──
  'Documents & safety': 'المستندات والسلامة',
  'The whole platform at a glance — money, providers and what needs attention today.': 'المنصة كلها في لمحة — الأموال ومزودو الخدمة وما يحتاج إلى اهتمامك اليوم.',
  'BoatPro fee and plan income by period and provider, as an Excel file.': 'دخل رسوم BoatPro والباقات حسب الفترة ومزود الخدمة، في ملف Excel.',
  'BoatPro fees charged on bookings — paid and still owed.': 'رسوم BoatPro على الحجوزات — المدفوعة وما زال مستحقًا.',
  'Total sales, BoatPro fees and what the provider keeps, month by month.': 'إجمالي المبيعات ورسوم BoatPro وما يتبقى لمزود الخدمة، شهرًا بشهر.',
  "Money sent to the provider's bank account, and money still waiting to be sent.": 'الأموال المحوّلة إلى الحساب البنكي لمزود الخدمة، والأموال التي لم تُحوَّل بعد.',
  'Monthly statements of BoatPro fees — billed, paid and still owed.': 'كشوف شهرية برسوم BoatPro — المفوترة والمدفوعة وما زال مستحقًا.',
  'Sales, VAT collected and totals, ready for your tax return.': 'المبيعات وضريبة القيمة المضافة المحصّلة والإجماليات، جاهزة لإقرارك الضريبي.',
  'What each fuel sold for against what it cost — the profit on each one.': 'سعر بيع كل نوع وقود مقابل تكلفته — والربح من كل نوع.',
  'Active and expired plans, and how much they bring in each month.': 'الباقات النشطة والمنتهية، وما تدرّه من دخل كل شهر.',
  'How often each boat is booked compared with how often it could be.': 'عدد مرات حجز كل قارب مقارنةً بما كان يمكن حجزه.',
  'How full the berths are, and what they earn.': 'مدى امتلاء الأرصفة، وما تحققه من دخل.',
  'Repair jobs by technician and how they ended.': 'أعمال الإصلاح حسب الفني وكيف انتهت.',
  'Fuel orders served — how long they took, how much fuel, and any delays.': 'طلبات الوقود المنفذة — المدة التي استغرقتها وكمية الوقود وأي تأخير.',
  'Repair requests — how many got a price, were accepted, declined or finished.': 'طلبات الإصلاح — كم منها حصل على سعر، وكم قُبل أو رُفض أو اكتمل.',
  'Guests checked in as they boarded.': 'الضيوف الذين سُجّل وصولهم عند الصعود إلى القارب.',
  'Ratings, how many of each star, and how often reviews got a reply.': 'التقييمات، وعدد كل فئة من النجوم، وكم مرة تم الرد على التقييمات.',
  'Loyalty levels, and points earned and spent.': 'مستويات الولاء، والنقاط المكتسبة والمستخدمة.',
  'How full each tank is, and when to order more.': 'مدى امتلاء كل خزان، ومتى يجب طلب المزيد.',
  'How the automatic document checks went, and which ones a person had to review.': 'نتائج الفحص التلقائي للمستندات، وأيها احتاج إلى مراجعة شخص.',
  'Fraud alerts, disputes and warning signs for each provider.': 'تنبيهات الاحتيال والنزاعات وعلامات التحذير لكل مزود خدمة.',
  'How many support requests came in, and how fast they were answered and solved.': 'عدد طلبات الدعم الواردة، ومدى سرعة الرد عليها وحلها.',
  'This file is {{size}} MB, which is too big. Choose a file under {{limit}} MB.': 'حجم هذا الملف {{size}} ميغابايت، وهو أكبر من المسموح. اختر ملفًا أصغر من {{limit}} ميغابايت.',
}
