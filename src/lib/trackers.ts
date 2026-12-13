import { addDays, todayISO } from './dates'
import { save, uid } from './store'
import type { Tracker, TrackerEntry } from './types'

/** Value of a tracker for one day: total for 'sum', latest entry for 'last'. null = nothing logged. */
export function dayValue(t: Tracker, entries: TrackerEntry[]): number | null {
  if (!entries.length) return null
  if (t.kind === 'sum') return round(entries.reduce((a, e) => a + Number(e.value), 0))
  const last = [...entries].sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? '')).at(-1)!
  return Number(last.value)
}

export const round = (n: number) => Math.round(n * 100) / 100

export function goalMet(t: Tracker, v: number | null) {
  if (v === null || t.goal === null || t.goal === undefined) return false
  return t.goal_dir === 'max' ? v <= t.goal : v >= t.goal
}

/** Progress towards the goal (0..1) for rings and bars. */
export function goalProgress(t: Tracker, v: number | null) {
  if (v === null || !t.goal) return 0
  if (t.goal_dir === 'max') return v <= t.goal ? 1 : Math.max(0, t.goal / v)
  return Math.min(1, v / t.goal)
}

export type Series = { date: string; value: number | null }[]

export function series(t: Tracker, all: TrackerEntry[], days: number, end = todayISO()): Series {
  const byDate = new Map<string, TrackerEntry[]>()
  for (const e of all) if (e.tracker_id === t.id && !e.deleted) (byDate.get(e.date) ?? byDate.set(e.date, []).get(e.date)!).push(e)
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(end, i - days + 1)
    return { date, value: dayValue(t, byDate.get(date) ?? []) }
  })
}

/**
 * Stats on logged days only — days without data are never treated as zero.
 * trend compares this period's average with the previous period of the same length.
 */
export function stats(t: Tracker, all: TrackerEntry[], days: number) {
  const cur = series(t, all, days)
  const prev = series(t, all, days, addDays(todayISO(), -days))
  const vals = cur.map((d) => d.value).filter((v): v is number => v !== null)
  const pvals = prev.map((d) => d.value).filter((v): v is number => v !== null)
  const avg = vals.length ? round(vals.reduce((a, b) => a + b, 0) / vals.length) : null
  const pavg = pvals.length ? pvals.reduce((a, b) => a + b, 0) / pvals.length : null
  const best = vals.length ? (t.goal_dir === 'max' ? Math.min(...vals) : Math.max(...vals)) : null
  const met = t.goal ? cur.filter((d) => goalMet(t, d.value)).length : null
  const trend = avg !== null && pavg ? round(((avg - pavg) / Math.abs(pavg)) * 100) : null
  return { avg, best, logged: vals.length, met, trend, first: vals[0] ?? null, last: vals.at(-1) ?? null }
}

/** Consecutive days (up to today; today not yet met does not break it) where the goal was met. */
export function goalStreak(t: Tracker, all: TrackerEntry[]) {
  if (!t.goal) return 0
  const s = series(t, all, 366)
  let n = 0
  for (let i = s.length - 1; i >= 0; i--) {
    if (goalMet(t, s[i].value)) n++
    else if (i === s.length - 1) continue
    else break
  }
  return n
}

export async function logEntry(t: Tracker, value: number, date = todayISO(), note: string | null = null) {
  return save<TrackerEntry>('tracker_entries', { id: uid(), tracker_id: t.id, date, value, note })
}

// ───────────── templates ─────────────

type Tpl = Omit<Tracker, 'id' | 'sort' | 'active' | 'pinned'> & { key: string; pinned?: boolean; en: [string, string] }

export const TEMPLATES: Tpl[] = [
  { key: 'water', name: 'الماء', en: ['Water', 'glasses'], icon: '💧', color: '#4d8fa6', unit: 'أكواب', kind: 'sum', goal: 8, goal_dir: 'min', step: 1, pinned: true },
  { key: 'sleep', name: 'النوم', en: ['Sleep', 'h'], icon: '😴', color: '#7a6fb0', unit: 'ساعات', kind: 'last', goal: 7, goal_dir: 'min', step: 0.5 },
  { key: 'weight', name: 'الوزن', en: ['Weight', 'kg'], icon: '⚖️', color: '#8a7a3d', unit: 'كغ', kind: 'last', goal: null, goal_dir: 'min', step: 0.1 },
  { key: 'steps', name: 'الخطوات', en: ['Steps', 'steps'], icon: '👟', color: '#d98a3d', unit: 'خطوة', kind: 'sum', goal: 8000, goal_dir: 'min', step: 1000 },
  { key: 'screen', name: 'وقت الشاشة', en: ['Screen time', 'min'], icon: '📱', color: '#b4533c', unit: 'دقيقة', kind: 'last', goal: 120, goal_dir: 'max', step: 15 },
  { key: 'english', name: 'التحدث بالإنجليزية', en: ['English speaking', 'min'], icon: '🗣️', color: '#5b6b8c', unit: 'دقيقة', kind: 'sum', goal: 15, goal_dir: 'min', step: 5 },
  { key: 'reading', name: 'القراءة', en: ['Reading', 'pages'], icon: '📚', color: '#6f8a7a', unit: 'صفحات', kind: 'sum', goal: 10, goal_dir: 'min', step: 5 },
  { key: 'quran', name: 'صفحات القرآن', en: ['Quran pages', 'pages'], icon: '📖', color: '#4f8a5f', unit: 'صفحات', kind: 'sum', goal: 2, goal_dir: 'min', step: 1 },
  { key: 'savings', name: 'الادخار', en: ['Savings', 'TND'], icon: '💰', color: '#8a7a3d', unit: 'د.ت', kind: 'sum', goal: null, goal_dir: 'min', step: 10 },
  { key: 'workout', name: 'التمرين', en: ['Workout', 'min'], icon: '🏋️', color: '#d98a3d', unit: 'دقيقة', kind: 'sum', goal: 30, goal_dir: 'min', step: 10 },
]

export async function createFromTemplate(tpl: Tpl, lang: string, sort: number) {
  const { key: _k, en, pinned, ...rest } = tpl
  return save<Tracker>('trackers', {
    ...rest,
    id: uid(),
    name: lang === 'en' ? en[0] : tpl.name,
    unit: lang === 'en' ? en[1] : tpl.unit,
    pinned: pinned ?? false,
    active: true,
    sort,
  })
}
