import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

import { typography } from '../theme';
import { useTheme } from '../theme-provider';

type TextVariant = keyof typeof typography;

interface AppTextProps extends TextProps {
  variant?: TextVariant;
  color?: string;
  weight?: TextStyle['fontWeight'];
}

export function AppText({
  variant = 'body',
  color,
  weight,
  style,
  ...props
}: AppTextProps) {
  const { colors } = useTheme();
  return (
    <Text
      {...props}
      style={[
        styles.base,
        typography[variant],
        {
          color: color ?? colors.text,
          fontFamily:
            variant === 'amount'
              ? 'FustatFinance-SemiBold'
              : weight === '700' || weight === 'bold'
                ? 'OPPO-Bold'
                : weight === '500' ||
                    variant === 'title' ||
                    variant === 'headline'
                  ? 'OPPO-Medium'
                  : 'OPPO-Regular',
        },
        weight ? { fontWeight: weight } : null,
        style,
      ]}
    />
  );
}

export function AmountText({
  value,
  color,
  size = 26,
  ...props
}: AppTextProps & { value: string; size?: number }) {
  return (
    <AppText
      {...props}
      color={color}
      variant="amount"
      style={[
        { fontSize: size, lineHeight: Math.round(size * 1.1) },
        props.style,
      ]}
    >
      {value}
    </AppText>
  );
}

const styles = StyleSheet.create({
  base: {
    includeFontPadding: false,
  },
});
