/**
 * Arabic for the maintenance-trade screens (2026-12-11): the admin's
 * Maintenance trades page (main list + workshop trades), the workshop's trade
 * editor on Workshop Profile and Settings, and the trade pickers that now
 * offer the workshop's own list. Registered as fill-only in runtime.ts, so
 * wording an existing catalog already uses for the same English always wins.
 */
export const MAINT_TRADE_ARABIC_MESSAGES: Record<string, string> = {
  // ── Admin: Maintenance trades ──────────────────────────────
  'Maintenance trades': 'تخصصات الصيانة',
  "The trades workshops offer and boaters search by. Trades added to new workshops are on every workshop's list until it edits its own; a workshop can remove any trade and add its own.":
    'التخصصات التي تقدّمها الورش ويبحث بها ملاك القوارب. التخصصات المضافة للورش الجديدة تظهر في قائمة كل ورشة حتى تعدّل قائمتها؛ ويمكن لأي ورشة إزالة أي تخصص وإضافة تخصصاتها الخاصة.',
  'Removing a trade from a workshop, or switching one off here, only hides it from boaters. Bookings, work orders and service history keep the trade they were made with.':
    'إزالة تخصص من ورشة أو إيقافه هنا يخفيه عن ملاك القوارب فقط. تحتفظ الحجوزات وأوامر العمل وسجل الخدمة بالتخصص الذي أُنشئت به.',
  'Main list': 'القائمة الرئيسية',
  'Workshop trades': 'تخصصات الورش',
  'Could not load the trades': 'تعذّر تحميل التخصصات',
  'Add trade': 'إضافة تخصص',
  'Add a trade': 'إضافة تخصص',
  'Edit trade': 'تعديل التخصص',
  'Switch off "{{name}}"?': 'إيقاف «{{name}}»؟',
  'Boaters stop seeing it and workshops can no longer pick it. Past jobs, technicians and roles keep its name. You can switch it back on any time.':
    'لن يراه ملاك القوارب ولن تتمكن الورش من اختياره. تحتفظ الأعمال السابقة والفنيون والأدوار باسمه. يمكنك تشغيله مجدداً في أي وقت.',
  'Switch off': 'إيقاف',
  'Switch on': 'تشغيل',
  '"{{name}}" switched off': 'تم إيقاف «{{name}}»',
  '"{{name}}" is on again': 'أصبح «{{name}}» مفعّلاً مجدداً',
  '"{{name}}" is no longer added to new workshops': 'لم يعد «{{name}}» يُضاف إلى الورش الجديدة',
  '"{{name}}" is now added to new workshops': 'أصبح «{{name}}» يُضاف إلى الورش الجديدة',
  'Nothing uses this trade yet, so it can be removed for good. Workshops that list it lose it from their list.':
    'لا شيء يستخدم هذا التخصص بعد، لذا يمكن حذفه نهائياً. ويُزال من قوائم الورش التي تعرضه.',
  'Promote "{{name}}" to the main list?': 'نقل «{{name}}» إلى القائمة الرئيسية؟',
  'Every workshop can then switch it on. The workshop that made it keeps it on its list, with its technicians and jobs. It is not added to new workshops until you turn that on.':
    'ستتمكن كل الورش من تفعيله. وتحتفظ الورشة التي أنشأته به في قائمتها مع فنييها وأعمالها. ولا يُضاف إلى الورش الجديدة حتى تفعّل ذلك.',
  'Promote': 'نقل',
  'Promote to main list': 'نقل إلى القائمة الرئيسية',
  '"{{name}}" is on the main list now': 'أصبح «{{name}}» في القائمة الرئيسية',
  'Could not promote': 'تعذّر النقل',
  'Give the trade an English name': 'أدخل اسماً إنجليزياً للتخصص',
  '"{{name}}" added — new workshops get it on their list': 'تمت إضافة «{{name}}» — ستظهر في قوائم الورش الجديدة',
  '"{{name}}" added — workshops can switch it on': 'تمت إضافة «{{name}}» — يمكن للورش تفعيله',
  'Built-in trades cannot be deleted — switch it off instead': 'لا يمكن حذف التخصصات الأساسية — أوقفه بدلاً من ذلك',
  'This trade is in use — switch it off instead': 'هذا التخصص مستخدم — أوقفه بدلاً من ذلك',
  'Short name:': 'الاسم المختصر:',
  'Added to new workshops': 'يُضاف إلى الورش الجديدة',
  'Trades added to new workshops are on every new workshop’s list, and on the list of any workshop that never edited its own.':
    'التخصصات المضافة للورش الجديدة تظهر في قائمة كل ورشة جديدة، وفي قائمة أي ورشة لم تعدّل قائمتها أبداً.',
  'On every new workshop’s list, and on the list of any workshop that never edited its own. Workshops can still remove it.':
    'يظهر في قائمة كل ورشة جديدة، وفي قائمة أي ورشة لم تعدّل قائمتها أبداً. ويمكن للورش إزالته.',
  'Trades workshops added for themselves. Only that workshop offers one. Promote a trade to put it on the main list for every workshop; switch it off to hide it from boaters.':
    'تخصصات أضافتها الورش لنفسها، ولا تقدّم كلاً منها إلا ورشته. انقل التخصص ليصبح في القائمة الرئيسية لكل الورش، أو أوقفه لإخفائه عن ملاك القوارب.',
  'No workshop has added a trade of its own yet.': 'لم تُضف أي ورشة تخصصاً خاصاً بها بعد.',
  'Unknown workshop': 'ورشة غير معروفة',
  'The stored key is made from the English name and never changes, so renaming later is safe. Leave the Arabic blank and it is translated for you.':
    'يُنشأ المعرّف المخزّن من الاسم الإنجليزي ولا يتغير أبداً، لذا فإعادة التسمية لاحقاً آمنة. اترك الاسم العربي فارغاً وسيُترجم تلقائياً.',
  'On': 'مفعّل',
  'Off: boaters do not see it and workshops cannot pick it. Past jobs keep its name.':
    'عند الإيقاف: لا يراه ملاك القوارب ولا تستطيع الورش اختياره. وتحتفظ الأعمال السابقة باسمه.',
  'workshop lists it': 'ورشة تعرضه',
  'workshops list it': 'ورش تعرضه',
  'technician': 'فني',
  'technicians': 'فنيين',
  'role': 'دور',
  'roles': 'أدوار',
  'booking': 'حجز',
  'bookings': 'حجوزات',
  'work order': 'أمر عمل',
  'work orders': 'أوامر عمل',
  'service record': 'سجل خدمة',
  'service records': 'سجلات خدمة',
  'Not used yet': 'غير مستخدم بعد',

  // ── Workshop: trade editor ─────────────────────────────────
  'Could not load your trades': 'تعذّر تحميل تخصصاتك',
  'Keep at least one trade on your list — boaters cannot find a workshop with none':
    'أبقِ تخصصاً واحداً على الأقل في قائمتك — لا يستطيع ملاك القوارب العثور على ورشة بلا تخصصات',
  'Your trades are saved': 'تم حفظ تخصصاتك',
  'Could not save your trades': 'تعذّر حفظ تخصصاتك',
  '"{{name}}" added to your trades': 'تمت إضافة «{{name}}» إلى تخصصاتك',
  '"{{name}}" is already on the main list — it is switched on below. Save to keep it.':
    '«{{name}}» موجود في القائمة الرئيسية — تم تفعيله أدناه. احفظ للإبقاء عليه.',
  'Could not add that trade': 'تعذّرت إضافة هذا التخصص',
  '"{{name}}" saved': 'تم حفظ «{{name}}»',
  'Could not save that trade': 'تعذّر حفظ هذا التخصص',
  'Delete "{{name}}"?': 'حذف «{{name}}»؟',
  'It comes off your list and boaters stop seeing it. Jobs and technicians that already use it keep its name.':
    'سيُزال من قائمتك ولن يراه ملاك القوارب. وتحتفظ الأعمال والفنيون الذين يستخدمونه باسمه.',
  '"{{name}}" is switched off — past jobs still show it': 'تم إيقاف «{{name}}» — ما زالت الأعمال السابقة تعرضه',
  '"{{name}}" deleted': 'تم حذف «{{name}}»',
  'Could not delete that trade': 'تعذّر حذف هذا التخصص',
  "No technician yet — assign one when a request comes in": 'لا يوجد فني بعد — عيّن فنيًا عند وصول طلب',
  'Loading trades…': 'جارٍ تحميل التخصصات…',
  'Try again': 'حاول مجدداً',
  'Type a name for the trade, in English or Arabic': 'اكتب اسماً للتخصص بالإنجليزية أو العربية',
  'Switch on the trades your workshop does. Boaters search and filter workshops by these. Removing a trade hides it from boaters; past jobs keep their trade.':
    'فعّل التخصصات التي تقدّمها ورشتك. يبحث ملاك القوارب عن الورش ويصفّونها بها. إزالة تخصص تخفيه عن ملاك القوارب، وتحتفظ الأعمال السابقة بتخصصها.',
  'You are on the standard list: it follows the trades BoatPro adds to every workshop until you save your own.':
    'أنت على القائمة القياسية: تتبع التخصصات التي يضيفها BoatPro لكل ورشة حتى تحفظ قائمتك الخاصة.',
  '{{count}} on your list': '{{count}} في قائمتك',
  '{{count}} with no technician yet': '{{count}} بلا فني بعد',
  'Unsaved changes': 'تغييرات غير محفوظة',
  'Trades on the BoatPro list': 'تخصصات قائمة BoatPro',
  'Switched off by BoatPro': 'أوقفه BoatPro',
  'Your own trades': 'تخصصاتك الخاصة',
  'For work the list above does not cover. Only your workshop offers these.':
    'للأعمال التي لا تشملها القائمة أعلاه. لا تقدّمها إلا ورشتك.',
  'Add your own trade': 'أضف تخصصك الخاص',
  'e.g. Gyro stabilisers': 'مثال: مثبتات الجيروسكوب',
  'One name is enough — the other language is translated for you.': 'يكفي اسم واحد — تُترجم اللغة الأخرى تلقائياً.',
  'No trades of your own yet.': 'لا توجد تخصصات خاصة بك بعد.',
  'Rename': 'إعادة تسمية',
  'Switched off (kept for past jobs):': 'موقوفة (محفوظة للأعمال السابقة):',
  'Undo changes': 'تراجع عن التغييرات',
  'Save trades': 'حفظ التخصصات',

  // ── Workshop Profile / Settings ────────────────────────────
  '{{count}} trades on your list': '{{count}} تخصصات في قائمتك',
  'The trades boaters find you by': 'التخصصات التي يجدك بها ملاك القوارب',
  'No trades on your list yet': 'لا توجد تخصصات في قائمتك بعد',
  'Switch on the trades you do (engines, electronics, hull…) so boaters searching for them find your workshop.':
    'فعّل التخصصات التي تقدّمها (المحركات، الإلكترونيات، الهيكل…) ليجد ملاك القوارب ورشتك عند البحث عنها.',
  'Trades marked like this have no technician yet. Boaters can still request them — assign a technician when you accept the job.':
    'التخصصات المعلّمة بهذه العلامة لا يغطيها فني بعد. لا يزال بإمكان ملاك القوارب طلبها — عيّن فنيًا عند قبول العمل.',
  // ── Admin: delete, archive, restore ─────────────────────────
  'Archived': 'المؤرشفة',
  "It disappears from every workshop's list and from boaters. If any job, invoice or service history used it, it moves to Archived so their records keep its name, and you can restore it from there.":
    'سيختفي من قائمة كل ورشة ومن ملاك القوارب. إذا استُخدم في أي عمل أو فاتورة أو سجل خدمة فسينتقل إلى المؤرشفة لتحتفظ سجلاتها باسمه، ويمكنك استعادته من هناك.',
  '"{{name}}" moved to Archived': 'نُقل «{{name}}» إلى المؤرشفة',
  'Restore': 'استعادة',
  '"{{name}}" restored': 'تمت استعادة «{{name}}»',
  'Deleted trades. Jobs, invoices and service history that used them keep their names. Restore one to put it back — a main trade marked "added to new workshops" returns to every workshop still on the defaults, and a workshop trade returns to its workshop.':
    'التخصصات المحذوفة. تحتفظ الأعمال والفواتير وسجلات الخدمة التي استخدمتها بأسمائها. استعد أي تخصص لإعادته — التخصص الرئيسي المُضاف للورش الجديدة يعود إلى كل ورشة ما زالت على القائمة الافتراضية، وتخصص الورشة يعود إلى ورشته.',
  'Nothing is archived.': 'لا يوجد شيء مؤرشف.',
  'Main trade': 'تخصص رئيسي',
  'Older specialisations': 'التخصصات السابقة',
  'Saved before trades existed. Boaters no longer search by these — switch on the matching trades above.':
    'حُفظت قبل وجود التخصصات. لم يعد ملاك القوارب يبحثون بها — فعّل التخصصات المطابقة أعلاه.',
  "Only the trades on your workshop's list. Add more under Workshop Profile → Service Specializations & Categories.":
    'التخصصات الموجودة في قائمة ورشتك فقط. أضف المزيد من ملف الورشة ← تخصصات الخدمة والفئات.',
}
