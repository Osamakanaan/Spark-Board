import type { ApiErrorCode } from '../../shared/types'

export type ErrorCode = ApiErrorCode | 'server_error' | 'offline'

export class ApiError extends Error {
  constructor(public code: ErrorCode, public status: number) {
    super(code)
  }
}

/** Called when any request answers 401, so the app can return to sign-in. */
let onUnauthorized = () => {}
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response
  const isForm = init.body instanceof FormData
  try {
    res = await fetch(`/api${path}`, {
      method: init.method ?? (init.body !== undefined ? 'POST' : 'GET'),
      headers: init.body !== undefined && !isForm ? { 'content-type': 'application/json' } : undefined,
      body: init.body !== undefined ? (isForm ? (init.body as FormData) : JSON.stringify(init.body)) : undefined,
      credentials: 'same-origin',
    })
  } catch {
    throw new ApiError('offline', 0)
  }
  const json = await res.json().catch(() => null)
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/')) onUnauthorized()
    throw new ApiError((json?.error as ErrorCode) ?? 'server_error', res.status)
  }
  return json as T
}

export const errCode = (e: unknown): ErrorCode => (e instanceof ApiError ? e.code : 'server_error')
