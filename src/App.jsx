import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Compass,
  Crosshair,
  Globe,
  Loader2,
  PhoneCall,
  ShieldAlert,
  X,
} from 'lucide-react'
import RouteMap from './components/RouteMap.jsx'
import { LANGUAGES, TRANSLATIONS } from './data/i18n.js'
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
  roundQuarter,
} from './utils/fareAndRoute.js'

const TEST_QUOTES = [50, 60, 80, 100]
const LANG_STORAGE_KEY = 'cuanto-lang'

function getInitialLanguage() {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY)
    if (saved && TRANSLATIONS[saved]) {
      return saved
    }
  } catch {
    return 'en'
  }
  return 'en'
}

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

function formatCustomStop(stop, t) {
  if (!stop) {
    return null
  }
  if (stop.kind === 'gps') {
    return {
      ...stop,
      name: t.myLocationNear.replace('{place}', stop.nearestShortName),
      shortName: t.myLocationShort,
    }
  }
  return {
    ...stop,
    name: t.pinnedNear.replace('{place}', stop.nearestShortName),
    shortName: t.pinnedShort.replace('{place}', stop.nearestShortName),
  }
}

function buildLocalizedBreakdowns(distanceKm, paxCount, isDiscounted, t) {
  const extraTrikeKm = Math.ceil(Math.max(0, distanceKm - 1))
  const trikeParts = [`₱35 (${t.firstKm})`]
  if (extraTrikeKm > 0) {
    trikeParts.push(`+ ₱${extraTrikeKm * 10} (${extraTrikeKm} ${t.extraKm} × ₱10)`)
  }
  if (paxCount === 3) {
    trikeParts.push(`+ ₱10 (${t.thirdPax})`)
  }
  if (isDiscounted) {
    trikeParts.push(`• ${t.discountApplied}`)
  }

  const extraJeepKm = Math.max(0, distanceKm - 4)

  const tradParts = [`₱14 (${t.first4Km})`]
  if (extraJeepKm > 0) {
    tradParts.push(
      `+ ${formatPeso(roundQuarter(extraJeepKm * 2))} (${extraJeepKm.toFixed(1)} ${t.extraKm} × ₱2)`,
    )
  }
  if (isDiscounted) {
    tradParts.push(`• ${t.discountApplied}`)
  }

  const modernParts = [`₱17 (${t.first4Km})`]
  if (extraJeepKm > 0) {
    modernParts.push(
      `+ ${formatPeso(roundQuarter(extraJeepKm * 2.4))} (${extraJeepKm.toFixed(1)} ${t.extraKm} × ₱2.40)`,
    )
  }
  if (isDiscounted) {
    modernParts.push(`• ${t.discountApplied}`)
  }

  return {
    tricycle: trikeParts.join(' '),
    traditionalJeepney: tradParts.join(' '),
    modernJeepney: modernParts.join(' '),
  }
}

export default function App() {
  const [lang, setLang] = useState(getInitialLanguage)
  const [originId, setOriginId] = useState(DEFAULT_TRIP.originId)
  const [destId, setDestId] = useState(DEFAULT_TRIP.destId)
  const [customOrigin, setCustomOrigin] = useState(null)
  const [customDest, setCustomDest] = useState(null)
  const [pinMode, setPinMode] = useState(null)
  const [isLocating, setIsLocating] = useState(false)
  const [locationNoticeKey, setLocationNoticeKey] = useState('')
  const [paxCount, setPaxCount] = useState(2)
  const [isDiscounted, setIsDiscounted] = useState(false)
  const [quotedFare, setQuotedFare] = useState('')
  const [activeTab, setActiveTab] = useState('route')
  const [routeState, setRouteState] = useState({ key: '', data: null })
  const requestIdRef = useRef(0)

  const t = TRANSLATIONS[lang] ?? TRANSLATIONS.en

  const handleLanguageChange = (event) => {
    const nextLang = event.target.value
    setLang(nextLang)
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, nextLang)
    } catch {
      return
    }
  }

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

  const resolvedCustomOrigin = useMemo(
    () => formatCustomStop(customOrigin, t),
    [customOrigin, t],
  )
  const resolvedCustomDest = useMemo(
    () => formatCustomStop(customDest, t),
    [customDest, t],
  )

  const origin = resolvedCustomOrigin || landmarkMap.get(originId) || LANDMARKS[0]
  const dest = resolvedCustomDest || landmarkMap.get(destId) || LANDMARKS[1]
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

  const breakdowns = useMemo(
    () => buildLocalizedBreakdowns(effectiveDistanceKm, paxCount, isDiscounted, t),
    [effectiveDistanceKm, paxCount, isDiscounted, t],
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
    setLocationNoticeKey('')
  }

  const handleDestSelect = (event) => {
    const value = event.target.value
    setCustomDest(null)
    setDestId(value)
    setLocationNoticeKey('')
  }

  const handleSwap = () => {
    setOriginId(destId)
    setDestId(originId)
    setCustomOrigin(customDest)
    setCustomDest(customOrigin)
    setPinMode(null)
    setLocationNoticeKey('')
  }

  const handlePreset = (preset) => {
    setCustomOrigin(null)
    setCustomDest(null)
    setOriginId(preset.originId)
    setDestId(preset.destId)
    setPinMode(null)
    setLocationNoticeKey('')
  }

  const handleUseMyLocation = () => {
    setPinMode(null)
    setLocationNoticeKey('')

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationNoticeKey('gpsError')
      return
    }

    setIsLocating(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false)
        const lat = position.coords.latitude
        const lng = position.coords.longitude

        if (!isInZamboanga(lat, lng)) {
          setLocationNoticeKey('gpsOutside')
          return
        }

        const nearest = findNearestLandmark(lat, lng)
        setCustomOrigin({
          id: 'gps-origin',
          kind: 'gps',
          nearestShortName: nearest.shortName,
          corridor: nearest.corridor,
          lat,
          lng,
        })
        setLocationNoticeKey('')
      },
      () => {
        setIsLocating(false)
        setLocationNoticeKey('gpsError')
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
        setLocationNoticeKey('pinOutside')
        setPinMode(null)
        return
      }

      const nearest = findNearestLandmark(lat, lng)
      const coordTag = `${lat.toFixed(5)}-${lng.toFixed(5)}`
      const pinnedStop = {
        id: `pin-${pinMode}-${coordTag}`,
        kind: 'pin',
        nearestShortName: nearest.shortName,
        corridor: nearest.corridor,
        lat,
        lng,
      }

      if (pinMode === 'origin') {
        setCustomOrigin(pinnedStop)
      } else {
        setCustomDest(pinnedStop)
      }

      setLocationNoticeKey('')
      setPinMode(null)
    },
    [pinMode],
  )

  const handleTogglePinMode = (mode) => {
    setLocationNoticeKey('')
    setPinMode((prev) => (prev === mode ? null : mode))
  }

  const handleQuotedChange = (event) => {
    setQuotedFare(sanitizeDecimalInput(event.target.value))
  }

  const guideTabs = [
    { id: 'route', label: t.tabRoute },
    { id: 'phrases', label: t.tabPhrases },
    { id: 'report', label: t.tabReport },
  ]

  const overchargeErrorText =
    overchargeResult && !overchargeResult.isValid
      ? overchargeResult.reason === 'invalid-low'
        ? t.errorInvalidLow
        : overchargeResult.reason === 'invalid-high'
          ? t.errorInvalidHigh
          : overchargeResult.reason === 'no-official-fare'
            ? t.errorNoOfficialFare
            : ''
      : ''

  const verdictStyles = {
    fair: {
      banner: 'border-emerald-200 bg-emerald-50 text-emerald-950',
      badge: 'bg-emerald-600 text-white',
      icon: CheckCircle2,
      label: t.verdictFair,
      detail: t.verdictFairDetail,
    },
    'slightly-high': {
      banner: 'border-amber-200 bg-amber-50 text-amber-950',
      badge: 'bg-amber-600 text-white',
      icon: AlertTriangle,
      label: t.verdictSlightlyHigh,
      detail: t.verdictSlightlyHighDetail,
    },
    overcharged: {
      banner: 'border-rose-200 bg-rose-50 text-rose-950',
      badge: 'bg-rose-600 text-white',
      icon: ShieldAlert,
      label: t.verdictOvercharged,
      detail: t.verdictOverchargedDetail,
    },
  }

  const locationNotice = locationNoticeKey ? t[locationNoticeKey] : ''

  return (
    <div className="min-h-screen overflow-x-clip bg-slate-50 text-slate-900">
      <header className="z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md md:sticky md:top-0">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 px-4 py-3.5 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
              <Compass className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-base font-extrabold tracking-tight text-slate-900 sm:text-xl">
                Cuanto el Plete?
              </h1>
              <p className="truncate text-xs font-medium text-slate-500 sm:text-sm">
                {t.subtitle}
              </p>
            </div>
          </div>

          <div className="relative shrink-0">
            <Globe className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <select
              aria-label={t.languageLabel}
              value={lang}
              onChange={handleLanguageChange}
              className="min-h-[40px] rounded-full border border-slate-200 bg-slate-100 py-1 pr-3 pl-8 text-sm font-semibold text-slate-800 transition-colors hover:border-slate-300 focus:border-emerald-500 focus:bg-white focus:outline-none"
            >
              {Object.entries(LANGUAGES).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </div>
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
                        {t.from}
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
                        <span>{isLocating ? t.locating : t.useMyLocation}</span>
                      </button>
                    </div>
                    <select
                      id="origin-select"
                      value={resolvedCustomOrigin ? resolvedCustomOrigin.id : originId}
                      onChange={handleOriginSelect}
                      className="min-h-[48px] w-full min-w-0 bg-transparent text-base font-semibold text-slate-900 focus:outline-none"
                    >
                      {resolvedCustomOrigin && (
                        <option value={resolvedCustomOrigin.id}>
                          {resolvedCustomOrigin.name}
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
                  aria-label={t.swapAria}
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
                      {t.to}
                    </label>
                    <select
                      id="dest-select"
                      value={resolvedCustomDest ? resolvedCustomDest.id : destId}
                      onChange={handleDestSelect}
                      className="min-h-[48px] w-full min-w-0 bg-transparent text-base font-semibold text-slate-900 focus:outline-none"
                    >
                      {resolvedCustomDest && (
                        <option value={resolvedCustomDest.id}>
                          {resolvedCustomDest.name}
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
                    {t.pax12}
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
                    {t.pax3}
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
                    {t.discountToggle}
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
                  aria-label={t.dismissNoticeAria}
                  onClick={() => setLocationNoticeKey('')}
                  className="shrink-0 rounded-full p-1 text-amber-700 hover:bg-amber-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2.5 lg:col-span-7">
            <div className="flex items-center justify-end gap-2">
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
                <span>{t.pinFrom}</span>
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
                <span>{t.pinTo}</span>
              </button>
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
                pinPromptOrigin={t.pinPromptOrigin}
                pinPromptDest={t.pinPromptDest}
                cancelLabel={t.cancelLabel}
                minRideLabel={t.minRideLabel}
                estPrefix={t.estPrefix}
                updatingLabel={t.updatingRoute}
              />
            </div>
          </div>
        </section>

        {isSameSpotResult ? (
          <section className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950 shadow-sm">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <p className="text-sm leading-relaxed font-medium">
              {t.sameSpotPrefix} (
              <strong className="font-bold">{origin.name}</strong>).{' '}
              {t.sameSpotSuffix}
            </p>
          </section>
        ) : !routeInfo ? (
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              {t.calculatingFares}
            </p>
          </section>
        ) : (
          <section className="space-y-4">
            <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-3">
              <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-bold text-slate-900">
                      {t.tricycle}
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
                  {breakdowns.tricycle}
                </p>
              </article>

              <article className="flex flex-col justify-between rounded-2xl border border-transparent bg-emerald-50/30 p-5 shadow-sm ring-2 ring-emerald-500">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-bold text-slate-900">
                      {t.traditionalJeepney}
                    </span>
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">
                      {t.cheapest}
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
                  {breakdowns.traditionalJeepney}
                </p>
              </article>

              <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-bold text-slate-900">
                      {t.modernJeepney}
                    </span>
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                      {t.aircon}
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
                  {breakdowns.modernJeepney}
                </p>
              </article>
            </div>

            {fares.savingsTraditional > 0 && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-950">
                {t.savingsBefore}
                <strong className="font-extrabold text-emerald-700 tabular-nums">
                  {formatPeso(fares.savingsTraditional)}
                </strong>
                {t.savingsAfter}
              </div>
            )}
          </section>
        )}

        <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 sm:text-lg">
            {t.overchargeHeading}
          </h2>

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
                placeholder={t.driverPricePlaceholder}
                className="min-h-[52px] w-full rounded-xl border-2 border-slate-200 bg-white py-2.5 pr-11 pl-10 text-2xl font-bold text-slate-900 tabular-nums placeholder:text-base placeholder:font-medium placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"
              />
              {quotedFare && !isSameSpotResult && (
                <button
                  type="button"
                  aria-label={t.clearQuoteAria}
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

          {overchargeErrorText && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-800">
              {overchargeErrorText}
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
                        {style.label}
                      </span>
                    </div>
                    <span className="text-base font-extrabold tabular-nums">
                      {overchargeResult.diffPeso === 0
                        ? t.exactOfficialFare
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
            aria-label={t.tabRoute}
            className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1.5"
          >
            {guideTabs.map((tab) => {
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
                    {t.recommendedSignboards}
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
                        ? t.oneTransfer
                        : t.directRoute}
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
                        {t.phraseSituations[phrase.id] ?? phrase.situation}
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
                  {t.reportIntroBefore}
                  <strong className="font-bold text-slate-900">
                    {t.reportBodyNumber}
                  </strong>
                  {t.reportIntroAfter}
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
                        <span>{t.callLabel}</span>
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="py-6 text-center text-xs text-slate-400">
        {t.footerCitation}
      </footer>
    </div>
  )
}
