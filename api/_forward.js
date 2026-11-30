// On Vercel the API runs on a separate server, BACKEND_URL points at it.
export async function forward(request, path) {
    if (!process.env.BACKEND_URL) {
        return Response.json({ ok: false, reason: 'BACKEND_URL is not set' }, { status: 503 });
    }
    const response = await fetch(process.env.BACKEND_URL + path, {
        method: request.method,
        headers: {
            'content-type': 'application/json',
            'x-forwarded-for': request.headers.get('x-forwarded-for') ?? '',
        },
        body: request.method === 'POST' ? await request.text() : undefined,
    });
    return new Response(await response.text(), {
        status: response.status,
        headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' },
    });
}
