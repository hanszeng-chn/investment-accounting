import {
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from 'react';
import {
  Image,
  Modal,
  Platform,
  useWindowDimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Menu, PaperProvider } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { todayISO, formatShortDate } from '@/domain/dates';
import { summarize } from '@/domain/ledger';
import { useLedgerStore } from '@/state/use-ledger-store';
import { useTheme } from '../theme-provider';
import { AppText, AmountText } from './text';

const icons = {
  back: require('../../../assets/reference/icon_back.webp'),
  eye: require('../../../assets/reference/icon_eye_open_24.webp'),
  eyeOff: require('../../../assets/reference/icon_eye_close_24.webp'),
  setting: require('../../../assets/reference/icon_setting.webp'),
  reminder: require('../../../assets/reference/ic_reminder_unset_16.webp'),
  question: require('../../../assets/reference/icon_question_12.webp'),
  edit: require('../../../assets/reference/icon_pencil.webp'),
  selectedCircle: require('../../../assets/reference/icon_checked_round_16.webp'),
  unselectedCircle: require('../../../assets/reference/icon_unchecked_round_16.webp'),
  share: require('../../../assets/reference/icon_nav_share.webp'),
  more: require('../../../assets/reference/icon_nav_more.png'),
  close: require('../../../assets/reference/ic_close_24_black.webp'),
  closeCircle: require('../../../assets/reference/ic_close_20.webp'),
  down: require('../../../assets/reference/icon_drop_down_12.webp'),
  expand: require('../../../assets/reference/ic_drop_down_16.webp'),
  add: require('../../../assets/reference/ic_add_stroke_16.webp'),
  enter: require('../../../assets/reference/icon_enter_16.webp'),
  checked: require('../../../assets/reference/icon_checked_16.webp'),
  money: require('../../../assets/reference/ic_money_16.png'),
  date: require('../../../assets/reference/ic_date_16.webp'),
  flow: require('../../../assets/reference/ic_money_io_32.webp'),
  wallet: require('../../../assets/reference/ic_wallet_32.webp'),
  pen: require('../../../assets/reference/ic_pen_16.png'),
  card: require('../../../assets/reference/ic_bank_card_16.webp'),
  type: require('../../../assets/reference/ic_asset_type_16.png'),
  reorder: require('../../../assets/reference/icon_reorder.webp'),
  archive: require('../../../assets/reference/ic_archive_24.webp'),
  delete: require('../../../assets/reference/icon_delete_account_record.webp'),
};
export function RefIcon({
  name,
  size = 24,
  color,
}: {
  name: keyof typeof icons;
  size?: number;
  color?: string;
}) {
  const { scheme } = useTheme();
  return (
    <Image
      source={icons[name]}
      style={{
        width: size,
        height: size,
        tintColor: color ?? (scheme === 'dark' ? '#BFBFBF' : undefined),
      }}
      resizeMode="contain"
    />
  );
}
export function IconButton({
  name,
  label,
  onPress,
}: {
  name: keyof typeof icons;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={(event) => {
        event.stopPropagation();
        onPress();
      }}
      hitSlop={10}
      style={s.iconButton}
    >
      <RefIcon name={name} />
    </Pressable>
  );
}
export function Sheet({
  visible,
  onClose,
  onAfterClose,
  title,
  children,
  header,
}: {
  visible: boolean;
  onClose: () => void;
  onAfterClose?: () => void;
  title?: string;
  children: ReactNode;
  header?: ReactNode;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const sheet = useRef<BottomSheet>(null);
  const [presented, setPresented] = useState(false);
  useEffect(() => {
    if (!visible) sheet.current?.close();
  }, [visible]);
  return (
    <Modal
      transparent
      visible={visible || presented}
      animationType="none"
      onRequestClose={() => sheet.current?.close()}
      onShow={() => setPresented(true)}
      onDismiss={onAfterClose}
    >
      {visible || presented ? (
        <GestureHandlerRootView style={{ flex: 1 }}>
          <PaperProvider>
            <BottomSheet
              ref={sheet}
              accessible={false}
              index={0}
              animateOnMount
              enableDynamicSizing
              enablePanDownToClose
              enableContentPanningGesture={false}
              maxDynamicContentSize={height * 0.9}
              handleComponent={null}
              keyboardBehavior="interactive"
              keyboardBlurBehavior="restore"
              backgroundStyle={{
                backgroundColor: colors.card,
                borderTopLeftRadius: 24,
                borderTopRightRadius: 24,
              }}
              backdropComponent={(props: BottomSheetBackdropProps) => (
                <BottomSheetBackdrop
                  {...props}
                  appearsOnIndex={0}
                  disappearsOnIndex={-1}
                  opacity={0.4}
                  pressBehavior="close"
                />
              )}
              onClose={() => {
                setPresented(false);
                onClose();
                if (Platform.OS !== 'ios') onAfterClose?.();
              }}
            >
              <BottomSheetScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{
                  paddingHorizontal: 16,
                  paddingBottom: Math.max(insets.bottom, 20),
                }}
              >
                <View style={s.sheetHead}>
                  {header ?? (
                    <>
                      <AppText variant="title">{title}</AppText>
                      <IconButton
                        name="closeCircle"
                        label="关闭"
                        onPress={() => sheet.current?.close()}
                      />
                    </>
                  )}
                </View>
                {children}
              </BottomSheetScrollView>
            </BottomSheet>
          </PaperProvider>
        </GestureHandlerRootView>
      ) : null}
    </Modal>
  );
}
export function UpdateSheet({
  assetId,
  visible,
  onClose,
  onSelect,
}: {
  assetId?: string;
  visible: boolean;
  onClose: () => void;
  onSelect: (type: 'TRANSFER' | 'TOTAL_ASSETS') => void;
}) {
  const { colors, scheme } = useTheme();
  const records = useLedgerStore((state) =>
    assetId ? state.recordsByAsset[assetId] : undefined,
  );
  const lastDate = summarize(records ?? []).asOf;
  const pendingSelection = useRef<(() => void) | null>(null);
  return (
    <Sheet
      visible={visible && !!assetId}
      onClose={onClose}
      header={<IconButton name="close" label="关闭" onPress={onClose} />}
      onAfterClose={() => {
        const select = pendingSelection.current;
        pendingSelection.current = null;
        select?.();
      }}
    >
      {lastDate && lastDate !== todayISO() ? (
        <View
          style={{
            backgroundColor: colors.cardMuted,
            padding: 16,
            borderRadius: 8,
            marginHorizontal: 8,
            marginBottom: 24,
          }}
        >
          <AppText variant="footnote" color={colors.textDescription}>
            上次更新资产（{formatShortDate(lastDate)}
            ）至今，是否有未记录的资金进出？
          </AppText>
        </View>
      ) : null}
      <View style={s.options}>
        {(
          [
            {
              type: 'TRANSFER',
              icon: 'flow',
              title: '有资金进出',
              hint: '记录投入/转出',
            },
            {
              type: 'TOTAL_ASSETS',
              icon: 'wallet',
              title: '没有资金进出',
              hint: '只更新资金金额',
            },
          ] as const
        ).map((item) => (
          <Pressable
            key={item.type}
            onPress={() => {
              pendingSelection.current = () => onSelect(item.type);
              onClose();
            }}
            style={[
              s.option,
              {
                backgroundColor:
                  scheme === 'dark'
                    ? colors.chip
                    : item.type === 'TRANSFER'
                      ? '#E8EAFF'
                      : '#FDF0E9',
              },
            ]}
          >
            <RefIcon name={item.icon} size={32} />
            <AppText variant="bodyLarge" style={{ marginTop: 14 }}>
              {item.title}
            </AppText>
            <AppText
              variant="caption"
              color={colors.textDescription}
              style={{ marginTop: 6 }}
            >
              {item.hint}
            </AppText>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}
export function DashedButton({
  title,
  onPress,
}: {
  title: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={[s.dashed, { borderColor: colors.separator }]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <RefIcon name="add" size={16} />
        <AppText color={colors.textDescription} variant="bodyLarge">{title}</AppText>
      </View>
    </Pressable>
  );
}
export function SectionLabel({
  title,
  icon,
}: {
  title: string;
  icon?: keyof typeof icons;
}) {
  const { colors } = useTheme();
  return (
    <View style={s.label}>
      {icon ? <RefIcon name={icon} size={16} /> : null}
      <AppText variant="footnote" color={colors.textDescription}>
        {title}
      </AppText>
    </View>
  );
}
export function DateField({
  value,
  onChange,
  plain = false,
}: {
  value: string;
  onChange: (date: string) => void;
  plain?: boolean;
}) {
  const { colors } = useTheme();
  const maxDate = todayISO();
  const clamp = (date: string) =>
    date < '2010-01-01' ? '2010-01-01' : date > maxDate ? maxDate : date;
  const [maxYear, maxMonth, maxDay] = maxDate.split('-').map(Number);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(clamp(value));
  const [y, m, d] = draft.split('-').map(Number);
  const setPart = (index: number, next: number) => {
    const parts = [y, m, d];
    parts[index] = next;
    if (parts[0] === maxYear) parts[1] = Math.min(parts[1], maxMonth);
    parts[2] = Math.min(parts[2], new Date(parts[0], parts[1], 0).getDate());
    setDraft(
      clamp(
        `${parts[0]}-${String(parts[1]).padStart(2, '0')}-${String(parts[2]).padStart(2, '0')}`,
      ),
    );
  };
  return (
    <>
      <Pressable
        onPress={() => {
          setDraft(clamp(value));
          setOpen(true);
        }}
        style={[
          s.date,
          { backgroundColor: plain ? 'transparent' : colors.card },
          plain ? { paddingHorizontal: 0 } : null,
        ]}
        accessibilityLabel="选择日期"
      >
        {plain ? null : <RefIcon name="date" size={16} />}
        <AppText variant="footnote">
          {value.slice(5).replace('-', '/')}{' '}
          {value === todayISO() ? '(今天)' : `(${value.slice(0, 4)})`}
        </AppText>
        <RefIcon name={plain ? 'enter' : 'down'} size={12} />
      </Pressable>
      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        header={
          <>
            <Pressable onPress={() => setOpen(false)}>
              <AppText color={colors.textSub}>取消</AppText>
            </Pressable>
            <AppText variant="bodyLarge">选择日期</AppText>
            <Pressable
              onPress={() => {
                onChange(draft);
                setOpen(false);
              }}
            >
              <AppText color={colors.brand}>确定</AppText>
            </Pressable>
          </>
        }
      >
        <View style={s.wheels}>
          {[
            Array.from({ length: maxYear - 2010 + 1 }, (_, i) => 2010 + i),
            Array.from(
              { length: y === maxYear ? maxMonth : 12 },
              (_, i) => i + 1,
            ),
            Array.from(
              {
                length:
                  y === maxYear && m === maxMonth
                    ? maxDay
                    : new Date(y, m, 0).getDate(),
              },
              (_, i) => i + 1,
            ),
          ].map((values, col) => (
            <DateWheel
              key={col}
              values={values}
              selected={[y, m, d][col]}
              unit={['年', '月', '日'][col]}
              onChange={(next) => setPart(col, next)}
            />
          ))}
        </View>
      </Sheet>
    </>
  );
}
function DateWheel({
  values,
  selected,
  unit,
  onChange,
}: {
  values: number[];
  selected: number;
  unit: string;
  onChange: (value: number) => void;
}) {
  const { colors } = useTheme();
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const index = values.indexOf(selected);
  useEffect(() => {
    ref.current?.scrollTo({ y: Math.max(0, index) * 44, animated: false });
  }, [index]);
  return (
    <View style={{ flex: 1, height: 220 }}>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 88,
          height: 44,
          left: 0,
          right: 0,
          backgroundColor: colors.chip,
          borderRadius: 8,
        }}
      />
      <ScrollView
        ref={ref}
        nestedScrollEnabled
        snapToInterval={44}
        decelerationRate="fast"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingVertical: 88 }}
        onMomentumScrollEnd={(event) => {
          const next =
            values[
              Math.max(
                0,
                Math.min(
                  values.length - 1,
                  Math.round(event.nativeEvent.contentOffset.y / 44),
                ),
              )
            ];
          onChange(next);
        }}
      >
        {values.map((n) => (
          <Pressable key={n} onPress={() => onChange(n)} style={s.wheelItem}>
            <AppText color={n === selected ? colors.text : colors.textSub}>
              {n} {unit}
            </AppText>
          </Pressable>
        ))}
      </ScrollView>
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 44, backgroundColor: colors.card, opacity: 0.8 }} />
      <View pointerEvents="none" style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 44, backgroundColor: colors.card, opacity: 0.8 }} />
    </View>
  );
}

export function Popover({
  visible,
  top,
  align,
  onClose,
  children,
  menuWidth = 250,
}: {
  visible: boolean;
  top: number;
  align: 'left' | 'right';
  onClose: () => void;
  children: ReactNode;
  menuWidth?: number;
}) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  // Paper owns menu presence, positioning and the complete enter/exit transition.
  return (
    <Menu
      visible={visible}
      anchor={{ x: align === 'left' ? 16 : width - menuWidth - 16, y: top }}
      onDismiss={onClose}
      statusBarHeight={0}
      contentStyle={{
        backgroundColor: colors.float,
        borderRadius: 12,
        paddingHorizontal: 16,
        paddingVertical: 0,
        width: menuWidth,
      }}
    >
      {children}
    </Menu>
  );
}

export function ValuationInput({
  amount,
  onChange,
  date,
  onDateChange,
  previous,
  label = '资产金额',
  compact = false,
}: {
  amount: string;
  onChange: (value: string) => void;
  date: string;
  onDateChange: (value: string) => void;
  previous?: string;
  label?: string;
  compact?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={[s.valuation, { backgroundColor: colors.cardMuted }]}>
      <DateField value={date} onChange={onDateChange} />
      <View style={[s.amountRow, compact ? { minHeight: 44 } : null]}>
        <AppText variant="bodyLarge">{label}</AppText>
        <View style={{ flex: 1 }}>
          <TextInput
            accessibilityLabel={label}
            value={amount}
            onChangeText={onChange}
            placeholder={previous ? `上次记录：${previous}` : '点击输入金额'}
            placeholderTextColor={colors.placeholder}
            keyboardType="decimal-pad"
            inputMode="decimal"
            style={[
              s.amountInput,
              { color: colors.text, fontSize: amount ? compact ? 18 : 24 : 13 },
            ]}
          />
        </View>
      </View>
    </View>
  );
}
export function Metric({
  label,
  value,
  color,
  align = 'left',
  size = 18,
  onHelp,
}: {
  label: string;
  value: string;
  color?: string;
  align?: 'left' | 'center' | 'right';
  size?: number;
  onHelp?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, gap: 5 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: align === 'right' ? 'flex-end' : align === 'center' ? 'center' : 'flex-start', gap: 3 }}><AppText
        variant="caption"
        color={colors.textDescription}
        numberOfLines={1}
        style={{ textAlign: align }}
      >
        {label}
      </AppText>{onHelp ? <Pressable accessibilityLabel={`${label}说明`} onPress={onHelp} hitSlop={8}><RefIcon name="question" size={12} /></Pressable> : null}</View>
      <AmountText
        value={value}
        size={size}
        color={color}
        style={{ textAlign: align }}
      />
    </View>
  );
}
const s = StyleSheet.create({
  iconButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetHead: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  options: {
    flexDirection: 'row',
    gap: 12,
    paddingBottom: 20,
    marginHorizontal: 8,
  },
  option: {
    flex: 1,
    borderRadius: 24,
    paddingVertical: 28,
    alignItems: 'center',
  },
  dashed: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 16,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  label: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    marginBottom: 12,
  },
  date: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },
  wheels: { flexDirection: 'row', marginBottom: 24 },
  wheelItem: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  valuation: { padding: 16, borderRadius: 12 },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    marginTop: 12,
  },
  amountInput: {
    textAlign: 'right',
    fontFamily: 'FustatFinance-SemiBold',
    paddingVertical: 10,
    minWidth: 100,
  },
});
