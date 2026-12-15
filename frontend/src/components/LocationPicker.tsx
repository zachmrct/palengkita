import { MapPin } from 'lucide-react-native';
import { Alert, StyleSheet, View } from 'react-native';

import { Select } from '@/components/kit/Select';
import { useShoppingLocation } from '@/context/LocationContext';
import { CITIES } from '@/data/places';
import { ds } from '@/theme';

const CURRENT = 'current';

/** The header's location: tap to use the phone's location or pick a city. */
export function LocationPicker() {
  const { city, you, chooseCity, locateMe } = useShoppingLocation();

  const options = [
    { value: CURRENT, label: you ? `Near ${city}` : 'Use my current location' },
    ...CITIES.map((c) => ({ value: c.id, label: c.id })),
  ];

  const pick = async (value: string) => {
    if (value !== CURRENT) return chooseCity(value);
    const message = await locateMe();
    if (message) Alert.alert('Location', message);
  };

  return (
    <View style={styles.row}>
      <MapPin size={16} color={ds.foreground} />
      <Select
        label="Your location"
        searchable
        value={you ? CURRENT : city}
        options={options}
        onChange={(v) => void pick(v)}
        fontSize={11}
        padding={6}
        style={styles.field}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 2, flexShrink: 1 },
  field: { borderWidth: 0, backgroundColor: 'transparent', gap: 4 },
});
