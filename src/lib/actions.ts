import { db } from './db'
import { addDays, todayISO } from './dates'
import { isDone, logId } from './habits'
import { patch, save, uid } from './store'
import type { Habit, HabitLog, Task } from './types'

/** Sort key: timed tasks follow the clock, untimed ones go after, in manual order. */
export const timeSort = (time?: string | null) => {
  if (!time) return 2000 + Math.random()
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

export async function addTask(p: Partial<Task> & { title: string }) {
  return save<Task>('tasks', {
    id: uid(),
    notes: null,
    date: todayISO(),
    time: null,
    duration_min: null,
    priority: 2,
    category: null,
    goal_id: null,
    done: false,
    done_at: null,
    postponed: 0,
    ...p,
    sort: p.sort ?? timeSort(p.time),
  })
}

export const toggleTask = (t: Task) =>
  patch('tasks', t.id, { done: !t.done, done_at: !t.done ? new Date().toISOString() : null })

export const postponeTask = (t: Task, days = 1) =>
  patch('tasks', t.id, {
    date: addDays(t.date && t.date > todayISO() ? t.date : todayISO(), days),
    postponed: (t.postponed ?? 0) + 1,
  })

async function writeLog(h: Habit, date: string, value: number, done: boolean) {
  const id = logId(h.id, date)
  const cur = (await db.habit_logs.get(id)) as HabitLog | undefined
  await save<HabitLog>('habit_logs', {
    ...(cur ?? { note: null }),
    id, habit_id: h.id, date, value, done, deleted: false,
  })
}

/** One tap: check habits toggle; count/duration habits jump to target or back to 0. */
export async function toggleHabit(h: Habit, date: string) {
  const cur = (await db.habit_logs.get(logId(h.id, date))) as HabitLog | undefined
  const done = isDone(h, cur)
  if (h.kind === 'check') return writeLog(h, date, done ? 0 : 1, !done)
  return writeLog(h, date, done ? 0 : h.target, !done)
}

export async function stepHabit(h: Habit, date: string, delta: number) {
  const cur = (await db.habit_logs.get(logId(h.id, date))) as HabitLog | undefined
  const value = Math.max(0, (cur && !cur.deleted ? cur.value : 0) + delta)
  return writeLog(h, date, value, value >= h.target)
}

export const CATEGORY_COLORS: Record<string, string> = {
  deen: '#4f8a5f', health: '#4d8fa6', fitness: '#d98a3d', learning: '#7a6fb0', appearance: '#c47a8a',
  career: '#5b6b8c', finance: '#8a7a3d', discipline: '#3d3a35', relationships: '#b0705a', personal: '#6f8a7a', general: '#8f897d',
}
export const catColor = (c?: string | null) => CATEGORY_COLORS[c ?? 'general'] ?? '#8f897d'
