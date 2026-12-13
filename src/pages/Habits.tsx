import { Flame, Plus } from 'lucide-react'
import { useState } from 'react'
import { HabitDetailSheet, HabitFormSheet } from '@/components/Habits'
import { Button, Card, Chip, cx, Empty, PageTitle, Ring } from '@/components/ui'
import { catColor, toggleHabit } from '@/lib/actions'
import { addDays, fmt, todayISO } from '@/lib/dates'
import { isDone, isScheduled, logId, streak, successRate, weekCount } from '@/lib/habits'
import { useHabits, useLogs } from '@/lib/hooks'
import { CATEGORIES, useI18n } from '@/lib/i18n'
import type { Habit } from '@/lib/types'

export default function Habits() {
  const { t, lang } = useI18n()
  const today = todayISO()
  const all = useHabits()
  const idx = useLogs(addDays(today, -400), today)
  const [cat, setCat] = useState<string>('all')
  const [detail, setDetail] = useState<Habit | null>(null)
  const [form, setForm] = useState<{ open: boolean; h: Habit | null }>({ open: false, h: null })

  const usedCats = CATEGORIES.filter((c) => all.some((h) => h.category === c))
  const list = all.filter((h) => cat === 'all' || h.category === cat)
  const active = list.filter((h) => h.active)
  const paused = list.filter((h) => !h.active)
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))

  // Overall 30-day consistency (scheduled days only)
  const rates = active.map((h) => successRate(h, today, idx)).filter((r): r is number => r !== null)
  const avg = rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : 0

  const Row = ({ h }: { h: Habit }) => {
    const s = streak(h, today, idx)
    const r = successRate(h, today, idx)
    return (
      <Card onClick={() => setDetail(h)} className="!p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl" style={{ background: `${catColor(h.category)}1a` }}>
            {h.icon}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-medium">{h.name}</div>
            <div className="mt-0.5 flex items-center gap-2 text-[11.5px] text-mute">
              <span>{t(`cat_${h.category}` as never)}</span>
              {h.kind !== 'check' && <span>· {h.target} {h.unit}</span>}
              {h.frequency === 'weekly' && <span>· {weekCount(h, today, idx)}/{h.weekly_target} {t('thisWeek')}</span>}
              {s > 0 && <span className="inline-flex items-center gap-0.5 text-accent"><Flame size={11} />{s}</span>}
            </div>
          </div>
          <Ring value={r ?? 0} size={40} stroke={3} color={catColor(h.category)}>
            {r === null ? '—' : Math.round(r * 100)}
          </Ring>
        </div>
        {/* last 7 days — tap to fix a past day */}
        <div className="mt-3 grid grid-cols-7 gap-1.5" onClick={(e) => e.stopPropagation()}>
          {last7.map((d) => {
            const done = isDone(h, idx.get(logId(h.id, d)))
            const sched = isScheduled(h, d) || h.frequency === 'weekly'
            return (
              <button
                key={d}
                onClick={() => toggleHabit(h, d)}
                disabled={!h.active}
                className={cx(
                  'flex h-9 flex-col items-center justify-center rounded-xl text-[10px] transition',
                  done ? 'text-white' : sched ? 'bg-soft text-mute' : 'bg-transparent text-mute/50',
                  d === today && !done && 'ring-1 ring-ink/20',
                )}
                style={done ? { background: catColor(h.category) } : undefined}
              >
                <span>{fmt(d, lang, { weekday: 'narrow' })}</span>
                <span className="font-semibold tabular">{Number(d.slice(-2))}</span>
              </button>
            )
          })}
        </div>
      </Card>
    )
  }

  return (
    <div>
      <PageTitle
        title={t('habits')}
        sub={`${t('successRate')}: ${Math.round(avg * 100)}%`}
        right={<Button onClick={() => setForm({ open: true, h: null })}><Plus size={16} />{t('newHabit')}</Button>}
      />
      <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4">
        <Chip active={cat === 'all'} onClick={() => setCat('all')}>{t('all')}</Chip>
        {usedCats.map((c) => (
          <Chip key={c} active={cat === c} onClick={() => setCat(c)}>{t(`cat_${c}` as never)}</Chip>
        ))}
      </div>
      {active.length === 0 && <Empty>{t('noHabits')}</Empty>}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {active.map((h) => <Row key={h.id} h={h} />)}
      </div>
      {paused.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 text-sm font-semibold text-mute">{t('paused')}</h2>
          <div className="grid gap-3 opacity-60 md:grid-cols-2 xl:grid-cols-3">
            {paused.map((h) => <Row key={h.id} h={h} />)}
          </div>
        </>
      )}
      <HabitDetailSheet
        habit={detail ? all.find((h) => h.id === detail.id) ?? null : null}
        idx={idx}
        onClose={() => setDetail(null)}
        onEdit={(h) => {
          setDetail(null)
          setForm({ open: true, h })
        }}
      />
      <HabitFormSheet open={form.open} habit={form.h} onClose={() => setForm({ open: false, h: null })} />
    </div>
  )
}
