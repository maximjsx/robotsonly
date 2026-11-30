import { json } from '../lib/http.js';
import { store } from '../lib/store.js';

export function GET() {
    return json(200, store.wall(15));
}
