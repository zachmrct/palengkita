-- Seed data: the 7 sample meals from the original UI, with ingredient prices as the single source of truth.
-- Meal prices are calculated from these (see the meal_catalog view), so they no longer need to be typed in.
-- Prices are placeholder city-wide reference prices (Quezon City); replace with real, dated reports.

insert into public.allergens (name) values ('Pork'), ('Shellfish'), ('Egg'), ('Soy');

-- name, emoji, base unit
insert into public.ingredients (name, english_name, emoji, base_unit) values
  ('Baboy',          'Pork',            '🥩', 'g'),
  ('Manok',          'Chicken',         '🍗', 'g'),
  ('Kangkong',       'Water spinach',   '🥬', 'pc'),   -- 1 pc = 1 bunch
  ('Labanos',        'Radish',          '🥕', 'pc'),
  ('Kamatis',        'Tomato',          '🍅', 'pc'),
  ('Sitaw',          'String beans',    '🫛', 'pc'),   -- 1 pc = 1 bundle
  ('Sampalok mix',   'Tamarind mix',    '🌿', 'pc'),   -- 1 pc = 1 sachet
  ('Sibuyas',        'Onion',           '🧅', 'pc'),
  ('Siling haba',    'Long green chili','🌶️', 'pc'),
  ('Bawang',         'Garlic',          '🧄', 'pc'),   -- 1 pc = 1 head
  ('Toyo',           'Soy sauce',       '🍶', 'ml'),
  ('Suka',           'Vinegar',         '🍶', 'ml'),
  ('Laurel',         'Bay leaf',        '🌿', 'pc'),
  ('Paminta',        'Black pepper',    '🧂', 'g'),
  ('Talong',         'Eggplant',        '🍆', 'pc'),
  ('Kalabasa',       'Squash',          '🎃', 'g'),
  ('Bagoong',        'Shrimp paste',    '🦐', 'ml'),
  ('Papayang hilaw', 'Green papaya',    '🥒', 'pc'),
  ('Malunggay',      'Moringa leaves',  '🌿', 'pc'),   -- 1 pc = 1 bunch
  ('Luya',           'Ginger',          '🫚', 'pc'),   -- 1 pc = 1 thumb
  ('Monggo',         'Mung beans',      '🫘', 'g'),
  ('Chicharon',      'Pork crackling',  '🐖', 'g'),
  ('Itlog',          'Egg',             '🥚', 'pc'),
  ('Mantika',        'Cooking oil',     '🫙', 'ml'),
  ('Asin',           'Salt',            '🧂', 'g'),
  ('Gata',           'Coconut milk',    '🥥', 'ml'),
  ('Hipon',          'Shrimp',          '🦐', 'g');

-- Allergens come from ingredients only.
insert into public.ingredient_allergens (ingredient_id, allergen_id)
select i.id, a.id
from (values
  ('Baboy', 'Pork'), ('Chicharon', 'Pork'), ('Toyo', 'Soy'),
  ('Bagoong', 'Shellfish'), ('Hipon', 'Shellfish'), ('Itlog', 'Egg')
) as v (ingredient, allergen)
join public.ingredients i on i.name = v.ingredient
join public.allergens   a on a.name = v.allergen;

-- Reference prices: "<quantity in base unit> costs <pesos>".
insert into public.price_reports (ingredient_id, price_centavos, quantity, source, status)
select i.id, v.pesos * 100, v.quantity, 'seed', 'approved'
from (values
  ('Baboy', 250, 95), ('Manok', 300, 85), ('Kangkong', 1, 15), ('Labanos', 1, 20),
  ('Kamatis', 2, 15), ('Sitaw', 1, 15), ('Sampalok mix', 1, 10), ('Sibuyas', 1, 10),
  ('Siling haba', 1, 5), ('Bawang', 1, 10), ('Toyo', 45, 10), ('Suka', 45, 5),
  ('Laurel', 2, 5), ('Paminta', 2, 5), ('Talong', 2, 20), ('Kalabasa', 200, 20),
  ('Bagoong', 15, 10), ('Papayang hilaw', 0.5, 20), ('Malunggay', 1, 10), ('Luya', 1, 10),
  ('Monggo', 200, 35), ('Chicharon', 30, 20), ('Itlog', 2, 20), ('Mantika', 30, 5),
  ('Asin', 1, 2), ('Gata', 240, 35), ('Hipon', 100, 25)
) as v (ingredient, quantity, pesos)
join public.ingredients i on i.name = v.ingredient;

insert into public.meals (slug, name, subtitle, blurb, image_path, minutes, calories, servings, tag) values
  ('sinigang', 'Sinigang na Baboy', 'Asim-kilig, just like home.',
   'Tangy and savory. Tender pork in a tamarind broth with kangkong, labanos and sitaw.',
   'dish-sinigang.png', 45, 320, 2, 'Comfort food'),
  ('adobo', 'Chicken Adobo', 'A classic that never gets old.',
   'Salty, tangy and a little sweet. Chicken braised in toyo, suka, garlic and bay leaf.',
   'dish-adobo.png', 35, 380, 2, 'Pinoy favorite'),
  ('pinakbet', 'Pinakbet', 'A little harvest in every bite.',
   'Savory with a hint of bitter. Kalabasa, sitaw and talong in bagoong.',
   'dish-pinakbet.png', 25, 210, 2, 'Veggie goodness'),
  ('tinola', 'Tinolang Manok', 'Warm, nourishing, and familiar.',
   'Light, gingery and comforting. Chicken, green papaya and malunggay in clear broth.',
   'dish-tinola.png', 30, 260, 2, 'Light & nourishing'),
  ('monggo', 'Ginisang Monggo', 'Friday favorite, any day.',
   'Earthy, savory and hearty. Sautéed monggo with garlic, tomato and malunggay.',
   'dish-monggo.png', 40, 250, 2, 'Budget-friendly'),
  ('torta', 'Tortang Talong', 'Simple ingredients, big sarap.',
   'Smoky and savory. Grilled talong dipped in egg and pan-fried until golden.',
   'dish-torta.png', 20, 220, 2, 'Quick & easy'),
  ('ginataan', 'Ginataang Kalabasa', 'Creamy, cozy, coconut goodness.',
   'Creamy, mildly sweet and rich. Kalabasa and sitaw simmered in gata with hipon.',
   'dish-ginataan.png', 25, 290, 2, 'Lutong bahay');

insert into public.meal_categories (meal_id, category)
select m.id, c
from public.meals m
cross join lateral unnest(
  case m.slug when 'torta' then array['Breakfast', 'Lunch', 'Dinner'] else array['Lunch', 'Dinner'] end
) as c;

-- meal, position, ingredient, quantity (base unit), shown amount, optional
insert into public.meal_ingredients (meal_id, ingredient_id, position, quantity, display_amount, optional)
select m.id, i.id, v.position, v.quantity, v.display, v.optional
from (values
  ('sinigang', 1, 'Baboy',        250,  '250 g',     false),
  ('sinigang', 2, 'Kangkong',     1,    '1 bunch',   false),
  ('sinigang', 3, 'Labanos',      1,    '1 piece',   false),
  ('sinigang', 4, 'Kamatis',      2,    '2 pieces',  false),
  ('sinigang', 5, 'Sibuyas',      1,    '1 piece',   false),
  ('sinigang', 6, 'Sitaw',        1,    '1 bundle',  false),
  ('sinigang', 7, 'Sampalok mix', 1,    '1 sachet',  false),
  ('sinigang', 8, 'Siling haba',  1,    '1 piece',   false),

  ('adobo', 1, 'Manok',   300, '300 g',    false),
  ('adobo', 2, 'Bawang',  1,   '1 head',   false),
  ('adobo', 3, 'Toyo',    45,  '3 tbsp',   false),
  ('adobo', 4, 'Suka',    45,  '3 tbsp',   false),
  ('adobo', 5, 'Laurel',  2,   '2 leaves', false),
  ('adobo', 6, 'Paminta', 2,   '1 tsp',    false),

  ('pinakbet', 1, 'Talong',   2,    '2 pieces', false),
  ('pinakbet', 2, 'Kamatis',  2,    '2 pieces', false),
  ('pinakbet', 3, 'Sibuyas',  1,    '1 piece',  false),
  ('pinakbet', 4, 'Bawang',   0.25, '2 cloves', false),
  ('pinakbet', 5, 'Kalabasa', 200,  '200 g',    false),
  ('pinakbet', 6, 'Sitaw',    1,    '1 bundle', false),
  ('pinakbet', 7, 'Bagoong',  15,   '1 tbsp',   false),
  ('pinakbet', 8, 'Baboy',    100,  '100 g',    true),

  ('tinola', 1, 'Manok',          300,  '300 g',    false),
  ('tinola', 2, 'Papayang hilaw', 0.5,  '½ piece',  false),
  ('tinola', 3, 'Malunggay',      1,    '1 bunch',  false),
  ('tinola', 4, 'Luya',           1,    '1 thumb',  false),
  ('tinola', 5, 'Bawang',         0.25, '2 cloves', false),
  ('tinola', 6, 'Sibuyas',        1,    '1 piece',  false),

  ('monggo', 1, 'Monggo',    200,  '1 cup',    false),
  ('monggo', 2, 'Kamatis',   2,    '2 pieces', false),
  ('monggo', 3, 'Sibuyas',   1,    '1 piece',  false),
  ('monggo', 4, 'Bawang',    0.25, '2 cloves', false),
  ('monggo', 5, 'Malunggay', 1,    '1 bunch',  false),
  ('monggo', 6, 'Chicharon', 30,   '30 g',     true),

  ('torta', 1, 'Talong',  2,  '2 pieces', false),
  ('torta', 2, 'Itlog',   2,  '2 pieces', false),
  ('torta', 3, 'Mantika', 30, '2 tbsp',   false),
  ('torta', 4, 'Asin',    1,  'a pinch',  false),

  ('ginataan', 1, 'Kalabasa', 300,  '300 g',    false),
  ('ginataan', 2, 'Sitaw',    1,    '1 bundle', false),
  ('ginataan', 3, 'Gata',     240,  '1 cup',    false),
  ('ginataan', 4, 'Hipon',    100,  '100 g',    false),
  ('ginataan', 5, 'Bawang',   0.25, '2 cloves', false),
  ('ginataan', 6, 'Sibuyas',  1,    '1 piece',  false)
) as v (meal, position, ingredient, quantity, display, optional)
join public.meals m       on m.slug = v.meal
join public.ingredients i on i.name = v.ingredient;

insert into public.meal_steps (meal_id, position, body)
select m.id, v.position, v.body
from (values
  ('sinigang', 1, 'Simmer pork with tomatoes and onion in water until tender.'),
  ('sinigang', 2, 'Stir in tamarind mix, radish and string beans. Simmer until just cooked.'),
  ('sinigang', 3, 'Add kangkong and green chili. Season to taste and serve hot.'),
  ('adobo', 1, 'Marinate chicken in soy sauce and garlic for 10 minutes.'),
  ('adobo', 2, 'Sear chicken, then add vinegar, bay leaves, pepper and a little water.'),
  ('adobo', 3, 'Cover and simmer until cooked. Reduce the sauce and serve.'),
  ('pinakbet', 1, 'Sauté garlic, onion and tomato. Add a small amount of shrimp paste.'),
  ('pinakbet', 2, 'Add squash and a little water, cover and simmer.'),
  ('pinakbet', 3, 'Add remaining vegetables and pork, if using. Cook until tender.'),
  ('tinola', 1, 'Sauté garlic, onion and ginger. Add chicken and lightly brown.'),
  ('tinola', 2, 'Pour in water and simmer until chicken is fully cooked.'),
  ('tinola', 3, 'Add green papaya. When tender, add malunggay and season to taste.'),
  ('monggo', 1, 'Boil mung beans until tender.'),
  ('monggo', 2, 'Sauté garlic, onion and tomatoes. Add beans and their cooking liquid.'),
  ('monggo', 3, 'Add greens and chicharon, if using, then simmer and season.'),
  ('torta', 1, 'Grill eggplants until soft. Peel, keeping the stems intact.'),
  ('torta', 2, 'Flatten and dip each eggplant in beaten, seasoned eggs.'),
  ('torta', 3, 'Pan-fry on both sides until golden and fully cooked.'),
  ('ginataan', 1, 'Sauté garlic and onion, then add shrimp.'),
  ('ginataan', 2, 'Add coconut milk and squash. Simmer gently.'),
  ('ginataan', 3, 'Add string beans and cook until tender. Season and serve.')
) as v (meal, position, body)
join public.meals m on m.slug = v.meal;
