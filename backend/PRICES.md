# Recording market prices

Run these in the Supabase dashboard's SQL editor. Only the project owner can record prices directly; the app can only send reports for review (below).

```sql
-- market slug, ingredient, quantity (in the ingredient's unit), pesos paid for that quantity
select public.record_price('commonwealth-wet-market', 'Baboy', 1000, 380);
select public.record_price('commonwealth-wet-market', 'Itlog', 12, 108);

-- a price seen on an earlier date
select public.record_price('galas-public-market', 'Manok', 1000, 210, '2026-12-10');

-- city-wide reference (used when no market has a current price)
select public.record_price(null, 'Baboy', 1000, 390);
```

The shared price is the average of **Metro Manila wet markets** only; prices at groceries and in other provinces affect just that place.

Record only prices you have actually seen or can cite. Market prices older than 30 days are ignored.

To look up names and units:

```sql
-- wet markets and grocery stores; narrow it by city or name
select slug, name, kind from public.markets where city = 'Marikina'  -- or province = 'Rizal' order by name;
select name, english_name, base_unit from public.ingredients order by name;
```

To remove a mistake, set it to `rejected`:

```sql
update public.price_reports set status = 'rejected' where id = 123;
```

## Approving user reports

Prices sent from the app (Markets tab, tag icon) arrive as `pending` and don't count until you approve them. The prices are per kg, liter or piece.

```sql
-- what is waiting, oldest first (pesos_per_kg_l_or_pc is for comparing with other markets)
select * from public.pending_price_reports;

-- approve or reject
update public.price_reports set status = 'approved' where id = 123;
update public.price_reports set status = 'rejected' where id in (124, 125);
```

Check a report against what you know before approving it: a typo like 38 for 380 would pull the shared price down. An account can send at most 30 reports a day.
