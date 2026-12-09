import React, { useCallback, useEffect, useState } from 'react'
import { businessNameOf } from '../utils/localizedName'
import { motion } from 'framer-motion'
import { BarChart3, Power, TicketPercent, Trash2 } from 'lucide-react'
import { EmptyState, LoadingState, Modal, Progress, Section } from '../ui'
import { toast } from '../async/toast'
import { confirm } from '../async/confirm'
import { formatPortalDate, formatPortalNumber, translatePortalTemplate, translatePortalText } from '../i18n/runtime'
import type { ApiCoupon, ApiCouponRedemption, CouponInput, CouponScope } from '../api'

/**
 * A business's own coupon codes, shared by the marina, fuel and maintenance
 * portals. Codes are for the boat providers who buy from the business: the
 * server ties each one to the business that issued it, so it is never valid
 * anywhere else, and takes it off before VAT.
 *
 * Each portal passes how to reach its own endpoints (`adapter`) and what its
 * codes can apply to (`scopes`).
 */
export interface CouponAdapter {
  list: () => Promise<ApiCoupon[]>
  create: (input: CouponInput & { code: string }) => Promise<unknown>
  update: (id: string, input: CouponInput) => Promise<unknown>
  remove: (id: string) => Promise<unknown>
  /** Absent where the role cannot see who used a code. */
  redemptions?: (id: string) => Promise<ApiCouponRedemption[]>
}

const REF_LABEL: Record<string, string> = {
  dock: 'Berth lease',
  berth: 'Berth booking',
  service: 'Marina service',
  fuel: 'Fuel order',
  maintenance: 'Maintenance job',
  trip: 'Trip',
  trip_booking: 'Trip',
  plan: 'Plan',
}

const SAR = (n: number) => `${formatPortalNumber(n, { maximumFractionDigits: 2 })} ${translatePortalText('SAR')}`

/** "10% off · up to 200 SAR" or "50 SAR off". */
export function couponDiscountLabel(c: Pick<ApiCoupon, 'discountType' | 'discountPct' | 'discountAmount' | 'maxDiscount'>): string {
  if (c.discountType === 'amount') return translatePortalTemplate('{{amount}} off', { amount: SAR(c.discountAmount ?? 0) })
  const pct = translatePortalTemplate('{{pct}}% off', { pct: formatPortalNumber(c.discountPct ?? 0) })
  return c.maxDiscount ? `${pct} · ${translatePortalTemplate('up to {{amount}}', { amount: SAR(c.maxDiscount) })}` : pct
}

const emptyForm = (scope: CouponScope) => ({
  code: '', description: '', type: 'percent' as 'percent' | 'amount', value: '', maxDiscount: '',
  scope, expiresAt: '', usageLimit: '', perUserLimit: '1',
})

export function CouponManager({ adapter, scopes, accent = 'btn-primary', title, sub }: {
  adapter: CouponAdapter
  scopes: { value: CouponScope; label: string }[]
  accent?: 'btn-primary' | 'btn-fuel' | 'btn-maint'
  title?: string
  sub?: string
}) {
  const [items, setItems] = useState<ApiCoupon[] | null>(null)
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(() => emptyForm(scopes[0].value))
  const [busy, setBusy] = useState(false)
  const [usage, setUsage] = useState<{ coupon: ApiCoupon; rows: ApiCouponRedemption[] | null } | null>(null)

  const load = useCallback(async () => {
    try { setItems(await adapter.list()) } catch (e) {
      setItems([])
      toast(translatePortalText(e instanceof Error ? e.message : 'Could not load your codes'), 'warn')
    }
  }, [adapter])
  useEffect(() => { void load() }, [load])

  const scopeLabel = (s: CouponScope) => scopes.find(o => o.value === s)?.label ?? s

  const create = async () => {
    const code = form.code.trim().toUpperCase()
    const value = parseFloat(form.value)
    if (code.length < 2) { toast(translatePortalText('Enter a code of at least 2 characters'), 'warn'); return }
    if (!(value > 0) || (form.type === 'percent' && value > 100)) {
      toast(translatePortalText(form.type === 'percent' ? 'Enter a percentage between 1 and 100' : 'Enter the amount off in SAR'), 'warn')
      return
    }
    const num = (v: string) => (v.trim() ? Number(v) : undefined)
    setBusy(true)
    try {
      await adapter.create({
        code,
        description: form.description.trim() || undefined,
        discountType: form.type,
        ...(form.type === 'percent' ? { discountPct: value, maxDiscount: num(form.maxDiscount) } : { discountAmount: value }),
        scope: form.scope,
        expiresAt: form.expiresAt || undefined,
        usageLimit: num(form.usageLimit),
        perUserLimit: num(form.perUserLimit) ?? 1,
      })
      toast(translatePortalTemplate('Code {{code}} created', { code }))
      setOpen(false)
      setForm(emptyForm(scopes[0].value))
      await load()
    } catch (e) {
      toast(translatePortalText(e instanceof Error ? e.message : 'Could not create the code'), 'warn')
    } finally { setBusy(false) }
  }

  const toggle = async (c: ApiCoupon) => {
    try {
      await adapter.update(c._id, { isActive: !c.isActive })
      toast(translatePortalTemplate(c.isActive ? '{{code}} switched off' : '{{code}} switched on', { code: c.code }))
      await load()
    } catch (e) { toast(translatePortalText(e instanceof Error ? e.message : 'Could not update the code'), 'warn') }
  }

  const remove = async (c: ApiCoupon) => {
    const ok = await confirm({
      title: translatePortalTemplate('Delete {{code}}?', { code: c.code }),
      body: translatePortalText(c.usedCount > 0
        ? 'This code has been used, so it will be switched off and kept for the orders that used it.'
        : 'Boat providers will no longer be able to use it.'),
      confirmLabel: translatePortalText('Delete'),
      danger: true,
    })
    if (!ok) return
    try { await adapter.remove(c._id); await load() } catch (e) {
      toast(translatePortalText(e instanceof Error ? e.message : 'Could not delete the code'), 'warn')
    }
  }

  const showUsage = async (c: ApiCoupon) => {
    if (!adapter.redemptions) return
    setUsage({ coupon: c, rows: null })
    try { setUsage({ coupon: c, rows: await adapter.redemptions(c._id) }) } catch {
      setUsage({ coupon: c, rows: [] })
    }
  }

  return (
    <Section title={title ?? translatePortalText('Coupon codes')}
      sub={sub ?? translatePortalText('Discount codes boat providers enter when they book with you. Taken off before VAT.')}
      actions={<button className={`${accent} !py-1.5 !px-3 text-xs`} onClick={() => setOpen(true)}><TicketPercent size={13} />{translatePortalText(' New code')}</button>}>
      {items === null ? <LoadingState label={translatePortalText('Loading codes…')} rows={2} /> : items.length === 0 ? (
        <EmptyState icon="🎟️" text={translatePortalText('No codes yet. Create one to offer boat providers a discount.')} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((c, i) => {
            const expired = !!c.expiresAt && new Date(c.expiresAt) < new Date()
            const live = c.isActive && !expired
            const max = c.usageLimit ?? 0
            return (
              <motion.div key={c._id} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.04 }}
                className={`relative overflow-hidden rounded-2xl border-2 border-dashed p-4 ${live ? 'border-amber-300 bg-amber-50/50' : 'border-slate-200 bg-slate-50 opacity-75'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-display text-lg font-extrabold tracking-widest text-deep-900">{c.code}</p>
                    <p className="text-xs font-bold text-amber-600">{couponDiscountLabel(c)}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${live ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'}`}>
                    {translatePortalText(expired ? 'Expired' : c.isActive ? 'Active' : 'Off')}
                  </span>
                </div>
                {c.description && <p className="mt-1 text-[11px] text-slate-500">{c.description}</p>}
                <p className="mt-1 text-[11px] text-slate-400">
                  {scopes.length > 1 && <>{scopeLabel(c.scope)} · </>}
                  {c.expiresAt ? translatePortalTemplate('expires {{date}}', { date: formatPortalDate(c.expiresAt) }) : translatePortalText('no expiry')}
                  {' · '}{translatePortalTemplate('{{n}} per customer', { n: c.perUserLimit ?? 1 })}
                </p>
                <div className="mt-2.5"><Progress pct={max ? Math.min(100, Math.round(c.usedCount / max * 100)) : 0} tone="bg-gradient-to-r from-amber-500 to-orange-400" /></div>
                <p className="mt-1 text-[10px] font-bold text-slate-400">{c.usedCount} / {max || '∞'}{translatePortalText(' used')}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {adapter.redemptions && (
                    <button className="btn-ghost !py-1 !px-2 text-[11px]" onClick={() => showUsage(c)}><BarChart3 size={12} />{translatePortalText(' Who used it')}</button>
                  )}
                  <button className="btn-ghost !py-1 !px-2 text-[11px]" onClick={() => toggle(c)}><Power size={12} />{translatePortalText(c.isActive ? ' Switch off' : ' Switch on')}</button>
                  <button className="btn-ghost !py-1 !px-2 text-[11px] text-rose-600" onClick={() => remove(c)}><Trash2 size={12} />{translatePortalText(' Delete')}</button>
                </div>
              </motion.div>
            )
          })}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={translatePortalText('🎟️ New coupon code')}>
        <div className="space-y-3">
          <div><label className="label">{translatePortalText('Code')}</label>
            <input className="input uppercase tracking-widest" maxLength={30} placeholder={translatePortalText('e.g. SUMMER10')} value={form.code}
              onChange={e => setForm(f => ({ ...f, code: e.target.value.replace(/\s+/g, '') }))} />
            <p className="mt-1 text-[11px] text-slate-400">{translatePortalText('Codes are unique across BoatPro. If one is taken, try another.')}</p></div>
          <div><label className="label">{translatePortalText('Description')} <span className="font-normal text-slate-400">{translatePortalText('(optional)')}</span></label>
            <input className="input" maxLength={300} placeholder={translatePortalText('e.g. Summer season offer')} value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></div>
          <div><label className="label">{translatePortalText('Discount')}</label>
            <div className="mb-2 inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
              {(['percent', 'amount'] as const).map(t => (
                <button key={t} type="button" onClick={() => setForm(f => ({ ...f, type: t }))}
                  className={`rounded-lg px-3 py-1.5 ${form.type === t ? 'bg-white text-deep-900 shadow' : 'text-slate-500'}`}>
                  {translatePortalText(t === 'percent' ? 'Percentage off' : 'Amount off (SAR)')}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input className="input" type="number" min={0} step="0.01" placeholder={form.type === 'percent' ? '10' : '50'} value={form.value}
                onChange={e => setForm(f => ({ ...f, value: e.target.value }))} />
              {form.type === 'percent' && (
                <input className="input" type="number" min={0} step="0.01" placeholder={translatePortalText('Max SAR off (optional)')} value={form.maxDiscount}
                  onChange={e => setForm(f => ({ ...f, maxDiscount: e.target.value }))} />
              )}
            </div></div>
          {scopes.length > 1 && (
            <div><label className="label">{translatePortalText('Applies to')}</label>
              <select className="input" value={form.scope} onChange={e => setForm(f => ({ ...f, scope: e.target.value as CouponScope }))}>
                {scopes.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select></div>
          )}
          <div className="grid grid-cols-3 gap-3">
            <div><label className="label">{translatePortalText('Expires')}</label>
              <input className="input" type="date" value={form.expiresAt} onChange={e => setForm(f => ({ ...f, expiresAt: e.target.value }))} /></div>
            <div><label className="label">{translatePortalText('Total uses')}</label>
              <input className="input" type="number" min={1} placeholder="∞" value={form.usageLimit} onChange={e => setForm(f => ({ ...f, usageLimit: e.target.value }))} /></div>
            <div><label className="label">{translatePortalText('Per customer')}</label>
              <input className="input" type="number" min={1} value={form.perUserLimit} onChange={e => setForm(f => ({ ...f, perUserLimit: e.target.value }))} /></div>
          </div>
          <button className={`${accent} w-full !justify-center`} disabled={busy} onClick={create}>{translatePortalText('Create code')}</button>
        </div>
      </Modal>

      <Modal open={!!usage} onClose={() => setUsage(null)} title={usage ? translatePortalTemplate('Who used {{code}}', { code: usage.coupon.code }) : ''}>
        {usage?.rows === null ? <LoadingState label={translatePortalText('Loading…')} rows={2} /> : !usage?.rows?.length ? (
          <EmptyState icon="🎟️" text={translatePortalText('Nobody has used this code yet.')} />
        ) : (
          <div className="divide-y divide-slate-100">
            {usage.rows.map(r => {
              const who = typeof r.user === 'object' && r.user ? (businessNameOf(r.user.business) || r.user.name || r.user.email) : undefined
              return (
                <div key={r._id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-deep-900">{who ?? translatePortalText('A boat provider')}</p>
                    <p className="text-[11px] text-slate-400">{translatePortalText(REF_LABEL[r.refType] ?? r.refType)} · {formatPortalDate(r.createdAt)}</p>
                  </div>
                  <div className="text-end">
                    <p className="font-bold text-deep-900">−{SAR(r.discountAmount)}</p>
                    {r.status === 'released' && <p className="text-[10px] font-bold text-slate-400">{translatePortalText('Cancelled · use given back')}</p>}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Modal>
    </Section>
  )
}
