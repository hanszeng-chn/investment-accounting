import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { getPreference, setPreference } from '@/data/repositories';
import { Sheet } from './reference';
import { AppText } from './text';
import { Chip } from './chip';
import { SelectionSheet } from './selection-sheet';
import { useTheme } from '../theme-provider';

export function Reminder({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const [frequency, setFrequency] = useState(() => getPreference('reminder:frequency') ?? 'weekly');
  const [day, setDay] = useState(() => getPreference('reminder:day') ?? '7');
  const [hour, setHour] = useState(() => getPreference('reminder:hour') ?? '20');
  const [timeOpen, setTimeOpen] = useState(false);
  const [hourOpen, setHourOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setFrequency(getPreference('reminder:frequency') ?? 'weekly');
      setDay(getPreference('reminder:day') ?? '7');
      setHour(getPreference('reminder:hour') ?? '20');
    }
  }
  const save = async () => {
    setSaving(true);
    try {
      const N = await import('expo-notifications');
      await N.setNotificationChannelAsync('ledger', { name: '记账提醒', importance: N.AndroidImportance.DEFAULT });
      const permissions = await N.requestPermissionsAsync();
      if (!permissions.granted) throw new Error('未获得通知权限，请在系统设置中允许通知后重试');
      const notification = await N.scheduleNotificationAsync({ content: { title: '投资记账', body: '盘点资产，更新你的长钱账本。' }, trigger: frequency === 'weekly' ? { type: N.SchedulableTriggerInputTypes.WEEKLY, weekday: Number(day) % 7 + 1, hour: Number(hour), minute: 0, channelId: 'ledger' } : { type: N.SchedulableTriggerInputTypes.MONTHLY, day: Number(day), hour: Number(hour), minute: 0, channelId: 'ledger' } });
      const previous = getPreference('reminder:id');
      if (previous) await N.cancelScheduledNotificationAsync(previous);
      setPreference('reminder:id', notification);
      setPreference('reminder:frequency', frequency); setPreference('reminder:day', day); setPreference('reminder:hour', hour);
      onClose();
    } catch (e) { Alert.alert('提醒未保存', e instanceof Error ? e.message : String(e)); }
    finally { setSaving(false); }
  };
  const weekday = ['一', '二', '三', '四', '五', '六', '日'][Number(day) - 1];
  return <>
    <Sheet visible={visible && !timeOpen && !hourOpen} onClose={() => { if (!timeOpen && !hourOpen) onClose(); }} header={<>
      <Pressable onPress={onClose}><AppText color={colors.textDescription}>取消</AppText></Pressable><AppText>设置提醒</AppText><Pressable disabled={saving} onPress={() => { void save(); }}><AppText color={colors.brand}>{saving ? '保存中' : '保存'}</AppText></Pressable>
    </>}>
      <AppText variant="footnote" color={colors.textDescription}>提醒频率</AppText>
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>{[['weekly', '每周'], ['monthly', '每月']].map(([v, label]) => <View key={v} style={{ flex: 1 }}><Chip label={label} selected={frequency === v} onPress={() => { setFrequency(v); setDay('1'); }} /></View>)}</View>
      <AppText variant="footnote" color={colors.textDescription} style={{ marginTop: 32 }}>提醒时间</AppText>
      <Pressable onPress={() => setTimeOpen(true)} style={{ backgroundColor: colors.cardMuted, padding: 16, marginTop: 16, marginBottom: 32, borderRadius: 8 }}><AppText>{frequency === 'weekly' ? `周${weekday}` : `每月 ${day} 日`} {hour}:00　›</AppText></Pressable>

      {getPreference('reminder:id') ? <Pressable onPress={() => { void import('expo-notifications').then(async N => { const id = getPreference('reminder:id'); if (id) await N.cancelScheduledNotificationAsync(id); setPreference('reminder:id', ''); onClose(); }).catch(e => Alert.alert('关闭失败', String(e))); }}><AppText color={colors.danger} style={{ textAlign: 'center', padding: 16 }}>关闭提醒</AppText></Pressable> : null}
    </Sheet>
    <SelectionSheet visible={timeOpen} title="提醒日期" selected={[day]} options={Array.from({ length: frequency === 'weekly' ? 7 : 28 }, (_, i) => ({ id: String(i + 1), label: frequency === 'weekly' ? `周${['一', '二', '三', '四', '五', '六', '日'][i]}` : `每月 ${i + 1} 日` }))} onClose={() => setTimeOpen(false)} onConfirm={ids => { setDay(ids[0]); setHourOpen(true); }} />
    <SelectionSheet visible={hourOpen} title="提醒时刻" selected={[hour]} options={Array.from({ length: 24 }, (_, i) => ({ id: String(i), label: `${String(i).padStart(2, '0')}:00` }))} onClose={() => setHourOpen(false)} onConfirm={ids => setHour(ids[0])} />
  </>;
}
