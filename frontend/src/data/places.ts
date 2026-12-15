/** Metro Manila's cities (and Pateros), with approximate centres. No React Native imports. */
import { distanceKm, type Market, type Point } from './pricing';

export const CITIES: (Point & { name: string })[] = [
  { name: 'Caloocan', latitude: 14.6507, longitude: 120.9676 },
  { name: 'Las Piñas', latitude: 14.4497, longitude: 120.9830 },
  { name: 'Makati', latitude: 14.5547, longitude: 121.0244 },
  { name: 'Malabon', latitude: 14.6681, longitude: 120.9573 },
  { name: 'Mandaluyong', latitude: 14.5794, longitude: 121.0359 },
  { name: 'Manila', latitude: 14.5995, longitude: 120.9842 },
  { name: 'Marikina', latitude: 14.6507, longitude: 121.1029 },
  { name: 'Muntinlupa', latitude: 14.4081, longitude: 121.0415 },
  { name: 'Navotas', latitude: 14.6667, longitude: 120.9417 },
  { name: 'Parañaque', latitude: 14.4793, longitude: 121.0198 },
  { name: 'Pasay', latitude: 14.5378, longitude: 121.0014 },
  { name: 'Pasig', latitude: 14.5764, longitude: 121.0851 },
  { name: 'Pateros', latitude: 14.5454, longitude: 121.0687 },
  { name: 'Quezon City', latitude: 14.6515, longitude: 121.0493 },
  { name: 'San Juan', latitude: 14.6019, longitude: 121.0355 },
  { name: 'Taguig', latitude: 14.5176, longitude: 121.0509 },
  { name: 'Valenzuela', latitude: 14.7011, longitude: 120.9830 },
];

export const DEFAULT_CITY = 'Quezon City';

/** The list name for free text such as 'marikina city', or null if it isn't a Metro Manila city. */
export function matchCity(text: string | null | undefined) {
  const plain = (s: string) => s.trim().toLowerCase().replace(/ñ/g, 'n').replace(/ city$/, '');
  return (text && CITIES.find((c) => plain(c.name) === plain(text))?.name) || null;
}

export const cityCentre = (name: string) => CITIES.find((c) => c.name === name) ?? CITIES.find((c) => c.name === DEFAULT_CITY)!;

/** The city of the closest market, or null when none is within 10 km (outside Metro Manila). */
export function cityNear(point: Point, markets: Market[]) {
  let best: { city: string; km: number } | null = null;
  for (const m of markets) {
    const km = distanceKm(point, m);
    if (km <= 10 && (!best || km < best.km)) best = { city: m.city, km };
  }
  return best?.city ?? null;
}
