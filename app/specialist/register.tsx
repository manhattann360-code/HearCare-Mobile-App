import React, { useMemo, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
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
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '@/api/client';
import type {
  Lang,
  Region,
  Service,
  SpecialistApplicationResponse,
  WeeklyHour,
} from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { normalizeTzPhone } from '@/utils/time';
import { TopBar } from '@/components/TopBar';
import { Input } from '@/components/Input';
import { Button } from '@/components/Button';
import { Card, Chip } from '@/components/Card';
import { BottomSheet } from '@/components/BottomSheet';
import { AppIcon } from '@/components/AppIcon';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

const TIME_OPTIONS: string[] = [];
for (let h = 6; h <= 21; h++) {
  TIME_OPTIONS.push(`${String(h).padStart(2, '0')}:00`);
  if (h < 21) TIME_OPTIONS.push(`${String(h).padStart(2, '0')}:30`);
}

const DEFAULT_WEEKDAYS: WeeklyHour[] = [1, 2, 3, 4, 5].map((dayOfWeek) => ({
  dayOfWeek,
  start: '09:00',
  end: '16:00',
}));

const MON_SAT_HOURS: WeeklyHour[] = [1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
  dayOfWeek,
  start: '08:00',
  end: '17:00',
}));

export default function SpecialistRegisterScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const lang = useAuthStore((s) => s.language);
  const user = useAuthStore((s) => s.user);

  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1 — Personal & Photo (pre-filled from Google + verified phone)
  const [photo, setPhoto] = useState<{ uri: string; name: string; type: string } | null>(null);
  const [name, setName] = useState(user?.name ?? '');
  const [roleKey, setRoleKey] = useState<'audiologist' | 'ent' | 'pediatric'>('audiologist');
  const [contactPhone, setContactPhone] = useState(user?.phone ?? '');
  const [yearsExp, setYearsExp] = useState('');
  const [gender, setGender] = useState<'unspecified' | 'female' | 'male'>('unspecified');
  const [languages, setLanguages] = useState<Lang[]>(['en', 'sw']);
  const [bio, setBio] = useState('');

  // Step 2 — Facility & Services
  const [facilityName, setFacilityName] = useState('');
  const [regionId, setRegionId] = useState('');
  const [regionName, setRegionName] = useState('');
  const [district, setDistrict] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [clinicPhone, setClinicPhone] = useState('');
  const [serviceIds, setServiceIds] = useState<string[]>([]);

  // Step 3 — Schedule
  const [weeklyHours, setWeeklyHours] = useState<WeeklyHour[]>(DEFAULT_WEEKDAYS);
  const [slotMinutes, setSlotMinutes] = useState(60);

  // UI state
  const [regionModalOpen, setRegionModalOpen] = useState(false);
  const [timePicker, setTimePicker] = useState<{
    dayOfWeek: number;
    field: 'start' | 'end';
  } | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const regionsQuery = useQuery({
    queryKey: ['regions'],
    queryFn: () => api.get<Region[]>('/regions'),
  });

  const servicesQuery = useQuery({
    queryKey: ['services', lang],
    queryFn: () => api.get<Service[]>('/services'),
  });

  const daysList = useMemo(
    () => [
      { dow: 1, label: t('specialist.days.mon') },
      { dow: 2, label: t('specialist.days.tue') },
      { dow: 3, label: t('specialist.days.wed') },
      { dow: 4, label: t('specialist.days.thu') },
      { dow: 5, label: t('specialist.days.fri') },
      { dow: 6, label: t('specialist.days.sat') },
      { dow: 0, label: t('specialist.days.sun') },
    ],
    [t],
  );

  const roleValue =
    roleKey === 'ent'
      ? 'ENT Doctor'
      : roleKey === 'pediatric'
        ? 'Pediatric Audiologist'
        : 'Audiologist';

  const pickPhoto = async () => {
    try {
      // Lazy-load so dev clients built without ExponentImagePicker still render this route cleanly.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const ImagePicker = require('expo-image-picker') as typeof import('expo-image-picker');
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) return;
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        const mime = asset.mimeType || 'image/jpeg';
        const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
        setPhoto({
          uri: asset.uri,
          name: asset.fileName || `specialist.${ext}`,
          type: mime,
        });
      }
    } catch {
      setError(t('specialist.photoUnavailable'));
    }
  };

  const toggleLanguage = (code: Lang) => {
    setError('');
    setLanguages((prev) =>
      prev.includes(code) ? prev.filter((x) => x !== code) : [...prev, code],
    );
  };

  const toggleService = (id: string) => {
    setError('');
    setServiceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const toggleDay = (dow: number, enabled: boolean) => {
    setError('');
    if (enabled) {
      setWeeklyHours((prev) => [...prev, { dayOfWeek: dow, start: '09:00', end: '16:00' }]);
    } else {
      setWeeklyHours((prev) => prev.filter((w) => w.dayOfWeek !== dow));
    }
  };

  const updateDayTime = (dow: number, field: 'start' | 'end', value: string) => {
    setError('');
    setWeeklyHours((prev) =>
      prev.map((w) => (w.dayOfWeek === dow ? { ...w, [field]: value } : w)),
    );
    setTimePicker(null);
  };

  const handleBack = () => {
    setError('');
    if (step > 1) {
      setStep((s) => (s - 1) as 1 | 2 | 3);
    } else {
      router.back();
    }
  };

  const nextFromStep1 = () => {
    if (name.trim().length < 2) {
      setError(t('specialist.errName'));
      return;
    }
    if (!normalizeTzPhone(contactPhone)) {
      setError(t('specialist.errPhone'));
      return;
    }
    if (!languages.length) {
      setError(t('specialist.errLanguages'));
      return;
    }
    setError('');
    setStep(2);
  };

  const nextFromStep2 = () => {
    if (facilityName.trim().length < 2) {
      setError(t('specialist.errFacility'));
      return;
    }
    if (!regionId) {
      setError(t('specialist.errRegion'));
      return;
    }
    if (!serviceIds.length) {
      setError(t('specialist.errServices'));
      return;
    }
    setError('');
    setStep(3);
  };

  const submitApplication = async () => {
    if (!weeklyHours.length) {
      setError(t('specialist.errHours'));
      return;
    }
    if (weeklyHours.some((w) => w.start >= w.end)) {
      setError(t('specialist.errHoursRange'));
      return;
    }

    const normalizedPhone = normalizeTzPhone(contactPhone);
    if (!normalizedPhone) {
      setError(t('specialist.errPhone'));
      return;
    }

    setError('');
    setLoading(true);
    try {
      const payload = {
        name: name.trim(),
        title: roleValue,
        contactPhone: normalizedPhone,
        facilityName: facilityName.trim(),
        regionId,
        district: district.trim(),
        addressLine: addressLine.trim(),
        clinicPhone: clinicPhone.trim() ? (normalizeTzPhone(clinicPhone) ?? clinicPhone.trim()) : '',
        serviceIds,
        languages,
        gender,
        yearsExperience: yearsExp ? Math.min(70, Math.max(0, Number(yearsExp) || 0)) : 0,
        bio: bio.trim(),
        slotMinutes,
        weeklyHours,
      };

      let res: SpecialistApplicationResponse;
      if (photo) {
        const formData = new FormData();
        formData.append('payload', JSON.stringify(payload));
        if (Platform.OS === 'web') {
          const blob = await fetch(photo.uri).then((r) => r.blob());
          formData.append('photo', blob, photo.name);
        } else {
          formData.append('photo', {
            uri: photo.uri,
            name: photo.name,
            type: photo.type,
          } as any);
        }
        res = await api.postForm<SpecialistApplicationResponse>('/specialist-applications', formData);
      } else {
        res = await api.post<SpecialistApplicationResponse>('/specialist-applications', payload);
      }

      await queryClient.invalidateQueries({ queryKey: ['specialist-me'] });
      if (useAuthStore.getState().accessToken) {
        await queryClient.refetchQueries({ queryKey: ['specialist-me'] }).catch(() => {});
      }
      router.replace({
        pathname: '/specialist/success',
        params: {
          name: res.name,
          title: res.title,
          facilityName: res.facilityName,
          contactPhone: res.contactPhone,
        },
      });
    } catch (e) {
      if (e instanceof ApiError && e.code === 'APPLICATION_EXISTS') {
        await queryClient.invalidateQueries({ queryKey: ['specialist-me'] });
        if (useAuthStore.getState().accessToken) {
          await queryClient.refetchQueries({ queryKey: ['specialist-me'] }).catch(() => {});
        }
        router.replace('/specialist/status');
        return;
      }
      setError(e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('specialist.title')} step={step} totalSteps={3} onBack={handleBack} />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {step === 1 && (
            <View style={styles.section}>
              <View style={{ gap: 4 }}>
                <Text style={[TYPOGRAPHY.headlineMd, { color: colors.onBackground }]}>
                  {t('specialist.step1Title')}
                </Text>
                <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                  {t('specialist.step1Sub')}
                </Text>
              </View>

              {/* Verified Google & Phone summary */}
              {(user?.email || user?.phone) && (
                <Card soft style={{ gap: 6 }}>
                  {!!user?.email && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <AppIcon name="account_circle" size={18} color={colors.primary} />
                      <Text style={[TYPOGRAPHY.labelMd, { color: colors.onPrimaryContainer, flex: 1 }]} numberOfLines={1}>
                        {user.email}
                      </Text>
                    </View>
                  )}
                  {!!user?.phone && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <AppIcon name="verified" size={18} color={colors.success} />
                      <Text style={[TYPOGRAPHY.labelMd, { color: colors.success }]}>
                        {t('auth.phoneVerifiedBadge')}: {user.phone}
                      </Text>
                    </View>
                  )}
                </Card>
              )}

              {/* Optional Photo Picker */}
              <View style={styles.photoRow}>
                <Pressable
                  onPress={() => void pickPhoto()}
                  accessibilityRole="button"
                  accessibilityLabel={t('specialist.photoLabel')}
                  style={styles.photoCircle}
                >
                  {photo ? (
                    <Image source={{ uri: photo.uri }} style={styles.photoImg} />
                  ) : (
                    <AppIcon name="photo_camera" size={28} color={colors.primary} />
                  )}
                </Pressable>
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
                    {t('specialist.photoLabel')}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
                    <Pressable onPress={() => void pickPhoto()} style={styles.smallActionBtn}>
                      <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
                        {photo ? t('specialist.photoChange') : t('specialist.photoAdd')}
                      </Text>
                    </Pressable>
                    {photo && (
                      <Pressable onPress={() => setPhoto(null)} style={styles.smallActionBtn}>
                        <Text style={[TYPOGRAPHY.labelMd, { color: colors.error }]}>
                          {t('specialist.photoRemove')}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              </View>

              <Input
                label={t('specialist.fullName')}
                placeholder={t('specialist.fullNamePlaceholder')}
                value={name}
                onChangeText={(v) => {
                  setError('');
                  setName(v);
                }}
              />

              <View style={{ gap: 8 }}>
                <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
                  {t('specialist.roleLabel')}
                </Text>
                <View style={styles.chipRow}>
                  {(
                    [
                      ['audiologist', t('specialist.roleAudiologist')],
                      ['ent', t('specialist.roleEnt')],
                      ['pediatric', t('specialist.rolePediatric')],
                    ] as const
                  ).map(([k, lbl]) => (
                    <Chip
                      key={k}
                      label={lbl}
                      selected={roleKey === k}
                      onPress={() => setRoleKey(k)}
                    />
                  ))}
                </View>
              </View>

              {user?.phoneVerified && user.phone ? (
                <View style={{ gap: 6 }}>
                  <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
                    {t('specialist.contactPhone')}
                  </Text>
                  <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14 }}>
                    <AppIcon name="verified" size={20} color={colors.success} />
                    <Text style={[TYPOGRAPHY.bodyLg, { color: colors.onSurface, flex: 1 }]}>
                      {user.phone}
                    </Text>
                    <Text style={[TYPOGRAPHY.labelSm, { color: colors.success }]}>
                      {t('common.verified')}
                    </Text>
                  </Card>
                </View>
              ) : (
                <Input
                  label={t('specialist.contactPhone')}
                  hint={t('specialist.contactPhoneHint')}
                  leftPrefix="TZ +255"
                  placeholder={t('auth.phonePlaceholder')}
                  keyboardType="phone-pad"
                  value={contactPhone}
                  onChangeText={(v) => {
                    setError('');
                    setContactPhone(v);
                  }}
                />
              )}

              <View style={styles.twoCol}>
                <Input
                  containerStyle={{ flex: 1 }}
                  label={t('specialist.yearsExp')}
                  placeholder="5"
                  keyboardType="number-pad"
                  maxLength={2}
                  value={yearsExp}
                  onChangeText={(v) => setYearsExp(v.replace(/\D/g, ''))}
                />
              </View>

              <View style={{ gap: 8 }}>
                <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
                  {t('specialist.gender')}
                </Text>
                <View style={styles.chipRow}>
                  {(
                    [
                      ['unspecified', t('specialist.genderAny')],
                      ['female', t('specialist.genderFemale')],
                      ['male', t('specialist.genderMale')],
                    ] as const
                  ).map(([k, lbl]) => (
                    <Chip
                      key={k}
                      label={lbl}
                      selected={gender === k}
                      onPress={() => setGender(k)}
                    />
                  ))}
                </View>
              </View>

              <View style={{ gap: 8 }}>
                <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
                  {t('specialist.languages')}
                </Text>
                <View style={styles.chipRow}>
                  <Chip
                    label="English"
                    selected={languages.includes('en')}
                    onPress={() => toggleLanguage('en')}
                  />
                  <Chip
                    label="Kiswahili"
                    selected={languages.includes('sw')}
                    onPress={() => toggleLanguage('sw')}
                  />
                </View>
              </View>

              <Input
                label={t('specialist.bioLabel')}
                placeholder={t('specialist.bioPlaceholder')}
                multiline
                numberOfLines={3}
                maxLength={300}
                value={bio}
                onChangeText={setBio}
                style={{ minHeight: 84, textAlignVertical: 'top' }}
              />
            </View>
          )}

          {step === 2 && (
            <View style={styles.section}>
              <View style={{ gap: 4 }}>
                <Text style={[TYPOGRAPHY.headlineMd, { color: colors.onBackground }]}>
                  {t('specialist.step2Title')}
                </Text>
                <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                  {t('specialist.step2Sub')}
                </Text>
              </View>

              <Input
                label={t('specialist.facilityName')}
                placeholder={t('specialist.facilityPlaceholder')}
                leftIcon="local_hospital"
                value={facilityName}
                onChangeText={(v) => {
                  setError('');
                  setFacilityName(v);
                }}
              />

              <View style={{ gap: 8 }}>
                <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
                  {t('specialist.region')}
                </Text>
                <Pressable
                  onPress={() => setRegionModalOpen(true)}
                  accessibilityRole="button"
                  style={styles.selectBox}
                >
                  <AppIcon name="location_on" size={20} color={colors.primary} />
                  <Text
                    style={[
                      TYPOGRAPHY.bodyLg,
                      {
                        flex: 1,
                        color: regionName ? colors.onSurface : colors.onSurfaceVariant,
                      },
                    ]}
                  >
                    {regionName || t('specialist.selectRegion')}
                  </Text>
                  <AppIcon name="chevron_right" size={20} color={colors.onSurfaceVariant} />
                </Pressable>
              </View>

              <Input
                label={t('specialist.district')}
                placeholder={t('specialist.districtPlaceholder')}
                value={district}
                onChangeText={setDistrict}
              />

              <Input
                label={t('specialist.address')}
                placeholder={t('specialist.addressPlaceholder')}
                value={addressLine}
                onChangeText={setAddressLine}
              />

              <Input
                label={t('specialist.clinicPhone')}
                leftPrefix="TZ +255"
                placeholder={t('auth.phonePlaceholder')}
                keyboardType="phone-pad"
                value={clinicPhone}
                onChangeText={setClinicPhone}
              />

              <View style={{ gap: 8 }}>
                <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
                  {t('specialist.servicesLabel')}
                </Text>
                <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                  {t('specialist.servicesHint')}
                </Text>
                <View style={{ gap: 10 }}>
                  {(servicesQuery.data ?? []).map((svc) => {
                    const selected = serviceIds.includes(svc.id);
                    return (
                      <Pressable
                        key={svc.id}
                        onPress={() => toggleService(svc.id)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: selected }}
                        style={[styles.serviceRow, selected && styles.serviceRowActive]}
                      >
                        <View style={styles.checkIcon}>
                          <AppIcon
                            name={selected ? 'check_box' : 'check_box_outline_blank'}
                            size={22}
                            color={selected ? colors.primary : colors.onSurfaceVariant}
                          />
                        </View>
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                            {svc.name}
                          </Text>
                          {!!svc.description && (
                            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                              {svc.description}
                            </Text>
                          )}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
          )}

          {step === 3 && (
            <View style={styles.section}>
              <View style={{ gap: 4 }}>
                <Text style={[TYPOGRAPHY.headlineMd, { color: colors.onBackground }]}>
                  {t('specialist.step3Title')}
                </Text>
                <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                  {t('specialist.step3Sub')}
                </Text>
              </View>

              <View style={{ gap: 8 }}>
                <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
                  {t('specialist.presetsLabel')}
                </Text>
                <View style={styles.chipRow}>
                  <Chip
                    label={t('specialist.presetWeekdays')}
                    onPress={() => {
                      setError('');
                      setWeeklyHours(DEFAULT_WEEKDAYS);
                    }}
                  />
                  <Chip
                    label={t('specialist.presetMonSat')}
                    onPress={() => {
                      setError('');
                      setWeeklyHours(MON_SAT_HOURS);
                    }}
                  />
                  <Chip
                    label={t('specialist.presetClear')}
                    onPress={() => {
                      setError('');
                      setWeeklyHours([]);
                    }}
                  />
                </View>
              </View>

              {/* Mon-Sun rows */}
              <View style={styles.daysCard}>
                {daysList.map((day, idx) => {
                  const slot = weeklyHours.find((w) => w.dayOfWeek === day.dow);
                  const active = !!slot;
                  return (
                    <View
                      key={day.dow}
                      style={[styles.dayRow, idx > 0 && styles.dayDivider]}
                    >
                      <View style={styles.dayHeader}>
                        <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                          {day.label}
                        </Text>
                        <Switch
                          value={active}
                          onValueChange={(v) => toggleDay(day.dow, v)}
                          trackColor={{ false: colors.outline, true: colors.primary }}
                          thumbColor={colors.onPrimary}
                        />
                      </View>
                      {active && slot ? (
                        <View style={styles.timeRangeRow}>
                          <Pressable
                            onPress={() => setTimePicker({ dayOfWeek: day.dow, field: 'start' })}
                            style={styles.timeBtn}
                          >
                            <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                              {t('specialist.startTime')}
                            </Text>
                            <Text
                              style={[
                                TYPOGRAPHY.labelLg,
                                styles.tabularNums,
                                { color: colors.primary },
                              ]}
                            >
                              {slot.start}
                            </Text>
                          </Pressable>
                          <AppIcon name="arrow_forward" size={18} color={colors.onSurfaceVariant} />
                          <Pressable
                            onPress={() => setTimePicker({ dayOfWeek: day.dow, field: 'end' })}
                            style={styles.timeBtn}
                          >
                            <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                              {t('specialist.endTime')}
                            </Text>
                            <Text
                              style={[
                                TYPOGRAPHY.labelLg,
                                styles.tabularNums,
                                { color: colors.primary },
                              ]}
                            >
                              {slot.end}
                            </Text>
                          </Pressable>
                        </View>
                      ) : (
                        <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                          {t('specialist.closed')}
                        </Text>
                      )}
                    </View>
                  );
                })}
              </View>

              <View style={{ gap: 8 }}>
                <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
                  {t('specialist.slotDuration')}
                </Text>
                <View style={styles.chipRow}>
                  {[30, 45, 60, 90].map((min) => (
                    <Chip
                      key={min}
                      label={t('specialist.minutesUnit', { count: min })}
                      selected={slotMinutes === min}
                      onPress={() => setSlotMinutes(min)}
                    />
                  ))}
                </View>
              </View>

              <Card soft style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                <AppIcon name="verified_user" size={22} color={colors.primary} />
                <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface, flex: 1 }]}>
                  {t('specialist.noLicenseNote')}
                </Text>
              </Card>
            </View>
          )}

          {!!error && (
            <View style={styles.errBanner}>
              <AppIcon name="error" size={18} color={colors.error} />
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.error, flex: 1 }]}>{error}</Text>
            </View>
          )}
        </ScrollView>

        <View style={styles.footer}>
          {step < 3 ? (
            <Button
              label={t('common.continue')}
              onPress={step === 1 ? nextFromStep1 : nextFromStep2}
            />
          ) : (
            <Button
              label={t('specialist.submit')}
              loading={loading}
              onPress={() => void submitApplication()}
            />
          )}
        </View>
      </KeyboardAvoidingView>

      {/* Region Picker BottomSheet */}
      <BottomSheet
        visible={regionModalOpen}
        onClose={() => setRegionModalOpen(false)}
        title={t('specialist.selectRegion')}
      >
        <View style={{ gap: 8 }}>
          {(regionsQuery.data ?? []).map((r) => {
            const active = regionId === r.id;
            return (
              <Pressable
                key={r.id}
                onPress={() => {
                  setError('');
                  setRegionId(r.id);
                  setRegionName(r.name);
                  setRegionModalOpen(false);
                }}
                style={[styles.sheetRow, active && styles.sheetRowActive]}
              >
                <Text
                  style={[
                    TYPOGRAPHY.titleMd,
                    { color: active ? colors.primary : colors.onSurface, flex: 1 },
                  ]}
                >
                  {r.name}
                </Text>
                {active && <AppIcon name="check" size={20} color={colors.primary} />}
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>

      {/* Time Picker BottomSheet */}
      <BottomSheet
        visible={!!timePicker}
        onClose={() => setTimePicker(null)}
        title={t('specialist.pickTimeTitle')}
      >
        <View style={styles.timeGrid}>
          {TIME_OPTIONS.map((tm) => {
            const cur =
              timePicker &&
              weeklyHours.find((w) => w.dayOfWeek === timePicker.dayOfWeek)?.[timePicker.field];
            const selected = cur === tm;
            return (
              <Pressable
                key={tm}
                onPress={() =>
                  timePicker && updateDayTime(timePicker.dayOfWeek, timePicker.field, tm)
                }
                style={[styles.timeCell, selected && styles.timeCellActive]}
              >
                <Text
                  style={[
                    TYPOGRAPHY.labelMd,
                    styles.tabularNums,
                    { color: selected ? colors.onPrimary : colors.onSurface },
                  ]}
                >
                  {tm}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      padding: SPACING.page,
      gap: 20,
      paddingBottom: 32,
    },
    section: {
      gap: 16,
    },
    photoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 16,
      padding: SPACING.md,
      borderRadius: RADIUS.default,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
    },
    photoCircle: {
      width: 68,
      height: 68,
      borderRadius: 34,
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: colors.outline,
    },
    photoImg: {
      width: 68,
      height: 68,
    },
    smallActionBtn: {
      minHeight: 36,
      justifyContent: 'center',
      paddingRight: 8,
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    twoCol: {
      flexDirection: 'row',
      gap: 12,
    },
    selectBox: {
      minHeight: SPACING.tapMin,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.outline,
      borderRadius: RADIUS.default,
      paddingHorizontal: SPACING.lg,
    },
    serviceRow: {
      minHeight: 60,
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.outline,
      borderRadius: RADIUS.default,
      padding: SPACING.md,
    },
    serviceRowActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryContainer,
    },
    checkIcon: {
      paddingTop: 2,
    },
    daysCard: {
      backgroundColor: colors.surface,
      borderRadius: RADIUS.default,
      borderWidth: 1,
      borderColor: colors.outline,
    },
    dayRow: {
      padding: SPACING.md,
      gap: 10,
    },
    dayDivider: {
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
    },
    dayHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 40,
    },
    timeRangeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    timeBtn: {
      flex: 1,
      minHeight: 48,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.background,
      justifyContent: 'center',
    },
    tabularNums: {
      fontVariant: ['tabular-nums'],
    },
    errBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      padding: 12,
      borderRadius: RADIUS.md,
      backgroundColor: colors.errorContainer,
      borderWidth: 1,
      borderColor: colors.error,
    },
    footer: {
      padding: SPACING.page,
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
    },
    sheetRow: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.outlineVariant,
      backgroundColor: colors.surface,
    },
    sheetRowActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryContainer,
    },
    timeGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    timeCell: {
      width: '23%',
      minHeight: 46,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    timeCellActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
  });
