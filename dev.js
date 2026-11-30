// Local stand-in for Vercel: serves public/ and routes /api/* to the same handlers.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const PORT = Number(process.env.PORT ?? 3000);
const PUBLIC = join(import.meta.dirname, 'public');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.txt': 'text/plain' };

createServer(async (incoming, outgoing) => {
    const url = new URL(incoming.url, `http://localhost:${PORT}`);
    if (url.pathname.startsWith('/api/')) {
        const module = await import(`./api/${url.pathname.slice(5).replace(/[^a-z]/g, '')}.js`).catch(() => null);
        const handler = module?.[incoming.method];
        if (!handler) {
            outgoing.writeHead(404).end();
            return;
        }
        const chunks = [];
        for await (const chunk of incoming) {
            chunks.push(chunk);
        }
        const request = new Request(url, {
            method: incoming.method,
            headers: { 'x-forwarded-for': incoming.socket.remoteAddress },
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
        outgoing.writeHead(404).end();
    }
}).listen(PORT, () => console.log(`http://localhost:${PORT}`));
