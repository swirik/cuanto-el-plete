import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { Loader2, Navigation, WifiOff } from 'lucide-react'

const ZAMBOANGA_CENTER = [6.912, 122.072]

function createPinIcon(label, bgClass) {
  return L.divIcon({
    className: 'bg-transparent border-0',
    html: `<div class="flex h-7 w-7 items-center justify-center rounded-full ${bgClass} text-xs font-bold text-white shadow-md ring-2 ring-white">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    tooltipAnchor: [0, -16],
  })
}

export default function RouteMap({ origin, dest, route, isLoading }) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const layerGroupRef = useRef(null)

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

    const mountTimer = window.setTimeout(() => {
      map.invalidateSize()
    }, 150)

    const handleResize = () => {
      map.invalidateSize()
    }
    window.addEventListener('resize', handleResize)

    let resizeObserver = null
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        map.invalidateSize()
      })
      resizeObserver.observe(container)
    }

    return () => {
      window.clearTimeout(mountTimer)
      window.removeEventListener('resize', handleResize)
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
      map.setView([origin.lat, origin.lng], 15, { animate: true })
      return
    }

    const coords =
      route?.coordinates && route.coordinates.length >= 2
        ? route.coordinates
        : [
            [origin.lat, origin.lng],
            [dest.lat, dest.lng],
          ]

    const isFallback = route?.source === 'fallback'

    const polyline = L.polyline(coords, {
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

    const bounds = polyline.getBounds()
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 })
    }
  }, [origin, dest, route])

  const showFallbackBadge = !isLoading && route?.source === 'fallback'
  const showDistancePill =
    !isLoading &&
    origin &&
    dest &&
    origin.id !== dest.id &&
    route &&
    route.source !== 'same'

  return (
    <div className="relative h-[280px] w-full overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-100 shadow-sm lg:h-full lg:min-h-[380px]">
      <div ref={containerRef} className="h-full w-full" />

      {isLoading && (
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
