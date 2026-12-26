import roads from '../roads.json' with { type: 'json' }

// A new or moved stop gets a straight line until road coordinates are supplied.
export function pathBetween(a, b) {
    const path = roads[a.id + '-' + b.id] || roads[b.id + '-' + a.id]?.toReversed()
    const matches = (p, s) => p[0] === s.lat && p[1] === s.lng
    if (path && matches(path[0], a) && matches(path.at(-1), b)) return path
    return [[a.lat, a.lng], [b.lat, b.lng]]
}

function length(a, b) {
    return Math.hypot(b[0] - a[0], (b[1] - a[1]) * 0.85) // longitude scale near Lahore
}

function segments(path) {
    const lengths = path.slice(1).map((point, i) => length(path[i], point))
    const total = lengths.reduce((sum, value) => sum + value, 0)
    return { lengths, total }
}

export function pointOnPath(path, fraction) {
    const { lengths, total } = segments(path)
    let remaining = total * fraction
    for (const [i, distance] of lengths.entries()) {
        if (remaining <= distance) {
            const t = remaining / (distance || 1)
            const [lat, lng] = path[i]
            return [lat + t * (path[i+1][0] - lat), lng + t * (path[i+1][1] - lng)]
        }
        remaining -= distance
    }
    return path.at(-1)
}

export function nearestLeg(points, gps) {
    let best = { distance: Infinity }
    for (let index = 0; index < points.length - 1; index++) {
        const path = pathBetween(points[index], points[index + 1])
        const { lengths, total } = segments(path)
        let travelled = 0
        for (const [i, size] of lengths.entries()) {
            const [lat, lng] = path[i]
            const x = (path[i+1][1] - lng) * 0.85
            const y = path[i+1][0] - lat
            const dx = (gps.lng - lng) * 0.85
            const dy = gps.lat - lat
            const t = Math.max(0, Math.min(1, (dx*x + dy*y) / (size*size || 1)))
            const distance = Math.hypot(dx - t*x, dy - t*y)
            const fraction = (travelled + t*size) / (total || 1)
            if (distance < best.distance) best = { index, fraction, distance }
            travelled += size
        }
    }
    return best
}
