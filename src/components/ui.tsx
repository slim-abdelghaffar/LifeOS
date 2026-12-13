import { Check, X } from 'lucide-react'
import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export function Card({ className, children, onClick }: { className?: string; children: ReactNode; onClick?: () => void }) {
  return (
    <div
      onClick={onClick}
      className={cx(
        'rounded-[22px] border border-line bg-card p-4 shadow-card md:p-5',
        onClick && 'cursor-pointer transition hover:border-ink2/25 active:scale-[0.995]',
        className,
      )}
    >
      {children}
    </div>
  )
}

export function CardHeader({ title, right, sub }: { title: ReactNode; right?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-3 flex items-start justify-between gap-3">
      <div>
        <h3 className="text-[15px] font-semibold tracking-tight">{title}</h3>
        {sub && <p className="mt-0.5 text-xs text-mute">{sub}</p>}
      </div>
      {right}
    </div>
  )
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'soft' | 'ghost' | 'danger'; size?: 'sm' | 'md' }
export function Button({ variant = 'primary', size = 'md', className, ...p }: BtnProps) {
  return (
    <button
      {...p}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 rounded-full font-medium transition active:scale-[0.97] disabled:opacity-40',
        size === 'sm' ? 'h-8 px-3 text-xs' : 'h-11 px-5 text-sm',
        variant === 'primary' && 'bg-ink text-bg hover:opacity-90',
        variant === 'soft' && 'border border-line bg-soft text-ink hover:bg-line/60',
        variant === 'ghost' && 'text-ink2 hover:bg-soft',
        variant === 'danger' && 'bg-danger/10 text-danger hover:bg-danger/15',
        className,
      )}
    />
  )
}

export function IconButton({ className, ...p }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...p}
      className={cx(
        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink2 transition hover:bg-soft active:scale-95',
        className,
      )}
    />
  )
}

/** Circular progress ring (as in the week selector). */
export function Ring({ value, size = 34, stroke = 2.5, children, track = 'var(--line)', color = 'var(--accent)' }: {
  value: number; size?: number; stroke?: number; children?: ReactNode; track?: string; color?: string
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(1, value || 0))
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeDasharray={c} strokeDashoffset={c * (1 - v)} strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset .5s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-[11px] font-semibold tabular">{children}</div>
    </div>
  )
}

export function Bar({ value, className, color = 'var(--accent)' }: { value: number; className?: string; color?: string }) {
  return (
    <div className={cx('h-[3px] w-full overflow-hidden rounded-full bg-line', className)}>
      <div
        className="h-full rounded-full transition-[width] duration-500"
        style={{ width: `${Math.round(Math.max(0, Math.min(1, value || 0)) * 100)}%`, background: color }}
      />
    </div>
  )
}

/** Round check like in the reference (green filled when done). */
export function CheckCircle({ checked, onClick, size = 26, label }: { checked: boolean; onClick?: () => void; size?: number; label?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={checked}
      onClick={(e) => {
        e.stopPropagation()
        onClick?.()
        navigator.vibrate?.(8)
      }}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-full border-[1.5px] transition-all active:scale-90',
        checked ? 'border-ok bg-ok text-white' : 'border-mute/50 hover:border-ok',
      )}
      style={{ width: size, height: size }}
    >
      {checked && <Check size={size * 0.58} strokeWidth={3} />}
    </button>
  )
}

/** Pill tabs; the active pill is dark. */
export function Segmented<T extends string>({ value, onChange, options, className }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; className?: string
}) {
  return (
    <div className={cx('no-scrollbar inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-card p-1', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cx(
            'h-8 shrink-0 whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium transition',
            value === o.value ? 'bg-ink text-bg shadow-sm' : 'text-ink2 hover:bg-soft',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Chip({ active, children, onClick }: { active?: boolean; children: ReactNode; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'h-8 shrink-0 rounded-full border px-3 text-xs font-medium transition',
        active ? 'border-ink bg-ink text-bg' : 'border-line bg-card text-ink2 hover:bg-soft',
      )}
    >
      {children}
    </button>
  )
}

export function Badge({ children, tone = 'soft' }: { children: ReactNode; tone?: 'soft' | 'accent' | 'ok' | 'danger' }) {
  return (
    <span
      className={cx(
        'inline-flex h-5 items-center rounded-full px-2 text-[10.5px] font-semibold',
        tone === 'soft' && 'bg-soft text-ink2',
        tone === 'accent' && 'bg-accent/15 text-accent',
        tone === 'ok' && 'bg-ok-soft text-ok',
        tone === 'danger' && 'bg-danger/12 text-danger',
      )}
    >
      {children}
    </span>
  )
}

/** Bottom sheet on mobile, centered dialog on desktop. */
export function Sheet({ open, onClose, title, children, footer }: {
  open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative flex max-h-[92dvh] w-full animate-sheet flex-col rounded-t-[28px] border border-line bg-card shadow-2xl md:max-w-lg md:rounded-[28px]">
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-line md:hidden" />
        <div className="flex items-center justify-between px-5 pb-2 pt-3 md:pt-5">
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          <IconButton onClick={onClose} aria-label="close"><X size={18} /></IconButton>
        </div>
        <div className="overflow-y-auto px-5 pb-4">{children}</div>
        {footer && <div className="pb-safe border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

export function Field({ label, children, className }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="label">{label}</span>
      {children}
    </label>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-mute">{children}</p>
}

export function PageTitle({ title, sub, right }: { title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-3">
      <div>
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight md:text-[34px]">{title}</h1>
        {sub && <p className="mt-1 text-sm text-mute">{sub}</p>}
      </div>
      {right}
    </div>
  )
}
