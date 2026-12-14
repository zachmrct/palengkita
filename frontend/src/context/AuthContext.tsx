import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { supabase } from '@/lib/supabase';

export type User = {
  id: string;
  name: string;
  email: string;
};

type AuthContextValue = {
  user: User | null;
  /** True until the stored session (if any) has been read, so signed-in users don't flash the welcome screen. */
  initializing: boolean;
  /** Rejects with a user-facing message. */
  signIn: (email: string, password: string) => Promise<void>;
  /**
   * Rejects with a user-facing message. Resolves `true` when signed in, or `false` when the project
   * requires email confirmation first.
   */
  signUp: (name: string, email: string, password: string) => Promise<boolean>;
  /**
   * Opens Google in the system browser. Resolves quietly if the user cancels; rejects with a user-facing
   * message on failure. On web the page redirects to Google, so this never resolves there.
   */
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
};

// Lets the in-app browser hand control back to the app when it returns on web.
WebBrowser.maybeCompleteAuthSession();

const AuthContext = createContext<AuthContextValue | null>(null);

function toUser(session: Session | null): User | null {
  const u = session?.user;
  if (!u) return null;
  const email = u.email ?? '';
  // Email sign-up sets `name`; Google sets `full_name`.
  const meta = u.user_metadata ?? {};
  const raw = meta.name ?? meta.full_name;
  const name = typeof raw === 'string' ? raw : '';
  return { id: u.id, email, name: name || (email.split('@')[0] ?? 'Kaibigan') };
}

/** Supabase errors are English and technical; the forms show these instead. */
function friendly(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Mali ang email o password.';
  if (m.includes('already registered') || m.includes('already been registered'))
    return 'May account na gamit ang email na ito.';
  if (m.includes('email not confirmed')) return 'Kumpirmahin muna ang iyong email bago mag-log in.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Masyadong maraming subok. Subukan ulit mamaya.';
  if (m.includes('network') || m.includes('fetch')) return 'Walang koneksyon. Subukan ulit.';
  return 'May nangyaring mali. Subukan ulit.';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => setUser(toUser(data.session)))
      .catch(() => setUser(null))
      .finally(() => setInitializing(false));

    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUser(toUser(session)));
    return () => data.subscription.unsubscribe();
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(friendly(error.message));
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { name: name.trim() } },
    });
    if (error) throw new Error(friendly(error.message));
    return !!data.session;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const generic = 'Hindi nakapag-sign in gamit ang Google. Subukan ulit.';

    if (Platform.OS === 'web') {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      if (error) throw new Error(friendly(error.message));
      return;
    }

    // exp://… in Expo Go, palengkita://… in a real build. Both must be allowed in Supabase → Auth → URL Configuration.
    const redirectTo = Linking.createURL('auth/callback');
    if (__DEV__) console.log('[google] redirectTo =', redirectTo);
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo, skipBrowserRedirect: true },
    });
    if (error || !data.url) throw new Error(error ? friendly(error.message) : generic);

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (__DEV__) console.log('[google] browser result =', JSON.stringify(result));
    if (result.type !== 'success') return; // closed or cancelled

    const params = new URL(result.url).searchParams;
    const code = params.get('code');
    if (!code) throw new Error(generic);
    const exchanged = await supabase.auth.exchangeCodeForSession(code);
    if (exchanged.error) throw new Error(friendly(exchanged.error.message));
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const value = useMemo(
    () => ({ user, initializing, signIn, signUp, signInWithGoogle, signOut }),
    [user, initializing, signIn, signUp, signInWithGoogle, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
