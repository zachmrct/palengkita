import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { useAuth } from '@/context/AuthContext';
import { toListRows, type ListRow } from '@/data/listView';
import { useMeals, type Meal } from '@/data/meals';
import { usePlanner } from '@/data/usePlanner';
import { supabase } from '@/lib/supabase';

type PalengkitaState = {
  budget: number;
  setBudget: (v: number) => void;
  time: number;
  setTime: (v: number) => void;
  restriction: string;
  setRestriction: (v: string) => void;
  list: ListRow[];
  addMeal: (m: Meal) => void;
  toggleItem: (ingredientId: number) => void;
  removeItem: (ingredientId: number) => void;
  saved: string[];
  toggleSaved: (id: string) => void;
  /** Keyed by `planKey(date, slot)`, value is a meal id. */
  plan: Record<string, string>;
  /** `null` clears the slot. */
  schedule: (date: string, slot: string, id: string | null) => void;
  /** Changes waiting to reach the server, and whether the last attempt failed. */
  pending: number;
  offline: boolean;
};

const Context = createContext<PalengkitaState | null>(null);

/**
 * Meal-planning state shared by every screen. Budget, cooking time and dietary restriction are saved to
 * the user's profile; saved meals, the plan and the list are kept by `usePlanner` (phone first).
 */
export function PalengkitaProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id;
  const [budget, setBudget] = useState(100);
  const [time, setTime] = useState(60);
  const [restriction, setRestriction] = useState('');
  const { data, pending, offline, dispatch } = usePlanner(userId);
  const { meals } = useMeals();
  const list = useMemo(() => toListRows(data.list, meals), [data.list, meals]);
  const { saved, plan } = data;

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
        dispatch({
          type: 'add',
          meal: m.id,
          items: m.ingredients.map((i) => ({ ingredientId: i.id, quantity: i.quantity })),
        }),
      toggleItem: (ingredientId) => {
        const item = data.list.find((i) => i.ingredientId === ingredientId);
        if (item) dispatch({ type: 'check', ingredientId, checked: !item.checked });
      },
      removeItem: (ingredientId) => dispatch({ type: 'remove', ingredientId }),
      saved,
      toggleSaved: (id) => dispatch({ type: 'save', meal: id, on: !saved.includes(id) }),
      plan,
      schedule: (date, slot, meal) => dispatch({ type: 'plan', date, slot, meal }),
      pending,
      offline,
    }),
    [budget, time, restriction, list, data.list, saved, plan, pending, offline, dispatch],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function usePalengkita(): PalengkitaState {
  const ctx = useContext(Context);
  if (!ctx) throw new Error('usePalengkita must be used inside <PalengkitaProvider>');
  return ctx;
}
