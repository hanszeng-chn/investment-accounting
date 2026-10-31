import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Sheet, RefIcon } from './reference';
import { AppText } from './text';
import { useTheme } from '../theme-provider';

export function SelectionSheet({ visible, title, options, selected, multiple = false, onClose, onConfirm }: {
  visible: boolean; title: string; options: { id: string; label: string; description?: string }[];
  selected: string[]; multiple?: boolean; onClose: () => void; onConfirm: (ids: string[]) => void;
}) {
  const { colors } = useTheme();
  const [draft, setDraft] = useState(selected);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) { setWasVisible(visible); if (visible) setDraft(selected); }
  return <Sheet visible={visible} onClose={onClose} header={<>
    <Pressable onPress={onClose} hitSlop={12}><AppText color={colors.textDescription}>取消</AppText></Pressable>
    <AppText variant="bodyLarge">{title}</AppText>
    <Pressable onPress={() => { onConfirm(draft); onClose(); }} hitSlop={12}><AppText color={colors.brand}>确定</AppText></Pressable>
  </>}>
    <View style={{ minHeight: 350 }}>
      {options.map(option => {
        const active = draft.includes(option.id);
        return <Pressable key={option.id} accessibilityRole={multiple ? 'checkbox' : 'radio'} accessibilityState={{ checked: active }}
          onPress={() => setDraft(multiple ? active ? draft.filter(id => id !== option.id) : [...draft, option.id] : [option.id])}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 64, paddingHorizontal: 8 }}>
          <RefIcon name={active ? 'selectedCircle' : 'unselectedCircle'} size={20} />
          <View style={{ flex: 1 }}><AppText>{option.label}</AppText>{option.description ? <AppText variant="caption" color={colors.textSub}>{option.description}</AppText> : null}</View>
          {!multiple && active ? <RefIcon name="checked" size={16} /> : null}
        </Pressable>;
      })}
    </View>
  </Sheet>;
}
