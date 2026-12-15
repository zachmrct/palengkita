/** Turns the stored list (ingredient ids and quantities) into the rows My List shows. */
import type { Ingredient, Meal } from './meals';
import type { ListItem } from './planner';

export type ListRow = {
  ingredientId: number;
  checked: boolean;
  name: string;
  emoji: string;
  amount: string;
  /** Total in the ingredient's base unit, and the city price for one of them. */
  quantity: number;
  unitCentavos: number;
  /** Whole pesos for the combined amount. */
  price: number;
  optional: boolean;
  /** Names of the recipes that need it. */
  meals: string[];
};

const FRACTIONS: Record<string, number> = { '¼': 0.25, '½': 0.5, '¾': 0.75 };
const PLURALS: Record<string, string> = {
  bunch: 'bunches',
  bundle: 'bundles',
  clove: 'cloves',
  cup: 'cups',
  head: 'heads',
  leaf: 'leaves',
  piece: 'pieces',
  sachet: 'sachets',
  thumb: 'thumbs',
};

/** '2 cloves' → 2 of 'clove'. Null for amounts like 'a pinch'. */
function parse(amount: string) {
  const match = /^([¼½¾]|[0-9.]+) +(.+)$/.exec(amount);
  if (!match) return null;
  const [, number = '', word = ''] = match;
  const singular = Object.keys(PLURALS).find((s) => PLURALS[s] === word) ?? word;
  return { n: FRACTIONS[number] ?? Number(number), unit: singular };
}

function format(n: number, unit: string) {
  const whole = Math.floor(n);
  const fraction = Object.keys(FRACTIONS).find((f) => Math.abs(FRACTIONS[f]! - (n - whole)) < 0.01);
  const number = fraction ? `${whole || ''}${fraction}` : String(Math.round(n * 100) / 100);
  return `${number} ${n > 1 ? (PLURALS[unit] ?? unit) : unit}`;
}

function combine(uses: { ingredient: Ingredient; quantity: number }[]) {
  const [first] = uses;
  if (uses.length === 1 && first) return first.ingredient.amount;

  // Same wording everywhere ('2 cloves' + '2 cloves'): add the shown numbers.
  const shown = uses.map((u) => parse(u.ingredient.amount));
  const unit = shown[0]?.unit;
  if (unit && shown.every((p) => p?.unit === unit)) return format(shown.reduce((sum, p) => sum + p!.n, 0), unit);

  // Otherwise add the base quantities, and name them the way a recipe counting in that unit does.
  const total = uses.reduce((sum, u) => sum + u.quantity, 0);
  const base = first!.ingredient.unit;
  if (base !== 'pc') return format(total, base);
  const counted = uses.find((u) => parse(u.ingredient.amount)?.n === u.ingredient.quantity);
  return format(total, (counted && parse(counted.ingredient.amount)?.unit) || 'piece');
}

export function toListRows(list: ListItem[], meals: Meal[]): ListRow[] {
  const bySlug = new Map(meals.map((m) => [m.id, m]));
  const rows: ListRow[] = [];

  for (const item of list) {
    const uses = Object.entries(item.sources).flatMap(([slug, quantity]) => {
      const meal = bySlug.get(slug);
      const ingredient = meal?.ingredients.find((i) => i.id === item.ingredientId);
      return meal && ingredient ? [{ meal, ingredient, quantity }] : [];
    });
    const [first] = uses;
    if (!first) continue;

    const quantity = uses.reduce((sum, u) => sum + u.quantity, 0);
    const centavos = uses.reduce((sum, u) => sum + (u.quantity * u.ingredient.centavos) / u.ingredient.quantity, 0);

    rows.push({
      ingredientId: item.ingredientId,
      checked: item.checked,
      name: first.ingredient.name,
      emoji: first.ingredient.emoji,
      amount: combine(uses),
      quantity,
      unitCentavos: centavos / quantity,
      price: Math.round(centavos / 100),
      optional: uses.every((u) => u.ingredient.optional),
      meals: uses.map((u) => u.meal.name),
    });
  }

  return rows.sort((a, b) => a.name.localeCompare(b.name));
}
