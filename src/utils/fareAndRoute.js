const routeCache = new Map()

const OSRM_TIMEOUT_MS = 2500

export function roundQuarter(n) {
  return Math.round(n * 4) / 4
}

export function formatPeso(amount) {
  if (!Number.isFinite(amount)) {
    return '₱0'
  }
  const normalized = Number(amount.toFixed(2))
  if (Number.isInteger(normalized)) {
    return `₱${normalized.toLocaleString('en-PH')}`
  }
  return `₱${normalized.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180
  const earthRadiusKm = 6371
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return earthRadiusKm * c
}

function buildFallbackRoute(origin, dest) {
  const straightKm = haversineKm(origin.lat, origin.lng, dest.lat, dest.lng)
  const distanceKm = Number((straightKm * 1.35).toFixed(2))
  const durationMin = Math.max(2, Math.round((distanceKm / 18) * 60))
  return {
    distanceKm,
    durationMin,
    coordinates: [
      [origin.lat, origin.lng],
      [dest.lat, dest.lng],
    ],
    source: 'fallback',
  }
}

export async function getRouteInfo(origin, dest) {
  if (!origin || !dest) {
    return {
      distanceKm: 0,
      durationMin: 0,
      coordinates: [],
      source: 'same',
    }
  }

  if (origin.id === dest.id) {
    return {
      distanceKm: 0,
      durationMin: 0,
      coordinates: [[origin.lat, origin.lng]],
      source: 'same',
    }
  }

  const cacheKey = `${origin.id}-${dest.id}`
  if (routeCache.has(cacheKey)) {
    return routeCache.get(cacheKey)
  }

  const controller = new AbortController()
  const timeoutId = setTimeout(() => {
    controller.abort()
  }, OSRM_TIMEOUT_MS)

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${dest.lng},${dest.lat}?overview=full&geometries=geojson`
    const response = await fetch(url, { signal: controller.signal })
    if (!response.ok) {
      throw new Error('OSRM request failed')
    }
    const data = await response.json()
    const primaryRoute = data?.routes?.[0]
    const rawCoords = primaryRoute?.geometry?.coordinates
    if (
      data?.code !== 'Ok' ||
      !primaryRoute ||
      !Number.isFinite(primaryRoute.distance) ||
      !Number.isFinite(primaryRoute.duration) ||
      !Array.isArray(rawCoords) ||
      rawCoords.length < 2
    ) {
      throw new Error('Invalid OSRM payload')
    }

    const coordinates = rawCoords.map(([lng, lat]) => [lat, lng])
    const distanceKm = Number((primaryRoute.distance / 1000).toFixed(2))
    const durationMin = Math.max(2, Math.round(primaryRoute.duration / 60))

    const result = {
      distanceKm,
      durationMin,
      coordinates,
      source: 'osrm',
    }
    routeCache.set(cacheKey, result)
    return result
  } catch {
    const fallbackResult = buildFallbackRoute(origin, dest)
    routeCache.set(cacheKey, fallbackResult)
    return fallbackResult
  } finally {
    clearTimeout(timeoutId)
  }
}

export function calculateFares(
  distanceKm,
  { paxCount = 2, isDiscounted = false } = {},
) {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0.05) {
    return {
      isSamePoint: true,
      distanceKm: 0,
      tricycle: {
        regular: 0,
        final: 0,
        breakdown: 'Same origin and destination',
      },
      traditionalJeepney: {
        regular: 0,
        final: 0,
        breakdown: 'Same origin and destination',
      },
      modernJeepney: {
        regular: 0,
        final: 0,
        breakdown: 'Same origin and destination',
      },
      savingsTraditional: 0,
      savingsModern: 0,
    }
  }

  const extraTrikeKm = Math.ceil(Math.max(0, distanceKm - 1))
  const trikePaxExtra = paxCount === 3 ? 10 : 0
  const trikeBase = 35 + extraTrikeKm * 10 + trikePaxExtra
  const trikeFinal = isDiscounted ? roundQuarter(trikeBase * 0.8) : trikeBase

  const trikeParts = ['₱35 (1st km)']
  if (extraTrikeKm > 0) {
    trikeParts.push(`+ ₱${extraTrikeKm * 10} (${extraTrikeKm} extra km × ₱10)`)
  }
  if (trikePaxExtra > 0) {
    trikeParts.push('+ ₱10 (3rd pax)')
  }
  if (isDiscounted) {
    trikeParts.push('− 20% discount')
  }

  const extraJeepKm = Math.max(0, distanceKm - 4)

  const tradBase = 14 + extraJeepKm * 2
  const tradRegular = roundQuarter(tradBase)
  const tradFinal = isDiscounted ? roundQuarter(tradBase * 0.8) : tradRegular
  const tradParts = ['₱14 (1st 4 km)']
  if (extraJeepKm > 0) {
    tradParts.push(`+ ${formatPeso(roundQuarter(extraJeepKm * 2))} (${extraJeepKm.toFixed(1)} km × ₱2)`)
  }
  if (isDiscounted) {
    tradParts.push('− 20% discount')
  }

  const modernBase = 17 + extraJeepKm * 2.4
  const modernRegular = roundQuarter(modernBase)
  const modernFinal = isDiscounted
    ? roundQuarter(modernBase * 0.8)
    : modernRegular
  const modernParts = ['₱17 (1st 4 km)']
  if (extraJeepKm > 0) {
    modernParts.push(`+ ${formatPeso(roundQuarter(extraJeepKm * 2.4))} (${extraJeepKm.toFixed(1)} km × ₱2.40)`)
  }
  if (isDiscounted) {
    modernParts.push('− 20% discount')
  }

  return {
    isSamePoint: false,
    distanceKm,
    tricycle: {
      regular: trikeBase,
      final: trikeFinal,
      breakdown: trikeParts.join(' '),
    },
    traditionalJeepney: {
      regular: tradRegular,
      final: tradFinal,
      breakdown: tradParts.join(' '),
    },
    modernJeepney: {
      regular: modernRegular,
      final: modernFinal,
      breakdown: modernParts.join(' '),
    },
    savingsTraditional: Math.max(0, roundQuarter(trikeFinal - tradFinal)),
    savingsModern: Math.max(0, roundQuarter(trikeFinal - modernFinal)),
  }
}

export function evaluateOvercharge(quotedInput, officialFare) {
  const raw = String(quotedInput ?? '').trim()
  if (!raw) {
    return {
      isValid: false,
      reason: 'empty',
      message: '',
    }
  }

  const quoted = Number.parseFloat(raw)
  if (!Number.isFinite(quoted) || Number.isNaN(quoted) || quoted <= 0) {
    return {
      isValid: false,
      reason: 'invalid-low',
      message: 'Please enter a valid fare greater than ₱0.',
    }
  }

  if (quoted > 5000) {
    return {
      isValid: false,
      reason: 'invalid-high',
      message: 'Please enter a fare of ₱5,000 or less.',
    }
  }

  if (!Number.isFinite(officialFare) || officialFare <= 0) {
    return {
      isValid: false,
      reason: 'no-official-fare',
      message: 'Choose two different stops to calculate an official fare first.',
    }
  }

  const diffPeso = Number((quoted - officialFare).toFixed(2))
  const rawPercent = ((quoted - officialFare) / officialFare) * 100
  const diffPercent = Math.round(rawPercent)

  let status = 'overcharged'
  let label = 'Overcharged'

  if (diffPeso <= 5 || rawPercent <= 10) {
    status = 'fair'
    label = 'Fair'
  } else if (rawPercent <= 25) {
    status = 'slightly-high'
    label = 'Slightly High'
  }

  return {
    isValid: true,
    quoted,
    officialFare,
    diffPeso,
    diffPercent,
    status,
    label,
  }
}
