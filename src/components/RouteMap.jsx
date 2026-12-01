import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { Loader2, WifiOff } from 'lucide-react'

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

    L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
      {
        attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
        subdomains: 'abcd',
        maxZoom: 19,
      },
    ).addTo(map)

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

    return () => {
      window.clearTimeout(mountTimer)
      window.removeEventListener('resize', handleResize)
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
      color: isFallback ? '#d97706' : '#0f766e',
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
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 })
    }
  }, [origin, dest, route])

  const showFallbackBadge = !isLoading && route?.source === 'fallback'

  return (
    <div className="relative h-64 w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm sm:h-80">
      <div ref={containerRef} className="h-full w-full" />

      {isLoading && (
        <div className="pointer-events-none absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-slate-900/85 px-3 py-1.5 text-xs font-medium text-white shadow-sm backdrop-blur-xs">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>Routing...</span>
        </div>
      )}

      {showFallbackBadge && (
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-10 flex justify-start sm:right-auto">
          <div className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50/95 px-3 py-1.5 text-xs font-semibold text-amber-900 shadow-sm backdrop-blur-xs">
            <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-700" />
            <span className="truncate">
              Estimated road distance — offline fallback
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
