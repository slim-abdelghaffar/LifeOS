import { Lock } from 'lucide-react'
import { useState } from 'react'
import { Button, Field } from '@/components/ui'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { supabaseConfigured } from '@/lib/supabase'

export default function Login() {
  const { t, lang, setLang } = useI18n()
  const { phase, signIn, verifyMfa, signOut } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const run = async (fn: () => Promise<string | null>) => {
    setBusy(true)
    setErr('')
    const e = await fn()
    setBusy(false)
    if (e) setErr(e)
  }

  return (
    <div className="flex min-h-dvh items-center justify-center px-5">
      <div className="w-full max-w-sm animate-in">
        <div className="mb-8 flex flex-col items-center text-center">
          <img src="/icon.svg" alt="" className="mb-4 h-14 w-14 rounded-2xl shadow-lg" />
          <h1 className="text-[13px] font-semibold tracking-[0.3em]">LIFE OS</h1>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-mute"><Lock size={12} />{t('privateApp')}</p>
        </div>

        <div className="rounded-[26px] border border-line bg-card p-6 shadow-card">
          {!supabaseConfigured ? (
            <p className="text-sm text-danger">{t('notConfigured')}</p>
          ) : phase === 'mfa' ? (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void run(() => verifyMfa(code)) }}>
              <h2 className="text-lg font-semibold">{t('mfaTitle')}</h2>
              <p className="text-sm text-mute">{t('mfaHint')}</p>
              <input
                className="field text-center text-xl tracking-[0.5em]" dir="ltr" inputMode="numeric" autoComplete="one-time-code"
                maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus
              />
              <Button className="w-full" disabled={busy || code.length < 6}>{t('verify')}</Button>
              <button type="button" className="w-full text-xs text-mute" onClick={() => signOut(false)}>{t('cancel')}</button>
            </form>
          ) : (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void run(() => signIn(email.trim(), password)) }}>
              <Field label={t('email')}>
                <input className="field" type="email" dir="ltr" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </Field>
              <Field label={t('password')}>
                <input className="field" type="password" dir="ltr" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </Field>
              <Button className="w-full" disabled={busy}>{busy ? '…' : t('signIn')}</Button>
            </form>
          )}
          {err && <p className="mt-3 text-center text-sm text-danger">{err}</p>}
        </div>

        <div className="mt-6 flex justify-center">
          <button onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} className="text-xs text-mute hover:text-ink">
            {lang === 'ar' ? 'English' : 'العربية'}
          </button>
        </div>
      </div>
    </div>
  )
}
