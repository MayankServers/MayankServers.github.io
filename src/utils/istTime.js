// Dynamic Asia/Kolkata (IST) clock & smooth lighting preset resolver for AUTO (IST) mode.

export const WEATHER_MODES = ['dusk', 'drizzle', 'storm', 'auto']

export function getIstClockSnapshot(date = new Date()) {
  try {
    const timeParts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(date)

    const dateParts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).formatToParts(date)

    const pick = (parts, type) => parts.find((p) => p.type === type)?.value || ''
    const hh = pick(timeParts, 'hour').padStart(2, '0')
    const mm = pick(timeParts, 'minute').padStart(2, '0')
    const ss = pick(timeParts, 'second').padStart(2, '0')
    const day = pick(dateParts, 'weekday').toUpperCase()
    const dd = pick(dateParts, 'day').padStart(2, '0')
    const mon = pick(dateParts, 'month').toUpperCase()
    const yyyy = pick(dateParts, 'year')

    const hNum = Number(hh) % 24
    const mNum = Number(mm) || 0
    const sNum = Number(ss) || 0
    const hourFloat = hNum + mNum / 60 + sNum / 3600

    return {
      timeStr: `${hh}:${mm}:${ss}`,
      shortTime: `${hh}:${mm}`,
      dateStr: `${day} // ${dd} ${mon} ${yyyy}`,
      hourFloat,
    }
  } catch {
    return {
      timeStr: '--:--:--',
      shortTime: '--:--',
      dateStr: 'DEL // IST',
      hourFloat: 20.5,
    }
  }
}

export const ATMOSPHERE_PRESETS = {
  dusk: {
    phaseLabel: 'DUSK',
    fogColor: '#0b081b',
    fogDensity: 0.0148,
    hemiSky: '#3c3e98',
    hemiGround: '#180d22',
    hemiInt: 0.62,
    moonColor: '#7ea4f0',
    moonInt: 1.32,
    rimColor: '#ff762e',
    rimInt: 0.92,
    envInt: 0.56,
    exposure: 1.14,
    backdropTint: '#ffffff',
    backdropStrength: 0.0,
    puddleTint: '#101326',
    storm: 0.0,
    drizzle: 0.0,
    rainLevel: 0.12,
  },
  drizzle: {
    phaseLabel: 'DRIZZLE',
    fogColor: '#090b1d',
    fogDensity: 0.0172,
    hemiSky: '#2e4a8c',
    hemiGround: '#141028',
    hemiInt: 0.48,
    moonColor: '#6ea8f8',
    moonInt: 1.05,
    rimColor: '#5c9eff',
    rimInt: 0.44,
    envInt: 0.44,
    exposure: 1.06,
    backdropTint: '#8daeff',
    backdropStrength: 0.28,
    puddleTint: '#0e172c',
    storm: 0.0,
    drizzle: 1.0,
    rainLevel: 0.68,
  },
  storm: {
    phaseLabel: 'STORM',
    fogColor: '#050612',
    fogDensity: 0.0205,
    hemiSky: '#1c264f',
    hemiGround: '#0d0919',
    hemiInt: 0.36,
    moonColor: '#5d84d8',
    moonInt: 0.80,
    rimColor: '#4f7bff',
    rimInt: 0.22,
    envInt: 0.34,
    exposure: 0.98,
    backdropTint: '#556ca8',
    backdropStrength: 0.56,
    puddleTint: '#080e1f',
    storm: 1.0,
    drizzle: 0.4,
    rainLevel: 1.0,
  },
  // Six IST time-of-day anchors for smooth AUTO (IST) blending
  dawn: {
    phaseLabel: 'IST · DAWN',
    fogColor: '#1a1b36',
    fogDensity: 0.0155,
    hemiSky: '#7d92d9',
    hemiGround: '#322038',
    hemiInt: 0.68,
    moonColor: '#c2d4ff',
    moonInt: 1.15,
    rimColor: '#ff9ec2',
    rimInt: 0.85,
    envInt: 0.60,
    exposure: 1.16,
    backdropTint: '#c8c4ff',
    backdropStrength: 0.24,
    puddleTint: '#1b1d36',
    storm: 0.0,
    drizzle: 0.15,
    rainLevel: 0.10,
  },
  morning: {
    phaseLabel: 'IST · MORNING',
    fogColor: '#192a46',
    fogDensity: 0.0128,
    hemiSky: '#98c4f5',
    hemiGround: '#24304a',
    hemiInt: 0.82,
    moonColor: '#d9ecff',
    moonInt: 1.48,
    rimColor: '#ffd99e',
    rimInt: 0.78,
    envInt: 0.72,
    exposure: 1.22,
    backdropTint: '#a6cfff',
    backdropStrength: 0.30,
    puddleTint: '#182840',
    storm: 0.0,
    drizzle: 0.0,
    rainLevel: 0.04,
  },
  afternoon: {
    phaseLabel: 'IST · AFTERNOON',
    fogColor: '#282032',
    fogDensity: 0.0125,
    hemiSky: '#ffd9a8',
    hemiGround: '#302224',
    hemiInt: 0.84,
    moonColor: '#ffe0b3',
    moonInt: 1.52,
    rimColor: '#ffae52',
    rimInt: 1.05,
    envInt: 0.72,
    exposure: 1.22,
    backdropTint: '#ffd6a1',
    backdropStrength: 0.26,
    puddleTint: '#251e2c',
    storm: 0.0,
    drizzle: 0.0,
    rainLevel: 0.0,
  },
  sunset: {
    phaseLabel: 'IST · SUNSET',
    fogColor: '#1a0f22',
    fogDensity: 0.0145,
    hemiSky: '#7c4598',
    hemiGround: '#2c1520',
    hemiInt: 0.68,
    moonColor: '#ffbe94',
    moonInt: 1.24,
    rimColor: '#ff6f3c',
    rimInt: 1.18,
    envInt: 0.62,
    exposure: 1.16,
    backdropTint: '#ffb284',
    backdropStrength: 0.22,
    puddleTint: '#211226',
    storm: 0.0,
    drizzle: 0.0,
    rainLevel: 0.06,
  },
  evening: {
    phaseLabel: 'IST · EVENING',
    fogColor: '#0e081f',
    fogDensity: 0.0152,
    hemiSky: '#4f2fa8',
    hemiGround: '#1a0c26',
    hemiInt: 0.60,
    moonColor: '#9b8aff',
    moonInt: 1.22,
    rimColor: '#ff36b8',
    rimInt: 0.86,
    envInt: 0.56,
    exposure: 1.13,
    backdropTint: '#d87bff',
    backdropStrength: 0.20,
    puddleTint: '#140c29',
    storm: 0.0,
    drizzle: 0.12,
    rainLevel: 0.14,
  },
  night: {
    phaseLabel: 'IST · NIGHT',
    fogColor: '#060a1c',
    fogDensity: 0.0168,
    hemiSky: '#1c3e80',
    hemiGround: '#0a0d20',
    hemiInt: 0.44,
    moonColor: '#5ec8ff',
    moonInt: 0.98,
    rimColor: '#00e5ff',
    rimInt: 0.55,
    envInt: 0.44,
    exposure: 1.06,
    backdropTint: '#5b8cff',
    backdropStrength: 0.36,
    puddleTint: '#091228',
    storm: 0.0,
    drizzle: 0.25,
    rainLevel: 0.22,
  },
}

// Resolve real IST hour into a phase preset key
export function getIstPhaseKey(hourFloat = getIstClockSnapshot().hourFloat) {
  if (hourFloat >= 5.0 && hourFloat < 7.5) return 'dawn'
  if (hourFloat >= 7.5 && hourFloat < 11.5) return 'morning'
  if (hourFloat >= 11.5 && hourFloat < 16.5) return 'afternoon'
  if (hourFloat >= 16.5 && hourFloat < 19.0) return 'sunset'
  if (hourFloat >= 19.0 && hourFloat < 21.5) return 'evening'
  return 'night'
}

export function resolveAtmosphere(weatherMode, date = new Date()) {
  if (weatherMode === 'auto') {
    const snap = getIstClockSnapshot(date)
    const key = getIstPhaseKey(snap.hourFloat)
    return { key, ...ATMOSPHERE_PRESETS[key] }
  }
  const preset = ATMOSPHERE_PRESETS[weatherMode] || ATMOSPHERE_PRESETS.dusk
  return { key: weatherMode, ...preset }
}
