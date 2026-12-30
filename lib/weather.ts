// Weather for the board, from Open-Meteo (https://open-meteo.com): free, no
// API key, and one request returns current conditions plus hourly and daily
// forecasts. Its data updates about every 15 minutes, so that is how often
// we ask (see app/api/weather/route.ts).

export interface WeatherNow {
  time: number // unix seconds
  tempF: number
  feelsLikeF: number
  humidity: number
  precipIn: number // in the last 15 minutes
  code: number // WMO weather code
  isDay: boolean
  windMph: number
  windDirDeg: number // direction the wind comes FROM
  gustMph: number
}

export interface WeatherHour {
  time: number
  tempF: number
  precipChance: number
  code: number
  isDay: boolean
}

export interface WeatherDay {
  time: number
  code: number
  highF: number
  lowF: number
  precipChance: number
}

export interface Weather {
  now: WeatherNow
  hours: WeatherHour[]
  days: WeatherDay[]
  fetchedAt: number // unix ms, when our server got it
}

// Washington, DC: used until the station list (which has coordinates) loads.
export const DEFAULT_COORDS = { lat: 38.9, lon: -77.04 }

const WMO: Record<number, { label: string; day: string; night?: string }> = {
  0: { label: 'Clear', day: '☀️', night: '🌙' },
  1: { label: 'Mostly clear', day: '🌤️', night: '🌙' },
  2: { label: 'Partly cloudy', day: '⛅', night: '☁️' },
  3: { label: 'Overcast', day: '☁️' },
  45: { label: 'Fog', day: '🌫️' },
  48: { label: 'Freezing fog', day: '🌫️' },
  51: { label: 'Light drizzle', day: '🌦️', night: '🌧️' },
  53: { label: 'Drizzle', day: '🌦️', night: '🌧️' },
  55: { label: 'Heavy drizzle', day: '🌧️' },
  56: { label: 'Freezing drizzle', day: '🌧️' },
  57: { label: 'Freezing drizzle', day: '🌧️' },
  61: { label: 'Light rain', day: '🌦️', night: '🌧️' },
  63: { label: 'Rain', day: '🌧️' },
  65: { label: 'Heavy rain', day: '🌧️' },
  66: { label: 'Freezing rain', day: '🌧️' },
  67: { label: 'Freezing rain', day: '🌧️' },
  71: { label: 'Light snow', day: '🌨️' },
  73: { label: 'Snow', day: '🌨️' },
  75: { label: 'Heavy snow', day: '❄️' },
  77: { label: 'Snow grains', day: '🌨️' },
  80: { label: 'Showers', day: '🌦️', night: '🌧️' },
  81: { label: 'Showers', day: '🌧️' },
  82: { label: 'Heavy showers', day: '🌧️' },
  85: { label: 'Snow showers', day: '🌨️' },
  86: { label: 'Heavy snow showers', day: '❄️' },
  95: { label: 'Thunderstorm', day: '⛈️' },
  96: { label: 'Thunderstorm, hail', day: '⛈️' },
  99: { label: 'Thunderstorm, hail', day: '⛈️' },
}

export function skyLabel(code: number): string {
  return WMO[code]?.label ?? 'Unknown'
}

export function skyIcon(code: number, isDay = true): string {
  const w = WMO[code]
  if (!w) return '🌡️'
  return isDay ? w.day : (w.night ?? w.day)
}

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']

/** 326 → "NW": the direction the wind is coming from, to the nearest of 8 points. */
export function compass(deg: number): string {
  return COMPASS[Math.round((((deg % 360) + 360) % 360) / 45) % 8]
}

/** What is falling right now, in words. */
export function precipLabel(now: WeatherNow): string {
  if (now.precipIn <= 0) return 'None'
  const snow = [71, 73, 75, 77, 85, 86].includes(now.code)
  // precipIn covers 15 minutes; show an hourly rate.
  const rate = now.precipIn * 4
  const amount = rate < 0.01 ? 'trace' : `${rate.toFixed(2)} in/hr`
  return `${snow ? 'Snow' : 'Rain'}, ${amount}`
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseOpenMeteo(d: any, fetchedAt: number): Weather {
  const c = d.current
  const h = d.hourly
  const dy = d.daily
  return {
    now: {
      time: c.time,
      tempF: c.temperature_2m,
      feelsLikeF: c.apparent_temperature,
      humidity: c.relative_humidity_2m,
      precipIn: c.precipitation,
      code: c.weather_code,
      isDay: c.is_day === 1,
      windMph: c.wind_speed_10m,
      windDirDeg: c.wind_direction_10m,
      gustMph: c.wind_gusts_10m,
    },
    hours: (h.time as number[]).map((time, i) => ({
      time,
      tempF: h.temperature_2m[i],
      precipChance: h.precipitation_probability[i] ?? 0,
      code: h.weather_code[i],
      isDay: h.is_day[i] === 1,
    })),
    days: (dy.time as number[]).map((time, i) => ({
      time,
      code: dy.weather_code[i],
      highF: dy.temperature_2m_max[i],
      lowF: dy.temperature_2m_min[i],
      precipChance: dy.precipitation_probability_max[i] ?? 0,
    })),
    fetchedAt,
  }
}
