#!/usr/bin/env python3
"""Adds the markets and groceries of whole provinces, from OpenStreetMap.

    python3 -I backend/scripts/import-places.py 20261218000001_provinces_around_manila Rizal Cavite Laguna Bulacan

Writes backend/supabase/migrations/<name>.sql and adds the provinces' cities to
frontend/src/data/places.json. Set OSM_CACHE to a folder to keep the downloads. Re-running for a
migration that is already applied changes nothing in the database; use a new name.

Each place is labelled with the nearest town centre in its province. OpenStreetMap has no usable town
outlines for many provinces, so a place near a town border can carry the neighbouring town's name.
"""
import glob
import json
import math
import os
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MIGRATIONS = os.path.join(ROOT, 'backend/supabase/migrations')
PLACES = os.path.join(ROOT, 'frontend/src/data/places.json')

# The province outline is reliable; the town points and the shops are whatever lies inside it.
QUERY = ('[out:json][timeout:250];rel["name"="{}"]["boundary"="administrative"]["admin_level"="4"];map_to_area->.p;'
         'node(area.p)["place"~"^(city|town|municipality)$"];out;(nwr["amenity"="marketplace"]["name"](area.p);'
         'nwr["shop"~"^(supermarket|grocery|greengrocer)$"]["name"](area.p););out center tags;')

# Big cities that OpenStreetMap leaves outside their province's outline, so they are fetched on their own.
# Each has a search box (south, west, north, east), because other cities share some of these names.
INDEPENDENT = {'Benguet': [('Baguio', '16,120,17,121')], 'Pampanga': [('Angeles', '14.5,120,15.5,121')],
               'Zambales': [('Olongapo', '14.5,119.8,15.2,120.6')], 'Quezon': [('Lucena', '13.5,121,14.5,122')],
               'Camarines Sur': [('Naga', '13,122.5,14.5,124')], 'Palawan': [('Puerto Princesa', '9,118,10.5,119.5')]}
CITY = ('[out:json][timeout:200][bbox:{1}];node["place"~"^(city|town)$"]["name"~"^{0}( City)?$"];out;'
        'rel["name"~"^(City of )?{0}( City)?$"]["boundary"="administrative"];map_to_area->.a;'
        '(nwr["amenity"="marketplace"]["name"](area.a);nwr["shop"~"^(supermarket|grocery|greengrocer)$"]["name"](area.a););'
        'out center tags;')

# Sari-sari stores and businesses tagged as supermarkets by mistake.
SKIP = re.compile(r'sari[- `]*sar|pizza|dunkin|battery|gasul|\blpg\b|poultry supply|merchandise', re.I)

MARKET = re.compile(r'market|palengke|talipapa|pamilihan', re.I)
WET = re.compile(r'palengke|talipapa|pamilihan|wet (and|&)? ?(dry )?market', re.I)
NOT_FOOD = re.compile(r'flea|night|saturday|sunday|weekend|flower|seafood|fish|hyper|superstore|ruins|mart\b|'
                      r'minimarket|fiesta|meet|music|fashion|gift|fruits', re.I)
GENERIC = re.compile(r'^(talipapa|public market|wet (and|&|and)? ?dry market|wet ?and ?dry|wet market|dry market|'
                     r'grocery|grocery store|store|supermarket|mini ?mart|sari[- ]sari( store)?|vegetables?|'
                     r'fruits?( stand)?)$', re.I)


def quote(text):
    return "'" + text.replace("'", "''") + "'" if text else 'null'


def slugify(text):
    plain = unicodedata.normalize('NFKD', text).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', plain).strip('-') or 'store'


def download(name, query):
    cache = os.environ.get('OSM_CACHE')
    path = cache and os.path.join(cache, name + '.json')
    if path and os.path.exists(path):
        with open(path) as f:
            return json.load(f)
    data = urllib.parse.urlencode({'data': query}).encode()
    request = urllib.request.Request('https://overpass-api.de/api/interpreter', data,
                                     {'User-Agent': 'market-seed-script/1.0'})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(request, timeout=260) as response:
                result = json.load(response)
            break
        except OSError:
            if attempt == 3:
                raise
            time.sleep(45)
    if path:
        with open(path, 'w') as f:
            json.dump(result, f)
    return result


def read(province):
    """(town centres, shops and markets) inside a province."""
    elements = download(province, QUERY.format(province))['elements']
    for city, box in INDEPENDENT.get(province, []):
        own = download(city, CITY.format(city, box))['elements']
        if not any('place' in e.get('tags', {}) for e in own):
            sys.exit(f'No town centre found for {city}.')
        for e in own:
            if 'place' in e.get('tags', {}):
                e['tags']['name'] = city
        elements = elements + own
    towns = [e for e in elements if 'place' in e.get('tags', {}) and 'name' in e['tags']]
    found = [e for e in elements if 'shop' in e.get('tags', {}) or e.get('tags', {}).get('amenity') == 'marketplace']
    return towns, found


def nearest(towns, point):
    squash = math.cos(math.radians(point['lat']))
    return min(towns, key=lambda t: (t['lat'] - point['lat']) ** 2 + ((t['lon'] - point['lon']) * squash) ** 2)


def main(name, provinces):
    target = os.path.join(MIGRATIONS, name + '.sql')
    earlier = ''
    for path in sorted(glob.glob(os.path.join(MIGRATIONS, '*.sql'))):
        if path != target:
            with open(path) as f:
                earlier += f.read()
    refs = set(re.findall(r"'((?:node|way|relation)/\d+)'", earlier))
    slugs = set(re.findall(r"^  \('([a-z0-9-]+)',", earlier, re.M))
    first_province_import = 'add column province' not in earlier

    with open(PLACES) as f:
        places = json.load(f)

    rows = []
    for province in provinces:
        towns, found = read(province)
        if not towns:
            sys.exit(f'No towns found for {province}; check the spelling.')
        entries = {}
        for town in towns:
            entries.setdefault(town['tags']['name'], {'name': town['tags']['name'], 'latitude': round(town['lat'], 4),
                                                      'longitude': round(town['lon'], 4)})
        for element in found:
            tags = element['tags']
            title = tags['name'].strip()
            ref = f"{element['type']}/{element['id']}"
            if ref in refs or GENERIC.match(title) or SKIP.search(title):
                continue
            if 'shop' not in tags and (not MARKET.search(title) or NOT_FOOD.search(title)):
                continue
            refs.add(ref)
            point = element.get('center', element)
            city = nearest(towns, point)['tags']['name']
            branch = tags.get('branch', '').strip()
            if branch and branch.lower() not in title.lower():
                title = f'{title} – {branch}'
            kind = 'wet_market' if 'shop' not in tags or WET.search(title) else 'grocery'
            slug = slugify(title)
            if slug in slugs:
                slug = f'{slug}-{slugify(city)}'
            if slug in slugs:
                slug = f"{slug}-{element['id']}"
            slugs.add(slug)
            rows.append(f"  ({quote(slug)}, {quote(title)}, {quote(tags.get('addr:street', ''))}, "
                        f"{point['lat']:.6f}, {point['lon']:.6f}, {quote(ref)}, {quote(city)}, "
                        f"{quote(province)}, '{kind}')")
        places[province] = sorted(entries.values(), key=lambda e: e['name'])
        print(f'{province}: {len(entries)} cities and towns')

    sql = f"-- Markets and groceries in {', '.join(provinces)}.\n\n"
    if first_province_import:
        sql += """alter table public.markets add column province text not null default 'Metro Manila';
alter table public.markets alter column province drop default;

-- The shared price still follows Metro Manila wet markets only, so prices from other provinces don't
-- move it. A price reported at a provincial market applies to that market.
create or replace view public.ingredient_reference_prices with (security_invoker = true) as
with reference as (
  select distinct on (ingredient_id)
    ingredient_id, price_centavos::numeric / quantity as unit_price_centavos, observed_at
  from public.price_reports
  where status = 'approved' and market_id is null
  order by ingredient_id, observed_at desc, id desc
),
average as (
  select p.ingredient_id, avg(p.unit_price_centavos) as unit_price_centavos, max(p.observed_at) as observed_at
  from public.market_prices p
  join public.markets m on m.id = p.market_id and m.kind = 'wet_market' and m.province = 'Metro Manila'
  group by p.ingredient_id
)
select
  coalesce(a.ingredient_id, r.ingredient_id) as ingredient_id,
  coalesce(a.unit_price_centavos, r.unit_price_centavos) as unit_price_centavos,
  coalesce(a.observed_at, r.observed_at) as observed_at
from reference r
full join average a on a.ingredient_id = r.ingredient_id;

"""
    sql += ('-- Names and locations © OpenStreetMap contributors (ODbL).\n'
            'insert into public.markets (slug, name, street, latitude, longitude, osm_ref, city, province, kind) values\n'
            + ',\n'.join(rows) + ';\n')
    with open(target, 'w') as f:
        f.write(sql)
    with open(PLACES, 'w') as f:
        json.dump(places, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print(f'{len(rows)} places, {sum(chr(39) + "wet_market" + chr(39) in r for r in rows)} of them wet markets')


if __name__ == '__main__':
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2:])
