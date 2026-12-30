import { File, Paperclip, Trash } from '@phosphor-icons/react'
import { useRef, useState } from 'react'
import type { Attachment, AttachmentKind } from '../../shared/types'
import { api, errCode } from '../lib/api'
import { fmtSize } from '../lib/format'
import { useStore } from '../store'

export const MAX_FILE_BYTES = 25 * 1024 * 1024
const isImage = (a: Attachment) => a.contentType.startsWith('image/') && a.contentType !== 'image/svg+xml'

export function FileLine({ name, size, url, onDelete, busy }: { name: string; size: number; url?: string; onDelete?: () => void; busy?: boolean }) {
  const { t } = useStore()
  const inner = (
    <>
      <File className="icon" />
      <span className="file-n">{name}</span>
      <span className="file-s tnum" dir="ltr">
        {fmtSize(size)}
      </span>
    </>
  )
  return (
    <div className="file">
      {url ? (
        <a href={url} target="_blank" rel="noopener noreferrer" title={name}>
          {inner}
        </a>
      ) : (
        <span>{inner}</span>
      )}
      {onDelete && (
        <button type="button" className="ibtn sm" disabled={busy} onClick={onDelete} aria-label={`${t.removeAttachment}: ${name}`} title={t.removeAttachment}>
          <Trash className="icon" />
        </button>
      )}
    </div>
  )
}

export function AttachmentList({ attachments, onDelete, busyId }: { attachments: Attachment[]; onDelete?: (id: string) => void; busyId?: string | null }) {
  const s = useStore()
  const { t } = s
  if (!attachments.length) return null
  const canDel = (a: Attachment) => Boolean(onDelete && (a.uploadedBy === s.me.id || s.me.role === 'admin'))
  const imgs = attachments.filter(isImage)
  const files = attachments.filter((a) => !isImage(a))
  return (
    <div className="atts">
      {imgs.length > 0 && (
        <div className="shots">
          {imgs.map((a) => (
            <div key={a.id} className="shot">
              <a href={a.url} target="_blank" rel="noopener noreferrer" title={a.name}>
                <img src={a.url} alt={a.name} loading="lazy" />
              </a>
              {canDel(a) && (
                <button type="button" disabled={busyId === a.id} onClick={() => onDelete!(a.id)} aria-label={`${t.removeAttachment}: ${a.name}`} title={t.removeAttachment}>
                  <Trash className="icon" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      {files.map((a) => (
        <FileLine key={a.id} name={a.name} size={a.size} url={a.url} busy={busyId === a.id} onDelete={canDel(a) ? () => onDelete!(a.id) : undefined} />
      ))}
    </div>
  )
}

export function AttachmentUploader({ taskId, kind, onUploaded }: { taskId: string; kind: AttachmentKind; onUploaded: (att: Attachment) => void }) {
  const { t } = useStore()
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const onFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (!picked.length) return
    setErr('')
    setBusy(true)
    try {
      for (const file of picked) {
        if (file.size > MAX_FILE_BYTES) {
          setErr(t.errors.file_too_large)
          continue
        }
        const fd = new FormData()
        fd.append('file', file)
        fd.append('kind', kind)
        const r = await api<{ attachment: Attachment }>(`/tasks/${taskId}/attachments`, { body: fd })
        onUploaded(r.attachment)
      }
    } catch (x) {
      setErr(t.errors[errCode(x)])
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <input ref={inputRef} type="file" multiple hidden onChange={onFiles} />
      <button type="button" className="pillbtn soft sm" disabled={busy} onClick={() => inputRef.current?.click()}>
        <Paperclip className="icon" />
        {busy ? t.uploading : t.attachFiles}
      </button>
      {err && <span className="err">{err}</span>}
    </>
  )
}
