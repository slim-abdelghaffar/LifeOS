/** Dates are handled as local 'YYYY-MM-DD' strings (device time zone, Africa/Tunis by default). */

const pad = (n: number) => String(n).padStart(2, '0')

export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const todayISO = () => toISO(new Date())
export const fromISO = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const addDays = (iso: string, n: number) => {
  const d = fromISO(iso)
  d.setDate(d.getDate() + n)
  return toISO(d)
}
/** 0 = Sunday … 6 = Saturday */
export const weekday = (iso: string) => fromISO(iso).getDay()
/** Weeks start on Monday. */
export const startOfWeek = (iso: string) => addDays(iso, -((weekday(iso) + 6) % 7))
export const weekDates = (iso: string) => {
  const s = startOfWeek(iso)
  return Array.from({ length: 7 }, (_, i) => addDays(s, i))
}
export const diffDays = (a: string, b: string) =>
  Math.round((fromISO(a).getTime() - fromISO(b).getTime()) / 86_400_000)

const loc = (lang: string) => (lang === 'ar' ? 'ar-TN' : 'en-GB')

export const fmt = (iso: string, lang: string, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(loc(lang), o).format(fromISO(iso))

export const fmtTime = (d: Date, lang: string) =>
  new Intl.DateTimeFormat(loc(lang), { hour: '2-digit', minute: '2-digit', hour12: false }).format(d)

export function hijri(iso: string, lang: string) {
  try {
    return new Intl.DateTimeFormat(`${lang === 'ar' ? 'ar-TN' : 'en'}-u-ca-islamic-umalqura`, {
      day: 'numeric', month: 'long', year: 'numeric',
    }).format(fromISO(iso))
  } catch {
    return ''
  }
}

export const nowHHMM = () => {
  const d = new Date()
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
