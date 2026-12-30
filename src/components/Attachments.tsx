import { File, Paperclip, Trash } from '@phosphor-icons/react'
import { useRef, useState } from 'react'
import type { Attachment, AttachmentKind } from '../../shared/types'
import { api, errCode } from '../lib/api'
import { fmtSize } from '../lib/format'
import { useStore } from '../store'

const MAX_FILE_BYTES = 25 * 1024 * 1024
const isImage = (a: Attachment) => a.contentType.startsWith('image/') && a.contentType !== 'image/svg+xml'

export function AttachmentList({
  attachments,
  onDelete,
  busyId,
}: {
  attachments: Attachment[]
  onDelete?: (id: string) => void
  busyId?: string | null
}) {
  const s = useStore()
  const { t } = s
  if (!attachments.length) return null

  const imgs = attachments.filter(isImage)
  const files = attachments.filter((a) => !isImage(a))
  const canDel = (a: Attachment) => Boolean(onDelete && (a.uploadedBy === s.me.id || s.me.role === 'admin'))

  return (
    <div className="atts">
      {imgs.length > 0 && (
        <div className="att-thumbs">
          {imgs.map((a) => (
            <div key={a.id} className="att-thumb">
              <a href={a.url} target="_blank" rel="noopener noreferrer" title={a.name}>
                <img src={a.url} alt={a.name} />
              </a>
              {canDel(a) && (
                <button
                  type="button"
                  className="att-del"
                  disabled={busyId === a.id}
                  onClick={() => onDelete!(a.id)}
                  aria-label={t.removeAttachment}
                  title={t.removeAttachment}
                >
                  <Trash className="icon" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      {files.length > 0 && (
        <div className="att-chips">
          {files.map((a) => (
            <div key={a.id} className="att-chip">
              <a href={a.url} target="_blank" rel="noopener noreferrer" title={a.name}>
                <File className="icon" />
                <span className="att-name">{a.name}</span>
                <span className="att-size tnum">{fmtSize(a.size)}</span>
              </a>
              {canDel(a) && (
                <button
                  type="button"
                  className="att-del"
                  disabled={busyId === a.id}
                  onClick={() => onDelete!(a.id)}
                  aria-label={t.removeAttachment}
                  title={t.removeAttachment}
                >
                  <Trash className="icon" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function AttachmentUploader({
  taskId,
  kind,
  onUploaded,
}: {
  taskId: string
  kind: AttachmentKind
  onUploaded: (att: Attachment) => void
}) {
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
    <div className="att-bar">
      <input ref={inputRef} type="file" multiple hidden onChange={onFiles} />
      <button type="button" className="pillbtn sm line" disabled={busy} onClick={() => inputRef.current?.click()}>
        <Paperclip className="icon" />
        {busy ? t.uploading : t.attachFiles}
      </button>
      {err && <span className="att-err">{err}</span>}
    </div>
  )
}
