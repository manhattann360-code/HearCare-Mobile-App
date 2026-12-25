import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import * as FileSystem from 'expo-file-system';
import { api, API_BASE } from '@/api/client';
import type { ClinicalRecord, RegisteredClinic, RegisteredClinicSpecialist } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { addMonthsIso, formatLongDate } from '@/utils/time';
import { addFollowUpToCalendar, cancelFollowUpRecordReminders } from '@/utils/reminders';
import { AppIcon } from '@/components/AppIcon';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { Card, Pill } from '@/components/Card';
import { Input } from '@/components/Input';
import { ClinicPickerSheet } from '@/components/ClinicPickerSheet';
import { ErrorState, SkeletonList } from '@/components/StateViews';
import { TopBar } from '@/components/TopBar';
import { AiExplanationCard } from '@/components/AiExplanationCard';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function ClinicalRecordDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const lang = useAuthStore((s) => s.language);
  const accessToken = useAuthStore((s) => s.accessToken);

  const query = useQuery({
    queryKey: ['clinical-record', id],
    queryFn: () => api.get<ClinicalRecord>(`/me/clinical-records/${id}`),
    enabled: !!id && !!accessToken,
  });

  const rec = query.data;

  const [editOpen, setEditOpen] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editClinic, setEditClinic] = useState('');
  const [editSpecialist, setEditSpecialist] = useState('');
  const [editVisitDate, setEditVisitDate] = useState('');
  const [editNextDate, setEditNextDate] = useState('');
  const [editNextReason, setEditNextReason] = useState('');
  const [editFindings, setEditFindings] = useState('');
  const [editPlan, setEditPlan] = useState('');

  const [imageViewerOpen, setImageViewerOpen] = useState(false);
  const [webImageUri, setWebImageUri] = useState<string | null>(null);
  const [openingPdf, setOpeningPdf] = useState(false);
  const [clinicPickerOpen, setClinicPickerOpen] = useState(false);
  const [linkingClinic, setLinkingClinic] = useState(false);

  const handleLinkClinic = async (
    clinic: RegisteredClinic,
    specialist: RegisteredClinicSpecialist | null,
  ) => {
    if (!rec) return;
    setLinkingClinic(true);
    try {
      await api.patch<ClinicalRecord>(`/me/clinical-records/${rec.id}`, {
        clinicId: clinic.id,
        audiologistId: specialist?.id ?? null,
      });
      await query.refetch();
      void qc.invalidateQueries({ queryKey: ['clinical-records'] });
      void qc.invalidateQueries({ queryKey: ['care-clinic'] });
      void qc.invalidateQueries({ queryKey: ['next-care'] });
      const label = [specialist?.name, clinic.name].filter(Boolean).join(' · ');
      Alert.alert(
        t('followUp.followUpClinicLinkedTitle'),
        t('followUp.followUpClinicLinkedBody', { clinic: label }),
      );
    } catch {
      Alert.alert(t('common.errorTitle'), t('common.errorBody'));
    } finally {
      setLinkingClinic(false);
    }
  };

  const isImageFile = Boolean(rec?.file?.mimeType.startsWith('image/'));
  const fileUrl = rec?.file ? `${API_BASE}${rec.file.downloadPath}` : null;

  // On web, <img> cannot send Authorization headers, so fetch authenticated blob URL.
  useEffect(() => {
    if (Platform.OS !== 'web' || !isImageFile || !fileUrl || !accessToken) {
      setWebImageUri(null);
      return;
    }
    let cancelled = false;
    let objectUrl: string | null = null;

    void fetch(fileUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then((r) => (r.ok ? r.blob() : null))
      .then((blob) => {
        if (cancelled || !blob) return;
        objectUrl = URL.createObjectURL(blob);
        setWebImageUri(objectUrl);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [fileUrl, isImageFile, accessToken]);

  const baseReportDate = rec ? rec.visitDate ?? rec.createdAt : null;
  const followUpDateIso = rec
    ? rec.nextFollowUpDate ?? (baseReportDate ? addMonthsIso(baseReportDate, 3) : null)
    : null;

  const openEdit = () => {
    if (!rec) return;
    setEditTitle(rec.title ?? '');
    setEditClinic(rec.clinicName ?? '');
    setEditSpecialist(rec.specialistName ?? '');
    setEditVisitDate(rec.visitDate ? rec.visitDate.slice(0, 10) : '');
    setEditNextDate(followUpDateIso ? followUpDateIso.slice(0, 10) : '');
    setEditNextReason(rec.nextFollowUpReason ?? '');
    setEditFindings(rec.findingsNotes ?? '');
    setEditPlan(rec.managementPlan ?? '');
    setEditOpen(true);
  };

  const saveEdit = async () => {
    if (!rec || !editTitle.trim()) return;
    setEditSaving(true);
    try {
      await api.patch<ClinicalRecord>(`/me/clinical-records/${rec.id}`, {
        title: editTitle.trim(),
        clinicName: editClinic.trim(),
        specialistName: editSpecialist.trim(),
        ...(editVisitDate.trim() ? { visitDate: editVisitDate.trim() } : {}),
        nextFollowUpDate: editNextDate.trim() ? editNextDate.trim() : null,
        nextFollowUpReason: editNextReason.trim(),
        findingsNotes: editFindings.trim(),
        managementPlan: editPlan.trim(),
      });
      setEditOpen(false);
      await query.refetch();
      void qc.invalidateQueries({ queryKey: ['clinical-records'] });
      void qc.invalidateQueries({ queryKey: ['next-care'] });
    } catch {
      Alert.alert(t('common.errorTitle'), t('common.errorBody'));
    } finally {
      setEditSaving(false);
    }
  };

  const handleOpenPdf = async () => {
    if (!rec?.file || !fileUrl || !accessToken) return;
    setOpeningPdf(true);
    try {
      if (Platform.OS === 'web') {
        const res = await fetch(fileUrl, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (!res.ok) throw new Error('Download failed');
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        window.open(blobUrl, '_blank', 'noopener,noreferrer');
      } else {
        const safeName = rec.file.fileName.replace(/[^a-zA-Z0-9._-]/g, '_') || `report_${rec.id}.pdf`;
        const localUri = `${FileSystem.cacheDirectory}${safeName}`;
        const result = await FileSystem.downloadAsync(fileUrl, localUri, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (result.status < 200 || result.status >= 300) {
          throw new Error('Download failed');
        }
        if (Platform.OS === 'android') {
          const contentUri = await FileSystem.getContentUriAsync(result.uri);
          await Linking.openURL(contentUri);
        } else {
          await Share.share({ url: result.uri, title: rec.file.fileName });
        }
      }
    } catch {
      Alert.alert(t('common.errorTitle'), t('followUp.openReportError'));
    } finally {
      setOpeningPdf(false);
    }
  };

  const handleAddCalendar = async () => {
    if (!rec || !followUpDateIso) return;
    const ok = await addFollowUpToCalendar({ ...rec, nextFollowUpDate: followUpDateIso }, lang);
    Alert.alert(
      t('followUp.addToCalendar'),
      ok ? t('followUp.addedToCalendar') : t('followUp.calendarUnavailable'),
    );
  };

  const handleDelete = () => {
    if (!rec) return;
    Alert.alert(t('followUp.deleteReport'), t('followUp.deleteReportConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('followUp.deleteReport'),
        style: 'destructive',
        onPress: async () => {
          await api.del(`/me/clinical-records/${rec.id}`);
          await cancelFollowUpRecordReminders(rec.id);
          void qc.invalidateQueries({ queryKey: ['clinical-records'] });
          void qc.invalidateQueries({ queryKey: ['next-care'] });
          router.back();
        },
      },
    ]);
  };

  const imageSource =
    Platform.OS === 'web'
      ? webImageUri
        ? { uri: webImageUri }
        : null
      : fileUrl && accessToken
        ? { uri: fileUrl, headers: { Authorization: `Bearer ${accessToken}` } }
        : null;

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('followUp.recordDetailTitle')} />

      {query.isLoading ? (
        <View style={{ padding: SPACING.page }}>
          <SkeletonList count={3} />
        </View>
      ) : query.isError || !rec ? (
        <View style={{ padding: SPACING.page }}>
          <ErrorState onRetry={() => void query.refetch()} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          <Card style={{ gap: SPACING.sm }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Pill
                label={
                  rec.source === 'clinic_outcome'
                    ? t('followUp.badgeClinicOutcome')
                    : t('followUp.badgeClinicReport')
                }
                tone="blue"
                icon="verified"
              />
            </View>

            <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onSurface }]}>{rec.title}</Text>

            {rec.visitDate && (
              <Text style={[TYPOGRAPHY.bodyMd, styles.tabularNums, { color: colors.onSurfaceVariant }]}>
                {formatLongDate(rec.visitDate, lang)}
              </Text>
            )}

            {(rec.specialistName || rec.clinicName) && (
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface }]}>
                {[rec.specialistName, rec.clinicName].filter(Boolean).join(' · ')}
              </Text>
            )}

            {/* Registered clinic follow-up connection status */}
            {rec.clinicMatched ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 4 }}>
                <Pill
                  label={t('followUp.clinicAutoLinkedBadge', { clinic: rec.clinicName })}
                  tone="green"
                  icon="verified"
                />
                <Pressable onPress={() => setClinicPickerOpen(true)} disabled={linkingClinic}>
                  <Text style={[TYPOGRAPHY.labelSm, { color: colors.primary }]}>
                    {t('followUp.changeClinicBtn')}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View
                style={{
                  marginTop: 6,
                  padding: SPACING.sm,
                  borderRadius: RADIUS.md,
                  backgroundColor: colors.warningContainer,
                  gap: 8,
                }}
              >
                <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onWarningContainer, fontSize: 13 }]}>
                  {t('followUp.clinicUnmatchedPrompt')}
                </Text>
                <Button
                  label={t('followUp.chooseFollowUpClinicBtn')}
                  icon="local_hospital"
                  variant="secondary"
                  loading={linkingClinic}
                  onPress={() => setClinicPickerOpen(true)}
                  style={{ minHeight: 44 }}
                />
              </View>
            )}
          </Card>

          {/* Uploaded Report Document (Image or PDF) */}
          {rec.file && isImageFile && accessToken && (
            <Card style={styles.documentCard}>
              <View style={styles.docHeaderRow}>
                <View style={styles.docTitleRow}>
                  <AppIcon name="description" size={20} color={colors.primary} />
                  <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                    {t('followUp.uploadedReportDocument')}
                  </Text>
                </View>
                <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]} numberOfLines={1}>
                  {(rec.file.sizeBytes / 1024).toFixed(0)} KB
                </Text>
              </View>

              <Pressable
                onPress={() => setImageViewerOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={t('followUp.viewFullReportBtn')}
                style={styles.imageFrame}
              >
                {imageSource ? (
                  <Image source={imageSource} style={styles.fullImage} resizeMode="contain" />
                ) : (
                  <View style={styles.imagePlaceholder}>
                    <ActivityIndicator color={colors.primary} />
                  </View>
                )}
              </Pressable>

              <View style={styles.docFooterRow}>
                <Text
                  style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant, flex: 1 }]}
                  numberOfLines={1}
                >
                  {rec.file.fileName}
                </Text>
                <Pressable
                  onPress={() => setImageViewerOpen(true)}
                  accessibilityRole="button"
                  style={styles.viewFullPill}
                >
                  <AppIcon name="open_in_full" size={16} color={colors.primary} />
                  <Text style={[TYPOGRAPHY.labelSm, { color: colors.primary }]}>
                    {t('followUp.viewFullReportBtn')}
                  </Text>
                </Pressable>
              </View>
            </Card>
          )}

          {rec.file && !isImageFile && (
            <Card style={styles.documentCard}>
              <View style={styles.docHeaderRow}>
                <View style={styles.docTitleRow}>
                  <AppIcon name="picture_as_pdf" size={22} color={colors.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={[TYPOGRAPHY.labelSm, { color: colors.primary }]}>
                      {t('followUp.uploadedReportDocument').toUpperCase()}
                    </Text>
                    <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]} numberOfLines={2}>
                      {rec.file.fileName}
                    </Text>
                  </View>
                </View>
              </View>
              <Text style={[TYPOGRAPHY.labelSm, styles.tabularNums, { color: colors.onSurfaceVariant }]}>
                {(rec.file.sizeBytes / 1024).toFixed(1)} KB · PDF
              </Text>
              <Button
                label={openingPdf ? t('followUp.openingReport') : t('followUp.openPdfReportBtn')}
                variant="secondary"
                icon="picture_as_pdf"
                loading={openingPdf}
                onPress={() => void handleOpenPdf()}
                style={{ minHeight: 48 }}
              />
            </Card>
          )}

          {!!rec.findingsNotes && (
            <Card style={{ gap: 6 }}>
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
                {t('followUp.findingsLabel')}
              </Text>
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface }]}>
                {rec.findingsNotes}
              </Text>
            </Card>
          )}

          {!!rec.managementPlan && (
            <Card style={{ gap: 6 }}>
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
                {t('followUp.managementLabel')}
              </Text>
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface }]}>
                {rec.managementPlan}
              </Text>
            </Card>
          )}

          <AiExplanationCard
            endpoint={`/me/clinical-records/${rec.id}/explain`}
            initialSummary={rec.aiSummary ?? null}
            variant="report"
            onExplained={() => {
              void qc.invalidateQueries({ queryKey: ['clinical-record', id] });
            }}
          />

          {/* Follow-Up Reminder below the AI summary (3 months after report date) */}
          {followUpDateIso && (
            <Card style={styles.followUpCard}>
              <View style={styles.reminderHeader}>
                <View style={styles.reminderIconBox}>
                  <AppIcon name="event_available" size={20} color={colors.primary} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[TYPOGRAPHY.labelSm, { color: colors.primary }]}>
                    {t('followUp.reminderSectionBadge')}
                  </Text>
                  <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                    {t('followUp.reminderNextTitle')}
                  </Text>
                </View>
              </View>

              <View style={styles.reminderDateBox}>
                <AppIcon name="calendar_month" size={18} color={colors.primary} />
                <Text
                  style={[
                    TYPOGRAPHY.titleMd,
                    styles.tabularNums,
                    { color: colors.onSurface, flex: 1 },
                  ]}
                >
                  {formatLongDate(followUpDateIso, lang)}
                </Text>
              </View>

              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                {rec.nextFollowUpReason?.trim() || t('followUp.reminderThreeMonthsSub')}
              </Text>

              {rec.remindersEnabled && (
                <View style={styles.reminderActiveRow}>
                  <AppIcon name="notifications_active" size={16} color={colors.primary} />
                  <Text style={[TYPOGRAPHY.labelSm, { color: colors.onPrimaryContainer, flex: 1 }]}>
                    {t('followUp.remindersActive')}
                  </Text>
                </View>
              )}

              <View style={{ gap: 8 }}>
                <Button
                  label={t('followUp.addToCalendar')}
                  variant="secondary"
                  icon="calendar_month"
                  onPress={() => void handleAddCalendar()}
                  style={{ minHeight: 48 }}
                />
                <Button
                  label={t('followUp.reminderBookBtn')}
                  variant="outline"
                  icon="local_hospital"
                  onPress={() => router.push('/(tabs)/doctors')}
                  style={{ minHeight: 48 }}
                />
              </View>
            </Card>
          )}

          <View style={{ gap: 10 }}>
            <Button
              label={t('followUp.editDetailsBtn')}
              variant="secondary"
              icon="edit"
              onPress={openEdit}
            />
            <Button
              label={t('followUp.deleteReport')}
              variant="outline"
              icon="delete"
              onPress={handleDelete}
            />
          </View>
        </ScrollView>
      )}

      <ClinicPickerSheet
        visible={clinicPickerOpen}
        selectedClinicId={rec?.clinicId ?? null}
        onSelect={(clinic, specialist) => void handleLinkClinic(clinic, specialist)}
        onClose={() => setClinicPickerOpen(false)}
      />

      {/* Fullscreen Image Viewer Modal */}
      <Modal
        visible={imageViewerOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setImageViewerOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <SafeAreaView edges={['top', 'bottom']} style={styles.modalSafe}>
            <View style={styles.modalTopBar}>
              <Text style={[TYPOGRAPHY.titleMd, { color: '#FFFFFF', flex: 1 }]} numberOfLines={1}>
                {rec?.file?.fileName || t('followUp.uploadedReportDocument')}
              </Text>
              <Pressable
                onPress={() => setImageViewerOpen(false)}
                accessibilityRole="button"
                accessibilityLabel={t('common.close')}
                style={styles.modalCloseBtn}
              >
                <AppIcon name="close" size={22} color="#FFFFFF" />
              </Pressable>
            </View>
            <ScrollView
              contentContainerStyle={styles.modalImageWrap}
              maximumZoomScale={3}
              minimumZoomScale={1}
              centerContent
            >
              {imageSource && (
                <Image source={imageSource} style={styles.modalImage} resizeMode="contain" />
              )}
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>

      <BottomSheet
        visible={editOpen}
        onClose={() => setEditOpen(false)}
        title={t('followUp.editDetailsTitle')}
      >
        <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ gap: 12 }}>
          <Input label={t('followUp.reportTitleLabel')} value={editTitle} onChangeText={setEditTitle} />
          <Input label={t('followUp.clinicNameLabel')} value={editClinic} onChangeText={setEditClinic} />
          <Input label={t('followUp.specialistNameLabel')} value={editSpecialist} onChangeText={setEditSpecialist} />
          <Input label={t('followUp.visitDateLabel')} placeholder="YYYY-MM-DD" value={editVisitDate} onChangeText={setEditVisitDate} />
          <Input label={t('followUp.nextFollowUpLabel')} placeholder="YYYY-MM-DD" value={editNextDate} onChangeText={setEditNextDate} />
          <Input label={t('followUp.nextCareReasonLabel')} value={editNextReason} onChangeText={setEditNextReason} />
          <Input label={t('followUp.findingsLabel')} value={editFindings} onChangeText={setEditFindings} multiline numberOfLines={3} />
          <Input label={t('followUp.managementLabel')} value={editPlan} onChangeText={setEditPlan} multiline numberOfLines={3} />
          <Button label={t('common.save')} loading={editSaving} onPress={() => void saveEdit()} />
        </ScrollView>
      </BottomSheet>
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
    tabularNums: {
      fontVariant: ['tabular-nums'],
    },
    documentCard: {
      gap: SPACING.sm,
    },
    docHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.sm,
    },
    docTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      flex: 1,
    },
    imageFrame: {
      borderRadius: RADIUS.md,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: colors.outlineVariant,
      backgroundColor: colors.surfaceVariant,
    },
    fullImage: {
      width: '100%',
      height: 360,
    },
    imagePlaceholder: {
      width: '100%',
      height: 240,
      alignItems: 'center',
      justifyContent: 'center',
    },
    docFooterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.sm,
    },
    viewFullPill: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      borderRadius: RADIUS.md,
      backgroundColor: colors.primaryContainer,
    },
    followUpCard: {
      gap: SPACING.md,
      borderLeftWidth: 4,
      borderLeftColor: colors.primary,
    },
    reminderHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
    },
    reminderIconBox: {
      width: 40,
      height: 40,
      borderRadius: RADIUS.md,
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
    },
    reminderDateBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: RADIUS.md,
      backgroundColor: colors.surfaceVariant,
    },
    reminderActiveRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: RADIUS.sm,
      backgroundColor: colors.primaryContainer,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(15, 23, 42, 0.96)',
    },
    modalSafe: {
      flex: 1,
    },
    modalTopBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      paddingHorizontal: SPACING.page,
      paddingVertical: SPACING.sm,
    },
    modalCloseBtn: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.full,
      backgroundColor: 'rgba(255, 255, 255, 0.16)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalImageWrap: {
      flexGrow: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: SPACING.md,
    },
    modalImage: {
      width: '100%',
      height: '100%',
      minHeight: 520,
    },
  });
