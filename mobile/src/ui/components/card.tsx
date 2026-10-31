import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { radius, spacing } from '../theme';
import { useTheme } from '../theme-provider';

interface CardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  muted?: boolean;
}

export function Card({ children, style, muted = false }: CardProps) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: muted ? colors.cardMuted : colors.card },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
});
