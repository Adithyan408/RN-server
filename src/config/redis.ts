import session, { type SessionData, Store } from 'express-session';
import { RedisStore } from 'connect-redis';
import { createClient, type RedisClientOptions } from 'redis';
import logger from './logger.js';

export type AppRedisClient = ReturnType<typeof createClient>;

const DEFAULT_DEV_REDIS_URL = 'redis://localhost:6379';
const PROD_MAX_INITIAL_RETRIES = 5;
const DEV_MAX_INITIAL_RETRIES = 1;

let redisClient: AppRedisClient | null = null;
let hasEstablishedInitialConnection = false;
let connectPromise: Promise<AppRedisClient | null> | null = null;
let listenersBound = false;

export const isProductionRuntime = (): boolean => process.env.NODE_ENV === 'production';

/** Masks password/username credentials in a Redis URI before logging. */
export const redactRedisUrl = (rawUrl: string): string => {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.password) {
      parsed.password = '***';
    }
    if (parsed.username && parsed.username !== 'default') {
      parsed.username = '***';
    }
    return parsed.toString();
  } catch {
    return rawUrl.replace(/:\/\/([^:@]*):([^@]*)@/, '://***:***@');
  }
};

const sanitizeErrorText = (err: unknown): string => {
  const rawMessage = err instanceof Error ? err.message : String(err);
  return rawMessage.replace(/rediss?:\/\/[^\s'"]+/gi, (match) => redactRedisUrl(match));
};

const isAuthError = (err: unknown): boolean => {
  const msg = err instanceof Error ? err.message.toUpperCase() : String(err).toUpperCase();
  return msg.includes('WRONGPASS') || msg.includes('NOAUTH') || msg.includes('ERR AUTH');
};

const resolveRedisUrl = (): string => {
  const envUrl = process.env.REDIS_URL?.trim();
  if (envUrl) {
    return envUrl;
  }

  if (isProductionRuntime()) {
    throw new Error('REDIS_URL environment variable is required in production.');
  }

  return DEFAULT_DEV_REDIS_URL;
};

/**
 * node-redis rejects a client where `socket.tls` is enabled but the URL uses the plain
 * `redis://` scheme. When TLS is requested via REDIS_TLS=true, upgrade the scheme to `rediss://`
 * so the URL and the socket configuration always agree.
 */
const ensureTlsScheme = (url: string): string => url.replace(/^redis:\/\//i, 'rediss://');

const buildRedisClientOptions = (): RedisClientOptions => {
  const requestedTls = process.env.REDIS_TLS === 'true';
  const rawUrl = resolveRedisUrl();
  const url = requestedTls ? ensureTlsScheme(rawUrl) : rawUrl;
  const parsed = new URL(url);
  const useTls = parsed.protocol === 'rediss:' || requestedTls;
  const rejectUnauthorized = process.env.REDIS_TLS_REJECT_UNAUTHORIZED !== 'false';
  const connectTimeout = isProductionRuntime() ? 10_000 : 2_500;

  const reconnectStrategy = (retries: number, cause: Error): number | Error => {
    if (isAuthError(cause)) {
      return new Error('Redis authentication failed');
    }

    if (!hasEstablishedInitialConnection) {
      const maxInitialRetries = isProductionRuntime()
        ? PROD_MAX_INITIAL_RETRIES
        : DEV_MAX_INITIAL_RETRIES;
      if (retries >= maxInitialRetries) {
        return new Error(`Unable to establish initial Redis connection after ${retries} attempts`);
      }
      return Math.min(300 * (retries + 1), 2_000);
    }

    // Once connected during startup, keep recovering from transient network drops.
    return Math.min(100 * 2 ** Math.min(retries, 6), 5_000);
  };

  const options: RedisClientOptions = {
    url,
    socket: useTls
      ? {
          tls: true,
          rejectUnauthorized,
          connectTimeout,
          reconnectStrategy,
        }
      : {
          connectTimeout,
          reconnectStrategy,
        },
  };

  const envPassword = process.env.REDIS_PASSWORD?.trim();
  if (envPassword && !parsed.password) {
    options.password = envPassword;
  }

  return options;
};

const attachClientListeners = (client: AppRedisClient, redactedTarget: string): void => {
  if (listenersBound) return;
  listenersBound = true;

  client.on('connect', () => {
    logger.info(`Redis TCP socket connecting (${redactedTarget})`);
  });

  client.on('ready', () => {
    hasEstablishedInitialConnection = true;
    logger.info(`Redis connection ready (${redactedTarget})`);
  });

  client.on('reconnecting', () => {
    if (hasEstablishedInitialConnection || isProductionRuntime()) {
      logger.warn(`Redis reconnecting (${redactedTarget})...`);
    }
  });

  client.on('end', () => {
    logger.info('Redis connection closed');
  });

  client.on('error', (err: unknown) => {
    // Keep dev logs non-fatal when local Redis isn't started; never expose credentials.
    if (!hasEstablishedInitialConnection && !isProductionRuntime()) {
      return;
    }
    logger.error(`Redis client error: ${sanitizeErrorText(err)}`);
  });
};

/** Returns the singleton Redis client instance configured from environment variables. */
export const getRedisClient = (): AppRedisClient => {
  if (redisClient) {
    return redisClient;
  }

  const options = buildRedisClientOptions();
  const redactedTarget = redactRedisUrl(options.url ?? DEFAULT_DEV_REDIS_URL);

  redisClient = createClient(options) as AppRedisClient;
  attachClientListeners(redisClient, redactedTarget);
  return redisClient;
};

/** Returns true when the shared Redis client is connected and ready to serve commands. */
export const isRedisReady = (): boolean => Boolean(redisClient?.isReady);

/** Verifies live Redis responsiveness via PING without throwing on closed connections. */
export const pingRedis = async (): Promise<boolean> => {
  if (!isRedisReady() || !redisClient) {
    return false;
  }
  try {
    const reply = await redisClient.ping();
    return reply === 'PONG';
  } catch (err) {
    logger.error(`Redis health ping failed: ${sanitizeErrorText(err)}`);
    return false;
  }
};

/**
 * Establishes the centralized Redis connection during server boot.
 * Fails fast in production if Redis is missing or unreachable; logs and allows fallback only in development.
 */
export const connectRedis = async (): Promise<AppRedisClient | null> => {
  if (process.env.REDIS_DISABLED === 'true' && !isProductionRuntime()) {
    logger.warn('REDIS_DISABLED=true in development: skipping Redis connection.');
    return null;
  }

  if (redisClient?.isReady) {
    return redisClient;
  }

  if (connectPromise) {
    return connectPromise;
  }

  connectPromise = (async () => {
    const client = getRedisClient();
    const redactedTarget = redactRedisUrl(resolveRedisUrl());

    try {
      if (!client.isOpen) {
        await client.connect();
      }
      hasEstablishedInitialConnection = true;
      return client;
    } catch (err) {
      if (isProductionRuntime()) {
        logger.error(
          `Fatal: could not connect to Redis at ${redactedTarget}: ${sanitizeErrorText(err)}`,
        );
        throw err instanceof Error ? err : new Error(sanitizeErrorText(err));
      }

      logger.warn(
        `Development Redis at ${redactedTarget} is unavailable (${sanitizeErrorText(err)}). Using in-memory fallback for local dev.`,
      );
      if (client.isOpen) {
        client.destroy();
      }
      return null;
    } finally {
      connectPromise = null;
    }
  })();

  return connectPromise;
};

/** Gracefully shuts down the centralized Redis connection without hanging process exit. */
export const closeRedis = async (): Promise<void> => {
  if (!redisClient) {
    return;
  }

  const client = redisClient;
  if (!client.isOpen) {
    redisClient = null;
    listenersBound = false;
    hasEstablishedInitialConnection = false;
    return;
  }

  try {
    await Promise.race([
      client.quit(),
      new Promise<void>((resolve) => {
        setTimeout(() => {
          if (client.isOpen) {
            client.destroy();
          }
          resolve();
        }, 3_000);
      }),
    ]);
  } catch (err) {
    logger.warn(`Error closing Redis connection gracefully: ${sanitizeErrorText(err)}`);
    if (client.isOpen) {
      client.destroy();
    }
  } finally {
    redisClient = null;
    listenersBound = false;
    hasEstablishedInitialConnection = false;
  }
};

/**
 * Development-only adaptive wrapper so local dev works with Redis when running,
 * and falls back to MemoryStore only outside production if local Redis isn't started.
 */
class DevAdaptiveSessionStore extends Store {
  private readonly redisStore: RedisStore;
  private readonly memoryStore: session.MemoryStore;

  constructor(redisStore: RedisStore) {
    super();
    this.redisStore = redisStore;
    this.memoryStore = new session.MemoryStore();
  }

  private activeStore(): Store {
    return isRedisReady() ? this.redisStore : this.memoryStore;
  }

  override get(sid: string, callback: (err: unknown, session?: SessionData | null) => void): void {
    this.activeStore().get(sid, callback);
  }

  override set(sid: string, sess: SessionData, callback?: (err?: unknown) => void): void {
    this.activeStore().set(sid, sess, callback);
  }

  override destroy(sid: string, callback?: (err?: unknown) => void): void {
    this.activeStore().destroy(sid, callback);
  }

  override touch(sid: string, sess: SessionData, callback?: () => void): void {
    const store = this.activeStore();
    if (store.touch) {
      store.touch(sid, sess, callback);
      return;
    }
    callback?.();
  }
}

/**
 * Creates a Redis-backed express-session store sharing the centralized Redis client.
 * In production, returns RedisStore directly with zero fallback to MemoryStore.
 */
export const createSessionStore = (prefix: string): Store => {
  const client = getRedisClient();
  const redisStore = new RedisStore({
    client,
    prefix,
  });

  if (isProductionRuntime()) {
    return redisStore;
  }

  return new DevAdaptiveSessionStore(redisStore);
};
