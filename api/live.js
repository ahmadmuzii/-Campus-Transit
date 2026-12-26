import { createServer } from 'node:http'
import { Server } from 'socket.io'
import app from './transit.js'
import { read } from '../backend/store.js'
import { snapshot } from '../backend/simulator.js'

const server = createServer(app)
const io = new Server(server, {
    path: '/api/live',
    addTrailingSlash: false,
    transports: ['websocket'],
    serveClient: false
})

async function sendPositions(target) {
    try {
        target.emit('positions', snapshot(await read()))
    } catch (error) {
        console.error(error.message)
        target.emit('unavailable')
    }
}

// One refresh per connected server, even if several tabs are watching.
let timer
io.on('connection', socket => {
    sendPositions(socket)
    if (!timer) timer = setInterval(() => sendPositions(io), 3000)
    socket.on('disconnect', () => {
        if (io.sockets.sockets.size === 0) {
            clearInterval(timer)
            timer = null
        }
    })
})

app.on('change', state => io.emit('positions', state))
if (!process.env.VERCEL) {
    const port = process.env.PORT || 3000
    server.listen(port, () => console.log('Campus Transit at http://localhost:' + port))
}
export default server
