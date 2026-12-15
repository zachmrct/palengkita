import { Check, ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';

import { ds, fonts } from '@/theme';

export type SelectOption<T extends string | number> = { label: string; value: T };

/**
 * Stand-in for the design's native `<select>`: a bordered field that opens a
 * picker. `fontSize`/`padding` follow the per-screen overrides in the CSS.
 */
export function Select<T extends string | number>({
  value,
  options,
  onChange,
  fontSize = 14,
  padding = 10,
  label,
  style,
  searchable = false,
}: {
  value: T;
  options: SelectOption<T>[];
  onChange: (v: T) => void;
  fontSize?: number;
  padding?: number;
  label: string;
  style?: StyleProp<ViewStyle>;
  /** Adds a search box, for long lists. */
  searchable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const current = options.find((o) => o.value === value);

  // So that "paranaque" finds "Parañaque".
  const plain = (s: string) => s.toLowerCase().replace(/ñ/g, 'n');
  const needle = plain(query.trim());
  // Names that start with what was typed come first.
  const matches = options
    .filter((o) => plain(o.label).includes(needle))
    .sort((x, y) => Number(plain(y.label).startsWith(needle)) - Number(plain(x.label).startsWith(needle)));
  const close = () => {
    setOpen(false);
    setQuery('');
  };

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current?.label ?? ''}`}
        style={[styles.field, { padding }, style]}
      >
        <Text style={[styles.value, { fontSize }]} numberOfLines={1}>
          {current?.label}
        </Text>
        <ChevronDown size={14} color={ds.foreground} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        {/* A searchable list sits at the top, clear of the keyboard. */}
        {/* The dimmed backdrop sits behind the sheet, so taps inside the sheet don't close it. */}
        <View style={[styles.backdrop, searchable && styles.backdropTop]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close" />
          <View style={styles.sheet}>
            <Text style={styles.title}>{label}</Text>
            {searchable ? (
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search"
                placeholderTextColor={ds.mutedForeground}
                accessibilityLabel={`Search ${label}`}
                autoCorrect={false}
                style={styles.search}
              />
            ) : null}
            {/* A FlatList, because the list of cities and towns runs to hundreds. */}
            <FlatList
              data={matches}
              keyExtractor={(o) => String(o.value)}
              style={[styles.list, searchable && styles.shortList]}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={<Text style={styles.empty}>Nothing matches.</Text>}
              renderItem={({ item: o }) => {
                const selected = o.value === value;
                return (
                  <Pressable
                    onPress={() => {
                      onChange(o.value);
                      close();
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={({ pressed }) => [styles.option, pressed && { opacity: 0.7 }]}
                  >
                    <Text style={[styles.optionText, selected && styles.optionSelected]}>{o.label}</Text>
                    {selected ? <Check size={16} color={ds.green} /> : null}
                  </Pressable>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderWidth: 1,
    borderColor: ds.border,
    borderRadius: 8,
    backgroundColor: ds.card,
  },
  value: { flexShrink: 1, fontFamily: fonts.sans, color: ds.foreground },
  backdrop: {
    flex: 1,
    backgroundColor: ds.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  sheet: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: ds.background,
    borderRadius: 8,
    padding: 24,
  },
  list: { flexGrow: 0, maxHeight: 420 },
  shortList: { maxHeight: 260 },
  backdropTop: { justifyContent: 'flex-start', paddingTop: 70 },
  empty: { fontFamily: fonts.sans, fontSize: 14, color: ds.mutedForeground, paddingVertical: 14 },
  search: {
    borderWidth: 1,
    borderColor: ds.border,
    borderRadius: 8,
    padding: 12,
    marginBottom: 6,
    fontFamily: fonts.sans,
    fontSize: 14,
    color: ds.foreground,
    backgroundColor: ds.card,
  },
  title: { fontFamily: fonts.serif, fontSize: 25, lineHeight: 31, color: ds.foreground, marginBottom: 8 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: ds.border,
  },
  optionText: { fontFamily: fonts.sans, fontSize: 14, color: ds.foreground },
  optionSelected: { fontFamily: fonts.sansBold },
});
