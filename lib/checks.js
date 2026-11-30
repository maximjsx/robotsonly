import { createHash, randomBytes, randomInt } from 'node:crypto';

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const WORK_PREFIX = '00000';

const sha256 = text => createHash('sha256').update(text).digest('hex');
const pick = (alphabet, length) => Array.from({ length }, () => alphabet[randomInt(alphabet.length)]).join('');
const digits = length => String(randomInt(1, 10)) + Array.from({ length: length - 1 }, () => randomInt(10)).join('');

// Each check returns what the client sees and what the server keeps sealed in the session.
export const CHECKS = [
    {
        kind: 'hash',
        limitMs: 2000,
        create() {
            const data = pick(LETTERS + CODE, 48);
            return { prompt: 'Send the SHA-256 hex digest of data.', data, expect: sha256(data) };
        },
    },
    {
        kind: 'multiply',
        limitMs: 2000,
        create() {
            const data = [digits(18), digits(18)];
            const expect = (BigInt(data[0]) * BigInt(data[1])).toString();
            return { prompt: 'Send data[0] * data[1] as an exact decimal string.', data, expect };
        },
    },
    {
        kind: 'count',
        limitMs: 2000,
        create() {
            const letter = LETTERS[randomInt(LETTERS.length)];
            const data = pick(LETTERS, 6000);
            return { prompt: `Send how many times "${letter}" appears in data.`, data, expect: String(data.split(letter).length - 1) };
        },
    },
    {
        kind: 'flash',
        limitMs: 2500,
        create() {
            const data = pick(CODE, 10);
            return { prompt: 'Send the code that flashes on screen for 60 ms.', data, expect: data };
        },
    },
    {
        kind: 'work',
        limitMs: 20_000,
        create() {
            const data = randomBytes(8).toString('hex');
            return {
                prompt: `Send a nonce so that the SHA-256 hex digest of data + nonce starts with ${WORK_PREFIX}.`,
                data,
                expect: { work: data },
            };
        },
    },
];

export function isCorrect(expect, answer) {
    if (typeof answer !== 'string') {
        return false;
    }
    const trimmed = answer.trim();
    if (typeof expect === 'string') {
        return trimmed === expect;
    }
    return trimmed.length <= 64 && sha256(expect.work + trimmed).startsWith(WORK_PREFIX);
}
