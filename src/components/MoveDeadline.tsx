import { Flag } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { addDays } from '../../shared/dates'
import type { Attachment, Move } from '../../shared/types'
import { api, errCode } from '../lib/api'
import { fmtShort } from '../lib/format'
import { useStore } from '../store'
import { AttachmentList } from './Attachments'
import { DatePicker } from './Pickers'

/** Ask for a later date and a reason; the API logs the move. */
export function MoveDeadlineForm<T>({ url, due, onDone, onCancel }: { url: string; due: string; onDone: (r: T) => void; onCancel: () => void }) {
  const { t, today, toast } = useStore()
  const min = addDays(due > today ? due : today, 1)
  const [date, setDate] = useState(min)
  const [reason, setReason] = useState('')
  const [errs, setErrs] = useState<{ d?: boolean; r?: boolean }>({})
  const [busy, setBusy] = useState(false)
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    setTimeout(() => ref.current?.focus(), 60)
  }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const bad = { d: !date || date <= due, r: !reason.trim() }
    setErrs(bad)
    if (bad.d || bad.r) return
    setBusy(true)
    try {
      const r = await api<T>(url, { body: { to: date, reason: reason.trim() } })
      toast(t.tMoved)
      onDone(r)
    } catch (err) {
      const c = errCode(err)
      if (c === 'date_not_later') setErrs({ d: true })
      else if (c === 'reason_required') setErrs({ r: true })
      else toast(t.errors[c])
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="pp" onSubmit={submit} noValidate>
      <b>{t.ppT}</b>
      <div className="note">
        <Flag className="icon" weight="fill" />
        <span>{t.ppN}</span>
      </div>
      <div className={`field ${errs.d ? 'bad' : ''}`}>
        <span className="label">{t.newDate}</span>
        <DatePicker value={date} min={min} onChange={setDate} className="full" label={t.newDate} />
        {errs.d && <span className="err">{t.errDate}</span>}
      </div>
      <div className={`field ${errs.r ? 'bad' : ''}`}>
        <label htmlFor="pp-reason">{t.reason}</label>
        <textarea id="pp-reason" ref={ref} placeholder={t.reasonPh} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
        {errs.r && <span className="err">{t.errReason}</span>}
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button className="pillbtn sm red" type="submit" disabled={busy}>
          {t.move}
        </button>
        <button className="pillbtn sm line" type="button" onClick={onCancel}>
          {t.cancel}
        </button>
      </div>
    </form>
  )
}

/** Timeline: created, every move with its reason, done. */
export function History({
  createdAt,
  createdBy,
  moves,
  doneAt,
  doneBy,
  doneNote,
  doneAttachments,
  onDeleteAttachment,
  busyAttId,
}: {
  createdAt: number
  createdBy: string
  moves: Move[]
  doneAt: number | null
  doneBy: string
  doneNote?: string | null
  doneAttachments?: Attachment[]
  onDeleteAttachment?: (id: string) => void
  busyAttId?: string | null
}) {
  const { t, lang, person } = useStore()
  const hasDoneExtra = Boolean(doneNote || (doneAttachments && doneAttachments.length > 0))
  const rows: { k: string; at: number | null; text: string; who: string; why: string; isDone?: boolean }[] = [
    { k: 'c', at: createdAt, text: t.hCreated, who: createdBy, why: '' },
    ...[...moves].sort((a, b) => a.createdAt - b.createdAt).map((m) => ({ k: 'm', at: m.createdAt, text: t.hMoved(fmtShort(lang, m.fromDate), fmtShort(lang, m.toDate)), who: m.userId, why: m.reason })),
    ...(doneAt
      ? [{ k: 'd', at: doneAt, text: t.hDone, who: doneBy, why: '', isDone: true }]
      : hasDoneExtra
        ? [{ k: 'd', at: null, text: t.doneNote, who: '', why: '', isDone: true }]
        : []),
  ]
  return (
    <div className="hist">
      {rows.map((h, i) => (
        <div key={i} className={`h ${h.k === 'm' ? 'mv' : ''}`}>
          {h.text}
          {h.at !== null && (
            <small className="tnum">
              {person(h.who)?.name ?? ''} · {fmtShort(lang, h.at)}
            </small>
          )}
          {h.why && <span className="why">{h.why}</span>}
          {h.isDone && doneNote && (
            <span className="why" style={{ whiteSpace: 'pre-wrap' }}>
              {doneNote}
            </span>
          )}
          {h.isDone && doneAttachments && doneAttachments.length > 0 && (
            <div style={{ marginTop: 8 }}>
              <AttachmentList attachments={doneAttachments} onDelete={onDeleteAttachment} busyId={busyAttId} />
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
