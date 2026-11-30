import { body, json } from '../lib/http.js';
import { answer } from '../lib/run.js';
import { store } from '../lib/store.js';

export async function POST(request) {
    const input = await body(request);
    if (!input) {
        return json(400, { ok: false, reason: 'send a JSON body' });
    }
    const result = answer(input.session, input.answer);
    if (result.passed) {
        await store.count('admitted');
    } else if (!result.ok && result.stage) {
        await store.count('rejected');
    }
    return json(result.ok ? 200 : 403, result);
}
