import { ArrowUpRight, MapPin, Navigation, Search, Store, Tag } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { PText } from '@/components/PText';
import { Button } from '@/components/kit/Button';
import { CategoryTabs } from '@/components/kit/CategoryTabs';
import { Screen } from '@/components/kit/Screen';
import { Em, Greeting, H2, SectionHeading } from '@/components/kit/Typography';
import MarketMap from '@/components/meals/MarketMap';
import { marketMapHtml } from '@/components/meals/marketMapHtml';
import { useShoppingLocation } from '@/context/LocationContext';
import { usePalengkita } from '@/context/PalengkitaContext';
import { useMarkets } from '@/data/markets';
import { rankMarkets, type Market, type Point } from '@/data/pricing';
import { ds, fonts } from '@/theme';

const PAGE = 8;

const KINDS = [
  { key: 'all', label: 'All' },
  { key: 'wet_market', label: 'Wet markets' },
  { key: 'grocery', label: 'Groceries' },
];

const SORTS = [
  { key: 'Nearest', label: 'Nearest' },
  { key: 'Lowest prices', label: 'Lowest prices' },
];

const osmUrl = (m: Point) =>
  `https://www.openstreetmap.org/?mlat=${m.latitude}&mlon=${m.longitude}#map=18/${m.latitude}/${m.longitude}`;

const shortDate = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()}/${d.getMonth() + 1}`;
};

export default function MarketsScreen() {
  const router = useRouter();
  const [sort, setSort] = useState('Nearest');
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('all');
  const [notice, setNotice] = useState('');
  const [shown, setShown] = useState(PAGE);
  const { markets, prices, isLoading, isError, refetch } = useMarkets();
  const { list } = usePalengkita();
  const { city, you, point, locateMe } = useShoppingLocation();

  // What's left to buy; the whole list once everything is ticked.
  const left = list.filter((i) => !i.checked);
  const items = left.length ? left : list;

  const locate = async () => {
    setNotice((await locateMe()) ?? '');
    setSort('Nearest');
  };

  const ranked = rankMarkets(markets, items, prices, point, sort === 'Nearest' ? 'distance' : 'price');
  const search = query.trim().toLowerCase();
  const matches = ranked.filter(
    (m) => (kind === 'all' || m.kind === kind) && `${m.name} ${m.street ?? ''} ${m.city} ${m.province}`.toLowerCase().includes(search),
  );
  const visible = matches.slice(0, shown);
  // Rebuilding the page reloads the map, so only do it when the markers change.
  const html = useMemoMapHtml(visible, you);

  return (
    <Screen>
      <Greeting
        icon={Store}
        eyebrow="YOUR NEIGHBORHOOD, FRESHER"
        title={
          <>
            Tara, <Em>palengke!</Em>
          </>
        }
        subtitle="Fresh finds, closer to home."
      />

      <Text style={styles.notice}>
        {prices.length
          ? 'Prices are estimates and can change. Items a market has not reported use the Metro Manila price.'
          : 'No prices have been reported yet, so totals use sample Metro Manila prices.'}
      </Text>

      <View style={styles.searchField}>
        <Search size={19} color={ds.mutedForeground} />
        <TextInput
          accessibilityLabel="Search markets and stores"
          placeholder="Find a market or grocery"
          placeholderTextColor={ds.mutedForeground}
          value={query}
          onChangeText={(t) => {
            setQuery(t);
            setShown(PAGE);
          }}
          style={styles.searchInput}
        />
      </View>

      <View style={styles.mapWrap}>
        <MarketMap html={html} />
      </View>

      <SectionHeading
        trailing={
          <Button variant="ghost" size="icon" icon={Navigation} accessibilityLabel="Use my location" onPress={locate} />
        }
      >
        <H2>{you ? 'Around you' : `Near ${city}`}</H2>
      </SectionHeading>

      {notice ? <Text style={styles.notice}>{notice}</Text> : null}

      <CategoryTabs
        tabs={KINDS}
        selected={kind}
        onSelect={(k) => {
          setKind(k);
          setShown(PAGE);
        }}
      />
      <CategoryTabs tabs={SORTS} selected={sort} onSelect={setSort} />

      {sort === 'Lowest prices' && !items.length ? (
        <Text style={styles.empty}>Add ingredients to My List to compare what they cost.</Text>
      ) : null}

      {isLoading ? <Text style={styles.empty}>Loading places…</Text> : null}
      {isError ? (
        <View>
          <Text style={styles.empty}>Couldn’t load markets and stores. Check your connection.</Text>
          <Button variant="outline" label="Try again" onPress={() => void refetch()} />
        </View>
      ) : null}
      {!isLoading && !isError && matches.length === 0 ? (
        <Text style={styles.empty}>Nothing matches that search.</Text>
      ) : null}

      {visible.map((m, i) => (
        <View key={m.id} style={styles.listing}>
          <View style={styles.number}>
            <Text style={styles.numberText}>{i + 1}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{m.name}</Text>
            <View style={styles.distance}>
              <MapPin size={13} color={ds.mutedForeground} />
              <Text style={styles.distanceText}>
                {`${m.kind === 'grocery' ? 'Grocery' : 'Wet market'} · ${m.km.toFixed(1)} km ${you ? 'away' : `from central ${city}`} · ${m.city}`}
              </Text>
            </View>
            {items.length ? (
              <PText style={styles.price}>
                {`Your list ~₱${m.basket.total}${m.basket.priced ? '' : ' at Metro Manila prices'}`}
              </PText>
            ) : null}
            <Text style={styles.distanceText}>
              {m.basket.latest
                ? `${m.basket.priced} of ${items.length} priced here · updated ${shortDate(m.basket.latest)}`
                : prices.some((p) => p.marketId === m.id)
                  ? 'Has reported prices'
                  : 'No prices reported yet'}
            </Text>
          </View>
          <Button
            variant="ghost"
            size="icon"
            icon={Tag}
            accessibilityLabel={`Report a price at ${m.name}`}
            onPress={() => router.navigate({ pathname: '/report-price', params: { market: m.slug } })}
          />
          <Pressable
            onPress={() => Linking.openURL(osmUrl(m))}
            accessibilityRole="link"
            accessibilityLabel={`Show ${m.name} on the map`}
            hitSlop={10}
          >
            <ArrowUpRight size={20} color={ds.foreground} />
          </Pressable>
        </View>
      ))}

      {matches.length > visible.length ? (
        <Button variant="outline" label="Show more" onPress={() => setShown(shown + PAGE)} style={styles.more} />
      ) : null}

      <Text style={styles.attribution}>Locations © OpenStreetMap contributors.</Text>
    </Screen>
  );
}

function useMemoMapHtml(markets: Market[], you: Point | null) {
  const input = JSON.stringify({
    points: markets.map((m) => ({
      name: m.name,
      latitude: m.latitude,
      longitude: m.longitude,
      grocery: m.kind === 'grocery',
    })),
    you,
  });
  return useMemo(() => {
    const data = JSON.parse(input) as { points: Parameters<typeof marketMapHtml>[0]; you: Point | null };
    return marketMapHtml(data.points, data.you);
  }, [input]);
}

const styles = StyleSheet.create({
  notice: {
    backgroundColor: ds.butter,
    padding: 12,
    borderRadius: 6,
    marginTop: 12,
    marginBottom: 18,
    fontFamily: fonts.sans,
    fontSize: 10,
    lineHeight: 16,
    color: ds.foreground,
  },
  searchField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: ds.border,
    backgroundColor: ds.card,
  },
  searchInput: { flex: 1, fontFamily: fonts.sans, fontSize: 12, color: ds.foreground, padding: 0 },
  mapWrap: {
    marginVertical: 20,
    borderWidth: 1,
    borderColor: ds.border,
    borderRadius: 8,
    overflow: 'hidden',
  },
  listing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: ds.border,
  },
  number: {
    width: 42,
    height: 42,
    borderRadius: 8,
    backgroundColor: ds.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberText: { fontFamily: fonts.serif, fontSize: 22, color: ds.foreground },
  name: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: ds.foreground },
  distance: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  distanceText: { fontFamily: fonts.sans, fontSize: 10, color: ds.mutedForeground },
  price: { fontFamily: fonts.sans, fontSize: 12, color: ds.green, marginTop: 7, marginBottom: 3 },
  empty: { fontFamily: fonts.sans, fontSize: 12, color: ds.mutedForeground, paddingVertical: 20 },
  more: { marginTop: 18 },
  attribution: { fontFamily: fonts.sans, fontSize: 9, color: ds.mutedForeground, marginTop: 18 },
});
