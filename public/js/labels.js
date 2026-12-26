import { escapeText } from './common.js'

// Give the city overview a few landmarks. Every other pin has a hover label.
const west = [1, 3, 5, 8, 11, 94]
const east = [45, 98, 100, 71, 96]

export function labelStop(dot, stop, active, line) {
    const left = west.includes(stop.id)
    const landmark = left || east.includes(stop.id)
    let direction = 'top'
    if (landmark && !line) direction = left ? 'left' : 'right'
    const endpoint = line && (line.stops[0] === stop.id || line.stops.at(-1) === stop.id)
    const pinned = line ? endpoint : landmark
    const style = active ? 'selected' : pinned ? 'landmark' : ''
    dot.bindTooltip(escapeText(stop.name), {
        permanent: Boolean(active || pinned),
        direction,
        offset: direction === 'top' ? [0,-6] : [left ? -9 : 9,0],
        className:'stop ' + style
    })
}
