import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ExternalLink, FileText, Loader2, Sparkles } from 'lucide-react'
import { adminApi, aiDocumentApi, fileUrl, type AIDocument, type ApiApplicantDocChecklist } from '../../api'
import { formatPortalDate, formatPortalNumber, formatPortalPercent, translatePortalText } from '../../i18n/runtime'
import { toast } from '../../ui'
import { AiDocumentVerificationModal } from '../../components/AiDocumentVerificationModal'
import { RequiredDocsChecklist } from './RequiredDocsChecklist'
import { AdminProviderDocUploadButton } from './ProviderDomain'

function hasPendingAi(docs: any[]): boolean {
  return docs.some((d) => {
    const status = String(d?.aiStatus ?? '')
    return status === 'queued' || status === 'processing'
  })
}

export function OwnerDocumentsPanel({
  ownerId,
  title = 'Provider Compliance Documents',
}: {
  ownerId?: string
  title?: string
}) {
  const [docs, setDocs] = useState<any[]>([])
  const [checklist, setChecklist] = useState<ApiApplicantDocChecklist | null>(null)
  const [loading, setLoading] = useState(false)
  const [aiDoc, setAiDoc] = useState<AIDocument | null>(null)
  const pollCountRef = useRef(0)
  const seqRef = useRef(0)

  const load = useCallback(async (silent = false) => {
    if (!ownerId) {
      setDocs([])
      setChecklist(null)
      return
    }
    const seq = ++seqRef.current
    if (!silent) setLoading(true)
    try {
      const r = await adminApi.getRegistration(ownerId)
      if (seq !== seqRef.current) return
      setDocs(r.data.documents || [])
      setChecklist(r.data.documentChecklist ?? null)
    } catch {
      // Leave existing state intact if a background poll fails.
    } finally {
      if (!silent && seq === seqRef.current) setLoading(false)
    }
  }, [ownerId])

  useEffect(() => {
    pollCountRef.current = 0
    void load(false)
  }, [load])

  useEffect(() => {
    if (!ownerId || !hasPendingAi(docs) || pollCountRef.current >= 10) return
    const timer = window.setTimeout(() => {
      pollCountRef.current += 1
      void load(true)
    }, 4000)
    return () => window.clearTimeout(timer)
  }, [ownerId, docs, load])

  if (!ownerId) return null

  const customDocs = docs.filter((d) => {
    if (!d?.docType || d.docType === 'unknown') return true
    const onChecklist = new Set([
      ...(checklist?.required ?? []).map((s) => s.docType),
      ...(checklist?.optional ?? []).map((s) => s.docType),
    ])
    return !onChecklist.has(d.docType)
  })

  const refreshAfterUpload = async () => {
    pollCountRef.current = 0
    await load(true)
  }

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h4 className="flex items-center gap-1.5 font-display text-xs font-black uppercase tracking-wider text-deep-900 dark:text-white">
            <FileText size={14} className="text-sky-500" />
            {translatePortalText(title)}
          </h4>
          {hasPendingAi(docs) && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">
              <Loader2 size={10} className="animate-spin" />
              {translatePortalText('AI checking…')}
            </span>
          )}
        </div>
        <AdminProviderDocUploadButton ownerId={ownerId} onUploaded={refreshAfterUpload} />
      </div>

      {loading ? (
        <p className="text-xs text-slate-400">{translatePortalText('Loading documents…')}</p>
      ) : (
        <>
          <RequiredDocsChecklist
            checklist={checklist}
            ownerId={ownerId}
            onUploaded={refreshAfterUpload}
          />

          {customDocs.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-400">
                {translatePortalText('Other uploaded documents')} ({formatPortalNumber(customDocs.length)})
              </p>
              <div className="space-y-1.5">
                {customDocs.map((d, idx) => {
                  const status = String(d.status || 'pending')
                  const statusCls = status === 'approved'
                    ? 'bg-emerald-100 text-emerald-700'
                    : status === 'rejected'
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-amber-100 text-amber-700'
                  const uploadedDate = d.uploadedAt ? new Date(d.uploadedAt) : null
                  const hasDate = Boolean(uploadedDate && !Number.isNaN(uploadedDate.getTime()))
                  return (
                    <div
                      key={`${d._id || d.fileUrl || idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="min-w-0 flex-1">
                        <a
                          href={fileUrl(d.fileUrl)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex max-w-full items-center gap-1 text-xs font-bold text-deep-900 hover:text-sky-600 hover:underline dark:text-white"
                        >
                          <span className="truncate">{d.label || translatePortalText(String(d.docType || 'document').replace(/_/g, ' '))}</span>
                          <ExternalLink size={11} className="shrink-0 opacity-60" />
                        </a>
                        <p className="truncate text-[10px] text-slate-400">
                          {d.fileName ? `${d.fileName} · ` : ''}{hasDate ? formatPortalDate(uploadedDate!) : '—'}
                        </p>
                        {d.aiFeedback && (
                          <p className={`mt-0.5 text-[10px] ${d.aiSeverity === 'critical' ? 'font-semibold text-rose-600' : d.aiSeverity === 'warning' ? 'text-amber-700' : 'text-slate-500'}`}>
                            {d.aiFeedback}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${statusCls}`}>
                          {translatePortalText(status.replace(/_/g, ' '))}
                        </span>
                        {d.confidence != null && (
                          <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-teal-700">
                            {formatPortalPercent(d.confidence)}
                          </span>
                        )}
                        {d.aiDocumentId && (
                          <button
                            type="button"
                            onClick={async () => {
                              try { setAiDoc((await aiDocumentApi.get(d.aiDocumentId)).data.document) }
                              catch { toast(translatePortalText('Could not load AI details for this document'), 'warn') }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2 py-1 text-[10px] font-bold text-teal-700 hover:bg-teal-100"
                          >
                            <Sparkles size={10} /> {translatePortalText('Inspect AI')}
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </>
      )}

      <AiDocumentVerificationModal
        document={aiDoc}
        isOpen={!!aiDoc}
        onClose={() => setAiDoc(null)}
        onStatusUpdated={(updated) => {
          setAiDoc(updated)
          void load(true)
        }}
      />
    </div>
  )
}
