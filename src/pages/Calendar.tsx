import { ArrowLeft, ArrowRight, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { SortableTaskList, TaskSheet } from '@/components/Tasks'
import { Bar, Button, Card, cx, Empty, IconButton } from '@/components/ui'
import { addTask } from '@/lib/actions'
import { addDays, fmt, fromISO, startOfWeek, todayISO, toISO } from '@/lib/dates'
import { dayHabitStats } from '@/lib/habits'
import { useHabits, useLogs, useTasks } from '@/lib/hooks'
import { useI18n } from '@/lib/i18n'
import type { Task } from '@/lib/types'

const monthStart = (iso: string) => `${iso.slice(0, 7)}-01`
const shiftMonth = (iso: string, n: number) => {
  const d = fromISO(monthStart(iso))
  d.setMonth(d.getMonth() + n)
  return toISO(d)
}

/** Month view: tap any date, then type the tasks for that day. */
export default function Calendar() {
  const { t, lang, dir } = useI18n()
  const today = todayISO()
  const [month, setMonth] = useState(monthStart(today))
  const [sel, setSel] = useState(today)
  const [open, setOpen] = useState<Task | null>(null)
  const panel = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)

  const tasks = useTasks()
  const habits = useHabits()
  const gridStart = startOfWeek(month)
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
  const idx = useLogs(days[0], days[41])

  const byDate = tasks.reduce<Record<string, Task[]>>((acc, x) => {
    if (x.date) (acc[x.date] ||= []).push(x)
    return acc
  }, {})
  const selTasks = byDate[sel] ?? []
  const hs = dayHabitStats(habits, sel, idx)

  const pick = (d: string) => {
    setSel(d)
    if (d.slice(0, 7) !== month.slice(0, 7)) setMonth(monthStart(d))
    // On phones the day panel is below the grid: bring it into view, ready to type.
    if (window.innerWidth < 1024) setTimeout(() => panel.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
    setTimeout(() => input.current?.focus({ preventScroll: true }), 350)
  }

  useEffect(() => {
    input.current?.focus({ preventScroll: true })
  }, [])

  const Prev = dir === 'rtl' ? ArrowRight : ArrowLeft
  const Next = dir === 'rtl' ? ArrowLeft : ArrowRight
  const weekNames = Array.from({ length: 7 }, (_, i) => fmt(addDays('2024-01-01', i), lang, { weekday: 'short' })) // 2024-01-01 is a Monday

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <Card className="!p-3 md:!p-5">
        {/* Month header */}
        <div className="mb-4 flex items-center gap-2">
          <IconButton onClick={() => setMonth(shiftMonth(month, -1))} aria-label="prev"><Prev size={16} /></IconButton>
          <h1 className="min-w-0 flex-1 text-center text-xl font-semibold tracking-tight md:flex-none md:text-2xl">
            {fmt(month, lang, { month: 'long', year: 'numeric' })}
          </h1>
          <IconButton onClick={() => setMonth(shiftMonth(month, 1))} aria-label="next"><Next size={16} /></IconButton>
          <Button
            size="sm"
            variant="soft"
            className="md:ms-2"
            onClick={() => {
              setMonth(monthStart(today))
              setSel(today)
            }}
          >
            {t('thisMonth')}
          </Button>
        </div>

        {/* Week day names */}
        <div className="mb-1.5 grid grid-cols-7 gap-1 md:gap-2">
          {weekNames.map((n) => (
            <div key={n} className="text-center text-[11px] font-medium text-mute">{n}</div>
          ))}
        </div>

        {/* Days grid */}
        <div className="grid grid-cols-7 gap-1 md:gap-2">
          {days.map((d) => {
            const inMonth = d.slice(0, 7) === month.slice(0, 7)
            const list = (byDate[d] ?? []).sort((a, b) => a.sort - b.sort)
            const isSel = d === sel
            const isToday = d === today
            return (
              <button
                key={d}
                onClick={() => pick(d)}
                className={cx(
                  'flex min-h-[58px] flex-col items-stretch gap-1 rounded-xl border p-1.5 text-start transition md:min-h-[96px] md:rounded-2xl md:p-2',
                  isSel ? 'border-ink bg-card shadow-md ring-1 ring-ink' : 'border-line bg-soft/40 hover:border-ink2/30 hover:bg-card',
                  !inMonth && 'opacity-40',
                )}
              >
                <span
                  className={cx(
                    'flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-semibold tabular',
                    isToday && 'bg-ink text-bg',
                  )}
                >
                  {Number(d.slice(-2))}
                </span>
                {/* Desktop: task titles. Phone: dots. */}
                <span className="hidden flex-col gap-0.5 md:flex">
                  {list.slice(0, 3).map((x) => (
                    <span
                      key={x.id}
                      dir="auto"
                      className={cx(
                        'truncate rounded-md bg-card px-1.5 py-0.5 text-[10.5px] leading-tight shadow-sm',
                        x.done && 'text-mute line-through',
                        x.priority === 1 && !x.done && 'border-s-2 border-danger',
                      )}
                    >
                      {x.time ? `${x.time} ` : ''}{x.title}
                    </span>
                  ))}
                  {list.length > 3 && <span className="px-1 text-[10px] text-mute">+{list.length - 3}</span>}
                </span>
                {list.length > 0 && (
                  <span className="flex flex-wrap gap-0.5 px-0.5 md:hidden">
                    {list.slice(0, 4).map((x) => (
                      <span key={x.id} className={cx('h-1.5 w-1.5 rounded-full', x.done ? 'bg-ok' : 'bg-accent')} />
                    ))}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </Card>

      {/* Selected day */}
      <div ref={panel} className="scroll-mt-20">
        <Card className="lg:sticky lg:top-24">
          <div className="mb-3">
            <div className="text-[12px] text-mute">{fmt(sel, lang, { weekday: 'long' })}</div>
            <h2 className="text-xl font-semibold tracking-tight">{fmt(sel, lang, { day: 'numeric', month: 'long', year: 'numeric' })}</h2>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault()
              const el = input.current
              if (!el?.value.trim()) return
              await addTask({ title: el.value.trim(), date: sel })
              el.value = ''
              el.focus()
            }}
            className="mb-3 flex items-center gap-2 rounded-2xl border border-line bg-soft/60 p-1.5 ps-3.5 focus-within:border-ink2/40"
          >
            <input
              ref={input}
              placeholder={`${t('addTask')}…`}
              enterKeyHint="done"
              className="h-9 flex-1 bg-transparent text-[15px] outline-none placeholder:text-mute"
            />
            <button type="submit" className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink text-bg" aria-label={t('add')}>
              <Plus size={17} />
            </button>
          </form>

          {selTasks.length ? <SortableTaskList tasks={selTasks} onOpen={setOpen} /> : <Empty>{t('noSchedule')}</Empty>}

          {hs.total > 0 && (
            <div className="mt-4 border-t border-line pt-3">
              <div className="mb-2 flex items-center justify-between text-[13px]">
                <span className="text-ink2">{t('habits')}</span>
                <span className="font-semibold tabular">{hs.done}/{hs.total}</span>
              </div>
              <Bar value={hs.done / hs.total} />
            </div>
          )}
        </Card>
      </div>
      <TaskSheet task={open} onClose={() => setOpen(null)} />
    </div>
  )
}
