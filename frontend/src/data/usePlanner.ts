import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { supabase } from '@/lib/supabase';

import { createRemote, createStore, EMPTY, type Op, type Snapshot } from './planner';

const SIGNED_OUT: Snapshot = { data: EMPTY, pending: 0, offline: false };
const RETRY_MS = 15_000;

/** The signed-in user's planner. Stored per user, so unsent changes wait for that user to return. */
export function usePlanner(userId: string | undefined) {
  const store = useMemo(
    () => (userId ? createStore(`palengkita.planner.${userId}`, AsyncStorage, createRemote(supabase, userId)) : null),
    [userId],
  );

  const subscribe = useCallback((l: () => void) => store?.subscribe(l) ?? (() => {}), [store]);
  const getSnapshot = () => store?.getSnapshot() ?? SIGNED_OUT;
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    if (!store) return;
    void store.sync();
    // Coming back to the app picks up changes made on other devices.
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') void store.sync();
    });
    const timer = setInterval(() => {
      const { pending, offline } = store.getSnapshot();
      if (pending || offline) void store.sync();
    }, RETRY_MS);
    return () => {
      listener.remove();
      clearInterval(timer);
    };
  }, [store]);

  const dispatch = useCallback((op: Op) => void store?.dispatch(op), [store]);
  return { ...snapshot, dispatch };
}
