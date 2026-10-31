import { Pressable, StyleSheet } from 'react-native';

import { withAlpha } from '../color';
import { radius, spacing } from '../theme';
import { useTheme } from '../theme-provider';
import { AppText } from './text';

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
}

export function Chip({ label, selected, onPress }: ChipProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: selected
            ? withAlpha(colors.brand, 0.08)
            : colors.card,
          borderColor: selected
            ? withAlpha(colors.brand, 0.6)
            : colors.chip,
        },
      ]}
    >
      <AppText
        variant="footnote"
        color={selected ? colors.brand : colors.textDescription}
        weight="500"
      >
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
