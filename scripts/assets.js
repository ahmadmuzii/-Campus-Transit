import { mkdirSync, copyFileSync } from 'node:fs'

// Use the npm versions in the browser, including when the classroom is offline.
mkdirSync('public/vendor', { recursive: true })
for (const asset of ['leaflet/dist/leaflet.css', 'leaflet/dist/leaflet.js',
    'socket.io-client/dist/socket.io.min.js', 'chart.js/dist/chart.umd.min.js']) {
    copyFileSync('node_modules/' + asset, 'public/vendor/' + asset.split('/').pop())
}
