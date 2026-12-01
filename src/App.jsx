import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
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
  getRecommendedJeepneys,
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
    if (isSameStop || !routeInfo || fares.isSamePoint) {
      return null
    }
    return evaluateOvercharge(quotedFare, fares.tricycle.final)
  }, [quotedFare, fares.tricycle.final, fares.isSamePoint, isSameStop, routeInfo])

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

  const verdictStyles = {
    fair: {
      pill: 'bg-emerald-100 text-emerald-900 border-emerald-200',
      icon: CheckCircle2,
    },
    'slightly-high': {
      pill: 'bg-amber-100 text-amber-900 border-amber-200',
      icon: AlertTriangle,
    },
    overcharged: {
      pill: 'bg-rose-100 text-rose-900 border-rose-200',
      icon: ShieldAlert,
    },
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F7F6F2] text-stone-900">
      <div className="h-1 w-full bg-gradient-to-r from-emerald-500 via-amber-400 to-rose-500" />

      <header className="border-b border-emerald-900/80 bg-emerald-950 text-white">
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h1 className="text-base font-extrabold tracking-tight text-white sm:text-lg">
              Cuanto el Plete?
            </h1>
            <p className="text-xs font-medium text-emerald-200/80">
              Zamboanga City Fare &amp; Route Guide
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-amber-400/35 bg-amber-400/15 px-3 py-1 text-[11px] font-semibold tracking-wide text-amber-200">
            Ord. No. 617 • LTFRB 2026
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4 sm:space-y-5 sm:px-6 sm:py-6">
        <section className="space-y-3 rounded-2xl border border-stone-200/80 bg-white p-3.5 shadow-sm sm:p-4">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
            <div className="relative min-w-0">
              <span className="pointer-events-none absolute top-1/2 left-3 h-2 w-2 -translate-y-1/2 rounded-full bg-emerald-600" />
              <select
                id="origin-select"
                aria-label="Origin"
                value={originId}
                onChange={(event) => setOriginId(event.target.value)}
                className="w-full min-w-0 rounded-xl border border-stone-200 bg-stone-50/80 py-2.5 pr-3 pl-7 text-sm font-medium text-stone-900 transition-colors focus:border-emerald-700 focus:bg-white focus:outline-none"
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
                className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 bg-stone-50 text-stone-600 transition-colors hover:border-emerald-700 hover:bg-emerald-50 hover:text-emerald-900"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="relative min-w-0">
              <span className="pointer-events-none absolute top-1/2 left-3 h-2 w-2 -translate-y-1/2 rounded-full bg-rose-600" />
              <select
                id="dest-select"
                aria-label="Destination"
                value={destId}
                onChange={(event) => setDestId(event.target.value)}
                className="w-full min-w-0 rounded-xl border border-stone-200 bg-stone-50/80 py-2.5 pr-3 pl-7 text-sm font-medium text-stone-900 transition-colors focus:border-emerald-700 focus:bg-white focus:outline-none"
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

          <div className="flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5">
            {PRESET_TRIPS.map((preset) => {
              const isActive =
                originId === preset.originId && destId === preset.destId
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handlePreset(preset)}
                  className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-emerald-900 text-white shadow-2xs'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200/80 hover:text-stone-900'
                  }`}
                >
                  {preset.label}
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-stone-100 pt-2.5">
            <div className="inline-flex rounded-full bg-stone-100 p-0.5">
              <button
                type="button"
                onClick={() => setPaxCount(2)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  paxCount === 2
                    ? 'bg-emerald-900 text-white shadow-2xs'
                    : 'text-stone-700 hover:text-stone-950'
                }`}
              >
                1–2 pax
              </button>
              <button
                type="button"
                onClick={() => setPaxCount(3)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  paxCount === 3
                    ? 'bg-emerald-900 text-white shadow-2xs'
                    : 'text-stone-700 hover:text-stone-950'
                }`}
              >
                3 pax (+₱10)
              </button>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={isDiscounted}
              onClick={() => setIsDiscounted((prev) => !prev)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                isDiscounted
                  ? 'bg-emerald-900 text-white shadow-2xs'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200/80 hover:text-stone-950'
              }`}
            >
              Student / Senior / PWD (−20%)
            </button>
          </div>
        </section>

        <section className="space-y-2">
          <div className="overflow-hidden rounded-2xl border border-stone-200 shadow-sm [&>div]:rounded-none [&>div]:border-0">
            <RouteMap
              origin={origin}
              dest={dest}
              route={routeInfo}
              isLoading={isRouting}
            />
          </div>
          {!isSameStop && routeInfo && (
            <p className="px-1 text-xs font-medium text-stone-500">
              {routeInfo.distanceKm.toFixed(2)} km road distance • ~
              {routeInfo.durationMin} min ride
            </p>
          )}
        </section>

        {isSameStop ? (
          <section className="flex items-start gap-2.5 rounded-2xl border border-amber-300/80 bg-amber-50 p-3.5 text-amber-950 shadow-sm">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <p className="text-xs leading-relaxed sm:text-sm">
              Origin and destination are both <strong>{origin.shortName}</strong>.
              Pick two different stops to calculate fares.
            </p>
          </section>
        ) : !routeInfo || fares.isSamePoint ? (
          <section className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-stone-500">
              Calculating road distance and official fares...
            </p>
          </section>
        ) : (
          <section className="space-y-2.5">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <article className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-stone-900">
                    Tricycle
                  </span>
                  <span className="text-[11px] font-medium text-stone-500">
                    Ord. 617
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold tracking-tight text-stone-950">
                    {formatPeso(fares.tricycle.final)}
                  </span>
                  {isDiscounted && (
                    <span className="text-xs text-stone-400 line-through">
                      {formatPeso(fares.tricycle.regular)}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-stone-500">
                  {fares.tricycle.breakdown}
                </p>
              </article>

              <article className="rounded-2xl border border-emerald-500/50 bg-emerald-50/40 p-4 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-emerald-950">
                    Traditional Jeepney
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                    Best Value
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold tracking-tight text-emerald-900">
                    {formatPeso(fares.traditionalJeepney.final)}
                  </span>
                  {isDiscounted && (
                    <span className="text-xs text-stone-400 line-through">
                      {formatPeso(fares.traditionalJeepney.regular)}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-emerald-900/75">
                  {fares.traditionalJeepney.breakdown}
                </p>
              </article>

              <article className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-stone-900">
                    Modern Jeepney
                  </span>
                  <span className="text-[11px] font-medium text-stone-500">
                    Aircon
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold tracking-tight text-stone-950">
                    {formatPeso(fares.modernJeepney.final)}
                  </span>
                  {isDiscounted && (
                    <span className="text-xs text-stone-400 line-through">
                      {formatPeso(fares.modernJeepney.regular)}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-stone-500">
                  {fares.modernJeepney.breakdown}
                </p>
              </article>
            </div>

            {fares.savingsTraditional > 0 && (
              <div className="rounded-xl bg-emerald-900 px-4 py-2.5 text-xs font-medium text-emerald-50 shadow-sm sm:text-sm">
                Save{' '}
                <span className="font-extrabold text-amber-300">
                  {formatPeso(fares.savingsTraditional)}
                </span>{' '}
                with Traditional Jeepney (or{' '}
                <span className="font-bold text-amber-300">
                  {formatPeso(fares.savingsModern)}
                </span>{' '}
                with Modern Jeepney) vs Tricycle.
              </div>
            )}
          </section>
        )}

        <section className="space-y-2.5 rounded-2xl border border-stone-200/80 bg-white p-3.5 shadow-sm sm:p-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <label
              htmlFor="quoted-fare-input"
              className="text-xs font-semibold text-stone-700 sm:text-sm"
            >
              Driver asked
            </label>

            <div className="relative flex w-32 items-center">
              <span className="pointer-events-none absolute left-3 text-sm font-semibold text-stone-400">
                ₱
              </span>
              <input
                id="quoted-fare-input"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                disabled={isSameStop || !routeInfo || fares.isSamePoint}
                value={quotedFare}
                onChange={handleQuotedChange}
                placeholder="0"
                className="w-full rounded-xl border border-stone-200 bg-stone-50/80 py-1.5 pr-7 pl-7 text-sm font-semibold text-stone-950 placeholder:text-stone-400 focus:border-emerald-700 focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
              />
              {quotedFare && !isSameStop && (
                <button
                  type="button"
                  aria-label="Clear quoted fare"
                  onClick={() => setQuotedFare('')}
                  className="absolute right-2 text-stone-400 hover:text-stone-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {overchargeResult &&
              overchargeResult.isValid &&
              (() => {
                const style = verdictStyles[overchargeResult.status]
                const VerdictIcon = style.icon
                const sign = overchargeResult.diffPeso > 0 ? '+' : ''
                const pctSign = overchargeResult.diffPercent > 0 ? '+' : ''
                return (
                  <div
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${style.pill}`}
                  >
                    <VerdictIcon className="h-3.5 w-3.5 shrink-0" />
                    <span>{overchargeResult.label}</span>
                    <span className="opacity-80">
                      {overchargeResult.diffPeso === 0
                        ? '(exact)'
                        : `(${sign}${formatPeso(overchargeResult.diffPeso)}, ${pctSign}${overchargeResult.diffPercent}%)`}
                    </span>
                  </div>
                )
              })()}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {TEST_QUOTES.map((amount) => (
              <button
                key={amount}
                type="button"
                disabled={isSameStop || !routeInfo || fares.isSamePoint}
                onClick={() => setQuotedFare(String(amount))}
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                  quotedFare === String(amount)
                    ? 'bg-emerald-900 text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200/80 hover:text-stone-950'
                }`}
              >
                ₱{amount}
              </button>
            ))}
            {!isSameStop && routeInfo && !fares.isSamePoint && (
              <span className="ml-auto text-[11px] font-medium text-stone-500">
                Official trike: {formatPeso(fares.tricycle.final)}
              </span>
            )}
          </div>

          {overchargeResult &&
            !overchargeResult.isValid &&
            overchargeResult.message && (
              <p className="text-xs font-medium text-rose-700">
                {overchargeResult.message}
              </p>
            )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-sm">
          <div
            role="tablist"
            aria-label="Local Commuter Guide"
            className="grid grid-cols-3 border-b border-stone-200 bg-stone-50/80"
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
                  className={`border-b-2 px-2 py-2.5 text-xs font-semibold transition-colors sm:text-sm ${
                    isSelected
                      ? 'border-emerald-800 bg-white text-emerald-950'
                      : 'border-transparent text-stone-500 hover:text-stone-800'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          <div className="p-4">
            {activeTab === 'route' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-stone-500">
                    Recommended signboards
                  </span>
                  {!isSameStop && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        jeepneyGuide.transferNeeded
                          ? 'bg-amber-100/80 text-amber-900'
                          : 'bg-emerald-100/80 text-emerald-900'
                      }`}
                    >
                      {jeepneyGuide.transferNeeded
                        ? '1 Transfer'
                        : 'Direct Route'}
                    </span>
                  )}
                </div>

                {jeepneyGuide.signboards.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {jeepneyGuide.signboards.map((board) => (
                      <span
                        key={board}
                        className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-semibold text-stone-900"
                      >
                        {board}
                      </span>
                    ))}
                  </div>
                )}

                <p className="text-xs leading-relaxed text-stone-600 sm:text-sm">
                  {jeepneyGuide.note}
                </p>
              </div>
            )}

            {activeTab === 'phrases' && (
              <div className="divide-y divide-stone-100">
                {COMMUTER_PHRASES.map((phrase) => {
                  const target = dest.shortName
                  return (
                    <div
                      key={phrase.id}
                      className="py-3 first:pt-0 last:pb-0"
                    >
                      <p className="text-[11px] font-medium text-stone-400">
                        {phrase.situation}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-stone-950">
                        {phrase.chavacano.replaceAll('[Dest]', target)}
                      </p>
                      <p className="mt-0.5 text-xs text-stone-600">
                        {phrase.filipino.replaceAll('[Dest]', target)}
                      </p>
                      <p className="text-xs text-stone-400">
                        {phrase.english.replaceAll('[Dest]', target)}
                      </p>
                    </div>
                  )
                })}
              </div>
            )}

            {activeTab === 'report' && (
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-stone-600 sm:text-sm">
                  Note the{' '}
                  <strong className="text-stone-900">
                    tricycle body number
                  </strong>
                  , time, and route before contacting the Zamboanga City
                  Tricycle Complaint Desk.
                </p>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {COMPLAINT_CONTACTS.map((contact) => (
                    <a
                      key={contact.tel}
                      href={`tel:${contact.tel}`}
                      className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50/80 px-3.5 py-2.5 transition-colors hover:border-emerald-700 hover:bg-emerald-50/50"
                    >
                      <div>
                        <span className="block text-[11px] font-medium text-stone-500">
                          {contact.network}
                        </span>
                        <span className="text-sm font-bold text-stone-950">
                          {contact.display}
                        </span>
                      </div>
                      <PhoneCall className="h-4 w-4 text-emerald-800" />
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
