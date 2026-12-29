import React, { useState } from 'react';
import { View } from 'react-native';
import { Portrait } from './art';
import type { Rival } from './Rival';
import { C, F } from './tokens';
import { Btn, Item, Sheet, T, useScreen } from './ui';

const JUST_FOR_FUN = 'Just for fun. Nothing is staked, won or lost.';
const nameOf = (seats: Rival[], id?: string) => seats.find((s) => s.id === id)?.name ?? 'a player';

/** A friendly guess at the winner, for people who are not playing. */
export function CallBar({ seats, call, open, onCall }: { seats: Rival[]; call?: string; open: boolean; onCall: (targetId: string) => void }) {
  const { fs } = useScreen(), [sheet, setSheet] = useState(false);
  return <>
    <Btn grow tone="sun" fs={fs} label={call ? `Your call: ${nameOf(seats, call)}` : 'Call the winner'} onPress={() => setSheet(true)} />
    {sheet ? <Sheet title="Who will win?" onClose={() => setSheet(false)} foot={<T s={15 * fs} lh={20 * fs} c={C.inkSoft}>{open ? `${JUST_FOR_FUN} You can change your call until two players are left.` : `Calls are closed. ${JUST_FOR_FUN}`}</T>}>
      <View>{seats.filter((s) => !s.me).map((s) => <Item key={s.id} art={<Portrait i={s.i} size={56} on={call === s.id} />} title={s.name} meta={`${s.points} points`} onPress={() => { if (!open) return; onCall(s.id); setSheet(false); }} />)}</View>
    </Sheet> : null}
  </>;
}

/** On the results screen: who saw it coming. Judged by the same winner the screen names. */
export function CallResult({ mine, winner, seats, calls }: { mine?: string; winner: string; seats: Rival[]; calls: string[] }) {
  const { fs } = useScreen(), right = calls.filter((c) => c === winner).length;
  const text = !mine ? `${right} of ${calls.length} called it` : mine === winner ? `You called it. ${right} of ${calls.length} did` : `You called ${nameOf(seats, mine)}. Not this time`;
  return <View style={{ height: 36, alignItems: 'center', justifyContent: 'center' }}><T s={17 * Math.min(fs, 1.15)} f={F.bold} numberOfLines={1}>{text}</T></View>;
}
