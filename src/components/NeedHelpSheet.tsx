import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '@/api/client';
import type { HelpRequestCategory } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { AppIcon } from '@/components/AppIcon';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

const CATEGORIES: { key: HelpRequestCategory; icon: string; labelKey: string }[] = [
  { key: 'hearing', icon: 'hearing', labelKey: 'followUp.helpHearing' },
  { key: 'hearing_aid', icon: 'hearing_aid', labelKey: 'followUp.helpHearingAid' },
  { key: 'bluetooth_phone', icon: 'bluetooth', labelKey: 'followUp.helpBluetooth' },
  { key: 'ear_problem', icon: 'medical_services', labelKey: 'followUp.helpEarProblem' },
  { key: 'appointment', icon: 'calendar_month', labelKey: 'followUp.helpAppointment' },
  { key: 'talk_to_clinic', icon: 'support_agent', labelKey: 'followUp.helpTalkClinic' },
];

export function NeedHelpButton({
  compact = false,
  floating = false,
}: {
  compact?: boolean;
  floating?: boolean;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t('followUp.needHelpBtn')}
        style={({ pressed }) => [
          styles.triggerBtn,
          compact && styles.triggerCompact,
          floating && styles.triggerFloating,
          pressed && { opacity: 0.85 },
        ]}
      >
        <AppIcon name="support_agent" size={18} color={colors.error} />
        <Text style={[TYPOGRAPHY.labelMd, { color: colors.error }]}>
          {t('followUp.needHelpBtn')}
        </Text>
      </Pressable>

      <NeedHelpSheet visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function NeedHelpSheet({
  visible,
  onClose,
  defaultCategory,
}: {
  visible: boolean;
  onClose: () => void;
  defaultCategory?: HelpRequestCategory;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const accessToken = useAuthStore((s) => s.accessToken);

  const [category, setCategory] = useState<HelpRequestCategory>(defaultCategory ?? 'hearing');
  const [message, setMessage] = useState('');
  const [preferredContact, setPreferredContact] = useState<'call' | 'whatsapp' | 'in_app'>('call');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!accessToken) {
      onClose();
      router.push('/(auth)/phone');
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/me/help-requests', {
        category,
        message: message.trim() || undefined,
        preferredContact,
      });
      void qc.invalidateQueries({ queryKey: ['next-care'] });
      void qc.invalidateQueries({ queryKey: ['help-requests'] });
      setMessage('');
      onClose();
      Alert.alert(t('followUp.helpSentTitle'), t('followUp.helpSentBody'));
    } catch (e) {
      Alert.alert(t('common.errorTitle'), e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('followUp.needHelpTitle')}
      footer={
        <Button
          label={t('followUp.sendHelpRequest')}
          icon="send"
          loading={submitting}
          onPress={() => void handleSubmit()}
        />
      }
    >
      <View style={{ gap: SPACING.md }}>
        <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
          {t('followUp.needHelpSub')}
        </Text>

        <View style={styles.grid}>
          {CATEGORIES.map((item) => {
            const active = category === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setCategory(item.key)}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                style={[styles.catChip, active && styles.catChipActive]}
              >
                <AppIcon
                  name={item.icon}
                  size={20}
                  color={active ? colors.onPrimary : colors.primary}
                />
                <Text
                  style={[
                    TYPOGRAPHY.labelMd,
                    { color: active ? colors.onPrimary : colors.onSurface, flex: 1 },
                  ]}
                  numberOfLines={2}
                >
                  {t(item.labelKey)}
                </Text>
                {active && <AppIcon name="check" size={18} color={colors.onPrimary} />}
              </Pressable>
            );
          })}
        </View>

        <Input
          label={t('followUp.noteOptional')}
          placeholder={t('followUp.helpMessagePlaceholder')}
          value={message}
          onChangeText={setMessage}
          multiline
          numberOfLines={3}
        />

        <View style={{ gap: SPACING.xs }}>
          <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
            {t('followUp.preferredContact')}
          </Text>
          <View style={styles.contactRow}>
            {(
              [
                { key: 'call', label: t('followUp.contactCall') },
                { key: 'whatsapp', label: t('followUp.contactWhatsapp') },
                { key: 'in_app', label: t('followUp.contactInApp') },
              ] as const
            ).map((opt) => {
              const active = preferredContact === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setPreferredContact(opt.key)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  style={[styles.contactChip, active && styles.contactChipActive]}
                >
                  <Text
                    style={[
                      TYPOGRAPHY.labelSm,
                      { color: active ? colors.onPrimary : colors.onSurface },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </BottomSheet>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    triggerBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 48,
      paddingHorizontal: 12,
      borderRadius: RADIUS.full,
      backgroundColor: colors.errorContainer,
      borderWidth: 1,
      borderColor: colors.error,
    },
    triggerCompact: {
      minHeight: 48,
      paddingHorizontal: 12,
    },
    triggerFloating: {
      minHeight: 48,
      paddingHorizontal: 16,
      elevation: 3,
    },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: SPACING.sm,
    },
    catChip: {
      width: '48.5%',
      minHeight: 56,
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.surface,
    },
    catChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    contactRow: {
      flexDirection: 'row',
      gap: SPACING.xs,
    },
    contactChip: {
      flex: 1,
      minHeight: 48,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.outline,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 8,
    },
    contactChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
  });

