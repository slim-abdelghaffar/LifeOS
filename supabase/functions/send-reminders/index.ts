// LIFE OS — send-reminders (Supabase Edge Function, Deno).
// Called every minute by pg_cron. Computes what is due for each user and sends Web Push.
// Also answers { "test": true } from the signed-in app to send a test notification.
//
// Secrets (Supabase → Edge Functions → Secrets): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, CRON_SECRET.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.

import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'
import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'npm:adhan@4.4.3'

const APP_URL = 'https://life-os-iota-ruddy-56.vercel.app'
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
})
webpush.setVapidDetails(APP_URL, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!)

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

// Defaults — mirrored in the app (src/lib/notify.ts).
const DEFAULTS = {
  enabled: true,
  prayers: true, prayer_before: 0,
  tasks: true, task_before: 10,
  habits: true,
  water: true, water_every: 120, water_from: '09:00', water_to: '21:00', water_tracker: null as string | null,
  brief: '07:00' as string | null,
  review: '21:30' as string | null,
  quiet_from: '23:30', quiet_to: '05:00',
}
type Settings = typeof DEFAULTS
type Push = { key: string; at: number; title: string; body: string; url: string; loud?: boolean }

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
const hhmm = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
const inQuiet = (m: number, s: Settings) => {
  const a = toMin(s.quiet_from)
  const b = toMin(s.quiet_to)
  return a <= b ? m >= a && m < b : m >= a || m < b
}

/** Local date, minute of day and weekday in the user's time zone. */
function localNow(tz: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  )
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday)
  return { date: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute), weekday: wd }
}

function prayerMinutes(date: string, tz: string, lat: number, lng: number, offsets: Record<string, number> = {}) {
  const params = CalculationMethod.Other()
  params.fajrAngle = 18
  params.ishaAngle = 18
  params.madhab = Madhab.Shafi
  params.adjustments = { fajr: offsets.fajr ?? 0, sunrise: 0, dhuhr: offsets.dhuhr ?? 0, asr: offsets.asr ?? 0, maghrib: offsets.maghrib ?? 0, isha: offsets.isha ?? 0 }
  const [y, m, d] = date.split('-').map(Number)
  const pt = new PrayerTimes(new Coordinates(lat, lng), new Date(Date.UTC(y, m - 1, d, 12)), params)
  const local = (t: Date) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(t).map((x) => [x.type, x.value]))
    return Number(p.hour) * 60 + Number(p.minute)
  }
  return (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).map((k) => ({ key: k, min: local(pt[k]) }))
}

const T = {
  ar: {
    prayer: { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' } as Record<string, string>,
    prayerNow: (n: string) => `🕌 حان وقت صلاة ${n}`,
    prayerSoon: (n: string, m: number) => `🕌 صلاة ${n} بعد ${m} دقيقة`,
    taskNow: 'الآن', taskSoon: (m: number) => `بعد ${m} دقيقة`,
    habit: 'حان وقت عادتك — خطوة صغيرة تكفي',
    water: '💧 كوب ماء؟', waterBody: (v: number, g: number) => `${v}/${g} اليوم`,
    brief: '☀️ صباح الخير', briefBody: (n: number, list: string) => (n ? `${n} مهام اليوم: ${list}` : 'لا مهام مخططة — اختر أهم شيء لليوم'),
    review: '📝 مراجعة المساء', reviewBody: '5 دقائق لختم يومك',
    test: 'التنبيهات تعمل ✓',
  },
  en: {
    prayer: { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' } as Record<string, string>,
    prayerNow: (n: string) => `🕌 Time for ${n}`,
    prayerSoon: (n: string, m: number) => `🕌 ${n} in ${m} min`,
    taskNow: 'Now', taskSoon: (m: number) => `In ${m} min`,
    habit: 'Time for your habit — one small step is enough',
    water: '💧 A glass of water?', waterBody: (v: number, g: number) => `${v}/${g} today`,
    brief: '☀️ Good morning', briefBody: (n: number, list: string) => (n ? `${n} tasks today: ${list}` : 'Nothing planned — pick the one thing that matters'),
    review: '📝 Evening review', reviewBody: '5 minutes to close your day',
    test: 'Notifications work ✓',
  },
}

async function sendToUser(userId: string, p: { title: string; body: string; url: string; tag?: string }) {
  const { data: subs } = await db.from('push_subscriptions').select('*').eq('user_id', userId).eq('deleted', false)
  let sent = 0
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ title: p.title, body: p.body, url: p.url, tag: p.tag }),
        { TTL: 600, urgency: 'high' },
      )
      sent++
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode
      if (code === 404 || code === 410) await db.from('push_subscriptions').update({ deleted: true }).eq('user_id', userId).eq('id', s.id)
      else console.error('push failed', code, (e as Error).message)
    }
  }
  return sent
}

async function runUser(userId: string) {
  const { data: profile } = await db.from('profile').select('*').eq('user_id', userId).eq('id', 'me').maybeSingle()
  if (!profile) return 0
  const s: Settings = { ...DEFAULTS, ...(profile.notif ?? {}) }
  if (!s.enabled) return 0
  const tz = profile.timezone || 'Africa/Tunis'
  const L = profile.locale === 'en' ? T.en : T.ar
  const now = localNow(tz)
  const due: Push[] = []

  // Prayers
  if (s.prayers) {
    for (const p of prayerMinutes(now.date, tz, profile.lat ?? 36.7436, profile.lng ?? 10.3083, profile.prayer_offsets ?? {})) {
      const name = L.prayer[p.key]
      due.push({
        key: `prayer:${p.key}:${now.date}`,
        at: p.min - (s.prayer_before || 0),
        title: s.prayer_before ? L.prayerSoon(name, s.prayer_before) : L.prayerNow(name),
        body: hhmm(p.min),
        url: '/deen',
        loud: true,
      })
    }
  }

  // Tasks with a time today
  if (s.tasks) {
    const { data: tasks } = await db.from('tasks').select('id,title,time,remind_min').eq('user_id', userId).eq('date', now.date).eq('done', false).eq('deleted', false).not('time', 'is', null)
    for (const t of tasks ?? []) {
      const before = t.remind_min ?? s.task_before
      if (before < 0) continue
      due.push({ key: `task:${t.id}:${now.date}:${t.time}`, at: toMin(t.time) - before, title: `⏰ ${t.title}`, body: `${before ? L.taskSoon(before) : L.taskNow} · ${t.time}`, url: '/' })
    }
  }

  // Habits with a reminder time, scheduled today and not done yet
  if (s.habits) {
    const { data: habits } = await db.from('habits').select('*').eq('user_id', userId).eq('active', true).eq('deleted', false).not('reminder_time', 'is', null)
    const { data: logs } = await db.from('habit_logs').select('habit_id,value,done').eq('user_id', userId).eq('date', now.date).eq('deleted', false)
    for (const h of habits ?? []) {
      if (h.frequency === 'weekdays' && !(h.days ?? []).includes(now.weekday)) continue
      const log = (logs ?? []).find((l) => l.habit_id === h.id)
      const done = log && (h.kind === 'check' ? log.done : Number(log.value) >= Number(h.target))
      if (done) continue
      due.push({ key: `habit:${h.id}:${now.date}`, at: toMin(h.reminder_time), title: `${h.icon ?? '✅'} ${h.name}`, body: L.habit, url: h.category === 'deen' ? '/deen' : '/' })
    }
  }

  // Water: every N minutes in the window, while under the goal
  if (s.water && s.water_tracker) {
    const { data: tr } = await db.from('trackers').select('*').eq('user_id', userId).eq('id', s.water_tracker).eq('deleted', false).maybeSingle()
    if (tr?.active && tr.goal) {
      const { data: es } = await db.from('tracker_entries').select('value').eq('user_id', userId).eq('tracker_id', tr.id).eq('date', now.date).eq('deleted', false)
      const total = (es ?? []).reduce((a, e) => a + Number(e.value), 0)
      if (total < tr.goal) {
        for (let m = toMin(s.water_from); m <= toMin(s.water_to); m += Math.max(30, s.water_every)) {
          due.push({ key: `water:${now.date}:${m}`, at: m, title: L.water, body: L.waterBody(total, tr.goal), url: '/trackers' })
        }
      }
    }
  }

  // Morning brief
  if (s.brief) {
    const { data: tasks } = await db.from('tasks').select('title').eq('user_id', userId).eq('date', now.date).eq('done', false).eq('deleted', false).order('sort').limit(3)
    const { count } = await db.from('tasks').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('date', now.date).eq('done', false).eq('deleted', false)
    due.push({ key: `brief:${now.date}`, at: toMin(s.brief), title: L.brief, body: L.briefBody(count ?? 0, (tasks ?? []).map((t) => t.title).join('، ')), url: '/' })
  }

  // Evening review
  if (s.review) {
    const { data: day } = await db.from('days').select('reviewed').eq('user_id', userId).eq('id', now.date).maybeSingle()
    if (!day?.reviewed) due.push({ key: `review:${now.date}`, at: toMin(s.review), title: L.review, body: L.reviewBody, url: '/' })
  }

  // Due now (3-minute catch-up window in case a run is late), outside quiet hours except prayers.
  let sent = 0
  for (const p of due) {
    if (!(p.at <= now.min && p.at > now.min - 3)) continue
    if (!p.loud && inQuiet(now.min, s)) continue
    const { data: claimed } = await db
      .from('reminder_log')
      .upsert({ user_id: userId, key: p.key, title: p.title, body: p.body }, { onConflict: 'user_id,key', ignoreDuplicates: true })
      .select('key')
    if (!claimed?.length) continue // already sent
    sent += await sendToUser(userId, { title: p.title, body: p.body, url: p.url, tag: p.key })
  }
  return sent
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  const body = await req.json().catch(() => ({}))

  // Test from the app: the caller must be signed in, and only gets a test on their own devices.
  if (body?.test) {
    const jwt = req.headers.get('Authorization')?.replace('Bearer ', '') ?? ''
    const { data } = await db.auth.getUser(jwt)
    if (!data.user) return json({ error: 'unauthorized' }, 401)
    const { data: profile } = await db.from('profile').select('locale').eq('user_id', data.user.id).eq('id', 'me').maybeSingle()
    const L = profile?.locale === 'en' ? T.en : T.ar
    const sent = await sendToUser(data.user.id, { title: 'LIFE OS', body: L.test, url: '/settings', tag: 'test' })
    return json({ sent })
  }

  // Scheduled run: requires the cron secret.
  const secret = Deno.env.get('CRON_SECRET')
  if (!secret || req.headers.get('x-cron-secret') !== secret) return json({ error: 'forbidden' }, 403)
  const { data: subs } = await db.from('push_subscriptions').select('user_id').eq('deleted', false)
  let sent = 0
  for (const uid of [...new Set((subs ?? []).map((s) => s.user_id))]) {
    try {
      sent += await runUser(uid)
    } catch (e) {
      console.error('user run failed', (e as Error).message)
    }
  }
  return json({ ok: true, sent })
})
