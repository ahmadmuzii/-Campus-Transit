import express from 'express'
import { read, update } from '../backend/store.js'
import { applyChange } from '../backend/controls.js'
import { snapshot } from '../backend/simulator.js'

const app = express()
const local = !process.env.VERCEL
const admin = process.env.ADMIN_CODE || (local && 'admin068')
const driver = process.env.DRIVER_CODE || (local && 'driver068')

app.disable('x-powered-by')
if (local) app.use(express.static('public'))
app.use(express.json({ limit: '12kb' }))
app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    // Vercel forwards the resource in the query. Local requests use the path.
    if (req.path === '/api/transit' && ['state','buses','routes','stops'].includes(req.query.resource)) {
        req.url = '/api/' + req.query.resource
    }
    next()
})

app.get('/api/state', async (req, res) => {
    res.json(snapshot(await read()))
})

app.post('/api/:resource', async (req, res) => {
    const { resource } = req.params
    const code = req.get('X-Staff-Code')
    const isAdmin = admin && code === admin
    const isDriver = driver && code === driver && resource === 'buses'
    if (!isAdmin && !isDriver) {
        return res.status(403).json({ error: 'Enter a valid staff code for this action.' })
    }
    if (!req.body || Array.isArray(req.body)) {
        return res.status(400).json({ error: 'Send a JSON object.' })
    }
    const data = await update(d => applyChange(d, resource, req.body))
    const result = snapshot(data)
    app.emit('change', result)
    res.json(result)
})

app.use((err, req, res, next) => {
    const status = err.status || 503
    if (status === 503) console.error(err.message)
    const message = status === 503 ? 'Storage unavailable. Check the server setup.' : err.message
    res.status(status).json({ error: message })
})

export default app
