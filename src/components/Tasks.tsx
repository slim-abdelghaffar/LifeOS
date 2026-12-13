import { closestCenter, DndContext, PointerSensor, TouchSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { arrayMove, SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { CalendarClock, GripVertical, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { postponeTask, timeSort, toggleTask } from '@/lib/actions'
import { fmt, todayISO } from '@/lib/dates'
import { useGoals } from '@/lib/hooks'
import { useI18n } from '@/lib/i18n'
import { patch, remove } from '@/lib/store'
import type { Task } from '@/lib/types'
import { Button, CheckCircle, cx, Field, IconButton, Segmented, Sheet } from './ui'

const PRIO_DOT = { 1: 'bg-danger', 2: 'bg-transparent', 3: 'bg-transparent' } as const

export function TaskRow({ task, onOpen, showDate, dragHandle }: {
  task: Task; onOpen: (t: Task) => void; showDate?: boolean; dragHandle?: React.ReactNode
}) {
  const { t, lang } = useI18n()
  const overdue = !task.done && task.date && task.date < todayISO()
  return (
    <div
      onClick={() => onOpen(task)}
      className="group flex cursor-pointer items-center gap-3 rounded-2xl px-1 py-2 transition hover:bg-soft/70"
    >
      <CheckCircle checked={task.done} onClick={() => toggleTask(task)} label={task.title} />
      <div className="w-11 shrink-0 text-[12px] font-medium tabular text-mute">{task.time ?? ''}</div>
      <div className="min-w-0 flex-1">
        <div className={cx('flex items-center gap-1.5 text-[14.5px] leading-snug', task.done && 'text-mute line-through decoration-mute/50')}>
          <span className={cx('h-1.5 w-1.5 shrink-0 rounded-full', PRIO_DOT[task.priority])} />
          <span className="truncate" dir="auto">{task.title}</span>
        </div>
        {(task.notes || showDate || overdue) && (
          <div className="mt-0.5 flex items-center gap-2 truncate text-[11.5px] text-mute">
            {(showDate || overdue) && task.date && (
              <span className={cx(overdue && 'text-danger')}>{fmt(task.date, lang, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
            )}
            {task.notes && <span className="truncate">{task.notes}</span>}
          </div>
        )}
      </div>
      {!task.done && (
        <IconButton
          onClick={(e) => {
            e.stopPropagation()
            void postponeTask(task)
          }}
          className="h-8 w-8 opacity-60 md:opacity-0 md:group-hover:opacity-100"
          title={t('postpone')}
          aria-label={t('postpone')}
        >
          <CalendarClock size={15} />
        </IconButton>
      )}
      {dragHandle}
    </div>
  )
}

function SortableRow({ task, onOpen }: { task: Task; onOpen: (t: Task) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cx(isDragging && 'relative z-10 rounded-2xl bg-card shadow-lg')}
    >
      <TaskRow
        task={task}
        onOpen={onOpen}
        dragHandle={
          <span
            {...attributes}
            {...listeners}
            onClick={(e) => e.stopPropagation()}
            className="flex h-8 w-6 shrink-0 cursor-grab touch-none items-center justify-center text-mute/60 active:cursor-grabbing"
          >
            <GripVertical size={15} />
          </span>
        }
      />
    </div>
  )
}

/** Ordered by `sort`; drag to reorder (mouse, or long-press on touch). */
export function SortableTaskList({ tasks, onOpen }: { tasks: Task[]; onOpen: (t: Task) => void }) {
  const sorted = [...tasks].sort((a, b) => Number(a.done) - Number(b.done) || a.sort - b.sort)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }),
  )
  const onEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return
    const from = sorted.findIndex((x) => x.id === e.active.id)
    const to = sorted.findIndex((x) => x.id === e.over!.id)
    const next = arrayMove(sorted, from, to)
    const prev = next[to - 1]?.sort
    const after = next[to + 1]?.sort
    const sort = prev === undefined ? (after ?? 0) - 10 : after === undefined ? prev + 10 : (prev + after) / 2
    void patch('tasks', String(e.active.id), { sort })
  }
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onEnd}>
      <SortableContext items={sorted.map((x) => x.id)} strategy={verticalListSortingStrategy}>
        <div className="-mx-1">{sorted.map((task) => <SortableRow key={task.id} task={task} onOpen={onOpen} />)}</div>
      </SortableContext>
    </DndContext>
  )
}

export function TaskSheet({ task, onClose }: { task: Task | null; onClose: () => void }) {
  const { t } = useI18n()
  const goals = useGoals().filter((g) => g.status === 'active')
  const [f, setF] = useState<Task | null>(task)
  useEffect(() => {
    setF(task)
  }, [task])
  if (!f) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>
  const set = (p: Partial<Task>) => setF({ ...f, ...p })

  const saveIt = async () => {
    if (!f.title.trim()) return
    const timeChanged = f.time !== task?.time
    await patch('tasks', f.id, {
      title: f.title.trim(), notes: f.notes || null, date: f.date || null, time: f.time || null,
      duration_min: f.duration_min || null, priority: f.priority, goal_id: f.goal_id || null,
      ...(timeChanged ? { sort: timeSort(f.time) } : {}),
      // only sent when changed, so older databases without the column keep syncing
      ...((f.remind_min ?? null) !== (task?.remind_min ?? null) ? { remind_min: f.remind_min ?? null } : {}),
    })
    onClose()
  }

  return (
    <Sheet
      open={!!task}
      onClose={onClose}
      title={t('editTask')}
      footer={
        <div className="flex items-center gap-2">
          <IconButton
            onClick={async () => {
              if (confirm(t('confirmDelete'))) {
                await remove('tasks', f.id)
                onClose()
              }
            }}
            className="text-danger"
            aria-label={t('delete')}
          >
            <Trash2 size={18} />
          </IconButton>
          {!f.done && (
            <Button variant="soft" onClick={async () => { await postponeTask(f); onClose() }}>
              <CalendarClock size={15} /> {t('postpone')}
            </Button>
          )}
          <Button className="ms-auto" onClick={saveIt}>{t('save')}</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label={t('title')}>
          <input className="field" value={f.title} onChange={(e) => set({ title: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('date')}>
            <input type="date" className="field" value={f.date ?? ''} onChange={(e) => set({ date: e.target.value || null })} />
          </Field>
          <Field label={t('time')}>
            <input type="time" className="field" value={f.time ?? ''} onChange={(e) => set({ time: e.target.value || null })} />
          </Field>
        </div>
        {f.time ? (
          <Field label={`🔔 ${t('reminder')}`}>
            <select
              className="field"
              value={f.remind_min === null || f.remind_min === undefined ? '' : String(f.remind_min)}
              onChange={(e) => set({ remind_min: e.target.value === '' ? null : Number(e.target.value) })}
            >
              <option value="">{t('remindDefault')}</option>
              <option value="0">{t('remindAtTime')}</option>
              {[5, 10, 15, 30, 60, 120].map((m) => <option key={m} value={m}>{m} {t('minBefore')}</option>)}
              <option value="-1">{t('remindNone')}</option>
            </select>
          </Field>
        ) : (
          <p className="-mt-2 text-xs text-mute">🔔 {t('needsTime')}</p>
        )}
        <Field label={t('priority')}>
          <Segmented
            value={String(f.priority) as '1' | '2' | '3'}
            onChange={(v) => set({ priority: Number(v) as 1 | 2 | 3 })}
            options={[
              { value: '1', label: t('high') },
              { value: '2', label: t('normal') },
              { value: '3', label: t('low') },
            ]}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('duration')}>
            <input type="number" min={0} className="field" value={f.duration_min ?? ''} onChange={(e) => set({ duration_min: Number(e.target.value) || null })} />
          </Field>
          <Field label={t('goals')}>
            <select className="field" value={f.goal_id ?? ''} onChange={(e) => set({ goal_id: e.target.value || null })}>
              <option value="">—</option>
              {goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
            </select>
          </Field>
        </div>
        <Field label={t('notes')}>
          <textarea rows={3} className="field resize-none" value={f.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
        </Field>
      </div>
    </Sheet>
  )
}
