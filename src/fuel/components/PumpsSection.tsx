import React, { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Plus, Pencil, Trash2, Gauge, BadgeCheck } from 'lucide-react'
import { toPump, fuelUnit, type FuelType } from '../fuelData'
import { fuelApi, type ApiFuelPump, type ApiFuelStation, type PumpStatus } from '../fuelApi'
import { useFuelResource } from '../fuelStore'
import { Section, Modal, LoadingButton, LoadingState, ErrorState, toast } from '../../ui'
import { FBadge } from '../fuelUi'
import { confirmAndRun } from '../../async'
import { formatPortalDate, localizedField, portalLocale, translatePortalTemplate, translatePortalText } from '../../i18n/runtime'

/**
 * Fuel dock pumps / dispensers — the "Manage pumps" target on the dashboard.
 *
 * Mirrors the tank cards above it on the Inventory page. The backend gates
 * `/pumps` under the `deliveries` page permission (dispensing is part of
 * serving a booking), so the Inventory page only renders this section for the
 * owner or a worker who also holds that permission.
 *
 * Removing a pump retires it (`isActive: false`) rather than deleting it: the
 * dispense records that reference it keep their pump code.
 */
type PumpForm = {
  stationId: string
  code: string
  name: string
  productKey: string
  status: PumpStatus
  flowRate: string
  flowUnit: string
  calibrationDueAt: string
}

const STATUS_OPTIONS: { value: PumpStatus; label: string }[] = [
  { value: 'online', label: 'Online' },
  { value: 'dispensing', label: 'Dispensing' },
  { value: 'offline', label: 'Offline' },
]

/** `YYYY-MM-DD` for a date input, or '' when there is no date. */
const dateInput = (iso?: string) => (iso ? new Date(iso).toISOString().slice(0, 10) : '')

export function PumpsSection({
  products,
  fuelByKey,
  stations,
  currentStationId,
  isAllStations,
  isUnapproved,
}: {
  products: FuelType[]
  fuelByKey: (key: string) => FuelType
  stations: ApiFuelStation[]
  currentStationId: string | null
  isAllStations: boolean
  isUnapproved: boolean
}) {
  const location = useLocation()
  const scopedStationId = isAllStations ? undefined : currentStationId ?? undefined
  const res = useFuelResource(() => fuelApi.pumps(scopedStationId).then((r) => r.data.pumps), [scopedStationId])
  const pumps = res.data ?? []

  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<ApiFuelPump | null>(null)
  const [busy, setBusy] = useState(false)
  const blank = (): PumpForm => {
    const approved = stations.find((s) => s.approvalStatus === 'approved') ?? stations[0]
    const product = products[0]
    return {
      stationId: scopedStationId ?? approved?.id ?? '',
      code: '',
      name: '',
      productKey: product?.key ?? '',
      status: 'online',
      flowRate: '',
      flowUnit: product ? `${product.unit}/min` : '',
      calibrationDueAt: '',
    }
  }
  const [form, setForm] = useState<PumpForm>(blank)

  // "Manage pumps" on the dashboard deep-links to #pumps.
  useEffect(() => {
    if (location.hash !== '#pumps' || res.loading) return
    const timer = setTimeout(() => document.getElementById('pumps')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150)
    return () => clearTimeout(timer)
  }, [location.hash, res.loading])

  const stationName = useMemo(() => {
    const byId = new Map(stations.map((s) => [s.id, localizedField<string>(s, 'name', s.name)]))
    return (id?: string) => (id ? byId.get(id) : undefined)
  }, [stations])

  const openAdd = () => {
    if (isUnapproved) { toast(translatePortalText('Station is awaiting admin approval'), 'warn'); return }
    if (!products.length) { toast(translatePortalText('Add a fuel product first'), 'warn'); return }
    setForm(blank())
    setAdding(true)
  }

  const openEdit = (p: ApiFuelPump) => {
    setForm({
      stationId: p.station ?? '',
      code: p.code,
      name: p.name,
      productKey: p.productKey,
      status: p.status,
      flowRate: p.flowRate != null ? String(p.flowRate) : '',
      flowUnit: p.flowUnit ?? '',
      calibrationDueAt: dateInput(p.calibrationDueAt),
    })
    setEditing(p)
  }

  const flowRateValue = () => {
    if (!form.flowRate.trim()) return undefined
    const n = parseFloat(form.flowRate)
    return Number.isFinite(n) && n >= 0 ? n : NaN
  }

  const submitAdd = async () => {
    const code = form.code.trim()
    if (!code) { toast(translatePortalText('Enter a pump ID'), 'warn'); return }
    if (!form.name.trim()) { toast(translatePortalText('Enter a pump name'), 'warn'); return }
    if (!form.productKey) { toast(translatePortalText('Pick the fuel this pump dispenses'), 'warn'); return }
    if (!form.stationId) { toast(translatePortalText('Please select a station for this pump'), 'warn'); return }
    const flowRate = flowRateValue()
    if (Number.isNaN(flowRate)) { toast(translatePortalText('Enter a valid flow rate'), 'warn'); return }
    setBusy(true)
    try {
      await fuelApi.createPump({
        code,
        stationId: form.stationId,
        name: form.name.trim(),
        productKey: form.productKey,
        status: form.status,
        flowRate,
        flowUnit: form.flowUnit.trim() || undefined,
        calibrationDueAt: form.calibrationDueAt || undefined,
      })
      setAdding(false)
      await res.reload()
      window.dispatchEvent(new CustomEvent('boatpro-station-updated'))
      toast(translatePortalTemplate('Pump {{code}} added', { code: code.toUpperCase() }))
    } catch (e) {
      toast(translatePortalText(e instanceof Error ? e.message : 'Could not add the pump'), 'warn')
    } finally {
      setBusy(false)
    }
  }

  const submitEdit = async () => {
    if (!editing) return
    if (!form.name.trim()) { toast(translatePortalText('Enter a pump name'), 'warn'); return }
    const flowRate = flowRateValue()
    if (Number.isNaN(flowRate)) { toast(translatePortalText('Enter a valid flow rate'), 'warn'); return }
    setBusy(true)
    try {
      await fuelApi.updatePump(editing._id, {
        name: form.name.trim(),
        productKey: form.productKey,
        status: form.status,
        flowRate,
        flowUnit: form.flowUnit.trim() || undefined,
        calibrationDueAt: form.calibrationDueAt || undefined,
      })
      setEditing(null)
      await res.reload()
      window.dispatchEvent(new CustomEvent('boatpro-station-updated'))
      toast(translatePortalTemplate('Pump {{code}} updated', { code: editing.code }))
    } catch (e) {
      toast(translatePortalText(e instanceof Error ? e.message : 'Could not update the pump'), 'warn')
    } finally {
      setBusy(false)
    }
  }

  const markCalibrated = async (p: ApiFuelPump) => {
    setBusy(true)
    try {
      const { data } = await fuelApi.calibratePump(p._id)
      await res.reload()
      window.dispatchEvent(new CustomEvent('boatpro-station-updated'))
      const next = data.pump.calibrationDueAt ? formatPortalDate(data.pump.calibrationDueAt, { day: 'numeric', month: 'short', year: 'numeric' }) : ''
      toast(next
        ? translatePortalTemplate('Calibration recorded for {{code}} — next due {{date}}', { code: p.code, date: next })
        : translatePortalTemplate('Calibration recorded for {{code}}', { code: p.code }))
    } catch (e) {
      toast(translatePortalText(e instanceof Error ? e.message : 'Could not record the calibration'), 'warn')
    } finally {
      setBusy(false)
    }
  }

  const retire = () => {
    if (!editing) return
    const pump = editing
    return confirmAndRun({
      title: translatePortalTemplate('Remove pump {{code}}?', { code: pump.code }),
      body: 'It stops appearing on the dashboard and can no longer be used for fills. Past dispense records keep its code.',
      confirmLabel: translatePortalText('Remove'),
      busyLabel: 'Removing...',
      danger: true,
      run: async () => {
        await fuelApi.updatePump(pump._id, { isActive: false })
        setEditing(null)
        await res.reload()
        window.dispatchEvent(new CustomEvent('boatpro-station-updated'))
      },
      success: translatePortalTemplate('Pump {{code}} removed', { code: pump.code }),
      error: translatePortalText('Could not remove the pump. Please try again.'),
    })
  }

  const field = (key: keyof PumpForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((s) => ({ ...s, [key]: e.target.value }))

  const formFields = (isEdit: boolean) => (
    <div className="grid grid-cols-2 gap-3">
      {!isEdit && (
        <div className="col-span-2">
          <label className="label">{translatePortalText('Station / Sub-station Location')}</label>
          <select className="input font-medium" value={form.stationId} onChange={field('stationId')}>
            {stations.filter((st) => st.isActive !== false || st.id === form.stationId).map((st) => (
              <option key={st.id} value={st.id} disabled={!!st.approvalStatus && st.approvalStatus !== 'approved'}>
                {localizedField<string>(st, 'name', st.name)}{st.approvalStatus && st.approvalStatus !== 'approved' ? ` ${translatePortalText('(Locked)')}` : ''}
              </option>
            ))}
          </select>
        </div>
      )}
      <div>
        <label className="label">{translatePortalText('Pump ID')}</label>
        <input className="input" placeholder={translatePortalText('P-01')} value={form.code} disabled={isEdit} onChange={field('code')} />
      </div>
      <div>
        <label className="label">{translatePortalText('Name')}</label>
        <input className="input" placeholder={translatePortalText('Fuel Dock 1 · Diesel')} value={form.name} onChange={field('name')} />
      </div>
      <div>
        <label className="label">{translatePortalText('Fuel type')}</label>
        <select className="input" value={form.productKey} onChange={field('productKey')}>
          {products.map((f) => <option key={f.key} value={f.key}>{f.icon} {f.name}</option>)}
        </select>
      </div>
      <div>
        <label className="label">{translatePortalText('Status')}</label>
        <select className="input" value={form.status} onChange={field('status')}>
          {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{translatePortalText(o.label)}</option>)}
        </select>
      </div>
      <div>
        <label className="label">{translatePortalText('Flow rate ')}<span className="font-normal text-slate-400">{translatePortalText('(optional)')}</span></label>
        <input className="input" type="number" min={0} step="0.1" placeholder="40" value={form.flowRate} onChange={field('flowRate')} />
      </div>
      <div>
        <label className="label">{translatePortalText('Flow unit')}</label>
        <input className="input" placeholder={`${fuelUnit(fuelByKey(form.productKey).unit)}/min`} value={form.flowUnit} onChange={field('flowUnit')} />
      </div>
      <div className="col-span-2">
        <label className="label">{translatePortalText('Calibration due ')}<span className="font-normal text-slate-400">{translatePortalText('(optional)')}</span></label>
        <input className="input" type="date" value={form.calibrationDueAt} onChange={field('calibrationDueAt')} />
        <p className="mt-1 text-[11px] text-slate-400">{translatePortalText('Fills through this pump are blocked once its calibration date has passed.')}</p>
      </div>
    </div>
  )

  return (
    <div id="pumps" className="scroll-mt-24">
      <Section
        title={translatePortalText('Fuel dock pumps')}
        sub={translatePortalTemplate(pumps.length === 1 ? '{{count}} pump · status, flow rate & calibration' : '{{count}} pumps · status, flow rate & calibration', { count: pumps.length })}
        actions={
          <button className={`btn-fuel !py-1.5 !px-3 text-xs ${isUnapproved ? 'opacity-60 cursor-not-allowed' : ''}`} disabled={isUnapproved} onClick={openAdd}>
            <Plus size={13} />{translatePortalText(' Add pump')}
          </button>
        }
      >
        {res.error ? <ErrorState error={translatePortalText(res.error)} onRetry={() => void res.reload()} />
          : res.loading && !res.data ? <LoadingState label={translatePortalText('Loading pumps…')} rows={2} />
          : pumps.length === 0 ? (
            <p className="rounded-2xl bg-sand px-4 py-10 text-center text-xs font-semibold text-slate-500">
              {translatePortalText('No pumps registered yet — add the pumps at your fuel dock so their status and calibration can be tracked.')}
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {pumps.map((raw, i) => {
                const p = toPump(raw)
                const f = fuelByKey(p.fuel)
                const where = isAllStations ? stationName(raw.station) : undefined
                return (
                  <motion.div key={p.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                    className="card card-hover p-4">
                    <div className="flex items-start gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-xl" style={{ background: `${f.color}1a` }}>{f.icon}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate font-display text-[15px] font-extrabold text-deep-900">{p.code} · {raw.name}</p>
                          <FBadge dot={p.status === 'Dispensing'}>{p.status}</FBadge>
                        </div>
                        <p className="text-xs text-slate-400">{f.name}</p>
                        {where && (
                          <div className="mt-1 inline-flex items-center gap-1 rounded bg-ocean-50 px-2 py-0.5 text-[11px] font-semibold text-ocean-700">
                            <span>📍</span> {where}
                          </div>
                        )}
                        <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px]">
                          <span className="flex items-center gap-1.5 rounded-lg bg-sand px-2 py-1.5"><Gauge size={12} className="text-amber-500" />{translatePortalText(' Flow ')}<b className="ms-auto">{p.flow}</b></span>
                          <span className="flex items-center gap-1.5 rounded-lg bg-sand px-2 py-1.5">🔢 {translatePortalText('Meter reading')} <b className="ms-auto">{raw.totalizer.toLocaleString(portalLocale())}</b></span>
                          <span className={`col-span-2 flex items-center gap-1.5 rounded-lg px-2 py-1.5 ${p.calibrationOverdue ? 'bg-rose-50 text-rose-600' : 'bg-sand'}`}>
                            🛠️ {translatePortalText('Calibration due')} <b className="ms-auto">{p.calDue}</b>
                          </span>
                        </div>
                        <div className="mt-2.5 flex gap-2">
                          <button className="btn-fuel !py-1.5 !px-3 text-xs flex-1 !justify-center" disabled={busy} onClick={() => void markCalibrated(raw)}>
                            <BadgeCheck size={12} />{translatePortalText(' Mark calibrated')}
                          </button>
                          <button className="btn-ghost !py-1.5 !px-3 text-xs flex items-center gap-1" onClick={() => openEdit(raw)}><Pencil size={12} />{translatePortalText(' Edit')}</button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )
              })}
            </div>
          )}
      </Section>

      <Modal open={adding} onClose={() => setAdding(false)} title={`⛽ ${translatePortalText('Add pump')}`}>
        <div className="space-y-4">
          {formFields(false)}
          <LoadingButton loading={busy} className="btn-fuel w-full !justify-center !py-2.5" onClick={submitAdd}>{translatePortalText('Add pump')}</LoadingButton>
        </div>
      </Modal>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={`✏️ ${translatePortalTemplate('Edit pump {{code}}', { code: editing?.code ?? '' })}`}>
        <div className="space-y-4">
          {formFields(true)}
          <div className="flex items-center justify-between gap-2 pt-2">
            <button className="btn-ghost text-red-600 hover:bg-red-50 flex items-center gap-1.5 text-xs font-bold" disabled={busy} onClick={retire}>
              <Trash2 size={14} />{translatePortalText(' Remove pump')}</button>
            <div className="flex gap-2">
              <button className="btn-ghost" onClick={() => setEditing(null)}>{translatePortalText('Cancel')}</button>
              <LoadingButton loading={busy} className="btn-fuel" onClick={submitEdit}>{translatePortalText('Save changes')}</LoadingButton>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  )
}
