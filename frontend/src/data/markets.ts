/** Wet markets, grocery stores and their current prices from Supabase, with a saved copy for poor signal. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

import type { Market, MarketPrice } from './pricing';

type MarketData = { markets: Market[]; prices: MarketPrice[] };

const CACHE_KEY = 'palengkita.markets.v4';
const NONE: MarketData = { markets: [], prices: [] };

/** The server returns at most this many rows per request. */
const PAGE = 1000;

async function fetchPlaces() {
  const all: Market[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('markets')
      .select('id, slug, name, street, city, province, kind, latitude, longitude')
      .order('id')
      .range(from, from + PAGE - 1);
    if (error) throw error;
    all.push(...(data as Market[]));
    if (data.length < PAGE) return all;
  }
}

async function fetchMarkets(): Promise<MarketData> {
  const [markets, prices] = await Promise.all([
    fetchPlaces(),
    supabase.from('market_prices').select('market_id, ingredient_id, unit_price_centavos, observed_at'),
  ]);
  if (prices.error) throw prices.error;
  // Never empty for a signed-in user; see fetchMeals.
  if (!markets.length) throw new Error('No markets returned');

  const data: MarketData = {
    markets,
    prices: prices.data.map((p) => ({
      marketId: p.market_id,
      ingredientId: p.ingredient_id,
      unitCentavos: Number(p.unit_price_centavos),
      observedAt: p.observed_at,
    })),
  };
  AsyncStorage.setItem(CACHE_KEY, JSON.stringify(data)).catch(() => {});
  return data;
}

async function readCached(): Promise<MarketData | null> {
  const raw = await AsyncStorage.getItem(CACHE_KEY);
  return raw ? (JSON.parse(raw) as MarketData) : null;
}

export function useMarkets() {
  const query = useQuery({
    queryKey: ['markets'],
    queryFn: fetchMarkets,
    staleTime: 5 * 60_000,
    refetchInterval: (q) => (q.state.status === 'error' ? 15_000 : false),
  });
  const cached = useQuery({
    queryKey: ['markets-cache'],
    queryFn: readCached,
    staleTime: Infinity,
    networkMode: 'always',
  });
  const data = query.data ?? cached.data ?? NONE;
  return {
    ...data,
    isLoading: query.isLoading && !cached.data,
    isError: query.isError && !cached.data,
    refetch: query.refetch,
  };
}
