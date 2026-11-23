// Design tokens from frontend/app/globals.css.
import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { BarlowCondensed_800ExtraBold } from '@expo-google-fonts/barlow-condensed/800ExtraBold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold';
import { JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono/700Bold';
import { JetBrainsMono_800ExtraBold } from '@expo-google-fonts/jetbrains-mono/800ExtraBold';

export const FONTS = {
  BarlowCondensed_600SemiBold, BarlowCondensed_800ExtraBold,
  Inter_400Regular, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold,
  JetBrainsMono_700Bold, JetBrainsMono_800ExtraBold,
};

export const T = {
  bg: '#000', s1: '#0b0d0e', s2: '#14181a', s3: '#1d2326', line: '#262d30',
  tx: '#e9eef0', tx2: '#8a979c', tx3: '#556165',
  chaser: '#ff5a2c', chaserD: '#3a130a',
  runner: '#1fe3b4', runnerD: '#06312a',
  info: '#5aa9ff', infoD: '#0a2238', warn: '#ffb020', warnD: '#3a2c07', danger: '#ff2d4f', dangerD: '#3a0712',
  disp: 'BarlowCondensed_800ExtraBold', dispSemi: 'BarlowCondensed_600SemiBold',
  ui: 'Inter_400Regular', uiSemi: 'Inter_600SemiBold', uiBold: 'Inter_700Bold', uiHeavy: 'Inter_800ExtraBold',
  mono: 'JetBrainsMono_800ExtraBold', monoBold: 'JetBrainsMono_700Bold',
} as const;
