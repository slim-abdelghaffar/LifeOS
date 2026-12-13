import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'adhan'

export const PRAYERS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
export type PrayerKey = (typeof PRAYERS)[number]

/**
 * Computed on the device (works offline).
 * Tunisia uses 18° for Fajr and Isha and the Shafi'i Asr. Small differences with the
 * official calendar can be corrected with per-prayer minute offsets in Settings.
 */
export function prayerTimes(date: Date, lat: number, lng: number, offsets: Record<string, number> = {}) {
  const params = CalculationMethod.Other()
  params.fajrAngle = 18
  params.ishaAngle = 18
  params.madhab = Madhab.Shafi
  params.adjustments = {
    fajr: offsets.fajr ?? 0, sunrise: offsets.sunrise ?? 0, dhuhr: offsets.dhuhr ?? 0,
    asr: offsets.asr ?? 0, maghrib: offsets.maghrib ?? 0, isha: offsets.isha ?? 0,
  }
  const p = new PrayerTimes(new Coordinates(lat, lng), date, params)
  return PRAYERS.map((key) => ({ key, time: p[key] as Date }))
}

export function nextPrayer(lat: number, lng: number, offsets?: Record<string, number>) {
  const now = new Date()
  const today = prayerTimes(now, lat, lng, offsets).filter((p) => p.key !== 'sunrise')
  const next = today.find((p) => p.time > now)
  if (next) return next
  const tomorrow = new Date(now)
  tomorrow.setDate(now.getDate() + 1)
  return prayerTimes(tomorrow, lat, lng, offsets)[0]
}
