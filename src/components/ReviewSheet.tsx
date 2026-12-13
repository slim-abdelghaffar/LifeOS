import { useEffect, useState } from 'react'
import { addTask } from '@/lib/actions'
import { db } from '@/lib/db'
import { addDays } from '@/lib/dates'
import { useI18n } from '@/lib/i18n'
import { save } from '@/lib/store'
import type { Day } from '@/lib/types'
import { Button, cx, Field, Sheet } from './ui'

const MOODS = ['😞', '😕', '😐', '🙂', '😄']

/** 5-minute evening review: mood, energy, wins, gratitude, lesson, top 3 for tomorrow. */
export default function ReviewSheet({ open, date, onClose }: { open: boolean; date: string; onClose: () => void }) {
  const { t } = useI18n()
  const [f, setF] = useState<Day>({ id: date })
  const [top, setTop] = useState(['', '', ''])

  useEffect(() => {
    if (!open) return
    void db.days.get(date).then((d) => setF(d ?? { id: date }))
    setTop(['', '', ''])
  }, [open, date])

  const set = (p: Partial<Day>) => setF((x) => ({ ...x, ...p }))

  const submit = async () => {
    await save('days', { ...f, id: date, reviewed: true })
    const tomorrow = addDays(date, 1)
    for (const [i, title] of top.entries()) {
      if (title.trim()) await addTask({ title: title.trim(), date: tomorrow, priority: 1, sort: 1500 + i })
    }
    onClose()
  }

  const Scale = ({ value, onChange, icons }: { value?: number | null; onChange: (n: number) => void; icons?: string[] }) => (
    <div className="flex gap-1.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          className={cx(
            'h-11 flex-1 rounded-xl border text-lg transition',
            value === n ? 'border-ink bg-ink text-bg' : 'border-line hover:bg-soft',
          )}
        >
          {icons ? icons[n - 1] : <span className="text-sm font-semibold">{n}</span>}
        </button>
      ))}
    </div>
  )

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('eveningReview')}
      footer={<Button className="w-full" onClick={submit}>{t('save')}</Button>}
    >
      <div className="space-y-4">
        <Field label={t('mood')}><Scale value={f.mood} onChange={(mood) => set({ mood })} icons={MOODS} /></Field>
        <Field label={t('energy')}><Scale value={f.energy} onChange={(energy) => set({ energy })} /></Field>
        <Field label={t('wins')}>
          <textarea rows={2} className="field resize-none" value={f.wins ?? ''} onChange={(e) => set({ wins: e.target.value })} />
        </Field>
        <Field label={t('gratitude')}>
          <textarea rows={2} className="field resize-none" value={f.gratitude ?? ''} onChange={(e) => set({ gratitude: e.target.value })} />
        </Field>
        <Field label={t('lesson')}>
          <input className="field" value={f.lesson ?? ''} onChange={(e) => set({ lesson: e.target.value })} />
        </Field>
        <Field label={t('top3')}>
          <div className="space-y-2">
            {top.map((v, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="w-5 text-center text-sm font-semibold text-mute">{i + 1}</span>
                <input
                  className="field"
                  value={v}
                  onChange={(e) => setTop(top.map((x, j) => (j === i ? e.target.value : x)))}
                />
              </div>
            ))}
          </div>
        </Field>
      </div>
    </Sheet>
  )
}
