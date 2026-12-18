-- Step 2: saved meals, the weekly plan and the shopping list.
-- Meals are referenced by slug, the id the app uses.

create table public.saved_meals (
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  meal_slug  text not null references public.meals (slug) on update cascade on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, meal_slug)
);

create table public.meal_plan (
  user_id   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  plan_date date not null,
  slot      text not null check (slot in ('Breakfast', 'Lunch', 'Dinner')),
  meal_slug text not null references public.meals (slug) on update cascade on delete cascade,
  primary key (user_id, plan_date, slot)
);

-- One row per ingredient on a user's list.
create table public.list_items (
  user_id       uuid    not null default auth.uid() references public.profiles (id) on delete cascade,
  ingredient_id integer not null references public.ingredients (id),
  checked       boolean not null default false,
  created_at    timestamptz not null default now(),
  primary key (user_id, ingredient_id)
);

-- Which recipes asked for it, and how much (in the ingredient's base unit). The list shows the sum.
create table public.list_item_sources (
  user_id       uuid    not null default auth.uid(),
  ingredient_id integer not null,
  meal_slug     text    not null references public.meals (slug) on update cascade on delete cascade,
  quantity      numeric not null check (quantity > 0),
  primary key (user_id, ingredient_id, meal_slug),
  foreign key (user_id, ingredient_id) references public.list_items (user_id, ingredient_id) on delete cascade
);

alter table public.saved_meals       enable row level security;
alter table public.meal_plan         enable row level security;
alter table public.list_items        enable row level security;
alter table public.list_item_sources enable row level security;

create policy "own rows" on public.saved_meals for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on public.meal_plan for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on public.list_items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on public.list_item_sources for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Signed-out requests must fail loudly. With only row-level security they would "succeed" while reading
-- or changing nothing, and the app would take that to mean the list is empty or the change was saved.
revoke all on public.saved_meals, public.meal_plan, public.list_items, public.list_item_sources from anon;

grant select, insert, update, delete
  on public.saved_meals, public.meal_plan, public.list_items, public.list_item_sources
  to authenticated;

-- Adds a recipe's ingredients in one transaction. Safe to repeat: a recipe already on the list changes
-- nothing. An item that gains a new quantity is unchecked, because there is more of it to buy.
create function public.add_meal_to_list(p_slug text) returns void
language sql security invoker set search_path = '' as $$
  insert into public.list_items (user_id, ingredient_id)
  select auth.uid(), mi.ingredient_id
  from public.meals m
  join public.meal_ingredients mi on mi.meal_id = m.id
  where m.slug = p_slug
    and not exists (
      select 1 from public.list_item_sources s
      where s.user_id = auth.uid() and s.ingredient_id = mi.ingredient_id and s.meal_slug = p_slug
    )
  on conflict (user_id, ingredient_id) do update set checked = false;

  insert into public.list_item_sources (user_id, ingredient_id, meal_slug, quantity)
  select auth.uid(), mi.ingredient_id, m.slug, mi.quantity
  from public.meals m
  join public.meal_ingredients mi on mi.meal_id = m.id
  where m.slug = p_slug
  on conflict do nothing;
$$;

revoke execute on function public.add_meal_to_list(text) from public, anon;
grant execute on function public.add_meal_to_list(text) to authenticated;

-- The app needs each recipe line's ingredient and numeric quantity to combine them on the list.
-- Columns are unchanged; only the objects inside `ingredients` gain keys.
create or replace view public.meal_ingredient_costs with (security_invoker = true) as
select
  mi.meal_id,
  mi.ingredient_id,
  mi.position,
  mi.quantity,
  mi.display_amount,
  mi.optional,
  i.name,
  i.emoji,
  round(mi.quantity * coalesce(p.unit_price_centavos, 0))::integer as cost_centavos,
  i.base_unit
from public.meal_ingredients mi
join public.ingredients i on i.id = mi.ingredient_id
left join public.ingredient_reference_prices p on p.ingredient_id = mi.ingredient_id;

create or replace view public.meal_catalog with (security_invoker = true) as
select
  m.id,
  m.slug,
  m.name,
  m.subtitle,
  m.blurb,
  m.image_path,
  m.minutes,
  m.calories,
  m.servings,
  m.tag,
  coalesce((
    select round(sum(c.cost_centavos)::numeric / m.servings)::integer
    from public.meal_ingredient_costs c
    where c.meal_id = m.id and not c.optional
  ), 0) as price_centavos,
  coalesce((
    select array_agg(mc.category order by mc.category)
    from public.meal_categories mc
    where mc.meal_id = m.id
  ), '{}') as categories,
  coalesce((
    select array_agg(distinct a.name order by a.name)
    from public.meal_ingredients mi
    join public.ingredient_allergens ia on ia.ingredient_id = mi.ingredient_id
    join public.allergens a on a.id = ia.allergen_id
    where mi.meal_id = m.id
  ), '{}') as allergens,
  coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', c.ingredient_id,
        'name', c.name,
        'amount', c.display_amount,
        'quantity', c.quantity,
        'unit', c.base_unit,
        'price_centavos', c.cost_centavos,
        'emoji', c.emoji,
        'optional', c.optional
      ) order by c.position
    )
    from public.meal_ingredient_costs c
    where c.meal_id = m.id
  ), '[]'::jsonb) as ingredients,
  coalesce((
    select array_agg(s.body order by s.position)
    from public.meal_steps s
    where s.meal_id = m.id
  ), '{}') as steps
from public.meals m;
