import { json } from '../lib/http.js';
import { store } from '../lib/store.js';

export async function GET() {
    const wall = await store.wall(15);
    const stats = { attempts: 0, rejected: 0, admitted: 0, ...wall.stats };
    return json(200, { ...wall, stats });
}
