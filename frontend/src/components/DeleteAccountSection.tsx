import { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';

import { Button } from '@/components/kit/Button';
import { H2, typography } from '@/components/kit/Typography';
import { useAuth } from '@/context/AuthContext';
import { ds, fonts } from '@/theme';

import { TextField } from './TextField';

const WORD = 'DELETE';

/** Bottom of Edit profile. Asks for the password (or the word DELETE) before deleting anything. */
export function DeleteAccountSection() {
  const { user, deleteAccount } = useAuth();
  const hasPassword = !!user?.hasPassword;

  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string>();
  const [deleting, setDeleting] = useState(false);

  const close = useCallback(() => {
    setOpen(false);
    setValue('');
    setError(undefined);
  }, []);

  // Don't leave it armed when the user moves to another tab.
  useFocusEffect(useCallback(() => close, [close]));

  const confirm = async () => {
    if (deleting) return;
    if (hasPassword ? !value : value.trim().toUpperCase() !== WORD) {
      setError(hasPassword ? 'Ilagay ang iyong password.' : `I-type ang ${WORD} para magpatuloy.`);
      return;
    }
    setDeleting(true);
    try {
      await deleteAccount(value);
      Alert.alert('Account deleted', 'Your account and its saved data have been deleted.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'May nangyaring mali. Subukan ulit.');
      setDeleting(false);
    }
  };

  return (
    <View style={styles.section}>
      <H2 style={styles.title}>Delete account</H2>
      <Text style={typography.muted}>
        This permanently deletes your account, preferences, saved recipes, meal plan and shopping list. It cannot be
        undone.
      </Text>

      {open ? (
        <>
          <View style={styles.field}>
            <TextField
              label={hasPassword ? 'Your password' : `Type ${WORD} to confirm`}
              placeholder={hasPassword ? 'Your password' : WORD}
              password={hasPassword}
              value={value}
              onChangeText={(t) => {
                setValue(t);
                setError(undefined);
              }}
              error={error}
              autoCapitalize={hasPassword ? 'none' : 'characters'}
              autoCorrect={false}
              editable={!deleting}
            />
          </View>
          <View style={styles.actions}>
            <Button
              label={deleting ? 'Deleting…' : 'Permanently delete my account'}
              onPress={confirm}
              disabled={deleting}
            />
            <Button variant="outline" label="Keep my account" onPress={close} disabled={deleting} />
          </View>
        </>
      ) : (
        <Button variant="outline" label="Delete account" onPress={() => setOpen(true)} style={styles.open} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 36, paddingTop: 28, borderTopWidth: 1, borderTopColor: ds.border },
  title: { marginBottom: 12, color: ds.destructive, fontFamily: fonts.serif },
  field: { marginTop: 22 },
  actions: { marginTop: 22, gap: 10 },
  open: { marginTop: 18 },
});
