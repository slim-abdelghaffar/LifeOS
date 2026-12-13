import { Activity, CalendarCheck, CalendarDays, CheckSquare, Cloud, CloudOff, LayoutGrid, Moon, MoonStar, Plus, Repeat, Settings, Sun, Target } from 'lucide-react'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useProfile, useSyncStatus } from '@/lib/hooks'
import { useI18n, type Key } from '@/lib/i18n'
import { patch } from '@/lib/store'
import QuickAdd from './QuickAdd'
import { cx, Sheet } from './ui'

type NavItem = { to: string; lk: Key; icon: typeof Sun }
/** Desktop top bar, in order. */
const NAV: NavItem[] = [
  { to: '/', lk: 'today', icon: CalendarCheck },
  { to: '/calendar', lk: 'calendar', icon: CalendarDays },
  { to: '/tasks', lk: 'tasks', icon: CheckSquare },
  { to: '/habits', lk: 'habits', icon: Repeat },
  { to: '/trackers', lk: 'trackers', icon: Activity },
  { to: '/deen', lk: 'deen', icon: MoonStar },
  { to: '/goals', lk: 'goals', icon: Target },
  { to: '/settings', lk: 'settings', icon: Settings },
]
/** Phone bottom bar: two tabs, the + button, one tab, then "More". */
const MOBILE_LEFT = ['/', '/calendar']
const MOBILE_RIGHT = ['/habits']
const byPath = (p: string) => NAV.find((n) => n.to === p)!
const MORE = NAV.filter((n) => !MOBILE_LEFT.includes(n.to) && !MOBILE_RIGHT.includes(n.to))

const QuickCtx = createContext<(kind?: 'task' | 'note') => void>(() => {})
export const useQuickAdd = () => useContext(QuickCtx)

export function applyTheme(theme?: string) {
  const dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#121210' : '#F3EFE6')
  localStorage.setItem('lifeos.theme', theme ?? 'light')
}

export default function Layout() {
  const { t, lang, setLang } = useI18n()
  const profile = useProfile()
  const sync = useSyncStatus()
  const [quick, setQuick] = useState<null | 'task' | 'note'>(null)
  const [more, setMore] = useState(false)
  const loc = useLocation()
  const navigate = useNavigate()
  const inMore = MORE.some((n) => n.to === loc.pathname)

  // Profile drives language and theme (synced between phone and PC).
  useEffect(() => {
    if (profile?.locale && profile.locale !== lang) setLang(profile.locale)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.locale])
  useEffect(() => {
    applyTheme(profile?.theme)
  }, [profile?.theme])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname])

  const switchLang = () => {
    const l = lang === 'ar' ? 'en' : 'ar'
    setLang(l)
    if (profile) void patch('profile', 'me', { locale: l })
  }
  const switchTheme = () => {
    const next = document.documentElement.classList.contains('dark') ? 'light' : 'dark'
    applyTheme(next)
    if (profile) void patch('profile', 'me', { theme: next })
  }

  const initial = (profile?.display_name || 'I').slice(0, 1).toUpperCase()
  const syncIcon =
    sync.state === 'offline' || sync.state === 'error' ? (
      <CloudOff size={16} className={sync.state === 'error' ? 'text-danger' : 'text-mute'} />
    ) : (
      <Cloud size={16} className={cx('text-mute', sync.state === 'syncing' && 'animate-pulse')} />
    )
  const syncTitle =
    sync.state === 'offline' ? t('offline') : sync.state === 'error' ? `${t('syncError')}: ${sync.error}` : sync.state === 'syncing' ? t('syncing') : t('sync')

  return (
    <QuickCtx.Provider value={(k = 'task') => setQuick(k)}>
      <div className="min-h-dvh">
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-line/60 bg-bg/85 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 md:h-16 md:px-6">
            <NavLink
              to="/settings"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-semibold text-bg"
              aria-label={t('settings')}
            >
              {initial}
            </NavLink>
            <span className="text-[13px] font-semibold tracking-[0.18em] md:hidden">LIFE OS</span>

            <nav className="mx-auto hidden items-center gap-1 rounded-full border border-line bg-card p-1 md:flex">
              {NAV.map((n) => (
                <NavLink
                  key={n.to}
                  to={n.to}
                  end
                  className={({ isActive }) =>
                    cx(
                      'h-8 rounded-full px-4 text-[13px] font-medium leading-8 transition',
                      isActive ? 'bg-ink text-bg' : 'text-ink2 hover:bg-soft',
                    )
                  }
                >
                  {t(n.lk)}
                </NavLink>
              ))}
            </nav>

            <div className="ms-auto flex items-center gap-1 md:ms-0">
              <span title={syncTitle} className="flex h-9 w-9 items-center justify-center">{syncIcon}</span>
              <button
                onClick={switchLang}
                className="h-8 rounded-full border border-line bg-card px-2.5 text-[11px] font-semibold"
              >
                {lang === 'ar' ? 'EN' : 'ع'}
              </button>
              <button
                onClick={switchTheme}
                aria-label={t('theme')}
                className="flex h-8 items-center gap-1 rounded-full border border-line bg-card px-2.5 text-[11px] font-medium"
              >
                <Sun size={13} className="dark:hidden" />
                <Moon size={13} className="hidden dark:block" />
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 pb-32 pt-5 md:px-6 md:pb-16 md:pt-8">
          <div key={loc.pathname} className="animate-in">
            <Outlet />
          </div>
        </main>

        {/* Desktop floating quick-add */}
        <button
          onClick={() => setQuick('task')}
          className="fixed bottom-8 end-8 z-30 hidden h-14 w-14 items-center justify-center rounded-full bg-ink text-bg shadow-xl transition hover:scale-105 active:scale-95 md:flex"
          aria-label={t('quickCapture')}
        >
          <Plus size={24} />
        </button>

        {/* Mobile bottom navigation */}
        <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 backdrop-blur-md md:hidden">
          <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center px-2">
            {MOBILE_LEFT.map((p) => <Tab key={p} {...byPath(p)} label={t(byPath(p).lk)} />)}
            <div className="flex justify-center">
              <button
                onClick={() => setQuick('task')}
                className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-ink text-bg shadow-lg ring-4 ring-bg active:scale-95"
                aria-label={t('quickCapture')}
              >
                <Plus size={24} />
              </button>
            </div>
            {MOBILE_RIGHT.map((p) => <Tab key={p} {...byPath(p)} label={t(byPath(p).lk)} />)}
            <button
              onClick={() => setMore(true)}
              className={cx('flex flex-col items-center gap-0.5 text-[10.5px] font-medium', inMore ? 'text-ink' : 'text-mute')}
            >
              <span className={cx('flex h-8 w-12 items-center justify-center rounded-full', inMore && 'bg-soft')}>
                <LayoutGrid size={20} strokeWidth={inMore ? 2.2 : 1.8} />
              </span>
              {t('more')}
            </button>
          </div>
        </nav>

        <Sheet open={more} onClose={() => setMore(false)} title={t('more')}>
          <div className="grid grid-cols-2 gap-2.5 pb-3">
            {MORE.map((n) => (
              <button
                key={n.to}
                onClick={() => {
                  setMore(false)
                  navigate(n.to)
                }}
                className={cx(
                  'flex items-center gap-3 rounded-2xl border p-4 text-start transition active:scale-[0.98]',
                  loc.pathname === n.to ? 'border-ink bg-ink text-bg' : 'border-line bg-soft/50',
                )}
              >
                <n.icon size={20} />
                <span className="text-[15px] font-medium">{t(n.lk)}</span>
              </button>
            ))}
          </div>
        </Sheet>

        <QuickAdd open={quick !== null} initialKind={quick ?? 'task'} onClose={() => setQuick(null)} />
      </div>
    </QuickCtx.Provider>
  )
}

function Tab({ to, icon: Icon, label }: { to: string; icon: typeof Sun; label: ReactNode; lk?: Key }) {
  return (
    <NavLink
      to={to}
      end
      className={({ isActive }) =>
        cx('flex flex-col items-center gap-0.5 text-[10.5px] font-medium transition', isActive ? 'text-ink' : 'text-mute')
      }
    >
      {({ isActive }) => (
        <>
          <span className={cx('flex h-8 w-12 items-center justify-center rounded-full transition', isActive && 'bg-soft')}>
            <Icon size={20} strokeWidth={isActive ? 2.2 : 1.8} />
          </span>
          {label}
        </>
      )}
    </NavLink>
  )
}
