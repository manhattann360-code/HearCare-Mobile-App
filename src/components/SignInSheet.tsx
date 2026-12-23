import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '@/api/client';
import type { User } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { normalizeTzPhone } from '@/utils/time';
import { RADIUS, TYPOGRAPHY, useTheme } from '@/theme/tokens';
import { BottomSheet } from './BottomSheet';
import { Input } from './Input';
import { Button } from './Button';

export function PhoneVerifySheet({
  visible,
  onClose,
  onVerified,
  reason = 'booking',
}: {
  visible: boolean;
  onClose: () => void;
  onVerified: () => void;
  reason?: 'screening' | 'booking' | 'general';
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const setUser = useAuthStore((s) => s.setUser);
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phoneInput, setPhoneInput] = useState('');
  const [e164, setE164] = useState('');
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
    setError('');
    setLoading(true);
    try {
      const res = await api.post<{ ok: boolean; devCode?: string }>('/auth/phone/request-otp', {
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
      const res = await api.post<{ user: User }>('/auth/phone/verify-otp', {
        phone: e164,
        code: code.trim(),
      });
      setUser(res.user);
      setStep('phone');
      setCode('');
      setDevHint(null);
      onVerified();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setLoading(false);
    }
  };

  const helpCopy =
    reason === 'screening'
      ? t('auth.verifyPhoneScreeningBody')
      : reason === 'booking'
        ? t('auth.verifyPhoneBookingBody')
        : t('auth.verifyPhoneGeneralBody');

  return (
    <BottomSheet visible={visible} onClose={resetAndClose} title={t('auth.verifyPhoneTitle')}>
      {step === 'phone' ? (
        <View style={{ gap: 14 }}>
          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>{helpCopy}</Text>
          <Input
            label={t('auth.phoneTitle')}
            leftPrefix="+255"
            placeholder={t('auth.phonePlaceholder')}
            keyboardType="phone-pad"
            value={phoneInput}
            onChangeText={(v) => {
              setError('');
              setPhoneInput(v);
            }}
            error={error || undefined}
          />
          <Button label={t('auth.sendCode')} loading={loading} onPress={() => void sendOtp()} />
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
            onChangeText={(v) => {
              setError('');
              setCode(v);
            }}
            error={error || undefined}
          />
          <Button label={t('auth.verify')} loading={loading} onPress={() => void verify()} />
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

/** Backwards-compatible alias for existing callers */
export function SignInSheet({
  visible,
  onClose,
  onSignedIn,
}: {
  visible: boolean;
  onClose: () => void;
  onSignedIn: () => void;
}) {
  return (
    <PhoneVerifySheet
      visible={visible}
      onClose={onClose}
      onVerified={onSignedIn}
      reason="booking"
    />
  );
}
