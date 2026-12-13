import { Download, LogOut, RefreshCw, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { applyTheme } from '@/components/Layout'
import Notifications from '@/components/Notifications'
import { Badge, Button, Card, CardHeader, Field, PageTitle, Segmented } from '@/components/ui'
import { useAuth } from '@/lib/auth'
import { db, SYNCED_TABLES } from '@/lib/db'
import { useProfile, useSyncStatus } from '@/lib/hooks'
import { useI18n, type Key, type Lang } from '@/lib/i18n'
import { PRAYERS } from '@/lib/prayer'
import { patch } from '@/lib/store'
import { supabase } from '@/lib/supabase'
import { clearLocal, syncNow } from '@/lib/sync'
import type { Profile } from '@/lib/types'

function download(name: string, content: string, type: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([content], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

const csv = (rows: Record<string, unknown>[]) => {
  if (!rows.length) return ''
  const cols = Object.keys(rows[0]).filter((c) => c !== '_dirty')
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return '﻿' + [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n')
}

export default function Settings() {
  const { t, lang, setLang } = useI18n()
  const { session, signOut } = useAuth()
  const profile = useProfile()
  const sync = useSyncStatus()
  const up = (p: Partial<Profile>) => patch('profile', 'me', p)

  const exportJson = async () => {
    const out: Record<string, unknown> = { exported_at: new Date().toISOString(), app: 'LIFE OS' }
    for (const tb of SYNCED_TABLES) out[tb] = (await db.table(tb).toArray()).map(({ _dirty, ...r }) => r)
    download(`lifeos-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(out, null, 2), 'application/json')
  }
  const exportCsv = async () => {
    for (const tb of ['tasks', 'habits', 'habit_logs', 'goals'] as const) {
      download(`lifeos-${tb}.csv`, csv(await db.table(tb).toArray()), 'text/csv;charset=utf-8')
    }
  }

  return (
    <div className="max-w-3xl">
      <PageTitle title={t('settings')} sub={session?.user.email} />
      <div className="space-y-4">
        <Card>
          <CardHeader title={t('profile')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('displayName')}>
              <input className="field" defaultValue={profile?.display_name ?? ''} key={profile?.display_name ?? ''} onBlur={(e) => up({ display_name: e.target.value.trim() })} />
            </Field>
            <Field label={t('language')}>
              <Segmented
                value={lang}
                onChange={(l: Lang) => {
                  setLang(l)
                  void up({ locale: l })
                }}
                options={[{ value: 'ar', label: 'العربية' }, { value: 'en', label: 'English' }]}
              />
            </Field>
            <Field label={t('theme')}>
              <Segmented
                value={profile?.theme ?? 'light'}
                onChange={(th) => {
                  applyTheme(th)
                  void up({ theme: th })
                }}
                options={[
                  { value: 'light', label: t('light') },
                  { value: 'dark', label: t('dark') },
                  { value: 'system', label: t('system') },
                ]}
              />
            </Field>
            <Field label={t('currency')}>
              <input className="field" defaultValue={profile?.currency ?? 'TND'} key={profile?.currency} onBlur={(e) => up({ currency: e.target.value.trim().toUpperCase() || 'TND' })} />
            </Field>
            <Field label={t('timezone')}>
              <input className="field" defaultValue={profile?.timezone ?? 'Africa/Tunis'} key={profile?.timezone} onBlur={(e) => up({ timezone: e.target.value.trim() })} />
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title={t('prayerTimes')} sub={`${profile?.city ?? 'Ezzahra'} · ${profile?.lat ?? 36.7436}, ${profile?.lng ?? 10.3083}`} />
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={t('city')}>
              <input className="field" defaultValue={profile?.city ?? ''} key={`c${profile?.city}`} onBlur={(e) => up({ city: e.target.value.trim() })} />
            </Field>
            <Field label="Lat">
              <input className="field" inputMode="decimal" defaultValue={profile?.lat ?? 36.7436} key={`la${profile?.lat}`} onBlur={(e) => up({ lat: Number(e.target.value) || 36.7436 })} />
            </Field>
            <Field label="Lng">
              <input className="field" inputMode="decimal" defaultValue={profile?.lng ?? 10.3083} key={`ln${profile?.lng}`} onBlur={(e) => up({ lng: Number(e.target.value) || 10.3083 })} />
            </Field>
          </div>
          <div className="label mt-4">{t('prayerOffsets')}</div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {PRAYERS.map((p) => (
              <Field key={p} label={t(p as Key)}>
                <input
                  type="number"
                  className="field px-2 text-center"
                  defaultValue={profile?.prayer_offsets?.[p] ?? 0}
                  key={`${p}${profile?.prayer_offsets?.[p] ?? 0}`}
                  onBlur={(e) => up({ prayer_offsets: { ...(profile?.prayer_offsets ?? {}), [p]: Number(e.target.value) || 0 } })}
                />
              </Field>
            ))}
          </div>
        </Card>

        <Notifications />

        <TwoFactor />

        <Card>
          <CardHeader
            title={t('sync')}
            sub={
              sync.state === 'offline' ? t('offline')
                : sync.state === 'error' ? `${t('syncError')}: ${sync.error}`
                : sync.last ? `${t('lastSync')}: ${new Date(sync.last).toLocaleTimeString()}` : ''
            }
            right={<Button variant="soft" size="sm" onClick={() => syncNow()}><RefreshCw size={14} className={sync.state === 'syncing' ? 'animate-spin' : ''} />{t('syncNow')}</Button>}
          />
        </Card>

        <Card>
          <CardHeader title={t('data')} />
          <div className="flex flex-wrap gap-2">
            <Button variant="soft" onClick={exportJson}><Download size={15} />{t('exportJson')}</Button>
            <Button variant="soft" onClick={exportCsv}><Download size={15} />{t('exportCsv')}</Button>
          </div>
        </Card>

        <Card>
          <div className="flex flex-wrap gap-2">
            <Button variant="soft" onClick={() => signOut(true)}><LogOut size={15} />{t('signOut')}</Button>
            <Button
              variant="danger"
              className="ms-auto"
              onClick={async () => {
                if (prompt(t('deleteAccountConfirm')) !== 'DELETE') return
                const { error } = await supabase.rpc('delete_my_account')
                if (error) return alert(error.message)
                await clearLocal()
                await signOut(true)
              }}
            >
              {t('deleteAccount')}
            </Button>
          </div>
        </Card>
        <p className="pb-4 text-center text-[11px] text-mute">LIFE OS · v0.1</p>
      </div>
    </div>
  )
}

function TwoFactor() {
  const { t } = useI18n()
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [enroll, setEnroll] = useState<{ id: string; qr: string; secret: string } | null>(null)
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')

  const refresh = async () => {
    const { data } = await supabase.auth.mfa.listFactors()
    setEnabled(!!data?.totp.some((f) => f.status === 'verified'))
  }
  useEffect(() => {
    void refresh()
  }, [])

  const start = async () => {
    setErr('')
    // Clean up any half-finished enrollment first.
    const { data: list } = await supabase.auth.mfa.listFactors()
    for (const f of list?.all ?? []) if (f.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: f.id })
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `LIFE OS ${Date.now()}` })
    if (error) return setErr(error.message)
    setEnroll({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret })
  }
  const verify = async () => {
    if (!enroll) return
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: enroll.id, code: code.trim() })
    if (error) return setErr(error.message)
    setEnroll(null)
    setCode('')
    await refresh()
  }

  return (
    <Card>
      <CardHeader
        title={<span className="flex items-center gap-2"><ShieldCheck size={16} />{t('twoFactor')}</span>}
        right={enabled ? <Badge tone="ok">{t('twoFaOn')}</Badge> : enabled === false && !enroll ? <Button size="sm" onClick={start}>{t('enable2fa')}</Button> : null}
      />
      {enroll && (
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
          <img src={enroll.qr} alt="QR" className="h-44 w-44 rounded-xl bg-white p-2" />
          <div className="w-full space-y-3">
            <p className="text-sm text-ink2">{t('scanQr')}</p>
            <code className="block break-all rounded-lg bg-soft px-2 py-1 text-[11px] text-mute" dir="ltr">{enroll.secret}</code>
            <div className="flex gap-2">
              <input className="field text-center tracking-[0.4em]" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} placeholder="000000" dir="ltr" />
              <Button onClick={verify} disabled={code.length < 6}>{t('verify')}</Button>
            </div>
          </div>
        </div>
      )}
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
    </Card>
  )
}
