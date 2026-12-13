import { db, SYNCED_TABLES, type TableName } from './db'
import { supabase } from './supabase'

/**
 * Local-first sync.
 *  - The UI only ever reads/writes IndexedDB (instant, works offline).
 *  - push: rows flagged _dirty are upserted to Supabase.
 *  - pull: rows whose server_updated_at is newer than our checkpoint are merged
 *          (last write wins on updated_at; a newer local unsynced edit is kept).
 */

type Status = { state: 'idle' | 'syncing' | 'offline' | 'error'; last?: string; error?: string }
let status: Status = { state: 'idle' }
const listeners = new Set<(s: Status) => void>()
export const getSyncStatus = () => status
export function onSyncStatus(fn: (s: Status) => void) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
function setStatus(s: Status) {
  status = s
  listeners.forEach((l) => l(s))
}

let userId: string | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let running: Promise<void> | null = null
let again = false

export function setSyncUser(id: string | null) {
  userId = id
}

const ckKey = (t: string) => `lifeos.sync.${userId}.${t}`

export function requestSync(delay = 1200) {
  clearTimeout(timer)
  timer = setTimeout(() => void syncNow(), delay)
}

export async function syncNow(): Promise<void> {
  if (!userId) return
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    if (!navigator.onLine) {
      setStatus({ state: 'offline', last: status.last })
      return
    }
    setStatus({ state: 'syncing', last: status.last })
    try {
      const errors: string[] = []
      for (const t of SYNCED_TABLES) {
        try {
          await push(t)
          await pull(t)
        } catch (e) {
          errors.push(e instanceof Error ? e.message : String(e))
        }
      }
      if (errors.length) throw new Error(errors.join(' | '))
      setStatus({ state: 'idle', last: new Date().toISOString() })
    } catch (e) {
      setStatus({ state: 'error', last: status.last, error: e instanceof Error ? e.message : String(e) })
    }
  })()
  try {
    await running
  } finally {
    running = null
    if (again) {
      again = false
      requestSync(200)
    }
  }
}

async function push(t: TableName) {
  const table = db.table(t)
  const dirty = await table.where('_dirty').equals(1).toArray()
  if (!dirty.length) return
  const rows = dirty.map(({ _dirty, server_updated_at, ...r }) => ({ ...r, user_id: userId }))
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200)
    const { error } = await supabase.from(t).upsert(chunk, { onConflict: 'user_id,id' })
    if (error) throw new Error(`${t}: ${error.message}`)
  }
  // Clear the flag only if the row was not edited again meanwhile.
  await db.transaction('rw', table, async () => {
    for (const r of dirty) {
      const cur = await table.get(r.id)
      if (cur && cur.updated_at === r.updated_at) await table.update(r.id, { _dirty: 0 })
    }
  })
}

async function pull(t: TableName) {
  const table = db.table(t)
  let since = localStorage.getItem(ckKey(t)) ?? '1970-01-01T00:00:00Z'
  for (;;) {
    const { data, error } = await supabase
      .from(t)
      .select('*')
      .gt('server_updated_at', since)
      .order('server_updated_at', { ascending: true })
      .limit(1000)
    if (error) throw new Error(`${t}: ${error.message}`)
    if (!data?.length) break
    await db.transaction('rw', table, async () => {
      for (const remote of data) {
        const local = await table.get(remote.id)
        if (local?._dirty && Date.parse(local.updated_at) > Date.parse(remote.updated_at)) continue
        await table.put({ ...remote, _dirty: 0 })
      }
    })
    since = data[data.length - 1].server_updated_at
    localStorage.setItem(ckKey(t), since)
    if (data.length < 1000) break
  }
}

let wired = false
export function startAutoSync() {
  if (wired) return
  wired = true
  window.addEventListener('online', () => requestSync(100))
  window.addEventListener('offline', () => setStatus({ state: 'offline', last: status.last }))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') requestSync(100)
  })
  setInterval(() => requestSync(0), 60_000)
}

/** Wipe local data (sign-out on a shared device, or after account deletion). */
export async function clearLocal() {
  await Promise.all(SYNCED_TABLES.map((t) => db.table(t).clear()))
  Object.keys(localStorage)
    .filter((k) => k.startsWith('lifeos.sync.'))
    .forEach((k) => localStorage.removeItem(k))
}
