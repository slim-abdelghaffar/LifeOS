import { ArrowLeft, ArrowRight, Moon, NotebookPen, Plus, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { HabitDetailSheet, HabitFormSheet, HabitRow } from '@/components/Habits'
import { useQuickAdd } from '@/components/Layout'
import ReviewSheet from '@/components/ReviewSheet'
import { SortableTaskList, TaskRow, TaskSheet } from '@/components/Tasks'
import { Bar, Button, Card, CardHeader, cx, Empty, IconButton, Ring } from '@/components/ui'
import { addTask } from '@/lib/actions'
import { addDays, fmt, fmtTime, hijri, todayISO, weekDates } from '@/lib/dates'
import { dayHabitStats, isDone, isScheduled, isVisible, logId } from '@/lib/habits'
import { useCaptures, useDay, useHabits, useLogs, useProfile, useTasks, useTick, useTrackerEntries, useTrackers } from '@/lib/hooks'
import { TrackerCard } from './Trackers'
import { useI18n, type Key } from '@/lib/i18n'
import { nextPrayer, prayerTimes } from '@/lib/prayer'
import { save } from '@/lib/store'
import type { Habit, Task } from '@/lib/types'

export default function Today() {
  const { t, lang, dir } = useI18n()
  useTick(30_000)
  const today = todayISO()
  const [date, setDate] = useState(today)
  const [openTask, setOpenTask] = useState<Task | null>(null)
  const [detail, setDetail] = useState<Habit | null>(null)
  const [editHabit, setEditHabit] = useState<{ open: boolean; h: Habit | null }>({ open: false, h: null })
  const [review, setReview] = useState(false)
  const quick = useQuickAdd()
  const nav = useNavigate()

  const profile = useProfile()
  const habits = useHabits()
  const tasks = useTasks()
  const captures = useCaptures().filter((c) => !c.processed)
  const pinned = useTrackers().filter((x) => x.pinned && x.active)
  const trackerEntries = useTrackerEntries(addDays(today, -7))
  const week = weekDates(date)
  const idx = useLogs(addDays(week[0], -400), addDays(week[6], 1))
  const day = useDay(date)

  const dayTasks = tasks.filter((x) => x.date === date)
  const overdue = date === today ? tasks.filter((x) => !x.done && x.date && x.date < today) : []
  const visibleHabits = habits.filter((h) => isVisible(h, date))
  const hs = dayHabitStats(habits, date, idx)
  const deenHabits = habits.filter((h) => h.category === 'deen' && isScheduled(h, date))
  const deenDone = deenHabits.filter((h) => isDone(h, idx.get(logId(h.id, date)))).length
  const tasksDone = dayTasks.filter((x) => x.done).length
  const totalItems = hs.total + dayTasks.length
  const overall = totalItems ? (hs.done + tasksDone) / totalItems : 0

  const dayScore = (d: string) => {
    const h = dayHabitStats(habits, d, idx)
    const tk = tasks.filter((x) => x.date === d)
    const total = h.total + tk.length
    return total ? (h.done + tk.filter((x) => x.done).length) / total : 0
  }

  const hour = new Date().getHours()
  const greet: Key = hour < 12 ? 'goodMorning' : hour < 18 ? 'goodAfternoon' : 'goodEvening'
  const motivation = t(`motivation${(Number(today.slice(-2)) + new Date().getMonth()) % 7}` as Key)
  const lat = profile?.lat ?? 36.7436
  const lng = profile?.lng ?? 10.3083
  const np = nextPrayer(lat, lng, profile?.prayer_offsets)
  const mins = Math.max(0, Math.round((np.time.getTime() - Date.now()) / 60000))
  const prayers = useMemo(() => prayerTimes(new Date(), lat, lng, profile?.prayer_offsets), [lat, lng, profile?.prayer_offsets, today]) // eslint-disable-line

  const upcoming = tasks
    .filter((x) => !x.done && x.date && x.date > today && x.date <= addDays(today, 7))
    .sort((a, b) => (a.date! < b.date! ? -1 : a.date! > b.date! ? 1 : a.sort - b.sort))
    .slice(0, 5)

  const habitsByGroup = visibleHabits.reduce<Record<string, Habit[]>>((acc, h) => {
    const g = h.category === 'deen' ? 'deen' : 'other'
    ;(acc[g] ||= []).push(h)
    return acc
  }, {})

  const Prev = dir === 'rtl' ? ArrowRight : ArrowLeft
  const Next = dir === 'rtl' ? ArrowLeft : ArrowRight

  return (
    <div className="space-y-5">
      {/* Header */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-mute">
            {t(greet)}{profile?.display_name ? `${lang === 'ar' ? '،' : ','} ${profile.display_name}` : ''} · {motivation}
          </p>
          <h1 className="mt-1 text-[34px] font-semibold leading-none tracking-tight md:text-[44px]">
            {fmt(date, lang, { weekday: 'long' })}
          </h1>
          <p className="mt-2 text-sm text-ink2">
            {fmt(date, lang, { day: 'numeric', month: 'long', year: 'numeric' })}
            <span className="mx-2 text-line">|</span>
            <span className="text-mute">{hijri(date, lang)}</span>
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-card px-4 py-2.5 shadow-card">
          <Moon size={16} className="text-ok" />
          <div className="leading-tight">
            <div className="text-[11px] text-mute">{t('nextPrayer')}</div>
            <div className="text-sm font-semibold">
              {t(np.key as Key)} · <span className="tabular">{fmtTime(np.time, lang)}</span>
            </div>
          </div>
          <div className="border-s border-line ps-3 text-xs tabular text-mute">
            {t('in')} {mins >= 60 ? `${Math.floor(mins / 60)}${t('h')} ` : ''}{mins % 60}{t('min')}
          </div>
        </div>
      </section>

      {/* Intention */}
      <input
        key={date}
        defaultValue={day?.intention ?? ''}
        placeholder={`${t('intention')} — ${t('intentionPh')}`}
        onBlur={(e) => {
          const v = e.target.value.trim()
          if (v !== (day?.intention ?? '')) void save('days', { ...(day ?? {}), id: date, intention: v || null })
        }}
        className="w-full rounded-2xl border border-line bg-card px-4 py-3 text-[15px] shadow-card outline-none placeholder:text-mute focus:border-ink2/30"
      />

      {/* Week strip */}
      <section className="flex items-center gap-2">
        <IconButton onClick={() => setDate(addDays(date, -7))} aria-label="prev"><Prev size={16} /></IconButton>
        <div className="grid flex-1 grid-cols-7 gap-1.5 md:gap-2.5">
          {week.map((d) => {
            const sel = d === date
            const isToday = d === today
            return (
              <button
                key={d}
                onClick={() => setDate(d)}
                className={cx(
                  'flex flex-col items-center gap-1.5 rounded-2xl border py-2.5 transition md:py-3',
                  sel ? 'border-ink bg-ink text-bg shadow-md' : 'border-line bg-card hover:border-ink2/25',
                )}
              >
                <span className={cx('text-[10.5px] font-medium', sel ? 'text-bg/70' : 'text-mute')}>
                  {fmt(d, lang, { weekday: 'short' })}
                </span>
                <Ring
                  value={d <= today ? dayScore(d) : 0}
                  size={32}
                  track={sel ? 'rgba(255,255,255,.18)' : 'var(--line)'}
                  color={sel ? 'var(--bg)' : 'var(--accent)'}
                >
                  <span className={cx(isToday && !sel && 'text-accent')}>{Number(d.slice(-2))}</span>
                </Ring>
              </button>
            )
          })}
        </div>
        <IconButton onClick={() => setDate(addDays(date, 7))} aria-label="next"><Next size={16} /></IconButton>
      </section>
      {date !== today && (
        <div className="-mt-2 flex justify-center">
          <Button size="sm" variant="soft" onClick={() => setDate(today)}>{t('today')}</Button>
        </div>
      )}

      {/* Progress cards */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <StatCard title={t('overall')} value={overall} sub={`${hs.done + tasksDone} ${t('of')} ${totalItems}`} />
        <StatCard title={t('habits')} value={hs.total ? hs.done / hs.total : 0} sub={`${hs.done} ${t('of')} ${hs.total}`} onClick={() => nav('/habits')} />
        <StatCard title={t('tasks')} value={dayTasks.length ? tasksDone / dayTasks.length : 0} sub={`${tasksDone} ${t('of')} ${dayTasks.length}`} onClick={() => nav('/tasks')} />
        <StatCard title={t('deen')} value={deenHabits.length ? deenDone / deenHabits.length : 0} sub={`${deenDone} ${t('of')} ${deenHabits.length}`} color="var(--ok)" onClick={() => nav('/deen')} />
      </section>

      {/* Main grid */}
      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader
            title={t('schedule')}
            sub={fmt(date, lang, { weekday: 'long', day: 'numeric', month: 'short' })}
            right={
              <button
                className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-bg transition hover:opacity-90 active:scale-95"
                onClick={() => quick('task')}
                aria-label={t('addTask')}
              >
                <Plus size={16} />
              </button>
            }
          />
          {overdue.length > 0 && (
            <div className="mb-2 rounded-2xl bg-danger/5 p-1">
              <div className="px-2 pt-1 text-[11px] font-semibold text-danger">{t('overdue')}</div>
              {overdue.map((x) => <TaskRow key={x.id} task={x} onOpen={setOpenTask} showDate />)}
            </div>
          )}
          {dayTasks.length ? (
            <SortableTaskList tasks={dayTasks} onOpen={setOpenTask} />
          ) : (
            <InlineAdd date={date} />
          )}
          {dayTasks.length > 0 && <InlineAdd date={date} compact />}
        </Card>

        <Card>
          <CardHeader
            title={t('todaysHabits')}
            right={<span className="text-sm font-semibold tabular text-ink2">{hs.done}/{hs.total}</span>}
          />
          {visibleHabits.length === 0 && <Empty>{t('noHabits')}</Empty>}
          {(['deen', 'other'] as const).map((g) =>
            habitsByGroup[g]?.length ? (
              <div key={g} className="mb-2">
                <div className="mb-1 mt-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-mute">
                  <span className={cx('h-1.5 w-1.5 rounded-full', g === 'deen' ? 'bg-ok' : 'bg-accent')} />
                  {g === 'deen' ? t('deen') : t('habits')}
                </div>
                <div className="-mx-1">
                  {habitsByGroup[g].map((h) => <HabitRow key={h.id} habit={h} date={date} idx={idx} onOpen={setDetail} />)}
                </div>
              </div>
            ) : null,
          )}
          <button onClick={() => setEditHabit({ open: true, h: null })} className="mt-1 text-xs font-medium text-mute hover:text-ink">
            + {t('newHabit')}
          </button>
        </Card>

        <div className="space-y-4">
          {pinned.map((tr) => (
            <TrackerCard key={tr.id} tracker={tr} entries={trackerEntries} compact onOpen={() => nav('/trackers')} />
          ))}
          <Card>
            <CardHeader title={t('prayerTimes')} sub={profile?.city ?? 'Ezzahra'} />
            <div className="grid grid-cols-3 gap-2">
              {prayers.map((p) => (
                <div
                  key={p.key}
                  className={cx(
                    'rounded-xl px-2.5 py-2 text-center',
                    p.key === np.key && date === today ? 'bg-ink text-bg' : 'bg-soft/70',
                  )}
                >
                  <div className={cx('text-[11px]', p.key === np.key && date === today ? 'text-bg/70' : 'text-mute')}>{t(p.key as Key)}</div>
                  <div className="text-sm font-semibold tabular">{fmtTime(p.time, lang)}</div>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title={t('upcoming')} right={<button className="text-xs text-mute hover:text-ink" onClick={() => nav('/tasks')}>{t('all')}</button>} />
            {upcoming.length ? (
              <div className="-mx-1">{upcoming.map((x) => <TaskRow key={x.id} task={x} onOpen={setOpenTask} showDate />)}</div>
            ) : (
              <p className="text-sm text-mute">—</p>
            )}
          </Card>

          {captures.length > 0 && (
            <Card onClick={() => nav('/tasks?tab=inbox')}>
              <CardHeader title={t('notesIdeas')} right={<span className="text-sm font-semibold tabular text-ink2">{captures.length}</span>} />
              <ul className="space-y-1.5">
                {captures.slice(0, 3).map((c) => (
                  <li key={c.id} className="flex items-center gap-2 truncate text-sm text-ink2">
                    {c.kind === 'idea' ? <Sparkles size={13} className="shrink-0 text-accent" /> : <NotebookPen size={13} className="shrink-0 text-mute" />}
                    <span className="truncate">{c.text}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card
            onClick={() => setReview(true)}
            className={cx(hour >= 18 && date === today && !day?.reviewed && 'border-ink/30 ring-1 ring-ink/10')}
          >
            <div className="flex items-center gap-3">
              <div className={cx('flex h-10 w-10 items-center justify-center rounded-full', day?.reviewed ? 'bg-ok text-white' : 'bg-soft text-ink2')}>
                <NotebookPen size={17} />
              </div>
              <div className="flex-1">
                <div className="text-[15px] font-semibold">{day?.reviewed ? t('reviewDone') : t('eveningReview')}</div>
                <div className="text-xs text-mute">{t('reviewHint')}</div>
              </div>
            </div>
          </Card>
        </div>
      </section>

      <TaskSheet task={openTask} onClose={() => setOpenTask(null)} />
      <HabitDetailSheet
        habit={detail}
        idx={idx}
        onClose={() => setDetail(null)}
        onEdit={(h) => {
          setDetail(null)
          setEditHabit({ open: true, h })
        }}
      />
      <HabitFormSheet open={editHabit.open} habit={editHabit.h} onClose={() => setEditHabit({ open: false, h: null })} />
      <ReviewSheet open={review} date={date} onClose={() => setReview(false)} />
    </div>
  )
}

function StatCard({ title, value, sub, color, onClick }: { title: string; value: number; sub: string; color?: string; onClick?: () => void }) {
  return (
    <Card onClick={onClick} className="!p-4">
      <div className="flex items-baseline justify-between">
        <span className="text-[13px] font-medium text-ink2">{title}</span>
        <span className="text-[22px] font-semibold tabular tracking-tight">{Math.round(value * 100)}%</span>
      </div>
      <Bar value={value} className="mt-3" color={color} />
      <div className="mt-2 text-[11.5px] text-mute">{sub}</div>
    </Card>
  )
}

function InlineAdd({ date, compact }: { date: string; compact?: boolean }) {
  const { t } = useI18n()
  const [v, setV] = useState('')
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        if (!v.trim()) return
        await addTask({ title: v.trim(), date })
        setV('')
      }}
      className={cx('flex items-center gap-2', compact ? 'mt-2' : '')}
    >
      <input
        value={v}
        onChange={(e) => setV(e.target.value)}
        placeholder={compact ? `+ ${t('addTask')}` : t('noSchedule')}
        className={cx(
          'h-10 w-full rounded-xl bg-transparent px-2 text-sm outline-none placeholder:text-mute focus:bg-soft/70',
          !compact && 'border border-dashed border-line',
        )}
      />
      {v && <Button size="sm" type="submit">{t('add')}</Button>}
    </form>
  )
}

