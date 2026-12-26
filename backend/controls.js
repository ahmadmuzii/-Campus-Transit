import { waitingTime, delayMinutes } from './simulator.js'

function check(condition, message) {
    if (!condition) throw Object.assign(Error(message), { status: 400 })
}

function coordinates({ lat, lng }) {
    check(Number.isFinite(lat) && Math.abs(lat) <= 90, 'Invalid latitude.')
    check(Number.isFinite(lng) && Math.abs(lng) <= 180, 'Invalid longitude.')
    return { lat, lng }
}

function saveItem(list, input, fields) {
    const name = typeof input.name === 'string' && input.name.trim()
    check(name && name.length <= 40, 'Enter a name of up to 40 characters.')
    const item = list.find(x => x.id === input.id)
    check(!input.id || item, 'Item no longer exists.')
    check(!list.some(x => x !== item && x.name.toLowerCase() === name.toLowerCase()), 'Name already used.')
    if (item) Object.assign(item, { name }, fields)
    else {
        check(list.length < 300, 'Maximum of 300 items reached.')
        list.push({ id: list.length + 1, name, ...fields })
    }
}

function saveRoute(data, input) {
    const { stops, minutes, color } = input
    check(Array.isArray(stops) && stops.length >= 2, 'Choose at least two stops.')
    check(stops.every(id => data.stops.some(s => s.id === id)), 'Unknown stop.')
    check(new Set(stops).size === stops.length, 'Use each stop only once.')
    check(Array.isArray(minutes) && minutes.length === stops.length - 1, 'Enter all travel times.')
    check(minutes.every(n => Number.isInteger(n) && n >= 1 && n <= 120), 'Use 1–120 minutes per leg.')
    check(typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color), 'Invalid route color.')
    saveItem(data.routes, input, { stops, minutes, color })
}

function controlBus(data, input) {
    const bus = data.buses.find(b => b.id === input.id)
    check(bus, 'Unknown bus.')
    const now = Date.now()
    if (input.action === 'start') {
        check(!bus.start, 'Trip already started.')
        check(data.routes.some(r => r.id === input.route), 'Choose a route.')
        check(Number.isInteger(input.delay) && input.delay >= 0 && input.delay <= 180, 'Use 0–180 minutes.')
        bus.start = now
        bus.scheduled = now - input.delay * 60000
        bus.route = input.route
        bus.crowd = 'Low'
        return
    }
    check(bus.start && bus.start === input.start, 'Trip changed. Please try again.')
    if (input.action === 'end') {
        const route = data.routes.find(r => r.id === bus.route).name
        const delay = delayMinutes(bus, now)
        data.trips.unshift({ id: bus.id, start: bus.start, end: now, route, delay, crowd: bus.crowd })
        data.trips = data.trips.slice(0, 500)
        bus.start = bus.scheduled = null
        delete bus.gps
        delete bus.hold
        delete bus.waited
    } else if (input.action === 'hold') {
        check(!bus.hold && !(bus.gps && now - bus.gps.time < 30000), 'Choose simulator mode first.')
        bus.hold = now
    } else if (input.action === 'resume') {
        check(bus.hold, 'This trip is already moving.')
        bus.waited = waitingTime(bus, now)
        delete bus.hold
    } else if (input.action === 'crowd') {
        check(['Low', 'Medium', 'High'].includes(input.crowd), 'Invalid crowd level.')
        bus.crowd = input.crowd
    } else if (input.action === 'gps') {
        check(!bus.hold, 'Resume the trip before sharing GPS.')
        bus.gps = { ...coordinates(input), time: now }
    } else if (input.action === 'simulate') {
        delete bus.gps
    } else check(false, 'Unknown bus action.')
}

export function applyChange(data, resource, input) {
    if (resource === 'buses') controlBus(data, input)
    else if (resource === 'routes') saveRoute(data, input)
    else if (resource === 'stops') saveItem(data.stops, input, coordinates(input))
    else check(false, 'Unknown resource.')
}
