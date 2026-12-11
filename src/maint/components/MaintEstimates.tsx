/**
 * The repair-shop authorisation flow, workshop side (2026-12-11).
 *
 * No work without the boat owner's approval of a price, and the bill never
 * exceeds what they approved. The backend enforces it (see
 * boatpro-backend/src/services/maintenanceEstimate.service.ts); this file is
 * the console's half:
 *
 *   - `requestStage` / `NextStep` — the one thing to do next on a request,
 *     instead of a row of icon buttons that were valid or not depending on
 *     state the operator could not see.
 *   - `EstimateBuilderModal` — itemised estimates of three kinds (inspection
 *     fee, repair, additional work), replacing the single-figure quote.
 *   - `EstimatesTimeline` — every price put to the owner and what became of it.
 *   - `RecordApprovalModal` — the owner said yes at the desk.
 *   - `PhasePicker` / `WorkOrderFromRequestModal` — a work order starts as the
 *     repair only once a repair is agreed; otherwise as an inspection visit.
 *   - `OwnerApprovalPanel` — the same flow from inside a running work order
 *     (extra work found → the job pauses until the owner answers).
 *
 * Requests from before estimates existed carry only `quotedAmount` and keep
 * their old behaviour; every helper here falls back to it.
 */
import React, { useEffect, useRef, useState } from 'react'
import { Check, X, Receipt, Plus, Trash2, MoreHorizontal, ArrowRight, Undo2, UserCheck, Search, PauseCircle, ClipboardList, Wrench, Stethoscope } from 'lucide-react'
import { Modal } from '../../ui'
import {
  maintenancePortalApi,
  type MaintenanceEstimate,
  type MaintenanceEstimateKind,
  type MaintenanceEstimateLineType,
  type MaintenanceProviderRequest,
  type MaintenanceServiceCatalogItem,
  type MaintenanceWorkOrderPhase,
} from '../../api'
import { money } from '../maintData'
import { maintToast } from '../maintUi'
import { formatPortalDate, formatPortalNumber, formatPortalTime, localizedField, translatePortalTemplate, translatePortalText } from '../../i18n/runtime'

const round2 = (n: number) => Math.round(n * 100) / 100
const errorText = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback)

// ── Reading a request ───────────────────────────────────────────────────────

const CLOSED = ['declined', 'cancelled', 'completed']
/** Work-order statuses in which a job is under way — sending an estimate pauses these. */
const UNDER_WAY = ['assigned', 'en_route', 'inspection', 'diagnosis', 'in_progress', 'waiting_parts', 'quality_check']

export const estimatesOf = (r?: MaintenanceProviderRequest | null) => r?.estimates ?? []
export const usesEstimates = (r?: MaintenanceProviderRequest | null) => estimatesOf(r).length > 0
export const pendingEstimateOf = (r?: MaintenanceProviderRequest | null) =>
  estimatesOf(r).find(e => e.status === 'sent') ?? null
export const approvedTotalOf = (r?: MaintenanceProviderRequest | null) =>
  round2(estimatesOf(r).filter(e => e.status === 'accepted').reduce((s, e) => s + (e.subtotal || 0), 0))
export const inspectionFeeOf = (r?: MaintenanceProviderRequest | null) =>
  round2(estimatesOf(r).filter(e => e.status === 'accepted' && e.kind === 'inspection').reduce((s, e) => s + (e.subtotal || 0), 0))
/** A request priced before estimates existed, with the owner's yes on its single quote. */
const legacyAccepted = (r?: MaintenanceProviderRequest | null) =>
  !usesEstimates(r) && r?.customerQuoteResponse === 'accepted' && Number(r?.quotedAmount) > 0
export const repairAgreedOn = (r?: MaintenanceProviderRequest | null) =>
  estimatesOf(r).some(e => e.status === 'accepted' && e.kind === 'repair') || legacyAccepted(r)
export const inspectionAgreedOn = (r?: MaintenanceProviderRequest | null) =>
  estimatesOf(r).some(e => e.status === 'accepted' && e.kind === 'inspection')

/** The kinds the server will take on this request right now. */
export function allowedKinds(r?: MaintenanceProviderRequest | null): Record<MaintenanceEstimateKind, boolean> {
  const agreedInEstimates = estimatesOf(r).some(e => e.status === 'accepted' && e.kind === 'repair')
  const closed = !r || CLOSED.includes(r.status)
  return {
    inspection: !closed && !agreedInEstimates,
    repair: !closed && !agreedInEstimates,
    additional: !closed && agreedInEstimates,
  }
}

export type RequestStage =
  | 'pending' | 'closed' | 'completed'
  | 'awaiting_owner' | 'paused'
  | 'in_work'
  | 'repair_agreed' | 'inspection_agreed' | 'price_declined' | 'needs_price'

export function requestStage(r: MaintenanceProviderRequest): RequestStage {
  if (r.status === 'completed') return 'completed'
  if (['declined', 'cancelled'].includes(r.status)) return 'closed'
  if (r.status === 'pending') return 'pending'
  const pending = pendingEstimateOf(r)
  const legacyWaiting = !usesEstimates(r) && r.quotedAmount != null && !r.customerQuoteResponse
  if (pending || legacyWaiting) return r.workOrder?.status === 'awaiting_approval' ? 'paused' : 'awaiting_owner'
  if (r.workOrder?.status === 'awaiting_approval') return 'paused'
  if (r.workOrder) return 'in_work'
  if (repairAgreedOn(r)) return 'repair_agreed'
  if (inspectionAgreedOn(r)) return 'inspection_agreed'
  const answered = [...estimatesOf(r)].reverse().find(e => e.status === 'accepted' || e.status === 'declined')
  if (answered?.status === 'declined' || (!usesEstimates(r) && r.customerQuoteResponse === 'declined')) return 'price_declined'
  return 'needs_price'
}

const kindLabel = (k: MaintenanceEstimateKind) => {
  switch (k) {
    case 'inspection': return translatePortalText('Inspection fee')
    case 'additional': return translatePortalText('Additional work')
    default: return translatePortalText('Repair estimate')
  }
}
const kindShort = (k: MaintenanceEstimateKind) => {
  switch (k) {
    case 'inspection': return translatePortalText('inspection fee')
    case 'additional': return translatePortalText('extra work')
    default: return translatePortalText('repair')
  }
}
const ESTIMATE_STATUS_TONE: Record<MaintenanceEstimate['status'], string> = {
  sent: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  accepted: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  declined: 'bg-rose-50 text-rose-600 ring-1 ring-rose-200',
  withdrawn: 'bg-slate-100 text-slate-500 ring-1 ring-slate-200',
  superseded: 'bg-slate-100 text-slate-500 ring-1 ring-slate-200',
}
const estimateStatusText = (s: MaintenanceEstimate['status']) => {
  switch (s) {
    case 'sent': return translatePortalText('Awaiting owner')
    case 'accepted': return translatePortalText('Approved')
    case 'declined': return translatePortalText('Declined by owner')
    case 'withdrawn': return translatePortalText('Withdrawn')
    default: return translatePortalText('Replaced')
  }
}
const whenText = (iso?: string) => (iso ? `${formatPortalDate(iso)} · ${formatPortalTime(iso)}` : '')

export function PhaseBadge({ phase, className = '' }: { phase?: MaintenanceWorkOrderPhase; className?: string }) {
  const inspection = phase === 'inspection'
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${inspection ? 'bg-teal-50 text-teal-700 ring-1 ring-teal-200' : 'bg-violet-50 text-violet-700 ring-1 ring-violet-200'} ${className}`}>
      {inspection ? <Stethoscope size={10} /> : <Wrench size={10} />}
      {inspection ? translatePortalText('Inspection visit') : translatePortalText('Repair')}
    </span>
  )
}

// ── Money at a glance ───────────────────────────────────────────────────────

/** Approved total and what waits for the owner — or the legacy single quote. */
export function PriceSummary({ record, compact }: { record?: MaintenanceProviderRequest | null; compact?: boolean }) {
  if (!record) return null
  const size = compact ? 'text-[10px]' : 'text-[11px]'
  if (!usesEstimates(record)) {
    if (record.quotedAmount == null) return null
    const [text, tone] =
      record.customerQuoteResponse === 'accepted' ? [translatePortalText('Quote accepted'), 'text-emerald-600']
        : record.customerQuoteResponse === 'declined' ? [translatePortalText('Quote declined'), 'text-rose-600']
          : [translatePortalText('Awaiting customer'), 'text-amber-600']
    return (
      <p className={`mt-1 flex flex-wrap items-center gap-1.5 font-bold ${size}`}>
        <Receipt size={compact ? 11 : 12} className="text-violet-500" />
        <span className="text-deep-900">{money(record.quotedAmount)}</span>
        <span className={tone}>· {text}</span>
      </p>
    )
  }
  const approved = approvedTotalOf(record)
  const pending = pendingEstimateOf(record)
  return (
    <div className={`mt-1 space-y-0.5 font-bold ${size}`}>
      {approved > 0 && (
        <p className="flex items-center gap-1.5 text-emerald-700">
          <Check size={compact ? 11 : 12} />
          {translatePortalTemplate('Approved {{amount}}', { amount: money(approved) })}
        </p>
      )}
      {pending && (
        <p className="flex items-center gap-1.5 text-amber-700">
          <Receipt size={compact ? 11 : 12} />
          {translatePortalTemplate('Waiting {{amount}} · {{what}}', { amount: money(pending.subtotal), what: kindShort(pending.kind) })}
        </p>
      )}
    </div>
  )
}

// ── The next step on a request ──────────────────────────────────────────────

export interface NextStepHandlers {
  onAccept: (r: MaintenanceProviderRequest) => void
  onDecline: (r: MaintenanceProviderRequest) => void
  onEstimate: (r: MaintenanceProviderRequest, kind?: MaintenanceEstimateKind) => void
  onWithdraw: (r: MaintenanceProviderRequest, e: MaintenanceEstimate) => void
  onRecordApproval: (r: MaintenanceProviderRequest, e: MaintenanceEstimate) => void
  onCreateWorkOrder: (r: MaintenanceProviderRequest, phase: MaintenanceWorkOrderPhase) => void
  onOpenWorkOrder: (r: MaintenanceProviderRequest) => void
}

const pill = 'inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition whitespace-nowrap'
const primary = `${pill} bg-gradient-to-r from-violet-600 to-indigo-500 text-white shadow-sm hover:brightness-110`
const soft = `${pill} bg-slate-100 text-slate-600 hover:bg-slate-200`
const good = `${pill} bg-emerald-50 text-emerald-700 hover:bg-emerald-100`
const bad = `${pill} bg-rose-50 text-rose-600 hover:bg-rose-100`

/**
 * One line saying where the job stands, and the buttons that move it on.
 * `canApproveInPerson` is the workshop owner/admin — the only accounts the
 * server lets record an owner's yes on their behalf.
 */
export function NextStep({ record: r, canApproveInPerson, handlers: h, stacked }: {
  record: MaintenanceProviderRequest
  canApproveInPerson: boolean
  handlers: NextStepHandlers
  /** Wraps the buttons under the line (the drawer and cards); the table keeps one row. */
  stacked?: boolean
}) {
  const stage = requestStage(r)
  const pending = pendingEstimateOf(r)
  const approved = usesEstimates(r) ? approvedTotalOf(r) : Number(r.quotedAmount) || 0
  const wo = r.workOrder
  let line: React.ReactNode = null
  let tone = 'text-slate-500'
  let buttons: React.ReactNode = null

  switch (stage) {
    case 'pending':
      line = translatePortalText('New request — accept, decline or price it')
      tone = 'text-amber-700'
      buttons = <>
        <button className={good} onClick={() => h.onAccept(r)} title={translatePortalText('Accept now, price to follow')}><Check size={13} /> {translatePortalText('Accept')}</button>
        <button className={bad} onClick={() => h.onDecline(r)}><X size={13} /> {translatePortalText('Decline')}</button>
        <button className={primary} onClick={() => h.onEstimate(r)}><Receipt size={13} /> {translatePortalText('Send estimate')}</button>
      </>
      break
    case 'awaiting_owner':
    case 'paused': {
      const amount = pending ? pending.subtotal : Number(r.quotedAmount) || 0
      const what = pending ? kindShort(pending.kind) : translatePortalText('quote')
      line = stage === 'paused'
        ? translatePortalTemplate('Paused — waiting for owner to approve {{what}} · {{amount}}', { what, amount: money(amount) })
        : translatePortalTemplate('Awaiting owner · {{amount}} ({{what}})', { amount: money(amount), what })
      tone = 'text-amber-700'
      buttons = pending ? <>
        <button className={soft} onClick={() => h.onWithdraw(r, pending)}><Undo2 size={13} /> {translatePortalText('Withdraw')}</button>
        {canApproveInPerson && <button className={good} onClick={() => h.onRecordApproval(r, pending)}><UserCheck size={13} /> {translatePortalText('Record approval in person')}</button>}
        {wo && <button className={soft} onClick={() => h.onOpenWorkOrder(r)}>{wo.code ?? translatePortalText('Work order')} <ArrowRight size={12} className="rtl:rotate-180" /></button>}
      </> : (
        <button className={soft} onClick={() => h.onEstimate(r)}><Receipt size={13} /> {translatePortalText('Send estimate')}</button>
      )
      break
    }
    case 'in_work': {
      const inspection = wo?.phase === 'inspection'
      line = inspection
        ? translatePortalTemplate('Inspection visit under way · {{code}}', { code: wo?.code ?? '' })
        : translatePortalTemplate('Work order {{code}} · {{status}}', { code: wo?.code ?? '', status: translatePortalText((wo?.status ?? '').replace(/_/g, ' ').replace(/^./, c => c.toUpperCase())) })
      tone = 'text-violet-700'
      buttons = <>
        <button className={primary} onClick={() => h.onOpenWorkOrder(r)}>{translatePortalText('Open work order')} <ArrowRight size={12} className="rtl:rotate-180" /></button>
        {inspection && allowedKinds(r).repair && <button className={soft} onClick={() => h.onEstimate(r, 'repair')}><Receipt size={13} /> {translatePortalText('Send repair estimate')}</button>}
      </>
      break
    }
    case 'repair_agreed':
      line = translatePortalTemplate('Repair agreed · {{amount}}', { amount: money(approved) })
      tone = 'text-emerald-700'
      buttons = <button className={primary} onClick={() => h.onCreateWorkOrder(r, 'repair')}><ClipboardList size={13} /> {translatePortalText('Create work order')}</button>
      break
    case 'inspection_agreed':
      line = translatePortalTemplate('Inspection fee agreed · {{amount}}', { amount: money(inspectionFeeOf(r)) })
      tone = 'text-emerald-700'
      buttons = <>
        <button className={primary} onClick={() => h.onCreateWorkOrder(r, 'inspection')}><Search size={13} /> {translatePortalText('Book inspection')}</button>
        <button className={soft} onClick={() => h.onEstimate(r, 'repair')}><Receipt size={13} /> {translatePortalText('Send repair estimate')}</button>
      </>
      break
    case 'price_declined':
      line = translatePortalText('Owner declined the price — send a revised estimate or close the request')
      tone = 'text-rose-600'
      buttons = <>
        <button className={primary} onClick={() => h.onEstimate(r)}><Receipt size={13} /> {translatePortalText('Send a revised estimate')}</button>
        <button className={bad} onClick={() => h.onDecline(r)}><X size={13} /> {translatePortalText('Close request')}</button>
      </>
      break
    case 'needs_price':
      line = translatePortalText('Accepted — price to follow')
      tone = 'text-indigo-700'
      buttons = <>
        <button className={primary} onClick={() => h.onEstimate(r)}><Receipt size={13} /> {translatePortalText('Send estimate')}</button>
        <button className={soft} onClick={() => h.onCreateWorkOrder(r, 'inspection')}><Search size={13} /> {translatePortalText('Book inspection')}</button>
      </>
      break
    case 'completed':
      line = translatePortalText('Job completed')
      tone = 'text-emerald-700'
      buttons = wo ? <button className={soft} onClick={() => h.onOpenWorkOrder(r)}>{wo.code ?? translatePortalText('Work order')} <ArrowRight size={12} className="rtl:rotate-180" /></button> : null
      break
    default:
      line = r.status === 'cancelled' ? translatePortalText('Cancelled') : translatePortalText('Declined')
      tone = 'text-slate-400'
  }

  return (
    <div className="min-w-0">
      <p className={`text-[11px] font-bold leading-snug ${tone}`}>{line}</p>
      {buttons && <div className={`mt-1.5 flex gap-1.5 ${stacked ? 'flex-wrap' : 'flex-wrap'}`}>{buttons}</div>}
    </div>
  )
}

// ── Overflow menu ───────────────────────────────────────────────────────────

export interface OverflowItem { key: string; text: string; icon?: React.ReactNode; onClick: () => void; hidden?: boolean; danger?: boolean }

/** The secondary actions of a row, out of the way of the next step. */
export function OverflowMenu({ items }: { items: OverflowItem[] }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])
  const shown = items.filter(i => !i.hidden)
  if (!shown.length) return null
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(o => !o)} aria-label={translatePortalText('More actions')} title={translatePortalText('More actions')}
        className="grid h-8 w-8 place-items-center rounded-lg bg-slate-100 text-slate-500 transition hover:bg-slate-200">
        <MoreHorizontal size={15} />
      </button>
      {open && (
        <div className="absolute end-0 top-9 z-30 min-w-[190px] overflow-hidden rounded-xl border border-slate-100 bg-white py-1 shadow-lg">
          {shown.map(i => (
            <button key={i.key} onClick={() => { setOpen(false); i.onClick() }}
              className={`flex w-full items-center gap-2 px-3 py-2 text-start text-xs font-bold transition hover:bg-sand ${i.danger ? 'text-rose-600' : 'text-slate-600'}`}>
              {i.icon}{i.text}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Estimate builder ────────────────────────────────────────────────────────

interface DraftLine { label: string; type: MaintenanceEstimateLineType; qty: string; unitPrice: string }
const LINE_TYPES: MaintenanceEstimateLineType[] = ['labour', 'parts', 'fee', 'other']
const lineTypeText = (t: MaintenanceEstimateLineType) => {
  switch (t) {
    case 'parts': return translatePortalText('Parts')
    case 'fee': return translatePortalText('Fee')
    case 'other': return translatePortalText('Other')
    default: return translatePortalText('Labour')
  }
}
const blankLine = (type: MaintenanceEstimateLineType = 'labour'): DraftLine => ({ label: '', type, qty: '1', unitPrice: '' })
const lineAmount = (l: DraftLine) => {
  const q = Number(l.qty); const p = Number(l.unitPrice)
  return Number.isFinite(q) && Number.isFinite(p) ? round2(q * p) : 0
}

/** Where a new estimate's lines start: what the boater picked, at its listed price. */
function startingLines(r: MaintenanceProviderRequest, kind: MaintenanceEstimateKind): DraftLine[] {
  // A revision starts from the last price of this kind the owner did not take.
  const previous = [...estimatesOf(r)].reverse().find(e => e.kind === kind && e.status !== 'accepted')
  if (previous?.lines.length) {
    return previous.lines.map(l => ({ label: l.label, type: l.type, qty: String(l.qty), unitPrice: String(l.unitPrice) }))
  }
  if (kind === 'inspection') return [{ label: translatePortalText('Inspection visit and assessment'), type: 'fee', qty: '1', unitPrice: '' }]
  if (kind === 'additional') return [blankLine()]
  const name = (p: { name: string; nameAr?: string }) => String(localizedField(p, 'name') ?? p.name)
  const picks = [r.servicePackage, ...(r.serviceAddOns ?? [])].filter(Boolean) as { name: string; nameAr?: string; priceFrom: number }[]
  if (picks.length) return picks.map(p => ({ label: name(p), type: 'labour' as const, qty: '1', unitPrice: p.priceFrom ? String(p.priceFrom) : '' }))
  // The customer's own per-trade hours, priced by the shop.
  if (r.items?.length) return r.items.map(it => ({ label: it.name, type: 'labour' as const, qty: String(it.hours || 1), unitPrice: '' }))
  return [blankLine()]
}

const KIND_ORDER: MaintenanceEstimateKind[] = ['inspection', 'repair', 'additional']
const kindHelp = (k: MaintenanceEstimateKind) => {
  switch (k) {
    case 'inspection': return translatePortalText('A fixed fee to go and assess the job when it cannot be priced from the description.')
    case 'additional': return translatePortalText('Extra work found during the repair. A running job pauses until the owner answers.')
    default: return translatePortalText('The price of the job itself. Once agreed, changes go as additional work.')
  }
}
const kindBlocked = (k: MaintenanceEstimateKind) => {
  switch (k) {
    case 'additional': return translatePortalText('Needs an agreed repair price first.')
    default: return translatePortalText('A repair price is already agreed — send additional work instead.')
  }
}

/**
 * Prices a request (or part of it) for the owner's approval.
 * `kind` preselects one; otherwise the first the server will take.
 */
export function EstimateBuilderModal({ record, kind: initialKind, onClose, onSent }: {
  record: MaintenanceProviderRequest | null
  kind?: MaintenanceEstimateKind
  onClose: () => void
  onSent: (request: MaintenanceProviderRequest) => void
}) {
  const allowed = allowedKinds(record)
  // Repair first: it is what most requests need; an inspection fee is the exception.
  const firstAllowed = (['repair', 'inspection', 'additional'] as const).find(k => allowed[k]) ?? 'repair'
  const [kind, setKind] = useState<MaintenanceEstimateKind>('repair')
  const [lines, setLines] = useState<DraftLine[]>([blankLine()])
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [menu, setMenu] = useState<MaintenanceServiceCatalogItem[]>([])

  useEffect(() => {
    if (!record) return
    const k = initialKind && allowed[initialKind] ? initialKind : firstAllowed
    setKind(k)
    setLines(startingLines(record, k))
    setNotes('')
    maintenancePortalApi.serviceCatalogue()
      .then(res => setMenu(res.data.items.filter(i => i.status === 'active')))
      .catch(() => setMenu([]))
  }, [record?.id, initialKind])

  if (!record) return null
  const pending = pendingEstimateOf(record)
  const workUnderWay = !!record.workOrder && UNDER_WAY.includes(record.workOrder.status ?? '')
  const subtotal = round2(lines.reduce((s, l) => s + lineAmount(l), 0))
  const approved = approvedTotalOf(record)

  const pickKind = (k: MaintenanceEstimateKind) => {
    if (!allowed[k]) return
    // Untouched starting lines follow the kind; anything typed stays.
    const untouched = lines.every(l => !l.unitPrice) || JSON.stringify(lines) === JSON.stringify(startingLines(record, kind))
    setKind(k)
    if (untouched) setLines(startingLines(record, k))
  }
  const setLine = (i: number, patch: Partial<DraftLine>) => setLines(prev => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)))
  const addFromMenu = (id: string) => {
    const item = menu.find(m => m.id === id || m._id === id)
    if (!item) return
    const label = String(localizedField(item, 'name') ?? item.name)
    setLines(prev => [...prev.filter(l => l.label.trim() || l.unitPrice), { label, type: 'labour', qty: '1', unitPrice: String(item.priceFrom ?? '') }])
  }

  const send = async () => {
    const clean = lines.filter(l => l.label.trim() || l.unitPrice)
    if (!clean.length) { maintToast('Add at least one line to the estimate', 'warn'); return }
    if (clean.some(l => !l.label.trim())) { maintToast('Describe each line', 'warn'); return }
    if (clean.some(l => !(Number(l.qty) > 0))) { maintToast('Each line needs a quantity above zero', 'warn'); return }
    if (clean.some(l => l.unitPrice === '' || !(Number(l.unitPrice) >= 0))) { maintToast('Each line needs a price', 'warn'); return }
    if (!(subtotal > 0)) { maintToast('The estimate total must be above zero', 'warn'); return }
    setBusy(true)
    try {
      const res = await maintenancePortalApi.sendEstimate(record.id, {
        kind,
        lines: clean.map(l => ({ label: l.label.trim(), type: l.type, qty: Number(l.qty), unitPrice: round2(Number(l.unitPrice)) })),
        notes: notes.trim() || undefined,
      })
      maintToast(workUnderWay ? 'Estimate sent — the job is paused until the owner answers' : 'Estimate sent — the owner approves or declines it in the app')
      onSent(res.data.request)
      onClose()
    } catch (error) {
      maintToast(errorText(error, 'Could not send the estimate'), 'warn')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={onClose} title={translatePortalText('Send estimate')} wide>
      <p className="mb-4 text-sm text-slate-500">{record.boatName} — {String(localizedField(record, 'title') ?? record.title)}</p>

      <p className="label">{translatePortalText('What are you pricing?')}</p>
      <div className="grid gap-2 sm:grid-cols-3">
        {KIND_ORDER.map(k => {
          const on = kind === k
          const enabled = allowed[k]
          return (
            <button key={k} type="button" disabled={!enabled} onClick={() => pickKind(k)}
              className={`rounded-xl border p-3 text-start transition disabled:cursor-not-allowed disabled:opacity-50 ${on ? 'border-violet-400 bg-violet-50 ring-2 ring-violet-200' : 'border-slate-200 bg-white hover:border-violet-200'}`}>
              <p className="text-[13px] font-extrabold text-deep-900">{kindLabel(k)}</p>
              <p className="mt-1 text-[11px] leading-snug text-slate-500">{enabled ? kindHelp(k) : kindBlocked(k)}</p>
            </button>
          )
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-2">
        <p className="label !mb-0">{translatePortalText('Lines')}</p>
        {menu.length > 0 && (
          <select className="input !w-auto !py-1.5 !text-xs" value="" onChange={e => addFromMenu(e.target.value)}>
            <option value="">{translatePortalText('Add from your service menu…')}</option>
            {menu.map(m => <option key={m.id} value={m.id}>{String(localizedField(m, 'name') ?? m.name)} · {money(m.priceFrom)}</option>)}
          </select>
        )}
      </div>
      <div className="mt-2 space-y-2">
        <div className="hidden grid-cols-[1fr_110px_70px_110px_100px_32px] gap-2 px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 sm:grid">
          <span>{translatePortalText('Description')}</span><span>{translatePortalText('Type')}</span><span>{translatePortalText('Qty')}</span>
          <span>{translatePortalText('Unit price')}</span><span className="text-end">{translatePortalText('Amount')}</span><span />
        </div>
        {lines.map((l, i) => (
          <div key={i} className="grid grid-cols-2 gap-2 rounded-xl border border-slate-100 bg-sand/40 p-2 sm:grid-cols-[1fr_110px_70px_110px_100px_32px] sm:items-center sm:border-0 sm:bg-transparent sm:p-0">
            <input className="input col-span-2 sm:col-span-1 !py-1.5 !text-sm" value={l.label} maxLength={200} onChange={e => setLine(i, { label: e.target.value })} placeholder={translatePortalText('e.g. Replace raw-water impeller')} />
            <select className="input !py-1.5 !text-xs" value={l.type} onChange={e => setLine(i, { type: e.target.value as MaintenanceEstimateLineType })}>
              {LINE_TYPES.map(t => <option key={t} value={t}>{lineTypeText(t)}</option>)}
            </select>
            <input className="input !py-1.5 text-center !text-sm" type="number" min={0} step="0.5" inputMode="decimal" value={l.qty} onChange={e => setLine(i, { qty: e.target.value })} aria-label={translatePortalText('Qty')} />
            <input className="input !py-1.5 !text-sm" type="number" min={0} step="0.01" inputMode="decimal" value={l.unitPrice} onChange={e => setLine(i, { unitPrice: e.target.value })} placeholder="0.00" aria-label={translatePortalText('Unit price')} />
            <span className="self-center text-end font-display text-sm font-extrabold text-deep-900">{money(lineAmount(l))}</span>
            <button type="button" disabled={lines.length === 1} onClick={() => setLines(prev => prev.filter((_, idx) => idx !== i))}
              className="grid h-8 w-8 place-items-center justify-self-end rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30" title={translatePortalText('Remove this line')}>
              <Trash2 size={14} />
            </button>
          </div>
        ))}
        <button type="button" onClick={() => setLines(prev => [...prev, blankLine(kind === 'inspection' ? 'fee' : 'labour')])} className="btn-ghost !py-1.5 !px-3 !text-xs">
          <Plus size={13} /> {translatePortalText('Add line')}
        </button>
      </div>

      <div className="mt-4 rounded-xl border border-violet-100 bg-violet-50/60 p-3">
        <div className="flex items-center justify-between text-sm font-extrabold text-deep-900">
          <span>{translatePortalText('Subtotal')}</span><span>{money(subtotal)}</span>
        </div>
        <p className="mt-0.5 text-[11px] font-semibold text-slate-500">{translatePortalText('VAT added on the invoice')}</p>
        {kind === 'additional' && approved > 0 && (
          <p className="mt-1 text-[11px] font-semibold text-violet-700">
            {translatePortalTemplate('Approved so far {{approved}} — with this, up to {{total}} can be billed.', { approved: money(approved), total: money(round2(approved + subtotal)) })}
          </p>
        )}
      </div>

      <label className="label mt-4">{translatePortalText('Notes for the owner')}</label>
      <textarea className="input" rows={2} maxLength={2000} value={notes} onChange={e => setNotes(e.target.value)} placeholder={translatePortalText('e.g. Includes sea trial. Parts subject to availability.')} />

      {pending && (
        <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-700">
          {translatePortalTemplate('This replaces the {{what}} of {{amount}} still waiting for the owner.', { what: kindShort(pending.kind), amount: money(pending.subtotal) })}
        </p>
      )}
      {workUnderWay && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-700">
          <PauseCircle size={14} className="mt-0.5 shrink-0" />
          {translatePortalText('The work order pauses until the owner answers, then carries on where it was.')}
        </p>
      )}
      <p className="mt-3 text-xs text-slate-400">{translatePortalText('The owner approves or declines it in the BoatPro app. Work and billing never go past what they approve.')}</p>

      <div className="mt-6 flex justify-end gap-2">
        <button onClick={onClose} className="btn-ghost">{translatePortalText('Cancel')}</button>
        <button onClick={() => void send()} disabled={busy} className="btn-maint">
          {translatePortalTemplate('Send {{what}} · {{amount}}', { what: kindShort(kind), amount: money(subtotal) })}
        </button>
      </div>
    </Modal>
  )
}

// ── Owner approval recorded at the desk ─────────────────────────────────────

export function RecordApprovalModal({ record, estimate, onClose, onDone }: {
  record: MaintenanceProviderRequest | null
  estimate: MaintenanceEstimate | null
  onClose: () => void
  onDone: (request: MaintenanceProviderRequest) => void
}) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { setNote('') }, [estimate?.id])
  if (!record || !estimate) return null
  const submit = async () => {
    if (note.trim().length < 3) { maintToast('Say how the owner approved (e.g. "signed at the desk")', 'warn'); return }
    setBusy(true)
    try {
      const res = await maintenancePortalApi.approveEstimateInPerson(record.id, estimate.id, note.trim())
      maintToast('Approval recorded')
      onDone(res.data.request)
      onClose()
    } catch (error) {
      maintToast(errorText(error, 'Could not record the approval'), 'warn')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open onClose={onClose} title={translatePortalText('Record approval in person')}>
      <p className="text-sm text-slate-500">{record.boatName} — {String(localizedField(record, 'title') ?? record.title)}</p>
      <div className="mt-3 rounded-xl bg-sand p-3 text-sm font-extrabold text-deep-900">
        {kindLabel(estimate.kind)} · {money(estimate.subtotal)}
      </div>
      <p className="mt-3 text-xs text-slate-500">{translatePortalText('Use this only when the owner approved in front of you. It counts as their approval and is kept in the audit log.')}</p>
      <label className="label mt-4">{translatePortalText('How did the owner approve?')}</label>
      <textarea className="input" rows={2} maxLength={500} value={note} onChange={e => setNote(e.target.value)} placeholder={translatePortalText('e.g. Signed the estimate at the desk')} autoFocus />
      <div className="mt-6 flex justify-end gap-2">
        <button onClick={onClose} className="btn-ghost">{translatePortalText('Cancel')}</button>
        <button onClick={() => void submit()} disabled={busy || note.trim().length < 3} className="btn-maint disabled:opacity-50">{translatePortalText('Record approval')}</button>
      </div>
    </Modal>
  )
}

// ── Decline (pending) or close (accepted) a request, with a reason ───────────

/** Closing is final for the owner — say what the gentler alternative is. */
const pendingOrDeclinedHint = (r: MaintenanceProviderRequest) => (
  <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-700">
    {requestStage(r) === 'price_declined'
      ? translatePortalText('The owner declined your price. You can send a revised estimate instead of closing the request.')
      : translatePortalText('Closing ends the request for the owner. If the price is the issue, send a revised estimate instead.')}
  </p>
)

export function DeclineRequestModal({ record, onClose, onDone }: {
  record: MaintenanceProviderRequest | null
  onClose: () => void
  onDone: () => void
}) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { setReason('') }, [record?.id])
  if (!record) return null
  // A new request is declined; an accepted one (e.g. after the owner turned the price down) is closed.
  const closing = record.status !== 'pending'
  const submit = async () => {
    if (reason.trim().length < 3) { maintToast('Give the owner a reason', 'warn'); return }
    setBusy(true)
    try {
      await maintenancePortalApi.updateRequest(record.id, { status: 'declined', declineReason: reason.trim() })
      maintToast(closing ? 'Request closed' : 'Request declined', 'warn')
      onDone()
      onClose()
    } catch (error) {
      maintToast(errorText(error, 'Could not update request'), 'warn')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open onClose={onClose} title={closing ? translatePortalText('Close request') : translatePortalText('Decline request')}>
      <p className="text-sm text-slate-500">{record.boatName} — {String(localizedField(record, 'title') ?? record.title)}</p>
      {closing && pendingOrDeclinedHint(record)}
      <label className="label mt-4">{translatePortalText('Reason (the owner sees this)')}</label>
      <textarea className="input" rows={3} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} placeholder={translatePortalText('e.g. We do not service this engine type')} autoFocus />
      <div className="mt-6 flex justify-end gap-2">
        <button onClick={onClose} className="btn-ghost">{translatePortalText('Cancel')}</button>
        <button onClick={() => void submit()} disabled={busy || reason.trim().length < 3} className="btn-maint !bg-rose-600 disabled:opacity-50">{closing ? translatePortalText('Close request') : translatePortalText('Decline request')}</button>
      </div>
    </Modal>
  )
}

// ── Estimates timeline ──────────────────────────────────────────────────────

export function EstimatesTimeline({ record }: { record: MaintenanceProviderRequest }) {
  const list = [...estimatesOf(record)].reverse()
  if (!list.length) {
    if (record.quotedAmount == null) return <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">{translatePortalText('No price sent yet.')}</p>
    return (
      <div className="rounded-xl border border-slate-100 bg-white p-3">
        <p className="text-xs font-extrabold text-deep-900">{translatePortalText('Quote')} · {money(record.quotedAmount)}</p>
        <PriceSummary record={record} />
        {record.quoteNotes && <p className="mt-1 text-[11px] text-slate-500">{String(localizedField(record, 'quoteNotes') ?? record.quoteNotes)}</p>}
      </div>
    )
  }
  return (
    <ol className="space-y-2">
      {list.map(e => (
        <li key={e.id} className={`rounded-xl border p-3 ${e.status === 'sent' ? 'border-amber-200 bg-amber-50/40' : e.status === 'accepted' ? 'border-emerald-100 bg-white' : 'border-slate-100 bg-white opacity-80'}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] font-extrabold text-deep-900">{kindLabel(e.kind)} · {money(e.subtotal)}</p>
            <span className={`chip ${ESTIMATE_STATUS_TONE[e.status]}`}>{estimateStatusText(e.status)}</span>
          </div>
          <table className="mt-2 w-full text-[11px]">
            <tbody>
              {e.lines.map((l, i) => (
                <tr key={i} className="border-t border-slate-50">
                  <td className="py-1 pe-2 text-slate-600">{l.label} <span className="text-slate-400">· {lineTypeText(l.type)}</span></td>
                  <td className="py-1 pe-2 text-end text-slate-400 whitespace-nowrap"><bdi dir="ltr">{formatPortalNumber(l.qty)} × {money(l.unitPrice)}</bdi></td>
                  <td className="py-1 text-end font-bold text-deep-900 whitespace-nowrap">{money(l.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {e.notes && <p className="mt-1.5 text-[11px] text-slate-500">{e.notes}</p>}
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] font-semibold text-slate-400">
            <span>{translatePortalTemplate('Sent {{when}}', { when: whenText(e.sentAt) })}</span>
            {e.respondedAt && <span>{translatePortalTemplate('Answered {{when}}', { when: whenText(e.respondedAt) })}</span>}
            {e.status === 'accepted' && <span className="text-emerald-600">{e.approvedVia === 'in_person' ? translatePortalText('Approved in person') : translatePortalText('Approved in the app')}</span>}
          </div>
          {e.approvalNote && <p className="mt-1 text-[11px] text-slate-500">“{e.approvalNote}”</p>}
          {e.declineReason && <p className="mt-1 text-[11px] text-rose-600">{translatePortalTemplate('Owner’s reason: {{reason}}', { reason: e.declineReason })}</p>}
        </li>
      ))}
    </ol>
  )
}

// ── Request drawer ──────────────────────────────────────────────────────────

/** A request in full: what was asked, every price put to the owner, and what to do next. */
export function RequestDrawer({ record, onClose, picks, canApproveInPerson, handlers, secondary }: {
  record: MaintenanceProviderRequest | null
  onClose: () => void
  /** The menu picks block, rendered by the page that owns it. */
  picks?: React.ReactNode
  canApproveInPerson: boolean
  handlers: NextStepHandlers
  secondary?: OverflowItem[]
}) {
  if (!record) return null
  const approved = usesEstimates(record) ? approvedTotalOf(record) : record.customerQuoteResponse === 'accepted' ? Number(record.quotedAmount) || 0 : 0
  const pending = pendingEstimateOf(record)
  const when = record.preferredDate ? `${formatPortalDate(record.preferredDate)}${record.preferredSlot ? ` · ${record.preferredSlot}` : ''}` : whenText(record.requestedAt)
  return (
    <Modal open onClose={onClose} title={`REQ-${record.id.slice(-4).toUpperCase()} · ${record.boatName}`} wide>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-lg font-extrabold text-deep-900">{String(localizedField(record, 'title') ?? record.title)}</p>
          <p className="mt-0.5 text-xs text-slate-500">{record.customer?.name ?? translatePortalText('Customer')} · {when}{record.location ? ` · ${record.location}` : ''}</p>
        </div>
        {secondary && <OverflowMenu items={secondary} />}
      </div>
      <p className="mt-3 whitespace-pre-line text-sm text-slate-600">{String(localizedField(record, 'description') ?? record.description)}</p>
      {picks}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-3">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">{translatePortalText('Approved by owner')}</p>
          <p className="mt-1 font-display text-xl font-extrabold text-deep-900">{money(approved)}</p>
          <p className="text-[10px] font-semibold text-slate-400">{translatePortalText('The most the job can be billed, before VAT')}</p>
        </div>
        <div className="rounded-2xl border border-amber-100 bg-amber-50/50 p-3">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">{translatePortalText('Waiting for owner')}</p>
          <p className="mt-1 font-display text-xl font-extrabold text-deep-900">{pending ? money(pending.subtotal) : '—'}</p>
          <p className="text-[10px] font-semibold text-slate-400">{pending ? kindLabel(pending.kind) : translatePortalText('Nothing waiting')}</p>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-violet-100 bg-violet-50/40 p-3">
        <p className="mb-1 text-[10px] font-extrabold uppercase tracking-wider text-violet-700">{translatePortalText('Next step')}</p>
        <NextStep record={record} canApproveInPerson={canApproveInPerson} handlers={handlers} stacked />
      </div>

      <p className="mb-2 mt-5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">{translatePortalText('Estimates')}</p>
      <EstimatesTimeline record={record} />
    </Modal>
  )
}

// ── Work order phase ────────────────────────────────────────────────────────

/** Repair or inspection visit, with why an option is not open yet. */
export function PhasePicker({ record, phase, onPhase, free, onFree }: {
  record: MaintenanceProviderRequest
  phase: MaintenanceWorkOrderPhase
  onPhase: (p: MaintenanceWorkOrderPhase) => void
  free: boolean
  onFree: (v: boolean) => void
}) {
  const repairOk = repairAgreedOn(record)
  const inspectionPaid = inspectionAgreedOn(record)
  const fee = inspectionFeeOf(record)
  const option = (p: MaintenanceWorkOrderPhase, enabled: boolean, title: string, help: string) => (
    <button type="button" disabled={!enabled} onClick={() => onPhase(p)}
      className={`rounded-xl border p-3 text-start transition disabled:cursor-not-allowed disabled:opacity-50 ${phase === p ? 'border-violet-400 bg-violet-50 ring-2 ring-violet-200' : 'border-slate-200 bg-white hover:border-violet-200'}`}>
      <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-deep-900">{p === 'inspection' ? <Stethoscope size={14} /> : <Wrench size={14} />}{title}</p>
      <p className="mt-1 text-[11px] leading-snug text-slate-500">{help}</p>
    </button>
  )
  return (
    <div>
      <p className="label">{translatePortalText('Job type')}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {option('repair', repairOk, translatePortalText('Repair'),
          repairOk
            ? translatePortalTemplate('Repair agreed · billed up to {{amount}}', { amount: money(usesEstimates(record) ? approvedTotalOf(record) : Number(record.quotedAmount) || 0) })
            : translatePortalText('Needs the owner to approve a repair estimate first.'))}
        {option('inspection', !repairOk, translatePortalText('Inspection visit'),
          repairOk
            ? translatePortalText('The repair is already agreed — create the repair work order.')
            : inspectionPaid
              ? translatePortalTemplate('Inspection fee agreed · billed {{amount}}', { amount: money(fee) })
              : translatePortalText('Needs an approved inspection fee, or book it as a free inspection.'))}
      </div>
      {phase === 'inspection' && !repairOk && !inspectionPaid && (
        <label className="mt-3 flex items-start gap-2 rounded-xl border border-slate-200 bg-sand/50 p-3 text-xs font-semibold text-slate-600">
          <input type="checkbox" className="mt-0.5 h-4 w-4 rounded accent-violet-500" checked={free} onChange={e => onFree(e.target.checked)} />
          <span>{translatePortalText('Free inspection — no fee is charged for the visit. Send a repair estimate after assessing.')}</span>
        </label>
      )}
    </div>
  )
}

/** The phase a request's work order should start in, and whether it can start at all. */
export function defaultPhaseFor(r: MaintenanceProviderRequest): MaintenanceWorkOrderPhase {
  return repairAgreedOn(r) ? 'repair' : 'inspection'
}
export function phaseReady(r: MaintenanceProviderRequest, phase: MaintenanceWorkOrderPhase, free: boolean) {
  if (phase === 'repair') return repairAgreedOn(r)
  return !repairAgreedOn(r) && (inspectionAgreedOn(r) || free)
}

/** "Create work order" / "Book inspection" from a request row. */
export function WorkOrderFromRequestModal({ record, initialPhase, onClose, onCreate }: {
  record: MaintenanceProviderRequest | null
  initialPhase?: MaintenanceWorkOrderPhase
  onClose: () => void
  /** Resolves true once created; false when refused (e.g. the plan-limit modal took over). */
  onCreate: (body: Record<string, unknown>) => Promise<boolean>
}) {
  const [phase, setPhase] = useState<MaintenanceWorkOrderPhase>('repair')
  const [free, setFree] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!record) return
    const p = initialPhase ?? defaultPhaseFor(record)
    setPhase(p === 'repair' && !repairAgreedOn(record) ? 'inspection' : p)
    setFree(p === 'inspection' && !inspectionAgreedOn(record) && !repairAgreedOn(record))
  }, [record?.id, initialPhase])
  if (!record) return null
  const ready = phaseReady(record, phase, free)
  const submit = async () => {
    setBusy(true)
    try {
      const ok = await onCreate({ requestId: record.id, phase, ...(phase === 'inspection' && free && !inspectionAgreedOn(record) ? { freeInspection: true } : {}) })
      if (ok) onClose()
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open onClose={onClose} title={phase === 'inspection' ? translatePortalText('Book inspection') : translatePortalText('Create work order')}>
      <p className="mb-4 text-sm text-slate-500">{record.boatName} — {String(localizedField(record, 'title') ?? record.title)}</p>
      <PhasePicker record={record} phase={phase} onPhase={setPhase} free={free} onFree={setFree} />
      <p className="mt-3 text-xs text-slate-400">{translatePortalText('Assign the technician and schedule from the work order.')}</p>
      <div className="mt-6 flex justify-end gap-2">
        <button onClick={onClose} className="btn-ghost">{translatePortalText('Cancel')}</button>
        <button onClick={() => void submit()} disabled={busy || !ready} className="btn-maint disabled:opacity-50">
          {phase === 'inspection' ? translatePortalText('Book inspection') : translatePortalText('Create work order')}
        </button>
      </div>
    </Modal>
  )
}

// ── Inside a work order ─────────────────────────────────────────────────────

/**
 * The owner-approval side of a work order: what is agreed, what waits, and the
 * way to ask for more. Rendered only for jobs that came from a request.
 */
export function OwnerApprovalPanel({ record, phase, statusKey, isDone, canSend, canApproveInPerson, onEstimate, onChanged, onRecordApproval }: {
  record: MaintenanceProviderRequest
  phase?: MaintenanceWorkOrderPhase
  statusKey?: string
  isDone: boolean
  /** Owner/full-board accounts price work; technicians see the state only. */
  canSend: boolean
  canApproveInPerson: boolean
  onEstimate: (kind: MaintenanceEstimateKind) => void
  onChanged: () => void
  onRecordApproval: (e: MaintenanceEstimate) => void
}) {
  const [busy, setBusy] = useState(false)
  const pending = pendingEstimateOf(record)
  const approved = usesEstimates(record) ? approvedTotalOf(record) : record.customerQuoteResponse === 'accepted' ? Number(record.quotedAmount) || 0 : 0
  const allowed = allowedKinds(record)
  const inspection = phase === 'inspection'
  // An inspection visit asks for the repair; a repair asks for extra work. A
  // request priced before estimates can only take a repair estimate.
  const askKind: MaintenanceEstimateKind | null = inspection
    ? (allowed.repair ? 'repair' : null)
    : allowed.additional ? 'additional' : allowed.repair ? 'repair' : null
  const paused = statusKey === 'awaiting_approval' && !!pending

  const withdraw = async () => {
    if (!pending) return
    setBusy(true)
    try {
      await maintenancePortalApi.withdrawEstimate(record.id, pending.id)
      maintToast('Estimate withdrawn', 'info')
      onChanged()
    } catch (error) {
      maintToast(errorText(error, 'Could not withdraw the estimate'), 'warn')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={`rounded-2xl border p-4 ${paused ? 'border-amber-200 bg-amber-50/60' : 'border-slate-100 bg-white'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-600">{translatePortalText('Owner approval')} <PhaseBadge phase={phase} /></p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {inspection
              ? translatePortalTemplate('Inspection visit · billed {{fee}} (the agreed inspection fee)', { fee: money(inspectionFeeOf(record)) })
              : translatePortalTemplate('Approved total {{amount}} · the invoice never goes over it', { amount: money(approved) })}
          </p>
        </div>
        {canSend && !isDone && askKind && !pending && (
          <button onClick={() => onEstimate(askKind)} className="btn-maint !py-1.5 !px-3 !text-xs">
            <Receipt size={13} /> {askKind === 'repair' ? translatePortalText('Send repair estimate') : translatePortalText('Request approval for extra work')}
          </button>
        )}
      </div>
      {pending && (
        <div className="mt-3 rounded-xl border border-amber-200 bg-white p-3">
          <p className="flex items-center gap-1.5 text-xs font-extrabold text-amber-800">
            <PauseCircle size={14} />
            {paused
              ? translatePortalTemplate('Paused — waiting for owner to approve {{what}} · {{amount}}', { what: kindShort(pending.kind), amount: money(pending.subtotal) })
              : translatePortalTemplate('Awaiting owner · {{amount}} ({{what}})', { amount: money(pending.subtotal), what: kindShort(pending.kind) })}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">{translatePortalText('The job carries on where it was once the owner answers.')}</p>
          {canSend && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button disabled={busy} className={soft} onClick={() => void withdraw()}><Undo2 size={13} /> {translatePortalText('Withdraw')}</button>
              {canApproveInPerson && <button className={good} onClick={() => onRecordApproval(pending)}><UserCheck size={13} /> {translatePortalText('Record approval in person')}</button>}
              <button className={soft} onClick={() => onEstimate(pending.kind)}><Receipt size={13} /> {translatePortalText('Replace estimate')}</button>
            </div>
          )}
        </div>
      )}
      {usesEstimates(record) && (
        <details className="mt-3">
          <summary className="cursor-pointer text-[11px] font-bold text-violet-700">{translatePortalTemplate('Estimates ({{count}})', { count: estimatesOf(record).length })}</summary>
          <div className="mt-2"><EstimatesTimeline record={record} /></div>
        </details>
      )}
    </div>
  )
}
