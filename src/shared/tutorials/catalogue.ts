// ---------------------------------------------------------------------------
// The tutorial videos, and which console shows each one.
//
// The files are committed to the backend repo (`boatpro-backend/tutorials/`)
// and are never served openly: `GET /tutorials` returns links signed for the
// signed-in viewer that expire within minutes, for only the videos their role
// may watch (`boatpro-backend/src/routes/tutorial.routes.ts` holds those
// rules). This list adds the titles and descriptions.
//
// A console shows only the videos listed for it — never the whole catalogue.
// `boatpro-provider/src/tutorials/catalogue.ts` holds the provider app's share
// of the same list; keep the two in step when a video is added or renamed.
// ---------------------------------------------------------------------------
import { fileUrl, get, type Ok } from '../../api'

export type TutorialConsole = 'marina' | 'fuel' | 'maint' | 'admin'
export type TutorialLanguage = 'en' | 'ar'

type Bilingual = { en: string; ar: string }

export type Tutorial = {
  slug: string
  consoles: readonly TutorialConsole[]
  title: Bilingual
  description: Bilingual
  /** Running time per language, in whole minutes. The Arabic cut runs a little longer. */
  minutes: { en: number; ar: number }
}

export const TUTORIALS: readonly Tutorial[] = [
  {
    slug: '06-marina-portal',
    consoles: ['marina'],
    title: { en: 'Marina portal — full walkthrough', ar: 'بوابة المرسى — جولة كاملة' },
    description: {
      en: 'A tour of the marina console: the dashboard and live dock map, berths, reservations, arrivals and departures, billing, reports and settings.',
      ar: 'جولة في بوابة المرسى: لوحة التحكم وخريطة الرصيف المباشرة، والمراسي، والحجوزات، والوصول والمغادرة، والفواتير، والتقارير، والإعدادات.',
    },
    minutes: { en: 9, ar: 10 },
  },
  {
    slug: '07-fuel-portal',
    consoles: ['fuel'],
    title: { en: 'Fuel portal — full walkthrough', ar: 'بوابة الوقود — جولة كاملة' },
    description: {
      en: 'Running a fuel station on BoatPro: the station profile, tanks and inventory, pricing, fuel booking requests and their management, billing and reports.',
      ar: 'تشغيل محطة وقود على BoatPro: ملف المحطة، والخزانات والمخزون، والتسعير، وطلبات حجز الوقود وإدارتها، والفواتير والتقارير.',
    },
    minutes: { en: 12, ar: 13 },
  },
  {
    slug: '08-maintenance-portal',
    consoles: ['maint'],
    title: { en: 'Maintenance portal — full walkthrough', ar: 'بوابة الصيانة — جولة كاملة' },
    description: {
      en: 'Running a workshop on BoatPro: requests and work orders, inspections, technicians, parts and the service catalogue, billing and reports.',
      ar: 'تشغيل ورشة صيانة على BoatPro: الطلبات وأوامر العمل، والفحوصات، والفنيون، وقطع الغيار وكتالوج الخدمات، والفواتير والتقارير.',
    },
    minutes: { en: 13, ar: 13 },
  },
  {
    slug: '09-portal-workers',
    consoles: ['marina', 'fuel', 'maint'],
    title: { en: 'Portal workers — marina, fuel and maintenance staff', ar: 'موظفو البوابات — طاقم المرسى والوقود والصيانة' },
    description: {
      en: 'How an owner invites staff and chooses what each person can open, and what staff see when they sign in.',
      ar: 'كيف يدعو المالك الموظفين ويحدد ما يمكن لكل شخص فتحه، وما يراه الموظفون عند تسجيل الدخول.',
    },
    minutes: { en: 8, ar: 8 },
  },
  {
    slug: '10-admin-platform',
    consoles: ['admin'],
    title: { en: 'Admin panel, part 1 — the platform', ar: 'لوحة الإدارة، الجزء الأول — المنصة' },
    description: {
      en: 'The platform side of the admin console: the executive dashboard, payments and payouts, packages and pricing, reports, team and access, and platform settings.',
      ar: 'الجانب الخاص بالمنصة في لوحة الإدارة: لوحة القيادة، والمدفوعات والتحويلات، والباقات والأسعار، والتقارير، والفريق والصلاحيات، وإعدادات المنصة.',
    },
    minutes: { en: 13, ar: 14 },
  },
  {
    slug: '11-admin-providers-customers',
    consoles: ['admin'],
    title: { en: 'Admin panel, part 2 — providers and customers', ar: 'لوحة الإدارة، الجزء الثاني — مقدّمو الخدمة والعملاء' },
    description: {
      en: 'Managing each kind of provider — boats, marinas, fuel and maintenance — from approvals and document checks to listings, bookings and revenue, plus customer accounts.',
      ar: 'إدارة كل نوع من مقدّمي الخدمة — القوارب والمراسي والوقود والصيانة — من الموافقات والتحقق من المستندات إلى القوائم والحجوزات والإيرادات، إضافة إلى حسابات العملاء.',
    },
    minutes: { en: 8, ar: 9 },
  },
  {
    slug: '12-support',
    // Covers each business's own help desk as well as the admin's side of support.
    consoles: ['admin', 'marina', 'fuel', 'maint'],
    title: { en: 'Support — AI, agents, business desks and admin', ar: 'الدعم — المساعد الذكي والوكلاء ومكاتب الأعمال والإدارة' },
    description: {
      en: 'How support works from start to finish: the AI assistant, support agents, each business’s own help desk, and how admins assign and resolve cases.',
      ar: 'كيف يعمل الدعم من البداية إلى النهاية: المساعد الذكي، ووكلاء الدعم، ومكتب المساعدة الخاص بكل نشاط تجاري، وكيف يوزّع المشرفون الحالات ويحلّونها.',
    },
    minutes: { en: 18, ar: 19 },
  },
]

export function tutorialsFor(portal: TutorialConsole): Tutorial[] {
  return TUTORIALS.filter(t => t.consoles.includes(portal))
}

type SignedFiles = { video: string; poster: string }
export type TutorialLinks = Record<string, Record<TutorialLanguage, SignedFiles>>

/**
 * Fresh signed links for this account's videos, keyed by slug, as absolute URLs.
 * Called on open and again whenever a link has expired mid-video.
 */
export async function fetchTutorialLinks(): Promise<TutorialLinks> {
  const res = await get<Ok<{ expiresAt: string; items: ({ slug: string } & Record<TutorialLanguage, SignedFiles>)[] }>>('/tutorials')
  const abs = (f: SignedFiles): SignedFiles => ({ video: fileUrl(f.video) as string, poster: fileUrl(f.poster) as string })
  return Object.fromEntries(res.data.items.map(i => [i.slug, { en: abs(i.en), ar: abs(i.ar) }]))
}
