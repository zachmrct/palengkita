/**
 * Meals come from Supabase (`meal_catalog` view). Prices are calculated in the database from ingredient
 * prices; allergens are derived from ingredients. This file maps rows to the shapes the UI renders and
 * exposes `useMeals()`.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery } from '@tanstack/react-query';
import type { ImageSource } from 'expo-image';

import { mealImageUrl, supabase } from '@/lib/supabase';

export type Ingredient = {
  id: number;
  name: string;
  amount: string;
  /** In `unit`, for the full recipe. */
  quantity: number;
  unit: 'g' | 'ml' | 'pc';
  centavos: number;
  /** Whole pesos, for the full recipe (not per serving). */
  price: number;
  emoji: string;
  optional: boolean;
};

export type Meal = {
  /** The meal's slug (stable, used in routes). */
  id: string;
  name: string;
  subtitle: string;
  /** Short taste + contents line used on Home cards. */
  blurb: string;
  image: ImageSource;
  /** Whole pesos per serving. */
  price: number;
  minutes: number;
  /** Null when not yet known; the recipe screen then leaves the figure out. */
  calories: number | null;
  tag: string;
  category: string[];
  allergens: string[];
  ingredients: Ingredient[];
  steps: string[];
};

type MealRow = {
  slug: string;
  name: string;
  subtitle: string;
  blurb: string;
  image_path: string | null;
  minutes: number;
  calories: number | null;
  tag: string;
  price_centavos: number;
  categories: string[];
  allergens: string[];
  ingredients: {
    id: number;
    name: string;
    amount: string;
    quantity: number;
    unit: 'g' | 'ml' | 'pc';
    price_centavos: number;
    emoji: string;
    optional: boolean;
  }[];
  steps: string[];
};

/** Photos bundled with the app, shown instantly and offline. Anything else loads from Storage. */
const bundledImages: Record<string, ImageSource> = {
  'dish-sinigang.png': require('../../assets/images/dish-sinigang.png'),
  'dish-adobo.png': require('../../assets/images/dish-adobo.png'),
  'dish-pinakbet.png': require('../../assets/images/dish-pinakbet.png'),
  'dish-tinola.png': require('../../assets/images/dish-tinola.png'),
  'dish-monggo.png': require('../../assets/images/dish-monggo.png'),
  'dish-torta.png': require('../../assets/images/dish-torta.png'),
  'dish-ginataan.png': require('../../assets/images/dish-ginataan.png'),
};

const pesos = (centavos: number) => Math.round(centavos / 100);

function toMeal(row: MealRow): Meal {
  const path = row.image_path ?? '';
  return {
    id: row.slug,
    name: row.name,
    subtitle: row.subtitle,
    blurb: row.blurb,
    image: bundledImages[path] ?? (path ? { uri: mealImageUrl(path) } : {}),
    price: pesos(row.price_centavos),
    minutes: row.minutes,
    calories: row.calories,
    tag: row.tag,
    category: row.categories,
    allergens: row.allergens,
    ingredients: row.ingredients.map((i) => ({
      id: i.id,
      name: i.name,
      amount: i.amount,
      quantity: Number(i.quantity),
      unit: i.unit,
      centavos: i.price_centavos,
      price: pesos(i.price_centavos),
      emoji: i.emoji,
      optional: i.optional,
    })),
    steps: row.steps,
  };
}

async function fetchMeals(): Promise<Meal[]> {
  const { data, error } = await supabase.from('meal_catalog').select('*').order('id');
  if (error) throw error;
  const rows = data as MealRow[];
  // There are always recipes for a signed-in user. None means the request went out before the token was
  // renewed, so keep what we have and try again.
  if (!rows.length) throw new Error('No recipes returned');
  AsyncStorage.setItem(CACHE_KEY, JSON.stringify(rows)).catch(() => {});
  return rows.map(toMeal);
}

/** The last recipes fetched, so the app still has them with no signal. */
const CACHE_KEY = 'palengkita.meals.v2';

async function readCachedMeals(): Promise<Meal[]> {
  const raw = await AsyncStorage.getItem(CACHE_KEY);
  return raw ? (JSON.parse(raw) as MealRow[]).map(toMeal) : [];
}

const NO_MEALS: Meal[] = [];

/** All meals. The saved copy shows until the server answers. */
export function useMeals() {
  const query = useQuery({
    queryKey: ['meals'],
    queryFn: fetchMeals,
    staleTime: 5 * 60_000,
    refetchInterval: (q) => (q.state.status === 'error' ? 15_000 : false),
  });
  const cached = useQuery({
    queryKey: ['meals-cache'],
    queryFn: readCachedMeals,
    staleTime: Infinity,
    networkMode: 'always',
  });
  const fallback = cached.data?.length ? cached.data : undefined;
  return {
    ...query,
    meals: query.data ?? fallback ?? NO_MEALS,
    isLoading: query.isLoading && !fallback,
    isError: query.isError && !fallback,
  };
}

export function filterMeals(
  meals: Meal[],
  budget: number,
  time: number,
  restriction: string,
  query = '',
  category = 'All',
) {
  return meals.filter(
    (m) =>
      m.price <= budget &&
      m.minutes <= time &&
      (!restriction || !m.allergens.includes(restriction)) &&
      m.name.toLowerCase().includes(query.toLowerCase()) &&
      (category === 'All' || m.category.includes(category)),
  );
}
