import { readFileSync, writeFileSync, existsSync, renameSync } from 'node:fs'
import campus from './campus.json' with { type: 'json' }

const file = process.env.DATA_FILE || 'runtime-lahore.json'
const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN
const key = 'transit:lahore:' + (process.env.VERCEL_ENV || 'local')

function initialData() {
    const data = structuredClone(campus)
    const now = Date.now()
    for (const bus of data.buses) {
        bus.start = now - bus.elapsed * 1000
        bus.scheduled = bus.start - bus.delay * 60000
        delete bus.elapsed
        delete bus.delay
    }
    data.trips = []
    data.version = 1
    return data
}

async function redis(...command) {
    const response = await fetch(url, {
        method: 'POST', headers: { Authorization: 'Bearer ' + token },
        body: JSON.stringify(command), signal: AbortSignal.timeout(5000)
    })
    const result = await response.json()
    if (!response.ok || result.error) throw Error('Storage request failed')
    return result.result
}

function saveLocal(data) {
    writeFileSync(file + '.tmp', JSON.stringify(data, null, 2))
    renameSync(file + '.tmp', file)
}

export async function read() {
    if (url && token) {
        let saved = await redis('GET', key)
        if (!saved) {
            await redis('SET', key, JSON.stringify(initialData()), 'NX')
            saved = await redis('GET', key)
        }
        return JSON.parse(saved)
    }
    if (process.env.VERCEL || url || token) throw Error('Connect Upstash Redis first')
    if (!existsSync(file)) saveLocal(initialData())
    return JSON.parse(readFileSync(file, 'utf8'))
}

// Only replace the version we read. Retry when another driver saved first.
export async function update(change) {
    for (let attempt = 0; attempt < 4; attempt++) {
        const data = await read()
        const old = JSON.stringify(data)
        change(data)
        data.version++
        if (!url) {
            if (JSON.parse(readFileSync(file, 'utf8')).version !== data.version - 1) continue
            saveLocal(data)
            return data
        }
        const compare = "if redis.call('get',KEYS[1]) == ARGV[1] then return redis.call('set',KEYS[1],ARGV[2]) end"
        if (await redis('EVAL', compare, 1, key, old, JSON.stringify(data))) return data
    }
    throw Error('Busy storage')
}
