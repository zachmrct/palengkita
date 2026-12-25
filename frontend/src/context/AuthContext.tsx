import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { SESSION_KEY, supabase } from '@/lib/supabase';

export type User = {
  id: string;
  name: string;
  email: string;
  /** Empty until the user adds one. */
  city: string;
  /** False for Google accounts that never set one. */
  hasPassword: boolean;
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
  /** Saves to the user's `profiles` row. Rejects with a user-facing message. */
  updateProfile: (name: string, city: string) => Promise<void>;
  /**
   * Checks `current` (skipped when the account has no password yet), saves `next` and signs out other
   * devices. Rejects with a user-facing message.
   */
  changePassword: (current: string, next: string) => Promise<void>;
  /**
   * Permanently deletes the account and its data, after checking `password` (skipped when the account
   * has none). Rejects with a user-facing message.
   */
  deleteAccount: (password: string) => Promise<void>;
  /** True between opening a reset link and choosing a new password. Survives an app restart. */
  recovering: boolean;
  /** Emails a reset link. Resolves even if no account uses the address. Rejects with a user-facing message. */
  requestPasswordReset: (email: string) => Promise<void>;
  /** Trades the code from a reset link for a session. Rejects with a user-facing message. */
  openResetLink: (code: string) => Promise<void>;
  /** Saves the new password and signs out other devices. Rejects with a user-facing message. */
  updatePassword: (password: string) => Promise<void>;
};

const RECOVERY_KEY = 'palengkita.recovering';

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
  // Setting a password on a Google account adds no `email` provider, so it is also noted in metadata.
  const providers: unknown = u.app_metadata?.providers;
  const hasPassword = (Array.isArray(providers) && providers.includes('email')) || meta.has_password === true;
  return { id: u.id, email, name: name || (email.split('@')[0] ?? 'Kaibigan'), city: '', hasPassword };
}

/** Supabase errors are English and technical; the forms show these instead. */
function friendly(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Mali ang email o password.';
  if (m.includes('already registered') || m.includes('already been registered'))
    return 'May account na gamit ang email na ito.';
  if (m.includes('reauthentication')) return 'Mag-log out at mag-log in ulit, saka subukan muli.';
  if (m.includes('different from the old')) return 'Dapat iba ang bagong password sa dati.';
  if (m.includes('email not confirmed')) return 'Kumpirmahin muna ang iyong email bago mag-log in.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Masyadong maraming subok. Subukan ulit mamaya.';
  if (m.includes('network') || m.includes('fetch')) return 'Walang koneksyon. Subukan ulit.';
  return 'May nangyaring mali. Subukan ulit.';
}

async function savePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password, data: { has_password: true } });
  if (error) throw new Error(friendly(error.message));
  await supabase.auth.signOut({ scope: 'others' }).catch(() => {});
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sessionUser, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<{ id: string; name: string; city: string | null } | null>(null);
  const [initializing, setInitializing] = useState(true);

  const [recovering, setRecoveringState] = useState(false);

  // Saved on the device so closing the app can't skip the "new password" step.
  const setRecovering = useCallback(async (value: boolean) => {
    setRecoveringState(value);
    if (value) await AsyncStorage.setItem(RECOVERY_KEY, '1');
    else await AsyncStorage.removeItem(RECOVERY_KEY);
  }, []);

  useEffect(() => {
    // Start from the stored session: with an expired token and no signal the library reports "no
    // session", which would lock the user out of their list. A session the server has rejected is
    // removed by the library, which arrives below as SIGNED_OUT.
    Promise.all([AsyncStorage.getItem(SESSION_KEY), AsyncStorage.getItem(RECOVERY_KEY)])
      .then(async ([raw, flag]) => {
        const stored = raw ? (JSON.parse(raw) as Session) : (await supabase.auth.getSession()).data.session;
        setUser(toUser(stored));
        if (flag && stored) setRecoveringState(true);
      })
      .catch(() => setUser(null))
      .finally(() => setInitializing(false));

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // The stored session above already covers startup.
      if (event === 'INITIAL_SESSION' && !session) return;
      setUser(toUser(session));
      // Web reads the reset link itself and reports it here.
      if (event === 'PASSWORD_RECOVERY') setRecovering(true).catch(() => {});
      if (event === 'SIGNED_OUT') setRecovering(false).catch(() => {});
    });
    return () => data.subscription.unsubscribe();
  }, [setRecovering]);

  // The profile row wins over sign-in metadata, which Google can overwrite on the next sign-in.
  const userId = sessionUser?.id;
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    supabase
      .from('profiles')
      .select('id, name, city')
      .eq('id', userId)
      .single()
      .then(({ data }) => {
        if (!cancelled && data) setProfile(data);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const user = useMemo<User | null>(() => {
    if (!sessionUser || profile?.id !== sessionUser.id) return sessionUser;
    return { ...sessionUser, name: profile.name || sessionUser.name, city: profile.city ?? '' };
  }, [sessionUser, profile]);

  const updateProfile = useCallback(
    async (name: string, city: string) => {
      if (!userId) return;
      const { data, error } = await supabase
        .from('profiles')
        .update({ name: name.trim(), city: city.trim() || null })
        .eq('id', userId)
        .select('id, name, city')
        .single();
      if (error) throw new Error(friendly(error.message));
      setProfile(data);
    },
    [userId],
  );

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

  const requestPasswordReset = useCallback(async (email: string) => {
    // Like Google sign-in, this address must be allowed in Supabase → Auth → URL Configuration.
    const redirectTo =
      Platform.OS === 'web' ? `${window.location.origin}/auth/reset` : Linking.createURL('auth/reset');
    if (__DEV__) console.log('[reset] redirectTo =', redirectTo);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
    if (error) throw new Error(friendly(error.message));
  }, []);

  const openResetLink = useCallback(
    async (code: string) => {
      await setRecovering(true);
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) return;
      await setRecovering(false);
      throw new Error('Hindi na gumagana ang link na ito. Humingi ng bago sa parehong device.');
    },
    [setRecovering],
  );

  const updatePassword = useCallback(
    async (password: string) => {
      await savePassword(password);
      await setRecovering(false);
    },
    [setRecovering],
  );

  const changePassword = useCallback(
    async (current: string, next: string) => {
      if (!sessionUser) return;
      if (sessionUser.hasPassword) {
        const { error } = await supabase.auth.signInWithPassword({ email: sessionUser.email, password: current });
        if (error) {
          const wrong = error.message.toLowerCase().includes('invalid login credentials');
          throw new Error(wrong ? 'Mali ang kasalukuyang password.' : friendly(error.message));
        }
      }
      await savePassword(next);
    },
    [sessionUser],
  );

  const deleteAccount = useCallback(
    async (password: string) => {
      if (!sessionUser) return;
      if (sessionUser.hasPassword) {
        const { error } = await supabase.auth.signInWithPassword({ email: sessionUser.email, password });
        if (error) {
          const wrong = error.message.toLowerCase().includes('invalid login credentials');
          throw new Error(wrong ? 'Mali ang password.' : friendly(error.message));
        }
      }
      const { error } = await supabase.rpc('delete_account');
      if (error) throw new Error(friendly(error.message));
      // The account is gone, so only this device's session and cached copies are left to clear.
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
      await Promise.all(
        [`palengkita.planner.${sessionUser.id}`, `palengkita.city.${sessionUser.id}`].map((key) =>
          AsyncStorage.removeItem(key),
        ),
      ).catch(() => {});
    },
    [sessionUser],
  );

  const value = useMemo(
    () => ({
      user,
      initializing,
      signIn,
      signUp,
      signInWithGoogle,
      signOut,
      updateProfile,
      changePassword,
      deleteAccount,
      recovering,
      requestPasswordReset,
      openResetLink,
      updatePassword,
    }),
    [
      user,
      initializing,
      signIn,
      signUp,
      signInWithGoogle,
      signOut,
      updateProfile,
      changePassword,
      deleteAccount,
      recovering,
      requestPasswordReset,
      openResetLink,
      updatePassword,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
