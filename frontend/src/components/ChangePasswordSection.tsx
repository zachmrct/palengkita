import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';

import { Button } from '@/components/kit/Button';
import { H2, typography } from '@/components/kit/Typography';
import { useAuth } from '@/context/AuthContext';
import { ds, fonts } from '@/theme';

import { NewPasswordFields, validateNewPassword, type NewPasswordErrors } from './NewPasswordFields';
import { TextField } from './TextField';

/** Password part of Edit profile. Saves on its own, separately from name and city. */
export function ChangePasswordSection() {
  const { user, changePassword } = useAuth();
  const hasPassword = !!user?.hasPassword;

  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<NewPasswordErrors & { current?: string; form?: string }>({});
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const clearFields = useCallback(() => {
    setCurrent('');
    setPassword('');
    setConfirm('');
    setErrors({});
  }, []);

  // Don't leave typed passwords behind when the user moves to another tab.
  useFocusEffect(
    useCallback(
      () => () => {
        clearFields();
        setSaved(false);
      },
      [clearFields],
    ),
  );

  const edit = (set: (value: string) => void) => (value: string) => {
    set(value);
    setErrors({});
    setSaved(false);
  };

  const save = async () => {
    if (saving) return;
    const next =
      hasPassword && !current
        ? { current: 'Ilagay ang kasalukuyang password.' }
        : validateNewPassword(password, confirm);
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    try {
      await changePassword(current, password);
      clearFields();
      setSaved(true);
    } catch (e) {
      setErrors({ form: e instanceof Error ? e.message : 'May nangyaring mali. Subukan ulit.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.section}>
      <H2 style={styles.title}>{hasPassword ? 'Change password' : 'Set a password'}</H2>

      {hasPassword ? (
        <View style={styles.field}>
          <TextField
            label="Current password"
            placeholder="Your password"
            password
            value={current}
            onChangeText={edit(setCurrent)}
            error={errors.current}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            textContentType="password"
            editable={!saving}
          />
        </View>
      ) : null}

      <NewPasswordFields
        password={password}
        confirm={confirm}
        onChangePassword={edit(setPassword)}
        onChangeConfirm={edit(setConfirm)}
        errors={errors}
        editable={!saving}
        onSubmit={save}
      />

      {errors.form ? <Text style={styles.error}>{errors.form}</Text> : null}
      {saved ? <Text style={[typography.muted, styles.saved]}>Na-save na ang bagong password.</Text> : null}

      <Button label={saving ? 'Saving…' : 'Update password'} onPress={save} disabled={saving} style={styles.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 36, paddingTop: 28, borderTopWidth: 1, borderTopColor: ds.border },
  title: { marginBottom: 24 },
  field: { marginBottom: 22 },
  error: { marginTop: 12, fontFamily: fonts.sansMedium, fontSize: 12, color: ds.destructive },
  saved: { marginTop: 12 },
  button: { marginTop: 22 },
});
