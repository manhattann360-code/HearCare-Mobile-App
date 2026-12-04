import React, { useEffect } from 'react';
import { Tabs } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { getVisibleTabNames, useSpecialistMode } from '@/hooks/useSpecialistMode';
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
  specialist: { default: 'local_hospital', active: 'local_hospital' },
  learn: { default: 'menu_book', active: 'menu_book' },
};

const TAB_LABEL_KEYS: Record<string, string> = {
  index: 'tabs.home',
  doctors: 'tabs.doctors',
  bookings: 'tabs.bookings',
  specialist: 'tabs.specialist',
  learn: 'tabs.learn',
};

function ClinicalTabBar({ state, descriptors, navigation }: any) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 8);
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const { spState, isSpecialist, isResolvingRole } = useSpecialistMode();

  const allowedTabs = getVisibleTabNames(isSpecialist);
  const activeRouteKey = state.routes[state.index]?.key;
  const activeRouteName = state.routes[state.index]?.name;

  useEffect(() => {
    if (isSpecialist && activeRouteName === 'bookings') {
      navigation.navigate('specialist');
    } else if (isSpecialist && activeRouteName === 'doctors') {
      navigation.navigate('index');
    } else if (!isSpecialist && !isResolvingRole && activeRouteName === 'specialist') {
      navigation.navigate('index');
    }
  }, [isSpecialist, isResolvingRole, activeRouteName, navigation]);

  const visibleRoutes = state.routes.filter((r: any) => allowedTabs.includes(r.name));
  const compact = visibleRoutes.length >= 5;

  return (
    <View style={[styles.bar, compact && styles.barCompact, { paddingBottom: bottomPad }]}>
      {visibleRoutes.map((route: any) => {
        const { options } = descriptors[route.key];
        const key = TAB_LABEL_KEYS[route.name];
        const label = key
          ? t(key)
          : typeof options.tabBarLabel === 'string'
            ? options.tabBarLabel
            : options.title ?? route.name;
        const focused = activeRouteKey === route.key;
        const iconSpec = TAB_ICONS[route.name] ?? { default: 'home', active: 'home_filled' };
        const iconName = focused ? iconSpec.active : iconSpec.default;
        const showStatusDot =
          route.name === 'specialist' && (spState === 'pending' || spState === 'rejected');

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
              compact && styles.tabItemCompact,
              focused && styles.tabItemActive,
              !focused && pressed && { backgroundColor: colors.surfaceVariant },
            ]}
          >
            <View>
              <AppIcon
                name={iconName}
                size={22}
                color={focused ? colors.onPrimary : colors.onSurfaceVariant}
              />
              {showStatusDot && (
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: spState === 'rejected' ? colors.error : colors.warning },
                  ]}
                />
              )}
            </View>
            <Text
              numberOfLines={1}
              style={[
                TYPOGRAPHY.labelSm,
                {
                  fontSize: compact ? 11.5 : 13,
                  lineHeight: compact ? 16 : 18,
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
      <Tabs.Screen name="specialist" options={{ title: t('tabs.specialist') }} />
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
    barCompact: {
      paddingHorizontal: SPACING.sm,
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
    tabItemCompact: {
      paddingHorizontal: 2,
    },
    tabItemActive: {
      backgroundColor: colors.primary,
    },
    statusDot: {
      position: 'absolute',
      top: -1,
      right: -3,
      width: 8,
      height: 8,
      borderRadius: 4,
    },
  });
