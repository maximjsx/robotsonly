import { randomBytes } from 'node:crypto';
import { CHECKS, isCorrect } from './checks.js';
import { open, seal } from './seal.js';

const PASS_TTL_MS = 600_000;

export function issue(stage, startedAt) {
    const check = CHECKS[stage];
    const { prompt, data, expect } = check.create();
    return {
        ok: true,
        session: seal({ stage, startedAt, issuedAt: Date.now(), expect }),
        stage: stage + 1,
        of: CHECKS.length,
        kind: check.kind,
        prompt,
        data,
        limitMs: check.limitMs,
    };
}

export function answer(sessionToken, given) {
    const session = open(sessionToken);
    if (!session || !session.expect) {
        return { ok: false, reason: 'unknown session' };
    }
    const check = CHECKS[session.stage];
    const took = Date.now() - session.issuedAt;
    const failure = reason => ({ ok: false, reason, stage: session.stage + 1, tookMs: took, limitMs: check.limitMs });
    if (took > check.limitMs) {
        return failure('too slow');
    }
    if (!isCorrect(session.expect, given)) {
        return failure('wrong answer');
    }
    if (session.stage + 1 < CHECKS.length) {
        return issue(session.stage + 1, session.startedAt);
    }
    const totalMs = Date.now() - session.startedAt;
    const id = randomBytes(12).toString('hex');
    return { ok: true, passed: true, token: seal({ pass: id, totalMs, at: Date.now() }), totalMs };
}

export function readPass(token) {
    const pass = open(token);
    if (!pass?.pass || Date.now() - pass.at > PASS_TTL_MS) {
        return null;
    }
    return pass;
}
