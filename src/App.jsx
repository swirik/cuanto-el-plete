import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Compass,
  Crosshair,
  Loader2,
  MapPin,
  PhoneCall,
  ShieldAlert,
  X,
} from 'lucide-react'
import RouteMap from './components/RouteMap.jsx'
import {
  COMPLAINT_CONTACTS,
  COMMUTER_PHRASES,
  DEFAULT_TRIP,
  LANDMARKS,
  PRESET_TRIPS,
  findNearestLandmark,
  getRecommendedJeepneys,
  isInZamboanga,
} from './data/zamboanga.js'
import {
  calculateFares,
  evaluateOvercharge,
  formatPeso,
  getRouteInfo,
} from './utils/fareAndRoute.js'

const TEST_QUOTES = [50, 60, 80, 100]

const GUIDE_TABS = [
  { id: 'route', label: 'Jeepney Route' },
  { id: 'phrases', label: 'Local Phrases' },
  { id: 'report', label: 'Report Overcharge' },
]

function sanitizeDecimalInput(value) {
  const cleaned = value.replace(/[^0-9.]/g, '')
  const firstDot = cleaned.indexOf('.')
  if (firstDot === -1) {
    return cleaned
  }
  const whole = cleaned.slice(0, firstDot + 1)
  const fraction = cleaned.slice(firstDot + 1).replace(/\./g, '').slice(0, 2)
  return `${whole}${fraction}`
}

export default function App() {
  const [originId, setOriginId] = useState(DEFAULT_TRIP.originId)
  const [destId, setDestId] = useState(DEFAULT_TRIP.destId)
  const [customOrigin, setCustomOrigin] = useState(null)
  const [customDest, setCustomDest] = useState(null)
  const [pinMode, setPinMode] = useState(null)
  const [isLocating, setIsLocating] = useState(false)
  const [locationNotice, setLocationNotice] = useState('')
  const [paxCount, setPaxCount] = useState(2)
  const [isDiscounted, setIsDiscounted] = useState(false)
  const [quotedFare, setQuotedFare] = useState('')
  const [activeTab, setActiveTab] = useState('route')
  const [routeState, setRouteState] = useState({ key: '', data: null })
  const requestIdRef = useRef(0)

  const landmarkMap = useMemo(() => {
    const map = new Map()
    for (const item of LANDMARKS) {
      map.set(item.id, item)
    }
    return map
  }, [])

  const groupedLandmarks = useMemo(() => {
    const groups = new Map()
    for (const item of LANDMARKS) {
      if (!groups.has(item.area)) {
        groups.set(item.area, [])
      }
      groups.get(item.area).push(item)
    }
    return Array.from(groups.entries())
  }, [])

  const origin = customOrigin || landmarkMap.get(originId) || LANDMARKS[0]
  const dest = customDest || landmarkMap.get(destId) || LANDMARKS[1]
  const isSameStop = origin.id === dest.id
  const activeRouteKey = `${origin.id}:${origin.lat.toFixed(5)},${origin.lng.toFixed(5)}-${dest.id}:${dest.lat.toFixed(5)},${dest.lng.toFixed(5)}`
  const isRouting = routeState.key !== activeRouteKey
  const routeInfo = routeState.key === activeRouteKey ? routeState.data : null

  useEffect(() => {
    const currentRequestId = ++requestIdRef.current
    const targetKey = `${origin.id}:${origin.lat.toFixed(5)},${origin.lng.toFixed(5)}-${dest.id}:${dest.lat.toFixed(5)},${dest.lng.toFixed(5)}`

    getRouteInfo(origin, dest).then((result) => {
      if (requestIdRef.current !== currentRequestId) {
        return
      }
      setRouteState({ key: targetKey, data: result })
    })
  }, [origin, dest])

  const effectiveDistanceKm = isSameStop ? 0 : (routeInfo?.distanceKm ?? 0)

  const fares = useMemo(
    () =>
      calculateFares(effectiveDistanceKm, {
        paxCount,
        isDiscounted,
      }),
    [effectiveDistanceKm, paxCount, isDiscounted],
  )

  const isSameSpotResult = isSameStop || Boolean(routeInfo && fares.isSamePoint)

  const jeepneyGuide = useMemo(
    () => getRecommendedJeepneys(origin, dest),
    [origin, dest],
  )

  const overchargeResult = useMemo(() => {
    if (isSameStop || !routeInfo || fares.isSamePoint) {
      return null
    }
    return evaluateOvercharge(quotedFare, fares.tricycle.final)
  }, [quotedFare, fares.tricycle.final, fares.isSamePoint, isSameStop, routeInfo])

  const handleOriginSelect = (event) => {
    const value = event.target.value
    setCustomOrigin(null)
    setOriginId(value)
    setLocationNotice('')
  }

  const handleDestSelect = (event) => {
    const value = event.target.value
    setCustomDest(null)
    setDestId(value)
    setLocationNotice('')
  }

  const handleSwap = () => {
    setOriginId(destId)
    setDestId(originId)
    setCustomOrigin(customDest)
    setCustomDest(customOrigin)
    setPinMode(null)
    setLocationNotice('')
  }

  const handlePreset = (preset) => {
    setCustomOrigin(null)
    setCustomDest(null)
    setOriginId(preset.originId)
    setDestId(preset.destId)
    setPinMode(null)
    setLocationNotice('')
  }

  const handleUseMyLocation = () => {
    setPinMode(null)
    setLocationNotice('')

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationNotice(
        'Could not get GPS location. Pick a landmark or pin on the map instead.',
      )
      return
    }

    setIsLocating(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false)
        const lat = position.coords.latitude
        const lng = position.coords.longitude

        if (!isInZamboanga(lat, lng)) {
          setLocationNotice(
            'Your GPS appears outside Zamboanga City. Pick a landmark or pin directly on the map.',
          )
          return
        }

        const nearest = findNearestLandmark(lat, lng)
        setCustomOrigin({
          id: 'gps-origin',
          name: `My Location (near ${nearest.shortName})`,
          shortName: 'My Location',
          corridor: nearest.corridor,
          lat,
          lng,
        })
        setLocationNotice('')
      },
      () => {
        setIsLocating(false)
        setLocationNotice(
          'Could not get GPS location. Pick a landmark or pin on the map instead.',
        )
      },
      {
        enableHighAccuracy: true,
        timeout: 7000,
        maximumAge: 30000,
      },
    )
  }

  const handleMapPick = useCallback(
    (lat, lng) => {
      if (!pinMode) {
        return
      }

      if (!isInZamboanga(lat, lng)) {
        setLocationNotice(
          'Your pinned spot is outside Zamboanga City. Pick a landmark or pin inside Zamboanga City.',
        )
        setPinMode(null)
        return
      }

      const nearest = findNearestLandmark(lat, lng)
      const coordTag = `${lat.toFixed(5)}-${lng.toFixed(5)}`
      const pinnedStop = {
        id: `pin-${pinMode}-${coordTag}`,
        name: `Pinned (near ${nearest.shortName})`,
        shortName: `Pinned (${nearest.shortName})`,
        corridor: nearest.corridor,
        lat,
        lng,
      }

      if (pinMode === 'origin') {
        setCustomOrigin(pinnedStop)
      } else {
        setCustomDest(pinnedStop)
      }

      setLocationNotice('')
      setPinMode(null)
    },
    [pinMode],
  )

  const handleTogglePinMode = (mode) => {
    setLocationNotice('')
    setPinMode((prev) => (prev === mode ? null : mode))
  }

  const handleQuotedChange = (event) => {
    setQuotedFare(sanitizeDecimalInput(event.target.value))
  }

  const verdictStyles = {
    fair: {
      banner: 'border-emerald-200 bg-emerald-50 text-emerald-950',
      badge: 'bg-emerald-600 text-white',
      icon: CheckCircle2,
      detail: 'Matches the official Zamboanga City tricycle fare tariff.',
    },
    'slightly-high': {
      banner: 'border-amber-200 bg-amber-50 text-amber-950',
      badge: 'bg-amber-600 text-white',
      icon: AlertTriangle,
      detail: 'Slightly above the official tariff. Confirm before riding.',
    },
    overcharged: {
      banner: 'border-rose-200 bg-rose-50 text-rose-950',
      badge: 'bg-rose-600 text-white',
      icon: ShieldAlert,
      detail: 'Well above the official ordinance rate. Decline or note the body number.',
    },
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-slate-50 text-slate-900">
      <header className="z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md md:sticky md:top-0">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
              <Compass className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">
                Cuanto el Plete?
              </h1>
              <p className="truncate text-xs font-medium text-slate-500 sm:text-sm">
                Zamboanga City Official Fare Guide
              </p>
            </div>
          </div>

          <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600">
            Ord. No. 617 • LTFRB 2026
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6">
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch lg:gap-6">
          <div className="flex flex-col gap-3 lg:col-span-5">
            <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
              <div className="relative rounded-2xl border border-slate-200 bg-slate-50">
                <div className="pointer-events-none absolute top-10 bottom-10 left-[21px] border-l-2 border-dotted border-slate-300" />

                <div className="relative flex items-center gap-3 border-b border-slate-200 px-3.5 py-2.5 pr-14">
                  <span className="relative z-10 h-3 w-3 shrink-0 rounded-full bg-emerald-600 ring-4 ring-emerald-100" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="origin-select"
                        className="block text-[11px] font-bold tracking-wider text-slate-500 uppercase"
                      >
                        From
                      </label>
                      <button
                        type="button"
                        onClick={handleUseMyLocation}
                        disabled={isLocating}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 disabled:opacity-60"
                      >
                        {isLocating ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Crosshair className="h-3 w-3" />
                        )}
                        <span>{isLocating ? 'Locating...' : 'Use my location'}</span>
                      </button>
                    </div>
                    <select
                      id="origin-select"
                      value={customOrigin ? customOrigin.id : originId}
                      onChange={handleOriginSelect}
                      className="min-h-[48px] w-full min-w-0 bg-transparent text-base font-semibold text-slate-900 focus:outline-none"
                    >
                      {customOrigin && (
                        <option value={customOrigin.id}>
                          {customOrigin.name}
                        </option>
                      )}
                      {groupedLandmarks.map(([area, stops]) => (
                        <optgroup key={area} label={area}>
                          {stops.map((stop) => (
                            <option key={stop.id} value={stop.id}>
                              {stop.name}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSwap}
                  aria-label="Swap origin and destination"
                  className="absolute top-1/2 right-3 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition-colors hover:border-emerald-500 hover:text-emerald-700"
                >
                  <ArrowUpDown className="h-4 w-4" />
                </button>

                <div className="relative flex items-center gap-3 px-3.5 py-2.5 pr-14">
                  <span className="relative z-10 h-3 w-3 shrink-0 rounded-full bg-rose-500 ring-4 ring-rose-100" />
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor="dest-select"
                      className="block text-[11px] font-bold tracking-wider text-slate-500 uppercase"
                    >
                      To
                    </label>
                    <select
                      id="dest-select"
                      value={customDest ? customDest.id : destId}
                      onChange={handleDestSelect}
                      className="min-h-[48px] w-full min-w-0 bg-transparent text-base font-semibold text-slate-900 focus:outline-none"
                    >
                      {customDest && (
                        <option value={customDest.id}>
                          {customDest.name}
                        </option>
                      )}
                      {groupedLandmarks.map(([area, stops]) => (
                        <optgroup key={area} label={area}>
                          {stops.map((stop) => (
                            <option key={stop.id} value={stop.id}>
                              {stop.name}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex flex-nowrap gap-2 overflow-x-auto pb-0.5">
                {PRESET_TRIPS.map((preset) => {
                  const isActive =
                    !customOrigin &&
                    !customDest &&
                    originId === preset.originId &&
                    destId === preset.destId
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handlePreset(preset)}
                      className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80 hover:text-slate-900'
                      }`}
                    >
                      {preset.label}
                    </button>
                  )
                })}
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setPaxCount(2)}
                    className={`min-h-[44px] rounded-lg px-2 text-sm font-semibold transition-colors ${
                      paxCount === 2
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    1–2 Passengers
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaxCount(3)}
                    className={`min-h-[44px] rounded-lg px-2 text-sm font-semibold transition-colors ${
                      paxCount === 3
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    3 Passengers (+₱10)
                  </button>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isDiscounted}
                  onClick={() => setIsDiscounted((prev) => !prev)}
                  className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                    isDiscounted
                      ? 'border-emerald-500 bg-emerald-50/50 text-emerald-950'
                      : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300'
                  }`}
                >
                  <span className="text-sm font-semibold">
                    Senior Citizen / Student / PWD (20% Off)
                  </span>
                  <span
                    className={`inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                      isDiscounted ? 'bg-emerald-600' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                        isDiscounted ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>

            {locationNotice && (
              <div className="flex items-start justify-between gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm font-medium text-amber-950 shadow-xs">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>{locationNotice}</span>
                </div>
                <button
                  type="button"
                  aria-label="Dismiss location notice"
                  onClick={() => setLocationNotice('')}
                  className="shrink-0 rounded-full p-1 text-amber-700 hover:bg-amber-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2.5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 sm:text-sm">
                <MapPin className="h-4 w-4 text-slate-400" />
                <span>Pin on map</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleTogglePinMode('origin')}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors ${
                    pinMode === 'origin'
                      ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-500 hover:text-emerald-700'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      pinMode === 'origin' ? 'bg-white' : 'bg-emerald-600'
                    }`}
                  />
                  <span>Pin From</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTogglePinMode('dest')}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors ${
                    pinMode === 'dest'
                      ? 'border-rose-600 bg-rose-600 text-white shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-rose-500 hover:text-rose-700'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      pinMode === 'dest' ? 'bg-white' : 'bg-rose-500'
                    }`}
                  />
                  <span>Pin To</span>
                </button>
              </div>
            </div>

            <div className="relative h-[300px] w-full sm:h-[340px] lg:h-[420px]">
              <RouteMap
                origin={origin}
                dest={dest}
                route={routeInfo}
                isLoading={isRouting}
                pinMode={pinMode}
                onMapPick={handleMapPick}
                onCancelPinMode={() => setPinMode(null)}
              />
            </div>
          </div>
        </section>

        {isSameSpotResult ? (
          <section className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950 shadow-sm">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <p className="text-sm leading-relaxed font-medium">
              Origin and destination are at the same spot (
              <strong className="font-bold">{origin.name}</strong>). Please
              select two different points to calculate official fares.
            </p>
          </section>
        ) : !routeInfo ? (
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Calculating road distance and official fares...
            </p>
          </section>
        ) : (
          <section className="space-y-4">
            <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-3">
              <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-bold text-slate-900">
                      Tricycle
                    </span>
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                      Ord. 617
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline gap-2.5">
                    <span className="text-4xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                      {formatPeso(fares.tricycle.final)}
                    </span>
                    {isDiscounted && (
                      <span className="text-sm font-semibold text-slate-400 tabular-nums line-through">
                        {formatPeso(fares.tricycle.regular)}
                      </span>
                    )}
                  </div>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-slate-500">
                  {fares.tricycle.breakdown}
                </p>
              </article>

              <article className="flex flex-col justify-between rounded-2xl border border-transparent bg-emerald-50/30 p-5 shadow-sm ring-2 ring-emerald-500">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-bold text-slate-900">
                      Traditional Jeepney
                    </span>
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">
                      Cheapest
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline gap-2.5">
                    <span className="text-4xl font-extrabold tracking-tight text-emerald-700 tabular-nums">
                      {formatPeso(fares.traditionalJeepney.final)}
                    </span>
                    {isDiscounted && (
                      <span className="text-sm font-semibold text-slate-400 tabular-nums line-through">
                        {formatPeso(fares.traditionalJeepney.regular)}
                      </span>
                    )}
                  </div>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-slate-500">
                  {fares.traditionalJeepney.breakdown}
                </p>
              </article>

              <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-bold text-slate-900">
                      Modern Jeepney
                    </span>
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                      Aircon
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline gap-2.5">
                    <span className="text-4xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                      {formatPeso(fares.modernJeepney.final)}
                    </span>
                    {isDiscounted && (
                      <span className="text-sm font-semibold text-slate-400 tabular-nums line-through">
                        {formatPeso(fares.modernJeepney.regular)}
                      </span>
                    )}
                  </div>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-slate-500">
                  {fares.modernJeepney.breakdown}
                </p>
              </article>
            </div>

            {fares.savingsTraditional > 0 && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-950">
                Save{' '}
                <strong className="font-extrabold text-emerald-700 tabular-nums">
                  {formatPeso(fares.savingsTraditional)}
                </strong>{' '}
                on a Traditional Jeepney (or{' '}
                <strong className="font-extrabold text-emerald-700 tabular-nums">
                  {formatPeso(fares.savingsModern)}
                </strong>{' '}
                on a Modern Jeepney) compared to a Tricycle.
              </div>
            )}
          </section>
        )}

        <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">
              Check if you&apos;re being overcharged
            </h2>
            {!isSameSpotResult && routeInfo && (
              <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-700 tabular-nums">
                Official tricycle fare: {formatPeso(fares.tricycle.final)}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex flex-1 items-center">
              <span className="pointer-events-none absolute left-4 text-xl font-bold text-slate-400">
                ₱
              </span>
              <input
                id="quoted-fare-input"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                disabled={isSameSpotResult || !routeInfo}
                value={quotedFare}
                onChange={handleQuotedChange}
                placeholder="Enter driver's price"
                className="min-h-[52px] w-full rounded-xl border-2 border-slate-200 bg-white py-2.5 pr-11 pl-10 text-2xl font-bold text-slate-900 tabular-nums placeholder:text-base placeholder:font-medium placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"
              />
              {quotedFare && !isSameSpotResult && (
                <button
                  type="button"
                  aria-label="Clear quoted fare"
                  onClick={() => setQuotedFare('')}
                  className="absolute right-3 flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {TEST_QUOTES.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  disabled={isSameSpotResult || !routeInfo}
                  onClick={() => setQuotedFare(String(amount))}
                  className={`min-h-[42px] rounded-xl px-4 text-sm font-semibold tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                    quotedFare === String(amount)
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80 hover:text-slate-900'
                  }`}
                >
                  ₱{amount}
                </button>
              ))}
            </div>
          </div>

          {overchargeResult &&
            !overchargeResult.isValid &&
            overchargeResult.message && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-800">
                {overchargeResult.message}
              </p>
            )}

          {overchargeResult &&
            overchargeResult.isValid &&
            (() => {
              const style = verdictStyles[overchargeResult.status]
              const VerdictIcon = style.icon
              const sign = overchargeResult.diffPeso > 0 ? '+' : ''
              const pctSign = overchargeResult.diffPercent > 0 ? '+' : ''
              return (
                <div className={`rounded-xl border p-4 ${style.banner}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <VerdictIcon className="h-5 w-5 shrink-0" />
                      <span
                        className={`rounded-full px-3 py-0.5 text-xs font-bold tracking-wide uppercase ${style.badge}`}
                      >
                        {overchargeResult.label}
                      </span>
                    </div>
                    <span className="text-base font-extrabold tabular-nums">
                      {overchargeResult.diffPeso === 0
                        ? 'Exact official fare (0%)'
                        : `${sign}${formatPeso(overchargeResult.diffPeso)} (${pctSign}${overchargeResult.diffPercent}%)`}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed">
                    {style.detail}
                  </p>
                </div>
              )
            })()}
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
          <div
            role="tablist"
            aria-label="Local Commuter Guide"
            className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1.5"
          >
            {GUIDE_TABS.map((tab) => {
              const isSelected = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-xl px-2 py-2.5 text-center text-sm leading-tight transition-colors ${
                    isSelected
                      ? 'bg-white font-semibold text-slate-900 shadow-sm'
                      : 'font-medium text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          <div className="px-1 pt-1">
            {activeTab === 'route' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-base font-bold text-slate-900">
                    Recommended Jeepney Signboards
                  </span>
                  {!isSameSpotResult && (
                    <span
                      className={`whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold ${
                        jeepneyGuide.transferNeeded
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-emerald-100 text-emerald-900'
                      }`}
                    >
                      {jeepneyGuide.transferNeeded
                        ? '1 Transfer'
                        : 'Direct Route'}
                    </span>
                  )}
                </div>

                {jeepneyGuide.signboards.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {jeepneyGuide.signboards.map((board) => (
                      <span
                        key={board}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-base font-semibold text-slate-900"
                      >
                        {board}
                      </span>
                    ))}
                  </div>
                )}

                <p className="text-sm leading-relaxed text-slate-600">
                  {jeepneyGuide.note}
                </p>
              </div>
            )}

            {activeTab === 'phrases' && (
              <div className="divide-y divide-slate-100">
                {COMMUTER_PHRASES.map((phrase) => {
                  const target = dest.shortName
                  return (
                    <div
                      key={phrase.id}
                      className="space-y-1 py-3.5 first:pt-0 last:pb-0"
                    >
                      <p className="text-sm font-medium text-slate-500">
                        {phrase.situation}
                      </p>
                      <p className="text-base font-bold text-slate-900">
                        {phrase.chavacano.replaceAll('[Dest]', target)}
                      </p>
                      <p className="text-sm text-slate-700">
                        {phrase.filipino.replaceAll('[Dest]', target)}
                      </p>
                      <p className="text-sm text-slate-500">
                        {phrase.english.replaceAll('[Dest]', target)}
                      </p>
                    </div>
                  )
                })}
              </div>
            )}

            {activeTab === 'report' && (
              <div className="space-y-4">
                <p className="text-base leading-relaxed text-slate-700">
                  Always note the{' '}
                  <strong className="font-bold text-slate-900">
                    tricycle body number
                  </strong>
                  , time, and route before calling the Zamboanga City Tricycle
                  Complaint Desk.
                </p>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {COMPLAINT_CONTACTS.map((contact) => (
                    <a
                      key={contact.tel}
                      href={`tel:${contact.tel}`}
                      className="flex min-h-[52px] items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 transition-colors hover:border-emerald-500 hover:bg-emerald-50/50"
                    >
                      <div>
                        <span className="block text-sm font-medium text-slate-500">
                          {contact.network}
                        </span>
                        <span className="text-base font-bold text-slate-900 tabular-nums">
                          {contact.display}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white">
                        <PhoneCall className="h-4 w-4" />
                        <span>Call</span>
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  )
}
