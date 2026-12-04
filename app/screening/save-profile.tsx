import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import { useAuthStore } from '@/store/useAuthStore';
import { useScreeningSessionStore } from '@/store/useScreeningSessionStore';
import { finalizeThresholds } from '@/screening/audiometryEngine';
import { evaluateAudiometryLocally } from '@/screening/clinicalGrading';
import type { ProfileRelation } from '@/screening/types';
import { saveLocalScreening } from '@/utils/localScreenings';
import { TopBar } from '@/components/TopBar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { AppIcon } from '@/components/AppIcon';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function SaveProfileScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const user = useAuthStore((s) => s.user);
  const lang = useAuthStore((s) => s.language);
  const session = useScreeningSessionStore();

  const [relation, setRelation] = useState<ProfileRelation>(session.profile.relation || 'self');
  const [name, setName] = useState(session.profile.name || user?.name || '');
  const [ageText, setAgeText] = useState(session.profile.age ? String(session.profile.age) : '');
  const [saving, setSaving] = useState(false);

  const relations: Array<{ id: ProfileRelation; icon: string; label: string }> = [
    { id: 'self', icon: 'person', label: t('screening.relationSelf') },
    { id: 'family', icon: 'family_restroom', label: t('screening.relationFamily') },
    { id: 'child', icon: 'child_care', label: t('screening.relationChild') },
  ];

  const handleSave = async () => {
    setSaving(true);
    const parsedAge = parseInt(ageText.trim(), 10);
    const validAge =
      Number.isFinite(parsedAge) && parsedAge >= 1 && parsedAge <= 120 ? parsedAge : null;

    const cleanName = name.trim() || t('passport.defaultPatient');
    const profileInfo = { name: cleanName, age: validAge, relation };
    session.setProfile(profileInfo);

    const payload = {
      leftThresholds: finalizeThresholds(session.leftThresholds),
      rightThresholds: finalizeThresholds(session.rightThresholds),
      leftNoResponse: session.leftNoResponse,
      rightNoResponse: session.rightNoResponse,
      redFlags: session.redFlags,
      ambientNoiseDb: session.ambientNoiseDb,
      ambientNoiseZone: session.ambientNoiseZone,
      headphoneProfile: session.headphoneProfile,
      falsePositives: session.falsePositives,
      profile: profileInfo,
    };

    const localRes = evaluateAudiometryLocally(payload, lang);

    try {
      const res = await api.post<any>(
        '/screening/audiometry',
        {
          ...payload,
          guestId: user ? undefined : `guest-${Date.now()}`,
        },
        undefined,
         12000,
      );
      await saveLocalScreening(res);
      router.replace({
        pathname: '/screening/results',
        params: { resultData: JSON.stringify(res) },
      });
    } catch {
      await saveLocalScreening(localRes);
      router.replace({
        pathname: '/screening/results',
        params: { resultData: JSON.stringify(localRes) },
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar
        title={t('screening.saveProfileTitle')}
        hideBack
        right={
          <Pressable
            onPress={() => void handleSave()}
            disabled={saving}
            accessibilityRole="button"
            accessibilityLabel={t('common.save')}
            style={styles.checkBtn}
          >
            <AppIcon name="check" size={20} color={colors.primary} />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
          {t('screening.chooseProfileIcon')}
        </Text>

        <View style={styles.iconRow}>
          {relations.map((item) => {
            const active = relation === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setRelation(item.id)}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                style={styles.iconChoiceWrap}
              >
                <View
                  style={[
                    styles.iconCircle,
                    {
                      borderColor: active ? colors.primary : colors.outline,
                      backgroundColor: active ? colors.primaryContainer : colors.surface,
                    },
                  ]}
                >
                  <AppIcon
                    name={item.icon}
                    size={24}
                    color={active ? colors.primary : colors.onSurfaceVariant}
                  />
                </View>
                <Text
                  style={[
                    TYPOGRAPHY.labelSm,
                    { color: active ? colors.primary : colors.onSurfaceVariant },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Card style={styles.inputCard}>
          <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
            {t('screening.profileNameLabel')}
          </Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={t('screening.profileNamePlaceholder')}
            placeholderTextColor={colors.onSurfaceVariant}
            style={[styles.textInput, { color: colors.onSurface, borderColor: colors.outlineVariant }]}
          />
        </Card>

        <Card style={styles.inputCard}>
          <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
            {t('screening.profileAgeLabel')}
          </Text>
          <TextInput
            value={ageText}
            onChangeText={(val) => setAgeText(val.replace(/[^0-9]/g, '').slice(0, 3))}
            keyboardType="number-pad"
            placeholder={t('screening.profileAgePlaceholder')}
            placeholderTextColor={colors.onSurfaceVariant}
            style={[styles.textInput, styles.tabularNums, { color: colors.onSurface, borderColor: colors.outlineVariant }]}
          />
        </Card>

        <View style={{ marginTop: SPACING.sm }}>
          <Button
            label={saving ? t('screening.evaluating') : t('screening.saveAndViewResults')}
            onPress={() => void handleSave()}
            loading={saving}
            icon="check_circle"
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      padding: SPACING.lg,
      gap: SPACING.lg,
      paddingBottom: SPACING.xxl,
    },
    checkBtn: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconRow: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      gap: SPACING.md,
    },
    iconChoiceWrap: {
      alignItems: 'center',
      gap: 6,
    },
    iconCircle: {
      width: 60,
      height: 60,
      borderRadius: 30,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    inputCard: {
      gap: 8,
    },
    textInput: {
      ...TYPOGRAPHY.bodyLg,
      minHeight: 48,
      borderBottomWidth: 1,
      paddingVertical: 8,
    },
    tabularNums: {
      fontVariant: ['tabular-nums'],
    },
  });
