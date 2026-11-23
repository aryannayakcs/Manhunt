// Deep link / universal link target: manhunt://join/ABCD and https://<web host>/join/ABCD.
// Puts the code into the join flow (the player still confirms by tapping Join), then shows the main screen.
import { useEffect } from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useGame } from '../../game/GameProvider.tsx';
import { isValidCode, normalizeCode } from '../../lib/protocol.ts';

export default function JoinLink() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { setPendingCode } = useGame();
  const c = normalizeCode(String(code ?? ''));
  useEffect(() => { if (isValidCode(c)) setPendingCode(c); }, [c, setPendingCode]);
  return <Redirect href="/" />;
}
