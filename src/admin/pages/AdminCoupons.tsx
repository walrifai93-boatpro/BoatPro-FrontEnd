import React, { useCallback, useEffect, useState } from 'react'
import { businessNameOf } from '../../utils/localizedName'
import { BarChart3, Plus, Power, TicketPercent, Trash2 } from 'lucide-react'
import { PageWrap } from './_shared'
import { EmptyState, LoadingState, Modal, Section } from '../../ui'
import { AdminHeader } from '../adminUi'
import { toast } from '../../async/toast'
import { confirm } from '../../async/confirm'
import { couponsApi, type ApiCoupon, type ApiCouponPlanOffer, type ApiCouponRedemption } from '../../api'
import { couponDiscountLabel } from '../../components/CouponManager'
import { formatPortalDate, formatPortalNumber, translatePortalTemplate, translatePortalText } from '../../i18n/runtime'

/**
 * BoatPro's plan codes, and every business's booking codes.
 *
 * A plan code is entered by a provider at registration or on their plan screen
 * and becomes an offer on their plan: a lower subscription price for a number
 * of billing periods, or a lower commission for a number of months. Booking
 * codes are each business's own; the admin can see them and switch one off.
 */

const SAR = (n: number) => `${formatPortalNumber(n, { maximumFractionDigits: 2 })} ${translatePortalText('SAR')}`

const OFFER_KINDS: Record<'subscription' | 'commission', { value: ApiCouponPlanOffer['offerKind']; label: string; unit: string }[]> = {
  subscription: [
    { value: 'fixed_price', label: 'New plan price', unit: 'SAR' },
    { value: 'percent_off', label: 'Percentage off the price', unit: '%' },
    { value: 'amount_off', label: 'Amount off the price', unit: 'SAR' },
  ],
  commission: [
    { value: 'rate_override', label: 'New commission rate', unit: '%' },
    { value: 'percent_off', label: 'Percentage off the commission', unit: '%' },
    { value: 'fee_override', label: 'New fee per booking (flat-fee plans)', unit: 'SAR' },
  ],
}

/** "Subscription at 799 SAR for 3 billing periods" / "Commission at 9% for 3 months". */
export function planOfferLabel(o?: ApiCouponPlanOffer): string {
  if (!o) return '—'
  const v = o.value
  const what =
    o.offerKind === 'fixed_price' ? translatePortalTemplate('Subscription at {{amount}}', { amount: SAR(v) })
      : o.offerKind === 'amount_off' ? translatePortalTemplate('{{amount}} off the subscription', { amount: SAR(v) })
        : o.offerKind === 'rate_override' ? translatePortalTemplate('Commission at {{pct}}%', { pct: v })
          : o.offerKind === 'fee_override' ? translatePortalTemplate('Fee of {{amount}} per booking', { amount: SAR(v) })
            : o.appliesTo === 'subscription' ? translatePortalTemplate('{{pct}}% off the subscription', { pct: v })
              : translatePortalTemplate('{{pct}}% off the commission', { pct: v })
  const span = o.appliesTo === 'subscription'
    ? translatePortalTemplate('for {{n}} billing period(s)', { n: o.maxCycles ?? 1 })
    : translatePortalTemplate('for {{n}} month(s)', { n: o.months ?? 1 })
  return `${what} ${span}`
}

const SCOPE_LABEL: Record<string, string> = {
  all: 'Everything', dock: 'Berth leases', berth: 'Berth bookings', trip: 'Trips', fuel: 'Fuel orders',
  service: 'Marina services', maintenance: 'Maintenance jobs', plan: 'Provider plans',
}

const emptyPlan = () => ({
  code: '', description: '', appliesTo: 'subscription' as 'subscription' | 'commission',
  offerKind: 'fixed_price' as ApiCouponPlanOffer['offerKind'], value: '', span: '1', appleProductId: '',
  expiresAt: '', usageLimit: '', perUserLimit: '1',
})

export function AdminCoupons() {
  const [plan, setPlan] = useState<ApiCoupon[] | null>(null)
  const [business, setBusiness] = useState<ApiCoupon[] | null>(null)
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(emptyPlan)
  const [busy, setBusy] = useState(false)
  const [usage, setUsage] = useState<{ coupon: ApiCoupon; rows: ApiCouponRedemption[] | null } | null>(null)

  const load = useCallback(async () => {
    try {
      const [p, b] = await Promise.all([couponsApi.list({ kind: 'plan', limit: 100 }), couponsApi.list({ kind: 'service', limit: 100 })])
      setPlan(p.data.items)
      setBusiness(b.data.items)
    } catch (e) {
      setPlan([]); setBusiness([])
      toast(translatePortalText(e instanceof Error ? e.message : 'Could not load the codes'), 'warn')
    }
  }, [])
  useEffect(() => { void load() }, [load])

  const kinds = OFFER_KINDS[form.appliesTo]
  const unit = kinds.find(k => k.value === form.offerKind)?.unit ?? ''

  const create = async () => {
    const code = form.code.trim().toUpperCase()
    const value = Number(form.value)
    const span = Number(form.span)
    if (code.length < 2) { toast(translatePortalText('Enter a code of at least 2 characters'), 'warn'); return }
    if (!(value >= 0) || form.value.trim() === '') { toast(translatePortalText('Enter the offer value'), 'warn'); return }
    if (!(span >= 1)) { toast(translatePortalText(form.appliesTo === 'subscription' ? 'Enter how many billing periods it lasts' : 'Enter how many months it lasts'), 'warn'); return }
    const num = (v: string) => (v.trim() ? Number(v) : undefined)
    setBusy(true)
    try {
      await couponsApi.create({
        code,
        kind: 'plan',
        description: form.description.trim() || undefined,
        planOffer: {
          appliesTo: form.appliesTo,
          offerKind: form.offerKind,
          value,
          ...(form.appliesTo === 'subscription' ? { maxCycles: span } : { months: span }),
          ...(form.appleProductId.trim() ? { appleProductId: form.appleProductId.trim() } : {}),
        },
        expiresAt: form.expiresAt || undefined,
        usageLimit: num(form.usageLimit),
        perUserLimit: num(form.perUserLimit) ?? 1,
      })
      toast(translatePortalTemplate('Plan code {{code}} created', { code }))
      setOpen(false)
      setForm(emptyPlan())
      await load()
    } catch (e) {
      toast(translatePortalText(e instanceof Error ? e.message : 'Could not create the code'), 'warn')
    } finally { setBusy(false) }
  }

  const toggle = async (c: ApiCoupon) => {
    try { await couponsApi.update(c._id, { isActive: !c.isActive }); await load() } catch (e) {
      toast(translatePortalText(e instanceof Error ? e.message : 'Could not update the code'), 'warn')
    }
  }
  const remove = async (c: ApiCoupon) => {
    const ok = await confirm({
      title: translatePortalTemplate('Delete {{code}}?', { code: c.code }),
      body: translatePortalText(c.usedCount > 0 ? 'It has been used, so it will be switched off and kept.' : 'Nobody will be able to use it.'),
      confirmLabel: translatePortalText('Delete'),
      danger: true,
    })
    if (!ok) return
    try { await couponsApi.remove(c._id); await load() } catch (e) {
      toast(translatePortalText(e instanceof Error ? e.message : 'Could not delete the code'), 'warn')
    }
  }
  const showUsage = async (c: ApiCoupon) => {
    setUsage({ coupon: c, rows: null })
    try { setUsage({ coupon: c, rows: (await couponsApi.redemptions(c._id)).data.items }) } catch { setUsage({ coupon: c, rows: [] }) }
  }

  const status = (c: ApiCoupon) => {
    const expired = !!c.expiresAt && new Date(c.expiresAt) < new Date()
    return translatePortalText(expired ? 'Expired' : c.isActive ? 'Active' : 'Off')
  }
  const rowActions = (c: ApiCoupon) => (
    <div className="flex justify-end gap-1.5">
      <button className="btn-ghost !py-1 !px-2 text-[11px]" onClick={() => showUsage(c)}><BarChart3 size={12} />{translatePortalText(' Who used it')}</button>
      <button className="btn-ghost !py-1 !px-2 text-[11px]" onClick={() => toggle(c)}><Power size={12} />{translatePortalText(c.isActive ? ' Switch off' : ' Switch on')}</button>
      <button className="btn-ghost !py-1 !px-2 text-[11px] text-rose-600" onClick={() => remove(c)}><Trash2 size={12} /></button>
    </div>
  )

  return (
    <PageWrap>
      <AdminHeader title={translatePortalText('Coupons & plan codes')} icon={<TicketPercent className="text-indigo-500" />}
        sub={translatePortalText('Plan codes lower a provider’s subscription price or commission. Booking codes belong to each business.')}
        actions={<button className="btn-admin" onClick={() => setOpen(true)}><Plus size={15} /> {translatePortalText('New plan code')}</button>} />

      <Section title={translatePortalText('Plan codes')} sub={translatePortalText('Providers enter these at registration or on their plan screen. One plan offer at a time; codes do not stack.')}>
        {plan === null ? <LoadingState rows={2} /> : plan.length === 0 ? <EmptyState icon="🎟️" text={translatePortalText('No plan codes yet.')} /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-start text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2 text-start">{translatePortalText('Code')}</th><th className="text-start">{translatePortalText('Gives')}</th>
                <th className="text-start">{translatePortalText('Used')}</th><th className="text-start">{translatePortalText('Expires')}</th>
                <th className="text-start">{translatePortalText('Status')}</th><th />
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {plan.map(c => (
                  <tr key={c._id}>
                    <td className="py-2.5 font-display font-extrabold tracking-widest text-deep-900">{c.code}
                      {c.description && <p className="font-sans text-[11px] font-normal tracking-normal text-slate-400">{c.description}</p>}</td>
                    <td className="text-slate-600">{planOfferLabel(c.planOffer)}
                      {c.planOffer?.appleProductId && <p className="text-[10px] text-slate-400">{translatePortalText('iOS product')}: {c.planOffer.appleProductId}</p>}</td>
                    <td>{c.usedCount} / {c.usageLimit || '∞'}</td>
                    <td>{c.expiresAt ? formatPortalDate(c.expiresAt) : translatePortalText('Never')}</td>
                    <td>{status(c)}</td>
                    <td>{rowActions(c)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title={translatePortalText('Booking codes')} sub={translatePortalText('Issued by marinas, fuel stations, workshops and boat providers for their own sales. Each one works only with the business that issued it.')}>
        {business === null ? <LoadingState rows={2} /> : business.length === 0 ? <EmptyState icon="🎟️" text={translatePortalText('No booking codes yet.')} /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2 text-start">{translatePortalText('Code')}</th><th className="text-start">{translatePortalText('Applies to')}</th>
                <th className="text-start">{translatePortalText('Discount')}</th><th className="text-start">{translatePortalText('Used')}</th>
                <th className="text-start">{translatePortalText('Status')}</th><th />
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {business.map(c => (
                  <tr key={c._id}>
                    <td className="py-2.5 font-display font-extrabold tracking-widest text-deep-900">{c.code}</td>
                    <td className="text-slate-600">{translatePortalText(SCOPE_LABEL[c.scope] ?? c.scope)}</td>
                    <td className="text-slate-600">{couponDiscountLabel(c)}</td>
                    <td>{c.usedCount} / {c.usageLimit || '∞'}</td>
                    <td>{status(c)}</td>
                    <td>{rowActions(c)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Modal open={open} onClose={() => setOpen(false)} title={translatePortalText('🎟️ New plan code')}>
        <div className="space-y-3">
          <div><label className="label">{translatePortalText('Code')}</label>
            <input className="input uppercase tracking-widest" maxLength={30} placeholder={translatePortalText('e.g. LAUNCH20')} value={form.code}
              onChange={e => setForm(f => ({ ...f, code: e.target.value.replace(/\s+/g, '') }))} /></div>
          <div><label className="label">{translatePortalText('Title shown to the provider')}</label>
            <input className="input" maxLength={120} placeholder={translatePortalText('e.g. Launch offer')} value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></div>
          <div><label className="label">{translatePortalText('Discounts')}</label>
            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
              {(['subscription', 'commission'] as const).map(t => (
                <button key={t} type="button" onClick={() => setForm(f => ({ ...f, appliesTo: t, offerKind: OFFER_KINDS[t][0].value }))}
                  className={`rounded-lg px-3 py-1.5 ${form.appliesTo === t ? 'bg-white text-deep-900 shadow' : 'text-slate-500'}`}>
                  {translatePortalText(t === 'subscription' ? 'Subscription price' : 'Commission rate')}
                </button>
              ))}
            </div></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">{translatePortalText('Offer')}</label>
              <select className="input" value={form.offerKind} onChange={e => setForm(f => ({ ...f, offerKind: e.target.value as ApiCouponPlanOffer['offerKind'] }))}>
                {kinds.map(k => <option key={k.value} value={k.value}>{translatePortalText(k.label)}</option>)}
              </select></div>
            <div><label className="label">{translatePortalText('Value')} ({translatePortalText(unit)})</label>
              <input className="input" type="number" min={0} step="0.01" value={form.value} onChange={e => setForm(f => ({ ...f, value: e.target.value }))} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">{translatePortalText(form.appliesTo === 'subscription' ? 'Billing periods' : 'Months')}</label>
              <input className="input" type="number" min={1} max={60} value={form.span} onChange={e => setForm(f => ({ ...f, span: e.target.value }))} /></div>
            {form.appliesTo === 'subscription' && (
              <div><label className="label">{translatePortalText('iOS product id')} <span className="font-normal text-slate-400">{translatePortalText('(optional)')}</span></label>
                <input className="input" placeholder="com.boatpro.provider.plan…p799.m1" value={form.appleProductId} onChange={e => setForm(f => ({ ...f, appleProductId: e.target.value }))} /></div>
            )}
          </div>
          {form.appliesTo === 'subscription' && (
            <p className="text-[11px] text-slate-400">{translatePortalText('On iPhone, a discounted plan is bought as its own App Store product at the discounted price. Without one, iPhone providers pay the regular price.')}</p>
          )}
          <div className="grid grid-cols-3 gap-3">
            <div><label className="label">{translatePortalText('Expires')}</label>
              <input className="input" type="date" value={form.expiresAt} onChange={e => setForm(f => ({ ...f, expiresAt: e.target.value }))} /></div>
            <div><label className="label">{translatePortalText('Total uses')}</label>
              <input className="input" type="number" min={1} placeholder="∞" value={form.usageLimit} onChange={e => setForm(f => ({ ...f, usageLimit: e.target.value }))} /></div>
            <div><label className="label">{translatePortalText('Per provider')}</label>
              <input className="input" type="number" min={1} value={form.perUserLimit} onChange={e => setForm(f => ({ ...f, perUserLimit: e.target.value }))} /></div>
          </div>
          <button className="btn-admin w-full !justify-center" disabled={busy} onClick={create}>{translatePortalText('Create plan code')}</button>
        </div>
      </Modal>

      <Modal open={!!usage} onClose={() => setUsage(null)} title={usage ? translatePortalTemplate('Who used {{code}}', { code: usage.coupon.code }) : ''}>
        {usage?.rows === null ? <LoadingState rows={2} /> : !usage?.rows?.length ? (
          <EmptyState icon="🎟️" text={translatePortalText('Nobody has used this code yet.')} />
        ) : (
          <div className="divide-y divide-slate-100">
            {usage.rows.map(r => {
              const who = typeof r.user === 'object' && r.user ? (businessNameOf(r.user.business) || r.user.name || r.user.email) : undefined
              return (
                <div key={r._id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div><p className="font-semibold text-deep-900">{who ?? '—'}</p>
                    <p className="text-[11px] text-slate-400">{formatPortalDate(r.createdAt)}</p></div>
                  <div className="text-end">
                    {r.discountAmount > 0 && <p className="font-bold text-deep-900">−{SAR(r.discountAmount)}</p>}
                    {r.status === 'released' && <p className="text-[10px] font-bold text-slate-400">{translatePortalText('Cancelled · use given back')}</p>}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Modal>
    </PageWrap>
  )
}
