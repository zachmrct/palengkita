import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error(
    'Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY. Copy frontend/.env.example to frontend/.env and fill them in.',
  );
}

/** Where the session is stored (the library's default name, spelled out so it can be read offline). */
export const SESSION_KEY = `sb-${new URL(url).hostname.split('.')[0]}-auth-token`;

export const supabase = createClient(url, anonKey, {
  auth: {
    storageKey: SESSION_KEY,
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    // Web finishes Google sign-in by redirecting back with the session in the URL; native reads it itself.
    detectSessionInUrl: Platform.OS === 'web',
    flowType: 'pkce',
  },
});

// Tokens only refresh while the app is in the foreground.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

/** Public URL for a file in the `meal-images` bucket. */
export function mealImageUrl(path: string): string {
  return supabase.storage.from('meal-images').getPublicUrl(path).data.publicUrl;
}
