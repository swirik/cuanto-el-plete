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
    <div className="min-h-screen overflow-x-clip bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-2 px-4 py-3.5 sm:px-6">
          <h1 className="text-base font-bold tracking-tight text-slate-950 sm:text-lg">
            Cuanto el Plete?
          </h1>
          <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
            Ord. No. 617 • LTFRB 2026
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4 sm:space-y-5 sm:px-6 sm:py-6">
        <section className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-4">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
            <div className="relative min-w-0">
              <span className="pointer-events-none absolute top-1/2 left-3 h-2 w-2 -translate-y-1/2 rounded-full bg-emerald-600" />
              <select
                id="origin-select"
                aria-label="Origin"
                value={originId}
                onChange={(event) => setOriginId(event.target.value)}
                className="w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-3 pl-7 text-sm font-medium text-slate-900 transition-colors focus:border-teal-600 focus:bg-white focus:outline-none"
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
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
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
                className="w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-3 pl-7 text-sm font-medium text-slate-900 transition-colors focus:border-teal-600 focus:bg-white focus:outline-none"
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
                  className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                    isActive
                      ? 'border-teal-700 bg-teal-50 text-teal-900'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  {preset.label}
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
            <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setPaxCount(2)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  paxCount === 2
                    ? 'bg-white text-slate-950 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                1–2 pax
              </button>
              <button
                type="button"
                onClick={() => setPaxCount(3)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  paxCount === 3
                    ? 'bg-white text-slate-950 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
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
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                isDiscounted
                  ? 'border-teal-700 bg-teal-700 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
              }`}
            >
              Student / Senior / PWD (−20%)
            </button>
          </div>
        </section>

        <section className="space-y-2">
          <RouteMap
            origin={origin}
            dest={dest}
            route={routeInfo}
            isLoading={isRouting}
          />
          {!isSameStop && routeInfo && (
            <p className="px-1 text-xs text-slate-500">
              {routeInfo.distanceKm.toFixed(2)} km road distance • ~
              {routeInfo.durationMin} min ride
            </p>
          )}
        </section>

        {isSameStop ? (
          <section className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-amber-950">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <p className="text-xs leading-relaxed sm:text-sm">
              Origin and destination are both <strong>{origin.shortName}</strong>.
              Pick two different stops to calculate fares.
            </p>
          </section>
        ) : !routeInfo || fares.isSamePoint ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">
              Calculating road distance and official fares...
            </p>
          </section>
        ) : (
          <section className="space-y-2.5">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <article className="rounded-2xl border border-slate-300 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">
                    Tricycle
                  </span>
                  <span className="text-[11px] font-medium text-slate-500">
                    Ord. 617
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-bold tracking-tight text-slate-950">
                    {formatPeso(fares.tricycle.final)}
                  </span>
                  {isDiscounted && (
                    <span className="text-xs text-slate-400 line-through">
                      {formatPeso(fares.tricycle.regular)}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-500">
                  {fares.tricycle.breakdown}
                </p>
              </article>

              <article className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">
                    Traditional Jeepney
                  </span>
                  <span className="text-[11px] font-medium text-slate-500">
                    LTFRB
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-bold tracking-tight text-emerald-700">
                    {formatPeso(fares.traditionalJeepney.final)}
                  </span>
                  {isDiscounted && (
                    <span className="text-xs text-slate-400 line-through">
                      {formatPeso(fares.traditionalJeepney.regular)}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-500">
                  {fares.traditionalJeepney.breakdown}
                </p>
              </article>

              <article className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">
                    Modern Jeepney
                  </span>
                  <span className="text-[11px] font-medium text-slate-500">
                    Aircon
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-bold tracking-tight text-teal-700">
                    {formatPeso(fares.modernJeepney.final)}
                  </span>
                  {isDiscounted && (
                    <span className="text-xs text-slate-400 line-through">
                      {formatPeso(fares.modernJeepney.regular)}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-500">
                  {fares.modernJeepney.breakdown}
                </p>
              </article>
            </div>

            {fares.savingsTraditional > 0 && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900 sm:text-sm">
                Save {formatPeso(fares.savingsTraditional)} with Traditional
                Jeepney (or {formatPeso(fares.savingsModern)} with Modern
                Jeepney) vs Tricycle.
              </div>
            )}
          </section>
        )}

        <section className="space-y-2.5 rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <label
              htmlFor="quoted-fare-input"
              className="text-xs font-semibold text-slate-700 sm:text-sm"
            >
              Driver asked
            </label>

            <div className="relative flex w-32 items-center">
              <span className="pointer-events-none absolute left-3 text-sm font-semibold text-slate-400">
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
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-1.5 pr-7 pl-7 text-sm font-semibold text-slate-950 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
              />
              {quotedFare && !isSameStop && (
                <button
                  type="button"
                  aria-label="Clear quoted fare"
                  onClick={() => setQuotedFare('')}
                  className="absolute right-2 text-slate-400 hover:text-slate-700"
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
                className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                  quotedFare === String(amount)
                    ? 'border-slate-800 bg-slate-900 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                ₱{amount}
              </button>
            ))}
            {!isSameStop && routeInfo && !fares.isSamePoint && (
              <span className="ml-auto text-[11px] text-slate-500">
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

        <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white">
          <div
            role="tablist"
            aria-label="Local Commuter Guide"
            className="grid grid-cols-3 border-b border-slate-200 bg-slate-50/70"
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
                      ? 'border-teal-700 bg-white text-slate-950'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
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
                  <span className="text-xs font-medium text-slate-500">
                    Recommended signboards
                  </span>
                  {!isSameStop && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        jeepneyGuide.transferNeeded
                          ? 'bg-amber-50 text-amber-800'
                          : 'bg-emerald-50 text-emerald-800'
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
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-900"
                      >
                        {board}
                      </span>
                    ))}
                  </div>
                )}

                <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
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
                      className="py-3 first:pt-0 last:pb-0"
                    >
                      <p className="text-[11px] font-medium text-slate-400">
                        {phrase.situation}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-950">
                        {phrase.chavacano.replaceAll('[Dest]', target)}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {phrase.filipino.replaceAll('[Dest]', target)}
                      </p>
                      <p className="text-xs text-slate-400">
                        {phrase.english.replaceAll('[Dest]', target)}
                      </p>
                    </div>
                  )
                })}
              </div>
            )}

            {activeTab === 'report' && (
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                  Note the <strong className="text-slate-900">tricycle body number</strong>,
                  time, and route before contacting the Zamboanga City Tricycle
                  Complaint Desk.
                </p>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {COMPLAINT_CONTACTS.map((contact) => (
                    <a
                      key={contact.tel}
                      href={`tel:${contact.tel}`}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 transition-colors hover:border-teal-600 hover:bg-teal-50/50"
                    >
                      <div>
                        <span className="block text-[11px] font-medium text-slate-500">
                          {contact.network}
                        </span>
                        <span className="text-sm font-bold text-slate-950">
                          {contact.display}
                        </span>
                      </div>
                      <PhoneCall className="h-4 w-4 text-teal-700" />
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
