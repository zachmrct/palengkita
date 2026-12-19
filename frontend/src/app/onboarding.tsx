import Slider from '@react-native-community/slider';
import { Clock3, Leaf, Wallet } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { AuthShell } from '@/components/AuthShell';
import { PillButton } from '@/components/Buttons';
import { PText } from '@/components/PText';
import { Select } from '@/components/kit/Select';
import { RESTRICTION_OPTIONS } from '@/components/meals/MealBrowser';
import { useAuth } from '@/context/AuthContext';
import { usePalengkita } from '@/context/PalengkitaContext';
import { TIME_OPTIONS } from '@/data/preferences';
import { ds, fonts } from '@/theme';

/** Shown once after a new account's first sign-in: three questions that shape which meals appear. */
export default function OnboardingScreen() {
  const { user } = useAuth();
  const { budget: defaultBudget, time: defaultTime, restriction: defaultRestriction, finishOnboarding } = usePalengkita();
  const [budget, setBudget] = useState(defaultBudget);
  const [time, setTime] = useState(defaultTime);
  const [restriction, setRestriction] = useState(defaultRestriction);
  const [saving, setSaving] = useState(false);

  const finish = async (prefs: { budget: number; time: number; restriction: string }) => {
    if (saving) return;
    setSaving(true);
    try {
      await finishOnboarding(prefs);
      // The route guard in _layout.tsx moves us to Home.
    } catch {
      Alert.alert('Hindi na-save', 'Walang koneksyon o may nangyaring mali. Subukan ulit.');
      setSaving(false);
    }
  };

  const firstName = user?.name.split(' ')[0] ?? 'Kaibigan';

  return (
    <AuthShell topPlate="chicken" bottomPlate="adobo" brand={false}>
      <Text style={styles.title}>{`Kumusta, ${firstName}!`}</Text>
      <Text style={styles.subtitle}>Tell us a little so we can pick meals that fit. You can change these anytime in Profile.</Text>

      <View style={styles.pref}>
        <View style={styles.prefHead}>
          <Wallet size={17} color={ds.foreground} />
          <Text style={styles.prefLabel}>Budget per serving</Text>
          <PText style={styles.prefValue}>{`₱${budget}`}</PText>
        </View>
        <Slider
          accessibilityLabel="Budget per serving"
          minimumValue={30}
          maximumValue={200}
          step={5}
          value={budget}
          onValueChange={setBudget}
          minimumTrackTintColor={ds.green}
          maximumTrackTintColor={ds.border}
          thumbTintColor={ds.green}
        />
      </View>

      <View style={styles.pref}>
        <View style={styles.prefHead}>
          <Clock3 size={17} color={ds.foreground} />
          <Text style={styles.prefLabel}>Time to cook</Text>
        </View>
        <Select label="Time to cook" value={time} options={TIME_OPTIONS} onChange={setTime} fontSize={12} />
      </View>

      <View style={styles.pref}>
        <View style={styles.prefHead}>
          <Leaf size={17} color={ds.foreground} />
          <Text style={styles.prefLabel}>Dietary restrictions</Text>
        </View>
        <Select
          label="Dietary restrictions"
          value={restriction}
          options={RESTRICTION_OPTIONS}
          onChange={setRestriction}
          fontSize={12}
        />
      </View>

      <PillButton title="Simulan na" variant="solid" loading={saving} onPress={() => finish({ budget, time, restriction })} style={styles.cta} />
      <PillButton
        title="Skip for now"
        variant="outline"
        disabled={saving}
        onPress={() => finish({ budget: defaultBudget, time: defaultTime, restriction: defaultRestriction })}
        style={styles.skip}
      />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.displayHeavy, fontSize: 28, color: ds.foreground, textAlign: 'center' },
  subtitle: { fontFamily: fonts.sans, fontSize: 14, color: ds.mutedForeground, textAlign: 'center', marginTop: 8, marginBottom: 22 },
  pref: { marginBottom: 20 },
  prefHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  prefLabel: { flex: 1, fontFamily: fonts.sansSemiBold, fontSize: 14, color: ds.foreground },
  prefValue: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: ds.foreground },
  cta: { marginTop: 8 },
  skip: { marginTop: 10 },
});
