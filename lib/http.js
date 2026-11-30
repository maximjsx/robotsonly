const MAX_BODY = 4096;
const LINK = /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:com|net|org|io|gg|xyz|de|ru|me|co|tv|ly|link|app|dev|sh|to)\b(?:\/\S*)?/gi;
const BLOCKED = (process.env.BLOCKLIST ?? '')
    .split(',')
    .map(word => word.trim().toLowerCase())
    .filter(Boolean);

export function json(status, payload) {
    return new Response(JSON.stringify(payload), {
        status,
        headers: {
            'content-type': 'application/json',
            'access-control-allow-origin': '*',
            'cache-control': 'no-store',
        },
    });
}

export async function body(request) {
    const text = await request.text();
    if (text.length > MAX_BODY) {
        return null;
    }
    try {
        const parsed = JSON.parse(text || '{}');
        return typeof parsed === 'object' && parsed !== null ? parsed : null;
    } catch {
        return null;
    }
}

export function addressOf(request) {
    return request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'local';
}

// "" for empty input, undefined when it contains a blocked word.
export function clean(text, maxLength) {
    if (typeof text !== 'string') {
        return '';
    }
    const result = text
        .replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, maxLength)
        .replace(LINK, '[link]');
    const lower = result.toLowerCase();
    return BLOCKED.some(word => lower.includes(word)) ? undefined : result;
}
