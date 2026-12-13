import { useState } from 'react'
import { fmt } from '@/lib/dates'
import type { Series } from '@/lib/trackers'

/**
 * Minimal SVG chart in the app's style.
 * bars: daily totals (water, steps). line: measurements (weight, sleep). Gaps = no data.
 * Time always runs left → right, also in Arabic.
 */
export function Chart({ data, type, goal, color = 'var(--accent)', lang, unit }: {
  data: Series; type: 'bar' | 'line'; goal?: number | null; color?: string; lang: string; unit?: string | null
}) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 640
  const H = 220
  const P = { l: 36, r: 12, t: 14, b: 26 }
  const vals = data.map((d) => d.value).filter((v): v is number => v !== null)
  const hasData = vals.length > 0
  let lo = type === 'line' && hasData ? Math.min(...vals, goal ?? Infinity) : 0
  let hi = Math.max(...(hasData ? vals : [1]), goal ?? 0, 1)
  if (type === 'line') {
    const pad = (hi - lo) * 0.15 || 1
    lo = Math.max(0, lo - pad)
    hi += pad
  } else hi *= 1.1
  const iw = W - P.l - P.r
  const ih = H - P.t - P.b
  const x = (i: number) => P.l + (data.length === 1 ? iw / 2 : (i * iw) / (data.length - 1))
  const bw = Math.max(2, Math.min(28, (iw / data.length) * 0.62))
  const xb = (i: number) => P.l + (i + 0.5) * (iw / data.length)
  const y = (v: number) => P.t + ih - ((v - lo) / (hi - lo || 1)) * ih
  const ticks = [lo, (lo + hi) / 2, hi]
  const labelEvery = Math.ceil(data.length / 6)
  const fmtNum = (n: number) => (Math.abs(n) >= 1000 ? `${Math.round(n / 100) / 10}k` : `${Math.round(n * 10) / 10}`)

  // Measurements are not taken every day: connect the points that exist.
  const segments: string[] = []
  if (type === 'line') {
    const pts = data.map((d, i) => (d.value === null ? null : `${x(i).toFixed(1)},${y(d.value).toFixed(1)}`)).filter(Boolean)
    if (pts.length > 1) segments.push('M' + pts.join('L'))
  }
  const dayLabel = (iso: string) => `${Number(iso.slice(8, 10))}/${Number(iso.slice(5, 7))}`

  const h = hover !== null ? data[hover] : null

  return (
    <div dir="ltr" className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" onMouseLeave={() => setHover(null)}>
        {ticks.map((v, i) => (
          <g key={i}>
            <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth={1} />
            <text x={P.l - 6} y={y(v) + 3.5} textAnchor="end" fontSize={10} fill="var(--mute)">{fmtNum(v)}</text>
          </g>
        ))}
        {goal ? (
          <g>
            <line x1={P.l} x2={W - P.r} y1={y(goal)} y2={y(goal)} stroke="var(--ok)" strokeWidth={1.5} strokeDasharray="5 4" />
          </g>
        ) : null}

        {type === 'bar' &&
          data.map((d, i) =>
            d.value !== null ? (
              <rect
                key={d.date}
                x={xb(i) - bw / 2}
                y={y(d.value)}
                width={bw}
                height={Math.max(1.5, P.t + ih - y(d.value))}
                rx={Math.min(6, bw / 2)}
                fill={color}
                opacity={hover === null || hover === i ? 1 : 0.45}
              />
            ) : null,
          )}

        {type === 'line' && (
          <>
            {segments.map((p, i) => <path key={i} d={p} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />)}
            {data.map((d, i) =>
              d.value !== null ? <circle key={d.date} cx={x(i)} cy={y(d.value)} r={hover === i ? 5 : data.length > 45 ? 0 : 3} fill="var(--card)" stroke={color} strokeWidth={2} /> : null,
            )}
          </>
        )}

        {data.map((d, i) =>
          i % labelEvery === 0 || i === data.length - 1 ? (
            <text key={d.date} x={type === 'bar' ? xb(i) : x(i)} y={H - 8} textAnchor="middle" fontSize={10} fill="var(--mute)">
              {dayLabel(d.date)}
            </text>
          ) : null,
        )}

        {/* hover/touch zones */}
        {data.map((d, i) => (
          <rect
            key={`h${d.date}`}
            x={P.l + (i * iw) / data.length}
            y={P.t}
            width={iw / data.length}
            height={ih}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
            onTouchStart={() => setHover(i)}
          />
        ))}
      </svg>
      {h && (
        <div className="pointer-events-none absolute right-2 top-0 rounded-lg bg-ink px-2.5 py-1 text-[11px] font-medium text-bg shadow">
          {fmt(h.date, lang, { weekday: 'short', day: 'numeric', month: 'short' })} · {h.value === null ? '—' : `${h.value} ${unit ?? ''}`}
        </div>
      )}
      {!hasData && <div className="absolute inset-0 flex items-center justify-center text-sm text-mute">—</div>}
    </div>
  )
}
