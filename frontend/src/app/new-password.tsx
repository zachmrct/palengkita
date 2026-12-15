import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AuthShell } from '@/components/AuthShell';
import { PrimaryButton } from '@/components/Buttons';
import { InlineLink } from '@/components/FormBits';
import { NewPasswordFields, validateNewPassword } from '@/components/NewPasswordFields';
import { useAuth } from '@/context/AuthContext';

export default function NewPasswordScreen() {
  const { updatePassword, signOut } = useAuth();

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [loading, setLoading] = useState(false);

  const save = async () => {
    if (loading) return;
    const next = validateNewPassword(password, confirm);
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setLoading(true);
    try {
      await updatePassword(password);
      // The protected-route guard in _layout.tsx moves us into the app.
    } catch (e) {
      setErrors({ password: e instanceof Error ? e.message : 'May nangyaring mali. Subukan ulit.' });
      setLoading(false);
    }
  };

  return (
    <AuthShell topPlate="salad" bottomPlate="rice">
      <View style={styles.fields}>
        <NewPasswordFields
          password={password}
          confirm={confirm}
          onChangePassword={(t) => {
            setPassword(t);
            setErrors({});
          }}
          onChangeConfirm={(t) => {
            setConfirm(t);
            setErrors({});
          }}
          errors={errors}
          editable={!loading}
          onSubmit={save}
        />
      </View>

      <PrimaryButton title="Save new password" onPress={save} loading={loading} />

      <View style={styles.footer}>
        <InlineLink onPress={signOut}>Cancel and log out</InlineLink>
      </View>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  fields: { marginBottom: 36 },
  footer: { marginTop: 26, alignItems: 'center' },
});
