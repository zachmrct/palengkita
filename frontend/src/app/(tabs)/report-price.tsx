import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { TextField } from '@/components/TextField';
import { Button } from '@/components/kit/Button';
import { Screen } from '@/components/kit/Screen';
import { Select } from '@/components/kit/Select';
import { H2, typography } from '@/components/kit/Typography';
import { REPORT_PER, submitPriceReport, useIngredients } from '@/data/ingredients';
import { useMarkets } from '@/data/markets';
import { ds, fonts } from '@/theme';

export default function ReportPriceScreen() {
  const router = useRouter();
  const { market: slug } = useLocalSearchParams<{ market?: string }>();
  const { markets } = useMarkets();
  const { data: ingredients = [], isError, refetch } = useIngredients();
  const market = markets.find((m) => m.slug === slug);

  const [ingredientId, setIngredientId] = useState(0);
  const [pesos, setPesos] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  // Tab screens stay mounted, so start clean on every visit.
  useFocusEffect(
    useCallback(() => {
      setIngredientId(0);
      setPesos('');
      setError('');
      setSent(false);
    }, []),
  );

  const ingredient = ingredients.find((i) => i.id === ingredientId);
  const close = () => router.navigate('/markets');

  const send = async () => {
    if (sending || !market || !ingredient) return;
    const amount = Number(pesos.replace(',', '.'));
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Ilagay ang presyo sa piso.');
      return;
    }
    setError('');
    setSending(true);
    try {
      await submitPriceReport({ ingredient, marketId: market.id, pesos: amount });
      setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send the price. Try again.');
    } finally {
      setSending(false);
    }
  };

  if (!market) {
    return (
      <Screen>
        <H2 style={styles.title}>Report a price</H2>
        <Text style={typography.muted}>Pick a market from the list first.</Text>
        <View style={styles.actions}>
          <Button variant="outline" label="Back to markets" onPress={close} />
        </View>
      </Screen>
    );
  }

  if (sent) {
    return (
      <Screen>
        <H2 style={styles.title}>Salamat!</H2>
        <Text style={typography.muted}>
          {`Your price for ${ingredient?.name ?? 'this item'} at ${market.name} was sent. It will show up once it has been checked.`}
        </Text>
        <View style={styles.actions}>
          <Button
            label="Report another"
            onPress={() => {
              setSent(false);
              setIngredientId(0);
              setPesos('');
            }}
          />
          <Button variant="outline" label="Back to markets" onPress={close} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <H2 style={styles.title}>Report a price</H2>
      <Text style={[typography.muted, styles.where]}>{`${market.name} · ${market.city}`}</Text>

      <View style={styles.field}>
        <Text style={styles.label}>Ingredient</Text>
        <Select
          label="Ingredient"
          searchable
          value={ingredientId}
          options={[
            { label: 'Choose an ingredient', value: 0 },
            ...ingredients.map((i) => ({ label: i.englishName ? `${i.name} (${i.englishName})` : i.name, value: i.id })),
          ]}
          onChange={setIngredientId}
        />
        {isError ? (
          <Button variant="ghost" label="Couldn’t load ingredients. Try again" onPress={() => void refetch()} />
        ) : null}
      </View>

      <View style={styles.field}>
        <TextField
          label={ingredient ? `Price per ${REPORT_PER[ingredient.unit]} (₱)` : 'Price (₱)'}
          value={pesos}
          onChangeText={setPesos}
          keyboardType="decimal-pad"
          maxLength={8}
          editable={!sending}
          error={error || undefined}
        />
      </View>

      <Text style={typography.muted}>
        Only report a price you saw today. Reports are checked before they are used, so they may take a while to appear.
      </Text>

      <View style={styles.actions}>
        <Button label={sending ? 'Sending…' : 'Send price'} onPress={send} disabled={sending || !ingredient || !pesos.trim()} />
        <Button variant="outline" label="Cancel" onPress={close} disabled={sending} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginBottom: 8 },
  where: { marginBottom: 24 },
  field: { marginBottom: 22 },
  label: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: ds.green,
    marginBottom: 8,
  },
  actions: { gap: 10, marginTop: 30 },
});
