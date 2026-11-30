import { addressOf, json } from '../lib/http.js';
import { issue } from '../lib/run.js';
import { store } from '../lib/store.js';

export async function POST(request) {
    if (await store.hit(`start:${addressOf(request)}`, 60) > 60) {
        return json(429, { ok: false, reason: 'slow down, even robots have limits' });
    }
    await store.count('attempts');
    return json(200, issue(0, Date.now()));
}
