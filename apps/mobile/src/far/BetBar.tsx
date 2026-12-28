import React, { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { stakes, wouldPay, type Bets } from '../bets';
import { Portrait } from './art';
import type { Rival } from './Rival';
import { C, F } from './tokens';
import { Btn, Item, Row, Sheet, T, useScreen } from './ui';

const n = (v: number) => v.toLocaleString('en-US');
export const Chip = ({ size = 28 }: { size?: number }) => <Svg width={size} height={size} viewBox="0 0 32 32"><Circle cx={16} cy={16} r={13.5} fill={C.sun} stroke={C.ink} strokeWidth={2.6} /><Circle cx={16} cy={16} r={9.5} fill="none" stroke={C.ink} strokeWidth={3} strokeDasharray="4.97 4.97" /><Circle cx={16} cy={16} r={4.5} fill={C.paper} stroke={C.ink} strokeWidth={2} /></Svg>;

export interface BetProps { bets: Bets; seats: Rival[]; onBet: (targetId: string, stake: number) => void }

/** One button that opens betting while it is open, and shows your bet after. Nothing at all when there is neither. */
export function BetBar({ bets: b, seats, onBet }: BetProps) {
  const { fs } = useScreen(), [open, setOpen] = useState(false), on = seats.find((s) => s.id === b.mine?.targetId);
  if (!b.open && !b.mine && !open) return null;
  return <><Btn grow tone="sun" fs={fs} label={b.mine ? `Your bet: ${n(b.mine.stake)} on ${on?.name ?? 'a player'}` : !b.pool ? 'Bet on who survives' : `Bet on who survives. Pool ${n(b.pool)}`} onPress={() => setOpen(true)} />{open ? <BetSheet bets={b} seats={seats} onBet={onBet} onClose={() => setOpen(false)} /> : null}</>;
}

function BetSheet({ bets: b, seats, onBet, onClose }: BetProps & { onClose: () => void }) {
  const { fs } = useScreen(), [who, setWho] = useState<string | null>(null), [want, setWant] = useState(100), options = stakes(b.balance ?? 0), stake = options.includes(want) ? want : options[options.length > 1 ? options.length - 2 : 0] ?? 0;
  const live = seats.filter((s) => s.lives > 0), pick = b.mine?.targetId ?? (live.some((s) => s.id === who) ? who : null), name = seats.find((s) => s.id === pick)?.name ?? '', placed = Boolean(b.mine), can = b.open && !placed;
  const shown = placed ? seats.filter((s) => s.lives > 0 || s.id === pick) : live;
  const status = placed ? `If ${name} is the last one standing, you get about ${n(wouldPay(b, pick!, b.mine!.stake, true))} chips.`
    : !b.open ? 'Betting has closed for this match.' : b.refused ? b.refused : b.balance === null ? 'Counting your chips…' : b.balance < 1 ? 'You are out of chips. You get 100 more tomorrow.'
    : pick ? `If ${name} is the last one standing, you get about ${n(wouldPay(b, pick, stake))} chips. If not, you lose ${n(stake)}.` : 'Pick who will be the last one standing.';
  return (
    <Sheet title={placed ? 'Your bet' : 'Who survives?'} onClose={onClose} foot={
      <View style={{ gap: 10 }}>
        {can && pick && options.length > 1 ? <View accessibilityRole="radiogroup" accessibilityLabel="Your stake"><Row>{options.map((o) => <Btn key={o} grow fs={fs * 0.92} h={48} tone="ink" on={o === stake} label={o === b.balance ? 'All' : n(o)} onPress={() => setWant(o)} />)}</Row></View> : null}
        <View accessibilityLiveRegion="polite"><T s={16 * fs} lh={21 * fs} f={F.bold}>{status}</T></View>
        {can && pick && options.length ? <Btn fs={fs} disabled={b.sending} label={b.sending ? 'Placing your bet…' : `Bet ${n(stake)} on ${name}`} onPress={() => onBet(pick, stake)} /> : null}
      </View>}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Chip size={34} /><T s={18 * fs} f={F.bold} style={{ flex: 1 }}>{b.balance === null ? 'Your chips' : `${n(b.balance)} chips`}</T><T s={16 * fs} f={F.bold} c={C.inkSoft}>{b.bettors ? `Pool ${n(b.pool)}` : 'No bets yet'}</T></View>
      <View accessibilityRole={can ? 'radiogroup' : undefined}>{shown.map((s) => { const on = b.byTarget[s.id] ?? 0; return <Item key={s.id} art={<Portrait i={s.i} size={56} on={pick === s.id} />} title={s.name} meta={`${s.lives} ${s.lives === 1 ? 'leaf' : 'leaves'}, ${on ? `${n(on)} bet` : 'no bets'}`}
        end={<View style={{ width: 76, height: 16, borderRadius: 8, borderWidth: 2.5, borderColor: C.ink, backgroundColor: C.paper, overflow: 'hidden' }}><View style={{ height: '100%', width: `${b.pool ? (on / b.pool) * 100 : 0}%`, backgroundColor: C.sun }} /></View>} onPress={() => { if (can) setWho(s.id); }} />; })}</View>
      <T s={15 * fs} lh={20 * fs} c={C.inkSoft}>The last player with leaves wins it, whatever the score. Backers share the pool and the house keeps 5%. One bet a match, and you can’t change it. Chips are free and have no cash value.</T>
    </Sheet>
  );
}

/** How your bet ended, on the results screen. */
export function Payout({ settled }: { settled: NonNullable<Bets['settled']> }) {
  const { fs, W } = useScreen(), text = settled.outcome === 'won' ? `Your bet won ${n(settled.payout)} chips` : settled.outcome === 'refunded' ? `Your ${n(settled.payout)} chips came back` : 'Your bet lost';
  return <View accessible accessibilityLabel={`${text}. You have ${n(settled.balance)}`} style={{ height: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}><Chip size={28} /><T s={17 * Math.min(fs, 1.15)} f={F.bold} numberOfLines={1}>{text}</T>{W < 380 ? null : <T s={16 * Math.min(fs, 1.15)} c={C.inkSoft} numberOfLines={1}>You have {n(settled.balance)}</T>}</View>;
}
