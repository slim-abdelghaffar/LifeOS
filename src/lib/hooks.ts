import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db } from './db'
import { indexLogs } from './habits'
import { getSyncStatus, onSyncStatus } from './sync'
import type { Goal, Habit, HabitLog, Milestone, Profile, Task, Tracker, TrackerEntry } from './types'

const live = <T extends { deleted?: boolean }>(rows: T[] | undefined) => (rows ?? []).filter((r) => !r.deleted)

export const useProfile = () => useLiveQuery(() => db.profile.get('me'), []) as Profile | undefined

export const useHabits = () =>
  live(useLiveQuery(() => db.habits.orderBy('sort').toArray(), [])) as Habit[]

export const useLogs = (from: string, to: string) => {
  const rows = useLiveQuery(() => db.habit_logs.where('date').between(from, to, true, true).toArray(), [from, to])
  return indexLogs((rows ?? []) as HabitLog[])
}

export const useTasks = () => live(useLiveQuery(() => db.tasks.toArray(), [])) as Task[]
export const useGoals = () => live(useLiveQuery(() => db.goals.toArray(), [])) as Goal[]
export const useMilestones = () => live(useLiveQuery(() => db.milestones.toArray(), [])) as Milestone[]
export const useCaptures = () => live(useLiveQuery(() => db.captures.toArray(), []))
export const useTrackers = () =>
  live(useLiveQuery(() => db.trackers.orderBy('sort').toArray(), [])) as Tracker[]
export const useTrackerEntries = (from: string) =>
  live(useLiveQuery(() => db.tracker_entries.where('date').aboveOrEqual(from).toArray(), [from])) as TrackerEntry[]
export const useDay = (id: string) => useLiveQuery(() => db.days.get(id), [id])

export function useSyncStatus() {
  const [s, set] = useState(getSyncStatus())
  useEffect(() => {
    const off = onSyncStatus(set)
    return () => void off()
  }, [])
  return s
}

/** Re-render every `ms` (clock, next prayer countdown, "today" rollover at midnight). */
export function useTick(ms = 30_000) {
  const [n, set] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => set(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms])
  return n
}
