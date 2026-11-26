import React from 'react';
import { Tabs } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { COLORS, RADIUS, TYPOGRAPHY } from '@/theme/tokens';
import { AppIcon } from '@/components/AppIcon';

function TabIcon({ name, label, focused }: { name: string; label: string; focused: boolean }) {
  return (
    <View style={[styles.pill, focused && styles.pillActive]}>
      <AppIcon
        name={name}
        size={22}
        color={focused ? COLORS.onPrimary : COLORS.onSurfaceVariant}
      />
      <Text
        numberOfLines={1}
        style={[
          TYPOGRAPHY.labelSm,
          { color: focused ? COLORS.onPrimary : COLORS.onSurfaceVariant, fontSize: 12 },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

export default function TabsLayout() {
  const { t } = useTranslation();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarStyle: styles.bar,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabs.home'),
          tabBarIcon: ({ focused }) => (
            <TabIcon name={focused ? 'home_filled' : 'home'} label={t('tabs.home')} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="doctors"
        options={{
          title: t('tabs.doctors'),
          tabBarIcon: ({ focused }) => (
            <TabIcon name="medical_services" label={t('tabs.doctors')} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: t('tabs.bookings'),
          tabBarIcon: ({ focused }) => (
            <TabIcon name="calendar_month" label={t('tabs.bookings')} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="learn"
        options={{
          title: t('tabs.learn'),
          tabBarIcon: ({ focused }) => (
            <TabIcon name="menu_book" label={t('tabs.learn')} focused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: 76,
    paddingTop: 8,
    paddingBottom: 8,
    paddingHorizontal: 10,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.outlineVariant,
  },
  pill: {
    minWidth: 74,
    minHeight: 54,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 10,
  },
  pillActive: {
    backgroundColor: COLORS.primary,
  },
});
