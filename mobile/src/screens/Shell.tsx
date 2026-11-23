import { useState } from 'react';
import { View } from 'react-native';
import { useGame } from '../game/GameProvider.tsx';
import { screenFor } from '../lib/view.ts';
import { T } from '../theme.ts';
import { Character, Home, Kicked, Rejoining } from './Entry.tsx';
import { Lobby } from './Lobby.tsx';
import { Game } from './Play.tsx';
import { End } from './End.tsx';
import { Overlays } from './Overlays.tsx';

export function Shell() {
  const g = useGame();
  const [editing, setEditing] = useState(false);
  const s = g.state;
  const screen = screenFor({ state: s, booted: g.booted, rejoining: g.rejoining, kicked: g.kicked, hasProfile: !!g.profile, editingProfile: editing });

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      {screen === 'kicked' && <Kicked onClose={g.clearKicked} />}
      {screen === 'rejoining' && <Rejoining />}
      {screen === 'character' && <Character canBack={!!g.profile} onDone={() => setEditing(false)} />}
      {screen === 'home' && <Home key={g.pendingCode ?? ''} onCharacter={() => setEditing(true)} />}
      {screen === 'lobby' && s && (editing ? <Character canBack onDone={() => setEditing(false)} /> : <Lobby s={s} onEditProfile={() => setEditing(true)} />)}
      {screen === 'game' && s && <Game s={s} />}
      {screen === 'ended' && s && <End s={s} />}
      <Overlays s={s} />
    </View>
  );
}
