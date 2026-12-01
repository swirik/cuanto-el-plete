import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { Loader2, Navigation, WifiOff } from 'lucide-react'

const ZAMBOANGA_CENTER = [6.912, 122.072]

const FIT_OPTIONS = {
  paddingTopLeft: [36, 36],
  paddingBottomRight: [36, 76],
  maxZoom: 15,
  animate: false,
}

function createPinIcon(label, bgClass) {
  return L.divIcon({
    className: 'bg-transparent border-0',
    html: `<div class="flex h-7 w-7 items-center justify-center rounded-full ${bgClass} text-xs font-bold text-white shadow-md ring-2 ring-white">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    tooltipAnchor: [0, -16],
  })
}

function frameMap(map, target) {
  map.invalidateSize({ animate: false })
  if (!target) {
    return
  }
  if (target.type === 'single') {
    map.setView(target.center, 15, { animate: false })
    return
  }
  if (target.bounds && target.bounds.isValid()) {
    map.fitBounds(target.bounds, FIT_OPTIONS)
  }
}

export default function RouteMap({
  origin,
  dest,
  route,
  isLoading,
  pinMode = null,
  onMapPick,
  onCancelPinMode,
}) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const layerGroupRef = useRef(null)
  const viewTargetRef = useRef(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) {
      return undefined
    }

    const map = L.map(container, {
      center: ZAMBOANGA_CENTER,
      zoom: 13,
      zoomControl: true,
      scrollWheelZoom: false,
    })

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map)

    const layerGroup = L.layerGroup().addTo(map)
    mapRef.current = map
    layerGroupRef.current = layerGroup

    const handleFrame = () => {
      frameMap(map, viewTargetRef.current)
    }

    map.invalidateSize({ animate: false })
    const mountTimer = window.setTimeout(handleFrame, 150)
    window.addEventListener('resize', handleFrame)

    let resizeObserver = null
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(handleFrame)
      resizeObserver.observe(container)
    }

    return () => {
      window.clearTimeout(mountTimer)
      window.removeEventListener('resize', handleFrame)
      if (resizeObserver) {
        resizeObserver.disconnect()
      }
      map.remove()
      mapRef.current = null
      layerGroupRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !pinMode || !onMapPick) {
      return undefined
    }

    const handleClick = (event) => {
      onMapPick(event.latlng.lat, event.latlng.lng)
    }

    map.on('click', handleClick)

    return () => {
      map.off('click', handleClick)
    }
  }, [pinMode, onMapPick])

  useEffect(() => {
    const map = mapRef.current
    const layerGroup = layerGroupRef.current
    if (!map || !layerGroup || !origin || !dest) {
      return
    }

    layerGroup.clearLayers()

    const originIcon = createPinIcon('A', 'bg-emerald-600')
    const destIcon = createPinIcon('B', 'bg-rose-600')

    if (origin.id === dest.id) {
      L.marker([origin.lat, origin.lng], { icon: originIcon })
        .bindTooltip(origin.shortName, { direction: 'top' })
        .addTo(layerGroup)
      viewTargetRef.current = {
        type: 'single',
        center: [origin.lat, origin.lng],
      }
      frameMap(map, viewTargetRef.current)
      const timer = window.setTimeout(() => {
        frameMap(map, viewTargetRef.current)
      }, 150)
      return () => {
        window.clearTimeout(timer)
      }
    }

    const coords =
      route?.coordinates && route.coordinates.length >= 2
        ? route.coordinates
        : [
            [origin.lat, origin.lng],
            [dest.lat, dest.lng],
          ]

    const isFallback = route?.source === 'fallback'

    L.polyline(coords, {
      color: isFallback ? '#d97706' : '#059669',
      weight: isFallback ? 4 : 5,
      opacity: 0.9,
      dashArray: isFallback ? '8 8' : undefined,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(layerGroup)

    L.marker([origin.lat, origin.lng], { icon: originIcon })
      .bindTooltip(`From: ${origin.shortName}`, { direction: 'top' })
      .addTo(layerGroup)

    L.marker([dest.lat, dest.lng], { icon: destIcon })
      .bindTooltip(`To: ${dest.shortName}`, { direction: 'top' })
      .addTo(layerGroup)

    const bounds = L.latLngBounds([
      [origin.lat, origin.lng],
      [dest.lat, dest.lng],
    ])
    for (const point of coords) {
      bounds.extend(point)
    }

    viewTargetRef.current = {
      type: 'bounds',
      bounds,
    }
    frameMap(map, viewTargetRef.current)
    const timer = window.setTimeout(() => {
      frameMap(map, viewTargetRef.current)
    }, 150)
    return () => {
      window.clearTimeout(timer)
    }
  }, [origin, dest, route])

  const showFallbackBadge = !isLoading && !pinMode && route?.source === 'fallback'
  const showDistancePill =
    !isLoading &&
    origin &&
    dest &&
    origin.id !== dest.id &&
    route &&
    route.source !== 'same'

  return (
    <div
      className={`relative h-[300px] w-full overflow-hidden rounded-2xl border bg-slate-100 shadow-sm sm:h-[340px] lg:h-[420px] ${
        pinMode
          ? 'border-emerald-500 ring-2 ring-emerald-500/30 [&_.leaflet-container]:!cursor-crosshair'
          : 'border-slate-200/80'
      }`}
    >
      <div
        ref={containerRef}
        className="h-full w-full"
        style={{ width: '100%', height: '100%', minHeight: '300px' }}
      />

      {pinMode && (
        <div className="absolute top-3 left-1/2 z-20 flex w-max max-w-[calc(100%-5.5rem)] -translate-x-1/2 items-center gap-2 rounded-full bg-slate-900/95 px-3.5 py-1.5 text-xs font-semibold text-white shadow-lg backdrop-blur-md sm:text-sm">
          <span className="truncate">
            {pinMode === 'origin'
              ? 'Tap map to set starting point'
              : 'Tap map to set destination'}
          </span>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              onCancelPinMode?.()
            }}
            className="shrink-0 rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-white transition-colors hover:bg-white/25"
          >
            Cancel
          </button>
        </div>
      )}

      {isLoading && !pinMode && (
        <div className="pointer-events-none absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-slate-900/85 px-3 py-1.5 text-xs font-semibold text-white shadow-sm backdrop-blur-md">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>Updating route...</span>
        </div>
      )}

      {showFallbackBadge && (
        <div className="pointer-events-none absolute top-3 right-3 z-10 inline-flex max-w-[calc(100%-4.5rem)] items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50/95 px-3 py-1.5 text-xs font-semibold text-amber-900 shadow-sm backdrop-blur-md">
          <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-700" />
          <span className="truncate">
            Estimated road distance — offline fallback
          </span>
        </div>
      )}

      {showDistancePill && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 inline-flex items-center gap-2 rounded-full bg-white/95 px-4 py-2 text-sm font-semibold text-slate-800 tabular-nums shadow-md backdrop-blur-md">
          <Navigation className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>
            {route.distanceKm.toFixed(2)} km • ~{route.durationMin} min ride
          </span>
        </div>
      )}
    </div>
  )
}
