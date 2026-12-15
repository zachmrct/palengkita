import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { useAuth } from '@/context/AuthContext';
import { useMarkets } from '@/data/markets';
import { cityCentre, cityNear, DEFAULT_CITY, matchCity } from '@/data/places';
import type { Point } from '@/data/pricing';

type LocationState = {
  /** The chosen city, or the one the user is standing in. */
  city: string;
  /** Set while using the phone's location. It never leaves the device. */
  you: Point | null;
  /** Where distances are measured from. */
  point: Point;
  chooseCity: (city: string) => void;
  /** Resolves with a message to show if the location couldn't be used. */
  locateMe: () => Promise<string | null>;
};

const Context = createContext<LocationState | null>(null);

/** Where the user is shopping. A chosen city is saved to the profile and on the phone (for no signal). */
export function LocationProvider({ children }: { children: ReactNode }) {
  const { user, updateProfile } = useAuth();
  const { markets } = useMarkets();
  const userId = user?.id;
  const profileCity = matchCity(user?.city);

  const [chosen, setChosen] = useState<{ userId: string; city: string } | null>(null);
  const [you, setYou] = useState<(Point & { userId: string }) | null>(null);
  const storageKey = `palengkita.city.${userId}`;

  // The profile is the saved choice (it also changes from Edit profile); the phone's copy covers no signal.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      if (profileCity) await AsyncStorage.setItem(storageKey, profileCity);
      const city = profileCity ?? matchCity(await AsyncStorage.getItem(storageKey));
      if (!cancelled && city) setChosen({ userId, city });
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [userId, profileCity, storageKey]);

  const current = you && you.userId === userId ? you : null;
  const saved = chosen && chosen.userId === userId ? chosen.city : null;
  const city = (current && cityNear(current, markets)) || saved || DEFAULT_CITY;

  const chooseCity = useCallback(
    (next: string) => {
      if (!userId || !user) return;
      setYou(null);
      setChosen({ userId, city: next });
      AsyncStorage.setItem(storageKey, next).catch(() => {});
      // Offline this fails; the phone's copy still holds the choice.
      updateProfile(user.name, next).catch(() => {});
    },
    [userId, user, storageKey, updateProfile],
  );

  const locateMe = useCallback(async () => {
    const failed = 'Couldn’t get your location. Choose your city instead.';
    if (!userId) return failed;
    try {
      if (!(await Location.hasServicesEnabledAsync())) return 'Location Services are off on this device.';
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return 'Allow location access in Settings, or choose your city instead.';
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const point = { latitude: coords.latitude, longitude: coords.longitude };
      setYou({ userId, ...point });
      return markets.length && !cityNear(point, markets)
        ? 'You seem to be outside Metro Manila. Markets are listed only for Metro Manila so far.'
        : null;
    } catch {
      return failed;
    }
  }, [userId, markets]);

  const value = useMemo<LocationState>(
    () => ({ city, you: current, point: current ?? cityCentre(city), chooseCity, locateMe }),
    [city, current, chooseCity, locateMe],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useShoppingLocation(): LocationState {
  const ctx = useContext(Context);
  if (!ctx) throw new Error('useShoppingLocation must be used inside <LocationProvider>');
  return ctx;
}
