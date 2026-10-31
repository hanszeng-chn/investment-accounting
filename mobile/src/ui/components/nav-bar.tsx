import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { spacing } from '../theme';
import { AppText } from './text';
import { RefIcon } from './reference';

interface NavBarProps {
  title?: string;
  onBack?: () => void;
  right?: ReactNode;
}

export function NavBar({ title, onBack, right }: NavBarProps) {
  return (
    <View style={styles.bar}>
      <View style={styles.side}>
        {onBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="返回"
            hitSlop={12}
            onPress={onBack}
            style={styles.iconButton}
          >
            <RefIcon name="back" />
          </Pressable>
        ) : null}
      </View>
      <AppText
        variant="bodyLarge"
        weight="500"
        numberOfLines={1}
        style={styles.title}
      >
        {title ?? ''}
      </AppText>
      <View style={[styles.side, styles.right]}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  side: {
    width: 64,
    flexDirection: 'row',
    alignItems: 'center',
  },
  right: {
    justifyContent: 'flex-end',
  },
  title: {
    flex: 1,
    textAlign: 'center',
  },
  iconButton: {
    padding: spacing.xs,
    marginLeft: -spacing.xs,
  },
});
