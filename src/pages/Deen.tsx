import { BookOpen, Check, ChevronDown, RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Bar, Card, CheckCircle, cx, PageTitle, Ring } from '@/components/ui'
import { toggleHabit } from '@/lib/actions'
import { ADHKAR, itemTarget, type DhikrItem, type DhikrSection } from '@/lib/adhkar'
import { db } from '@/lib/db'
import { fmt, fmtTime, hijri, todayISO } from '@/lib/dates'
import { isDone, logId } from '@/lib/habits'
import { useDay, useHabits, useLogs, useProfile, useTick } from '@/lib/hooks'
import { useI18n, type Key } from '@/lib/i18n'
import { nextPrayer, prayerTimes } from '@/lib/prayer'
import { save } from '@/lib/store'
import type { Day, Habit } from '@/lib/types'

const PRAYER_HABITS: Record<string, string> = {
  fajr: 'صلاة الفجر', dhuhr: 'صلاة الظهر', asr: 'صلاة العصر', maghrib: 'صلاة المغرب', isha: 'صلاة العشاء',
}

type Progress = Record<string, number>

/** Write today's adhkar progress; tick the linked habit when a section is complete. */
async function setProgress(date: string, key: string, value: number, habits: Habit[], section?: DhikrSection) {
  const day = ((await db.days.get(date)) ?? { id: date }) as Day & { adhkar?: Progress }
  const adhkar = { ...(day.adhkar ?? {}), [key]: value }
  await save('days', { ...day, id: date, adhkar })
  if (section?.habit) {
    const h = habits.find((x) => x.name === section.habit && x.active)
    if (!h) return
    const complete = section.items.every((i) => (adhkar[i.id] ?? 0) >= itemTarget(i))
    const log = (await db.habit_logs.get(logId(h.id, date))) ?? undefined
    if (complete !== isDone(h, log)) await toggleHabit(h, date)
  }
}

export default function Deen() {
  const { t, lang } = useI18n()
  useTick(30_000)
  const today = todayISO()
  const profile = useProfile()
  const habits = useHabits()
  const idx = useLogs(today, today)
  const day = useDay(today) as (Day & { adhkar?: Progress }) | undefined
  const progress: Progress = day?.adhkar ?? {}

  const lat = profile?.lat ?? 36.7436
  const lng = profile?.lng ?? 10.3083
  const times = useMemo(() => prayerTimes(new Date(), lat, lng, profile?.prayer_offsets), [lat, lng, profile?.prayer_offsets, today]) // eslint-disable-line
  const np = nextPrayer(lat, lng, profile?.prayer_offsets)

  const hour = new Date().getHours()
  const current = ADHKAR.find((s) => s.from !== undefined && s.to !== undefined && (s.from <= s.to ? hour >= s.from && hour < s.to : hour >= s.from || hour < s.to))
  const [openId, setOpenId] = useState<string | null>(current?.id ?? null)

  const prayerHabit = (k: string) => habits.find((h) => h.name === PRAYER_HABITS[k] && h.active)
  const prayers = times.filter((p) => p.key !== 'sunrise')
  const prayersDone = prayers.filter((p) => {
    const h = prayerHabit(p.key)
    return h && isDone(h, idx.get(logId(h.id, today)))
  }).length

  const sectionStats = (s: DhikrSection) => {
    if (s.perPrayer) {
      const done = s.perPrayer.filter((p) => (progress[`${s.id}@${p}`] ?? 0) >= 1).length
      return { done, total: s.perPrayer.length }
    }
    return { done: s.items.filter((i) => (progress[i.id] ?? 0) >= itemTarget(i)).length, total: s.items.length }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title={t('deen')} sub={`${fmt(today, lang, { weekday: 'long', day: 'numeric', month: 'long' })} · ${hijri(today, lang)}`} />

      {/* Five prayers */}
      <Card className="mb-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-[15px] font-semibold">{t('prayers')}</h3>
          <span className="text-sm font-semibold tabular text-ink2">{prayersDone}/5</span>
        </div>
        <div className="grid grid-cols-5 gap-1.5 md:gap-2.5">
          {prayers.map((p) => {
            const h = prayerHabit(p.key)
            const done = !!h && isDone(h, idx.get(logId(h.id, today)))
            const next = p.key === np.key
            return (
              <button
                key={p.key}
                disabled={!h}
                onClick={() => h && toggleHabit(h, today)}
                className={cx(
                  'flex flex-col items-center gap-1.5 rounded-2xl border py-3 transition active:scale-95',
                  done ? 'border-ok bg-ok text-white' : next ? 'border-ink bg-card ring-1 ring-ink' : 'border-line bg-soft/50',
                )}
              >
                <span className={cx('text-[12px] font-medium', done ? 'text-white/85' : 'text-ink2')}>{t(p.key as Key)}</span>
                <span className="text-[13px] font-semibold tabular">{fmtTime(p.time, lang)}</span>
                <span className={cx('flex h-5 w-5 items-center justify-center rounded-full', done ? 'bg-white/25' : 'border border-mute/40')}>
                  {done && <Check size={12} strokeWidth={3} />}
                </span>
              </button>
            )
          })}
        </div>
      </Card>

      {/* Adhkar sections */}
      <div className="space-y-3">
        {ADHKAR.map((s) => {
          const st = sectionStats(s)
          const open = openId === s.id
          const complete = st.total > 0 && st.done === st.total
          return (
            <Card key={s.id} className={cx('!p-0 overflow-hidden', s.id === current?.id && !complete && 'ring-1 ring-accent/40')}>
              <button onClick={() => setOpenId(open ? null : s.id)} className="flex w-full items-center gap-3 p-4 text-start md:p-5">
                <Ring value={st.total ? st.done / st.total : 0} size={38} stroke={3} color={complete ? 'var(--ok)' : 'var(--accent)'}>
                  {complete ? <Check size={14} className="text-ok" strokeWidth={3} /> : `${st.done}`}
                </Ring>
                <div className="min-w-0 flex-1">
                  <div className="text-[15.5px] font-semibold">{s.title}</div>
                  <div className="mt-0.5 truncate text-xs text-mute">
                    {s.hint ?? s.source ?? `${st.done}/${st.total}`}
                  </div>
                </div>
                <ChevronDown size={18} className={cx('shrink-0 text-mute transition', open && 'rotate-180')} />
              </button>

              {open && (
                <div className="animate-in border-t border-line px-3 pb-4 pt-3 md:px-5">
                  {s.note && <p className="mb-3 rounded-xl bg-soft/70 px-3 py-2 text-[13px] leading-relaxed text-ink2">{s.note}</p>}
                  {s.source && s.hint && <p className="mb-3 text-[11.5px] text-mute">{s.source}</p>}

                  {s.perPrayer && (
                    <div className="mb-3 grid grid-cols-4 gap-1.5">
                      {s.perPrayer.map((p) => {
                        const k = `${s.id}@${p}`
                        const done = (progress[k] ?? 0) >= 1
                        return (
                          <button
                            key={p}
                            onClick={() => setProgress(today, k, done ? 0 : 1, habits)}
                            className={cx('h-10 rounded-xl border text-[13px] font-medium transition', done ? 'border-ok bg-ok text-white' : 'border-line bg-card')}
                          >
                            {t(p as Key)}
                          </button>
                        )
                      })}
                    </div>
                  )}

                  <div className="space-y-2">
                    {s.items.map((i) => (
                      <DhikrRow
                        key={i.id}
                        item={i}
                        value={s.perPrayer ? undefined : progress[i.id] ?? 0}
                        onChange={(v) => setProgress(today, i.id, v, habits, s)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </Card>
          )
        })}
      </div>
    </div>
  )
}

/** Tap anywhere on the card to count; long text reads comfortably. */
function DhikrRow({ item: i, value, onChange }: { item: DhikrItem; value?: number; onChange: (v: number) => void }) {
  const target = itemTarget(i)
  const tracked = value !== undefined
  const done = tracked && value >= target
  const tap = () => {
    if (!tracked) return
    navigator.vibrate?.(value + 1 >= target ? [15, 40, 15] : 6)
    onChange(done ? value : value + 1)
  }
  return (
    <div
      onClick={tap}
      className={cx(
        'select-none rounded-2xl border px-3.5 py-3 transition',
        tracked && 'cursor-pointer active:scale-[0.99]',
        done ? 'border-ok/40 bg-ok-soft/60' : 'border-line bg-card',
      )}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          {i.note && <div className="mb-1 text-[11.5px] font-medium text-accent">{i.note}</div>}
          <p
            dir="rtl"
            className={cx('font-[IBM_Plex_Sans_Arabic] leading-[1.9]', i.text.length > 60 ? 'text-[15.5px]' : 'text-[17px] font-medium', done && 'text-ink2')}
          >
            {i.quran && <BookOpen size={14} className="me-1.5 inline text-ok" />}
            {i.text}
          </p>
          {i.source && <div className="mt-1.5 text-[11px] text-mute">{i.source}</div>}
        </div>
        {tracked && (
          <div className="flex shrink-0 flex-col items-center gap-1" onClick={(e) => e.stopPropagation()}>
            {i.count === undefined ? (
              <CheckCircle checked={done} onClick={() => onChange(done ? 0 : 1)} />
            ) : (
              <button onClick={tap} className="flex flex-col items-center">
                <Ring value={value / target} size={44} stroke={3} color={done ? 'var(--ok)' : 'var(--accent)'}>
                  {done ? <Check size={16} className="text-ok" strokeWidth={3} /> : <span className="text-[12px]">{value}/{target}</span>}
                </Ring>
              </button>
            )}
            {value > 0 && (
              <button onClick={() => onChange(0)} className="text-mute/70 hover:text-ink" aria-label="reset">
                <RotateCcw size={12} />
              </button>
            )}
          </div>
        )}
      </div>
      {tracked && i.count !== undefined && i.count > 1 && !done && <Bar value={value / target} className="mt-2.5" />}
    </div>
  )
}
