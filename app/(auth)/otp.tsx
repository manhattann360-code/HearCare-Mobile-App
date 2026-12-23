import { Redirect } from 'expo-router';
import { useAuthStore } from '@/store/useAuthStore';

export default function LegacyOtpRedirect() {
  const accessToken = useAuthStore((s) => s.accessToken);
  return <Redirect href={accessToken ? '/(auth)/verify-phone' : '/(auth)/login'} />;
}
