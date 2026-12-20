import React, { useEffect, useRef, useState } from 'react'
import { ExternalLink, FileText, Image as ImageIcon, Loader2, ShieldCheck, Upload } from 'lucide-react'
import { adminApi, aiDocumentApi, fileUrl, type AIDocument, type AdminBoatApproval } from '../../api'
import { formatPortalDate, formatPortalNumber, formatPortalPercent, translatePortalText } from '../../i18n/runtime'
import { toast } from '../../ui'

const BOAT_DOC_OPTIONS = [
  { key: 'registration_certificate', label: 'Certificate of Registry' },
  { key: 'vessel_license', label: 'Vessel Commercial License' },
  { key: 'insurance', label: 'Marine Insurance Policy' },
  { key: 'captain_license', label: 'Captain / Crew License' },
  { key: 'radio_license', label: 'Radio / Station License' },
  { key: 'berth_agreement', label: 'Marina Berth Agreement' },
  { key: 'other', label: 'Other document' },
] as const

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
  const inputRef = useRef<HTMLInputElement>(null)
  const [showUpload, setShowUpload] = useState(false)
  const [docType, setDocType] = useState<string>('registration_certificate')
  const [customLabel, setCustomLabel] = useState('')
  const [uploading, setUploading] = useState(false)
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

  const handleFile = async (file: File) => {
    if (!boatId || uploading) return
    setUploading(true)
    try {
      const selected = BOAT_DOC_OPTIONS.find((o) => o.key === docType)
      const label = docType === 'other'
        ? (customLabel.trim() || 'Boat Document')
        : (selected?.label || 'Boat Document')
      await adminApi.uploadBoatDocument(boatId, file, { docType, label })
      toast(translatePortalText('Document uploaded — AI is checking it in the background'), 'success')
      setCustomLabel('')
      setShowUpload(false)
      setAiPollLeft(6)
      await onUploaded?.()
    } catch (e) {
      toast(translatePortalText(e instanceof Error ? e.message : 'Upload failed'), 'warn')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="label !mb-0">
          {translatePortalText('Documents (')}{formatPortalNumber(docs.length)})
        </p>
        {boatId && (
          <button
            type="button"
            disabled={uploading}
            onClick={() => setShowUpload((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-700 transition hover:bg-sky-100 disabled:opacity-50"
          >
            {uploading ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
            <span>{translatePortalText('Add document')}</span>
          </button>
        )}
      </div>

      {showUpload && (
        <div className="mb-3 flex flex-wrap items-end gap-2 rounded-xl border border-sky-100 bg-sky-50/50 p-3">
          <div className="min-w-[190px] flex-1">
            <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
              {translatePortalText('Document type')}
            </label>
            <select
              className="input !py-1.5 text-xs"
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
            >
              {BOAT_DOC_OPTIONS.map((o) => (
                <option key={o.key} value={o.key}>{translatePortalText(o.label)}</option>
              ))}
            </select>
          </div>
          {docType === 'other' && (
            <div className="min-w-[160px] flex-1">
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                {translatePortalText('Document name')}
              </label>
              <input
                type="text"
                className="input !py-1.5 text-xs"
                value={customLabel}
                onChange={(e) => setCustomLabel(e.target.value)}
                placeholder={translatePortalText('e.g. Survey report')}
              />
            </div>
          )}
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void handleFile(file)
            }}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="btn-admin !py-1.5 !px-3 text-xs disabled:opacity-60"
          >
            {uploading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
            <span>{translatePortalText(uploading ? 'Uploading…' : 'Choose file')}</span>
          </button>
        </div>
      )}

      {docs.length === 0 ? (
        <p className="text-xs italic text-slate-400">
          {isDiver
            ? translatePortalText('No documents required for scuba diver vessels.')
            : translatePortalText('No documents uploaded by the provider.')}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {docs.map((doc, idx) => {
            const url = fileUrl(doc.fileUrl)
            const isPdf = /\.pdf(?:$|[?#])/i.test(doc.fileUrl || '')
            const uploadedDate = doc.uploadedAt ? new Date(doc.uploadedAt) : null
            const hasValidDate = Boolean(uploadedDate && !Number.isNaN(uploadedDate.getTime()))
            const extracted = Object.entries(doc.extractedData || {})
            const confidence = doc.confidence == null ? null : Math.round(Number(doc.confidence))
            const status = doc.reviewStatus || (doc.aiDocumentId ? 'needs_review' : 'not_analyzed')
            return (
              <div key={`${doc.aiDocumentId || doc.fileUrl || idx}`} className="rounded-xl border border-slate-100 bg-white p-2">
                <div className="flex items-center gap-1.5">
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg bg-sand px-3 py-2.5 text-slate-600 transition hover:bg-sky-50 hover:text-sky-600"
                    title={doc.fileName || translatePortalText('Open document')}
                  >
                    {isPdf
                      ? <FileText size={16} className="shrink-0 text-rose-700 dark:text-rose-400" />
                      : <ImageIcon size={16} className="shrink-0 text-sky-700 dark:text-sky-400" />}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-semibold">{translatePortalText(doc.label)}</p>
                      <p className="truncate text-[10px] text-slate-400">
                        {doc.fileName ? `${doc.fileName} · ` : ''}{hasValidDate ? formatPortalDate(uploadedDate!) : '—'}
                      </p>
                    </div>
                    <ExternalLink size={13} className="shrink-0 opacity-50" />
                  </a>
                  {doc.aiDocumentId && onOpenAiDoc ? (
                    <button
                      type="button"
                      className="btn-ghost shrink-0 !px-2 !py-2 text-[10px]"
                      onClick={async () => {
                        try { onOpenAiDoc((await aiDocumentApi.detail(doc.aiDocumentId!)).data.document) }
                        catch { toast(translatePortalText('Could not load AI review'), 'warn') }
                      }}
                    >
                      <ShieldCheck size={13} /> {translatePortalText('AI response')}
                    </button>
                  ) : !doc.aiDocumentId ? (
                    <span className="shrink-0 rounded-lg bg-slate-100 px-2 py-2 text-[10px] font-semibold text-slate-400">
                      {translatePortalText('No AI record')}
                    </span>
                  ) : null}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2 text-[10px]">
                  <span className={`rounded-full px-2 py-0.5 font-bold ${status === 'approved' ? 'bg-emerald-100 text-emerald-700' : status === 'rejected' || status === 'failed' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'}`}>
                    {translatePortalText('AI: ')}{translatePortalText(status.replace(/_/g, ' '))}
                  </span>
                  {doc.isExpired && (
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 font-bold text-rose-700">
                      {translatePortalText('Expired')}
                    </span>
                  )}
                  {doc.typeMismatch && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-700">
                      {translatePortalText('Type mismatch')}
                    </span>
                  )}
                  {confidence != null && (
                    <span className="text-slate-500">
                      {translatePortalText('Confidence: ')}<b className="text-slate-700">{formatPortalPercent(confidence)}</b>
                    </span>
                  )}
                  {extracted.length > 0 && (
                    <span className="text-slate-500">
                      {formatPortalNumber(extracted.length)} {translatePortalText(extracted.length === 1 ? 'extracted field' : 'extracted fields')}
                    </span>
                  )}
                </div>
                {extracted.length > 0 && (
                  <div className="mt-2 grid gap-1 sm:grid-cols-2">
                    {extracted.slice(0, 4).map(([key, field]) => (
                      <div key={key} className="min-w-0 rounded-lg bg-slate-50 px-2 py-1.5">
                        <p className="truncate text-[9px] font-bold uppercase text-slate-400">{translatePortalText(key.replace(/([A-Z])/g, ' $1'))}</p>
                        <p className="truncate text-[11px] font-semibold text-slate-700">{typeof field?.value === 'number' ? formatPortalNumber(field.value) : String(field?.value ?? '—')}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
