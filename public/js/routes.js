import { $, connect, options, save, notice } from './common.js'

let data, catalog
const rows = () => Array.from($('legs').children)

function duration() {
    for (const row of rows()) {
        row.querySelector('label:nth-child(2)').hidden = !row.nextElementSibling
        row.querySelector('input').disabled = !row.nextElementSibling
    }
    const total = rows().slice(0,-1).reduce((sum,row) => sum + Number(row.querySelector('input').value), 0)
    $('duration').textContent = total + ' min each way'
}

function addLeg(id, minutes = 2) {
    const row = document.createElement('div')
    row.className = 'leg'
    row.innerHTML = `<label>Stop<select required>${options(data.stops,id)}</select></label>
        <label>Min<input type="number" min="1" max="120" value="${minutes}" required></label>
        <button type="button" aria-label="Remove stop from route">×</button>`
    row.querySelector('button').onclick = () => {
        if (rows().length <= 2) return notice('A route needs at least two stops.', true)
        row.remove()
        duration()
    }
    $('legs').append(row)
    duration()
}

function editRoute() {
    const line = data.routes.find(r => r.id === Number($('route').value))
    $('routeName').value = line?.name || ''
    $('color').value = line?.color || '#536b50'
    $('legs').replaceChildren()
    if (line) line.stops.forEach((id, i) => addLeg(id, line.minutes[i]))
    else {
        addLeg(data.stops[0].id)
        addLeg(data.stops[1].id)
    }
}

function editStop() {
    const stop = data.stops.find(s => s.id === Number($('stop').value))
    $('stopName').value = stop?.name || ''
    $('lat').value = stop?.lat ?? ''
    $('lng').value = stop?.lng ?? ''
}

function render(state) {
    const key = JSON.stringify([state.stops, state.routes])
    if (catalog === key) return
    const first = !data
    catalog = key
    data = state
    const route = Number($('route').value) || (first ? data.routes[0].id : 0)
    const stop = Number($('stop').value) || (first ? data.stops[0].id : 0)
    $('route').innerHTML = options([{id:0,name:'+ New route'}, ...data.routes],route)
    $('stop').innerHTML = options([{id:0,name:'+ New stop'}, ...data.stops],stop)
    if (first) {
        editRoute()
        editStop()
    }
    // Preserve a route being drafted while adding a new stop.
    for (const row of rows()) {
        const field = row.querySelector('select')
        field.innerHTML = options(data.stops,Number(field.value))
    }
}

$('route').onchange = editRoute
$('stop').onchange = editStop
$('legs').oninput = duration
$('addLeg').onclick = () => {
    const used = rows().map(row => Number(row.querySelector('select').value))
    const next = data.stops.find(s => !used.includes(s.id))
    if (!next) return notice('All stops are on this route. Save a new stop first.', true)
    addLeg(next.id)
}

$('routeForm').onsubmit = async event => {
    event.preventDefault()
    const line = {
        id:Number($('route').value), name:$('routeName').value.trim(), color:$('color').value,
        stops:rows().map(row => Number(row.querySelector('select').value)),
        minutes:rows().slice(0,-1).map(row => Number(row.querySelector('input').value))
    }
    if (await save('routes',line,'Route and timetable saved.')) {
        $('route').value = data.routes.find(r => r.name === line.name).id
        editRoute()
    }
}

$('stopForm').onsubmit = async event => {
    event.preventDefault()
    const stop = {
        id:Number($('stop').value), name:$('stopName').value.trim(),
        lat:Number($('lat').value), lng:Number($('lng').value)
    }
    if (await save('stops',stop,'Stop saved.')) {
        $('stop').value = data.stops.find(s => s.name === stop.name).id
        editStop()
    }
}
connect(render)
