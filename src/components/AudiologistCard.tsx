import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';
import type { AudiologistSummary } from '@/api/types';
import { Avatar } from './StateViews';
import { AppIcon } from './AppIcon';
import { Button } from './Button';
import { Card, Pill } from './Card';
import { BottomSheet } from './BottomSheet';
import { openPhone, openWhatsApp } from '@/utils/time';

export function ContactSheet({
  visible,
  onClose,
  clinicName,
  phone,
  whatsapp,
}: {
  visible: boolean;
  onClose: () => void;
  clinicName: string;
  phone: string;
  whatsapp?: string;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onClose} title={clinicName}>
      {!!phone && (
        <Text style={[TYPOGRAPHY.headlineSm, { color: colors.primary }]}>{phone}</Text>
      )}
      {!!phone && (
        <Button
          label={t('find.callNow')}
          icon="call"
          onPress={() => {
            onClose();
            openPhone(phone);
          }}
        />
      )}
      {!!(whatsapp || phone) && (
        <Button
          label={t('find.whatsapp')}
          variant="secondary"
          icon="chat"
          onPress={() => {
            onClose();
            openWhatsApp(whatsapp || phone);
          }}
        />
      )}
      <Button label={t('common.cancel')} variant="outline" onPress={onClose} />
    </BottomSheet>
  );
}

export function AudiologistCard({
  item,
  onBook,
  onOpenProfile,
  onCall,
}: {
  item: AudiologistSummary;
  onBook: () => void;
  onOpenProfile: () => void;
  onCall: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <Card style={{ gap: 14 }}>
      <Pressable onPress={onOpenProfile} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
        <Avatar uri={item.photoUrl} initials={item.initials} size={60} />
        <View style={{ flex: 1, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface, flex: 1 }]}>{item.name}</Text>
            <Pill label={t('common.verified')} tone="blue" icon="verified" />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <AppIcon name="local_hospital" size={18} color={colors.primary} />
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, flex: 1 }]}>
              {item.clinic.name} · {t('common.yearsExp', { count: item.yearsExperience })}
            </Text>
          </View>
        </View>
      </Pressable>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {item.services.slice(0, 3).map((s) => (
          <Pill key={s.id} label={s.name} tone="neutral" />
        ))}
        {item.acceptsInsurance.length > 0 && (
          <Pill
            label={item.acceptsInsurance
              .map((ins) => (ins === 'Cash' ? t('find.insuranceCash') : ins))
              .join(' · ')}
            tone="neutral"
          />
        )}
      </View>

      <View>
        <Pill
          label={
            item.nextSlot
              ? t('find.nextSlot', { label: item.nextSlot.label })
              : t('find.noSlotsSoon')
          }
          tone={item.nextSlot ? 'green' : 'neutral'}
          icon="schedule"
        />
      </View>

      <View style={styles.footer}>
        <Button
          label={t('find.book')}
          iconRight="arrow_forward"
          onPress={onBook}
          style={{ flex: 1 }}
        />
        <Pressable
          onPress={onCall}
          accessibilityRole="button"
          accessibilityLabel={t('find.callClinicName', { name: item.clinic.name })}
          style={({ pressed }) => [styles.callBtn, pressed && { backgroundColor: colors.surfaceVariant }]}
        >
          <AppIcon name="call" size={22} color={colors.onSurface} />
        </Pressable>
      </View>
    </Card>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingTop: 4,
    },
    callBtn: {
      width: SPACING.tapMin,
      height: SPACING.tapMin,
      borderRadius: RADIUS.default,
      borderWidth: 2,
      borderColor: colors.outline,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
