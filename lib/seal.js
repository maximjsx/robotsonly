import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

if (!process.env.SECRET) {
    console.warn('SECRET is not set, sessions will not survive a restart');
}
const KEY = createHash('sha256').update(process.env.SECRET ?? randomBytes(32)).digest();

// Sessions live in the client as AES-GCM blobs, so the functions stay stateless
// and the expected answers are never readable.
export function seal(value) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', KEY, iv);
    const body = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
}

export function open(token) {
    if (typeof token !== 'string' || token.length > 4096) {
        return null;
    }
    try {
        const raw = Buffer.from(token, 'base64url');
        const decipher = createDecipheriv('aes-256-gcm', KEY, raw.subarray(0, 12));
        decipher.setAuthTag(raw.subarray(12, 28));
        return JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString());
    } catch {
        return null;
    }
}
