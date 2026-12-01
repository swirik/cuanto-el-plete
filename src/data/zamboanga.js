export const DEFAULT_TRIP = {
  originId: 'kcc',
  destId: 'wmsu',
}

export const PRESET_TRIPS = [
  {
    id: 'kcc-sm',
    label: 'KCC → SM Mindpro',
    originId: 'kcc',
    destId: 'sm-mindpro',
  },
  {
    id: 'wmsu-paseo',
    label: 'WMSU → Paseo',
    originId: 'wmsu',
    destId: 'paseo',
  },
  {
    id: 'airport-plaza',
    label: 'Airport → Plaza Pershing',
    originId: 'airport',
    destId: 'plaza-pershing',
  },
  {
    id: 'putik-baliwasan',
    label: 'Putik → Baliwasan',
    originId: 'putik',
    destId: 'baliwasan',
  },
]

export const LANDMARKS = [
  {
    id: 'kcc',
    name: 'KCC Mall de Zamboanga',
    shortName: 'KCC Mall',
    area: 'Central & Canelar',
    corridor: 'central',
    lat: 6.91973,
    lng: 122.07385,
  },
  {
    id: 'canelar',
    name: 'Canelar Barter Trade',
    shortName: 'Canelar Barter',
    area: 'Central & Canelar',
    corridor: 'central',
    lat: 6.91393,
    lng: 122.07423,
  },
  {
    id: 'southway',
    name: 'Southway Square',
    shortName: 'Southway',
    area: 'Poblacion & Downtown',
    corridor: 'downtown',
    lat: 6.90602,
    lng: 122.07674,
  },
  {
    id: 'sm-mindpro',
    name: 'SM City Mindpro',
    shortName: 'SM Mindpro',
    area: 'Poblacion & Downtown',
    corridor: 'downtown',
    lat: 6.90801,
    lng: 122.07622,
  },
  {
    id: 'paseo',
    name: 'Paseo del Mar',
    shortName: 'Paseo del Mar',
    area: 'Poblacion & Downtown',
    corridor: 'downtown',
    lat: 6.90056,
    lng: 122.08126,
  },
  {
    id: 'plaza-pershing',
    name: 'Plaza Pershing',
    shortName: 'Plaza Pershing',
    area: 'Poblacion & Downtown',
    corridor: 'downtown',
    lat: 6.90533,
    lng: 122.07627,
  },
  {
    id: 'adzu',
    name: 'Ateneo de Zamboanga University (AdZU)',
    shortName: 'AdZU',
    area: 'Poblacion & Downtown',
    corridor: 'downtown',
    lat: 6.9101,
    lng: 122.0751,
  },
  {
    id: 'zcmc',
    name: 'Zamboanga City Medical Center (ZCMC)',
    shortName: 'ZCMC',
    area: 'Poblacion & Downtown',
    corridor: 'downtown',
    lat: 6.90725,
    lng: 122.08139,
  },
  {
    id: 'port',
    name: 'Zamboanga Port / Pier',
    shortName: 'Zamboanga Port',
    area: 'Poblacion & Downtown',
    corridor: 'downtown',
    lat: 6.90288,
    lng: 122.07338,
  },
  {
    id: 'wmsu',
    name: 'WMSU Main Campus',
    shortName: 'WMSU Main',
    area: 'West & Airport',
    corridor: 'west',
    lat: 6.91339,
    lng: 122.0612,
  },
  {
    id: 'airport',
    name: 'Zamboanga International Airport',
    shortName: 'Airport',
    area: 'West & Airport',
    corridor: 'west',
    lat: 6.91909,
    lng: 122.06303,
  },
  {
    id: 'baliwasan',
    name: 'Baliwasan Chico',
    shortName: 'Baliwasan',
    area: 'West & Airport',
    corridor: 'west',
    lat: 6.91519,
    lng: 122.05654,
  },
  {
    id: 'sta-maria',
    name: 'Sta. Maria Crossing',
    shortName: 'Sta. Maria',
    area: 'North & Pasonanca',
    corridor: 'north',
    lat: 6.93117,
    lng: 122.07489,
  },
  {
    id: 'pasonanca',
    name: 'Pasonanca Park',
    shortName: 'Pasonanca Park',
    area: 'North & Pasonanca',
    corridor: 'north',
    lat: 6.95244,
    lng: 122.07469,
  },
  {
    id: 'tetuan',
    name: 'Tetuan Church',
    shortName: 'Tetuan Church',
    area: 'East Highway Corridor',
    corridor: 'east',
    lat: 6.91819,
    lng: 122.08945,
  },
  {
    id: 'guiwan',
    name: 'Guiwan Crossing',
    shortName: 'Guiwan',
    area: 'East Highway Corridor',
    corridor: 'east',
    lat: 6.92901,
    lng: 122.09228,
  },
  {
    id: 'putik',
    name: 'Putik Crossing',
    shortName: 'Putik',
    area: 'East Highway Corridor',
    corridor: 'east',
    lat: 6.94126,
    lng: 122.09579,
  },
  {
    id: 'ibt',
    name: 'Integrated Bus Terminal (IBT) Divisoria',
    shortName: 'IBT Divisoria',
    area: 'East Highway Corridor',
    corridor: 'east',
    lat: 6.95001,
    lng: 122.10804,
  },
]

export function isInZamboanga(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= 6.85 &&
    lat <= 7.2 &&
    lng >= 121.9 &&
    lng <= 122.35
  )
}

export function findNearestLandmark(lat, lng) {
  let closest = LANDMARKS[0]
  let minDistSq = Infinity

  for (const landmark of LANDMARKS) {
    const dLat = landmark.lat - lat
    const dLng = landmark.lng - lng
    const distSq = dLat * dLat + dLng * dLng
    if (distSq < minDistSq) {
      minDistSq = distSq
      closest = landmark
    }
  }

  return closest
}

export function getRecommendedJeepneys(origin, dest) {
  if (!origin || !dest) {
    return {
      signboards: [],
      transferNeeded: false,
      note: 'Select both origin and destination to see recommended jeepney signboards.',
    }
  }

  if (origin.id === dest.id) {
    return {
      signboards: [],
      transferNeeded: false,
      note: 'Origin and destination are the same landmark. Pick two different stops for route guidance.',
    }
  }

  const pair = [origin.corridor, dest.corridor].sort().join(':')
  const involvesAirport = origin.id === 'airport' || dest.id === 'airport'

  if (pair === 'downtown:downtown') {
    return {
      signboards: ['Poblacion Loop', 'Sta. Catalina / ZCMC', 'Baliwasan – City Proper'],
      transferNeeded: false,
      note: 'Short downtown hop around Poblacion. Most city-proper jeepneys pass near Plaza Pershing, SM Mindpro, and AdZU.',
    }
  }

  if (pair === 'central:central') {
    return {
      signboards: ['Canelar – City Proper', 'Sta. Maria', 'Pasonanca'],
      transferNeeded: false,
      note: 'Any Gov. Camins Ave or Mayor Jaldon jeepney connects KCC, Canelar Barter, and Southway Square.',
    }
  }

  if (pair === 'west:west') {
    if (involvesAirport) {
      return {
        signboards: ['Canelar / Airport', 'San Roque', 'Baliwasan – San Jose'],
        transferNeeded: false,
        note: 'Take San Roque or Canelar/Airport jeepneys via Moret Field and Normal Road.',
      }
    }
    return {
      signboards: ['Baliwasan', 'WMSU / Normal Rd', 'San Jose Gusu'],
      transferNeeded: false,
      note: 'Direct west-side jeepneys run frequently between WMSU Main Campus and Baliwasan Chico.',
    }
  }

  if (pair === 'north:north') {
    return {
      signboards: ['Pasonanca', 'Sta. Maria', 'Tumaga / Lunzuran'],
      transferNeeded: false,
      note: 'Direct Pasonanca jeepneys ply Gov. Ramos Ave and Pasonanca Road every few minutes.',
    }
  }

  if (pair === 'east:east') {
    return {
      signboards: ['Divisoria / IBT', 'Putik', 'Guiwan', 'Tetuan'],
      transferNeeded: false,
      note: 'Any east-corridor jeepney along MCLL Highway runs directly between Tetuan, Guiwan, Putik, and IBT Divisoria.',
    }
  }

  if (pair === 'central:downtown') {
    return {
      signboards: ['Canelar – City Proper', 'Sta. Maria', 'Pasonanca', 'San Roque'],
      transferNeeded: false,
      note: 'Frequent direct jeepneys run along Gov. Camins Ave between KCC/Canelar and SM Mindpro, AdZU, Paseo, and Plaza Pershing.',
    }
  }

  if (pair === 'central:west' || pair === 'downtown:west') {
    if (involvesAirport) {
      return {
        signboards: ['Canelar / Airport', 'San Roque', 'Sta. Maria (via Camins)'],
        transferNeeded: false,
        note: 'Board Canelar/Airport or San Roque jeepneys along Gov. Camins Ave; drop off at the Airport gate.',
      }
    }
    return {
      signboards: ['Baliwasan', 'WMSU / San Jose Gusu', 'Calarian'],
      transferNeeded: false,
      note: 'Direct jeepneys connect KCC and Poblacion with WMSU Main Campus and Baliwasan Chico.',
    }
  }

  if (pair === 'central:north' || pair === 'downtown:north') {
    return {
      signboards: ['Pasonanca', 'Sta. Maria', 'Tumaga'],
      transferNeeded: false,
      note: 'Direct jeepneys run from Poblacion past KCC and Canelar up to Sta. Maria Crossing and Pasonanca Park.',
    }
  }

  if (pair === 'downtown:east') {
    return {
      signboards: ['Divisoria / IBT', 'Putik', 'Guiwan', 'Tetuan'],
      transferNeeded: false,
      note: 'Direct eastbound jeepneys depart along Veterans Ave and Plaza Pershing toward Tetuan, Guiwan, Putik, and IBT.',
    }
  }

  if (pair === 'central:east') {
    return {
      signboards: ['Canelar → City Proper', 'Tetuan / Guiwan', 'Putik / Divisoria IBT'],
      transferNeeded: true,
      note: '1 quick transfer at City Proper (Veterans Ave or Plaza Pershing) between Gov. Camins jeepneys and East Highway routes.',
    }
  }

  if (pair === 'east:west') {
    return {
      signboards: ['Putik / Divisoria → City Proper', 'Baliwasan / WMSU / San Roque'],
      transferNeeded: true,
      note: '1 transfer in Poblacion (Plaza Pershing / Nuñez St): take an east-corridor jeepney to downtown, then board a Baliwasan, WMSU, or San Roque jeepney.',
    }
  }

  if (pair === 'north:west') {
    return {
      signboards: ['Baliwasan / Canelar → KCC', 'Sta. Maria / Pasonanca'],
      transferNeeded: true,
      note: '1 transfer near KCC Mall / Canelar Crossing to switch between west-side routes and Sta. Maria or Pasonanca jeepneys.',
    }
  }

  return {
    signboards: ['Sta. Maria / Pasonanca → City Proper', 'Tetuan / Guiwan / Putik / IBT'],
    transferNeeded: true,
    note: '1 transfer in Poblacion (Veterans Ave or Plaza Pershing) to connect north-corridor and east-corridor jeepneys.',
  }
}

export const COMMUTER_PHRASES = [
  {
    id: 'ask-fare',
    situation: 'Ask the fare before boarding',
    chavacano: 'Noy, cuanto el plete para [Dest]?',
    filipino: 'Kuya, magkano po ang pamasahe papuntang [Dest]?',
    english: 'Sir, how much is the fare to [Dest]?',
  },
  {
    id: 'check-tariff',
    situation: 'Confirm the official ordinance rate',
    chavacano: 'Base na taripa del ciudad, cuanto lang el plete para [Dest]?',
    filipino: 'Base po sa taripa ng lungsod, magkano po talaga hanggang [Dest]?',
    english: 'Based on the city fare tariff, what is the official fare to [Dest]?',
  },
  {
    id: 'ask-discount',
    situation: 'Request Student / Senior / PWD 20% discount',
    chavacano: 'Estudyante / Senior po yo. Tiene ba 20% discount para [Dest]?',
    filipino: 'Estudyante / Senior / PWD po ako. May 20% discount po ba papuntang [Dest]?',
    english: 'I am a Student / Senior / PWD. May I get the 20% discount to [Dest]?',
  },
  {
    id: 'decline-high',
    situation: 'Politely decline an overpriced quote',
    chavacano: 'Gracias lang, Noy. Sobrado ese para [Dest], busca lang yo otro.',
    filipino: 'Salamat na lang po, Kuya. Medyo mataas po para sa [Dest], sasakay na lang po ako ng iba.',
    english: 'Thank you, sir, that is too high for [Dest]. I will take another ride.',
  },
]

export const COMPLAINT_CONTACTS = [
  {
    network: 'TM / Globe',
    display: '0997 663 6334',
    tel: '+639976636334',
  },
  {
    network: 'Smart / TNT',
    display: '0949 853 1759',
    tel: '+639498531759',
  },
]
