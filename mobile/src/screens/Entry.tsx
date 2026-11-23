import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useGame } from '../game/GameProvider.tsx';
import { AVATARS, COLORS, isValidCode, normalizeCode } from '../lib/protocol.ts';
import { defaultServerUrl } from '../config.ts';
import { T } from '../theme.ts';
import { Avatar, Banner, Btn, CodeBoxes, Disp, Grow, Hint, Lbl, Mut, PlayerRow, Pulse, Screen, Sheet } from '../components/ui.tsx';

export function Home({ onCharacter }: { onCharacter: () => void }) {
  const { profile, createGame, joinGame, error, clearError, conn, waking, pendingCode } = useGame();
  // Pre-filled from a join link (Shell re-mounts Home when a new link arrives).
  const [code, setCode] = useState(pendingCode ?? '');
  const [server, setServer] = useState(false);
  const inp = useRef<ComponentRef<typeof TextInput>>(null);
  const online = conn === 'open';
  const ok = isValidCode(code) && online;

  return (
    <Screen scroll>
      <View style={{ flex: 1, justifyContent: 'center', gap: 10, minHeight: 220 }}>
        <Lbl color={T.chaser}>● Real-life tag. After dark.</Lbl>
        {/* Long-press the title to point the app at a different server (testing). */}
        <Pressable onLongPress={() => setServer(true)} delayLongPress={800} accessibilityLabel="Manhunt">
          <Disp size={96}>{'Man\nhunt'}</Disp>
        </Pressable>
        <Mut style={{ maxWidth: 260 }}>Hide. Hunt. Your phone is the referee.</Mut>
      </View>

      {profile && (
        <PlayerRow onPress={onCharacter} label="Edit character">
          <Avatar p={profile} /><Text style={{ flex: 1, color: T.tx, fontFamily: T.uiBold, fontSize: 16 }}>{profile.name}</Text><Text style={{ color: T.tx2, fontSize: 12 }}>Edit</Text>
        </PlayerRow>
      )}
      {waking && !online && <Banner kind="warn">⏳ Waking up the server… up to a minute on first connect</Banner>}
      {conn === 'closed' && !waking && <Banner kind="warn">📶 Connecting…</Banner>}
      {error && <Banner kind="danger" onPress={clearError}>{error}</Banner>}

      <Lbl center>Join with a code</Lbl>
      <Pressable onPress={() => inp.current?.focus()} accessibilityLabel="Game code" accessibilityHint="Enter the 4-letter code">
        <CodeBoxes code={code} cursor={code.length < 4 ? code.length : undefined} />
        <TextInput ref={inp} value={code} maxLength={4} autoCapitalize="characters" autoComplete="off" autoCorrect={false} spellCheck={false}
          keyboardType="default" returnKeyType="go" caretHidden testID="code-input"
          onSubmitEditing={() => ok && (profile ? joinGame(code) : onCharacter())}
          onChangeText={(t) => { clearError(); setCode(normalizeCode(t)); }}
          style={{ position: 'absolute', inset: 0, opacity: 0.01, color: 'transparent' }} />
      </Pressable>
      <Btn title="Join game" tone="runner" disabled={!ok} onPress={() => (profile ? joinGame(code) : onCharacter())} />
      <Btn title="Create game" disabled={!online} onPress={() => (profile ? createGame() : onCharacter())} />
      {server && <ServerSheet onClose={() => setServer(false)} />}
    </Screen>
  );
}

function ServerSheet({ onClose }: { onClose: () => void }) {
  const { prefs, setPrefs, serverUrl } = useGame();
  const [v, setV] = useState(prefs.serverUrl ?? '');
  const valid = !v || /^wss?:\/\/.+/.test(v);
  return (
    <Sheet z={80}>
      <Disp size={32}>Game server</Disp>
      <Mut>Testing only. Now using:{'\n'}{serverUrl}</Mut>
      <TextInput value={v} onChangeText={setV} placeholder={defaultServerUrl()} placeholderTextColor={T.tx3} autoCapitalize="none" autoCorrect={false}
        style={inputStyle} accessibilityLabel="Server URL" />
      <Btn title="Save" tone="runner" disabled={!valid} onPress={() => { setPrefs({ ...prefs, serverUrl: v.trim() || null }); onClose(); }} />
      <Btn title="Use default" onPress={() => { setPrefs({ ...prefs, serverUrl: null }); onClose(); }} />
      <Btn title="Cancel" tone="ghost" onPress={onClose} />
    </Sheet>
  );
}

export const inputStyle = { backgroundColor: T.s2, borderWidth: 2, borderColor: T.line, borderRadius: 16, padding: 16, color: T.tx, fontFamily: T.uiBold, fontSize: 20 } as const;

export function Character({ onDone, canBack }: { onDone: () => void; canBack: boolean }) {
  const { profile, setProfile } = useGame();
  const [name, setName] = useState(profile?.name ?? '');
  const [color, setColor] = useState(profile?.color ?? COLORS[2]);
  const [avatar, setAvatar] = useState(profile?.avatar || AVATARS[0]);
  const trimmed = name.trim();
  const { width } = useWindowDimensions();
  const inner = Math.min(width, 480) - 40;
  const sw = Math.floor((inner - 4 * 10) / 5), av = Math.floor((inner - 5 * 8) / 6);
  return (
    <Screen scroll>
      <Disp size={40}>Who are you?</Disp>
      <View style={{ alignItems: 'center' }}><Avatar p={{ name: trimmed || '?', color, avatar }} size={96} /></View>
      <TextInput placeholder="Your name" placeholderTextColor={T.tx3} maxLength={24} value={name} onChangeText={setName} accessibilityLabel="Name"
        style={inputStyle} returnKeyType="done" testID="name-input" />
      {name.length > 0 && !trimmed && <Hint left style={{ color: T.warn }}>Name can&apos;t be blank</Hint>}
      <Lbl>Color</Lbl>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {COLORS.map((c) => (
          <Pressable key={c} accessibilityRole="radio" accessibilityLabel={`color ${c}`} accessibilityState={{ checked: c === color }} onPress={() => setColor(c)}
            style={{ width: sw, height: sw, borderRadius: 14, backgroundColor: c, borderWidth: c === color ? 3 : 0, borderColor: '#fff' }} />
        ))}
      </View>
      <Lbl>Avatar</Lbl>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {AVATARS.map((a) => (
          <Pressable key={a} accessibilityRole="radio" accessibilityLabel={`avatar ${a}`} accessibilityState={{ checked: a === avatar }} onPress={() => setAvatar(a)}
            style={{ width: av, height: av, borderRadius: 12, backgroundColor: T.s2, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: a === avatar ? T.runner : 'transparent' }}>
            <Text style={{ fontSize: 24 }}>{a}</Text>
          </Pressable>
        ))}
      </View>
      <Grow />
      <Btn title="Continue" tone="runner" disabled={!trimmed} onPress={() => { setProfile({ name: trimmed, color, avatar }); onDone(); }} />
      {canBack && <Btn title="Cancel" tone="ghost" onPress={onDone} />}
    </Screen>
  );
}

export function Kicked({ onClose }: { onClose: () => void }) {
  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: 'center', gap: 12 }}>
        <Disp size={56} color={T.danger}>You were kicked</Disp>
        <Mut>The host removed you from the game.</Mut>
      </View>
      <Btn title="OK" onPress={onClose} />
    </Screen>
  );
}

/** App relaunched with a saved session: we're putting the player back in their game. */
export function Rejoining() {
  const { conn, waking, leave } = useGame();
  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: 'center', gap: 14 }}>
        <Pulse><Disp size={48} center>Rejoining your game…</Disp></Pulse>
        {waking ? <Banner kind="warn">⏳ Waking up the server… up to a minute on first connect</Banner>
          : conn !== 'open' ? <Banner kind="warn">📶 Connecting…</Banner> : null}
      </View>
      <Btn title="Leave that game" tone="ghost" onPress={leave} />
    </Screen>
  );
}
