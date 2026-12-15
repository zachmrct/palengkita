# Recording market prices

Run these in the Supabase dashboard's SQL editor. Only the project owner can; the app cannot write prices.

```sql
-- market slug, ingredient, quantity (in the ingredient's unit), pesos paid for that quantity
select public.record_price('commonwealth-wet-market', 'Baboy', 1000, 380);
select public.record_price('commonwealth-wet-market', 'Itlog', 12, 108);

-- a price seen on an earlier date
select public.record_price('galas-public-market', 'Manok', 1000, 210, '2026-12-10');

-- city-wide reference (used when no market has a current price)
select public.record_price(null, 'Baboy', 1000, 390);
```

The city price is the average of **wet markets** only; grocery prices affect just that store.

Record only prices you have actually seen or can cite. Market prices older than 30 days are ignored.

To look up names and units:

```sql
-- wet markets and grocery stores; narrow it by city or name
select slug, name, kind from public.markets where city = 'Marikina' order by name;
select name, english_name, base_unit from public.ingredients order by name;
```

To remove a mistake, set it to `rejected`:

```sql
update public.price_reports set status = 'rejected' where id = 123;
```
