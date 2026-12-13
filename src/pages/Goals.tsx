import { CalendarDays, Plus, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { TaskRow, TaskSheet } from '@/components/Tasks'
import { Badge, Bar, Button, Card, CheckCircle, Chip, cx, Empty, Field, IconButton, PageTitle, Segmented, Sheet } from '@/components/ui'
import { addTask, catColor } from '@/lib/actions'
import { diffDays, fmt, todayISO } from '@/lib/dates'
import { useGoals, useHabits, useMilestones, useTasks } from '@/lib/hooks'
import { CATEGORIES, useI18n, type Key } from '@/lib/i18n'
import { patch, remove, save, uid } from '@/lib/store'
import type { Goal, Horizon, Milestone, Task } from '@/lib/types'

const HORIZONS: Horizon[] = ['year', 'quarter', 'month', 'week', 'project']

/** Auto progress = done milestones + done tasks over their total. */
export function goalProgress(g: Goal, ms: Milestone[], tasks: Task[]) {
  if (g.status === 'done') return 1
  if (g.progress_mode === 'manual') return (g.progress ?? 0) / 100
  const m = ms.filter((x) => x.goal_id === g.id)
  const tk = tasks.filter((x) => x.goal_id === g.id)
  const total = m.length + tk.length
  return total ? (m.filter((x) => x.done).length + tk.filter((x) => x.done).length) / total : 0
}

export default function Goals() {
  const { t, lang } = useI18n()
  const goals = useGoals()
  const ms = useMilestones()
  const tasks = useTasks()
  const [tab, setTab] = useState<'active' | 'done' | 'all'>('active')
  const [hz, setHz] = useState<Horizon | 'all'>('all')
  const [open, setOpen] = useState<{ open: boolean; g: Goal | null }>({ open: false, g: null })
  const today = todayISO()

  const list = goals
    .filter((g) => (tab === 'all' ? true : tab === 'active' ? g.status === 'active' || g.status === 'paused' : g.status === 'done'))
    .filter((g) => hz === 'all' || g.horizon === hz)
    .sort((a, b) => a.priority - b.priority || (a.target_date ?? '9').localeCompare(b.target_date ?? '9'))

  return (
    <div>
      <PageTitle
        title={t('goals')}
        right={<Button onClick={() => setOpen({ open: true, g: null })}><Plus size={16} />{t('newGoal')}</Button>}
      />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'active', label: t('activeGoals') },
            { value: 'done', label: t('doneGoals') },
            { value: 'all', label: t('all') },
          ]}
        />
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          <Chip active={hz === 'all'} onClick={() => setHz('all')}>{t('all')}</Chip>
          {HORIZONS.map((h) => <Chip key={h} active={hz === h} onClick={() => setHz(h)}>{t(h as Key)}</Chip>)}
        </div>
      </div>

      {list.length === 0 && <Empty>{t('noGoals')}</Empty>}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {list.map((g) => {
          const p = goalProgress(g, ms, tasks)
          const m = ms.filter((x) => x.goal_id === g.id)
          const left = g.target_date ? diffDays(g.target_date, today) : null
          return (
            <Card key={g.id} onClick={() => setOpen({ open: true, g })} className={cx(g.status === 'paused' && 'opacity-60')}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="mb-1.5 flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full" style={{ background: catColor(g.category) }} />
                    <span className="text-[11.5px] text-mute">{t(`cat_${g.category}` as Key)} · {t(g.horizon as Key)}</span>
                  </div>
                  <h3 className="text-[16px] font-semibold leading-snug">{g.title}</h3>
                </div>
                <span className="text-xl font-semibold tabular">{Math.round(p * 100)}%</span>
              </div>
              <Bar value={p} className="mt-4" color={catColor(g.category)} />
              <div className="mt-3 flex items-center justify-between text-[11.5px] text-mute">
                <span>{m.filter((x) => x.done).length}/{m.length} {t('milestones')}</span>
                {g.status === 'done' ? (
                  <Badge tone="ok">{t('goalStatus_done')}</Badge>
                ) : left !== null ? (
                  <span className={cx('inline-flex items-center gap-1', left < 0 && 'text-danger')}>
                    <CalendarDays size={12} />
                    {left >= 0 ? `${left} ${t('daysLeft')}` : `${-left} ${t('overdueBy')}`}
                    <span className="text-mute/70">· {fmt(g.target_date!, lang, { day: 'numeric', month: 'short' })}</span>
                  </span>
                ) : null}
              </div>
            </Card>
          )
        })}
      </div>
      <GoalSheet open={open.open} goal={open.g} onClose={() => setOpen({ open: false, g: null })} />
    </div>
  )
}

const blank = (): Goal => ({
  id: '', title: '', description: null, category: 'personal', horizon: 'quarter', start_date: todayISO(),
  target_date: null, priority: 2, status: 'active', progress_mode: 'auto', progress: 0, habit_ids: [], notes: null, sort: 0,
})

function GoalSheet({ open, goal, onClose }: { open: boolean; goal: Goal | null; onClose: () => void }) {
  const { t } = useI18n()
  const habits = useHabits().filter((h) => h.active)
  const ms = useMilestones()
  const tasks = useTasks()
  const [f, setF] = useState<Goal>(goal ?? blank())
  const [newMs, setNewMs] = useState('')
  const [newTask, setNewTask] = useState('')
  const [openTask, setOpenTask] = useState<Task | null>(null)
  useEffect(() => {
    if (open) setF(goal ?? { ...blank(), id: uid() })
  }, [open, goal])
  const set = (p: Partial<Goal>) => setF((x) => ({ ...x, ...p }))
  const myMs = ms.filter((m) => m.goal_id === f.id).sort((a, b) => a.sort - b.sort)
  const myTasks = tasks.filter((x) => x.goal_id === f.id)
  const p = goalProgress(f, myMs, myTasks)

  // Milestones/tasks need the goal to exist: save it implicitly first.
  const ensureSaved = async () => {
    if (!f.title.trim()) set({ title: '…' })
    await save<Goal>('goals', { ...f, title: f.title.trim() || '…' })
  }

  const submit = async () => {
    if (!f.title.trim()) return
    await save<Goal>('goals', { ...f, title: f.title.trim() })
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={goal ? t('editGoal') : t('newGoal')}
      footer={
        <div className="flex gap-2">
          {goal && (
            <IconButton className="text-danger" aria-label={t('delete')} onClick={async () => {
              if (confirm(t('confirmDelete'))) {
                await remove('goals', f.id)
                onClose()
              }
            }}>
              <Trash2 size={18} />
            </IconButton>
          )}
          <Button className="ms-auto" onClick={submit} disabled={!f.title.trim()}>{t('save')}</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label={t('title')}>
          <input className="field" value={f.title} onChange={(e) => set({ title: e.target.value })} autoFocus={!goal} />
        </Field>
        <Field label={t('category')}>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <Chip key={c} active={f.category === c} onClick={() => set({ category: c })}>{t(`cat_${c}` as Key)}</Chip>
            ))}
          </div>
        </Field>
        <Field label={t('horizon')}>
          <Segmented value={f.horizon} onChange={(horizon) => set({ horizon })} options={HORIZONS.map((h) => ({ value: h, label: t(h as Key) }))} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('startDate')}>
            <input type="date" className="field" value={f.start_date} onChange={(e) => set({ start_date: e.target.value })} />
          </Field>
          <Field label={t('targetDate')}>
            <input type="date" className="field" value={f.target_date ?? ''} onChange={(e) => set({ target_date: e.target.value || null })} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('priority')}>
            <select className="field" value={f.priority} onChange={(e) => set({ priority: Number(e.target.value) })}>
              <option value={1}>{t('high')}</option>
              <option value={2}>{t('normal')}</option>
              <option value={3}>{t('low')}</option>
            </select>
          </Field>
          <Field label={t('status')}>
            <select className="field" value={f.status} onChange={(e) => set({ status: e.target.value as Goal['status'] })}>
              {(['active', 'paused', 'done', 'dropped'] as const).map((s) => <option key={s} value={s}>{t(`goalStatus_${s}` as Key)}</option>)}
            </select>
          </Field>
        </div>
        <Field label={`${t('progress')} · ${Math.round(p * 100)}%`}>
          <Segmented
            value={f.progress_mode}
            onChange={(progress_mode) => set({ progress_mode })}
            options={[{ value: 'auto', label: t('auto') }, { value: 'manual', label: t('manual') }]}
          />
          {f.progress_mode === 'manual' ? (
            <input type="range" min={0} max={100} step={5} value={f.progress} onChange={(e) => set({ progress: Number(e.target.value) })} className="mt-3 w-full accent-[var(--accent)]" />
          ) : (
            <Bar value={p} className="mt-3" />
          )}
        </Field>

        {/* Milestones */}
        <div>
          <div className="label">{t('milestones')}</div>
          <div className="-mx-1">
            {myMs.map((m) => (
              <div key={m.id} className="flex items-center gap-3 rounded-xl px-1 py-1.5">
                <CheckCircle size={22} checked={m.done} onClick={() => patch('milestones', m.id, { done: !m.done })} />
                <span className={cx('flex-1 text-sm', m.done && 'text-mute line-through')}>{m.title}</span>
                <IconButton className="h-7 w-7 text-mute" onClick={() => remove('milestones', m.id)} aria-label={t('delete')}><X size={14} /></IconButton>
              </div>
            ))}
          </div>
          <form
            className="mt-1 flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault()
              if (!newMs.trim()) return
              await ensureSaved()
              await save<Milestone>('milestones', { id: uid(), goal_id: f.id, title: newMs.trim(), done: false, due_date: null, sort: myMs.length })
              setNewMs('')
            }}
          >
            <input className="field" value={newMs} onChange={(e) => setNewMs(e.target.value)} placeholder={`+ ${t('addMilestone')}`} />
            {newMs && <Button type="submit" size="sm" className="h-auto">{t('add')}</Button>}
          </form>
        </div>

        {/* Linked tasks */}
        <div>
          <div className="label">{t('linkedTasks')}</div>
          <div className="-mx-1">{myTasks.map((x) => <TaskRow key={x.id} task={x} onOpen={setOpenTask} showDate />)}</div>
          <form
            className="mt-1 flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault()
              if (!newTask.trim()) return
              await ensureSaved()
              await addTask({ title: newTask.trim(), goal_id: f.id, date: null })
              setNewTask('')
            }}
          >
            <input className="field" value={newTask} onChange={(e) => setNewTask(e.target.value)} placeholder={`+ ${t('addTask')}`} />
            {newTask && <Button type="submit" size="sm" className="h-auto">{t('add')}</Button>}
          </form>
        </div>

        {/* Linked habits */}
        {habits.length > 0 && (
          <Field label={t('linkedHabits')}>
            <div className="flex flex-wrap gap-1.5">
              {habits.map((h) => (
                <Chip
                  key={h.id}
                  active={f.habit_ids.includes(h.id)}
                  onClick={() => set({ habit_ids: f.habit_ids.includes(h.id) ? f.habit_ids.filter((x) => x !== h.id) : [...f.habit_ids, h.id] })}
                >
                  {h.icon} {h.name}
                </Chip>
              ))}
            </div>
          </Field>
        )}

        <Field label={t('notes')}>
          <textarea rows={3} className="field resize-none" value={f.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
        </Field>
      </div>
      <TaskSheet task={openTask} onClose={() => setOpenTask(null)} />
    </Sheet>
  )
}
