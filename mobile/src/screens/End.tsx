import { useMemo, useState } from 'react';
import { Share, Text, View } from 'react-native';
import RNSlider from '@react-native-community/slider';
import { useGame } from '../game/GameProvider.tsx';
import type { GameState } from '../lib/protocol.ts';
import { replayDuration, replayFrame, replayTicks } from '../lib/mapModel.ts';
import { fmtTime } from '../lib/util.ts';
import { MapView } from '../components/MapView.tsx';
import { T } from '../theme.ts';
import { Btn, Card, Disp, Hint, Lbl, Row, Screen, SetRow } from '../components/ui.tsx';

const WIN = { runners: ['Runners win!', T.runner], chasers: ['Chasers win!', T.chaser], none: ['Game ended', T.tx] } as const;
const WHY = { all_caught: 'Everyone was caught', time_up: "Time's up", host_ended: 'Host ended the game' } as const;

export function End({ s }: { s: GameState }) {
  const { send, leave } = useGame();
  const r = s.results;
  const maxT = useMemo(() => (r ? replayDuration(r) : 1), [r]);
  const [t, setT] = useState(0);
  if (!r) return <Screen><Disp size={44}>Game over</Disp><Btn title="Leave" tone="ghost" onPress={leave} /></Screen>;

  const [title, color] = WIN[r.winner];
  const name = (id: string) => r.players.find((p) => p.playerId === id);
  const { lines, markers } = replayFrame(r, t);
  const mapZone = s.zone.center ? { center: s.zone.center, radiusM: s.settings.zone.radiusM } : null;

  const share = () => {
    const awards = r.awards.slice(0, 4).map((a) => `• ${a.title}: ${name(a.playerId)?.name ?? '?'} (${a.value})`).join('\n');
    void Share.share({ message: `MANHUNT · ${s.code}\n${title.toUpperCase()}\n${WHY[r.reason]} · ${fmtTime(r.chaseDurationSec)}\n${awards}` }).catch(() => {});
  };

  return (
    <Screen scroll>
      <View style={{ alignItems: 'center', gap: 4 }}><Lbl>{WHY[r.reason]}</Lbl><Disp size={64} color={color} center>{title}</Disp></View>

      <Row wrap>
        {r.awards.map((a) => (
          <View key={a.id} style={{ flexBasis: '47%', flexGrow: 1, backgroundColor: T.s1, borderColor: T.line, borderWidth: 1, borderRadius: 16, padding: 12, gap: 4 }}>
            <Lbl>{a.title}</Lbl><Text style={{ fontFamily: T.mono, fontSize: 22, color: T.tx }}>{a.value}</Text><Text style={{ color: T.tx }}>{name(a.playerId)?.name}</Text>
          </View>
        ))}
      </Row>

      <Lbl>Route replay</Lbl>
      <View style={{ height: 240 }}><MapView zone={mapZone} jail={s.jail} lines={lines} markers={markers} fit /></View>
      <View>
        <RNSlider accessibilityLabel="Replay time" minimumValue={0} maximumValue={Math.round(maxT)} step={1} value={t} onValueChange={setT}
          minimumTrackTintColor={T.tx} maximumTrackTintColor={T.s3} thumbTintColor={T.tx} style={{ height: 40 }} />
        <View style={{ height: 10, marginHorizontal: 14 }}>
          {replayTicks(r, maxT).map((k, i) => (
            <View key={i} style={{ position: 'absolute', left: `${k.at * 100}%`, width: 4, height: 10, borderRadius: 2, backgroundColor: k.kind === 'jailbreak' ? T.warn : T.danger }} />
          ))}
        </View>
      </View>
      <Hint>{fmtTime(t)} / {fmtTime(maxT)} · red = catch, amber = jailbreak</Hint>

      <Card>
        {r.players.map((p, i) => (
          <SetRow key={p.playerId} first={i === 0} label={<Text style={{ color: T.tx }}><Text style={{ color: p.color }}>● </Text>{p.name}</Text>}>
            <Text style={{ color: T.tx2, fontSize: 12, textAlign: 'right', flexShrink: 1 }}>
              {p.startRole}{p.startRole !== p.endRole ? ` → ${p.endRole}` : ''}
              {p.survivedSec != null ? ` · ${fmtTime(p.survivedSec)}` : ''}
              {p.catches > 0 ? ` · ${p.catches} catch${p.catches > 1 ? 'es' : ''}` : ''}
              {` · ${(p.distanceM / 1000).toFixed(2)} km`}
              {p.closestCallM != null ? ` · ${p.closestCallM.toFixed(1)} m` : ''}
            </Text>
          </SetRow>
        ))}
      </Card>

      <Btn title="Share results" onPress={share} />
      {s.you.isHost && <Btn title="Play again" tone="runner" onPress={() => send({ type: 'rematch' })} />}
      <Btn title="Leave" tone="ghost" onPress={leave} />
    </Screen>
  );
}
