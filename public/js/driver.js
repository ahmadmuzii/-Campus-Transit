import { $, connect, routeFor, options, time, stopName, eta, save, notice } from './common.js'

let data, bus, watch, lastSent = 0, sending = false
function control(action, fields = {}, message) {
    return save('buses', { id:bus.id, start:bus.start, action, ...fields }, message)
}

function stopSharing() {
    if (watch !== undefined) navigator.geolocation.clearWatch(watch)
    watch = undefined
    $('gps').textContent = 'Share phone GPS'
    $('gpsStatus').textContent = ''
}

function render(state) {
    data = state
    const buses = data.buses.map(b => ({id:b.id, name:'Bus ' + b.id + ' · ' + routeFor(data,b).name}))
    const menu = options(buses, Number($('bus').value) || buses[0].id)
    if ($('bus').dataset.menu !== menu) {
        $('bus').innerHTML = menu
        $('bus').dataset.menu = menu
    }
    const nextBus = data.buses.find(b => b.id === Number($('bus').value))
    if (bus?.start !== nextBus.start || bus?.id !== nextBus.id) {
        stopSharing()
        $('route').innerHTML = options(data.routes, nextBus.route)
    }
    bus = nextBus
    const choices = options(data.routes, Number($('route').value))
    if (choices !== $('route').dataset.choices) {
        $('route').innerHTML = choices
        $('route').dataset.choices = choices
    }
    $('controls').hidden = !bus.start
    $('startForm').hidden = Boolean(bus.start)
    $('routeTitle').textContent = bus.start ? routeFor(data,bus).name : 'New trip'
    $('source').textContent = bus.source || 'Off duty'
    $('hold').hidden = bus.source === 'GPS' || watch !== undefined
    $('hold').textContent = bus.source === 'On hold' ? 'Resume trip' : 'Pause for traffic'
    $('gps').disabled = bus.source === 'On hold'
    if (watch === undefined) $('gps').textContent = bus.source === 'GPS' ? 'Use simulator' : 'Share phone GPS'
    $('started').textContent = bus.start ?
        `Departed at ${time(bus.start)} PKT · ${bus.delay ? bus.delay + ' min late' : 'On time'}` : ''
    for (const button of $('levels').children) {
        button.setAttribute('aria-pressed', button.textContent === bus.crowd)
    }
    $('towards').textContent = bus.start ? 'Towards ' + data.stops.find(s => s.id === bus.destination).name : ''
    const line = bus.start ? routeFor(data,bus) : data.routes.find(r => r.id === Number($('route').value))
    $('itinerary').innerHTML = line.stops.map(id => '<li>' + stopName(data,id) + '</li>').join('')
    $('upcoming').innerHTML = bus.arrivals.filter(a => !a.returnTrip).map(a =>
        `<div class="trip"><span>${a.step}. ${stopName(data,a.stop)}</span><b>${eta(a.minutes)}</b></div>`
    ).join('') || (bus.start ? 'GPS is outside this route. ETAs paused.' : 'Start a trip to see arrival times.')
}

$('route').onchange = () => render(data)
$('bus').onchange = () => {
    if (watch !== undefined) control('simulate')
    notice('')
    render(data)
}
$('levels').onclick = event => {
    if (event.target.matches('button')) control('crowd', {crowd:event.target.textContent}, 'Crowd level updated.')
}
$('startForm').onsubmit = event => {
    event.preventDefault()
    control('start', {route:Number($('route').value), delay:Number($('delay').value)}, 'Trip started.')
}
$('hold').onclick = () => {
    if (bus.source === 'On hold') control('resume', {}, 'Trip resumed.')
    else control('hold', {}, 'Bus paused. Arrival times assume it leaves now.')
}
$('end').onclick = () => {
    if (confirm('End this trip and add it to the dashboard history?')) control('end', {}, 'Trip recorded.')
}

$('gps').onclick = async () => {
    if (watch !== undefined || bus.source === 'GPS') {
        stopSharing()
        await control('simulate', {}, 'Switched to simulator.')
        return
    }
    if (!$('code').value.trim()) return notice('Enter your staff code first.', true)
    if (!navigator.geolocation) return notice('GPS needs HTTPS or localhost.', true)
    if (!confirm('Publish your current location on the student map for bus ' + bus.id + '?')) return
    $('gpsStatus').textContent = 'Waiting for phone permission…'
    $('gps').textContent = 'Stop sharing GPS'
    lastSent = 0
    const trip = bus.start
    watch = navigator.geolocation.watchPosition(async pos => {
        if (watch === undefined || trip !== bus.start || sending || Date.now() - lastSent < 3000) return
        lastSent = Date.now()
        sending = true
        const ok = await control('gps', {lat:pos.coords.latitude, lng:pos.coords.longitude})
        sending = false
        if (trip !== bus.start || watch === undefined) return
        if (!ok) return stopSharing()
        $('gpsStatus').textContent = 'Location sent. Simulation resumes after 30 seconds without a reading.'
    }, error => {
        stopSharing()
        notice(error.message + ' Check location permission and HTTPS.', true)
    }, {enableHighAccuracy:true, maximumAge:0, timeout:20000})
}
connect(render)
