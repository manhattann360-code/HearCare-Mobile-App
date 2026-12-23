import { Redirect } from 'expo-router';

export default function LegacyLanguageRedirect() {
  return <Redirect href="/(auth)/login" />;
}
