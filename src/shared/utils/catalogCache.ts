import { getRedisClient, isRedisReady } from '../../config/redis.js';

const DEFAULT_HOME_CACHE_TTL_SECONDS = 60;
const DEFAULT_META_CACHE_TTL_SECONDS = 300;
const CATALOG_VERSION_KEY = 'readnest:catalog:version';

/**
 * Reads the current catalog cache version token so invalidation is O(1) without SCAN/KEYS.
 */
const getCatalogVersion = async (): Promise<string> => {
  if (!isRedisReady()) return '0';
  try {
    const ver = await getRedisClient().get(CATALOG_VERSION_KEY);
    return ver ?? '0';
  } catch {
    return '0';
  }
};

/**
 * Reads a JSON value from the shared Redis client when ready; returns null on miss or Redis outage.
 */
export const getCachedJson = async <T>(key: string): Promise<T | null> => {
  if (!isRedisReady()) return null;
  try {
    const version = await getCatalogVersion();
    const raw = await getRedisClient().get(`${key}:v${version}`);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

/**
 * Writes a JSON value to Redis with an explicit TTL. Safe no-op if Redis is unavailable.
 */
export const setCachedJson = async (
  key: string,
  value: unknown,
  ttlSeconds = DEFAULT_HOME_CACHE_TTL_SECONDS,
): Promise<void> => {
  if (!isRedisReady()) return;
  try {
    const version = await getCatalogVersion();
    await getRedisClient().set(`${key}:v${version}`, JSON.stringify(value), {
      expiration: { type: 'EX', value: ttlSeconds },
    });
  } catch {
    // Public catalog cache misses must never break user-facing API responses.
  }
};

/**
 * O(1) cache busting for public catalog/category/banner caches on admin or stock mutations.
 */
export const invalidateCatalogCache = async (): Promise<void> => {
  if (!isRedisReady()) return;
  try {
    await getRedisClient().incr(CATALOG_VERSION_KEY);
  } catch {
    // Ignore transient cache errors; TTL guarantees bounded staleness.
  }
};

export const CATALOG_CACHE_TTLS = {
  HOME_SECONDS: DEFAULT_HOME_CACHE_TTL_SECONDS,
  META_SECONDS: DEFAULT_META_CACHE_TTL_SECONDS,
} as const;
