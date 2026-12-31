import { ArrowClockwise, Check } from '@phosphor-icons/react'
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { addDays } from '../../shared/dates'
import type { Attachment, Comment, Move } from '../../shared/types'
import { api, errCode } from '../lib/api'
import { fmtFull, fmtShort } from '../lib/format'
import { useStore } from '../store'
import { AttachmentList } from './Attachments'
import { DatePicker } from './Pickers'
import { Avatar, bigDue } from './ui'

/** The deadline as a coloured block: how long is left, the day, and the button that moves it. */
export function DueBlock({ due, done, masc, moving, onMove, children }: { due: string; done: boolean; masc?: boolean; moving: boolean; onMove: () => void; children?: ReactNode }) {
  const { t, lang, today } = useStore()
  const big = bigDue(t, due, done, today, masc)
  return (
    <section className={`dl ${big.kind}`}>
      <div>
        <span className="l">{t.deadline}</span>
        <span className="b tnum">{big.text}</span>
        <span className="d tnum">{fmtFull(lang, due)}</span>
      </div>
      {!done && (
        <button type="button" className="pillbtn sm" onClick={onMove} aria-expanded={moving}>
          <ArrowClockwise className="icon" weight="bold" />
          {t.move}
        </button>
      )}
      {children}
    </section>
  )
}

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
    const h = setTimeout(() => ref.current?.focus(), 60)
    return () => clearTimeout(h)
  }, [])

  const submit = async () => {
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

  // Not a <form>: it sits inside the task panel, which already is one.
  return (
    <div className="pp" role="group" aria-label={t.ppT}>
      <div>
        <b>{t.ppT}</b>
        <small>{t.ppN}</small>
      </div>
      <div className={`field ${errs.d ? 'bad' : ''}`}>
        <span className="label">{t.newDate}</span>
        <DatePicker value={date} min={min} onChange={setDate} className="full" label={t.newDate} />
        {errs.d && <span className="err">{t.errDate}</span>}
      </div>
      <div className={`field ${errs.r ? 'bad' : ''}`}>
        <label htmlFor="pp-reason">{t.reason}</label>
        <textarea id="pp-reason" dir="auto" ref={ref} rows={2} placeholder={t.reasonPh} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
        {errs.r && <span className="err">{t.errReason}</span>}
      </div>
      <div className="acts">
        <button className="pillbtn red sm" type="button" disabled={busy} onClick={submit}>
          {t.move}
        </button>
        <button className="pillbtn sm" type="button" onClick={onCancel}>
          {t.cancel}
        </button>
      </div>
    </div>
  )
}

type Entry = { at: number; key: string; node: ReactNode }

/** Everything that happened, oldest first: created, every deadline move with its reason, comments, finished. */
export function Log({
  createdAt,
  createdBy,
  moves,
  comments = [],
  doneAt,
  doneNote,
  doneFiles = [],
  onDeleteFile,
  busyFile,
  masc,
}: {
  createdAt: number
  createdBy: string
  moves: Move[]
  comments?: Comment[]
  doneAt: number | null
  doneNote?: string | null
  doneFiles?: Attachment[]
  onDeleteFile?: (id: string) => void
  busyFile?: string | null
  masc?: boolean
}) {
  const { t, lang, person } = useStore()
  const line = (who: string, text: string, at: number) => (
    <p className="tnum">
      <b>
        <bdi>{person(who)?.name}</bdi>
      </b>{' '}
      {text} <small>{fmtShort(lang, at)}</small>
    </p>
  )
  const rows: Entry[] = [
    {
      at: createdAt,
      key: 'c',
      node: (
        <li>
          <Avatar id={createdBy} size={32} />
          <div>{line(createdBy, masc ? t.hCreatedM : t.hCreated, createdAt)}</div>
        </li>
      ),
    },
    ...moves.map((m) => ({
      at: m.createdAt,
      key: m.id,
      node: (
        <li className="mv">
          <span className="log-i">
            <ArrowClockwise className="icon" weight="bold" />
          </span>
          <div>
            {line(m.userId, t.hMoved(fmtShort(lang, m.fromDate), fmtShort(lang, m.toDate)), m.createdAt)}
            <span className="why" dir="auto">
              {m.reason}
            </span>
          </div>
        </li>
      ),
    })),
    ...comments.map((c) => ({
      at: c.createdAt,
      key: c.id,
      node: (
        <li>
          <Avatar id={c.userId} size={32} />
          <div>
            {line(c.userId, '', c.createdAt)}
            <span className="bub" dir="auto">
              {c.body}
            </span>
          </div>
        </li>
      ),
    })),
  ]
  if (doneAt || doneNote || doneFiles.length)
    rows.push({
      at: doneAt ?? Date.now(),
      key: 'd',
      node: (
        <li className="dn">
          <span className="log-i">
            <Check className="icon" weight="bold" />
          </span>
          <div>
            <p className="tnum">
              <b>{doneAt ? (masc ? t.hDoneM : t.hDone) : t.doneNote}</b> {doneAt && <small>{fmtShort(lang, doneAt)}</small>}
            </p>
            {doneNote && (
              <span className="bub" dir="auto">
                {doneNote}
              </span>
            )}
            <AttachmentList attachments={doneFiles} onDelete={onDeleteFile} busyId={busyFile} />
          </div>
        </li>
      ),
    })
  return (
    <ol className="log">
      {rows
        .sort((a, b) => a.at - b.at)
        .map((r) => (
          <Fragment key={r.key}>{r.node}</Fragment>
        ))}
    </ol>
  )
}
