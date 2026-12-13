import {
  DndContext, DragOverlay, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors,
  type DragEndEvent, type DragStartEvent,
} from '@dnd-kit/core'
import { ArrowLeft, ArrowRight, GripVertical, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { TaskRow, TaskSheet } from '@/components/Tasks'
import { Bar, Button, Card, cx, Empty, IconButton } from '@/components/ui'
import { addTask } from '@/lib/actions'
import { addDays, fmt, fromISO, startOfWeek, todayISO, toISO } from '@/lib/dates'
import { dayHabitStats } from '@/lib/habits'
import { useHabits, useLogs, useTasks } from '@/lib/hooks'
import { useI18n } from '@/lib/i18n'
import { patch } from '@/lib/store'
import type { Task } from '@/lib/types'

const monthStart = (iso: string) => `${iso.slice(0, 7)}-01`
const shiftMonth = (iso: string, n: number) => {
  const d = fromISO(monthStart(iso))
  d.setMonth(d.getMonth() + n)
  return toISO(d)
}

/**
 * Month view.
 *  - Tap any date, then type that day's tasks.
 *  - Drag a task (from a cell on desktop, or from the day list with a long press on the phone)
 *    and drop it on another date to move it.
 */
export default function Calendar() {
  const { t, lang, dir } = useI18n()
  const today = todayISO()
  const [month, setMonth] = useState(monthStart(today))
  const [sel, setSel] = useState(today)
  const [open, setOpen] = useState<Task | null>(null)
  const [dragging, setDragging] = useState<Task | null>(null)
  const [flash, setFlash] = useState<string | null>(null)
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
  const selTasks = (byDate[sel] ?? []).sort((a, b) => Number(a.done) - Number(b.done) || a.sort - b.sort)
  const hs = dayHabitStats(habits, sel, idx)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  )

  const pick = (d: string) => {
    setSel(d)
    if (d.slice(0, 7) !== month.slice(0, 7)) setMonth(monthStart(d))
    if (window.innerWidth < 1024) setTimeout(() => panel.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
    setTimeout(() => input.current?.focus({ preventScroll: true }), 350)
  }

  useEffect(() => {
    if (window.innerWidth >= 1024) input.current?.focus({ preventScroll: true })
  }, [])

  const onDragStart = (e: DragStartEvent) => {
    setDragging(tasks.find((x) => x.id === e.active.id) ?? null)
    navigator.vibrate?.(10)
  }
  const onDragEnd = async (e: DragEndEvent) => {
    setDragging(null)
    const task = tasks.find((x) => x.id === e.active.id)
    const to = e.over?.id as string | undefined
    if (!task || !to || to === task.date) return
    await patch('tasks', task.id, { date: to })
    setFlash(to)
    setTimeout(() => setFlash(null), 900)
  }

  const Prev = dir === 'rtl' ? ArrowRight : ArrowLeft
  const Next = dir === 'rtl' ? ArrowLeft : ArrowRight
  const weekNames = Array.from({ length: 7 }, (_, i) => fmt(addDays('2024-01-01', i), lang, { weekday: 'short' })) // 2024-01-01 is a Monday

  return (
    <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <Card className="!p-3 md:!p-5">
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

          <div className="mb-1.5 grid grid-cols-7 gap-1 md:gap-2">
            {weekNames.map((n) => <div key={n} className="text-center text-[11px] font-medium text-mute">{n}</div>)}
          </div>

          <div className="grid grid-cols-7 gap-1 md:gap-2">
            {days.map((d) => (
              <DayCell
                key={d}
                date={d}
                tasks={(byDate[d] ?? []).sort((a, b) => a.sort - b.sort)}
                inMonth={d.slice(0, 7) === month.slice(0, 7)}
                selected={d === sel}
                isToday={d === today}
                flash={flash === d}
                onPick={() => pick(d)}
              />
            ))}
          </div>
        </Card>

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
              <input ref={input} placeholder={`${t('addTask')}…`} enterKeyHint="done" className="h-9 flex-1 bg-transparent text-[15px] outline-none placeholder:text-mute" />
              <button type="submit" className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink text-bg" aria-label={t('add')}>
                <Plus size={17} />
              </button>
            </form>

            {selTasks.length ? (
              <div className="-mx-1">{selTasks.map((x) => <DraggableTaskRow key={x.id} task={x} onOpen={setOpen} />)}</div>
            ) : (
              <Empty>{t('noSchedule')}</Empty>
            )}
            {selTasks.length > 0 && <p className="mt-2 text-[11px] text-mute">{t('dragHint')}</p>}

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
      </div>

      <DragOverlay dropAnimation={null}>
        {dragging && (
          <div dir="auto" className="max-w-[220px] truncate rounded-xl bg-ink px-3 py-2 text-[13px] font-medium text-bg shadow-2xl">
            {dragging.title}
          </div>
        )}
      </DragOverlay>
      <TaskSheet task={open} onClose={() => setOpen(null)} />
    </DndContext>
  )
}

function DayCell({ date, tasks, inMonth, selected, isToday, flash, onPick }: {
  date: string; tasks: Task[]; inMonth: boolean; selected: boolean; isToday: boolean; flash: boolean; onPick: () => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: date })
  return (
    <div
      ref={setNodeRef}
      role="button"
      tabIndex={0}
      onClick={onPick}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onPick()}
      className={cx(
        'flex min-h-[58px] cursor-pointer flex-col items-stretch gap-1 rounded-xl border p-1.5 text-start transition md:min-h-[96px] md:rounded-2xl md:p-2',
        selected ? 'border-ink bg-card shadow-md ring-1 ring-ink' : 'border-line bg-soft/40 hover:border-ink2/30 hover:bg-card',
        isOver && 'scale-[1.04] border-accent bg-accent/10 ring-2 ring-accent',
        flash && 'border-ok bg-ok-soft',
        !inMonth && !isOver && 'opacity-40',
      )}
    >
      <span className={cx('flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-semibold tabular', isToday && 'bg-ink text-bg')}>
        {Number(date.slice(-2))}
      </span>
      <span className="hidden flex-col gap-0.5 md:flex">
        {tasks.slice(0, 3).map((x) => <TaskChip key={x.id} task={x} />)}
        {tasks.length > 3 && <span className="px-1 text-[10px] text-mute">+{tasks.length - 3}</span>}
      </span>
      {tasks.length > 0 && (
        <span className="flex flex-wrap gap-0.5 px-0.5 md:hidden">
          {tasks.slice(0, 4).map((x) => <span key={x.id} className={cx('h-1.5 w-1.5 rounded-full', x.done ? 'bg-ok' : 'bg-accent')} />)}
        </span>
      )}
    </div>
  )
}

/** Desktop: drag the chip itself to another date. */
function TaskChip({ task: x }: { task: Task }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: x.id })
  return (
    <span
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      dir="auto"
      className={cx(
        'cursor-grab touch-none truncate rounded-md bg-card px-1.5 py-0.5 text-[10.5px] leading-tight shadow-sm active:cursor-grabbing',
        x.done && 'text-mute line-through',
        x.priority === 1 && !x.done && 'border-s-2 border-danger',
        isDragging && 'opacity-30',
      )}
    >
      {x.time ? `${x.time} ` : ''}{x.title}
    </span>
  )
}

/** Day list: drag with the handle (long press on touch) onto a date in the grid. */
function DraggableTaskRow({ task, onOpen }: { task: Task; onOpen: (t: Task) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id })
  return (
    <div ref={setNodeRef} className={cx(isDragging && 'opacity-30')}>
      <TaskRow
        task={task}
        onOpen={onOpen}
        dragHandle={
          <span
            {...attributes}
            {...listeners}
            onClick={(e) => e.stopPropagation()}
            className="flex h-9 w-7 shrink-0 cursor-grab touch-none items-center justify-center text-mute/70 active:cursor-grabbing"
          >
            <GripVertical size={16} />
          </span>
        }
      />
    </div>
  )
}
