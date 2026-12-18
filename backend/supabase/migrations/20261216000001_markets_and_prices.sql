-- Step 3: markets and per-market prices.

-- Distances are worked out on the phone (a few dozen markets, and the user's location never leaves the
-- device), so plain latitude/longitude is enough; no PostGIS.
create table public.markets (
  id        integer generated always as identity primary key,
  slug      text not null unique,
  name      text not null,
  street    text,
  latitude  double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  -- 'node/123' etc., so a row can be checked against OpenStreetMap later.
  osm_ref   text unique
);

alter table public.markets enable row level security;
create policy "read" on public.markets for select to authenticated using (true);
revoke all on public.markets from anon;
grant select on public.markets to authenticated;

-- A price with no market is a city-wide reference price.
alter table public.price_reports add column market_id integer references public.markets (id) on delete cascade;
create index price_reports_market_idx on public.price_reports (market_id, ingredient_id, observed_at desc);

-- Latest approved price per ingredient at each market, ignoring anything older than 30 days.
create view public.market_prices with (security_invoker = true) as
select distinct on (market_id, ingredient_id)
  market_id,
  ingredient_id,
  price_centavos::numeric / quantity as unit_price_centavos,
  observed_at
from public.price_reports
where status = 'approved' and market_id is not null and observed_at > now() - interval '30 days'
order by market_id, ingredient_id, observed_at desc, id desc;

revoke all on public.market_prices from anon;
grant select on public.market_prices to authenticated;

-- The city price (used for recipe prices and markets without their own) is the average of the markets'
-- current prices, or the latest city-wide reference when no market has one.
create or replace view public.ingredient_reference_prices with (security_invoker = true) as
with reference as (
  select distinct on (ingredient_id)
    ingredient_id, price_centavos::numeric / quantity as unit_price_centavos, observed_at
  from public.price_reports
  where status = 'approved' and market_id is null
  order by ingredient_id, observed_at desc, id desc
),
average as (
  select ingredient_id, avg(unit_price_centavos) as unit_price_centavos, max(observed_at) as observed_at
  from public.market_prices
  group by ingredient_id
)
select
  coalesce(a.ingredient_id, r.ingredient_id) as ingredient_id,
  coalesce(a.unit_price_centavos, r.unit_price_centavos) as unit_price_centavos,
  coalesce(a.observed_at, r.observed_at) as observed_at
from reference r
full join average a on a.ingredient_id = r.ingredient_id;

-- For entering prices by hand in the SQL editor. See backend/PRICES.md.
create function public.record_price(
  p_market     text,     -- market slug, or null for a city-wide reference price
  p_ingredient text,     -- ingredient name, e.g. 'Baboy'
  p_quantity   numeric,  -- in the ingredient's unit (g, ml or pc)
  p_pesos      numeric,
  p_observed   timestamptz default now()
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_market     integer;
  v_ingredient integer;
begin
  select id into v_ingredient from public.ingredients where name = p_ingredient;
  if v_ingredient is null then raise exception 'Unknown ingredient: %', p_ingredient; end if;
  if p_market is not null then
    select id into v_market from public.markets where slug = p_market;
    if v_market is null then raise exception 'Unknown market: %', p_market; end if;
  end if;
  insert into public.price_reports (ingredient_id, market_id, price_centavos, quantity, source, status, observed_at)
  values (v_ingredient, v_market, round(p_pesos * 100), p_quantity, 'admin', 'approved', p_observed);
end;
$$;

revoke execute on function public.record_price(text, text, numeric, numeric, timestamptz)
  from public, anon, authenticated;

-- Quezon City markets. Names and locations © OpenStreetMap contributors (ODbL).
insert into public.markets (slug, name, street, latitude, longitude, osm_ref) values
  ('project-6-cooperative-market', 'Project 6 Cooperative Market', null, 14.663000, 121.036606, 'node/255049908'),
  ('cloverleaf-market', 'Cloverleaf Market', null, 14.656980, 121.002863, 'node/255057790'),
  ('novaliches-plaza-wet-and-dry-market', 'Novaliches Plaza Wet and Dry Market', null, 14.723105, 121.040310, 'node/255070233'),
  ('bonifacio-market', 'Bonifacio Market', null, 14.701030, 121.035253, 'node/591569227'),
  ('bagong-pagasa-wet-market', 'Bagong Pagasa Wet Market', null, 14.661145, 121.034385, 'node/2498985139'),
  ('regalado-wet-dry-market', 'Regalado Wet & Dry Market', null, 14.703552, 121.068891, 'node/4072737690'),
  ('superpalengke', 'Superpalengke', 'Grants Street', 14.672043, 121.019917, 'node/8592812326'),
  ('susano-market', 'Susano Market', 'Susano Road', 14.722075, 121.039658, 'node/10270520777'),
  ('talipapa-ng-krus-na-ligas', 'Talipapa ng Krus na Ligas', null, 14.646920, 121.061953, 'node/11534041656'),
  ('mini-palengke-south-triangle', 'Mini Palengke - South Triangle', null, 14.636299, 121.037775, 'node/12047890199'),
  ('farmers-market', 'Farmers'' Market', null, 14.619267, 121.052378, 'way/4987029'),
  ('commonwealth-wet-market', 'Commonwealth Wet Market', null, 14.695261, 121.086509, 'way/25735158'),
  ('munoz-market', 'Muñoz Market', 'EDSA', 14.656996, 121.019953, 'way/30543861'),
  ('galas-public-market', 'Galas Public Market', null, 14.612647, 121.009646, 'way/32596952'),
  ('tandang-sora-market', 'Tandang Sora Market', null, 14.675908, 121.043298, 'way/52500675'),
  ('suki-market', 'Suki Market', 'Kanlaon Street', 14.623107, 120.999517, 'way/82698659'),
  ('up-wet-dry-market', 'UP Wet & Dry Market', null, 14.654261, 121.052835, 'way/83145380'),
  ('visayas-avenue-wet-dry-market', 'Visayas Avenue Wet & Dry Market', 'Visayas Avenue', 14.675607, 121.043121, 'way/98981199'),
  ('new-arayat-market', 'New Arayat Market', null, 14.618795, 121.050090, 'way/99716167'),
  ('congressman-calalay-public-market', 'Congressman Calalay Public Market', null, 14.639363, 121.015179, 'way/148401081'),
  ('litex-market', 'Litex Market', 'Commonwealth Avenue', 14.700222, 121.087556, 'way/242949723'),
  ('san-jose-public-market', 'San Jose Public Market', 'Mayon Street', 14.632044, 120.994895, 'way/288171194'),
  ('sabina-market', 'Sabina Market', 'Quirino Highway', 14.686201, 121.023993, 'way/333220884'),
  ('bagbag-wet-dry-market', 'Bagbag Wet & Dry Market', 'Armando Road', 14.697325, 121.030332, 'way/358717205'),
  ('molave-garden-wet-market', 'Molave Garden Wet Market', 'Molave Street', 14.629038, 121.064487, 'way/414818141'),
  ('roxas-public-market', 'Roxas Public Market', null, 14.628973, 121.019434, 'way/485980078'),
  ('santa-lucia-market', 'Santa Lucia Market', 'A. Mabini Street', 14.705994, 121.053184, 'way/592263566'),
  ('bryan-market', 'Bryan Market', 'Quirino Highway', 14.723890, 121.041640, 'way/794242208'),
  ('tatalon-public-market', 'Tatalon Public Market', null, 14.623462, 121.012561, 'way/797218734'),
  ('jville-community-cooperative-market', 'JVille Community Cooperative Market', null, 14.701831, 121.113262, 'way/797223763'),
  ('a-bonifacio-market', 'A. Bonifacio Market', 'Andres Bonifacio Avenue', 14.636381, 120.993512, 'way/946666835'),
  ('krus-na-ligas-wet-market', 'Krus na Ligas Wet Market', null, 14.644334, 121.063468, 'way/1241370731'),
  ('don-antonio-wet-and-dry-market', 'Don Antonio Wet and Dry Market', null, 14.677139, 121.083382, 'way/1263347219'),
  ('star-market', 'Star Market', 'Quirino Highway', 14.724699, 121.041074, 'relation/12697946'),
  ('c-i-market', 'C.I. Market', 'Quirino Highway', 14.725033, 121.041045, 'relation/12697947'),
  ('aurora-market', 'Aurora Market', 'Aurora Boulevard', 14.629782, 121.071050, 'relation/14775624'),
  ('the-project-4-market', 'The Project 4 Market', 'P. Tuazon Boulevard', 14.622235, 121.067565, 'relation/16999172');
