import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { api, ApiError } from '@/api/client';
import type { ClinicalRecord, ClinicalRecordCategory } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { eatDateStr } from '@/utils/time';
import { scheduleFollowUpRecordReminders } from '@/utils/reminders';
import { AppIcon } from '@/components/AppIcon';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Input } from '@/components/Input';
import { TopBar } from '@/components/TopBar';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

const CATEGORIES: { key: ClinicalRecordCategory; labelKey: string }[] = [
  { key: 'audiogram', labelKey: 'followUp.catAudiogram' },
  { key: 'ent_report', labelKey: 'followUp.catEnt' },
  { key: 'hearing_aid', labelKey: 'followUp.catHearingAid' },
  { key: 'follow_up_plan', labelKey: 'followUp.catFollowUp' },
  { key: 'other', labelKey: 'followUp.catOther' },
];

type PickedFile = {
  uri: string;
  name: string;
  mimeType: string;
  file?: File;
};

export default function UploadClinicalReportScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const accessToken = useAuthStore((s) => s.accessToken);
  const lang = useAuthStore((s) => s.language);

  const [pickedFile, setPickedFile] = useState<PickedFile | null>(null);
  const [remindersEnabled, setRemindersEnabled] = useState(true);
  const [manualMode, setManualMode] = useState(false);

  // Optional manual fields (only shown if user expands "Enter details manually")
  const [category, setCategory] = useState<ClinicalRecordCategory>('audiogram');
  const [title, setTitle] = useState('');
  const [clinicName, setClinicName] = useState('');
  const [specialistName, setSpecialistName] = useState('');
  const [visitDate, setVisitDate] = useState(() => eatDateStr(new Date()));
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [nextFollowUpReason, setNextFollowUpReason] = useState('');
  const [findingsNotes, setFindingsNotes] = useState('');
  const [managementPlan, setManagementPlan] = useState('');

  const [submitting, setSubmitting] = useState(false);

  const appendFileToForm = (fd: FormData, file: PickedFile) => {
    if (Platform.OS === 'web' && file.file) {
      fd.append('file', file.file, file.name);
    } else {
      fd.append('file', {
        uri: file.uri,
        name: file.name,
        type: file.mimeType,
      } as any);
    }
  };

  const pickImage = async (useCamera: boolean) => {
    const perm = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(t('common.errorTitle'), 'Camera or photo permission is required.');
      return;
    }
    const res = useCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];
    setPickedFile({
      uri: asset.uri,
      name: asset.fileName || `report_${Date.now()}.jpg`,
      mimeType: asset.mimeType || 'image/jpeg',
    });
  };

  const pickPdf = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*'],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];
    setPickedFile({
      uri: asset.uri,
      name: asset.name || `report_${Date.now()}.pdf`,
      mimeType: asset.mimeType || 'application/pdf',
      file: (asset as any).file,
    });
  };

  const handleUpload = async () => {
    if (!accessToken) {
      router.replace('/(auth)/login');
      return;
    }
    if (!pickedFile && !title.trim()) {
      Alert.alert(t('common.errorTitle'), t('followUp.uploadPickRequired'));
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('remindersEnabled', String(remindersEnabled));
      fd.append('autoExtract', String(Boolean(pickedFile)));

      if (pickedFile) {
        appendFileToForm(fd, pickedFile);
      }
      if (manualMode) {
        fd.append('category', category);
        if (title.trim()) fd.append('title', title.trim());
        if (visitDate.trim()) fd.append('visitDate', visitDate.trim());
        if (clinicName.trim()) fd.append('clinicName', clinicName.trim());
        if (specialistName.trim()) fd.append('specialistName', specialistName.trim());
        if (nextFollowUpDate.trim()) fd.append('nextFollowUpDate', nextFollowUpDate.trim());
        if (nextFollowUpReason.trim()) fd.append('nextFollowUpReason', nextFollowUpReason.trim());
        if (findingsNotes.trim()) fd.append('findingsNotes', findingsNotes.trim());
        if (managementPlan.trim()) fd.append('managementPlan', managementPlan.trim());
      }

      const saved = await api.postForm<ClinicalRecord>('/me/clinical-records', fd);
      if (saved.nextFollowUpDate && saved.remindersEnabled) {
        void scheduleFollowUpRecordReminders(saved, lang);
      }
      void qc.invalidateQueries({ queryKey: ['clinical-records'] });
      void qc.invalidateQueries({ queryKey: ['next-care'] });
      router.replace(`/passport/record/${saved.id}`);
    } catch (e) {
      Alert.alert(t('common.errorTitle'), e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('followUp.uploadTitle')} />
      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
          {t('followUp.uploadSmartHint')}
        </Text>

        {/* File Picker Card */}
        <Card style={{ gap: SPACING.md }}>
          <View style={styles.pickerRow}>
            <Pressable
              onPress={() => void pickImage(true)}
              disabled={submitting}
              style={styles.pickBtn}
            >
              <AppIcon name="photo_camera" size={22} color={colors.primary} />
              <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurface }]}>
                {t('followUp.pickPhoto')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => void pickImage(false)}
              disabled={submitting}
              style={styles.pickBtn}
            >
              <AppIcon name="photo_library" size={22} color={colors.primary} />
              <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurface }]}>
                {t('followUp.pickGallery')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => void pickPdf()}
              disabled={submitting}
              style={styles.pickBtn}
            >
              <AppIcon name="description" size={22} color={colors.primary} />
              <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurface }]}>
                {t('followUp.pickPdf')}
              </Text>
            </Pressable>
          </View>

          {pickedFile ? (
            <View style={styles.filePreview}>
              {pickedFile.mimeType.startsWith('image/') ? (
                <Image source={{ uri: pickedFile.uri }} style={styles.thumb} />
              ) : (
                <View style={styles.pdfThumb}>
                  <AppIcon name="picture_as_pdf" size={24} color={colors.primary} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]} numberOfLines={1}>
                  {pickedFile.name}
                </Text>
                <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                  {t('followUp.uploadAutoDetectBadge')}
                </Text>
              </View>
              <Pressable
                onPress={() => setPickedFile(null)}
                disabled={submitting}
                style={{ padding: 6 }}
              >
                <AppIcon name="close" size={20} color={colors.onSurfaceVariant} />
              </Pressable>
            </View>
          ) : (
            <View style={styles.aiNoteBox}>
              <AppIcon name="auto_awesome" size={18} color={colors.primary} />
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onPrimaryContainer, flex: 1, fontSize: 13 }]}>
                {t('followUp.uploadAutoDetectNote')}
              </Text>
            </View>
          )}
        </Card>

        {/* Reminders Toggle */}
        <Card style={styles.switchRow}>
          <AppIcon name="notifications_active" size={22} color={colors.primary} />
          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface, flex: 1 }]}>
            {t('followUp.enableReminders')}
          </Text>
          <Switch
            value={remindersEnabled}
            onValueChange={setRemindersEnabled}
            disabled={submitting}
            trackColor={{ false: colors.outline, true: colors.primary }}
            thumbColor={colors.onPrimary}
          />
        </Card>

        {/* Primary Action */}
        {submitting ? (
          <Card soft style={styles.analyzingCard}>
            <ActivityIndicator color={colors.primary} />
            <Text style={[TYPOGRAPHY.labelMd, { color: colors.onPrimaryContainer, flex: 1 }]}>
              {pickedFile ? t('followUp.analyzingReport') : t('common.continue')}
            </Text>
          </Card>
        ) : (
          <Button
            label={pickedFile ? t('followUp.uploadAndAnalyzeBtn') : t('followUp.saveReportBtn')}
            icon={pickedFile ? 'auto_awesome' : 'upload_file'}
            disabled={!pickedFile && !manualMode}
            onPress={() => void handleUpload()}
          />
        )}

        {/* Optional collapsible manual entry */}
        <Pressable
          onPress={() => setManualMode((v) => !v)}
          disabled={submitting}
          accessibilityRole="button"
          style={styles.manualToggle}
        >
          <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
            {manualMode ? t('followUp.hideManualToggle') : t('followUp.enterManuallyToggle')}
          </Text>
          <AppIcon
            name={manualMode ? 'expand_less' : 'expand_more'}
            size={20}
            color={colors.primary}
          />
        </Pressable>

        {manualMode && (
          <Card style={{ gap: SPACING.md }}>
            <View style={{ gap: 8 }}>
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
                {t('followUp.reportCategoryLabel')}
              </Text>
              <View style={styles.catRow}>
                {CATEGORIES.map((c) => {
                  const active = category === c.key;
                  return (
                    <Pressable
                      key={c.key}
                      onPress={() => setCategory(c.key)}
                      style={[
                        styles.catChip,
                        active && { backgroundColor: colors.primary, borderColor: colors.primary },
                      ]}
                    >
                      <Text
                        style={[
                          TYPOGRAPHY.labelSm,
                          { color: active ? colors.onPrimary : colors.onSurface },
                        ]}
                      >
                        {t(c.labelKey)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <Input
              label={t('followUp.reportTitleLabel')}
              placeholder="e.g. PTA & Tympanometry"
              value={title}
              onChangeText={setTitle}
            />
            <Input
              label={t('followUp.clinicNameLabel')}
              placeholder="e.g. Muhimbili National Hospital"
              value={clinicName}
              onChangeText={setClinicName}
            />
            <Input
              label={t('followUp.specialistNameLabel')}
              placeholder="e.g. Dr. Asha Mushi"
              value={specialistName}
              onChangeText={setSpecialistName}
            />
            <Input
              label={t('followUp.visitDateLabel')}
              placeholder="YYYY-MM-DD"
              value={visitDate}
              onChangeText={setVisitDate}
            />
            <Input
              label={t('followUp.nextFollowUpLabel')}
              placeholder="YYYY-MM-DD"
              value={nextFollowUpDate}
              onChangeText={setNextFollowUpDate}
            />
            <Input
              label={t('followUp.nextCareReasonLabel')}
              placeholder={t('followUp.nextCareReasonPlaceholder')}
              value={nextFollowUpReason}
              onChangeText={setNextFollowUpReason}
            />
            <Input
              label={t('followUp.findingsLabel')}
              value={findingsNotes}
              onChangeText={setFindingsNotes}
              multiline
              numberOfLines={3}
            />
            <Input
              label={t('followUp.managementLabel')}
              value={managementPlan}
              onChangeText={setManagementPlan}
              multiline
              numberOfLines={3}
            />
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      padding: SPACING.page,
      gap: SPACING.md,
      paddingBottom: SPACING.xxl,
    },
    pickerRow: {
      flexDirection: 'row',
      gap: 8,
    },
    pickBtn: {
      flex: 1,
      minHeight: 72,
      borderRadius: RADIUS.default,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.surfaceVariant,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: 6,
    },
    filePreview: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      padding: 10,
      borderRadius: RADIUS.md,
      backgroundColor: colors.primaryContainer,
    },
    thumb: {
      width: 48,
      height: 48,
      borderRadius: RADIUS.sm,
      backgroundColor: colors.surface,
    },
    pdfThumb: {
      width: 48,
      height: 48,
      borderRadius: RADIUS.sm,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    aiNoteBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
      padding: 12,
      borderRadius: RADIUS.md,
      backgroundColor: colors.primaryContainer,
    },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    analyzingCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: 56,
    },
    manualToggle: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
    },
    catRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    catChip: {
      minHeight: 48,
      paddingHorizontal: 12,
      borderRadius: RADIUS.full,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.surfaceVariant,
      justifyContent: 'center',
    },
  });
