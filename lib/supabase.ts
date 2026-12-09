import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import { fetchWithRetry } from './apiClient';

const isWebServer = Platform.OS === 'web' && typeof window === 'undefined';

let SecureStore: typeof import('expo-secure-store') | null = null;
let hasNativeSecureStore = false;
if (!isWebServer && Platform.OS !== 'web') {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-secure-store');
    if (mod && typeof mod.getItemAsync === 'function' && typeof mod.setItemAsync === 'function') {
      SecureStore = mod;
      hasNativeSecureStore = true;
    }
  } catch (_) {
    hasNativeSecureStore = false;
  }
}

const CHUNK_SIZE = 1800;
const CHUNK_META_PREFIX = '__chunked__:';

async function secureGet(key: string): Promise<string | null> {
  if (!SecureStore) return null;
  try {
    const raw = await SecureStore.getItemAsync(key);
    if (!raw) return null;
    if (raw.startsWith(CHUNK_META_PREFIX)) {
      const count = parseInt(raw.slice(CHUNK_META_PREFIX.length), 10);
      if (!Number.isFinite(count) || count <= 0) return null;
      const parts: string[] = [];
      for (let i = 0; i < count; i++) {
        const part = await SecureStore.getItemAsync(`${key}__chunk_${i}`);
        if (part === null) return null;
        parts.push(part);
      }
      return parts.join('');
    }
    return raw;
  } catch (_) {
    return null;
  }
}

async function secureSet(key: string, value: string): Promise<void> {
  if (!SecureStore) return;
  // Clean up prior chunks first
  const existing = await SecureStore.getItemAsync(key).catch(() => null);
  if (existing?.startsWith(CHUNK_META_PREFIX)) {
    const oldCount = parseInt(existing.slice(CHUNK_META_PREFIX.length), 10) || 0;
    for (let i = 0; i < oldCount; i++) {
      await SecureStore.deleteItemAsync(`${key}__chunk_${i}`).catch(() => {});
    }
  }

  if (value.length <= CHUNK_SIZE) {
    await SecureStore.setItemAsync(key, value);
    return;
  }

  const count = Math.ceil(value.length / CHUNK_SIZE);
  for (let i = 0; i < count; i++) {
    await SecureStore.setItemAsync(`${key}__chunk_${i}`, value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE));
  }
  await SecureStore.setItemAsync(key, `${CHUNK_META_PREFIX}${count}`);
}

async function secureDelete(key: string): Promise<void> {
  if (!SecureStore) return;
  try {
    const existing = await SecureStore.getItemAsync(key).catch(() => null);
    if (existing?.startsWith(CHUNK_META_PREFIX)) {
      const count = parseInt(existing.slice(CHUNK_META_PREFIX.length), 10) || 0;
      for (let i = 0; i < count; i++) {
        await SecureStore.deleteItemAsync(`${key}__chunk_${i}`).catch(() => {});
      }
    }
    await SecureStore.deleteItemAsync(key);
  } catch (_) {}
}

/**
 * Hardware-backed session storage adapter (SEC-02 / Session Lifecycle).
 * Uses `expo-secure-store` on native builds, migrates & removes any legacy plaintext AsyncStorage session keys,
 * and falls back to AsyncStorage ONLY in __DEV__ if running inside a pre-built dev client lacking native SecureStore.
 */
const safeAuthStorage = isWebServer
  ? {
      getItem: async () => null,
      setItem: async () => {},
      removeItem: async () => {},
    }
  : {
      getItem: async (key: string): Promise<string | null> => {
        if (hasNativeSecureStore) {
          try {
            const val = await secureGet(key);
            if (val !== null) return val;
            // Migrate legacy AsyncStorage session into SecureStore if present
            const legacy = await AsyncStorage.getItem(key);
            if (legacy !== null) {
              await secureSet(key, legacy);
              await AsyncStorage.removeItem(key).catch(() => {});
              return legacy;
            }
            return null;
          } catch (_) {
            if (!__DEV__) return null;
          }
        }
        return __DEV__ || Platform.OS === 'web' ? AsyncStorage.getItem(key) : null;
      },
      setItem: async (key: string, value: string): Promise<void> => {
        if (hasNativeSecureStore) {
          try {
            await secureSet(key, value);
            await AsyncStorage.removeItem(key).catch(() => {});
            return;
          } catch (_) {
            if (!__DEV__) return;
          }
        }
        if (__DEV__ || Platform.OS === 'web') {
          await AsyncStorage.setItem(key, value);
        }
      },
      removeItem: async (key: string): Promise<void> => {
        if (hasNativeSecureStore) {
          await secureDelete(key);
        }
        await AsyncStorage.removeItem(key).catch(() => {});
      },
    };

const extra = Constants.expoConfig?.extra || {};

// Public client configuration only (anon key is strictly public; service_role must never exist in client bundles)
const FALLBACK_URL = 'https://ktontqbfcinzqvalxyqd.supabase.co';
const FALLBACK_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt0b250cWJmY2luenF2YWx4eXFkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc2NTE0MzUsImV4cCI6MjA5MzIyNzQzNX0.XZPB5rzKKyHQW6HrKsiwFJoPJnQDEhqOT5jzYKEhQp8';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || extra.supabaseUrl || FALLBACK_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || extra.supabaseAnonKey || FALLBACK_KEY;
const isFounderReviewBuild = process.env.EXPO_PUBLIC_FOUNDER_REVIEW === 'true';

if (!__DEV__ && !isFounderReviewBuild && !String(supabaseUrl).startsWith('https://')) {
  throw new Error('Production builds require an HTTPS Supabase endpoint.');
}

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storage: safeAuthStorage,
    persistSession: !isWebServer,
    autoRefreshToken: !isWebServer,
    detectSessionInUrl: false,
  },
  db: {
    schema: 'public',
  },
  global: {
    fetch: (url, options) => fetchWithRetry(url as string, options),
  },
});
