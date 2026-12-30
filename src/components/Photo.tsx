import { useRef, useState } from 'react'
import { api, errCode } from '../lib/api'
import { useStore } from '../store'

const MAX_BYTES = 5 * 1024 * 1024
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

/** Pick or remove someone's photo. Put `input` in the page once; `pick` opens it. */
export function usePhoto(id: string) {
  const s = useStore()
  const { t } = s
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const run = async (init: { method: string; body?: FormData }, msg: string) => {
    setBusy(true)
    try {
      const r = await api<{ photoUrl: string | null }>(`/users/${id}/photo`, init)
      s.setPersonPhoto(id, r.photoUrl)
      s.toast(msg)
    } catch (e) {
      s.toast(t.errors[errCode(e)])
    } finally {
      setBusy(false)
    }
  }
  const input = (
    <input
      ref={ref}
      type="file"
      accept={TYPES.join()}
      hidden
      onChange={(e) => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (!file) return
        if (file.type && !TYPES.includes(file.type)) return s.toast(t.errors.invalid_file_type)
        if (file.size > MAX_BYTES) return s.toast(t.errors.file_too_large)
        const body = new FormData()
        body.append('file', file)
        run({ method: 'PUT', body }, t.tPhotoSaved)
      }}
    />
  )
  return { input, busy, pick: () => ref.current?.click(), remove: () => run({ method: 'DELETE' }, t.tPhotoRemoved) }
}
