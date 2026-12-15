import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { AuthShell } from '@/components/AuthShell';
import { PrimaryButton } from '@/components/Buttons';
import { InlineLink } from '@/components/FormBits';
import { TextField } from '@/components/TextField';
import { useAuth } from '@/context/AuthContext';
import { ds, fonts } from '@/theme';
import { EMAIL_RE } from '@/utils/validation';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { requestPasswordReset } = useAuth();
  const params = useLocalSearchParams<{ email?: string }>();

  const [email, setEmail] = useState(params.email ?? '');
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/login'));

  const send = async () => {
    if (loading) return;
    if (!EMAIL_RE.test(email.trim())) {
      setError('Ilagay ang tamang email address.');
      return;
    }
    setError(undefined);
    setLoading(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'May nangyaring mali. Subukan ulit.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell topPlate="chicken" bottomPlate="adobo" onBack={goBack}>
      {sent ? (
        <Text style={styles.message}>
          {`Kung may account ang ${email.trim()}, may ipinadala kaming link. Buksan ito sa device na ito.`}
        </Text>
      ) : (
        <>
          <Text style={styles.message}>Ilagay ang iyong email at padadalhan ka namin ng reset link.</Text>
          <View style={styles.field}>
            <TextField
              label="Email address"
              placeholder="name@email.com"
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                setError(undefined);
              }}
              error={error}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              keyboardType="email-address"
              returnKeyType="send"
              onSubmitEditing={send}
              editable={!loading}
            />
          </View>
          <PrimaryButton title="Send reset link" onPress={send} loading={loading} />
        </>
      )}

      <View style={styles.footer}>
        <InlineLink onPress={goBack}>Bumalik sa log in</InlineLink>
      </View>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  message: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: ds.foreground, marginBottom: 22 },
  field: { marginBottom: 36 },
  footer: { marginTop: 26, alignItems: 'center' },
});
