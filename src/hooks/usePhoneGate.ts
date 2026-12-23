import { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { useAuthStore } from '@/store/useAuthStore';

export type PhoneGateReason = 'screening' | 'booking' | 'general';

/**
 * Ensures the signed-in user has a verified phone number before entering a gated route
 * (Hearing Screening or Appointment Booking). If already verified, navigates immediately;
 * otherwise sends them to `/(auth)/verify-phone` with `redirectTo` so they resume seamlessly.
 */
export function usePhoneGate() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);

  const navigateWithPhoneGate = useCallback(
    (targetHref: string, reason: PhoneGateReason) => {
      if (user?.phoneVerified) {
        router.push(targetHref as any);
        return;
      }
      router.push({
        pathname: '/(auth)/verify-phone',
        params: { mode: reason, redirectTo: targetHref },
      });
    },
    [router, user?.phoneVerified],
  );

  return {
    isPhoneVerified: Boolean(user?.phoneVerified),
    navigateWithPhoneGate,
  };
}
