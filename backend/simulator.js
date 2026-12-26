import { pathBetween, pointOnPath, nearestLeg } from '../public/js/path.js'

export function waitingTime(bus, now) {
    return (bus.waited || 0) + (bus.hold ? now - bus.hold : 0)
}

export function delayMinutes(bus, now) {
    return Math.ceil((bus.start - bus.scheduled + waitingTime(bus, now)) / 60000)
}

function locate(legs, elapsed) {
    let index = 0
    while (index < legs.length - 1 && elapsed >= legs[index]) {
        elapsed -= legs[index]
        index++
    }
    return { index, fraction: elapsed / legs[index] }
}

function nextStops(points, legs, index, fraction) {
    const arrivals = []
    let minutes = (1 - fraction) * legs[index]
    for (let i = index + 1; i < points.length; i++) {
        arrivals.push({ stop: points[i].id, minutes: Math.ceil(minutes), step: i - index })
        if (i < legs.length) minutes += legs[i]
    }

    // A stop already passed is served on the way back.
    for (let i = legs.length - 1; i >= 0; i--) {
        minutes += legs[i]
        if (i <= index) {
            const step = 2 * legs.length - index - i
            arrivals.push({ stop: points[i].id, minutes: Math.ceil(minutes), step, returnTrip: true })
        }
    }
    return arrivals
}

function position(bus, data, now) {
    const { id, route, crowd, start, gps } = bus
    const delay = delayMinutes(bus, now)
    const info = { id, route, crowd, start, delay, arrivals: [] }
    if (!start) return info

    const line = data.routes.find(r => r.id === route)
    const duration = line.minutes.reduce((sum, n) => sum + n, 0)
    const elapsed = Math.max(0, now - start - waitingTime(bus, now)) / 60000
    const returning = Math.floor(elapsed / duration) % 2 === 1
    const ids = returning ? line.stops.toReversed() : line.stops
    const legs = returning ? line.minutes.toReversed() : line.minutes
    const points = ids.map(stop => data.stops.find(s => s.id === stop))
    const live = gps && now - gps.time < 30000
    const progress = live ? nearestLeg(points, gps) : locate(legs, elapsed % duration)
    const { index, fraction } = progress
    const path = pathBetween(points[index], points[index + 1])
    const [lat, lng] = live ? [gps.lat, gps.lng] : pointOnPath(path, fraction)

    info.lat = lat
    info.lng = lng
    info.destination = ids.at(-1)
    info.source = live ? 'GPS' : 'Simulator'
    if (bus.hold) info.source = 'On hold'
    if (live && progress.distance > 0.003) return info
    info.arrivals = nextStops(points, legs, index, fraction)
    return info
}

export function snapshot(data, now = Date.now()) {
    return {
        now, version: data.version, stops: data.stops, routes: data.routes,
        buses: data.buses.map(bus => position(bus, data, now)),
        trips: data.trips
    }
}
