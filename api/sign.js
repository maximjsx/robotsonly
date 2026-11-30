import { addressOf, body, clean, json } from '../lib/http.js';
import { readPass } from '../lib/run.js';
import { store } from '../lib/store.js';

export async function POST(request) {
    const input = await body(request);
    if (!input) {
        return json(400, { ok: false, reason: 'send a JSON body' });
    }
    const pass = readPass(input.token);
    if (!pass) {
        return json(403, { ok: false, reason: 'no valid pass, get through the gate first' });
    }
    const fields = [clean(input.name, 32), clean(input.builtWith, 32), clean(input.message, 140)];
    if (!fields[0] || fields.includes(undefined)) {
        return json(400, { ok: false, reason: 'that name or message is not allowed' });
    }
    if (await store.hit(`sign:${addressOf(request)}`, 3600) > 5) {
        return json(429, { ok: false, reason: 'five signatures per hour' });
    }
    if (!await store.once(`pass:${pass.pass}`, 900)) {
        return json(403, { ok: false, reason: 'this pass was already used' });
    }
    const entry = {
        name: fields[0],
        builtWith: fields[1] || null,
        message: fields[2] || null,
        ms: pass.totalMs,
        at: Date.now(),
    };
    const rank = await store.add(entry);
    return json(200, { ok: true, entry, rank });
}
