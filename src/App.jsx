import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeftRight,
  BadgePercent,
  Bus,
  CheckCircle2,
  Clock,
  Compass,
  MapPin,
  MessageSquare,
  Navigation,
  PhoneCall,
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import RouteMap from './components/RouteMap.jsx'
import {
  COMPLAINT_CONTACTS,
  COMMUTER_PHRASES,
  DEFAULT_TRIP,
  LANDMARKS,
  PRESET_TRIPS,
  getRecommendedJeepneys,
} from './data/zamboanga.js'
import {
  calculateFares,
  evaluateOvercharge,
  formatPeso,
  getRouteInfo,
} from './utils/fareAndRoute.js'

const TEST_QUOTES = [50, 60, 80, 100]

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
  const [paxCount, setPaxCount] = useState(2)
  const [isDiscounted, setIsDiscounted] = useState(false)
  const [quotedFare, setQuotedFare] = useState('')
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

  const origin = landmarkMap.get(originId) ?? LANDMARKS[0]
  const dest = landmarkMap.get(destId) ?? LANDMARKS[1]
  const isSameStop = origin.id === dest.id
  const activeRouteKey = `${origin.id}-${dest.id}`
  const isRouting = routeState.key !== activeRouteKey
  const routeInfo = routeState.key === activeRouteKey ? routeState.data : null

  useEffect(() => {
    const currentRequestId = ++requestIdRef.current
    const targetKey = `${origin.id}-${dest.id}`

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

  const jeepneyGuide = useMemo(
    () => getRecommendedJeepneys(origin, dest),
    [origin, dest],
  )

  const overchargeResult = useMemo(() => {
    if (isSameStop || fares.isSamePoint) {
      return null
    }
    return evaluateOvercharge(quotedFare, fares.tricycle.final)
  }, [quotedFare, fares.tricycle.final, fares.isSamePoint, isSameStop])

  const handleSwap = () => {
    setOriginId(destId)
    setDestId(originId)
  }

  const handlePreset = (preset) => {
    setOriginId(preset.originId)
    setDestId(preset.destId)
  }

  const handleQuotedChange = (event) => {
    setQuotedFare(sanitizeDecimalInput(event.target.value))
  }

  const statusStyles = {
    fair: {
      card: 'border-emerald-300 bg-emerald-50 text-emerald-950',
      badge: 'bg-emerald-600 text-white',
      icon: CheckCircle2,
      summary: 'Within the official Zamboanga City tricycle tariff.',
    },
    'slightly-high': {
      card: 'border-amber-300 bg-amber-50 text-amber-950',
      badge: 'bg-amber-600 text-white',
      icon: AlertTriangle,
      summary: 'Above the standard fare. Politely confirm the tariff before riding.',
    },
    overcharged: {
      card: 'border-rose-300 bg-rose-50 text-rose-950',
      badge: 'bg-rose-600 text-white',
      icon: ShieldAlert,
      summary: 'Significantly above the official ordinance rate. Decline or report with body number.',
    },
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2.5 px-3.5 py-3.5 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs">
              <Compass className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-extrabold tracking-tight text-slate-950 sm:text-xl">
                Cuanto el Plete?
              </h1>
              <p className="truncate text-xs font-medium text-slate-600 sm:text-sm">
                Zamboanga City Fare Checker &amp; Jeepney Guide
              </p>
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-bold tracking-wide text-teal-900">
            Ord. No. 617 • LTFRB 2026
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl space-y-5 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-6">
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-5">
            <div>
              <p className="mb-2 text-xs font-bold tracking-wider text-slate-500 uppercase">
                Quick Zamboanga Trips
              </p>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_TRIPS.map((preset) => {
                  const isActive =
                    originId === preset.originId && destId === preset.destId
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handlePreset(preset)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        isActive
                          ? 'border-teal-700 bg-teal-700 text-white shadow-xs'
                          : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-teal-300 hover:bg-teal-50'
                      }`}
                    >
                      {preset.label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="origin-select"
                  className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-700"
                >
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-600" />
                  <span>Origin (From)</span>
                </label>
                <select
                  id="origin-select"
                  value={originId}
                  onChange={(event) => setOriginId(event.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                >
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

              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={handleSwap}
                  aria-label="Swap origin and destination"
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:border-teal-500 hover:bg-teal-50 hover:text-teal-900"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  <span>Swap Stops</span>
                </button>
              </div>

              <div>
                <label
                  htmlFor="dest-select"
                  className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-700"
                >
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-rose-600" />
                  <span>Destination (To)</span>
                </label>
                <select
                  id="dest-select"
                  value={destId}
                  onChange={(event) => setDestId(event.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                >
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

            <div className="grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-3">
              <div>
                <span className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <Users className="h-3.5 w-3.5 text-slate-500" />
                  <span>Tricycle Passengers</span>
                </span>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setPaxCount(2)}
                    className={`rounded-lg px-2.5 py-2 text-xs font-bold transition-colors ${
                      paxCount === 2
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    1–2 pax
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaxCount(3)}
                    className={`rounded-lg px-2.5 py-2 text-xs font-bold transition-colors ${
                      paxCount === 3
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    3 pax (+₱10)
                  </button>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={isDiscounted}
                onClick={() => setIsDiscounted((prev) => !prev)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                  isDiscounted
                    ? 'border-teal-600 bg-teal-50 text-teal-950'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <BadgePercent
                    className={`h-4 w-4 shrink-0 ${
                      isDiscounted ? 'text-teal-700' : 'text-slate-500'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold">
                      Student / Senior / PWD (−20%)
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Applies legal 20% discount to all fares
                    </p>
                  </div>
                </div>
                <span
                  className={`inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                    isDiscounted ? 'bg-teal-700' : 'bg-slate-300'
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

          <div className="space-y-3 lg:col-span-7">
            <RouteMap
              origin={origin}
              dest={dest}
              route={routeInfo}
              isLoading={isRouting}
            />

            {!isSameStop && routeInfo && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-700 shadow-xs">
                <div className="flex items-center gap-1.5">
                  <Navigation className="h-4 w-4 text-teal-700" />
                  <span>
                    Road distance:{' '}
                    <strong className="text-slate-950">
                      {routeInfo.distanceKm.toFixed(2)} km
                    </strong>
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-teal-700" />
                  <span>
                    Est. ride:{' '}
                    <strong className="text-slate-950">
                      ~{routeInfo.durationMin} min
                    </strong>
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-500">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>
                    {origin.shortName} → {dest.shortName}
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>

        {isSameStop ? (
          <section className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 shadow-xs">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <div>
                <h2 className="text-sm font-extrabold">
                  Same Origin &amp; Destination Selected
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-amber-900 sm:text-sm">
                  You picked <strong>{origin.name}</strong> for both pickup and
                  drop-off. Choose two different Zamboanga landmarks above or tap
                  a quick trip preset to compute official fares.
                </p>
              </div>
            </div>
          </section>
        ) : !routeInfo || fares.isSamePoint ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-sm font-semibold text-slate-600">
              Calculating Zamboanga road distance and official fares...
            </p>
          </section>
        ) : (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-950 sm:text-lg">
                Official Fare Matrix
              </h2>
              <span className="text-xs font-medium text-slate-600">
                {isDiscounted
                  ? '20% Student/Senior/PWD rate active'
                  : 'Regular commuter rate'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <article className="flex flex-col justify-between rounded-2xl border-2 border-slate-900 bg-white p-4 shadow-xs">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold tracking-wide text-slate-900 uppercase">
                      Tricycle
                    </span>
                    <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white">
                      Ord. No. 617
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-3xl font-black tracking-tight text-slate-950">
                      {formatPeso(fares.tricycle.final)}
                    </span>
                    {isDiscounted && (
                      <span className="text-xs font-semibold text-slate-400 line-through">
                        {formatPeso(fares.tricycle.regular)}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs font-semibold text-slate-600">
                    Per trip ({paxCount === 3 ? '3 passengers' : '1–2 passengers'})
                  </p>
                </div>
                <p className="mt-3 rounded-xl bg-slate-100 px-2.5 py-2 text-xs font-medium text-slate-700">
                  {fares.tricycle.breakdown}
                </p>
              </article>

              <article className="flex flex-col justify-between rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold tracking-wide text-emerald-900 uppercase">
                      Traditional Jeepney
                    </span>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-900">
                      LTFRB 2026
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-3xl font-black tracking-tight text-emerald-800">
                      {formatPeso(fares.traditionalJeepney.final)}
                    </span>
                    {isDiscounted && (
                      <span className="text-xs font-semibold text-slate-400 line-through">
                        {formatPeso(fares.traditionalJeepney.regular)}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs font-semibold text-slate-600">
                    Per passenger (open-air PUJ)
                  </p>
                </div>
                <p className="mt-3 rounded-xl bg-emerald-50 px-2.5 py-2 text-xs font-medium text-emerald-900">
                  {fares.traditionalJeepney.breakdown}
                </p>
              </article>

              <article className="flex flex-col justify-between rounded-2xl border border-sky-200 bg-white p-4 shadow-xs">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold tracking-wide text-sky-900 uppercase">
                      Modern Jeepney
                    </span>
                    <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-900">
                      Aircon PUJ
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-3xl font-black tracking-tight text-sky-800">
                      {formatPeso(fares.modernJeepney.final)}
                    </span>
                    {isDiscounted && (
                      <span className="text-xs font-semibold text-slate-400 line-through">
                        {formatPeso(fares.modernJeepney.regular)}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs font-semibold text-slate-600">
                    Per passenger (air-conditioned)
                  </p>
                </div>
                <p className="mt-3 rounded-xl bg-sky-50 px-2.5 py-2 text-xs font-medium text-sky-900">
                  {fares.modernJeepney.breakdown}
                </p>
              </article>
            </div>

            {fares.savingsTraditional > 0 && (
              <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-400 bg-emerald-600 px-4 py-3 text-white shadow-xs">
                <Sparkles className="h-5 w-5 shrink-0 text-emerald-100" />
                <p className="text-xs font-extrabold leading-snug sm:text-sm">
                  Save {formatPeso(fares.savingsTraditional)} by riding a
                  Traditional Jeepney (or {formatPeso(fares.savingsModern)} on a
                  Modern Aircon Jeepney) instead of a Tricycle!
                </p>
              </div>
            )}
          </section>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-slate-950 sm:text-lg">
                Overcharge Checker
              </h2>
              <p className="text-xs text-slate-600">
                Check if a tricycle driver&apos;s quoted price is fair under
                Ordinance No. 617.
              </p>
            </div>
            {!isSameStop && !fares.isSamePoint && (
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-800">
                Official: {formatPeso(fares.tricycle.final)}
              </span>
            )}
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="quoted-fare-input"
                className="mb-1.5 block text-xs font-bold text-slate-800"
              >
                Driver Asked For
              </label>
              <div className="relative flex items-center">
                <span className="pointer-events-none absolute left-3.5 text-base font-extrabold text-slate-500">
                  ₱
                </span>
                <input
                  id="quoted-fare-input"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  disabled={isSameStop || fares.isSamePoint}
                  value={quotedFare}
                  onChange={handleQuotedChange}
                  placeholder={
                    isSameStop ? 'Select two different stops' : 'e.g. 60'
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white py-3 pr-10 pl-8 text-base font-bold text-slate-950 placeholder:font-normal placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                />
                {quotedFare && !isSameStop && (
                  <button
                    type="button"
                    aria-label="Clear quoted fare"
                    onClick={() => setQuotedFare('')}
                    className="absolute right-2.5 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">
                Quick test:
              </span>
              {TEST_QUOTES.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  disabled={isSameStop || fares.isSamePoint}
                  onClick={() => setQuotedFare(String(amount))}
                  className={`rounded-full border px-3 py-1 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                    quotedFare === String(amount)
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-400'
                  }`}
                >
                  ₱{amount}
                </button>
              ))}
            </div>

            {isSameStop && (
              <p className="text-xs font-medium text-amber-800">
                Overcharge checker is paused while origin and destination are
                identical.
              </p>
            )}

            {overchargeResult &&
              !overchargeResult.isValid &&
              overchargeResult.message && (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                  {overchargeResult.message}
                </p>
              )}

            {overchargeResult &&
              overchargeResult.isValid &&
              (() => {
                const style = statusStyles[overchargeResult.status]
                const StatusIcon = style.icon
                const sign = overchargeResult.diffPeso > 0 ? '+' : ''
                const pctSign = overchargeResult.diffPercent > 0 ? '+' : ''
                return (
                  <div
                    className={`rounded-2xl border p-4 transition-colors ${style.card}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <StatusIcon className="h-5 w-5 shrink-0" />
                        <span
                          className={`rounded-full px-3 py-0.5 text-xs font-extrabold tracking-wide uppercase ${style.badge}`}
                        >
                          {overchargeResult.label}
                        </span>
                      </div>
                      <div className="text-sm font-black">
                        {overchargeResult.diffPeso === 0
                          ? 'Exact official fare (0%)'
                          : `${sign}${formatPeso(overchargeResult.diffPeso)} (${pctSign}${overchargeResult.diffPercent}%)`}
                      </div>
                    </div>
                    <p className="mt-2 text-xs font-medium leading-relaxed sm:text-sm">
                      {style.summary} Driver asked{' '}
                      <strong>{formatPeso(overchargeResult.quoted)}</strong> vs.
                      official Tricycle rate of{' '}
                      <strong>
                        {formatPeso(overchargeResult.officialFare)}
                      </strong>
                      .
                    </p>
                  </div>
                )
              })()}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-base font-extrabold text-slate-950 sm:text-lg">
            Local Commuter Guide
          </h2>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bus className="h-5 w-5 text-teal-700" />
                <h3 className="text-sm font-extrabold text-slate-950">
                  Jeepney Signboard Guide
                </h3>
              </div>
              {!isSameStop && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    jeepneyGuide.transferNeeded
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-emerald-100 text-emerald-900'
                  }`}
                >
                  {jeepneyGuide.transferNeeded
                    ? '1 Transfer Needed'
                    : 'Direct Route'}
                </span>
              )}
            </div>

            {jeepneyGuide.signboards.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {jeepneyGuide.signboards.map((board) => (
                  <span
                    key={board}
                    className="inline-flex items-center rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-extrabold text-teal-950"
                  >
                    {board}
                  </span>
                ))}
              </div>
            )}

            <p className="mt-3 text-xs leading-relaxed text-slate-700 sm:text-sm">
              {jeepneyGuide.note}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-teal-700" />
              <h3 className="text-sm font-extrabold text-slate-950">
                Polite Commuter Phrases ({dest.shortName})
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {COMMUTER_PHRASES.map((phrase) => {
                const target = dest.shortName
                return (
                  <div
                    key={phrase.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                  >
                    <p className="text-xs font-extrabold text-teal-900">
                      {phrase.situation}
                    </p>
                    <div className="mt-2 space-y-1.5 text-xs">
                      <p className="text-slate-950">
                        <span className="mr-1.5 inline-block rounded bg-teal-700 px-1.5 py-0.5 text-[10px] font-bold text-white uppercase">
                          Chavacano
                        </span>
                        <span className="font-bold">
                          {phrase.chavacano.replaceAll('[Dest]', target)}
                        </span>
                      </p>
                      <p className="text-slate-800">
                        <span className="mr-1.5 inline-block rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-white uppercase">
                          Filipino
                        </span>
                        <span>
                          {phrase.filipino.replaceAll('[Dest]', target)}
                        </span>
                      </p>
                      <p className="text-slate-600">
                        <span className="mr-1.5 inline-block rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 uppercase">
                          English
                        </span>
                        <span>
                          {phrase.english.replaceAll('[Dest]', target)}
                        </span>
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 shadow-xs">
            <div className="flex items-start gap-2.5">
              <PhoneCall className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-extrabold text-rose-950">
                  Zamboanga Tricycle Complaint Desk
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-rose-900">
                  Experienced overcharging or fare refusal? Always note the{' '}
                  <strong>tricycle body number</strong>, plate number, time, and
                  route before calling or texting the city hotline.
                </p>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {COMPLAINT_CONTACTS.map((contact) => (
                    <a
                      key={contact.tel}
                      href={`tel:${contact.tel}`}
                      className="flex items-center justify-between rounded-xl border border-rose-300 bg-white px-3.5 py-2.5 text-rose-950 shadow-2xs transition-colors hover:bg-rose-600 hover:text-white"
                    >
                      <div>
                        <span className="block text-[11px] font-bold opacity-75">
                          {contact.network}
                        </span>
                        <span className="text-sm font-black tracking-wide">
                          {contact.display}
                        </span>
                      </div>
                      <span className="rounded-full bg-rose-100 px-2.5 py-1 text-xs font-extrabold text-rose-800">
                        Tap to Call
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
