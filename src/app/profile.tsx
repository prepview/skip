import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';
import { useAuth } from '@/data/auth';
import { useDays } from '@/data/days';
import type { Region } from '@/data/drinks';
import { setReminder } from '@/data/reminders';
import { useSettings, type Reminder } from '@/data/settings';
import { useSync } from '@/data/sync';
import { useTheme, type ThemePreference } from '@/theme/ThemeProvider';

export default function ProfileScreen() {
  const { t } = useTranslation();
  const { colors, preference, setPreference } = useTheme();
  const insets = useSafeAreaInsets();
  const { region, update, weeklyGoal, reminder, reset } = useSettings();
  const auth = useAuth();
  const sync = useSync();
  const { wipe } = useDays();
  const [accountError, setAccountError] = useState<string | null>(null);

  // Leaving an account clears this phone, so the next person to sign in here never sees or inherits the log.
  const clearDevice = () => {
    wipe();
    reset();
    setReminder('off', { title: '', body: '' }).catch(() => false);
    router.replace('/');
  };
  const signOut = async () => {
    await sync.syncNow();
    await auth.signOut();
    clearDevice();
  };
  const deleteAccount = async () => {
    const result = await auth.deleteAccount();
    if (result.error) return setAccountError(result.error);
    clearDevice();
  };
  const confirmDelete = () => {
    // The browser preview has no native alert buttons, so it uses the browser's own confirm box.
    if (Platform.OS === 'web') {
      if (window.confirm(`${t('account.deleteTitle')}\n\n${t('account.deleteBody')}`)) deleteAccount();
      return;
    }
    Alert.alert(t('account.deleteTitle'), t('account.deleteBody'), [
      { text: t('account.cancel'), style: 'cancel' },
      { text: t('account.deleteConfirm'), style: 'destructive', onPress: deleteAccount },
    ]);
  };
  const [denied, setDenied] = useState(false);

  const reminderOptions: { value: Reminder; label: string }[] = [
    { value: 'evening', label: t('reminder.short.evening') },
    { value: 'morning', label: t('reminder.short.morning') },
    { value: 'off', label: t('reminder.short.off') },
  ];
  const changeReminder = async (next: Reminder) => {
    const allowed = await setReminder(next, {
      title: 'Skip',
      body: next === 'morning' ? t('reminder.morningSub') : t('reminder.eveningSub'),
    }).catch(() => false);
    // If the phone refuses notifications the setting stays off, with a line saying why.
    setDenied(!allowed);
    update({ reminder: allowed ? next : 'off' });
  };

  const regionOptions: { value: Region; label: string }[] = [
    { value: 'eu', label: t('profile.regions.eu') },
    { value: 'uk', label: t('profile.regions.uk') },
    { value: 'us', label: t('profile.regions.us') },
  ];
  const appearance: { value: ThemePreference; label: string }[] = [
    { value: 'system', label: t('profile.system') },
    { value: 'light', label: t('profile.light') },
    { value: 'dark', label: t('profile.dark') },
  ];

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32 }]}>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}>
        <Icon name="back" color={colors.accent} strokeWidth={1.75} />
        <Text variant="bodyStrong" color={colors.accent} style={styles.backLabel}>
          {t('profile.back')}
        </Text>
      </Pressable>

      <Text variant="display" accessibilityRole="header">
        {t('profile.title')}
      </Text>

      <View style={styles.group}>
        <Text variant="label" muted style={styles.groupLabel}>
          {t('profile.goal')}
        </Text>
        <Pressable accessibilityRole="button" onPress={() => router.push('/plan')} style={[styles.list, styles.row, { backgroundColor: colors.surface }]}>
          <Text style={styles.rowLabel}>
            {weeklyGoal == null ? t('profile.goalNone') : t('profile.goalValue', { count: weeklyGoal })}
          </Text>
          <Icon name="forward" size={20} color={colors.textMuted} strokeWidth={1.75} />
        </Pressable>
      </View>

      <View style={styles.group}>
        <Text variant="label" muted style={styles.groupLabel}>
          {t('profile.reminder')}
        </Text>
        <Segmented label={t('profile.reminder')} options={reminderOptions} value={reminder} onChange={changeReminder} />
        {denied && (
          <Text variant="small" muted style={styles.groupLabel}>
            {t('profile.reminderDenied')}
          </Text>
        )}
      </View>

      <View style={styles.group}>
        <Text variant="label" muted style={styles.groupLabel}>
          {t('profile.appearance')}
        </Text>
        <Segmented label={t('profile.appearance')} options={appearance} value={preference} onChange={setPreference} />
      </View>

      <View style={styles.group}>
        <Text variant="label" muted style={styles.groupLabel}>
          {t('profile.region')}
        </Text>
        <Segmented label={t('profile.region')} options={regionOptions} value={region} onChange={(next) => update({ region: next })} />
      </View>

      <View style={styles.group}>
        <Text variant="label" muted style={styles.groupLabel}>
          {t('account.section')}
        </Text>
        {auth.session ? (
          <>
            <View style={[styles.list, { backgroundColor: colors.surface }]}>
              <View style={styles.row}>
                <Text style={[styles.rowLabel, styles.flex]} numberOfLines={1}>
                  {auth.email}
                </Text>
                <Text variant="small" muted>
                  {sync.status === 'syncing' ? t('account.syncing') : sync.status === 'error' ? '' : t('account.synced')}
                </Text>
              </View>
              <Pressable accessibilityRole="button" onPress={signOut} style={[styles.row, { borderTopWidth: 1, borderTopColor: colors.line }]}>
                <Text style={styles.rowLabel}>{t('account.signOut')}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={confirmDelete} style={[styles.row, { borderTopWidth: 1, borderTopColor: colors.line }]}>
                <Text style={styles.rowLabel} color={colors.heavy}>
                  {t('account.delete')}
                </Text>
              </Pressable>
            </View>
            <Text variant="small" muted style={styles.groupLabel}>
              {sync.status === 'error' ? t('account.syncError') : t('account.signOutNote')}
            </Text>
            {!!accountError && (
              <Text variant="small" color={colors.heavy} style={styles.groupLabel} accessibilityRole="alert">
                {accountError}
              </Text>
            )}
          </>
        ) : (
          <>
            <Pressable accessibilityRole="button" onPress={() => router.push('/account')} style={[styles.list, styles.row, { backgroundColor: colors.surface }]}>
              <Text style={styles.rowLabel}>{t('account.signedOut')}</Text>
              <Icon name="forward" size={20} color={colors.textMuted} strokeWidth={1.75} />
            </Pressable>
            <Text variant="small" muted style={styles.groupLabel}>
              {t('account.signedOutSub')}
            </Text>
          </>
        )}
      </View>

      <Text variant="small" muted style={styles.version}>
        {t('profile.version', { version: Constants.expoConfig?.version ?? '0.1.0' })}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, gap: 20 },
  flex: { flex: 1 },
  back: { flexDirection: 'row', alignItems: 'center', minHeight: 44, alignSelf: 'flex-start', paddingRight: 12 },
  backLabel: { fontSize: 16 },
  group: { gap: 8 },
  groupLabel: { paddingHorizontal: 4 },
  list: { borderRadius: 20, paddingHorizontal: 16 },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rowLabel: { fontSize: 16 },
  version: { textAlign: 'center' },
});
