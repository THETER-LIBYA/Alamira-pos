import { createClient, SupabaseClient } from '@supabase/supabase-js';

function readEnv(key: string): string {
  try {
    const viteEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    if (viteEnv && typeof viteEnv[key] === 'string') {
      return viteEnv[key]!.trim();
    }
  } catch {
    // Ignore when executed in non-Vite Node context
  }
  if (typeof process !== 'undefined' && process.env && typeof process.env[key] === 'string') {
    return process.env[key]!.trim();
  }
  return '';
}

const SUPABASE_URL = readEnv('VITE_SUPABASE_URL') || readEnv('SUPABASE_URL');
const SUPABASE_ANON_KEY = readEnv('VITE_SUPABASE_ANON_KEY') || readEnv('SUPABASE_ANON_KEY');
const CONFIGURED_STORE_ID =
  readEnv('VITE_SUPABASE_STORE_ID') || readEnv('SUPABASE_STORE_ID') || 'default-store';

function isValidHttpUrl(url: string): boolean {
  if (!url || url.includes('YOUR_PROJECT_ID')) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const isSupabaseConfigured: boolean =
  isValidHttpUrl(SUPABASE_URL) &&
  Boolean(SUPABASE_ANON_KEY) &&
  !SUPABASE_ANON_KEY.includes('YOUR_SUPABASE_ANON_KEY');

let cachedClient: SupabaseClient | null = null;
let cachedServerClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });
  }
  return cachedClient;
}

export function getServerSupabaseClient(): SupabaseClient | null {
  if (typeof window !== 'undefined') return getSupabaseClient();
  if (!isValidHttpUrl(SUPABASE_URL)) return null;
  const serviceKey = readEnv('SUPABASE_SERVICE_ROLE_KEY');
  const key = serviceKey || SUPABASE_ANON_KEY;
  if (!key || key.includes('YOUR_SUPABASE_ANON_KEY')) return null;
  if (!cachedServerClient) {
    cachedServerClient = createClient(SUPABASE_URL, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }
  return cachedServerClient;
}

export function getStoreId(): string {
  return CONFIGURED_STORE_ID;
}

let memoryDeviceId: string | null = null;

export function getDeviceClientId(): string {
  if (memoryDeviceId) return memoryDeviceId;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const existing = window.sessionStorage.getItem('alamira_device_client_id');
      if (existing) {
        memoryDeviceId = existing;
        return existing;
      }
      const created = `dev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      window.sessionStorage.setItem('alamira_device_client_id', created);
      memoryDeviceId = created;
      return created;
    }
  } catch {
    // Fallback to ephemeral in-memory ID
  }
  memoryDeviceId = `dev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return memoryDeviceId;
}
