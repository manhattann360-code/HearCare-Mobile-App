import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '@/api/client';
import type { User } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { normalizeTzPhone } from '@/utils/time';
import { RADIUS, TYPOGRAPHY, useTheme } from '@/theme/tokens';
import { BottomSheet } from './BottomSheet';
import { Input } from './Input';
import { Button } from './Button';
import { AppIcon } from './AppIcon';

export function SignInSheet({
  visible,
  onClose,
  onSignedIn,
}: {
  visible: boolean;
  onClose: () => void;
  onSignedIn: () => void;
}) {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const setSession = useAuthStore((s) => s.setSession);
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phoneInput, setPhoneInput] = useState('');
  const [e164, setE164] = useState('');
  const [consent, setConsent] = useState(true);
  const [code, setCode] = useState('');
  const [devHint, setDevHint] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const resetAndClose = () => {
    setError('');
    setStep('phone');
    setCode('');
    setDevHint(null);
    onClose();
  };

  const sendOtp = async () => {
    const normalized = normalizeTzPhone(phoneInput);
    if (!normalized) {
      setError(t('auth.phoneInvalid'));
      return;
    }
    if (!consent) {
      setError(t('auth.consentRequired'));
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await api.post<{ ok: boolean; devCode?: string }>('/auth/request-otp', {
        phone: normalized,
      });
      setE164(normalized);
      setDevHint(res.devCode ?? null);
      setStep('otp');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setLoading(false);
    }
  };

  const verify = async () => {
    if (code.trim().length < 4) {
      setError(t('auth.otpInvalid'));
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await api.post<{ accessToken: string; refreshToken: string; user: User }>(
        '/auth/verify-otp',
        { phone: e164, code: code.trim() },
      );
      await setSession(res.accessToken, res.refreshToken, res.user);
      setStep('phone');
      setCode('');
      setDevHint(null);
      onSignedIn();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={resetAndClose} title={t('auth.signInToBook')}>
      {step === 'phone' ? (
        <View style={{ gap: 14 }}>
          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
            {t('auth.phoneHelp')}
          </Text>
          <Input
            label={t('auth.phoneTitle')}
            leftPrefix="+255"
            placeholder={t('auth.phonePlaceholder')}
            keyboardType="phone-pad"
            value={phoneInput}
            onChangeText={setPhoneInput}
            error={error || undefined}
          />
          <Pressable
            onPress={() => setConsent((c) => !c)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: consent }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}
          >
            <View
              style={{
                width: 24,
                height: 24,
                borderRadius: 6,
                borderWidth: 2,
                borderColor: consent ? colors.primary : colors.outline,
                backgroundColor: consent ? colors.primary : colors.surface,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {consent && <AppIcon name="check" size={16} color={colors.onPrimary} />}
            </View>
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface, flex: 1 }]}>
              {t('auth.consent')}
            </Text>
          </Pressable>
          <Button label={t('auth.sendCode')} loading={loading} onPress={sendOtp} />
          <Button
            label={t('specialist.entryShort')}
            variant="ghost"
            icon="medical_services"
            onPress={() => {
              resetAndClose();
              router.push('/specialist/register');
            }}
          />
        </View>
      ) : (
        <View style={{ gap: 14 }}>
          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
            {t('auth.otpSentTo', { phone: e164 })}
          </Text>
          {!!devHint && (
            <View
              style={{
                padding: 10,
                borderRadius: RADIUS.md,
                backgroundColor: colors.primaryContainer,
              }}
            >
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.onPrimaryContainer }]}>
                {t('auth.devSmsCode', { code: devHint })}
              </Text>
            </View>
          )}
          <Input
            label={t('auth.otpTitle')}
            placeholder="000000"
            keyboardType="number-pad"
            maxLength={6}
            value={code}
            onChangeText={setCode}
            error={error || undefined}
          />
          <Button label={t('auth.verify')} loading={loading} onPress={verify} />
          <Button
            label={t('auth.changeNumber')}
            variant="ghost"
            onPress={() => {
              setStep('phone');
              setError('');
            }}
          />
        </View>
      )}
    </BottomSheet>
  );
}
