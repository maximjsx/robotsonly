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
        kind: 'type',
        limitMs: 15_000,
        create() {
            const data = pick(LETTERS, 6);
            return { prompt: 'Type the word in data.', data, expect: { caseless: data } };
        },
    },
    {
        kind: 'hash',
        limitMs: 30_000,
        create() {
            const data = pick(LETTERS + CODE, 48);
            return { prompt: 'Send the SHA-256 hex digest of data.', data, expect: sha256(data) };
        },
    },
    {
        kind: 'multiply',
        limitMs: 30_000,
        create() {
            const data = [digits(18), digits(18)];
            const expect = (BigInt(data[0]) * BigInt(data[1])).toString();
            return { prompt: 'Send data[0] * data[1] as an exact decimal string.', data, expect };
        },
    },
    {
        kind: 'count',
        limitMs: 30_000,
        create() {
            const letter = LETTERS[randomInt(LETTERS.length)];
            const data = pick(LETTERS, 6000);
            return { prompt: `Send how many times "${letter}" appears in data.`, data, expect: String(data.split(letter).length - 1) };
        },
    },
    {
        kind: 'flash',
        limitMs: 30_000,
        create() {
            const data = pick(CODE, 10);
            return { prompt: 'Send the code that flashes on screen.', data, expect: data };
        },
    },
    {
        kind: 'work',
        limitMs: 60_000,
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
    if (expect.caseless) {
        return trimmed.toLowerCase() === expect.caseless;
    }
    return trimmed.length <= 64 && sha256(expect.work + trimmed).startsWith(WORK_PREFIX);
}
