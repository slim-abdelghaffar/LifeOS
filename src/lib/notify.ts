import { supabase } from './supabase'

/** Public VAPID key (safe to ship). The private key lives only in Supabase secrets. */
export const VAPID_PUBLIC_KEY = 'BC2V7bPnCnpXV7aBzuzOSCFGFSOrJbybc1c5dqjLVNzJndJWh9VxhQdKCt34YJHm_WAQEv74A2BBZyCXN6ziVHw'

/** Defaults — mirrored in supabase/functions/send-reminders. */
export const NOTIF_DEFAULTS = {
  enabled: true,
  prayers: true,
  prayer_before: 0,
  tasks: true,
  task_before: 10,
  habits: true,
  water: true,
  water_every: 120,
  water_from: '09:00',
  water_to: '21:00',
  water_tracker: null as string | null,
  brief: '07:00' as string | null,
  review: '21:30' as string | null,
  quiet_from: '23:30',
  quiet_to: '05:00',
}
export type NotifSettings = typeof NOTIF_DEFAULTS

export const pushSupported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

const b64ToBytes = (b64: string) => {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(s, (c) => c.charCodeAt(0))
}

async function sha256(s: string) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return Array.from(new Uint8Array(h).slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Ask permission, subscribe this device and register it on the server. */
export async function enablePush(userId: string): Promise<string | null> {
  if (!pushSupported()) return 'unsupported'
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') return 'denied'
  const reg = await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID_PUBLIC_KEY) })
  const j = sub.toJSON()
  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: userId,
      id: await sha256(j.endpoint!),
      endpoint: j.endpoint!,
      p256dh: j.keys!.p256dh,
      auth: j.keys!.auth,
      ua: navigator.userAgent.slice(0, 200),
      deleted: false,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,id' },
  )
  return error ? error.message : null
}

export async function disablePush(userId: string) {
  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.getSubscription()
  if (!sub) return
  await supabase.from('push_subscriptions').update({ deleted: true }).eq('user_id', userId).eq('id', await sha256(sub.endpoint))
  await sub.unsubscribe()
}

export async function deviceSubscribed() {
  if (!pushSupported() || Notification.permission !== 'granted') return false
  const reg = await navigator.serviceWorker.getRegistration()
  return !!(await reg?.pushManager.getSubscription())
}

export async function sendTest(): Promise<string | null> {
  const { data, error } = await supabase.functions.invoke('send-reminders', { body: { test: true } })
  if (error) return error.message
  return data?.sent ? null : 'no-device'
}

export async function history() {
  const { data } = await supabase.from('reminder_log').select('title,body,sent_at').order('sent_at', { ascending: false }).limit(20)
  return data ?? []
}
