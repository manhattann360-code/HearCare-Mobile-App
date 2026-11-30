import React from 'react';
import { Tabs } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';
import { AppIcon } from '@/components/AppIcon';

const TAB_ICONS: Record<string, { default: string; active: string }> = {
  index: { default: 'home', active: 'home_filled' },
  doctors: { default: 'medical_services', active: 'medical_services' },
  bookings: { default: 'calendar_month', active: 'calendar_month' },
  learn: { default: 'menu_book', active: 'menu_book' },
};

const TAB_LABEL_KEYS: Record<string, string> = {
  index: 'tabs.home',
  doctors: 'tabs.doctors',
  bookings: 'tabs.bookings',
  learn: 'tabs.learn',
};

function ClinicalTabBar({ state, descriptors, navigation }: any) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 8);
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={[styles.bar, { paddingBottom: bottomPad }]}>
      {state.routes.map((route: any, index: number) => {
        const { options } = descriptors[route.key];
        const key = TAB_LABEL_KEYS[route.name];
        const label = key
          ? t(key)
          : typeof options.tabBarLabel === 'string'
            ? options.tabBarLabel
            : options.title ?? route.name;
        const focused = state.index === index;
        const iconSpec = TAB_ICONS[route.name] ?? { default: 'home', active: 'home_filled' };
        const iconName = focused ? iconSpec.active : iconSpec.default;

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigation.navigate(route.name, route.params);
          }
        };

        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            style={({ pressed }) => [
              styles.tabItem,
              focused && styles.tabItemActive,
              !focused && pressed && { backgroundColor: colors.surfaceVariant },
            ]}
          >
            <AppIcon
              name={iconName}
              size={22}
              color={focused ? colors.onPrimary : colors.onSurfaceVariant}
            />
            <Text
              numberOfLines={1}
              style={[
                TYPOGRAPHY.labelSm,
                {
                  fontSize: 13,
                  lineHeight: 18,
                  fontWeight: focused ? '700' : '600',
                  color: focused ? colors.onPrimary : colors.onSurfaceVariant,
                },
              ]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const { t } = useTranslation();

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <ClinicalTabBar {...props} />}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.home') }} />
      <Tabs.Screen name="doctors" options={{ title: t('tabs.doctors') }} />
      <Tabs.Screen name="bookings" options={{ title: t('tabs.bookings') }} />
      <Tabs.Screen name="learn" options={{ title: t('tabs.learn') }} />
    </Tabs>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    bar: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
      paddingHorizontal: SPACING.md,
      paddingTop: SPACING.sm,
      gap: SPACING.xs,
    },
    tabItem: {
      flex: 1,
      minHeight: SPACING.tapMin,
      borderRadius: RADIUS.full,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: SPACING.xs,
      gap: 2,
    },
    tabItemActive: {
      backgroundColor: colors.primary,
    },
  });
