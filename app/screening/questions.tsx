import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';
import { api } from '@/api/client';
import type { ScreeningQuestionsData } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { TopBar } from '@/components/TopBar';
import { Card } from '@/components/Card';
import { AppIcon } from '@/components/AppIcon';
import { Button } from '@/components/Button';
import { CARD_SHADOW, COLORS, RADIUS, SPACING, TYPOGRAPHY } from '@/theme/tokens';

// Fallback questions for offline screening
const FALLBACK_QUESTIONS = [
  {
    id: 'phone',
    category: 'social',
    text: {
      en: 'Does a hearing problem cause you to use the phone less often than you would like?',
      sw: 'Je, tatizo la kusikia linakusababishia utumie simu mara chache kuliko unavyopenda?',
    },
  },
  {
    id: 'embarrass',
    category: 'emotional',
    text: {
      en: 'Does a hearing problem cause you to feel embarrassed when meeting new people?',
      sw: 'Je, tatizo la kusikia linakufanya ujisikie vibaya au kuona aibu unapokutana na watu wapya?',
    },
  },
  {
    id: 'frustrated',
    category: 'emotional',
    text: {
      en: 'Do you feel frustrated when talking to family members because you struggle to hear?',
      sw: 'Je, unajisikia kukata tamaa unapoongea na wanafamilia kwa sababu ya shida ya kusikia?',
    },
  },
  {
    id: 'whispers',
    category: 'functional',
    text: {
      en: 'Do you have difficulty hearing whispers or soft sounds?',
      sw: 'Je, unapata shida kusikia sauti za kunong’ona au sauti za chini?',
    },
  },
  {
    id: 'visits',
    category: 'social',
    text: {
      en: 'Does a hearing difficulty cause problems when visiting friends, relatives, or neighbors?',
      sw: 'Je, changamoto ya kusikia inakupa ugumu unapotembelea marafiki, ndugu au majirani?',
    },
  },
  {
    id: 'repeat',
    category: 'functional',
    text: {
      en: 'Do you frequently find yourself asking people to repeat what they said?',
      sw: 'Je, unajikuta mara kwa mara ukiwaomba watu warudie kile walichosema?',
    },
  },
  {
    id: 'tv_volume',
    category: 'functional',
    text: {
      en: 'Do you need the TV or radio louder than others in the room find comfortable?',
      sw: 'Je, unahitaji kupandisha sauti ya runinga au redio zaidi ya wengine wanavyoona inatosha?',
    },
  },
  {
    id: 'noisy_places',
    category: 'functional',
    text: {
      en: 'Do you have difficulty following a conversation in noisy environments or restaurants?',
      sw: 'Je, unapata shida kuelewa mazungumzo kwenye maeneo yenye kelele au mkusanyiko?',
    },
  },
  {
    id: 'tinnitus',
    category: 'symptom',
    text: {
      en: 'Do you experience ringing, buzzing, or hissing sounds in your ears (tinnitus)?',
      sw: 'Je, unahisi mlio, kelele au mluzi masikioni mwako (tinnitus)?',
    },
  },
  {
    id: 'noise_exposure',
    category: 'occupational',
    text: {
      en: 'Have you been exposed to loud noise regularly (e.g. factory, construction, loud music, traffic)?',
      sw: 'Je, umekuwa ukikabiliwa na kelele kubwa mara kwa mara (mfano viwandani, ujenzi, muziki mnene)?',
    },
  },
];

export default function ScreeningQuestionsScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const lang = useAuthStore((s) => s.language);
  const user = useAuthStore((s) => s.user);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, 'no' | 'sometimes' | 'yes'>>({});
  const [submitting, setSubmitting] = useState(false);
  const [showRedFlags, setShowRedFlags] = useState(false);
  const [selectedRedFlags, setSelectedRedFlags] = useState<string[]>([]);

  const questionsQuery = useQuery({
    queryKey: ['screening-questions', lang],
    queryFn: () => api.get<ScreeningQuestionsData>('/screening/questions'),
  });

  const questions =
    questionsQuery.data?.questions ||
    FALLBACK_QUESTIONS.map((q) => ({
      id: q.id,
      text: q.text[lang],
      category: q.category,
    }));

  const totalQuestions = questions.length;
  const currentQuestion = questions[currentIndex];
  const progressPercent = Math.round(((currentIndex + 1) / (totalQuestions + 1)) * 100);

  const handleSelectAnswer = async (value: 'no' | 'sometimes' | 'yes') => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const updated = { ...answers, [currentQuestion.id]: value };
    setAnswers(updated);

    if (currentIndex < totalQuestions - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      // Proceed to red-flags check before final submission
      setShowRedFlags(true);
    }
  };

  const toggleRedFlag = (id: string) => {
    void Haptics.selectionAsync();
    setSelectedRedFlags((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleFinalSubmit = async () => {
    setSubmitting(true);
    try {
      const payloadAnswers = Object.entries(answers).map(([questionId, answer]) => ({
        questionId,
        answer,
      }));

      const res = await api.post<any>('/screening/evaluate', {
        answers: payloadAnswers,
        redFlags: selectedRedFlags,
        guestId: user ? undefined : 'guest-' + Date.now(),
      });

      router.replace({
        pathname: '/screening/results',
        params: { resultData: JSON.stringify(res) },
      });
    } catch {
      // Offline fallback evaluation
      let offlineScore = 0;
      Object.values(answers).forEach((ans) => {
        if (ans === 'yes') offlineScore += 4;
        else if (ans === 'sometimes') offlineScore += 2;
      });
      const isRefer = offlineScore >= 10 || selectedRedFlags.length > 0;
      const fallbackResult = {
        totalScore: offlineScore,
        maxScore: 40,
        result: isRefer ? 'refer' : 'pass',
        severity: offlineScore >= 26 || selectedRedFlags.length > 0 ? 'significant' : offlineScore >= 10 ? 'mild_moderate' : 'low_risk',
        hasRedFlags: selectedRedFlags.length > 0,
        recommendations: isRefer
          ? [t('screening.referDesc')]
          : [t('screening.passDesc')],
        canBookDirectly: isRefer,
      };
      router.replace({
        pathname: '/screening/results',
        params: { resultData: JSON.stringify(fallbackResult) },
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (showRedFlags) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: COLORS.background }}>
        <TopBar title={t('screening.urgentTitle')} />
        <ScrollView contentContainerStyle={styles.container}>
          <Card soft style={{ borderLeftWidth: 4, borderLeftColor: COLORS.primary, gap: 6 }}>
            <Text style={[TYPOGRAPHY.labelMd, { color: COLORS.onPrimaryContainer }]}>
              {t('screening.disclaimerBoxTitle')}
            </Text>
            <Text style={[TYPOGRAPHY.bodyMd, { color: COLORS.onSurface }]}>
              {t('screening.urgentPrompt')}
            </Text>
          </Card>

          <Card style={{ gap: 14 }}>
            <Pressable
              onPress={() => toggleRedFlag('sudden_loss')}
              style={[
                styles.flagBox,
                selectedRedFlags.includes('sudden_loss') && styles.flagBoxSelected,
              ]}
            >
              <AppIcon
                name={selectedRedFlags.includes('sudden_loss') ? 'check_box' : 'check_box_outline_blank'}
                size={24}
                color={COLORS.primary}
              />
              <Text style={[TYPOGRAPHY.bodyMd, { color: COLORS.onSurface, flex: 1 }]}>
                {lang === 'sw'
                  ? 'Kupoteza uwezo wa kusikia ghafla ndani ya siku chache zilizopita'
                  : 'Sudden loss of hearing in one or both ears in recent days'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => toggleRedFlag('pain_discharge')}
              style={[
                styles.flagBox,
                selectedRedFlags.includes('pain_discharge') && styles.flagBoxSelected,
              ]}
            >
              <AppIcon
                name={selectedRedFlags.includes('pain_discharge') ? 'check_box' : 'check_box_outline_blank'}
                size={24}
                color={COLORS.primary}
              />
              <Text style={[TYPOGRAPHY.bodyMd, { color: COLORS.onSurface, flex: 1 }]}>
                {lang === 'sw'
                  ? 'Maumivu makali ya sikio, kutoka damu au usaha/maji'
                  : 'Severe ear pain, bleeding, or active fluid drainage'}
              </Text>
            </Pressable>
          </Card>

          <View style={{ marginTop: SPACING.md }}>
            <Button
              label={submitting ? 'Evaluating...' : t('common.continue')}
              onPress={handleFinalSubmit}
              disabled={submitting}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: COLORS.background }}>
      <TopBar
        title={t('screening.title')}
        step={currentIndex + 1}
        totalSteps={totalQuestions}
      />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Progress bar */}
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
        </View>

        <Text style={[TYPOGRAPHY.labelMd, { color: COLORS.onSurfaceVariant }]}>
          {t('screening.stepCount', { current: currentIndex + 1, total: totalQuestions })}
        </Text>

        {/* Question Card */}
        <Card style={styles.questionCard}>
          <Text style={[TYPOGRAPHY.headlineSm, { color: COLORS.onSurface, lineHeight: 28 }]}>
            {currentQuestion?.text}
          </Text>
        </Card>

        {/* Option Buttons */}
        <View style={styles.optionsList}>
          <Pressable
            onPress={() => handleSelectAnswer('no')}
            style={({ pressed }) => [
              styles.optionBtn,
              answers[currentQuestion?.id] === 'no' && styles.optionBtnActive,
              pressed && { transform: [{ scale: 0.99 }] },
            ]}
          >
            <View style={styles.bulletCircle}>
              <Text style={styles.bulletLetter}>A</Text>
            </View>
            <Text style={[TYPOGRAPHY.titleMd, { color: COLORS.onSurface, flex: 1 }]}>
              {lang === 'sw' ? 'Hapana' : 'No'}
            </Text>
            <AppIcon name="chevron_right" size={20} color={COLORS.onSurfaceVariant} />
          </Pressable>

          <Pressable
            onPress={() => handleSelectAnswer('sometimes')}
            style={({ pressed }) => [
              styles.optionBtn,
              answers[currentQuestion?.id] === 'sometimes' && styles.optionBtnActive,
              pressed && { transform: [{ scale: 0.99 }] },
            ]}
          >
            <View style={styles.bulletCircle}>
              <Text style={styles.bulletLetter}>B</Text>
            </View>
            <Text style={[TYPOGRAPHY.titleMd, { color: COLORS.onSurface, flex: 1 }]}>
              {lang === 'sw' ? 'Wakati mwingine' : 'Sometimes'}
            </Text>
            <AppIcon name="chevron_right" size={20} color={COLORS.onSurfaceVariant} />
          </Pressable>

          <Pressable
            onPress={() => handleSelectAnswer('yes')}
            style={({ pressed }) => [
              styles.optionBtn,
              answers[currentQuestion?.id] === 'yes' && styles.optionBtnActive,
              pressed && { transform: [{ scale: 0.99 }] },
            ]}
          >
            <View style={styles.bulletCircle}>
              <Text style={styles.bulletLetter}>C</Text>
            </View>
            <Text style={[TYPOGRAPHY.titleMd, { color: COLORS.onSurface, flex: 1 }]}>
              {lang === 'sw' ? 'Ndiyo' : 'Yes'}
            </Text>
            <AppIcon name="chevron_right" size={20} color={COLORS.onSurfaceVariant} />
          </Pressable>
        </View>

        {/* Back navigation */}
        {currentIndex > 0 && (
          <Pressable
            onPress={() => setCurrentIndex((prev) => prev - 1)}
            style={{ alignSelf: 'center', padding: SPACING.md }}
          >
            <Text style={[TYPOGRAPHY.labelMd, { color: COLORS.primary }]}>
              {t('common.back')}
            </Text>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.surfaceVariant,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
  },
  questionCard: {
    padding: SPACING.lg,
    minHeight: 140,
    justifyContent: 'center',
  },
  optionsList: {
    gap: 12,
    marginTop: SPACING.sm,
  },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.surfaceVariant,
    minHeight: 60,
    ...CARD_SHADOW,
  },
  optionBtnActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryContainer,
  },
  bulletCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bulletLetter: {
    ...TYPOGRAPHY.labelMd,
    color: COLORS.onSurface,
  },
  flagBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.surfaceVariant,
  },
  flagBoxSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryContainer,
  },
});
