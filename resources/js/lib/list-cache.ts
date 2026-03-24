type CacheEntry<T> = {
    value: T;
    expiresAt: number;
};

const cacheStore = new Map<string, CacheEntry<unknown>>();
const DEFAULT_TTL = 60 * 1000;

export function buildListCacheKey(scope: string, params: Record<string, unknown>): string {
    return JSON.stringify([scope, params]);
}

export function getCachedList<T>(key: string): T | null {
    const entry = cacheStore.get(key) as CacheEntry<T> | undefined;

    if (!entry) {
        return null;
    }

    if (Date.now() > entry.expiresAt) {
        cacheStore.delete(key);
        return null;
    }

    return entry.value;
}

export function setCachedList<T>(key: string, value: T, ttl = DEFAULT_TTL): void {
    cacheStore.set(key, {
        value,
        expiresAt: Date.now() + ttl,
    });
}

export function invalidateListCache(scope?: string): void {
    if (!scope) {
        cacheStore.clear();
        return;
    }

    for (const key of cacheStore.keys()) {
        if (key.includes(`"${scope}"`)) {
            cacheStore.delete(key);
        }
    }
}
