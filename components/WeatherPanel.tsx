'use client'

import { useEffect, useState } from 'react'
import { Weather, compass, precipLabel, skyIcon, skyLabel } from '@/lib/weather'

// The server caches Open-Meteo for 15 minutes, so asking more often than
// that would only return the same answer.
const REFRESH_MS = 15 * 60_000
const ROTATE_MS = 12_000
const HOURS_SHOWN = 6

type View = 'hours' | 'days'

function useWeather(lat: number, lon: number): { weather: Weather | null; failed: boolean } {
  const [weather, setWeather] = useState<Weather | null>(null)
  const [failed, setFailed] = useState(false)
  // Round here too, so a station switch within the same ~1 km does not refetch.
  const latKey = lat.toFixed(2)
  const lonKey = lon.toFixed(2)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const res = await fetch(`/api/weather?lat=${latKey}&lon=${lonKey}`)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = (await res.json()) as Weather
        if (!cancelled) {
          setWeather(data)
          setFailed(false)
        }
      } catch {
        // Keep showing the last reading; flag it only if we have none.
        if (!cancelled) setFailed(true)
      }
    }
    load()
    const t = setInterval(load, REFRESH_MS)
    return () => {
      cancelled = true
      clearInterval(t)
    }
  }, [latKey, lonKey])

  return { weather, failed }
}

function hourLabel(unix: number): string {
  const h = new Date(unix * 1000).getHours()
  return `${h % 12 || 12}${h >= 12 ? 'p' : 'a'}`
}

function dayLabel(unix: number, index: number): string {
  if (index === 0) return 'Today'
  return new Date(unix * 1000).toLocaleDateString('en-US', { weekday: 'short' })
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] text-slate-500 uppercase tracking-widest leading-tight">{label}</p>
      <p className="text-sm font-medium text-slate-800 dark:text-slate-200 leading-snug truncate">{children}</p>
    </div>
  )
}

export default function WeatherPanel({ lat, lon, place }: { lat: number; lon: number; place: string }) {
  const { weather, failed } = useWeather(lat, lon)
  const [view, setView] = useState<View>('hours')
  const [paused, setPaused] = useState(false)

  // The forecast strip alternates between the next hours and the next days.
  useEffect(() => {
    if (paused) return
    const t = setInterval(() => setView(v => (v === 'hours' ? 'days' : 'hours')), ROTATE_MS)
    return () => clearInterval(t)
  }, [paused])

  const frame = 'rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 px-4 py-3'

  if (!weather) {
    return (
      <section className={frame} aria-label="Weather">
        <p className="text-xs text-slate-500 uppercase tracking-widest">Weather</p>
        <p className="text-sm text-slate-400 dark:text-slate-600 mt-1">
          {failed ? 'Weather is unavailable right now' : 'Loading…'}
        </p>
      </section>
    )
  }

  const { now } = weather
  const nowSec = Date.now() / 1000
  // Hours still ahead of us, even if the cached response is a little old.
  const hours = weather.hours.filter(h => h.time > nowSec).slice(0, HOURS_SHOWN)
  const days = weather.days.slice(0, 4)
  const today = days[0]

  function pick(next: View) {
    setView(next)
    setPaused(true) // a manual choice sticks
  }

  return (
    <section className={frame} aria-label={`Weather near ${place}`}>
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs text-slate-500 uppercase tracking-widest truncate">Weather · {place}</p>
        <div className="flex items-center gap-1 shrink-0" role="tablist" aria-label="Forecast">
          {(['hours', 'days'] as const).map(v => (
            <button
              key={v}
              role="tab"
              aria-selected={view === v}
              onClick={() => pick(v)}
              className={`px-2 py-0.5 rounded-md text-[11px] font-medium uppercase tracking-wider transition-colors ${
                view === v
                  ? 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200'
                  : 'text-slate-400 dark:text-slate-600 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              {v === 'hours' ? 'Hourly' : 'Daily'}
            </button>
          ))}
        </div>
      </div>

      {/* Right now */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-4xl leading-none" aria-hidden>{skyIcon(now.code, now.isDay)}</span>
          <div>
            <p className="text-3xl font-bold text-slate-900 dark:text-slate-100 leading-none tabular-nums">
              {Math.round(now.tempF)}°
            </p>
            <p className="text-xs text-slate-500 mt-1">Feels {Math.round(now.feelsLikeF)}°</p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1.5 flex-1 min-w-0">
          <Stat label="Sky">{skyLabel(now.code)}</Stat>
          <Stat label="Precip">{precipLabel(now)}</Stat>
          <Stat label="Wind">
            <span
              className="inline-block mr-1"
              // The arrow points the way the wind is blowing (from → to).
              style={{ transform: `rotate(${now.windDirDeg + 180}deg)` }}
              aria-hidden
            >
              ↑
            </span>
            {Math.round(now.windMph)} mph {compass(now.windDirDeg)}
          </Stat>
          <Stat label={today ? 'High / Low' : 'Gusts'}>
            {today ? `${Math.round(today.highF)}° / ${Math.round(today.lowF)}°` : `${Math.round(now.gustMph)} mph`}
          </Stat>
        </div>
      </div>

      {/* Forecast strip */}
      <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-800/60 grid grid-flow-col auto-cols-fr gap-1 text-center">
        {view === 'hours'
          ? hours.map(h => (
              <div key={h.time} className="min-w-0">
                <p className="text-[11px] text-slate-500 leading-tight">{hourLabel(h.time)}</p>
                <p className="text-lg leading-tight" aria-hidden>{skyIcon(h.code, h.isDay)}</p>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200 tabular-nums leading-tight">
                  {Math.round(h.tempF)}°
                </p>
                <p className={`text-[11px] tabular-nums leading-tight ${h.precipChance >= 30 ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400 dark:text-slate-600'}`}>
                  {h.precipChance}%
                </p>
              </div>
            ))
          : days.map((d, i) => (
              <div key={d.time} className="min-w-0">
                <p className="text-[11px] text-slate-500 leading-tight">{dayLabel(d.time, i)}</p>
                <p className="text-lg leading-tight" aria-hidden>{skyIcon(d.code)}</p>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200 tabular-nums leading-tight">
                  {Math.round(d.highF)}° <span className="text-slate-400 dark:text-slate-500">{Math.round(d.lowF)}°</span>
                </p>
                <p className={`text-[11px] tabular-nums leading-tight ${d.precipChance >= 30 ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400 dark:text-slate-600'}`}>
                  {d.precipChance}%
                </p>
              </div>
            ))}
      </div>
    </section>
  )
}
