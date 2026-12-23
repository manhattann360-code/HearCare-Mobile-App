import React, { useState } from 'react';
import {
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
  const [detectedDates, setDetectedDates] = useState<string[]>([]);
  const [category, setCategory] = useState<ClinicalRecordCategory>('audiogram');
  const [title, setTitle] = useState('');
  const [clinicName, setClinicName] = useState('');
  const [specialistName, setSpecialistName] = useState('');
  const [visitDate, setVisitDate] = useState(() => eatDateStr(new Date()));
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [nextFollowUpReason, setNextFollowUpReason] = useState('');
  const [findingsNotes, setFindingsNotes] = useState('');
  const [managementPlan, setManagementPlan] = useState('');
  const [remindersEnabled, setRemindersEnabled] = useState(true);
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

  const tryExtractPdfHints = async (file: PickedFile) => {
    if (file.mimeType !== 'application/pdf' || !accessToken) return;
    try {
      const fd = new FormData();
      appendFileToForm(fd, file);
      const hints = await api.postForm<{
        suggestedVisitDate: string | null;
        suggestedFollowUpDate: string | null;
        detectedDates: string[];
      }>('/me/clinical-records/extract-hints', fd);
      if (hints.detectedDates?.length) {
        setDetectedDates(hints.detectedDates);
        if (hints.suggestedVisitDate) setVisitDate(hints.suggestedVisitDate);
        if (hints.suggestedFollowUpDate) setNextFollowUpDate(hints.suggestedFollowUpDate);
      }
    } catch {
      /* non-fatal hint extraction */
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
    setDetectedDates([]);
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
    const nextFile: PickedFile = {
      uri: asset.uri,
      name: asset.name || `report_${Date.now()}.pdf`,
      mimeType: asset.mimeType || 'application/pdf',
      file: (asset as any).file,
    };
    setPickedFile(nextFile);
    if (!title.trim() && asset.name) {
      setTitle(asset.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 100));
    }
    void tryExtractPdfHints(nextFile);
  };

  const handleSave = async () => {
    if (!accessToken) {
      router.push({ pathname: '/(auth)/phone', params: { redirectTo: '/passport/upload' } });
      return;
    }
    if (!title.trim()) {
      Alert.alert(t('common.errorTitle'), t('followUp.reportTitleLabel'));
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('category', category);
      fd.append('title', title.trim());
      fd.append('visitDate', visitDate.trim());
      if (clinicName.trim()) fd.append('clinicName', clinicName.trim());
      if (specialistName.trim()) fd.append('specialistName', specialistName.trim());
      if (nextFollowUpDate.trim()) fd.append('nextFollowUpDate', nextFollowUpDate.trim());
      if (nextFollowUpReason.trim()) fd.append('nextFollowUpReason', nextFollowUpReason.trim());
      if (findingsNotes.trim()) fd.append('findingsNotes', findingsNotes.trim());
      if (managementPlan.trim()) fd.append('managementPlan', managementPlan.trim());
      fd.append('remindersEnabled', String(remindersEnabled));
      if (pickedFile) {
        appendFileToForm(fd, pickedFile);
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
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
          {t('followUp.uploadSubtitle')}
        </Text>

        {/* File Picker Actions */}
        <Card style={{ gap: SPACING.sm }}>
          <View style={styles.pickerRow}>
            <Pressable onPress={() => void pickImage(true)} style={styles.pickBtn}>
              <AppIcon name="photo_camera" size={20} color={colors.primary} />
              <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurface }]}>
                {t('followUp.pickPhoto')}
              </Text>
            </Pressable>
            <Pressable onPress={() => void pickImage(false)} style={styles.pickBtn}>
              <AppIcon name="photo_library" size={20} color={colors.primary} />
              <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurface }]}>
                {t('followUp.pickGallery')}
              </Text>
            </Pressable>
            <Pressable onPress={() => void pickPdf()} style={styles.pickBtn}>
              <AppIcon name="description" size={20} color={colors.primary} />
              <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurface }]}>
                {t('followUp.pickPdf')}
              </Text>
            </Pressable>
          </View>

          {pickedFile && (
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
                  {pickedFile.mimeType}
                </Text>
              </View>
              <Pressable onPress={() => setPickedFile(null)} style={{ padding: 6 }}>
                <AppIcon name="close" size={20} color={colors.onSurfaceVariant} />
              </Pressable>
            </View>
          )}

          {detectedDates.length > 0 && (
            <View style={styles.hintBox}>
              <Text style={[TYPOGRAPHY.labelSm, { color: colors.onPrimaryContainer }]}>
                {t('followUp.detectedDatesHint')}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {detectedDates.map((d) => (
                  <Pressable
                    key={d}
                    onPress={() => setNextFollowUpDate(d)}
                    style={styles.dateChip}
                  >
                    <Text style={[TYPOGRAPHY.labelSm, { color: colors.primary }]}>{d}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </Card>

        {/* Category */}
        <View style={{ gap: SPACING.xs }}>
          <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
            {t('followUp.categoryLabel')}
          </Text>
          <View style={styles.chipWrap}>
            {CATEGORIES.map((c) => {
              const active = category === c.key;
              return (
                <Pressable
                  key={c.key}
                  onPress={() => setCategory(c.key)}
                  style={[styles.catChip, active && styles.catChipActive]}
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
          placeholder={t('followUp.reportTitlePlaceholder')}
          value={title}
          onChangeText={setTitle}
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
          label={t('followUp.clinicNameLabel')}
          value={clinicName}
          onChangeText={setClinicName}
        />

        <Input
          label={t('followUp.specialistNameLabel')}
          value={specialistName}
          onChangeText={setSpecialistName}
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

        <Card style={styles.switchRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
              {t('followUp.enableReminders')}
            </Text>
          </View>
          <Switch
            value={remindersEnabled}
            onValueChange={setRemindersEnabled}
            trackColor={{ false: colors.outline, true: colors.primary }}
          />
        </Card>

        <Button
          label={t('followUp.saveReportBtn')}
          icon="check"
          loading={submitting}
          onPress={() => void handleSave()}
        />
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
      gap: SPACING.xs,
    },
    pickBtn: {
      flex: 1,
      minHeight: 56,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.surfaceVariant,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      paddingVertical: 8,
    },
    filePreview: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      padding: SPACING.sm,
      borderRadius: RADIUS.md,
      backgroundColor: colors.surfaceVariant,
    },
    thumb: {
      width: 48,
      height: 48,
      borderRadius: RADIUS.sm,
    },
    pdfThumb: {
      width: 48,
      height: 48,
      borderRadius: RADIUS.sm,
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
    },
    hintBox: {
      gap: SPACING.xs,
      padding: SPACING.sm,
      borderRadius: RADIUS.md,
      backgroundColor: colors.primaryContainer,
    },
    dateChip: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: RADIUS.full,
      backgroundColor: colors.surface,
    },
    chipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: SPACING.xs,
    },
    catChip: {
      minHeight: 40,
      paddingHorizontal: 12,
      borderRadius: RADIUS.full,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    catChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.md,
    },
  });

