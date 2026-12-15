import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { ChangePasswordSection } from '@/components/ChangePasswordSection';
import { DeleteAccountSection } from '@/components/DeleteAccountSection';
import { TextField } from '@/components/TextField';
import { Button } from '@/components/kit/Button';
import { Screen } from '@/components/kit/Screen';
import { Select } from '@/components/kit/Select';
import { H2, typography } from '@/components/kit/Typography';
import { useAuth } from '@/context/AuthContext';
import { useShoppingLocation } from '@/context/LocationContext';
import { CITIES, matchCity } from '@/data/places';
import { ds, fonts } from '@/theme';

export default function EditProfileScreen() {
  const router = useRouter();
  const { user, updateProfile } = useAuth();
  const { city: here } = useShoppingLocation();

  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [errors, setErrors] = useState<{ name?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);

  // Tab screens stay mounted, so start from the saved values on every visit.
  useFocusEffect(
    useCallback(() => {
      setName(user?.name ?? '');
      setCity(matchCity(user?.city) ?? here);
      setErrors({});
    }, [user?.name, user?.city, here]),
  );

  const close = () => router.navigate('/profile');

  const save = async () => {
    if (saving) return;
    if (!name.trim()) {
      setErrors({ name: 'Ilagay ang iyong pangalan.' });
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await updateProfile(name, city);
      close();
    } catch (e) {
      setErrors({ form: e instanceof Error ? e.message : 'May nangyaring mali. Subukan ulit.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <H2 style={styles.title}>Edit profile</H2>

      <View style={styles.field}>
        <TextField
          label="Full name"
          value={name}
          onChangeText={setName}
          error={errors.name}
          maxLength={60}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          editable={!saving}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>City</Text>
        <Select
          label="City"
          searchable
          value={city}
          options={CITIES.map((c) => ({ label: c.id, value: c.id }))}
          onChange={setCity}
        />
      </View>

      <Text style={typography.muted}>{`Signed in as ${user?.email ?? ''}`}</Text>
      {errors.form ? <Text style={styles.error}>{errors.form}</Text> : null}

      <View style={styles.actions}>
        <Button label={saving ? 'Saving…' : 'Save changes'} onPress={save} disabled={saving} />
        <Button variant="outline" label="Cancel" onPress={close} disabled={saving} />
      </View>

      <ChangePasswordSection />
      <DeleteAccountSection />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginBottom: 24 },
  field: { marginBottom: 22 },
  label: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: ds.green,
    marginBottom: 8,
  },
  error: { marginTop: 12, fontFamily: fonts.sansMedium, fontSize: 12, color: ds.destructive },
  actions: { gap: 10, marginTop: 30 },
});
