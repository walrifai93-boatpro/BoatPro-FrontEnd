import React, { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileX2,
  Loader2,
  ShieldCheck,
  Upload,
  XCircle,
} from 'lucide-react'
import { adminApi, aiDocumentApi, fileUrl, type AIDocument, type AdminBoatApproval } from '../../api'
import { formatPortalDate, formatPortalNumber, formatPortalPercent, translatePortalText } from '../../i18n/runtime'
import { toast } from '../../ui'

type BoatDocItem = NonNullable<AdminBoatApproval['documents']>[number]

const STANDARD_BOAT_DOCS = [
  { key: 'registration_certificate', label: 'Certificate of Registry', aliases: ['registration_certificate', 'boat_registration', 'certificate of registry', 'registration'] },
  { key: 'vessel_license', label: 'Vessel Commercial License', aliases: ['vessel_license', 'boat_license', 'vessel commercial license', 'navigation_license'] },
  { key: 'insurance', label: 'Marine Insurance Policy', aliases: ['insurance', 'marine_insurance', 'marine insurance policy'] },
  { key: 'captain_license', label: 'Captain / Crew License', aliases: ['captain_license', 'captain / crew license', 'captain license'] },
  { key: 'radio_license', label: 'Radio / Station License', aliases: ['radio_license', 'radio / station license', 'station_license'] },
  { key: 'berth_agreement', label: 'Marina Berth Agreement', aliases: ['berth_agreement', 'marina berth agreement', 'slip_contract'] },
] as const

const IDENTITY_TEXT_KEYS = new Set([
  'vesselName', 'ownerName', 'captainName', 'marina', 'insuranceProvider',
  'portOfRegistry', 'manufacturer', 'model', 'registrationNumber',
  'vesselLicense', 'hullId', 'insurancePolicyNumber', 'captainLicense', 'callSign',
])

const cleanLegacyNote = (raw?: string | null): string => {
  if (!raw) return ''
  return raw
    .replace(/^(Company Commercial Registration \(CR\)|Certificate of Registry|Vessel Commercial License|Marine Insurance Policy|Captain \/ Crew License|Radio \/ Station License|Marina Berth Agreement|National \/ Resident ID|Boat Document)\s*[—–-]\s*/i, '')
    .trim()
}

function docMatchesSlot(doc: BoatDocItem, slot: (typeof STANDARD_BOAT_DOCS)[number]): boolean {
  const normType = String(doc.type || '').trim().toLowerCase()
  const normLabel = String(doc.label || '').trim().toLowerCase()
  if (normType && normType !== 'other') {
    return (slot.aliases as readonly string[]).includes(normType)
  }
  return (slot.aliases as readonly string[]).includes(normLabel)
}

function statusChipFor(doc?: BoatDocItem): { label: string; cls: string; icon: React.ReactNode } {
  if (!doc) {
    return {
      label: 'Not uploaded',
      cls: 'bg-rose-50 text-rose-600 ring-1 ring-rose-200',
      icon: <FileX2 size={12} />,
    }
  }
  if (doc.isExpired) {
    return {
      label: 'Expired',
      cls: 'bg-rose-50 text-rose-600 ring-1 ring-rose-200',
      icon: <XCircle size={12} />,
    }
  }
  if (doc.reviewStatus === 'approved') {
    return {
      label: 'Approved',
      cls: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
      icon: <CheckCircle2 size={12} />,
    }
  }
  if (doc.reviewStatus === 'rejected' || doc.reviewStatus === 'failed') {
    return {
      label: 'Rejected',
      cls: 'bg-rose-50 text-rose-600 ring-1 ring-rose-200',
      icon: <XCircle size={12} />,
    }
  }
  if (doc.typeMismatch) {
    return {
      label: 'Wrong doc',
      cls: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
      icon: <AlertTriangle size={12} />,
    }
  }
  return {
    label: 'Awaiting review',
    cls: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
    icon: <Clock size={12} />,
  }
}

function BoatDocRow({
  label,
  doc,
  slotKey,
  quietMissing,
  busy,
  onUpload,
  onOpenAiDoc,
}: {
  label: string
  doc?: BoatDocItem
  slotKey: string
  quietMissing?: boolean
  busy?: boolean
  onUpload?: (docType: string, label: string, file: File) => void
  onOpenAiDoc?: (doc: AIDocument) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const s = statusChipFor(doc)
  const linkUrl = doc?.fileUrl ? fileUrl(doc.fileUrl) : undefined
  const uploadedDate = doc?.uploadedAt ? new Date(doc.uploadedAt) : null
  const hasValidDate = Boolean(uploadedDate && !Number.isNaN(uploadedDate.getTime()))
  const confidence = doc?.confidence == null ? null : Math.round(Number(doc.confidence))
  const note = cleanLegacyNote(doc?.flagReason || doc?.mismatchReason)
  const flags: { code?: string; severity?: string; messageEn?: string; detail?: string }[] =
    Array.isArray((doc as any)?.validationFlags) ? (doc as any).validationFlags : []
  const hasWarning = Boolean(
    doc?.isExpired ||
    doc?.typeMismatch ||
    doc?.reviewStatus === 'rejected' ||
    note ||
    flags.some((f) => f.severity === 'critical' || f.severity === 'warning')
  )
  const criticalCount =
    flags.filter((f) => f.severity === 'critical').length ||
    ((doc?.isExpired || doc?.typeMismatch) ? 1 : 0)

  // Filter out legacy single-character OCR noise (e.g. vesselName: "s").
  const extracted = Object.entries(doc?.extractedData || {}).filter(([key, field]) => {
    const val = field?.value
    if (val === null || val === undefined) return false
    const str = String(val).trim()
    if (!str) return false
    if (IDENTITY_TEXT_KEYS.has(key) && str.length < 2) return false
    return true
  })

  return (
    <div className="px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          {linkUrl ? (
            <a
              href={linkUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex max-w-full items-center gap-1 text-[13px] font-semibold text-deep-900 hover:text-ocean-600 hover:underline"
              title={doc?.fileName || translatePortalText('Open document')}
            >
              <span className="truncate">{translatePortalText(label)}</span>
              <ExternalLink size={12} className="shrink-0 opacity-60" />
            </a>
          ) : (
            <span className="block truncate text-[13px] font-semibold text-deep-900">{translatePortalText(label)}</span>
          )}
          {doc && (doc.fileName || hasValidDate) && (
            <p className="truncate text-[10.5px] text-slate-400">
              {doc.fileName ? doc.fileName : ''}{doc.fileName && hasValidDate ? ' · ' : ''}{hasValidDate ? formatPortalDate(uploadedDate!) : ''}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className={`chip ${quietMissing && !doc ? 'bg-slate-100 text-slate-500' : s.cls}`}>
            {s.icon}
            {translatePortalText(s.label)}
          </span>
          {doc && confidence != null && (
            <span
              className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-bold ${hasWarning ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/70' : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'}`}
              title={translatePortalText(hasWarning ? 'OCR readability score — review findings below' : 'AI reading confidence')}
            >
              {formatPortalPercent(confidence)} {translatePortalText(hasWarning ? 'read' : 'AI')}
            </span>
          )}
          {doc?.aiDocumentId && onOpenAiDoc && (
            <button
              type="button"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700"
              onClick={async () => {
                try { onOpenAiDoc((await aiDocumentApi.detail(doc.aiDocumentId!)).data.document) }
                catch { toast(translatePortalText('Could not load AI review'), 'warn') }
              }}
            >
              <ShieldCheck size={11} />
              <span>{translatePortalText('Inspect AI')}</span>
            </button>
          )}
          {onUpload && (
            <>
              <input
                ref={inputRef}
                type="file"
                accept="application/pdf,image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (file) onUpload(slotKey, label, file)
                }}
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-1 text-[11px] font-bold text-sky-700 transition hover:bg-sky-100 disabled:opacity-50"
                title={translatePortalText(linkUrl ? 'Replace document' : 'Add document')}
              >
                {busy ? <Loader2 size={11} className="animate-spin" /> : <Upload size={11} />}
                <span>{translatePortalText(linkUrl ? 'Replace' : 'Add doc')}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {doc && (note || flags.length > 0) && (
        <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {criticalCount > 0 ? (
              <span className="rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-rose-700">
                {formatPortalNumber(criticalCount)} {translatePortalText('critical')}
              </span>
            ) : (
              <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-amber-800">
                {translatePortalText('AI note')}
              </span>
            )}
            <span className="min-w-0 flex-1 font-semibold text-slate-700">
              {translatePortalText(note || flags[0]?.messageEn || 'Please review this document.')}
            </span>
          </div>
          {flags.length > 0 && (
            <div className="mt-2 divide-y divide-slate-200/70 border-t border-slate-200/70 pt-1.5">
              {flags.map((flag, fi) => {
                const isCrit = flag.severity === 'critical'
                return (
                  <div key={`${flag.code || fi}`} className="flex items-start justify-between gap-3 py-1.5">
                    <div className="flex min-w-0 flex-1 items-start gap-1.5">
                      <AlertTriangle size={12} className={`mt-0.5 shrink-0 ${isCrit ? 'text-rose-500' : 'text-amber-500'}`} />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold text-slate-800">{translatePortalText(flag.messageEn || '')}</p>
                        {flag.detail && (
                          <p className="text-[10px] text-slate-500">{translatePortalText(flag.detail)}</p>
                        )}
                      </div>
                    </div>
                    {flag.code && (
                      <span className="shrink-0 rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-slate-600">
                        {flag.code}
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {doc && extracted.length > 0 && (
        <div className="mt-2 grid gap-1 sm:grid-cols-3">
          {extracted.slice(0, 6).map(([key, field]) => (
            <div key={key} className="min-w-0 rounded-lg bg-slate-50 px-2 py-1">
              <p className="truncate text-[9px] font-bold uppercase text-slate-400">{translatePortalText(key.replace(/([A-Z])/g, ' $1'))}</p>
              <p className="truncate text-[11px] font-semibold text-slate-700">
                {typeof field?.value === 'number' ? formatPortalNumber(field.value) : String(field?.value ?? '—')}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function AdminBoatDocumentsSection({
  boatId,
  documents,
  isDiver,
  onUploaded,
  onOpenAiDoc,
}: {
  boatId: string
  documents?: AdminBoatApproval['documents']
  isDiver?: boolean
  onUploaded?: () => Promise<void> | void
  onOpenAiDoc?: (doc: AIDocument) => void
}) {
  const customInputRef = useRef<HTMLInputElement>(null)
  const [showCustomUpload, setShowCustomUpload] = useState(false)
  const [customLabel, setCustomLabel] = useState('')
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [aiPollLeft, setAiPollLeft] = useState(0)

  const docs = documents ?? []

  // After uploading, poll briefly in the background so async AI extraction
  // results appear automatically without reopening the modal.
  useEffect(() => {
    if (!boatId || aiPollLeft <= 0 || !onUploaded) return
    const timer = window.setTimeout(() => {
      setAiPollLeft((n) => n - 1)
      void onUploaded()
    }, 4000)
    return () => window.clearTimeout(timer)
  }, [boatId, aiPollLeft, onUploaded])

  const handleUpload = async (docType: string, label: string, file: File) => {
    if (!boatId || busyKey) return
    const key = docType === 'other' ? `other:${label}` : docType
    setBusyKey(key)
    try {
      await adminApi.uploadBoatDocument(boatId, file, { docType, label })
      toast(translatePortalText('Document uploaded — AI is checking it in the background'), 'success')
      if (docType === 'other') {
        setCustomLabel('')
        setShowCustomUpload(false)
      }
      setAiPollLeft(6)
      await onUploaded?.()
    } catch (e) {
      toast(translatePortalText(e instanceof Error ? e.message : 'Upload failed'), 'warn')
    } finally {
      setBusyKey(null)
    }
  }

  const matchedIndices = new Set<number>()
  const slotRows = STANDARD_BOAT_DOCS.map((slot) => {
    const idx = docs.findIndex((d, i) => !matchedIndices.has(i) && docMatchesSlot(d, slot))
    if (idx >= 0) matchedIndices.add(idx)
    return { slot, doc: idx >= 0 ? docs[idx] : undefined }
  })
  const extraDocs = docs.filter((_, i) => !matchedIndices.has(i))

  const uploadedCount = slotRows.filter((r) => Boolean(r.doc)).length
  const approvedCount = slotRows.filter((r) => r.doc?.reviewStatus === 'approved' && !r.doc.isExpired).length

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="label !mb-0">{translatePortalText('Document checklist')}</p>
        <span className={`text-[11px] font-bold ${isDiver || approvedCount === STANDARD_BOAT_DOCS.length ? 'text-emerald-600' : uploadedCount > 0 ? 'text-amber-600' : 'text-rose-600'}`}>
          {isDiver
            ? translatePortalText('No documents required')
            : approvedCount === STANDARD_BOAT_DOCS.length
              ? `${formatPortalNumber(STANDARD_BOAT_DOCS.length)} / ${formatPortalNumber(STANDARD_BOAT_DOCS.length)} ${translatePortalText('Approved')}`
              : `${formatPortalNumber(uploadedCount)} / ${formatPortalNumber(STANDARD_BOAT_DOCS.length)} ${translatePortalText('uploaded')}`}
        </span>
      </div>

      <div className="divide-y divide-slate-100 rounded-xl border border-slate-100">
        {slotRows.map(({ slot, doc }) => (
          <BoatDocRow
            key={slot.key}
            label={slot.label}
            doc={doc}
            slotKey={slot.key}
            quietMissing={isDiver}
            busy={busyKey === slot.key}
            onUpload={boatId ? handleUpload : undefined}
            onOpenAiDoc={onOpenAiDoc}
          />
        ))}
      </div>

      <div className="mb-1 mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-slate-400">
          {translatePortalText('Other / custom documents')}
        </p>
        {boatId && (
          <button
            type="button"
            disabled={Boolean(busyKey)}
            onClick={() => setShowCustomUpload((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-1 text-[11px] font-bold text-sky-700 transition hover:bg-sky-100 disabled:opacity-50"
          >
            <Upload size={11} />
            <span>{translatePortalText('Add custom document')}</span>
          </button>
        )}
      </div>

      {showCustomUpload && (
        <div className="mb-2 flex flex-wrap items-end gap-2 rounded-xl border border-sky-100 bg-sky-50/50 p-2.5">
          <div className="min-w-[180px] flex-1">
            <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
              {translatePortalText('Document name')}
            </label>
            <input
              type="text"
              className="input !py-1.5 text-xs"
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              placeholder={translatePortalText('e.g. Survey report, safety certificate')}
            />
          </div>
          <input
            ref={customInputRef}
            type="file"
            accept="application/pdf,image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void handleUpload('other', customLabel.trim() || file.name.replace(/\.[^.]+$/, '') || 'Custom Document', file)
            }}
          />
          <button
            type="button"
            disabled={Boolean(busyKey)}
            onClick={() => customInputRef.current?.click()}
            className="btn-admin !py-1.5 !px-3 text-xs disabled:opacity-60"
          >
            {busyKey?.startsWith('other:') ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
            <span>{translatePortalText(busyKey?.startsWith('other:') ? 'Uploading…' : 'Choose file')}</span>
          </button>
        </div>
      )}

      {extraDocs.length > 0 && (
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-100">
          {extraDocs.map((doc, idx) => (
            <BoatDocRow
              key={`${doc.aiDocumentId || doc.fileUrl || idx}`}
              label={doc.label || doc.fileName || 'Custom Document'}
              doc={doc}
              slotKey="other"
              quietMissing
              busy={busyKey === `other:${doc.label || 'Custom Document'}`}
              onUpload={boatId ? handleUpload : undefined}
              onOpenAiDoc={onOpenAiDoc}
            />
          ))}
        </div>
      )}
    </div>
  )
}
