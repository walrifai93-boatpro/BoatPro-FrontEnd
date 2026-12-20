import React, { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Clock, ExternalLink, FileX2, Loader2, Upload, XCircle } from 'lucide-react'
import { adminApi, fileUrl, type ApiApplicantDocChecklist, type ApiApplicantDocSlot } from '../../api'
import { translatePortalText, formatPortalNumber } from '../../i18n/runtime'
import { toast } from '../../ui'

/**
 * An applicant's documents against the checklist as the admin has it set
 * today — so the reviewer sees what is still owed rather than only what was
 * uploaded, including anything made required after the provider submitted.
 *
 * When `ownerId` is provided, each row also includes an inline **Add document**
 * / **Replace** upload control so an admin can file paperwork on the provider's
 * behalf straight from the checklist.
 */

const STATUS: Record<ApiApplicantDocSlot['status'], { label: string; cls: string; icon: React.ReactNode }> = {
  approved: { label: 'Approved', cls: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200', icon: <CheckCircle2 size={12} /> },
  pending: { label: 'Awaiting review', cls: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200', icon: <Clock size={12} /> },
  rejected: { label: 'Rejected', cls: 'bg-rose-50 text-rose-600 ring-1 ring-rose-200', icon: <XCircle size={12} /> },
  missing: { label: 'Not uploaded', cls: 'bg-rose-50 text-rose-600 ring-1 ring-rose-200', icon: <FileX2 size={12} /> },
}

function Slot({
  slot,
  required,
  ownerId,
  busy,
  onUpload,
}: {
  slot: ApiApplicantDocSlot
  required: boolean
  ownerId?: string
  busy?: boolean
  onUpload?: (docType: string, file: File) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const s = STATUS[slot.status]
  // An optional document nobody uploaded is not a problem, so it is not painted as one.
  const quiet = !required && slot.status === 'missing'
  const linkUrl = slot.fileUrl ? fileUrl(slot.fileUrl) : undefined

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {linkUrl ? (
          <a
            href={linkUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-w-0 items-center gap-1 text-[13px] font-semibold text-deep-900 hover:text-ocean-600 hover:underline"
            title={slot.fileName || translatePortalText('Open document')}
          >
            <span className="truncate">{translatePortalText(slot.label)}</span>
            <ExternalLink size={12} className="shrink-0 opacity-60" />
          </a>
        ) : (
          <span className="truncate text-[13px] font-semibold text-deep-900">{translatePortalText(slot.label)}</span>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <span className={`chip ${quiet ? 'bg-slate-100 text-slate-500' : s.cls}`}>
          {s.icon}
          {translatePortalText(s.label)}
        </span>
        {ownerId && onUpload && (
          <>
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) onUpload(slot.docType, file)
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
  )
}

export function RequiredDocsChecklist({
  checklist,
  ownerId,
  onUploaded,
}: {
  checklist?: ApiApplicantDocChecklist | null
  ownerId?: string
  onUploaded?: () => Promise<void> | void
}) {
  const [uploadingType, setUploadingType] = useState<string | null>(null)

  if (!checklist) return null
  const { required, optional, outstanding } = checklist

  const handleUpload = async (docType: string, file: File) => {
    if (!ownerId || uploadingType) return
    setUploadingType(docType)
    try {
      await adminApi.uploadProviderDocument(ownerId, docType, file, { autoApprove: true })
      toast(translatePortalText('Document uploaded'), 'success')
      await onUploaded?.()
    } catch (e) {
      toast(translatePortalText(e instanceof Error ? e.message : 'Upload failed'), 'warn')
    } finally {
      setUploadingType(null)
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="label !mb-0">{translatePortalText('Document checklist')}</p>
        <span className={`text-[11px] font-bold ${outstanding.length ? 'text-rose-600' : 'text-emerald-600'}`}>
          {required.length === 0
            ? translatePortalText('No documents required')
            : outstanding.length
              ? `${formatPortalNumber(outstanding.length)} / ${formatPortalNumber(required.length)} ${translatePortalText('pending')}`
              : `${formatPortalNumber(required.length)} / ${formatPortalNumber(required.length)} ${translatePortalText('Approved')}`}
        </span>
      </div>
      {required.length > 0 && (
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-100">
          {required.map((slot) => (
            <Slot
              key={slot.docType}
              slot={slot}
              required
              ownerId={ownerId}
              busy={uploadingType === slot.docType}
              onUpload={handleUpload}
            />
          ))}
        </div>
      )}
      {optional.length > 0 && (
        <>
          <p className="mb-1 mt-3 text-[10px] font-extrabold uppercase tracking-[0.18em] text-slate-400">{translatePortalText('Optional')}</p>
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-100">
            {optional.map((slot) => (
              <Slot
                key={slot.docType}
                slot={slot}
                required={false}
                ownerId={ownerId}
                busy={uploadingType === slot.docType}
                onUpload={handleUpload}
              />
            ))}
          </div>
        </>
      )}
      <p className="mt-2 text-[11px] text-slate-400">
        <Link to="/admin/required-documents" className="font-semibold text-ocean-600 hover:underline">{translatePortalText('Required Documents')}</Link>.
      </p>
    </div>
  )
}
