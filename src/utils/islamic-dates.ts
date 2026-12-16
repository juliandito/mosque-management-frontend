const timeZone = 'Asia/Jakarta'
const jakartaFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

export function jakartaParts(date = new Date()): {
  date: string
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
} {
  if (!Number.isFinite(date.getTime())) throw new RangeError('Tanggal tidak valid.')
  const parts = Object.fromEntries(
    jakartaFormatter.formatToParts(date).map((p) => [p.type, p.value]),
  )
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  }
}

export function hijriDate(date = new Date(), offset = 0): string {
  if (!Number.isFinite(date.getTime()) || !Number.isInteger(offset) || Math.abs(offset) > 30) {
    throw new RangeError('Tanggal atau koreksi Hijriah tidak valid.')
  }
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      timeZone,
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    })
      .formatToParts(new Date(date.getTime() + offset * 86_400_000))
      .map((part) => [part.type, part.value]),
  )
  const months = [
    'Muharam',
    'Safar',
    'Rabiulawal',
    'Rabiulakhir',
    'Jumadilawal',
    'Jumadilakhir',
    'Rajab',
    'Syakban',
    'Ramadan',
    'Syawal',
    'Zulkaidah',
    'Zulhijah',
  ]
  return `${parts.day} ${months[Number(parts.month) - 1]} ${parts.year} H`
}

export function gregorianDate(date = new Date()): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

/** Returns the next occurrence on or after the Jakarta calendar date, including today. */
export function nextWeekday(day: number, date = new Date()): string {
  if (!Number.isInteger(day) || day < 0 || day > 6)
    throw new RangeError('Hari harus antara 0 dan 6.')
  const localDate = new Date(`${jakartaParts(date).date}T00:00:00Z`)
  localDate.setUTCDate(localDate.getUTCDate() + ((day - localDate.getUTCDay() + 7) % 7))
  return localDate.toISOString().slice(0, 10)
}

export function nextFriday(date = new Date()): string {
  return nextWeekday(5, date)
}

const radians = (degrees: number): number => (degrees * Math.PI) / 180
const degrees = (radiansValue: number): number => (radiansValue * 180) / Math.PI
const sin = (angle: number): number => Math.sin(radians(angle))
const cos = (angle: number): number => Math.cos(radians(angle))
const tan = (angle: number): number => Math.tan(radians(angle))
const wrap = (value: number): number => ((value % 360) + 360) % 360

/** NOAA solar coordinates; all angles are in degrees and the equation of time in minutes. */
function solarCoordinates(julianDay: number): { declination: number; equation: number } {
  const t = (julianDay - 2451545) / 36525
  const longitude = wrap(280.46646 + t * (36000.76983 + t * 0.0003032))
  const anomaly = wrap(357.52911 + t * (35999.05029 - 0.0001537 * t))
  const eccentricity = 0.016708634 - t * (0.000042037 + 0.0000001267 * t)
  const center =
    sin(anomaly) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    sin(2 * anomaly) * (0.019993 - 0.000101 * t) +
    sin(3 * anomaly) * 0.000289
  const omega = 125.04 - 1934.136 * t
  const apparentLongitude = longitude + center - 0.00569 - 0.00478 * sin(omega)
  const obliquity =
    23 +
    (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60 +
    0.00256 * cos(omega)
  const declination = degrees(Math.asin(sin(obliquity) * sin(apparentLongitude)))
  const y = tan(obliquity / 2) ** 2
  const equation =
    4 *
    degrees(
      y * sin(2 * longitude) -
        2 * eccentricity * sin(anomaly) +
        4 * eccentricity * y * sin(anomaly) * cos(2 * longitude) -
        0.5 * y ** 2 * sin(4 * longitude) -
        1.25 * eccentricity ** 2 * sin(2 * anomaly),
    )
  return { declination, equation }
}

export function prayerTimes(
  date: string,
): { name: string; icon: string; time: string; minutes: number }[] {
  const timestamp = Date.parse(`${date}T00:00:00Z`)
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10) !== date
  ) {
    throw new RangeError('Tanggal harus berformat YYYY-MM-DD yang valid.')
  }
  const latitude = -6.2385
  const longitude = 106.82
  const julianDay = timestamp / 86_400_000 + 2440587.5
  let solar = solarCoordinates(julianDay + 0.5 - 7 / 24)
  let noon = 720 - 4 * longitude - solar.equation + 7 * 60
  solar = solarCoordinates(julianDay + (noon - 7 * 60) / 1440)
  noon = 720 - 4 * longitude - solar.equation + 7 * 60
  function hourAngle(altitude: number): number {
    const ratio =
      (sin(altitude) - sin(latitude) * sin(solar.declination)) /
      (cos(latitude) * cos(solar.declination))
    return degrees(Math.acos(Math.max(-1, Math.min(1, ratio)))) * 4
  }
  const asrAltitude = degrees(Math.atan(1 / (1 + tan(Math.abs(latitude - solar.declination)))))
  const events: [string, string, number, boolean][] = [
    ['Subuh', '🌙', noon - hourAngle(-20), false],
    ['Terbit', '🌅', noon - hourAngle(-0.833), true],
    ['Dzuhur', '☀️', noon, false],
    ['Ashar', '🌤️', noon + hourAngle(asrAltitude), false],
    ['Maghrib', '🌇', noon + hourAngle(-0.833), false],
    ['Isya', '🌌', noon + hourAngle(-18), false],
  ]
  return events.map(([name, icon, raw, sunrise]) => {
    // Conservative minute rounding plus Kemenag's two-minute ihtiyat.
    const minutes = (((sunrise ? Math.floor(raw) - 2 : Math.ceil(raw) + 2) % 1440) + 1440) % 1440
    return {
      name,
      icon,
      minutes,
      time: `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`,
    }
  })
}
