import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { useAuth } from '@/context/AuthContext';
import type { Ingredient, Meal } from '@/data/meals';
import { supabase } from '@/lib/supabase';

export type ListEntry = Ingredient & { checked: boolean };

type PalengkitaState = {
  budget: number;
  setBudget: (v: number) => void;
  time: number;
  setTime: (v: number) => void;
  restriction: string;
  setRestriction: (v: string) => void;
  list: ListEntry[];
  addMeal: (m: Meal) => void;
  toggleItem: (name: string) => void;
  removeItem: (name: string) => void;
  saved: string[];
  toggleSaved: (id: string) => void;
  /** Keyed by `${dayOfMonth}-${Breakfast|Lunch|Dinner}`, value is a meal id. */
  plan: Record<string, string>;
  schedule: (slot: string, id: string) => void;
};

const Context = createContext<PalengkitaState | null>(null);

/**
 * Visit-only meal-planning state shared by every screen (preferences, My List,
 * saved meals, weekly plan). Mirrors the Lovable design's provider.
 * Budget, cooking time and dietary restriction are saved to the user's profile; the rest is still
 * in-memory (TODO: backend step 2, saved meals / schedule / list).
 */
export function PalengkitaProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id;
  const [budget, setBudget] = useState(100);
  const [time, setTime] = useState(60);
  const [restriction, setRestriction] = useState('');
  const [list, setList] = useState<ListEntry[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const [plan, setPlan] = useState<Record<string, string>>({
    '12-Lunch': 'sinigang',
    '12-Dinner': 'torta',
  });

  // Load this user's saved preferences, then save changes back (debounced). Saving waits for a
  // successful load so a failed request can't overwrite real preferences with the defaults.
  const [prefsLoadedFor, setPrefsLoadedFor] = useState<string | null>(null);
  const savedKey = useRef('');

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      const [profile, allergens] = await Promise.all([
        supabase.from('profiles').select('budget_centavos, max_minutes').eq('id', userId).single(),
        supabase.from('user_allergens').select('allergens(name)').eq('user_id', userId),
      ]);
      if (cancelled || profile.error || allergens.error) return;
      const first = (allergens.data as unknown as { allergens: { name: string } | null }[])[0]?.allergens?.name ?? '';
      const nextBudget = profile.data.budget_centavos / 100;
      savedKey.current = `${nextBudget}|${profile.data.max_minutes}|${first}`;
      setBudget(nextBudget);
      setTime(profile.data.max_minutes);
      setRestriction(first);
      setPrefsLoadedFor(userId);
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    if (!userId || prefsLoadedFor !== userId) return;
    const key = `${budget}|${time}|${restriction}`;
    if (key === savedKey.current) return;
    const timer = setTimeout(async () => {
      const { error } = await supabase
        .from('profiles')
        .update({ budget_centavos: Math.round(budget * 100), max_minutes: time })
        .eq('id', userId);
      if (error) return;
      const cleared = await supabase.from('user_allergens').delete().eq('user_id', userId);
      if (cleared.error) return;
      if (restriction) {
        const { data: allergen } = await supabase.from('allergens').select('id').eq('name', restriction).single();
        if (allergen) await supabase.from('user_allergens').insert({ user_id: userId, allergen_id: allergen.id });
      }
      savedKey.current = key;
    }, 600);
    return () => clearTimeout(timer);
  }, [userId, prefsLoadedFor, budget, time, restriction]);

  const value = useMemo<PalengkitaState>(
    () => ({
      budget,
      setBudget,
      time,
      setTime,
      restriction,
      setRestriction,
      list,
      addMeal: (m) =>
        setList((prev) => [
          ...prev,
          ...m.ingredients
            .filter((i) => !prev.some((p) => p.name === i.name))
            .map((i) => ({ ...i, checked: false })),
        ]),
      toggleItem: (name) =>
        setList((prev) => prev.map((i) => (i.name === name ? { ...i, checked: !i.checked } : i))),
      removeItem: (name) => setList((prev) => prev.filter((i) => i.name !== name)),
      saved,
      toggleSaved: (id) =>
        setSaved((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id])),
      plan,
      schedule: (slot, id) => setPlan((prev) => ({ ...prev, [slot]: id })),
    }),
    [budget, time, restriction, list, saved, plan],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function usePalengkita(): PalengkitaState {
  const ctx = useContext(Context);
  if (!ctx) throw new Error('usePalengkita must be used inside <PalengkitaProvider>');
  return ctx;
}
