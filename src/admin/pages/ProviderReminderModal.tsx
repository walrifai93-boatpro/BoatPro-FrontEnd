import React, { useEffect, useState } from 'react'
import { CheckCircle2, FileX2, Loader2, MessageSquareText, Send, XCircle } from 'lucide-react'
import { Modal, toast } from '../../ui'
import { adminApi } from '../../api'
import { translatePortalText, translatePortalTemplate } from '../../i18n/runtime'

export interface ReminderTarget {
  id: string
  /** Business name, for the title. */
  name: string
  email?: string
}

type Topic = 'documents' | 'general'
type Outstanding = { docType: string; label: string; status: 'missing' | 'rejected' }

/**
 * A reminder about anything but the subscription (which keeps its own button):
 * "upload your documents", listing exactly what the checklist shows as missing,
 * or any message the admin writes. Sent as an app notification, push and email.
 */
export function ProviderReminderModal({ target, onClose }: { target: ReminderTarget | null; onClose: () => void }) {
  const [topic, setTopic] = useState<Topic>('documents')
  const [outstanding, setOutstanding] = useState<Outstanding[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (!target) return
    setTopic('documents'); setTitle(''); setMessage(''); setOutstanding(null); setLoadError(false)
    let alive = true
    adminApi.providerReminderPreview(target.id)
      .then((r) => { if (alive) setOutstanding(r.data.outstanding) })
      .catch(() => { if (alive) setLoadError(true) })
    return () => { alive = false }
  }, [target])

  const nothingOwed = topic === 'documents' && outstanding !== null && outstanding.length === 0
  // A documents reminder with nothing missing still goes out if the admin wrote something.
  const canSend = !sending && (topic === 'general' ? message.trim().length > 0 : outstanding !== null && (!nothingOwed || message.trim().length > 0))

  const send = async () => {
    if (!target || !canSend) return
    setSending(true)
    try {
      await adminApi.sendProviderReminder(target.id, {
        topic,
        title: topic === 'general' ? title.trim() || undefined : undefined,
        message: message.trim() || undefined,
      })
      toast(translatePortalTemplate('Reminder sent to {{name}}', { name: target.name }), 'success')
      onClose()
    } catch (e) {
      toast(translatePortalText((e as Error)?.message || 'Could not send the reminder. Please try again.'), 'error')
    } finally {
      setSending(false)
    }
  }

  const tab = (t: Topic, label: string, icon: React.ReactNode) => (
    <button
      type="button"
      onClick={() => setTopic(t)}
      className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-bold transition ${topic === t ? 'bg-white text-deep-900 shadow-sm' : 'text-slate-500 hover:text-deep-900'}`}
    >
      {icon}{translatePortalText(label)}
    </button>
  )

  return (
    <Modal open={!!target} onClose={() => !sending && onClose()} title={target ? translatePortalTemplate('Send a reminder to {{name}}', { name: target.name }) : ''}>
      {target && (
        <div className="space-y-4 p-6 text-sm">
          <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
            {tab('documents', 'Missing documents', <FileX2 size={13} />)}
            {tab('general', 'Other message', <MessageSquareText size={13} />)}
          </div>

          {topic === 'documents' && (
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="label !mb-2">{translatePortalText('They will be asked to upload')}</p>
              {outstanding === null && !loadError && (
                <p className="flex items-center gap-2 text-[12px] text-slate-400"><Loader2 size={13} className="animate-spin" />{translatePortalText('Checking their documents…')}</p>
              )}
              {loadError && <p className="text-[12px] text-rose-600">{translatePortalText('Could not load their documents. Please try again.')}</p>}
              {nothingOwed && (
                <p className="flex items-center gap-2 text-[12px] font-semibold text-emerald-600"><CheckCircle2 size={13} />{translatePortalText('Every required document is already uploaded. Write a message below to send a reminder anyway.')}</p>
              )}
              {!!outstanding?.length && (
                <ul className="space-y-1.5">
                  {outstanding.map((d) => (
                    <li key={d.docType} className="flex items-center justify-between gap-2 text-[13px] font-semibold text-deep-900">
                      <span>{translatePortalText(d.label)}</span>
                      <span className={`chip ${d.status === 'rejected' ? 'bg-rose-50 text-rose-600 ring-1 ring-rose-200' : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'}`}>
                        {d.status === 'rejected' ? <XCircle size={12} /> : <FileX2 size={12} />}
                        {translatePortalText(d.status === 'rejected' ? 'Rejected' : 'Not uploaded')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {topic === 'general' && (
            <label className="block">
              <span className="label">{translatePortalText('Title (optional)')}</span>
              <input
                className="input"
                value={title}
                maxLength={120}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={translatePortalText('A reminder from BoatPro')}
              />
            </label>
          )}

          <label className="block">
            <span className="label">{translatePortalText(topic === 'documents' ? 'Your note (optional)' : 'Message')}</span>
            <textarea
              className="input min-h-[96px]"
              value={message}
              maxLength={1000}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={translatePortalText(topic === 'documents'
                ? 'Added above the list of documents, e.g. "Please upload these by Thursday so we can approve your account."'
                : 'What do you want to remind them about?')}
            />
          </label>

          <p className="text-[11px] text-slate-400">
            {target.email
              ? translatePortalTemplate('Sent as an app notification and an email to {{email}}.', { email: target.email })
              : translatePortalText('Sent as an app notification and an email.')}
          </p>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} disabled={sending} className="btn-ghost">{translatePortalText('Cancel')}</button>
            <button type="button" onClick={send} disabled={!canSend} className="btn-admin disabled:opacity-50">
              {sending ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
              {translatePortalText(sending ? 'Sending...' : 'Send reminder')}
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}
