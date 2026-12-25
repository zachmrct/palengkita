/** Ingredients a price can be reported for, and sending a report. Reports wait for approval before they count. */
import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

export type PriceableIngredient = { id: number; name: string; englishName: string | null; unit: 'g' | 'ml' | 'pc' };

export function useIngredients() {
  return useQuery({
    queryKey: ['ingredients'],
    staleTime: 60 * 60_000,
    queryFn: async (): Promise<PriceableIngredient[]> => {
      const { data, error } = await supabase
        .from('ingredients')
        .select('id, name, english_name, base_unit')
        .order('name');
      if (error) throw error;
      return data.map((i) => ({ id: i.id, name: i.name, englishName: i.english_name, unit: i.base_unit }));
    },
  });
}

/** What the price is for: a kilo, a liter or one piece. */
export const REPORT_PER = { g: 'kg', ml: 'liter', pc: 'piece' } as const;
const REPORT_QUANTITY = { g: 1000, ml: 1000, pc: 1 } as const;

export async function submitPriceReport(input: {
  ingredient: PriceableIngredient;
  marketId: number;
  pesos: number;
}) {
  const { error } = await supabase.from('price_reports').insert({
    ingredient_id: input.ingredient.id,
    market_id: input.marketId,
    price_centavos: Math.round(input.pesos * 100),
    quantity: REPORT_QUANTITY[input.ingredient.unit],
  });
  if (error) {
    // The database's own messages for too high a price or too many reports are written for the user.
    throw new Error(error.code === '22003' || error.code === '54000' ? error.message : 'Could not send the price. Try again.');
  }
}
