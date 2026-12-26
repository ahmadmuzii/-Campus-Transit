import { $, connect, escapeText, options, routeFor, eta, stopName } from './common.js'
import { drawMap, focusBus } from './map.js'

let data, selected = 11, filter = 0, watching, expanded = false
const bell = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
    <path d="M5 10a7 7 0 0 1 14 0q0 5 2 7H3q2-2 2-7M10 21h4"/></svg>`

function arrivalRow({bus, minutes, returnTrip}) {
    const route = routeFor(data, bus)
    const on = watching === bus.id
    return `<div class="arrival">
        <div><strong style="border-color:${route.color}">Bus ${bus.id}</strong>
        <small>${escapeText(route.name)} · ${bus.crowd} crowd</small>
        ${returnTrip ? '<small>After turnaround</small>' : ''}
        ${bus.source === 'On hold' ? '<small>On hold · ETA if leaving now</small>' : ''}</div>
        <b>${eta(minutes)}</b>
        <button class="bell" data-id="${bus.id}" aria-pressed="${on}"
            aria-label="Alert for bus ${bus.id}" title="${on ? 'Cancel alert' : 'Alert me two stops away'}">${bell}</button>
    </div>`
}

function busCard(bus) {
    const route = routeFor(data, bus)
    const next = bus.arrivals[0]
    let detail = 'Off route'
    if (next) {
        const arrival = next.minutes <= 1 ? 'Due now' : 'In ' + next.minutes + ' min'
        detail = stopName(data, next.stop) + ' · ' + arrival
    }
    if (bus.source === 'On hold') detail = 'On hold'

    return `<article class="card bus-card" style="--route: ${route.color}">
        <h3>Bus ${bus.id}</h3>
        <p>${escapeText(route.name)}</p>
        <div>${detail}</div>
        <button data-id="${bus.id}" aria-label="Show bus ${bus.id} on map">Show on map</button>
    </article>`
}

function replace(id, html) {
    const box = $(id)
    if (box.dataset.content === html) return
    const focused = box.contains(document.activeElement) && document.activeElement.dataset.id
    box.innerHTML = html
    box.dataset.content = html
    if (focused) box.querySelector('[data-id="' + focused + '"]')?.focus({preventScroll:true})
}

function render(state) {
    data = state
    const route = data.routes.find(r => r.id === filter)
    const stops = route ? route.stops.map(id => data.stops.find(s => s.id === id))
        : data.stops.toSorted((a,b) => a.name.localeCompare(b.name))
    if (!stops.some(s => s.id === selected)) selected = stops.at(-1).id
    replace('filter', options([{id:0,name:'All Lahore routes'}, ...data.routes], filter))
    replace('stop', options(stops, selected))
    drawMap(data, selected, filter)
    const active = data.buses.filter(b => b.start && (!filter || b.route === filter))
    const arrivals = []
    for (const bus of active) {
        const arrival = bus.arrivals.find(a => a.stop === selected)
        if (arrival) arrivals.push({bus, ...arrival})
    }
    arrivals.sort((a,b) => a.minutes - b.minutes)
    const chosen = arrivals.find(a => a.bus.id === watching)
    if (!chosen) watching = null
    if (chosen && arrivals.indexOf(chosen) > 2) arrivals[2] = chosen
    $('alert').textContent = chosen?.step === 2 ?
        `Bus ${watching} is two stops away from ${$('stop').selectedOptions[0].text}. Arrival in about ${chosen.minutes} min.` : ''
    $('hint').textContent = chosen ? `Alert on for bus ${watching}. Keep this tab open. Tap again to cancel.`
        : 'Tap a bell for an alert two stops away.'
    replace('arrivals', arrivals.slice(0,3).map(arrivalRow).join('') || '<p>No buses due at this stop.</p>')
    $('more').hidden = active.length <= 3
    $('more').textContent = expanded ? 'Show fewer buses' : 'Show all ' + active.length + ' buses'
    $('more').setAttribute('aria-expanded', expanded)
    const visible = expanded ? active : active.slice(0, 3)
    replace('cards', visible.map(busCard).join('') || '<p>No trips in progress.</p>')
    $('count').textContent = active.length + ' in service'
}

$('more').onclick = () => {
    expanded = !expanded
    render(data)
}
$('filter').onchange = () => {
    expanded = false
    filter = Number($('filter').value)
    watching = null
    render(data)
}
$('stop').onchange = () => {
    selected = Number($('stop').value)
    watching = null
    render(data)
}
$('arrivals').onclick = event => {
    const id = Number(event.target.closest('button')?.dataset.id)
    if (id) {
        watching = watching === id ? null : id
        render(data)
    }
}
$('cards').onclick = event => focusBus(Number(event.target.closest('button')?.dataset.id))
connect(render)
