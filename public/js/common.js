export const $ = id => document.getElementById(id)
export const escapeText = value => String(value).replaceAll('&','&amp;')
    .replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export const stopName = (data, id) => escapeText(data.stops.find(s => s.id === id)?.name || 'Off route')
export const routeFor = (data, bus) => data.routes.find(r => r.id === bus.route)
export const eta = minutes => minutes <= 1 ? 'Due' : minutes + ' min'
export const time = ms => new Date(ms).toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Karachi', hour: '2-digit', minute: '2-digit'
})

const pages = { 'index.html':'Student map', 'admin.html':'Dashboard', 'driver.html':'Driver', 'routes.html':'Routes' }
const page = location.pathname.split('/').pop() || 'index.html'
const links = Object.entries(pages).map(([path, title]) =>
    `<a href="${path}" ${path === page ? 'aria-current="page"' : ''}>${title}</a>`).join('')
document.querySelector('header').innerHTML = `
    <div class="wrap head">
        <a class="brand" href="index.html"><img src="bus.svg" alt="">Campus Transit.</a>
        <nav>${links}</nav>
    </div>
    <div id="status" role="status"></div>`
document.querySelector('footer').innerHTML = `
    <div class="wrap foot"><b>Campus Transit.</b><span>COMSATS Lahore &nbsp; / &nbsp; Simulated trips across Lahore</span></div>`

export function options(list, selected) {
    return list.map(item => `<option value="${item.id}" ${selected === item.id ? 'selected' : ''}>
        ${escapeText(item.name ?? 'Bus ' + item.id)}</option>`).join('')
}

export function notice(message, error = false) {
    $('message').textContent = message
    $('message').classList.toggle('error', error)
}

let render, current
function show(data) {
    if (current && (data.version < current.version ||
        (data.version === current.version && data.now < current.now))) return
    current = data
    $('status').textContent = ''
    render(data)
}

export function connect(callback) {
    render = callback
    const socket = io({ path: '/api/live', addTrailingSlash: false, transports: ['websocket'] })
    socket.on('positions', show)
    socket.on('unavailable', () => { $('status').textContent = 'Storage offline' })
    let last = 0
    socket.on('positions', () => { last = Date.now() })
    // Also works on networks that block WebSockets.
    async function refresh() {
        if (Date.now() - last < 5000) return
        try {
            const response = await fetch('/api/state', { signal: AbortSignal.timeout(5000) })
            if (!response.ok) throw Error('Storage offline')
            show(await response.json())
        } catch (error) {
            $('status').textContent = error.message === 'Storage offline' ? error.message : 'Reconnecting'
        }
    }
    refresh()
    setInterval(refresh, 3000)
}

export async function save(resource, body, message) {
    const code = $('code').value.trim()
    if (!code) {
        notice('Enter your staff code first.', true)
        $('code').focus()
        return false
    }
    try {
        const response = await fetch('/api/' + resource, {
            method:'POST', headers: {'Content-Type':'application/json', 'X-Staff-Code':code},
            body:JSON.stringify(body), signal:AbortSignal.timeout(10000)
        })
        const data = await response.json()
        if (!response.ok) throw Error(data.error)
        show(data)
        if (message) notice(message)
        return true
    } catch (error) {
        notice(error.message, true)
        return false
    }
}
