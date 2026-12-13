import { db } from './db'
import { todayISO } from './dates'
import { uid } from './store'
import { createFromTemplate, TEMPLATES } from './trackers'
import { requestSync } from './sync'
import type { Habit } from './types'

type H = Partial<Habit> & Pick<Habit, 'name' | 'category' | 'icon'>

/** Starter habits from the original brief. Everything is editable or deletable. */
const STARTER: H[] = [
  { name: 'صلاة الفجر', category: 'deen', icon: '🌅' },
  { name: 'صلاة الظهر', category: 'deen', icon: '☀️' },
  { name: 'صلاة العصر', category: 'deen', icon: '🌤️' },
  { name: 'صلاة المغرب', category: 'deen', icon: '🌇' },
  { name: 'صلاة العشاء', category: 'deen', icon: '🌙' },
  { name: 'أذكار الصباح', category: 'deen', icon: '📿', reminder_time: '06:30' },
  { name: 'أذكار المساء', category: 'deen', icon: '📿', reminder_time: '17:30' },
  { name: 'قراءة القرآن', category: 'deen', icon: '📖', kind: 'count', target: 2, unit: 'صفحات' },
  { name: 'الاستيقاظ على الساعة 6', category: 'discipline', icon: '⏰', reminder_time: '06:00' },
  { name: 'شرب الماء', category: 'health', icon: '💧', kind: 'count', target: 8, unit: 'أكواب' },
  { name: 'المشي', category: 'fitness', icon: '🚶', kind: 'duration', target: 30, unit: 'دقيقة' },
  { name: 'الرياضة', category: 'fitness', icon: '🏋️', frequency: 'weekly', weekly_target: 3 },
  { name: 'قراءة 10 صفحات', category: 'learning', icon: '📚', kind: 'count', target: 10, unit: 'صفحات' },
  { name: 'دراسة الإنجليزية', category: 'learning', icon: '🇬🇧', kind: 'duration', target: 20, unit: 'دقيقة' },
  { name: 'روتين العناية بالبشرة', category: 'appearance', icon: '🧴' },
  { name: 'النوم قبل الساعة 11', category: 'discipline', icon: '🛌', reminder_time: '22:30' },
]

export async function ensureStarterData() {
  if (await db.profile.get('me')) return
  const now = new Date().toISOString()
  const start = todayISO()
  // Habits first (one atomic bulkPut), profile last: if the first load is interrupted,
  // the next load finishes the job without creating a partial or duplicate list.
  if ((await db.habits.count()) === 0) {
      await db.habits.bulkPut(
        STARTER.map((h, i): Habit => ({
          id: uid(), description: null, color: null, kind: 'check', target: 1, unit: null,
          frequency: 'daily', days: [], weekly_target: 3, reminder_time: null, difficulty: 2,
          start_date: start, active: true, sort: i, ...h,
          created_at: now, updated_at: now, deleted: false, _dirty: 1,
        })),
      )
  }
  await db.profile.put({
      id: 'me', display_name: 'IMRA', locale: 'ar', theme: 'light', timezone: 'Africa/Tunis',
      currency: 'TND', city: 'Ezzahra', lat: 36.7436, lng: 10.3083, prayer_offsets: {},
      created_at: now, updated_at: now, deleted: false, _dirty: 1,
  })
  requestSync(100)
}

/** Water tracker pinned on Today, created once (rows deleted later stay deleted). */
export async function ensureStarterTrackers(lang: string) {
  if ((await db.trackers.count()) > 0) return
  const water = TEMPLATES.find((x) => x.key === 'water')!
  await createFromTemplate(water, lang, 0)
}
