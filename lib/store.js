const URL = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
const RECENT = 60;
const KEEP = 500;

// Upstash Redis over its REST API. Without credentials (local dev) a Map stands in.
class RedisStore {
    async #run(...commands) {
        const response = await fetch(`${URL}/pipeline`, {
            method: 'POST',
            headers: { authorization: `Bearer ${TOKEN}` },
            body: JSON.stringify(commands),
        });
        if (!response.ok) {
            throw new Error(`Redis answered ${response.status}: ${await response.text()}`);
        }
        return (await response.json()).map(reply => reply.result);
    }

    async count(stat) {
        await this.#run(['HINCRBY', 'stats', stat, 1]);
    }

    async hit(key, windowSeconds) {
        const [count] = await this.#run(['INCR', key], ['EXPIRE', key, windowSeconds, 'NX']);
        return count;
    }

    async once(key, ttlSeconds) {
        const [set] = await this.#run(['SET', key, 1, 'NX', 'EX', ttlSeconds]);
        return set === 'OK';
    }

    async add(entry) {
        const name = entry.name.toLowerCase();
        const [, , , best] = await this.#run(
            ['LPUSH', 'recent', JSON.stringify(entry)],
            ['LTRIM', 'recent', 0, KEEP - 1],
            ['ZADD', 'fastest', 'LT', entry.ms, name],
            ['ZSCORE', 'fastest', name],
        );
        const replies = Number(best) === entry.ms
            ? await this.#run(['HSET', 'best', name, JSON.stringify(entry)], ['ZRANK', 'fastest', name])
            : await this.#run(['ZRANK', 'fastest', name]);
        return replies.at(-1) + 1;
    }

    async wall(fastestLimit) {
        const [stats, recent, names] = await this.#run(
            ['HGETALL', 'stats'],
            ['LRANGE', 'recent', 0, RECENT - 1],
            ['ZRANGE', 'fastest', 0, fastestLimit - 1],
        );
        const [best] = names.length ? await this.#run(['HMGET', 'best', ...names]) : [[]];
        return {
            stats: Object.fromEntries(pairs(stats ?? []).map(([key, value]) => [key, Number(value)])),
            recent: recent.map(line => JSON.parse(line)),
            fastest: best.filter(Boolean).map(line => JSON.parse(line)),
        };
    }
}

class MemoryStore {
    #stats = {};
    #keys = new Map();
    #recent = [];
    #best = new Map();

    async count(stat) {
        this.#stats[stat] = (this.#stats[stat] ?? 0) + 1;
    }

    async hit(key, windowSeconds) {
        const now = Date.now();
        const current = this.#keys.get(key);
        const fresh = !current || current.until < now;
        const next = fresh ? { value: 1, until: now + windowSeconds * 1000 } : { ...current, value: current.value + 1 };
        this.#keys.set(key, next);
        return next.value;
    }

    async once(key, ttlSeconds) {
        const current = this.#keys.get(key);
        if (current && current.until > Date.now()) {
            return false;
        }
        this.#keys.set(key, { value: 1, until: Date.now() + ttlSeconds * 1000 });
        return true;
    }

    async add(entry) {
        this.#recent.unshift(entry);
        this.#recent.length = Math.min(this.#recent.length, KEEP);
        const name = entry.name.toLowerCase();
        if (!this.#best.has(name) || entry.ms < this.#best.get(name).ms) {
            this.#best.set(name, entry);
        }
        return this.#ranked().findIndex(best => best.name.toLowerCase() === name) + 1;
    }

    async wall(fastestLimit) {
        return {
            stats: { ...this.#stats },
            recent: this.#recent.slice(0, RECENT),
            fastest: this.#ranked().slice(0, fastestLimit),
        };
    }

    #ranked() {
        return [...this.#best.values()].sort((first, second) => first.ms - second.ms);
    }
}

function pairs(flat) {
    const result = [];
    for (let index = 0; index < flat.length; index += 2) {
        result.push([flat[index], flat[index + 1]]);
    }
    return result;
}

export const store = URL && TOKEN ? new RedisStore() : new MemoryStore();
