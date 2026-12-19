import {
  BricolageGrotesque_500Medium,
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from '@expo-google-fonts/bricolage-grotesque';
import {
  Figtree_400Regular,
  Figtree_500Medium,
  Figtree_600SemiBold,
  Figtree_700Bold,
} from '@expo-google-fonts/figtree';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BrandSplash } from '@/components/BrandSplash';
import { DishFlightProvider } from '@/components/meals/DishFlight';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { LocationProvider } from '@/context/LocationContext';
import { PalengkitaProvider, usePalengkita } from '@/context/PalengkitaContext';
import { ds } from '@/theme';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 2 } },
});

function RootStack() {
  const { user, initializing, recovering } = useAuth();
  const { onboarded } = usePalengkita();
  const queryClient = useQueryClient();

  // Drop one user's cached data when they sign out.
  useEffect(() => {
    if (!initializing && !user) queryClient.clear();
  }, [initializing, user, queryClient]);

  // Hold on the splash until the saved session is read, so signed-in users don't flash the welcome screen.
  if (initializing) return null;
  // Signed in but the profile hasn't said whether onboarding is done yet.
  if (user && onboarded === null && !recovering) return null;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: ds.background },
        animation: 'slide_from_right',
      }}
    >
      {/* Signed out */}
      <Stack.Protected guard={!user}>
        <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
        <Stack.Screen name="login" />
        <Stack.Screen name="signup" />
        <Stack.Screen name="forgot-password" />
      </Stack.Protected>

      {/* Opened from a reset link: nothing else until a new password is chosen */}
      <Stack.Protected guard={!!user && recovering}>
        <Stack.Screen name="new-password" options={{ animation: 'fade' }} />
      </Stack.Protected>

      {/* Signed in, first time: choose preferences */}
      <Stack.Protected guard={!!user && !recovering && onboarded === false}>
        <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
      </Stack.Protected>

      {/* Signed in */}
      <Stack.Protected guard={!!user && !recovering && onboarded === true}>
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
      </Stack.Protected>

      {/* Readable signed in or out */}
      <Stack.Screen name="terms" />
      <Stack.Screen name="privacy" />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    BricolageGrotesque_500Medium,
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
  });

  const ready = fontsLoaded || !!fontError;
  const [splashDone, setSplashDone] = useState(false);
  const finishSplash = useCallback(() => setSplashDone(true), []);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <PalengkitaProvider>
            <LocationProvider>
              <DishFlightProvider>
                <RootStack />
              </DishFlightProvider>
              {splashDone ? null : <BrandSplash onDone={finishSplash} />}
            </LocationProvider>
          </PalengkitaProvider>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
