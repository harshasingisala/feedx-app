import AsyncStorage from '@react-native-async-storage/async-storage';

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

class CacheManager {
  private memoryCache = new Map<string, CacheEntry<any>>();
  private pendingRequests = new Map<string, Promise<any>>();

  async getOrFetch<T>(
    key: string,
    fetchFn: () => Promise<T>,
    ttlMs: number = 300000 // 5 minutes default TTL
  ): Promise<T> {
    const now = Date.now();

    // 1. Check Memory Cache
    const memItem = this.memoryCache.get(key);
    if (memItem && now - memItem.timestamp < ttlMs) {
      return memItem.data;
    }

    // 2. Request Deduplication (reuse pending fetch if already in flight)
    if (this.pendingRequests.has(key)) {
      return this.pendingRequests.get(key)!;
    }

    // 3. Execute Fetch
    const promise = (async () => {
      try {
        const freshData = await fetchFn();
        this.memoryCache.set(key, { data: freshData, timestamp: Date.now() });

        // Save asynchronously to AsyncStorage for warm starts
        AsyncStorage.setItem(`@feedx_cache_${key}`, JSON.stringify({ data: freshData, timestamp: Date.now() })).catch(
          () => {}
        );

        return freshData;
      } finally {
        this.pendingRequests.delete(key);
      }
    })();

    this.pendingRequests.set(key, promise);

    // If stale memory cache exists, return stale data immediately & trigger background fetch
    if (memItem) {
      promise.catch((err) => console.warn(`[CacheManager] Background revalidation failed for ${key}:`, err));
      return memItem.data;
    }

    return promise;
  }

  set<T>(key: string, data: T): void {
    this.memoryCache.set(key, { data, timestamp: Date.now() });
    AsyncStorage.setItem(`@feedx_cache_${key}`, JSON.stringify({ data, timestamp: Date.now() })).catch(() => {});
  }

  invalidate(key: string): void {
    this.memoryCache.delete(key);
    AsyncStorage.removeItem(`@feedx_cache_${key}`).catch(() => {});
  }

  invalidatePattern(pattern: RegExp): void {
    for (const key of this.memoryCache.keys()) {
      if (pattern.test(key)) {
        this.memoryCache.delete(key);
        AsyncStorage.removeItem(`@feedx_cache_${key}`).catch(() => {});
      }
    }
  }

  clear(): void {
    this.memoryCache.clear();
    this.pendingRequests.clear();
  }
}

export const cacheManager = new CacheManager();

const CACHE_PREFIX = 'feedx:cache:';

export async function getCachedData<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlMs: number = 5 * 60 * 1000
): Promise<T> {
  const cacheKey = CACHE_PREFIX + key;
  try {
    const raw = await AsyncStorage.getItem(cacheKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      const age = Date.now() - parsed.timestamp;
      if (age < ttlMs) {
        return parsed.data as T;
      }

      fetcher()
        .then(async (freshData) => {
          if (freshData !== null && freshData !== undefined) {
            await AsyncStorage.setItem(
              cacheKey,
              JSON.stringify({ data: freshData, timestamp: Date.now() })
            );
          }
        })
        .catch((err) => {
          console.warn(`[CacheManager] Background refresh failed for key ${key}:`, err);
        });

      return parsed.data as T;
    }
  } catch (err) {
    console.warn(`[CacheManager] Error reading cache for key ${key}:`, err);
  }

  const freshData = await fetcher();
  try {
    if (freshData !== null && freshData !== undefined) {
      await AsyncStorage.setItem(
        cacheKey,
        JSON.stringify({ data: freshData, timestamp: Date.now() })
      );
    }
  } catch (err) {
    console.warn(`[CacheManager] Error writing cache for key ${key}:`, err);
  }
  return freshData;
}

export async function forceRefresh<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const cacheKey = CACHE_PREFIX + key;
  const freshData = await fetcher();
  try {
    if (freshData !== null && freshData !== undefined) {
      await AsyncStorage.setItem(
        cacheKey,
        JSON.stringify({ data: freshData, timestamp: Date.now() })
      );
    }
  } catch (err) {
    console.warn(`[CacheManager] Error force-refreshing cache for key ${key}:`, err);
  }
  return freshData;
}

export async function clearCache(key: string): Promise<void> {
  const cacheKey = CACHE_PREFIX + key;
  try {
    await AsyncStorage.removeItem(cacheKey);
  } catch (err) {
    console.warn(`[CacheManager] Error clearing cache for key ${key}:`, err);
  }
}

export async function clearAllCaches(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const cacheKeys = keys.filter((k) => k.startsWith(CACHE_PREFIX));
    if (cacheKeys.length > 0) {
      await AsyncStorage.multiRemove(cacheKeys);
    }
  } catch (err) {
    console.warn('[CacheManager] Error clearing all caches:', err);
  }
}
