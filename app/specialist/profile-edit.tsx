import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '@/api/client';
import type { Lang, Service, SpecialistMe } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { TopBar } from '@/components/TopBar';
import { Button } from '@/components/Button';
import { Card, Chip } from '@/components/Card';
import { Input } from '@/components/Input';
import { AppIcon } from '@/components/AppIcon';
import {
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function SpecialistProfileEditScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const accessToken = useAuthStore((s) => s.accessToken);
  const lang = useAuthStore((s) => s.language);

  const meQuery = useQuery({
    queryKey: ['specialist-me', accessToken],
    queryFn: () => api.get<SpecialistMe>('/specialist/me'),
    enabled: !!accessToken,
  });

  const servicesQuery = useQuery({
    queryKey: ['services', lang],
    queryFn: () => api.get<Service[]>('/services'),
  });

  const aud = meQuery.data?.audiologist;

  const [bio, setBio] = useState('');
  const [languages, setLanguages] = useState<Lang[]>(['en', 'sw']);
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [photo, setPhoto] = useState<{ uri: string; name: string; type: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (aud) {
      setBio(aud.bio?.[lang] || aud.bio?.en || aud.bio?.sw || '');
      setLanguages(aud.languages?.length ? aud.languages : ['en', 'sw']);
      setServiceIds((aud.services ?? []).map((s) => s.id));
    }
  }, [aud, lang]);

  const pickPhoto = async () => {
    try {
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
      Alert.alert(t('common.errorTitle'), t('specialist.photoUnavailable'));
    }
  };

  const toggleLanguage = (code: Lang) => {
    setLanguages((prev) =>
      prev.includes(code)
        ? prev.length > 1
          ? prev.filter((x) => x !== code)
          : prev
        : [...prev, code],
    );
  };

  const toggleService = (id: string) => {
    setServiceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSave = async () => {
    if (!serviceIds.length) {
      Alert.alert(t('common.errorTitle'), t('specialist.errServices'));
      return;
    }
    setSaving(true);
    try {
      const payload = {
        bio: bio.trim(),
        languages,
        serviceIds,
      };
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
        await api.patchForm('/specialist/profile', formData);
      } else {
        await api.patch('/specialist/profile', payload);
      }
      await queryClient.invalidateQueries({ queryKey: ['specialist-me'] });
      router.back();
    } catch (e) {
      Alert.alert(t('common.errorTitle'), e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setSaving(false);
    }
  };

  const previewUri = photo?.uri || aud?.photoUrl || null;

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('specialistPortal.editProfileTitle')} />

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Card style={{ alignItems: 'center', gap: 12 }}>
          {previewUri ? (
            <Image source={{ uri: previewUri }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, { backgroundColor: colors.primaryContainer, alignItems: 'center', justifyContent: 'center' }]}>
              <AppIcon name="person" size={34} color={colors.primary} />
            </View>
          )}
          <Pressable onPress={() => void pickPhoto()} style={{ padding: 6 }}>
            <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
              {previewUri ? t('specialist.photoChange') : t('specialist.photoAdd')}
            </Text>
          </Pressable>
        </Card>

        <Card style={{ gap: 10 }}>
          <Input
            label={t('specialist.bioLabel')}
            value={bio}
            onChangeText={setBio}
            placeholder={t('specialist.bioPlaceholder')}
            multiline
          />
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
            {t('specialist.languages')}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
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
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
            {t('specialist.servicesLabel')}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(servicesQuery.data ?? []).map((s) => (
              <Chip
                key={s.id}
                label={s.name}
                selected={serviceIds.includes(s.id)}
                onPress={() => toggleService(s.id)}
              />
            ))}
          </View>
        </Card>

        <Button
          label={t('common.save')}
          loading={saving}
          onPress={() => void handleSave()}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      padding: SPACING.lg,
      gap: SPACING.md,
      paddingBottom: SPACING.xxl,
    },
    avatar: {
      width: 88,
      height: 88,
      borderRadius: 44,
    },
  });
