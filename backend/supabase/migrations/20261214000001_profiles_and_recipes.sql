-- Step 1: accounts, profiles and the recipe catalogue.
-- Later steps add saved meals, plans and lists (2), markets (3) and user price reports (4).

-- ---------------------------------------------------------------------------
-- Users
-- ---------------------------------------------------------------------------

create table public.allergens (
  id   smallint generated always as identity primary key,
  name text not null unique
);

create table public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  name            text not null default '',
  city            text,
  budget_centavos integer not null default 10000 check (budget_centavos >= 0),
  max_minutes     integer not null default 60 check (max_minutes > 0),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.user_allergens (
  user_id     uuid     not null references public.profiles (id) on delete cascade,
  allergen_id smallint not null references public.allergens (id) on delete cascade,
  primary key (user_id, allergen_id)
);

create function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Every new auth user gets a profile; the sign-up form passes the name as user metadata.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Recipes
-- ---------------------------------------------------------------------------

create table public.ingredients (
  id           integer generated always as identity primary key,
  name         text not null unique,
  english_name text,
  emoji        text not null default '',
  base_unit    text not null check (base_unit in ('g', 'ml', 'pc'))
);

create table public.ingredient_allergens (
  ingredient_id integer  not null references public.ingredients (id) on delete cascade,
  allergen_id   smallint not null references public.allergens (id) on delete cascade,
  primary key (ingredient_id, allergen_id)
);

create table public.meals (
  id         integer generated always as identity primary key,
  slug       text not null unique,
  name       text not null,
  subtitle   text not null default '',
  blurb      text not null default '',
  image_path text,
  minutes    integer not null check (minutes > 0),
  calories   integer not null check (calories >= 0),
  servings   integer not null default 2 check (servings > 0),
  tag        text not null default ''
);

create table public.meal_categories (
  meal_id  integer not null references public.meals (id) on delete cascade,
  category text    not null check (category in ('Breakfast', 'Lunch', 'Dinner')),
  primary key (meal_id, category)
);

create table public.meal_steps (
  meal_id  integer not null references public.meals (id) on delete cascade,
  position integer not null,
  body     text    not null,
  primary key (meal_id, position)
);

create table public.meal_ingredients (
  meal_id        integer not null references public.meals (id) on delete cascade,
  ingredient_id  integer not null references public.ingredients (id),
  position       integer not null,
  -- Amount in the ingredient's base unit (g, ml or pc); this is what gets priced and summed.
  quantity       numeric not null check (quantity > 0),
  -- What the recipe card shows, e.g. '250 g' or '1 bunch'.
  display_amount text    not null,
  -- "If using" ingredients: left out of the price, still counted for allergens.
  optional       boolean not null default false,
  primary key (meal_id, ingredient_id)
);

-- ---------------------------------------------------------------------------
-- Prices (history; never overwritten). Step 3 adds market_id.
-- ---------------------------------------------------------------------------

create table public.price_reports (
  id             bigint generated always as identity primary key,
  ingredient_id  integer not null references public.ingredients (id),
  price_centavos integer not null check (price_centavos >= 0),
  -- Price is for this much of the ingredient, in its base unit.
  quantity       numeric not null check (quantity > 0),
  source         text    not null default 'admin',
  reported_by    uuid references public.profiles (id) on delete set null,
  observed_at    timestamptz not null default now(),
  status         text    not null default 'pending' check (status in ('pending', 'approved', 'rejected'))
);

create index price_reports_latest_idx on public.price_reports (ingredient_id, observed_at desc);

-- Latest approved price per ingredient, as centavos per base unit.
create view public.ingredient_reference_prices with (security_invoker = true) as
select distinct on (ingredient_id)
  ingredient_id,
  price_centavos::numeric / quantity as unit_price_centavos,
  observed_at
from public.price_reports
where status = 'approved'
order by ingredient_id, observed_at desc, id desc;

create view public.meal_ingredient_costs with (security_invoker = true) as
select
  mi.meal_id,
  mi.ingredient_id,
  mi.position,
  mi.quantity,
  mi.display_amount,
  mi.optional,
  i.name,
  i.emoji,
  round(mi.quantity * coalesce(p.unit_price_centavos, 0))::integer as cost_centavos
from public.meal_ingredients mi
join public.ingredients i on i.id = mi.ingredient_id
left join public.ingredient_reference_prices p on p.ingredient_id = mi.ingredient_id;

-- One row per meal in the shape the app renders. Price is per serving and always calculated;
-- allergens always come from the ingredients.
create view public.meal_catalog with (security_invoker = true) as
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
        'name', c.name,
        'amount', c.display_amount,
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

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.profiles             enable row level security;
alter table public.user_allergens       enable row level security;
alter table public.allergens            enable row level security;
alter table public.ingredients          enable row level security;
alter table public.ingredient_allergens enable row level security;
alter table public.meals                enable row level security;
alter table public.meal_categories      enable row level security;
alter table public.meal_steps           enable row level security;
alter table public.meal_ingredients     enable row level security;
alter table public.price_reports        enable row level security;

-- Own rows only.
create policy "own profile: read"   on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "own profile: update" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "own allergens: read"   on public.user_allergens for select to authenticated using (user_id = (select auth.uid()));
create policy "own allergens: add"    on public.user_allergens for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own allergens: remove" on public.user_allergens for delete to authenticated using (user_id = (select auth.uid()));

-- Public, read-only reference data (signed-in users only: the app has no logged-out browsing).
create policy "read" on public.allergens            for select to authenticated using (true);
create policy "read" on public.ingredients          for select to authenticated using (true);
create policy "read" on public.ingredient_allergens for select to authenticated using (true);
create policy "read" on public.meals                for select to authenticated using (true);
create policy "read" on public.meal_categories      for select to authenticated using (true);
create policy "read" on public.meal_steps           for select to authenticated using (true);
create policy "read" on public.meal_ingredients     for select to authenticated using (true);

-- Only approved prices are visible; submitting reports opens in step 4.
create policy "read approved" on public.price_reports for select to authenticated using (status = 'approved');

-- ---------------------------------------------------------------------------
-- Meal photos (public bucket; the app also ships bundled fallbacks)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('meal-images', 'meal-images', true)
on conflict (id) do nothing;
