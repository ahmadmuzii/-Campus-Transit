import { $, connect, escapeText, time, routeFor, stopName, save, eta } from './common.js'

const levels = ['Low', 'Medium', 'High']
const hour = 3600000
let data, lastVersion, lastHour
function chart(id, colors) {
    return new Chart($(id), {
        type: 'bar',
        data: { labels:[], datasets:[{ data:[], backgroundColor:colors, borderRadius:5, maxBarThickness:54 }] },
        options: {
            maintainAspectRatio:false, animation:false, plugins:{ legend:{display:false} },
            scales:{ y:{ beginAtZero:true, suggestedMax:3, ticks:{precision:0} }, x:{ grid:{display:false} } }
        }
    })
}
const trips = chart('hours', '#536b50')
const crowds = chart('crowds', ['#72936b','#dfa94e','#c86d53'])

function showHours() {
    const n = Number($('range').value)
    const start = Math.floor(data.now / hour) - n + 1
    const times = Array.from({length:n}, (_,i) => start + i)
    trips.data.labels = times.map(t => time(t * hour))
    trips.data.datasets[0].data = times.map(t => data.trips.filter(log => Math.floor(log.end/hour) === t).length)
    trips.update()
}

function row(bus) {
    const line = routeFor(data,bus)
    const next = bus.arrivals[0]
    const status = bus.delay ? bus.delay + ' min late' : 'On time'
    const choices = levels.map(l => `<option ${l === bus.crowd ? 'selected' : ''}>${l}</option>`).join('')
    return `<tr><td><b>${bus.id}</b></td><td>${escapeText(line.name)}</td>
        <td>${bus.start ? stopName(data,next?.stop) : 'Out of service'}</td>
        <td>${next ? eta(next.minutes) : '–'}</td><td>${bus.source || '–'}</td>
        <td class="${bus.delay > 5 ? 'late' : ''}">${bus.start ? status : '–'}</td>
        <td>${bus.start ? `<select aria-label="Crowd on bus ${bus.id}" data-id="${bus.id}">${choices}</select>` : '–'}</td></tr>`
}

function history() {
    if (!data.trips.length) return '<p>End a trip in Driver to see its record here.</p>'
    const rows = data.trips.map(t => `<tr><td>${t.id}</td><td>${escapeText(t.route)}</td>
        <td>${new Date(t.end).toLocaleDateString('en-GB',{timeZone:'Asia/Karachi'})}</td>
        <td>${time(t.start)}</td><td>${time(t.end)}</td><td>${t.delay} min</td><td>${t.crowd}</td></tr>`)
    return `<table><thead><tr><th>Bus</th><th>Route</th><th>End date</th><th>Start</th>
        <th>End</th><th>Delay</th><th>Final crowd</th></tr></thead><tbody>${rows.join('')}</tbody></table>`
}

// On phones each value needs its column label beside it.
function labelCells(table) {
    if (!table) return
    const headers = table.querySelectorAll('th')
    for (const cell of table.querySelectorAll('td')) {
        cell.dataset.label = headers[cell.cellIndex].textContent
    }
}

function render(state) {
    data = state
    $('clock').textContent = time(data.now) + ' PKT'
    const active = data.buses.filter(b => b.start)
    const late = active.filter(b => b.delay > 5)
    $('active').textContent = active.length
    $('late').textContent = late.length
    const day = ms => Math.floor((ms + 5*hour) / (24*hour))
    $('total').textContent = data.trips.filter(t => day(t.end) === day(data.now)).length
    if (!$('fleet').contains(document.activeElement)) {
        $('fleet').innerHTML = data.buses.map(row).join('')
        labelCells($('fleet').closest('table'))
    }
    $('delays').innerHTML = late.map(b =>
        `<p><b>Delay alert</b> · Bus ${b.id} is ${b.delay} minutes behind schedule.</p>`
    ).join('') || '<small>No delays over five minutes.</small>'
    if (data.version === lastVersion && Math.floor(data.now/hour) === lastHour) return
    lastVersion = data.version
    lastHour = Math.floor(data.now/hour)
    crowds.data.labels = levels
    crowds.data.datasets[0].data = levels.map(l => active.filter(b => b.crowd === l).length)
    crowds.update()
    showHours()
    $('history').innerHTML = history()
    labelCells($('history').querySelector('table'))
}

$('fleet').onchange = async event => {
    const bus = data.buses.find(b => b.id === Number(event.target.dataset.id))
    const crowd = event.target.value
    event.target.blur()
    event.target.value = bus.crowd
    await save('buses',{ action:'crowd', id:bus.id, start:bus.start, crowd }, 'Crowd level updated.')
}
$('range').onchange = () => { if (data) showHours() }
connect(render)
