import test from 'node:test'
import assert from 'node:assert/strict'
import { snapshot } from '../backend/simulator.js'
import { applyChange } from '../backend/controls.js'
import campus from '../backend/campus.json' with { type: 'json' }

const now = 1800000000000
function sample() {
    const data = structuredClone(campus)
    data.trips = []
    for (const b of data.buses) {
        b.start = now
        b.scheduled = now - b.delay * 60000
    }
    return data
}

test('Every Lahore line follows its timetable to campus and reverses', () => {
    const state = sample()
    const start = snapshot(state, now)
    const moved = snapshot(state, now + 3000)
    assert.equal(start.buses.length, 15)
    assert.equal(state.stops.length, 107)
    for (const [i,b] of moved.buses.entries()) {
        const route = state.routes.find(r => r.id === b.route)
        assert.equal(route.stops.at(-1),11)
        assert.equal(route.stops.length,route.minutes.length + 1)
        assert.notDeepEqual([start.buses[i].lat,start.buses[i].lng], [b.lat,b.lng])
        assert.equal(b.arrivals[1].step, 2)
        const stops = b.arrivals.filter(a => !a.returnTrip)
        assert.deepEqual(stops.map(a => a.stop), route.stops.slice(1))
        const minutes = route.minutes.reduce((a,b) => a+b, 0)
        assert.equal(stops.at(-1).minutes,minutes)
        const back = snapshot(state,now + minutes*60000).buses[i]
        assert.equal(back.destination,route.stops[0])
        assert.equal(back.arrivals[0].stop,route.stops.at(-2))
        assert.equal(back.arrivals[0].minutes,route.minutes.at(-1))
    }
})

test('All seeded stops are served and have road coordinates', async () => {
    const { default: roads } = await import('../public/roads.json', { with:{type:'json'} })
    const visited = new Set()
    for (const route of campus.routes) {
        for (const [i,id] of route.stops.entries()) {
            visited.add(id)
            if (!i) continue
            const prev = route.stops[i-1]
            const path = roads[prev + '-' + id]
            for (const [stop,point] of [[prev,path[0]], [id,path.at(-1)]]) {
                const s = campus.stops.find(x => x.id === stop)
                assert.deepEqual(point,[s.lat,s.lng])
            }
        }
    }
    assert.equal(visited.size, campus.stops.length)
})

test('Trip lifecycle stores one log and rejects a stale submission', () => {
    const state = sample()
    const action = { id:205, action:'end', start:now }
    applyChange(state,'buses',action)
    assert.throws(() => applyChange(state,'buses',action))
    assert.equal(state.trips.length,1)
    assert.equal(state.trips[0].delay,7)
    applyChange(state,'buses',{id:205, action:'start', route:3, delay:5})
    assert.equal(snapshot(state).buses[1].delay,5)
    assert.equal(snapshot(state).buses[1].route,3)
})

test('GPS expires and off-route locations have no invented arrival times', () => {
    const state = sample()
    const location = {action:'gps',start:now,id:101,lat:31,lng:74}
    applyChange(state,'buses',location)
    const sent = state.buses[0].gps.time
    assert.equal(snapshot(state,sent).buses[0].source,'GPS')
    assert.deepEqual(snapshot(state,sent).buses[0].arrivals,[])
    assert.equal(snapshot(state,sent + 30000).buses[0].source,'Simulator')
})

test('Invalid updates are rejected', () => {
    const state = sample()
    const route = {...state.routes[0], stops:[1,1], minutes:[1,1]}
    assert.throws(() => applyChange(state,'routes',route))
    assert.throws(() => applyChange(state,'routes',{...route,stops:[1,2],minutes:[0,2]}))
    assert.throws(() => applyChange(state,'stops',{name:'A',lat:94,lng:22}))
    assert.throws(() => applyChange(state,'buses',{action:'crowd',id:101,start:now,crowd:'X'}))
})

test('A hold freezes the simulator and crosses the five-minute alert threshold', () => {
    const state = sample()
    state.buses[0].hold = now + 10000
    const before = snapshot(state,now + 10000).buses[0]
    const exact = snapshot(state,now + 310000).buses[0]
    const after = snapshot(state,now + 311000).buses[0]
    assert.equal(before.lng, after.lng)
    assert.equal(exact.delay,5)
    assert.ok(after.delay > 5)
})
