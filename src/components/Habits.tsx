import { Flame, Minus, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { catColor, stepHabit, toggleHabit } from '@/lib/actions'
import { addDays, fmt, startOfWeek, todayISO } from '@/lib/dates'
import { bestStreak, isDone, isScheduled, logId, streak, successRate, weekCount, type LogIndex } from '@/lib/habits'
import { CATEGORIES, useI18n } from '@/lib/i18n'
import { patch, remove, save, uid } from '@/lib/store'
import type { Habit } from '@/lib/types'
import { Button, CheckCircle, Chip, cx, Field, IconButton, Segmented, Sheet } from './ui'

export function habitProgressLabel(h: Habit, value: number) {
  return `${value}/${h.target}${h.unit ? ` ${h.unit}` : ''}`
}

/** One-tap habit line. Count/duration habits get a small stepper. */
export function HabitRow({ habit: h, date, idx, onOpen }: { habit: Habit; date: string; idx: LogIndex; onOpen?: (h: Habit) => void }) {
  const { t } = useI18n()
  const log = idx.get(logId(h.id, date))
  const done = isDone(h, log)
  const s = streak(h, date, idx)
  const step = h.kind === 'duration' ? 5 : 1
  return (
    <div
      onClick={() => onOpen?.(h)}
      className={cx('flex items-center gap-3 rounded-2xl px-1 py-2 transition', onOpen && 'cursor-pointer hover:bg-soft/70')}
    >
      <CheckCircle checked={done} onClick={() => toggleHabit(h, date)} label={h.name} />
      <span className="text-base leading-none">{h.icon}</span>
      <div className="min-w-0 flex-1">
        <div className={cx('truncate text-[14.5px]', done && 'text-mute')}>{h.name}</div>
        <div className="mt-0.5 flex items-center gap-2 text-[11.5px] text-mute">
          {h.kind !== 'check' && <span className="tabular">{habitProgressLabel(h, log?.value ?? 0)}</span>}
          {h.frequency === 'weekly' && (
            <span className="tabular">{weekCount(h, date, idx)}/{h.weekly_target} {t('thisWeek')}</span>
          )}
          {s > 1 && (
            <span className="inline-flex items-center gap-0.5 text-accent">
              <Flame size={11} /> {s}
            </span>
          )}
        </div>
      </div>
      {h.kind !== 'check' && (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <IconButton className="h-8 w-8 border border-line" onClick={() => stepHabit(h, date, -step)} aria-label="-">
            <Minus size={14} />
          </IconButton>
          <IconButton className="h-8 w-8 border border-line" onClick={() => stepHabit(h, date, step)} aria-label="+">
            <Plus size={14} />
          </IconButton>
        </div>
      )}
    </div>
  )
}

const EMOJIS = ['✅', '🌅', '☀️', '🌙', '📿', '📖', '🤲', '💧', '🚶', '🏋️', '🧘', '📚', '🇬🇧', '🇫🇷', '🧴', '💈', '⏰', '🛌', '🥗', '💰', '💻', '✍️', '🎯', '📵']

const blank = (): Habit => ({
  id: '', name: '', description: null, category: 'general', icon: '✅', color: null, kind: 'check', target: 1,
  unit: null, frequency: 'daily', days: [1, 2, 3, 4, 5], weekly_target: 3, reminder_time: null, difficulty: 2,
  start_date: todayISO(), active: true, sort: Date.now() / 1e10,
})

export function HabitFormSheet({ habit, open, onClose }: { habit: Habit | null; open: boolean; onClose: () => void }) {
  const { t, lang } = useI18n()
  const [f, setF] = useState<Habit>(habit ?? blank())
  useEffect(() => {
    if (open) setF(habit ?? blank())
  }, [open, habit])
  const set = (p: Partial<Habit>) => setF((x) => ({ ...x, ...p }))
  const dayNames = Array.from({ length: 7 }, (_, i) => fmt(addDays('2024-01-07', i), lang, { weekday: 'narrow' })) // 2024-01-07 is a Sunday

  const submit = async () => {
    if (!f.name.trim()) return
    await save<Habit>('habits', {
      ...f,
      id: f.id || uid(),
      name: f.name.trim(),
      target: f.kind === 'check' ? 1 : Math.max(1, Number(f.target) || 1),
    })
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={habit ? t('editHabit') : t('newHabit')}
      footer={
        <div className="flex gap-2">
          {habit && (
            <IconButton
              className="text-danger"
              aria-label={t('delete')}
              onClick={async () => {
                if (confirm(t('confirmDelete'))) {
                  await remove('habits', habit.id)
                  onClose()
                }
              }}
            >
              <Trash2 size={18} />
            </IconButton>
          )}
          <Button className="ms-auto" onClick={submit} disabled={!f.name.trim()}>{t('save')}</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label={t('name')}>
          <input className="field" value={f.name} onChange={(e) => set({ name: e.target.value })} autoFocus={!habit} />
        </Field>
        <Field label={t('icon')}>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
            {EMOJIS.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => set({ icon: e })}
                className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border text-lg', f.icon === e ? 'border-ink bg-soft' : 'border-line')}
              >
                {e}
              </button>
            ))}
          </div>
        </Field>
        <Field label={t('category')}>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <Chip key={c} active={f.category === c} onClick={() => set({ category: c })}>
                <span className="me-1 inline-block h-2 w-2 rounded-full" style={{ background: catColor(c) }} />
                {t(`cat_${c}` as never)}
              </Chip>
            ))}
          </div>
        </Field>
        <Field label={t('type')}>
          <Segmented
            value={f.kind}
            onChange={(kind) => set({ kind, unit: kind === 'duration' ? f.unit || (lang === 'ar' ? 'دقيقة' : 'min') : f.unit, target: kind === 'check' ? 1 : Math.max(f.target, kind === 'duration' ? 10 : 1) })}
            options={[
              { value: 'check', label: t('yesNo') },
              { value: 'count', label: t('count') },
              { value: 'duration', label: t('durationKind') },
            ]}
          />
        </Field>
        {f.kind !== 'check' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('target')}>
              <input type="number" min={1} className="field" value={f.target} onChange={(e) => set({ target: Number(e.target.value) })} />
            </Field>
            <Field label={t('unit')}>
              <input className="field" value={f.unit ?? ''} onChange={(e) => set({ unit: e.target.value })} />
            </Field>
          </div>
        )}
        <Field label={t('frequency')}>
          <Segmented
            value={f.frequency}
            onChange={(frequency) => set({ frequency })}
            options={[
              { value: 'daily', label: t('daily') },
              { value: 'weekdays', label: t('weekdays') },
              { value: 'weekly', label: t('weekly') },
            ]}
          />
        </Field>
        {f.frequency === 'weekdays' && (
          <div className="flex gap-1.5">
            {dayNames.map((n, i) => (
              <button
                key={i}
                type="button"
                onClick={() => set({ days: f.days.includes(i) ? f.days.filter((d) => d !== i) : [...f.days, i] })}
                className={cx('h-10 flex-1 rounded-xl border text-sm font-medium', f.days.includes(i) ? 'border-ink bg-ink text-bg' : 'border-line')}
              >
                {n}
              </button>
            ))}
          </div>
        )}
        {f.frequency === 'weekly' && (
          <Field label={t('timesPerWeek')}>
            <input type="number" min={1} max={7} className="field" value={f.weekly_target} onChange={(e) => set({ weekly_target: Number(e.target.value) })} />
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('reminder')}>
            <input type="time" className="field" value={f.reminder_time ?? ''} onChange={(e) => set({ reminder_time: e.target.value || null })} />
          </Field>
          <Field label={t('startDate')}>
            <input type="date" className="field" value={f.start_date} onChange={(e) => set({ start_date: e.target.value })} />
          </Field>
        </div>
        <Field label={t('difficulty')}>
          <Segmented
            value={String(f.difficulty) as '1' | '2' | '3'}
            onChange={(v) => set({ difficulty: Number(v) })}
            options={[{ value: '1', label: '●' }, { value: '2', label: '●●' }, { value: '3', label: '●●●' }]}
          />
        </Field>
        <Field label={t('description')}>
          <textarea rows={2} className="field resize-none" value={f.description ?? ''} onChange={(e) => set({ description: e.target.value })} />
        </Field>
        {habit && (
          <label className="flex items-center justify-between rounded-xl border border-line px-3.5 py-3 text-sm">
            {f.active ? t('active') : t('paused')}
            <input type="checkbox" className="h-5 w-5 accent-[var(--ok)]" checked={f.active} onChange={(e) => set({ active: e.target.checked })} />
          </label>
        )}
      </div>
    </Sheet>
  )
}

/** Heatmap of the last 16 weeks (GitHub style, Monday first). */
export function Heatmap({ habit: h, idx }: { habit: Habit; idx: LogIndex }) {
  const today = todayISO()
  const start = addDays(startOfWeek(today), -7 * 15)
  const weeks = Array.from({ length: 16 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)))
  const color = catColor(h.category)
  return (
    <div className="flex gap-[3px]" dir="ltr">
      {weeks.map((wk, i) => (
        <div key={i} className="flex flex-1 flex-col gap-[3px]">
          {wk.map((d) => {
            const log = idx.get(logId(h.id, d))
            const done = isDone(h, log)
            const partial = !done && log && log.value > 0 && h.kind !== 'check' ? log.value / h.target : 0
            const future = d > today
            const off = !future && !isScheduled(h, d) && h.frequency !== 'weekly'
            return (
              <div
                key={d}
                title={d}
                className={cx('aspect-square w-full rounded-[3px]', future ? 'bg-transparent' : off ? 'bg-line/40' : 'bg-line')}
                style={done ? { background: color } : partial ? { background: color, opacity: 0.25 + partial * 0.5 } : undefined}
              />
            )
          })}
        </div>
      ))}
    </div>
  )
}

export function HabitStats({ habit: h, idx }: { habit: Habit; idx: LogIndex }) {
  const { t } = useI18n()
  const today = todayISO()
  const s = streak(h, today, idx)
  const b = bestStreak(h, today, idx)
  const r = successRate(h, today, idx)
  const unit = h.frequency === 'weekly' ? t('weeks') : t('days')
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        {[
          { l: t('streak'), v: `${s}`, u: unit },
          { l: t('best'), v: `${b}`, u: unit },
          { l: t('successRate'), v: r === null ? '—' : `${Math.round(r * 100)}%`, u: '' },
        ].map((x) => (
          <div key={x.l} className="rounded-2xl bg-soft/70 px-3 py-2.5">
            <div className="text-[11px] text-mute">{x.l}</div>
            <div className="mt-0.5 text-lg font-semibold tabular">{x.v} <span className="text-xs font-normal text-mute">{x.u}</span></div>
          </div>
        ))}
      </div>
      {s === 0 && b > 0 && <p className="rounded-xl bg-ok-soft px-3 py-2 text-xs text-ok">{t('restart')}</p>}
    </div>
  )
}

export function HabitDetailSheet({ habit, idx, onClose, onEdit }: {
  habit: Habit | null; idx: LogIndex; onClose: () => void; onEdit: (h: Habit) => void
}) {
  const { t } = useI18n()
  if (!habit) return null
  return (
    <Sheet
      open
      onClose={onClose}
      title={<span className="flex items-center gap-2"><span>{habit.icon}</span>{habit.name}</span>}
      footer={
        <div className="flex gap-2">
          <Button variant="soft" onClick={() => patch('habits', habit.id, { active: !habit.active })}>
            {habit.active ? t('paused') : t('active')}
          </Button>
          <Button className="ms-auto" onClick={() => onEdit(habit)}>{t('edit')}</Button>
        </div>
      }
    >
      <div className="space-y-5">
        {habit.description && <p className="text-sm text-ink2">{habit.description}</p>}
        <HabitStats habit={habit} idx={idx} />
        <div>
          <div className="label">{t('history')}</div>
          <Heatmap habit={habit} idx={idx} />
        </div>
      </div>
    </Sheet>
  )
}
