import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';

import { AuthShell } from '@/components/AuthShell';
import { PrimaryButton } from '@/components/Buttons';
import { useAuth } from '@/context/AuthContext';
import { ds, fonts } from '@/theme';

/** Where the emailed reset link lands: `<scheme>://auth/reset?code=…`. */
export default function AuthReset() {
  const router = useRouter();
  const { user, recovering, openResetLink } = useAuth();
  const { code } = useLocalSearchParams<{ code?: string }>();

  const [failure, setFailure] = useState<string>();
  const [opened, setOpened] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    // A code works once, so never send it twice. Web has already read it (see lib/supabase.ts).
    if (Platform.OS === 'web' || !code || started.current) return;
    started.current = true;
    openResetLink(code).then(
      () => setOpened(true),
      (e: Error) => setFailure(e.message),
    );
  }, [code, openResetLink]);

  if (user && recovering && (opened || Platform.OS === 'web')) return <Redirect href="/new-password" />;

  // An expired or used link comes back without a code.
  const message = failure ?? (code ? undefined : 'Expired na o nagamit na ang link. Humingi ng bago.');

  return (
    <AuthShell>
      {message ? (
        <View>
          <Text style={styles.message}>{message}</Text>
          <PrimaryButton title="Back to the app" onPress={() => router.replace('/')} />
        </View>
      ) : (
        <ActivityIndicator color={ds.green} />
      )}
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  message: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: ds.foreground, marginBottom: 22 },
});
