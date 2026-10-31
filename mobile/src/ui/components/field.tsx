import {
  BottomSheetTextInput,
  useBottomSheetInternal,
} from '@gorhom/bottom-sheet';
import { Ionicons } from '@expo/vector-icons';
import {
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { radius, spacing } from '../theme';
import { useTheme } from '../theme-provider';
import { AppText } from './text';

interface FieldProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  inlineLabel?: string;
  error?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  containerStyle?: StyleProp<ViewStyle>;
}

export function Field({
  label,
  inlineLabel,
  error,
  icon,
  containerStyle,
  multiline,
  ...props
}: FieldProps) {
  const { colors } = useTheme();
  const bottomSheet = useBottomSheetInternal(true);
  const Input = bottomSheet ? BottomSheetTextInput : TextInput;
  return (
    <View style={containerStyle}>
      {label ? (
        <View style={styles.labelRow}>
          {icon ? (
            <Ionicons name={icon} size={16} color={colors.textDescription} />
          ) : null}
          <AppText
            variant="footnote"
            color={colors.textDescription}
            weight="500"
          >
            {label}
          </AppText>
        </View>
      ) : null}
      <View
        style={[
          styles.inputBox,
          {
            backgroundColor: colors.cardMuted,
            borderColor: error ? colors.danger : 'transparent',
          },
          multiline ? styles.multilineBox : null,
          inlineLabel
            ? { flexDirection: 'row', alignItems: 'center', gap: 12 }
            : null,
        ]}
      >
        {inlineLabel ? (
          <AppText variant="bodyLarge">{inlineLabel}</AppText>
        ) : null}
        <Input
          {...props}
          multiline={multiline}
          placeholderTextColor={colors.placeholder}
          selectionColor={colors.brand}
          style={[
            styles.input,
            multiline ? styles.multilineInput : null,
            { color: colors.text },
            inlineLabel ? { flex: 1, textAlign: 'right' } : null,
          ]}
        />
      </View>
      {error ? (
        <AppText variant="caption" color={colors.danger} style={styles.error}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  inputBox: {
    minHeight: 60,
    borderRadius: radius.md,
    borderWidth: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  multilineBox: {
    minHeight: 96,
    paddingVertical: spacing.md,
  },
  input: {
    fontFamily: 'OPPO-Regular',
    fontSize: 16,
    lineHeight: 22,
    paddingVertical: 0,
  },
  multilineInput: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  error: {
    marginTop: spacing.xs,
  },
});
