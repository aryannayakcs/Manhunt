import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Manhunt store app config. Values that differ per release/environment come from env vars
 * (see README.md). Native folders (ios/, android/) are generated from this file: never edit them.
 */

// Bundle id / package name. Must match the identifiers reserved in App Store Connect and Play Console.
const APP_ID = process.env.APP_ID || 'com.manhunt.app';
// The hosted web app. Share links point here (so friends without the app can still play in a browser),
// and the app claims https://<host>/join/* as universal links / app links.
const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL || '';
const webHost = (() => { try { return WEB_URL ? new URL(WEB_URL).host : null; } catch { return null; } })();

// v1 is foreground-only. These strings are shown in the OS permission prompt and must stay accurate.
export const LOCATION_PURPOSE =
  'Manhunt uses your precise location while the app is open during a game, so the game can referee: ' +
  'it checks the play zone, shows hints to chasers, warns runners when a chaser is near, and confirms catches.';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Manhunt',
  slug: 'manhunt',
  scheme: 'manhunt',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  backgroundColor: '#000000',
  ios: {
    bundleIdentifier: APP_ID,
    buildNumber: '1',
    supportsTablet: false,
    // Only when a web domain is configured: this entitlement needs an Apple team to sign, even for the Simulator.
    ...(webHost ? { associatedDomains: [`applinks:${webHost}`] } : {}),
    infoPlist: {
      // Foreground ("when in use") only. No "Always" prompt and no background location mode in v1.
      NSLocationWhenInUseUsageDescription: LOCATION_PURPOSE,
      ITSAppUsesNonExemptEncryption: false,
    },
    privacyManifests: {
      NSPrivacyTracking: false,
      NSPrivacyTrackingDomains: [],
      NSPrivacyCollectedDataTypes: [
        {
          NSPrivacyCollectedDataType: 'NSPrivacyCollectedDataTypePreciseLocation',
          NSPrivacyCollectedDataTypeLinked: false,
          NSPrivacyCollectedDataTypeTracking: false,
          NSPrivacyCollectedDataTypePurposes: ['NSPrivacyCollectedDataTypePurposeAppFunctionality'],
        },
        {
          NSPrivacyCollectedDataType: 'NSPrivacyCollectedDataTypeName',
          NSPrivacyCollectedDataTypeLinked: false,
          NSPrivacyCollectedDataTypeTracking: false,
          NSPrivacyCollectedDataTypePurposes: ['NSPrivacyCollectedDataTypePurposeAppFunctionality'],
        },
      ],
      NSPrivacyAccessedAPITypes: [
        // AsyncStorage (player profile + session for rejoining)
        { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults', NSPrivacyAccessedAPITypeReasons: ['CA92.1'] },
      ],
    },
  },
  android: {
    package: APP_ID,
    versionCode: 1,
    adaptiveIcon: {
      backgroundColor: '#000000',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    permissions: [
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.ACCESS_COARSE_LOCATION',
      'android.permission.INTERNET',
      'android.permission.VIBRATE',
    ],
    blockedPermissions: [
      'android.permission.ACCESS_BACKGROUND_LOCATION',
      'android.permission.FOREGROUND_SERVICE_LOCATION',
      'android.permission.RECORD_AUDIO',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
    ],
    intentFilters: webHost
      ? [{
          action: 'VIEW',
          autoVerify: true,
          data: [{ scheme: 'https', host: webHost, pathPrefix: '/join/' }],
          category: ['BROWSABLE', 'DEFAULT'],
        }]
      : [],
  },
  plugins: [
    'expo-router',
    ['expo-location', {
      locationWhenInUsePermission: LOCATION_PURPOSE,
      locationAlwaysAndWhenInUsePermission: false,
      locationAlwaysPermission: false,
      locationFullAccuracyPermission: LOCATION_PURPOSE,
      motionUsagePermission: false,
      isIosBackgroundLocationEnabled: false,
      isAndroidBackgroundLocationEnabled: false,
      isAndroidForegroundServiceEnabled: false,
    }],
    ['expo-audio', { microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: false, enableBackgroundRecording: false }],
    'expo-font',
    ['expo-splash-screen', { image: './assets/splash-icon.png', imageWidth: 160, resizeMode: 'contain', backgroundColor: '#000000' }],
    '@maplibre/maplibre-react-native',
    'expo-dev-client',
  ],
  experiments: { typedRoutes: false },
  extra: {
    eas: process.env.EAS_PROJECT_ID ? { projectId: process.env.EAS_PROJECT_ID } : undefined,
  },
});
