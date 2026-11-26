# HearCare Tanzania — Mobile App (Expo / React Native)

Standalone React Native (Expo Router + TypeScript) mobile app for **HearCare Tanzania MVP** (Features 1 Home, 3 Find an Audiologist, 4 Appointment Booking + My Bookings, 7 Hearing Education).

## Local development
1. Start `hearcare-backend` on port `4000`.
2. Copy `.env.example` to `.env`:
   - Android emulator: `EXPO_PUBLIC_API_URL=http://10.0.2.2:4000`
   - iOS simulator: `EXPO_PUBLIC_API_URL=http://localhost:4000`
   - Physical phone on the same Wi-Fi: `EXPO_PUBLIC_API_URL=http://<YOUR_COMPUTER_LAN_IP>:4000`
3. Install & run:
   ```bash
   npm install
   npx expo start
   ```

## Checks & Tests
```bash
npm run typecheck
npm test
```

## Build & Store Release (EAS Build)
1. Install EAS CLI: `npm install -g eas-cli` and `eas login`.
2. Update `EXPO_PUBLIC_API_URL` in `eas.json` or EAS environment variables to your production HTTPS backend URL.
3. Build Android APK for pilot testing:
   ```bash
   eas build --platform android --profile preview
   ```
4. Build production bundles for Google Play (`.aab`) and Apple App Store (`.ipa`):
   ```bash
   eas build --platform all --profile production
   ```
