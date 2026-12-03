export type Bindings = {
  DB: D1Database
  ASSETS: Fetcher
  FILES: R2Bucket
  VAPID_PUBLIC_KEY?: string
  VAPID_PRIVATE_KEY?: string
  VAPID_SUBJECT?: string
}
