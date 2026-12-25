/** Distances and basket totals. No React Native imports, so it can be tested in Node. */

export type Point = { latitude: number; longitude: number };

export type Market = Point & {
  id: number;
  slug: string;
  name: string;
  street: string | null;
  city: string;
  province: string;
  kind: 'wet_market' | 'grocery';
};

export type MarketPrice = {
  marketId: number;
  ingredientId: number;
  /** Per g, ml or piece. */
  unitCentavos: number;
  observedAt: string;
};

export type BasketItem = { ingredientId: number; quantity: number; unitCentavos: number };

export function distanceKm(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.latitude - a.latitude) * rad) / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(((b.longitude - a.longitude) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export type Basket = {
  /** Whole pesos. Items without a price at this market use the city price. */
  total: number;
  /** How many items have this market's own price. */
  priced: number;
  /** What those items cost here compared with the city price, in whole pesos (negative is cheaper). */
  difference: number;
  latest: string | null;
};

export function basketAt(marketId: number, items: BasketItem[], prices: MarketPrice[]): Basket {
  const here = new Map(prices.filter((p) => p.marketId === marketId).map((p) => [p.ingredientId, p]));
  let total = 0;
  let difference = 0;
  let priced = 0;
  let latest: string | null = null;
  for (const item of items) {
    const own = here.get(item.ingredientId);
    total += item.quantity * (own?.unitCentavos ?? item.unitCentavos);
    if (!own) continue;
    priced += 1;
    difference += item.quantity * (own.unitCentavos - item.unitCentavos);
    if (!latest || own.observedAt > latest) latest = own.observedAt;
  }
  return { total: Math.round(total / 100), priced, difference: Math.round(difference / 100), latest };
}

export type RankedMarket = Market & { km: number; basket: Basket };

/**
 * 'price' ranks by what the items would cost: markets cheaper than the city price, then those with
 * nothing to say (they count as the city price), then dearer ones. Ties go to reported prices, then distance.
 */
export function rankMarkets(
  markets: Market[],
  items: BasketItem[],
  prices: MarketPrice[],
  from: Point,
  sort: 'distance' | 'price',
): RankedMarket[] {
  const ranked = markets.map((m) => ({ ...m, km: distanceKm(from, m), basket: basketAt(m.id, items, prices) }));
  return ranked.sort((a, b) => {
    if (sort === 'price') {
      const cost = a.basket.difference - b.basket.difference;
      if (cost) return cost;
      const reported = Number(b.basket.priced > 0) - Number(a.basket.priced > 0);
      if (reported) return reported;
    }
    return a.km - b.km;
  });
}
