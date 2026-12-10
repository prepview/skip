import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useAuth } from '@/data/auth';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

type Mode = 'signUp' | 'signIn' | 'code' | 'reset' | 'newPassword';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AccountScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const auth = useAuth();
  const params = useLocalSearchParams<{ mode?: string; first?: string }>();
  const firstRun = params.first === '1';

  const [mode, setMode] = useState<Mode>(params.mode === 'signIn' ? 'signIn' : 'signUp');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const leave = () => (firstRun || !router.canGoBack() ? router.replace('/') : router.back());
  const go = (next: Mode) => {
    setError(null);
    setCode('');
    setMode(next);
  };

  const submit = async () => {
    const address = email.trim().toLowerCase();
    setError(null);
    if (!EMAIL.test(address)) return setError(t('account.errorEmail'));
    if ((mode === 'signUp' || mode === 'signIn' || mode === 'newPassword') && password.length < 8) return setError(t('account.errorPassword'));
    if (mode === 'signUp' && !consent) return setError(t('account.errorConsent'));
    if ((mode === 'code' || mode === 'newPassword') && !/^\d{6}$/.test(code.trim())) return setError(t('account.errorCode'));

    setBusy(true);
    const result =
      mode === 'signUp'
        ? await auth.signUp(address, password)
        : mode === 'signIn'
          ? await auth.signIn(address, password)
          : mode === 'code'
            ? await auth.confirmSignUp(address, code.trim())
            : mode === 'reset'
              ? await auth.requestReset(address)
              : await auth.confirmReset(address, code.trim(), password);
    setBusy(false);

    if (result.error) return setError(result.error);
    if (mode === 'signUp') return go('code');
    if (mode === 'reset') {
      setPassword('');
      return go('newPassword');
    }
    leave();
  };

  const title = { signUp: 'signUpTitle', signIn: 'signInTitle', code: 'codeTitle', reset: 'resetTitle', newPassword: 'newPasswordTitle' }[mode];
  const sub = { signUp: 'signUpSub', signIn: 'signInSub', code: 'codeSub', reset: 'resetSub', newPassword: 'newPasswordSub' }[mode];
  const action = { signUp: 'create', signIn: 'signIn', code: 'confirm', reset: 'sendCode', newPassword: 'savePassword' }[mode];
  const input = [styles.input, { backgroundColor: colors.surface, borderColor: colors.line, color: colors.text }];

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      keyboardShouldPersistTaps="handled"
      // Makes room for the keyboard and keeps the field being typed in visible above it.
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 28 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('account.back')}
        onPress={() => (mode === 'code' ? go('signUp') : mode === 'reset' || mode === 'newPassword' ? go('signIn') : leave())}
        style={styles.back}>
        <Icon name="back" size={24} color={colors.text} strokeWidth={1.75} />
      </Pressable>

      <View style={styles.head}>
        <Text variant="headline" accessibilityRole="header">
          {t(`account.${title}`)}
        </Text>
        <Text muted>{t(`account.${sub}`, { email: email.trim() })}</Text>
      </View>

      {mode !== 'code' && mode !== 'newPassword' && (
        <View style={styles.field}>
          <Text variant="small" muted>
            {t('account.email')}
          </Text>
          <TextInput
            accessibilityLabel={t('account.email')}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            style={input}
          />
        </View>
      )}

      {(mode === 'code' || mode === 'newPassword') && (
        <View style={styles.field}>
          <Text variant="small" muted>
            {t('account.code')}
          </Text>
          <TextInput
            accessibilityLabel={t('account.code')}
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
            style={[input, styles.code]}
          />
        </View>
      )}

      {(mode === 'signUp' || mode === 'signIn' || mode === 'newPassword') && (
        <View style={styles.field}>
          <Text variant="small" muted>
            {mode === 'newPassword' ? t('account.newPassword') : t('account.password')}
          </Text>
          <TextInput
            accessibilityLabel={mode === 'newPassword' ? t('account.newPassword') : t('account.password')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
            textContentType={mode === 'signIn' ? 'password' : 'newPassword'}
            placeholder={mode === 'signIn' ? undefined : t('account.passwordHint')}
            placeholderTextColor={colors.textMuted}
            style={input}
          />
        </View>
      )}

      {mode === 'signUp' && (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: consent }}
          onPress={() => setConsent(!consent)}
          style={styles.consent}>
          <View style={[styles.box, { borderColor: consent ? colors.accent : colors.lineStrong, backgroundColor: consent ? colors.accent : 'transparent' }]}>
            {consent && <Icon name="check" size={16} color={colors.onAccent} strokeWidth={2.5} />}
          </View>
          <Text variant="small" style={styles.flex}>
            {t('account.consent')}
          </Text>
        </Pressable>
      )}

      {!!error && (
        <Text variant="small" color={colors.heavy} accessibilityLiveRegion="polite" accessibilityRole="alert">
          {error}
        </Text>
      )}

      <Pressable accessibilityRole="button" disabled={busy} onPress={submit} style={[styles.primary, { backgroundColor: colors.inverse }]}>
        {busy ? (
          <ActivityIndicator color={colors.onInverse} />
        ) : (
          <Text variant="bodyStrong" color={colors.onInverse} style={styles.primaryLabel}>
            {t(`account.${action}`)}
          </Text>
        )}
      </Pressable>

      {mode === 'signUp' && <LinkButton label={t('account.haveAccount')} onPress={() => go('signIn')} />}
      {mode === 'signIn' && (
        <>
          <LinkButton label={t('account.forgot')} onPress={() => go('reset')} />
          <LinkButton label={t('account.needAccount')} onPress={() => go('signUp')} />
        </>
      )}
      {firstRun && (mode === 'signUp' || mode === 'signIn') && <LinkButton label={t('account.notNow')} muted onPress={leave} />}
    </ScrollView>
  );
}

function LinkButton({ label, onPress, muted }: { label: string; onPress: () => void; muted?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.link}>
      <Text variant="bodyStrong" color={muted ? colors.textMuted : colors.accent}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, gap: 16 },
  flex: { flex: 1 },
  back: { width: 44, height: 44, justifyContent: 'center' },
  head: { gap: 8, marginBottom: 4 },
  field: { gap: 6 },
  input: { minHeight: 52, borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, fontFamily: fonts.regular, fontSize: 16 },
  code: { fontSize: 24, letterSpacing: 6 },
  consent: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: 44, paddingVertical: 4 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  primary: { minHeight: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  primaryLabel: { fontSize: 16 },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
