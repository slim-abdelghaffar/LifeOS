import { Bell, BellOff, Send } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Badge, Button, Card, CardHeader, Field } from '@/components/ui'
import { useAuth } from '@/lib/auth'
import { useProfile, useTrackers } from '@/lib/hooks'
import { useI18n } from '@/lib/i18n'
import { deviceSubscribed, disablePush, enablePush, history, NOTIF_DEFAULTS, pushSupported, sendTest, type NotifSettings } from '@/lib/notify'
import { patch } from '@/lib/store'

function Toggle({ on, onChange, label, hint, children }: { on: boolean; onChange: (v: boolean) => void; label: ReactNode; hint?: ReactNode; children?: ReactNode }) {
  return (
    <div className="border-t border-line py-3 first:border-t-0">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium">{label}</div>
          {hint && <div className="mt-0.5 text-xs text-mute">{hint}</div>}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          onClick={() => onChange(!on)}
          className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? 'bg-ok' : 'bg-line'}`}
        >
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'start-[22px]' : 'start-0.5'}`} />
        </button>
      </div>
      {on && children && <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{children}</div>}
    </div>
  )
}

const num = (v: string, min: number, max: number, dflt: number) => {
  const n = Math.round(Number(v))
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : dflt
}

export default function Notifications() {
  const { t } = useI18n()
  const { session } = useAuth()
  const profile = useProfile()
  const trackers = useTrackers()
  const [subscribed, setSubscribed] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null)
  const [log, setLog] = useState<{ title: string | null; body: string | null; sent_at: string }[] | null>(null)

  const sumTrackers = trackers.filter((x) => !x.deleted && x.active && x.kind === 'sum')
  const autoWater = sumTrackers.find((x) => x.icon === '💧')?.id ?? null
  const s: NotifSettings = { ...NOTIF_DEFAULTS, water_tracker: autoWater, ...((profile?.notif ?? {}) as Partial<NotifSettings>) }
  const set = (p: Partial<NotifSettings>) => patch('profile', 'me', { notif: { ...s, ...p } })

  const refresh = () => {
    void deviceSubscribed().then(setSubscribed)
    void history().then(setLog)
  }
  useEffect(() => {
    refresh()
  }, [])

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setMsg(null)
    try {
      await fn()
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : String(e), tone: 'err' })
    }
    setBusy(false)
    refresh()
  }

  const enable = () =>
    run(async () => {
      const err = await enablePush(session!.user.id)
      if (err === 'unsupported') return setMsg({ text: t('notifUnsupported'), tone: 'err' })
      if (err === 'denied') return setMsg({ text: t('notifDenied'), tone: 'err' })
      if (err) return setMsg({ text: /push_subscriptions/.test(err) ? t('notifServer') : err, tone: 'err' })
      await set({ enabled: true }) // stores the full settings (incl. the water tracker) for the server
    })
  const test = () =>
    run(async () => {
      const err = await sendTest()
      if (!err) return setMsg({ text: t('notifTestSent'), tone: 'ok' })
      setMsg({ text: err === 'no-device' ? t('notifNoDevice') : `${t('notifServer')} (${err})`, tone: 'err' })
    })

  const permission = pushSupported() ? Notification.permission : 'unsupported'

  return (
    <Card>
      <CardHeader
        title={<span className="flex items-center gap-2"><Bell size={16} />{t('notifications')}</span>}
        sub={t('notifHint')}
        right={subscribed ? <Badge tone="ok">{t('notifOn')}</Badge> : null}
      />

      <div className="flex flex-wrap gap-2">
        {!subscribed && (
          <Button onClick={enable} disabled={busy || permission === 'unsupported'}><Bell size={15} />{t('notifEnable')}</Button>
        )}
        <Button variant="soft" onClick={test} disabled={busy}><Send size={15} />{t('notifTest')}</Button>
        {subscribed && (
          <Button variant="soft" className="ms-auto" disabled={busy} onClick={() => run(() => disablePush(session!.user.id))}>
            <BellOff size={15} />{t('notifOff')}
          </Button>
        )}
      </div>
      {permission === 'unsupported' && <p className="mt-2 text-sm text-danger">{t('notifUnsupported')}</p>}
      {permission === 'denied' && <p className="mt-2 text-sm text-danger">{t('notifDenied')}</p>}
      {msg && <p className={`mt-2 text-sm ${msg.tone === 'ok' ? 'text-ok' : 'text-danger'}`}>{msg.text}</p>}

      <div className="mt-4">
        <Toggle on={s.enabled} onChange={(v) => set({ enabled: v })} label={t('notifAll')} />
        {s.enabled && (
          <>
            <Toggle on={s.prayers} onChange={(v) => set({ prayers: v })} label={`🕌 ${t('notifPrayers')}`}>
              <Field label={t('notifBefore')}>
                <input type="number" className="field" min={0} max={60} defaultValue={s.prayer_before} key={`pb${s.prayer_before}`} onBlur={(e) => set({ prayer_before: num(e.target.value, 0, 60, 0) })} />
              </Field>
            </Toggle>
            <Toggle on={s.tasks} onChange={(v) => set({ tasks: v })} label={`⏰ ${t('notifTasks')}`}>
              <Field label={t('notifBefore')}>
                <input type="number" className="field" min={0} max={240} defaultValue={s.task_before} key={`tb${s.task_before}`} onBlur={(e) => set({ task_before: num(e.target.value, 0, 240, 10) })} />
              </Field>
            </Toggle>
            <Toggle on={s.habits} onChange={(v) => set({ habits: v })} label={`✅ ${t('notifHabits')}`} hint={t('notifHabitsHint')} />
            <Toggle on={s.water} onChange={(v) => set({ water: v })} label={`💧 ${t('notifWater')}`}>
              <Field label={t('waterTracker')}>
                <select className="field" value={s.water_tracker ?? ''} onChange={(e) => set({ water_tracker: e.target.value || null })}>
                  <option value="">—</option>
                  {sumTrackers.map((x) => <option key={x.id} value={x.id}>{x.icon} {x.name}</option>)}
                </select>
              </Field>
              <Field label={t('everyMin')}>
                <input type="number" className="field" min={30} max={480} step={15} defaultValue={s.water_every} key={`we${s.water_every}`} onBlur={(e) => set({ water_every: num(e.target.value, 30, 480, 120) })} />
              </Field>
              <Field label={t('fromTime')}>
                <input type="time" className="field" value={s.water_from} onChange={(e) => e.target.value && set({ water_from: e.target.value })} />
              </Field>
              <Field label={t('toTime')}>
                <input type="time" className="field" value={s.water_to} onChange={(e) => e.target.value && set({ water_to: e.target.value })} />
              </Field>
            </Toggle>
            <Toggle on={!!s.brief} onChange={(v) => set({ brief: v ? '07:00' : null })} label={`☀️ ${t('notifBrief')}`}>
              <Field label={t('time')}>
                <input type="time" className="field" value={s.brief ?? ''} onChange={(e) => e.target.value && set({ brief: e.target.value })} />
              </Field>
            </Toggle>
            <Toggle on={!!s.review} onChange={(v) => set({ review: v ? '21:30' : null })} label={`🌙 ${t('notifReview')}`}>
              <Field label={t('time')}>
                <input type="time" className="field" value={s.review ?? ''} onChange={(e) => e.target.value && set({ review: e.target.value })} />
              </Field>
            </Toggle>
            <div className="border-t border-line py-3">
              <div className="text-sm font-medium">🔕 {t('quietHours')}</div>
              <div className="mt-0.5 text-xs text-mute">{t('quietHint')}</div>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Field label={t('fromTime')}>
                  <input type="time" className="field" value={s.quiet_from} onChange={(e) => e.target.value && set({ quiet_from: e.target.value })} />
                </Field>
                <Field label={t('toTime')}>
                  <input type="time" className="field" value={s.quiet_to} onChange={(e) => e.target.value && set({ quiet_to: e.target.value })} />
                </Field>
              </div>
            </div>
          </>
        )}
      </div>

      {log && (
        <div className="mt-2 border-t border-line pt-3">
          <div className="label">{t('notifHistory')}</div>
          {log.length === 0 ? (
            <p className="text-sm text-mute">{t('noHistory')}</p>
          ) : (
            <ul className="space-y-1.5">
              {log.slice(0, 8).map((r) => (
                <li key={r.sent_at + r.title} className="flex items-baseline gap-2 text-sm">
                  <span className="w-12 shrink-0 text-xs tabular-nums text-mute" dir="ltr">{new Date(r.sent_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  <span className="min-w-0 flex-1 truncate" dir="auto">{r.title} <span className="text-mute">· {r.body}</span></span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  )
}
