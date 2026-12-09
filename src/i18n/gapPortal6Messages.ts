/**
 * Arabic for fixed vocabulary that the portal prints from backend enum values
 * (boat category, engine type, hull material, safety and navigation equipment,
 * fuel type, facilities) after turning `snake_case` into words. These were
 * rendered raw in English in Arabic. Registered fill-only in runtime.ts, so any
 * earlier translation of the same phrase wins.
 */
export const GAP_PORTAL_6_ARABIC_MESSAGES: Record<string, string> = {
  // Boat categories
  'sailing boat': 'قارب شراعي',
  'motorboat': 'قارب بمحرك',
  'yacht': 'يخت',
  'jet ski': 'دراجة مائية',
  'car jet': 'سيارة مائية',
  'sports jet boat': 'قارب نفاث رياضي',
  'floating restaurant': 'مطعم عائم',
  'water bus': 'حافلة مائية',
  'cruise ship': 'سفينة سياحية',

  // Engine types
  'outboard': 'محرك خارجي',
  'inboard': 'محرك داخلي',
  'sterndrive': 'دفع مؤخرة',
  'jet drive': 'دفع نفاث',
  'pod drive': 'دفع بودات',
  'sail with auxiliary': 'شراعي بمحرك مساعد',
  'electric': 'كهربائي',
  'hybrid': 'هجين',

  // Fuel types
  'petrol': 'بنزين',
  'diesel': 'ديزل',
  'lpg': 'غاز البترول المسال',

  // Hull materials
  'fiberglass': 'ألياف زجاجية',
  'aluminium': 'ألمنيوم',
  'steel': 'فولاذ',
  'wood': 'خشب',
  'composite': 'مواد مركبة',
  'inflatable': 'قابل للنفخ',
  'ferrocement': 'خرسانة مسلحة رقيقة',

  // Navigation equipment
  'gps': 'GPS',
  'chartplotter': 'راسم الخرائط',
  'radar': 'رادار',
  'ais': 'AIS',
  'autopilot': 'طيار آلي',
  'depth sounder': 'مقياس العمق',
  'fish finder': 'كاشف الأسماك',
  'vhf radio': 'جهاز لاسلكي VHF',
  'satellite phone': 'هاتف فضائي',
  'compass': 'بوصلة',

  // Safety equipment
  'life jackets': 'سترات نجاة',
  'life raft': 'طوف نجاة',
  'life ring': 'عوامة نجاة',
  'fire extinguisher': 'طفاية حريق',
  'fire blanket': 'بطانية إطفاء',
  'epirb': 'مرسل الاستغاثة EPIRB',
  'flares': 'مشاعل استغاثة',
  'first aid kit': 'حقيبة إسعافات أولية',
  'bilge pump': 'مضخة تفريغ المياه',
  'emergency beacon': 'منارة طوارئ',
  'defibrillator': 'جهاز صدمات القلب',
  'oxygen kit': 'طقم أكسجين',

  // Boat status
  'out of service': 'خارج الخدمة',
  'needs review': 'بحاجة إلى مراجعة',
}
