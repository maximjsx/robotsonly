import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_DIR } from './data.js';

const KEY = createHash('sha256').update(process.env.SECRET ?? storedSecret()).digest();

// Sessions live in the client as AES-GCM blobs, so the expected answers are never readable
// and the server keeps nothing per run.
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

function storedSecret() {
    const file = join(DATA_DIR, 'secret');
    try {
        return readFileSync(file, 'utf8').trim();
    } catch {
        mkdirSync(DATA_DIR, { recursive: true });
        const secret = randomBytes(32).toString('hex');
        writeFileSync(file, secret, { mode: 0o600 });
        return secret;
    }
}
