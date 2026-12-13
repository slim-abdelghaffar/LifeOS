import { addDays, diffDays, startOfWeek, weekday, weekDates } from './dates'
import type { Habit, HabitLog } from './types'

export const logId = (habitId: string, date: string) => `${habitId}_${date}`

/**
 * Should this habit appear as a daily obligation on this date?
 * Habits show on every matching day, past or future (you can fill in a past day).
 * start_date only stops days before it from counting against you in statistics.
 */
export function isScheduled(h: Habit, iso: string) {
  if (!h.active || h.deleted) return false
  if (h.frequency === 'daily') return true
  if (h.frequency === 'weekdays') return h.days.includes(weekday(iso))
  return false // weekly habits are tracked per week, not per day
}

export function isVisible(h: Habit, iso: string) {
  if (!h.active || h.deleted) return false
  return h.frequency === 'weekly' || isScheduled(h, iso)
}

export function isDone(h: Habit, log?: HabitLog) {
  if (!log || log.deleted) return false
  if (h.kind === 'check') return log.done
  return log.value >= (h.target || 1)
}

export type LogIndex = Map<string, HabitLog>
export const indexLogs = (logs: HabitLog[]): LogIndex =>
  new Map(logs.filter((l) => !l.deleted).map((l) => [l.id, l]))

export function weekCount(h: Habit, iso: string, idx: LogIndex) {
  return weekDates(iso).filter((d) => isDone(h, idx.get(logId(h.id, d)))).length
}

/** Current streak in days (daily/weekdays) or weeks (weekly). Today not done yet does not break it. */
export function streak(h: Habit, today: string, idx: LogIndex) {
  if (h.frequency === 'weekly') {
    let n = 0
    let w = startOfWeek(today)
    if (weekCount(h, w, idx) >= h.weekly_target) n++
    w = addDays(w, -7)
    while (weekCount(h, w, idx) >= h.weekly_target) {
      n++
      w = addDays(w, -7)
    }
    return n
  }
  let n = 0
  let d = today
  if (!isDone(h, idx.get(logId(h.id, d)))) d = addDays(d, -1)
  for (let i = 0; i < 3650; i++) {
    if (isScheduled(h, d)) {
      if (!isDone(h, idx.get(logId(h.id, d)))) break
      n++
    }
    d = addDays(d, -1)
  }
  return n
}

export function bestStreak(h: Habit, today: string, idx: LogIndex) {
  if (h.frequency === 'weekly') return streak(h, today, idx)
  let best = 0
  let cur = 0
  const yearAgo = addDays(today, -365)
  const start = h.start_date && h.start_date < yearAgo ? h.start_date : yearAgo
  for (let d = start; d <= today; d = addDays(d, 1)) {
    if (!isScheduled(h, d)) continue
    if (isDone(h, idx.get(logId(h.id, d)))) best = Math.max(best, ++cur)
    else if (d !== today) cur = 0
  }
  return best
}

/** Success rate over the last `days` days (only counts scheduled days). */
export function successRate(h: Habit, today: string, idx: LogIndex, days = 30) {
  let sched = 0
  let done = 0
  for (let i = 0; i < days; i++) {
    const d = addDays(today, -i)
    if (!isScheduled(h, d)) continue
    // today does not count against you until it is over
    const ok = isDone(h, idx.get(logId(h.id, d)))
    if (d === today && !ok) continue
    if (!ok && h.start_date && d < h.start_date) continue
    sched++
    if (ok) done++
  }
  return sched ? done / sched : null
}

/** Daily completion for a date: habits scheduled that day. */
export function dayHabitStats(habits: Habit[], iso: string, idx: LogIndex) {
  const sched = habits.filter(
    (h) => isScheduled(h, iso) && (!h.start_date || iso >= h.start_date || isDone(h, idx.get(logId(h.id, iso)))),
  )
  const done = sched.filter((h) => isDone(h, idx.get(logId(h.id, iso)))).length
  return { done, total: sched.length }
}

export const daysSince = diffDays
