import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GameProvider } from '../game/GameProvider.tsx';
import { FONTS, T } from '../theme.ts';

void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded, err] = useFonts(FONTS);
  useEffect(() => { if (loaded || err) void SplashScreen.hideAsync().catch(() => {}); }, [loaded, err]);
  if (!loaded && !err) return null;
  return (
    <SafeAreaProvider>
      <GameProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: T.bg }, animation: 'none' }} />
      </GameProvider>
    </SafeAreaProvider>
  );
}
