/**
 * Arabic for the workshop's estimate / owner-approval flow (2026-12-11):
 * the Requests "Next step" column, the estimate builder, the estimates
 * timeline and request drawer, recording an approval in person, closing a
 * request, the work-order phase (inspection visit / repair) and the paused
 * "waiting for owner" state — see src/maint/components/MaintEstimates.tsx.
 * Also the backend's 400 messages for the flow, which the console shows as
 * toasts. Registered as fill-only in runtime.ts, so wording an existing
 * catalog already uses for the same English always wins.
 */
export const MAINT_ESTIMATE_ARABIC_MESSAGES: Record<string, string> = {
  // ── Kinds and states ───────────────────────────────────────
  'Inspection fee': 'رسوم الفحص',
  'Repair estimate': 'تقدير الإصلاح',
  'Additional work': 'أعمال إضافية',
  'inspection fee': 'رسوم الفحص',
  'repair': 'الإصلاح',
  'extra work': 'الأعمال الإضافية',
  'quote': 'عرض السعر',
  'Quote': 'عرض السعر',
  'Inspection visit': 'زيارة فحص',
  'Repair': 'إصلاح',
  'Awaiting owner': 'بانتظار المالك',
  'Declined by owner': 'رفضه المالك',
  'Withdrawn': 'مسحوب',
  'Replaced': 'استُبدل',
  'Approved in person': 'وافق حضورياً',
  'Approved in the app': 'وافق من التطبيق',
  'Approved {{amount}}': 'المعتمد {{amount}}',
  'Waiting {{amount}} · {{what}}': 'بانتظار {{amount}} · {{what}}',
  'Quote accepted': 'تم قبول عرض السعر',
  'Quote declined': 'تم رفض عرض السعر',
  'Awaiting customer': 'بانتظار العميل',

  // ── Next step ──────────────────────────────────────────────
  'Next step': 'الخطوة التالية',
  'New request — accept, decline or price it': 'طلب جديد — اقبله أو ارفضه أو سعّره',
  'Accept now, price to follow': 'اقبل الآن، والسعر لاحقاً',
  'Send estimate': 'إرسال تقدير',
  'Awaiting owner · {{amount}} ({{what}})': 'بانتظار المالك · {{amount}} ({{what}})',
  'Paused — waiting for owner to approve {{what}} · {{amount}}': 'متوقف — بانتظار موافقة المالك على {{what}} · {{amount}}',
  'Withdraw': 'سحب',
  'Record approval in person': 'تسجيل الموافقة حضورياً',
  'Inspection visit under way · {{code}}': 'زيارة الفحص جارية · {{code}}',
  'Work order {{code}} · {{status}}': 'أمر العمل {{code}} · {{status}}',
  'Open work order': 'فتح أمر العمل',
  'Send repair estimate': 'إرسال تقدير الإصلاح',
  'Repair agreed · {{amount}}': 'تم الاتفاق على الإصلاح · {{amount}}',
  'Create work order': 'إنشاء أمر عمل',
  'Inspection fee agreed · {{amount}}': 'تم الاتفاق على رسوم الفحص · {{amount}}',
  'Book inspection': 'حجز زيارة فحص',
  'Owner declined the price — send a revised estimate or close the request': 'رفض المالك السعر — أرسل تقديراً معدّلاً أو أغلق الطلب',
  'Send a revised estimate': 'إرسال تقدير معدّل',
  'Close request': 'إغلاق الطلب',
  'Decline request': 'رفض الطلب',
  'Accepted — price to follow': 'مقبول — السعر لاحقاً',
  'Job completed': 'اكتمل العمل',
  'More actions': 'إجراءات أخرى',
  'View details & estimates': 'التفاصيل والتقديرات',

  // ── Estimate builder ───────────────────────────────────────
  'What are you pricing?': 'ما الذي تسعّره؟',
  'A fixed fee to go and assess the job when it cannot be priced from the description.': 'رسوم ثابتة للذهاب وتقييم العمل عندما لا يمكن تسعيره من الوصف.',
  'Extra work found during the repair. A running job pauses until the owner answers.': 'أعمال إضافية ظهرت أثناء الإصلاح. يتوقف العمل الجاري حتى يردّ المالك.',
  'The price of the job itself. Once agreed, changes go as additional work.': 'سعر العمل نفسه. بعد الاتفاق عليه تُرسل التغييرات كأعمال إضافية.',
  'Needs an agreed repair price first.': 'يتطلب الاتفاق على سعر الإصلاح أولاً.',
  'A repair price is already agreed — send additional work instead.': 'تم الاتفاق على سعر الإصلاح — أرسل أعمالاً إضافية بدلاً من ذلك.',
  'Lines': 'البنود',
  'Add from your service menu…': 'أضف من قائمة خدماتك…',
  'Description': 'الوصف',
  'Type': 'النوع',
  'Qty': 'الكمية',
  'Unit price': 'سعر الوحدة',
  'Amount': 'المبلغ',
  'Labour': 'أجور العمل',
  'Parts': 'قطع الغيار',
  'Fee': 'رسوم',
  'Other': 'أخرى',
  'e.g. Replace raw-water impeller': 'مثال: استبدال مروحة مضخة مياه البحر',
  'Remove this line': 'حذف هذا البند',
  'Add line': 'إضافة بند',
  'Subtotal': 'المجموع الفرعي',
  'VAT added on the invoice': 'تُضاف ضريبة القيمة المضافة في الفاتورة',
  'Approved so far {{approved}} — with this, up to {{total}} can be billed.': 'المعتمد حتى الآن {{approved}} — مع هذا التقدير يمكن الفوترة حتى {{total}}.',
  'Notes for the owner': 'ملاحظات للمالك',
  'e.g. Includes sea trial. Parts subject to availability.': 'مثال: يشمل التجربة البحرية. القطع حسب التوفر.',
  'This replaces the {{what}} of {{amount}} still waiting for the owner.': 'يحلّ هذا محل {{what}} بقيمة {{amount}} الذي ما زال بانتظار المالك.',
  'The work order pauses until the owner answers, then carries on where it was.': 'يتوقف أمر العمل حتى يردّ المالك، ثم يُستأنف من حيث توقف.',
  'The owner approves or declines it in the BoatPro app. Work and billing never go past what they approve.': 'يوافق المالك عليه أو يرفضه في تطبيق BoatPro. لا يتجاوز العمل ولا الفوترة ما يوافق عليه.',
  'Send {{what}} · {{amount}}': 'إرسال {{what}} · {{amount}}',
  'Inspection visit and assessment': 'زيارة فحص وتقييم',
  'Add at least one line to the estimate': 'أضف بنداً واحداً على الأقل إلى التقدير',
  'Describe each line': 'صِف كل بند',
  'Each line needs a quantity above zero': 'يحتاج كل بند إلى كمية أكبر من صفر',
  'Each line needs a price': 'يحتاج كل بند إلى سعر',
  'The estimate total must be above zero': 'يجب أن يكون إجمالي التقدير أكبر من صفر',
  'Estimate sent — the job is paused until the owner answers': 'تم إرسال التقدير — العمل متوقف حتى يردّ المالك',
  'Estimate sent — the owner approves or declines it in the app': 'تم إرسال التقدير — يوافق عليه المالك أو يرفضه من التطبيق',
  'Could not send the estimate': 'تعذّر إرسال التقدير',

  // ── Approval in person ─────────────────────────────────────
  'Use this only when the owner approved in front of you. It counts as their approval and is kept in the audit log.': 'استخدم هذا فقط عندما يوافق المالك أمامك. يُحتسب موافقةً منه ويُحفظ في سجل التدقيق.',
  'How did the owner approve?': 'كيف وافق المالك؟',
  'e.g. Signed the estimate at the desk': 'مثال: وقّع على التقدير في المكتب',
  'Record approval': 'تسجيل الموافقة',
  'Say how the owner approved (e.g. "signed at the desk")': 'اذكر كيف وافق المالك (مثال: «وقّع في المكتب»)',
  'Approval recorded': 'تم تسجيل الموافقة',
  'Could not record the approval': 'تعذّر تسجيل الموافقة',

  // ── Decline / close ────────────────────────────────────────
  'Reason (the owner sees this)': 'السبب (يراه المالك)',
  'e.g. We do not service this engine type': 'مثال: لا نخدم هذا النوع من المحركات',
  'Give the owner a reason': 'اذكر سبباً للمالك',
  'Request closed': 'تم إغلاق الطلب',
  'Request declined': 'تم رفض الطلب',
  'The owner declined your price. You can send a revised estimate instead of closing the request.': 'رفض المالك سعرك. يمكنك إرسال تقدير معدّل بدلاً من إغلاق الطلب.',
  'Closing ends the request for the owner. If the price is the issue, send a revised estimate instead.': 'الإغلاق ينهي الطلب لدى المالك. إن كان السعر هو المشكلة فأرسل تقديراً معدّلاً بدلاً من ذلك.',

  // ── Timeline and drawer ────────────────────────────────────
  'No price sent yet.': 'لم يُرسل أي سعر بعد.',
  'Sent {{when}}': 'أُرسل {{when}}',
  'Answered {{when}}': 'تم الرد {{when}}',
  'Owner’s reason: {{reason}}': 'سبب المالك: {{reason}}',
  'Approved by owner': 'معتمد من المالك',
  'The most the job can be billed, before VAT': 'أقصى ما يمكن فوترته للعمل، قبل الضريبة',
  'Waiting for owner': 'بانتظار المالك',
  'Nothing waiting': 'لا شيء بالانتظار',
  'Estimates': 'التقديرات',
  'Estimates ({{count}})': 'التقديرات ({{count}})',

  // ── Work order phase ───────────────────────────────────────
  'Job type': 'نوع العمل',
  'Repair agreed · billed up to {{amount}}': 'تم الاتفاق على الإصلاح · فوترة حتى {{amount}}',
  'Needs the owner to approve a repair estimate first.': 'يتطلب موافقة المالك على تقدير الإصلاح أولاً.',
  'The repair is already agreed — create the repair work order.': 'تم الاتفاق على الإصلاح — أنشئ أمر عمل الإصلاح.',
  'Inspection fee agreed · billed {{amount}}': 'تم الاتفاق على رسوم الفحص · تُفوتر {{amount}}',
  'Needs an approved inspection fee, or book it as a free inspection.': 'يتطلب رسوم فحص موافقاً عليها، أو احجزه كفحص مجاني.',
  'Free inspection — no fee is charged for the visit. Send a repair estimate after assessing.': 'فحص مجاني — لا تُحتسب رسوم على الزيارة. أرسل تقدير الإصلاح بعد التقييم.',
  'Assign the technician and schedule from the work order.': 'عيّن الفني وحدّد الموعد من أمر العمل.',
  'Inspection visit booked': 'تم حجز زيارة الفحص',
  'For a customer request': 'لطلب عميل',
  'No request — walk-in job': 'بدون طلب — عمل مباشر',
  'The owner has not approved a price for this yet': 'لم يوافق المالك على سعر لهذا بعد',

  // ── Inside a work order ────────────────────────────────────
  'Owner approval': 'موافقة المالك',
  'Inspection visit · billed {{fee}} (the agreed inspection fee)': 'زيارة فحص · تُفوتر {{fee}} (رسوم الفحص المتفق عليها)',
  'Approved total {{amount}} · the invoice never goes over it': 'الإجمالي المعتمد {{amount}} · لا تتجاوزه الفاتورة أبداً',
  'Request approval for extra work': 'طلب موافقة على أعمال إضافية',
  'The job carries on where it was once the owner answers.': 'يُستأنف العمل من حيث توقف بعد رد المالك.',
  'Replace estimate': 'استبدال التقدير',
  'Estimate withdrawn': 'تم سحب التقدير',
  'Could not withdraw the estimate': 'تعذّر سحب التقدير',
  'Paused — waiting for owner · {{amount}}': 'متوقف — بانتظار المالك · {{amount}}',
  'Paused — waiting for the owner to answer the estimate. The job resumes where it was when they answer, or when you withdraw the estimate.':
    'متوقف — بانتظار رد المالك على التقدير. يُستأنف العمل من حيث توقف عند رده أو عند سحبك للتقدير.',
  'Completing this inspection visit bills the agreed inspection fee of {{fee}}, whatever hours are logged. To do the repair, send a repair estimate — once the owner approves it this job becomes the repair.':
    'إكمال زيارة الفحص هذه يفوتر رسوم الفحص المتفق عليها {{fee}} مهما كانت الساعات المسجلة. لتنفيذ الإصلاح أرسل تقدير الإصلاح — وبعد موافقة المالك يصبح هذا العمل هو الإصلاح.',
  'This is a free inspection: completing it bills nothing. To do the repair, send a repair estimate — once the owner approves it this job becomes the repair.':
    'هذا فحص مجاني: إكماله لا يفوتر شيئاً. لتنفيذ الإصلاح أرسل تقدير الإصلاح — وبعد موافقة المالك يصبح هذا العمل هو الإصلاح.',
  'Logged work comes to {{logged}}, {{over}} over what the owner approved. The invoice is capped at {{quote}} — request approval for extra work to charge more.':
    'العمل المسجّل يبلغ {{logged}}، أي بزيادة {{over}} عما وافق عليه المالك. الفاتورة محدودة بـ {{quote}} — اطلب موافقة على أعمال إضافية لتحصيل المزيد.',

  // ── Server messages shown as toasts ────────────────────────
  'The repair price is already agreed — send additional work instead of an inspection fee': 'تم الاتفاق على سعر الإصلاح — أرسل أعمالاً إضافية بدلاً من رسوم الفحص',
  'A repair price is already agreed — send the extra as additional work': 'تم الاتفاق على سعر الإصلاح — أرسل الزيادة كأعمال إضافية',
  'Additional work needs an agreed repair price first — send a repair estimate': 'الأعمال الإضافية تتطلب سعر إصلاح متفقاً عليه أولاً — أرسل تقدير الإصلاح',
  'This estimate is no longer waiting for an answer': 'لم يعد هذا التقدير بانتظار رد',
  'Only an estimate waiting for an answer can be withdrawn': 'لا يمكن سحب إلا التقدير الذي ينتظر رداً',
  'Estimate not found': 'التقدير غير موجود',
  'The owner has not approved a repair price yet. Send an estimate first, or book an inspection visit to assess the job.':
    'لم يوافق المالك على سعر الإصلاح بعد. أرسل تقديراً أولاً، أو احجز زيارة فحص لتقييم العمل.',
  'An inspection visit needs the owner to approve an inspection fee first — or book it as a free inspection.':
    'زيارة الفحص تتطلب موافقة المالك على رسوم الفحص أولاً — أو احجزها كفحص مجاني.',
  'This request already has a work order': 'لهذا الطلب أمر عمل بالفعل',
}
