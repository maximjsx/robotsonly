import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import * as answer from './routes/answer.js';
import * as sign from './routes/sign.js';
import * as start from './routes/start.js';
import * as wall from './routes/wall.js';

const PORT = Number(process.env.PORT ?? 3000);
const PUBLIC = join(import.meta.dirname, 'public');
const ROUTES = { '/api/start': start, '/api/answer': answer, '/api/sign': sign, '/api/wall': wall };
const TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.txt': 'text/plain; charset=utf-8',
};

createServer(async (incoming, outgoing) => {
    const url = new URL(incoming.url, 'http://localhost');
    const route = ROUTES[url.pathname];
    if (route) {
        const handler = route[incoming.method];
        if (!handler) {
            outgoing.writeHead(405, { allow: Object.keys(route).join(', ') }).end();
            return;
        }
        const chunks = [];
        for await (const chunk of incoming) {
            chunks.push(chunk);
        }
        const request = new Request(url, {
            method: incoming.method,
            headers: { 'x-forwarded-for': incoming.headers['x-forwarded-for'] ?? incoming.socket.remoteAddress },
            body: incoming.method === 'POST' ? Buffer.concat(chunks) : undefined,
        });
        const response = await handler(request);
        outgoing.writeHead(response.status, Object.fromEntries(response.headers));
        outgoing.end(await response.text());
        return;
    }
    const path = normalize(join(PUBLIC, url.pathname === '/' ? 'index.html' : url.pathname));
    if (!path.startsWith(PUBLIC)) {
        outgoing.writeHead(404).end();
        return;
    }
    try {
        const file = await readFile(path);
        outgoing.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' });
        outgoing.end(file);
    } catch {
        outgoing.writeHead(404, { 'content-type': 'text/plain' }).end('404. Not even a robot could find this.');
    }
}).listen(PORT, () => console.log(`robotsonly is listening on :${PORT}`));
