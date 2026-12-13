import { db, type TableName } from './db'
import { requestSync } from './sync'

export const uid = () =>
  (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36))

const now = () => new Date().toISOString()

/** Create or update a record locally; it is pushed to the server in the background. */
export async function save<T extends { id: string }>(table: TableName, record: T): Promise<T> {
  const t = db.table(table)
  const existing = await t.get(record.id)
  const rec = {
    ...(existing ?? { created_at: now(), deleted: false }),
    ...record,
    updated_at: now(),
    _dirty: 1,
  }
  await t.put(rec)
  requestSync()
  return rec as T
}

export async function patch(table: TableName, id: string, changes: Record<string, unknown>) {
  const t = db.table(table)
  const existing = await t.get(id)
  if (!existing) return
  await t.put({ ...existing, ...changes, updated_at: now(), _dirty: 1 })
  requestSync()
}

/** Soft delete: the row is hidden everywhere and the deletion syncs to other devices. */
export const remove = (table: TableName, id: string) => patch(table, id, { deleted: true })

export const alive = <T extends { deleted?: boolean }>(rows: T[]) => rows.filter((r) => !r.deleted)
