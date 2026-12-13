import { Flame, Minus, Pin, Plus, Trash2, TrendingDown, TrendingUp } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Chart } from '@/components/Chart'
import { Badge, Button, Card, cx, Empty, Field, IconButton, PageTitle, Ring, Segmented, Sheet } from '@/components/ui'
import { CATEGORY_COLORS } from '@/lib/actions'
import { addDays, fmt, fmtTime, todayISO } from '@/lib/dates'
import { useTrackerEntries, useTrackers } from '@/lib/hooks'
import { useI18n } from '@/lib/i18n'
import { patch, remove, save, uid } from '@/lib/store'
import { createFromTemplate, dayValue, goalMet, goalProgress, goalStreak, logEntry, round, series, stats, TEMPLATES } from '@/lib/trackers'
import type { Tracker, TrackerEntry } from '@/lib/types'

export default function Trackers() {
  const { t, lang } = useI18n()
  const trackers = useTrackers()
  const entries = useTrackerEntries(addDays(todayISO(), -400))
  const [detail, setDetail] = useState<string | null>(null)
  const [form, setForm] = useState<{ open: boolean; tr: Tracker | null }>({ open: false, tr: null })
  const [gallery, setGallery] = useState(false)
  const active = trackers.filter((x) => x.active)
  const current = trackers.find((x) => x.id === detail) ?? null

  return (
    <div>
      <PageTitle
        title={t('trackers')}
        sub={t('trackersHint')}
        right={<Button onClick={() => setGallery(true)}><Plus size={16} />{t('newTracker')}</Button>}
      />
      {active.length === 0 && (
        <div className="space-y-3">
          <Empty>{t('noTrackers')}</Empty>
          <Templates onPick={async (tpl) => { await createFromTemplate(tpl, lang, trackers.length) }} existing={trackers} />
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {active.map((tr) => <TrackerCard key={tr.id} tracker={tr} entries={entries} onOpen={() => setDetail(tr.id)} />)}
      </div>

      <TrackerDetail
        tracker={current}
        entries={entries}
        onClose={() => setDetail(null)}
        onEdit={(tr) => {
          setDetail(null)
          setForm({ open: true, tr })
        }}
      />
      <TrackerForm open={form.open} tracker={form.tr} onClose={() => setForm({ open: false, tr: null })} />
      <Sheet open={gallery} onClose={() => setGallery(false)} title={t('newTracker')}>
        <div className="space-y-4 pb-2">
          <Templates
            existing={trackers}
            onPick={async (tpl) => {
              await createFromTemplate(tpl, lang, trackers.length)
              setGallery(false)
            }}
          />
          <Button
            variant="soft"
            className="w-full"
            onClick={() => {
              setGallery(false)
              setForm({ open: true, tr: null })
            }}
          >
            <Plus size={15} /> {t('customTracker')}
          </Button>
        </div>
      </Sheet>
    </div>
  )
}

function Templates({ onPick, existing }: { onPick: (tpl: (typeof TEMPLATES)[number]) => void; existing: Tracker[] }) {
  const { t, lang } = useI18n()
  const has = (tpl: (typeof TEMPLATES)[number]) => existing.some((x) => !x.deleted && (x.name === tpl.name || x.name === tpl.en[0]))
  return (
    <div>
      <div className="label">{t('templates')}</div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {TEMPLATES.map((tpl) => (
          <button
            key={tpl.key}
            disabled={has(tpl)}
            onClick={() => onPick(tpl)}
            className="flex items-center gap-2.5 rounded-2xl border border-line bg-card p-3 text-start transition hover:border-ink2/30 active:scale-[0.98] disabled:opacity-40"
          >
            <span className="text-xl">{tpl.icon}</span>
            <span className="min-w-0">
              <span className="block truncate text-[13.5px] font-medium">{lang === 'en' ? tpl.en[0] : tpl.name}</span>
              <span className="block text-[11px] text-mute">
                {tpl.goal ? `${tpl.goal_dir === 'max' ? '≤' : '≥'} ${tpl.goal} ` : ''}{lang === 'en' ? tpl.en[1] : tpl.unit}
              </span>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

/** Card with today's value, goal ring, quick buttons and a 7-day mini chart. */
export function TrackerCard({ tracker: tr, entries, onOpen, compact }: {
  tracker: Tracker; entries: TrackerEntry[]; onOpen?: () => void; compact?: boolean
}) {
  const { t, lang } = useI18n()
  const today = todayISO()
  const todays = entries.filter((e) => e.tracker_id === tr.id && e.date === today && !e.deleted)
  const v = dayValue(tr, todays)
  const color = tr.color || 'var(--accent)'
  const met = goalMet(tr, v)
  const week = series(tr, entries, 7)
  const wv = week.map((d) => d.value).filter((x): x is number => x !== null)
  const max = Math.max(...wv, tr.goal ?? 0, 1)
  const wmin = wv.length ? Math.min(...wv) : 0
  const wmax = wv.length ? Math.max(...wv) : 1
  // Totals start at zero; measurements (weight…) use the week's own range so changes are visible.
  const barH = (v: number) => (tr.kind === 'sum' ? Math.max(8, (v / max) * 100) : 35 + (65 * (v - wmin)) / (wmax - wmin || 1))
  const [input, setInput] = useState('')

  const undo = async () => {
    const last = [...todays].sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? '')).at(-1)
    if (last) await remove('tracker_entries', last.id)
  }

  return (
    <Card onClick={onOpen} className={cx(compact && '!p-3.5')}>
      <div className="flex items-center gap-3">
        <Ring value={goalProgress(tr, v)} size={compact ? 42 : 48} stroke={3.5} color={met ? 'var(--ok)' : color}>
          <span className="text-lg leading-none">{tr.icon}</span>
        </Ring>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[14.5px] font-medium">{tr.name}</div>
          <div className="mt-0.5 flex items-baseline gap-1">
            <span className="text-xl font-semibold tabular tracking-tight">{v ?? '—'}</span>
            <span className="text-xs text-mute">
              {tr.goal ? `/ ${tr.goal} ` : ''}{tr.unit}
            </span>
            {met && <Badge tone="ok">✓</Badge>}
          </div>
        </div>
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {tr.kind === 'sum' ? (
            <>
              <IconButton className="h-9 w-9 border border-line" onClick={undo} disabled={!todays.length} aria-label={t('undo')}>
                <Minus size={15} />
              </IconButton>
              <button
                onClick={() => {
                  navigator.vibrate?.(8)
                  void logEntry(tr, tr.step)
                }}
                className="flex h-9 min-w-9 items-center justify-center gap-0.5 rounded-full bg-ink px-2.5 text-[12px] font-semibold text-bg active:scale-95"
              >
                <Plus size={13} />{tr.step !== 1 ? tr.step : ''}
              </button>
            </>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                const n = Number(input.replace(',', '.'))
                if (!input || Number.isNaN(n)) return
                await logEntry(tr, n)
                setInput('')
              }}
              className="flex items-center gap-1"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                inputMode="decimal"
                placeholder={v !== null ? String(v) : tr.unit ?? ''}
                className="h-9 w-16 rounded-full border border-line bg-soft/60 px-2 text-center text-sm outline-none focus:border-ink2/40"
                dir="ltr"
              />
              <button type="submit" className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-bg active:scale-95" aria-label={t('save')}>
                <Plus size={15} />
              </button>
            </form>
          )}
        </div>
      </div>
      {!compact && (
        <div className="mt-4 flex h-14 gap-1.5" dir="ltr">
          {week.map((d) => (
            <div key={d.date} className="flex h-full flex-1 flex-col items-center gap-1">
              <div className="flex w-full flex-1 items-end">
              <div
                className="w-full rounded-md transition-[height]"
                style={{
                  height: `${d.value ? barH(d.value) : 8}%`,
                  background: d.value ? color : 'var(--line)',
                  opacity: d.value ? (goalMet(tr, d.value) || !tr.goal ? 1 : 0.5) : 1,
                }}
              />
              </div>
              <span className="text-[9.5px] text-mute">{fmt(d.date, lang, { weekday: 'narrow' })}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

function TrackerDetail({ tracker: tr, entries, onClose, onEdit }: {
  tracker: Tracker | null; entries: TrackerEntry[]; onClose: () => void; onEdit: (t: Tracker) => void
}) {
  const { t, lang } = useI18n()
  const [range, setRange] = useState<'7' | '30' | '90'>('30')
  const [val, setVal] = useState('')
  const [date, setDate] = useState(todayISO())
  if (!tr) return null
  const days = Number(range)
  const data = series(tr, entries, days)
  const st = stats(tr, entries, days)
  const streak = goalStreak(tr, entries)
  const recent = entries
    .filter((e) => e.tracker_id === tr.id && !e.deleted)
    .sort((a, b) => (b.date + (b.created_at ?? '')).localeCompare(a.date + (a.created_at ?? '')))
    .slice(0, 12)
  const better = st.trend === null ? null : tr.goal_dir === 'max' ? st.trend < 0 : st.trend > 0

  return (
    <Sheet
      open
      onClose={onClose}
      title={<span className="flex items-center gap-2"><span>{tr.icon}</span>{tr.name}</span>}
      footer={
        <div className="flex gap-2">
          <Button variant="soft" onClick={() => patch('trackers', tr.id, { pinned: !tr.pinned })}>
            <Pin size={14} /> {tr.pinned ? t('unpin') : t('pinToday')}
          </Button>
          <Button className="ms-auto" onClick={() => onEdit(tr)}>{t('edit')}</Button>
        </div>
      }
    >
      <div className="space-y-5">
        <Segmented
          value={range}
          onChange={setRange}
          options={[{ value: '7', label: t('last7') }, { value: '30', label: t('last30') }, { value: '90', label: t('last90') }]}
        />
        <Chart data={data} type={tr.kind === 'sum' ? 'bar' : 'line'} goal={tr.goal} color={tr.color || 'var(--accent)'} lang={lang} unit={tr.unit} />

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label={t('average')} value={st.avg ?? '—'} unit={tr.unit} />
          <Stat label={tr.kind === 'sum' ? t('bestDay') : t('best')} value={st.best ?? '—'} unit={tr.unit} />
          {tr.goal ? <Stat label={t('goalMet')} value={`${st.met}/${days}`} /> : <Stat label={t('logged')} value={`${st.logged}/${days}`} />}
          <div className="rounded-2xl bg-soft/70 px-3 py-2.5">
            <div className="text-[11px] text-mute">{t('trend')}</div>
            <div className={cx('mt-0.5 flex items-center gap-1 text-lg font-semibold tabular', better === null ? '' : better ? 'text-ok' : 'text-danger')}>
              {st.trend === null ? '—' : <>{st.trend > 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}{Math.abs(st.trend)}%</>}
            </div>
          </div>
        </div>
        {tr.kind === 'last' && st.first !== null && st.last !== null && st.logged > 1 && (
          <p className="text-sm text-ink2">
            {t('change')}: <b className="tabular">{st.last - st.first > 0 ? '+' : ''}{round(st.last - st.first)} {tr.unit}</b>
          </p>
        )}
        {streak > 1 && (
          <p className="flex items-center gap-1.5 text-sm text-accent"><Flame size={15} /> {streak} {t('days')}</p>
        )}
        <p className="text-[11px] text-mute">{t('trendNote')}</p>

        {/* Add a value, also for a past day */}
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const n = Number(val.replace(',', '.'))
            if (!val || Number.isNaN(n)) return
            await logEntry(tr, n, date)
            setVal('')
          }}
          className="grid grid-cols-[1fr_auto_auto] gap-2"
        >
          <input className="field" inputMode="decimal" dir="ltr" value={val} onChange={(e) => setVal(e.target.value)} placeholder={`${t('value')} (${tr.unit ?? ''})`} />
          <input type="date" className="field w-auto" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />
          <Button type="submit" className="h-auto">{t('add')}</Button>
        </form>

        <div>
          <div className="label">{t('entries')}</div>
          <ul className="divide-y divide-line">
            {recent.map((e) => (
              <li key={e.id} className="flex items-center gap-3 py-2 text-sm">
                <span className="w-28 text-mute">{fmt(e.date, lang, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                <span className="text-xs text-mute tabular">{e.created_at ? fmtTime(new Date(e.created_at), lang) : ''}</span>
                <span className="ms-auto font-semibold tabular">{e.value} <span className="font-normal text-mute">{tr.unit}</span></span>
                <IconButton className="h-7 w-7 text-mute" onClick={() => remove('tracker_entries', e.id)} aria-label={t('delete')}><Trash2 size={13} /></IconButton>
              </li>
            ))}
            {!recent.length && <li className="py-3 text-sm text-mute">—</li>}
          </ul>
        </div>
      </div>
    </Sheet>
  )
}

function Stat({ label, value, unit }: { label: string; value: string | number; unit?: string | null }) {
  return (
    <div className="rounded-2xl bg-soft/70 px-3 py-2.5">
      <div className="text-[11px] text-mute">{label}</div>
      <div className="mt-0.5 text-lg font-semibold tabular">{value} {unit && value !== '—' && <span className="text-xs font-normal text-mute">{unit}</span>}</div>
    </div>
  )
}

const EMOJIS = ['💧', '😴', '⚖️', '👟', '📱', '🗣️', '📚', '📖', '💰', '🏋️', '☕', '🥗', '🧘', '🚭', '💊', '🌡️', '❤️', '🎯', '⏱️', '✍️']
const blank = (): Tracker => ({ id: '', name: '', icon: '🎯', color: '#d98a3d', unit: '', kind: 'sum', goal: null, goal_dir: 'min', step: 1, pinned: false, active: true, sort: 0 })

function TrackerForm({ open, tracker, onClose }: { open: boolean; tracker: Tracker | null; onClose: () => void }) {
  const { t } = useI18n()
  const [f, setF] = useState<Tracker>(tracker ?? blank())
  useEffect(() => {
    if (open) setF(tracker ?? blank())
  }, [open, tracker])
  const set = (p: Partial<Tracker>) => setF((x) => ({ ...x, ...p }))
  const submit = async () => {
    if (!f.name.trim()) return
    await save<Tracker>('trackers', { ...f, id: f.id || uid(), name: f.name.trim(), step: Number(f.step) || 1, goal: f.goal ? Number(f.goal) : null })
    onClose()
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={tracker ? t('editTracker') : t('customTracker')}
      footer={
        <div className="flex gap-2">
          {tracker && (
            <IconButton className="text-danger" aria-label={t('delete')} onClick={async () => {
              if (confirm(t('confirmDelete'))) {
                await remove('trackers', tracker.id)
                onClose()
              }
            }}>
              <Trash2 size={18} />
            </IconButton>
          )}
          <Button className="ms-auto" disabled={!f.name.trim()} onClick={submit}>{t('save')}</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label={t('name')}><input className="field" value={f.name} onChange={(e) => set({ name: e.target.value })} autoFocus={!tracker} /></Field>
        <Field label={t('icon')}>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
            {EMOJIS.map((e) => (
              <button key={e} type="button" onClick={() => set({ icon: e })} className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border text-lg', f.icon === e ? 'border-ink bg-soft' : 'border-line')}>{e}</button>
            ))}
          </div>
        </Field>
        <Field label={t('color')}>
          <div className="flex flex-wrap gap-2">
            {Object.values(CATEGORY_COLORS).map((c) => (
              <button key={c} type="button" onClick={() => set({ color: c })} className={cx('h-8 w-8 rounded-full border-2', f.color === c ? 'border-ink' : 'border-transparent')} style={{ background: c }} />
            ))}
          </div>
        </Field>
        <Field label={t('type')}>
          <Segmented value={f.kind} onChange={(kind) => set({ kind })} options={[{ value: 'sum', label: t('totalPerDay') }, { value: 'last', label: t('measurement') }]} />
          <p className="mt-1.5 text-[11.5px] text-mute">{f.kind === 'sum' ? t('totalHint') : t('measureHint')}</p>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('unit')}><input className="field" value={f.unit ?? ''} onChange={(e) => set({ unit: e.target.value })} /></Field>
          {f.kind === 'sum' && <Field label={t('step')}><input className="field" inputMode="decimal" value={f.step} onChange={(e) => set({ step: Number(e.target.value) })} /></Field>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('target')}><input className="field" inputMode="decimal" value={f.goal ?? ''} onChange={(e) => set({ goal: e.target.value === '' ? null : Number(e.target.value) })} /></Field>
          <Field label={t('goalType')}>
            <select className="field" value={f.goal_dir} onChange={(e) => set({ goal_dir: e.target.value as 'min' | 'max' })}>
              <option value="min">{t('atLeast')}</option>
              <option value="max">{t('atMost')}</option>
            </select>
          </Field>
        </div>
        <label className="flex items-center justify-between rounded-xl border border-line px-3.5 py-3 text-sm">
          {t('pinToday')}
          <input type="checkbox" className="h-5 w-5 accent-[var(--ok)]" checked={f.pinned} onChange={(e) => set({ pinned: e.target.checked })} />
        </label>
        {tracker && (
          <label className="flex items-center justify-between rounded-xl border border-line px-3.5 py-3 text-sm">
            {f.active ? t('active') : t('paused')}
            <input type="checkbox" className="h-5 w-5 accent-[var(--ok)]" checked={f.active} onChange={(e) => set({ active: e.target.checked })} />
          </label>
        )}
      </div>
    </Sheet>
  )
}
