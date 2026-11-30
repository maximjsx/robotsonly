import { mkdirSync, readFileSync, writeFile } from 'node:fs';
import { join } from 'node:path';
import { DATA_DIR } from './data.js';

const RECENT = 60;
const KEEP = 500;
const FILE = join(DATA_DIR, 'wall.json');

// Everything lives in memory and is written to one JSON file a moment after it changes.
// Rate limit and used-pass keys are not persisted, they expire within the hour anyway.
class Store {
    #stats = { attempts: 0, rejected: 0, admitted: 0 };
    #recent = [];
    #best = new Map();
    #keys = new Map();
    #saving = null;

    constructor() {
        mkdirSync(DATA_DIR, { recursive: true });
        try {
            const saved = JSON.parse(readFileSync(FILE, 'utf8'));
            Object.assign(this.#stats, saved.stats);
            this.#recent = saved.recent ?? [];
            this.#best = new Map(Object.entries(saved.best ?? {}));
        } catch (error) {
            if (error.code !== 'ENOENT') {
                throw error;
            }
        }
        setInterval(() => this.#sweep(), 600_000).unref();
    }

    count(stat) {
        this.#stats[stat]++;
        this.#persist();
    }

    hit(key, windowSeconds) {
        const now = Date.now();
        const current = this.#keys.get(key);
        const next = !current || current.until < now
            ? { value: 1, until: now + windowSeconds * 1000 }
            : { ...current, value: current.value + 1 };
        this.#keys.set(key, next);
        return next.value;
    }

    once(key, ttlSeconds) {
        const current = this.#keys.get(key);
        if (current && current.until > Date.now()) {
            return false;
        }
        this.#keys.set(key, { value: 1, until: Date.now() + ttlSeconds * 1000 });
        return true;
    }

    add(entry) {
        this.#recent.unshift(entry);
        this.#recent.length = Math.min(this.#recent.length, KEEP);
        const name = entry.name.toLowerCase();
        if (!this.#best.has(name) || entry.ms < this.#best.get(name).ms) {
            this.#best.set(name, entry);
        }
        this.#persist();
        return this.#ranked().findIndex(best => best.name.toLowerCase() === name) + 1;
    }

    wall(fastestLimit) {
        return {
            stats: { ...this.#stats },
            recent: this.#recent.slice(0, RECENT),
            fastest: this.#ranked().slice(0, fastestLimit),
        };
    }

    #ranked() {
        return [...this.#best.values()].sort((first, second) => first.ms - second.ms);
    }

    #persist() {
        if (this.#saving) {
            return;
        }
        this.#saving = setTimeout(() => {
            this.#saving = null;
            const state = { stats: this.#stats, recent: this.#recent, best: Object.fromEntries(this.#best) };
            writeFile(FILE, JSON.stringify(state), error => error && console.error('Could not save the wall', error));
        }, 2000);
    }

    #sweep() {
        const now = Date.now();
        for (const [key, value] of this.#keys) {
            if (value.until < now) {
                this.#keys.delete(key);
            }
        }
    }
}

export const store = new Store();
