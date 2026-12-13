import Dexie, { type Table } from 'dexie'
import type { Capture, Day, Goal, Habit, HabitLog, Milestone, Profile, Task } from './types'

/** Every table here is mirrored in Supabase with the same name and columns. */
export const SYNCED_TABLES = [
  'profile', 'habits', 'habit_logs', 'tasks', 'goals', 'milestones', 'captures', 'days',
] as const
export type TableName = (typeof SYNCED_TABLES)[number]

class LifeDB extends Dexie {
  profile!: Table<Profile, string>
  habits!: Table<Habit, string>
  habit_logs!: Table<HabitLog, string>
  tasks!: Table<Task, string>
  goals!: Table<Goal, string>
  milestones!: Table<Milestone, string>
  captures!: Table<Capture, string>
  days!: Table<Day, string>

  constructor() {
    super('lifeos')
    this.version(1).stores({
      profile: 'id, _dirty',
      habits: 'id, _dirty, sort',
      habit_logs: 'id, _dirty, habit_id, date',
      tasks: 'id, _dirty, date, goal_id',
      goals: 'id, _dirty',
      milestones: 'id, _dirty, goal_id',
      captures: 'id, _dirty',
      days: 'id, _dirty',
    })
  }
}

export const db = new LifeDB()
