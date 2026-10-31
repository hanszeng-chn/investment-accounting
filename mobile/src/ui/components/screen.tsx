import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing } from '../theme';
import { useTheme } from '../theme-provider';

interface ScreenProps {
  children?: ReactNode;
  scroll?: boolean;
  scrollEnabled?: boolean;
  padded?: boolean;
  grey?: boolean;
  footer?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  modal?: boolean;
}

export function Screen({
  children,
  scroll = false,
  scrollEnabled = true,
  padded = true,
  grey = false,
  footer,
  contentStyle,
  modal = false,
}: ScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const padding = padded ? { paddingHorizontal: spacing.lg } : null;

  return (
    <PaperProvider>
      <SafeAreaView
        style={[
          styles.screen,
          { backgroundColor: grey ? colors.pageBgGrey : colors.pageBg },
        ]}
        edges={['top', 'bottom']}
      >
        {modal ? <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top + 24, backgroundColor: '#666666' }} /> : null}
        <KeyboardAvoidingView
          style={[styles.flex, modal ? { backgroundColor: colors.pageBg, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' } : null]}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {scroll ? (
            <ScrollView
              scrollEnabled={scrollEnabled}
              contentContainerStyle={[styles.content, padding, contentStyle]}
              keyboardDismissMode="on-drag"
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
          ) : (
            <View style={[styles.flex, padding, contentStyle]}>{children}</View>
          )}
          {footer ? (
            <View
              style={{
                paddingHorizontal: 40,
                paddingTop: 12,
                paddingBottom: 16,
                backgroundColor: grey ? colors.pageBgGrey : colors.pageBg,
              }}
            >
              {footer}
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </PaperProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  content: { flexGrow: 1, paddingBottom: spacing.xxxl },
});
