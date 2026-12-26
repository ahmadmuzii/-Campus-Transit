import { labelStop } from './labels.js'
import { $, escapeText, routeFor, stopName } from './common.js'
import { pathBetween } from './path.js'

const map = L.map('map', { scrollWheelZoom:false, zoomSnap:0.25, maxZoom:19 })
const layer = L.layerGroup().addTo(map)
const markers = new Map()
let layout, bounds, currentStop

L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · OSRM'
}).addTo(map)

function fit() {
    if (bounds) map.fitBounds(bounds, { padding:[32, 46], maxZoom:15, animate:false })
}
$('reset').onclick = fit
map.on('resize', fit)
map.on('zoomend', () => $('map').classList.toggle('close', map.getZoom() >= 12.5))

function drawLines(data, filter, selected) {
    layer.clearLayers()
    const routes = data.routes.filter(r => !filter || r.id === filter)
    const visible = new Set(routes.flatMap(r => r.stops))
    const stops = data.stops.filter(s => !filter || visible.has(s.id))
    const coords = id => stops.find(s => s.id === id)
    bounds = L.latLngBounds(stops.map(s => [s.lat,s.lng]))
    for (const route of routes) {
        const path = route.stops.slice(1).flatMap((id,i) => pathBetween(coords(route.stops[i]), coords(id)))
        bounds.extend(L.latLngBounds(path))
        L.polyline(path, { color:route.color, weight:filter ? 5 : 3, opacity:filter ? 0.9 : 0.7 })
            .addTo(layer).bindTooltip(escapeText(route.name))
            .on('click', () => choose('filter', route.id))
    }
    for (const stop of stops) {
        const active = stop.id === selected
        const dot = L.circleMarker(stop, {
            radius:active ? 8 : filter ? 5 : 3, weight:active ? 3 : 1.5,
            color:'#263928', fillColor:active ? '#f6c260' : '#fff', fillOpacity:1
        }).addTo(layer)
        labelStop(dot, stop, active, filter ? routes[0] : null)
        dot.on('click', () => choose('stop', stop.id))
        if (active) dot.bringToFront()
    }
    $('legend').textContent = filter ? stops.length + ' stops · Select a stop to check arrivals'
        : routes.length + ' routes · ' + stops.length + ' stops · Select a line to view its route'
}

function choose(field, id) {
    $(field).value = id
    $(field).dispatchEvent(new Event('change'))
}

export function drawMap(data, selected, filter) {
    const key = JSON.stringify([data.stops, data.routes, filter])
    if (layout !== key || currentStop !== selected) {
        drawLines(data, filter, selected)
        if (layout !== key) fit()
        else map.panInside(data.stops.find(s => s.id === selected), {padding:[42,45]})
        layout = key
        currentStop = selected
    }
    for (const bus of data.buses) {
        let marker = markers.get(bus.id)
        if (!bus.start || (filter && bus.route !== filter)) {
            marker?.remove()
            markers.delete(bus.id)
            continue
        }
        const route = routeFor(data, bus)
        if (!marker || marker.color !== route.color) {
            marker?.remove()
            const icon = L.divIcon({
                className:'vehicle', iconSize:[24,24],
                html:`<div class="bus-marker" style="background:${route.color}">
                    <img src="bus.svg" alt=""><span>${bus.id}</span></div>`
            })
            marker = L.marker(bus, {icon, title:'Bus ' + bus.id}).addTo(map).bindPopup('')
            marker.color = route.color
            markers.set(bus.id, marker)
        }
        marker.setLatLng(bus)
        const delay = bus.delay ? bus.delay + ' min late' : 'On time'
        marker.setPopupContent(`<b>Bus ${bus.id} · ${escapeText(route.name)}</b><br>
            ${bus.source} · ${bus.crowd} crowd<br>
            Next: ${stopName(data, bus.arrivals[0]?.stop)}<br>${delay}`)
    }
}

export function focusBus(id) {
    const marker = markers.get(id)
    if (!marker) return
    map.setView(marker.getLatLng(), 14)
    marker.openPopup()
    $('map').scrollIntoView({ block:'center', behavior:'smooth' })
}
