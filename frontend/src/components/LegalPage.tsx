import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeft } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LEGAL, type LegalDocument } from '@/data/legal';
import { ds, fonts, SHELL_MAX_WIDTH } from '@/theme';

/** A scrolling text page with a back arrow, readable both signed in and signed out. */
export function LegalPage({ document }: { document: LegalDocument }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View style={[styles.canvas, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />
      <View style={styles.shell}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={styles.back}
        >
          <ArrowLeft size={24} color={ds.foreground} />
        </Pressable>
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}>
          <Text accessibilityRole="header" style={styles.title}>
            {document.title}
          </Text>
          <Text style={styles.date}>{`Effective: ${LEGAL.effective}`}</Text>
          {LEGAL.isDraft ? <Text style={styles.draft}>Draft. Not yet reviewed or final.</Text> : null}
          <Text style={styles.body}>{document.intro}</Text>
          {document.sections.map((section) => (
            <View key={section.heading} style={styles.section}>
              <Text accessibilityRole="header" style={styles.heading}>
                {section.heading}
              </Text>
              {section.body.map((paragraph) => (
                <Text key={paragraph} style={styles.body}>
                  {paragraph}
                </Text>
              ))}
            </View>
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: { flex: 1, alignItems: 'center', backgroundColor: ds.background },
  shell: { flex: 1, width: '100%', maxWidth: SHELL_MAX_WIDTH },
  back: { paddingHorizontal: 23, paddingVertical: 14, alignSelf: 'flex-start' },
  content: { paddingHorizontal: 23 },
  title: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 36, color: ds.foreground },
  date: { fontFamily: fonts.sans, fontSize: 12, color: ds.mutedForeground, marginTop: 6, marginBottom: 14 },
  draft: { fontFamily: fonts.sansBold, fontSize: 13, color: ds.destructive, marginBottom: 14 },
  section: { marginTop: 14 },
  heading: { fontFamily: fonts.sansBold, fontSize: 16, color: ds.foreground, marginBottom: 8 },
  body: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 21, color: ds.foreground, marginBottom: 10 },
});
