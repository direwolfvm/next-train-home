import { NextRequest, NextResponse } from 'next/server'
import { parseOpenMeteo } from '@/lib/weather'

// Open-Meteo needs no API key. Its free tier allows 10,000 calls a day for
// non-commercial use; we stay far under that:
//  - coordinates are rounded to 2 decimals (about 1 km), so nearby stations
//    share one cached answer;
//  - the upstream response is cached on the server for 15 minutes, which is
//    how often Open-Meteo's current conditions change;
//  - browsers may reuse our answer for 10 minutes.
// That caps us at 96 upstream calls a day per location, however many screens
// are open.
const REVALIDATE_SECONDS = 15 * 60

const FIELDS = [
  'current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day',
  'hourly=temperature_2m,precipitation_probability,weather_code,is_day',
  'daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
  'temperature_unit=fahrenheit',
  'wind_speed_unit=mph',
  'precipitation_unit=inch',
  'timezone=auto',
  'timeformat=unixtime',
  'forecast_days=4',
  'forecast_hours=13',
].join('&')

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const lat = Number(params.get('lat'))
  const lon = Number(params.get('lon'))
  if (!params.get('lat') || !params.get('lon') || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return NextResponse.json({ error: 'lat and lon are required' }, { status: 400 })
  }

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&${FIELDS}`
  try {
    const res = await fetch(url, { next: { revalidate: REVALIDATE_SECONDS } })
    if (!res.ok) {
      return NextResponse.json({ error: `Weather service error: ${res.status}` }, { status: 502 })
    }
    const weather = parseOpenMeteo(await res.json(), Date.now())
    return NextResponse.json(weather, {
      headers: { 'Cache-Control': 'public, max-age=600' },
    })
  } catch (err) {
    console.error('Weather fetch error:', err)
    return NextResponse.json({ error: 'Failed to fetch weather' }, { status: 502 })
  }
}
