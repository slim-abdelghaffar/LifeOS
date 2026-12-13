export interface Base {
  id: string
  user_id?: string
  created_at?: string
  updated_at?: string
  deleted?: boolean
  /** local only: 1 = must be pushed to the server */
  _dirty?: 0 | 1
}

export interface Profile extends Base {
  display_name?: string | null
  locale?: 'ar' | 'en'
  theme?: 'light' | 'dark' | 'system'
  timezone?: string
  currency?: string
  city?: string
  lat?: number
  lng?: number
  prayer_offsets?: Record<string, number>
  /** Reminder settings, read by the send-reminders function (see lib/notify.ts) */
  notif?: Record<string, unknown> | null
}

export type HabitKind = 'check' | 'count' | 'duration'
export type Frequency = 'daily' | 'weekdays' | 'weekly'

export interface Habit extends Base {
  name: string
  description?: string | null
  category: string
  icon?: string | null
  color?: string | null
  kind: HabitKind
  target: number
  unit?: string | null
  frequency: Frequency
  days: number[]
  weekly_target: number
  reminder_time?: string | null
  difficulty: number
  start_date: string
  active: boolean
  sort: number
}

export interface HabitLog extends Base {
  habit_id: string
  date: string
  value: number
  done: boolean
  note?: string | null
}

export interface Task extends Base {
  title: string
  notes?: string | null
  date?: string | null
  time?: string | null
  duration_min?: number | null
  priority: 1 | 2 | 3
  category?: string | null
  goal_id?: string | null
  done: boolean
  done_at?: string | null
  postponed: number
  sort: number
  /** minutes before `time`; null = default from settings, -1 = no reminder */
  remind_min?: number | null
}

export type Horizon = 'year' | 'quarter' | 'month' | 'week' | 'project'
export interface Goal extends Base {
  title: string
  description?: string | null
  category: string
  horizon: Horizon
  start_date: string
  target_date?: string | null
  priority: number
  status: 'active' | 'paused' | 'done' | 'dropped'
  progress_mode: 'auto' | 'manual'
  progress: number
  habit_ids: string[]
  notes?: string | null
  sort: number
}

export interface Milestone extends Base {
  goal_id: string
  title: string
  done: boolean
  due_date?: string | null
  sort: number
}

export interface Capture extends Base {
  text: string
  kind: 'note' | 'idea' | 'task'
  processed: boolean
}

export interface Tracker extends Base {
  name: string
  icon?: string | null
  color?: string | null
  unit?: string | null
  /** sum = entries add up over the day (water, steps); last = a measurement (weight, sleep) */
  kind: 'sum' | 'last'
  goal?: number | null
  /** min = reach at least the goal; max = stay at or under it (screen time) */
  goal_dir: 'min' | 'max'
  step: number
  pinned: boolean
  active: boolean
  sort: number
}

export interface TrackerEntry extends Base {
  tracker_id: string
  date: string
  value: number
  note?: string | null
}

export interface Day extends Base {
  intention?: string | null
  mood?: number | null
  energy?: number | null
  wins?: string | null
  gratitude?: string | null
  lesson?: string | null
  reviewed?: boolean
  /** adhkar progress for the day: item id -> repetitions done */
  adhkar?: Record<string, number>
}
