import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import type { CategoryId, PlayerSeat } from '@deepcut/shared';
import { haptic } from '../haptics';
import { QrCodeSvg } from '../components/QrCodeSvg';
import type { CircleViewProps } from './props';
import { seatVisors } from './visors';
import { Clover, Glyph, Head, Mark, Portrait } from './art';
import { Choice } from './HomeView';
import { CallBar, CallResult } from './Call';
import { Climb } from './Climb';
import { Message } from './Message';
import { Dock, Pick, TopBar, groundH, usePanel } from './Pick';
import { PlayView, Table } from './PlayView';
import type { Rival } from './Rival';
import { Stage } from './Stage';
import { C, CAT_LABEL, CAT_ORDER, F } from './tokens';
import { Btn, IconBtn, Item, Row, Scroll, Sheet, T, Tap } from './ui';

/** The same character for the same player on every phone. Your pick is yours unless someone who joined earlier has it; then you get the next free one. */
export function seatsFor(display: PlayerSeat[], active: string, me?: string, bonus: string[] = []): Rival[] {
  const cast = seatVisors([...display].sort((a, b) => a.joinedAt - b.joinedAt || a.playerId.localeCompare(b.playerId)));
  const rank = [...display].sort((a, b) => b.points - a.points || a.joinedAt - b.joinedAt).map((s) => s.playerId);
  return display.map((s) => ({ place: rank.indexOf(s.playerId) + 1, typing: s.liveTyping || undefined, bonus: bonus.includes(s.playerId), id: s.playerId, name: s.username, i: cast.get(s.playerId)!, lives: s.leaves, points: s.points, active: s.playerId === active, me: s.playerId === me }));
}

export function CircleView(p: CircleViewProps & { onKick?: (id: string) => void }) {
  const seats = useMemo(() => seatsFor(p.displaySeats, p.matchStatus === 'playing' ? p.activePlayerId : '', p.myPlayerId, p.bonusPlayerIds), [p.displaySeats, p.activePlayerId, p.matchStatus, p.myPlayerId, p.bonusPlayerIds.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const marks = useMemo(() => p.drawnHistory.map((d) => ({ id: d.id, tier: d.tier, word: d.word, fixed: d.fixed, by: d.playerName, points: d.points, i: seats.find((s) => s.name === d.playerName)?.i })), [p.drawnHistory, seats]);
  /* only people who cannot change the result may call it: players who are out, and spectators */
  const isOut = seats.some((s) => s.me && s.lives < 1), stillIn = seats.filter((s) => s.lives > 0).length;
  const mayCall = !p.round && p.mode !== 'same_prompt' && p.code !== 'DESK' && !p.isProjectorMode && (p.isSpectator || isOut), myCall = p.calls[p.myPlayerId ?? ''];
  /* kept between clock ticks, so the play screen can skip them */
  const bench = useMemo(() => (isOut && !p.round ? <Bench p={p} seats={seats} call={mayCall} /> : undefined), [isOut, !p.round, seats, mayCall, p.voted, p.predictionScores, p.categories]); // eslint-disable-line react-hooks/exhaustive-deps
  const bar = useMemo(() => (mayCall && (stillIn > 2 || myCall) ? <CallBar seats={seats} call={myCall} open={stillIn > 2} onCall={p.onCall} /> : undefined), [mayCall, stillIn, myCall, seats]); // eslint-disable-line react-hooks/exhaustive-deps
  if (p.door) return <Door p={p} door={p.door} />;
  if (p.matchStatus === 'waiting') return <Lobby p={p} seats={seats} />;
  if (p.matchStatus === 'finished') return <Over p={p} seats={seats} />;
  if (p.round && (p.remainingMs > p.totalTurnMs || !p.isYourTurn)) return <Together p={p} seats={seats} />;
  const practice = p.code === 'DESK', mine = seats.find((s) => s.me), active = seats.find((s) => s.active);
  const alive = seats.filter((s) => s.lives > 0), at = alive.findIndex((s) => s.active), next = p.mode === 'sequence' ? alive[(at + 1) % Math.max(1, alive.length)] : undefined;
  const status = p.wsReconnecting ? 'Reconnecting…' : next && next !== active ? (next.me ? 'You’re next' : `${next.name.length > 14 ? `${next.name.slice(0, 13)}…` : next.name} is next`) : `${p.lifecycleValid} of ${p.lifecycleMax} found`;
  return (
    <PlayView mine={p.isYourTurn} watching={p.isSpectator} title={p.round ? `Round ${p.round.number} of ${p.round.of}` : p.isYourTurn ? 'Your turn' : active ? `${active.name} is up` : 'Next turn'} sub={status} prompt={p.currentPrompt.text} clue={p.currentPrompt.visualClue} systemKeyboard={p.systemKeyboard} onSystemKeyboard={p.onSystemKeyboard} keyboardInset={p.keyboardInset} seats={seats} marks={marks}
      remainingMs={p.remainingMs} totalMs={p.totalTurnMs} graceMs={p.graceRemainingMs} beat={p.beatNonce} loss={p.lossTrigger} lives={mine?.lives ?? p.myLeaves} points={mine?.points ?? 0}
      draft={p.draft} onDraft={p.onChangeDraft} onSend={p.onSubmitAnswer} busy={p.isValidating} notice={p.retryNotice} suggestions={p.suggestions} shake={p.missShakeTrigger}
      bench={bench} bar={bar}
      banner={p.wsReconnecting ? 'Reconnecting…' : p.sayonaraBanner} reactions={p.reactions} onReact={p.onSendReaction} onLeave={p.onBack} onSkip={practice ? p.onSkipTurn : undefined} onFarewell={practice ? p.onSayonara : undefined} />
  );
}

/** You are not in the room yet, and this says so: opening it, no connection, turned away, or open somewhere else. */
function Door({ p, door }: { p: CircleViewProps; door: NonNullable<CircleViewProps['door']> }) {
  const { fs } = usePanel(), router = useRouter(), full = /full/.test(door.why ?? ''), kicked = /^Removed/.test(door.why ?? ''), missing = /^No room/.test(door.why ?? ''), opening = door.state === 'opening', slow = opening && p.wsReconnecting;
  const title = opening ? p.code : door.state === 'lost' ? 'No connection' : door.state === 'moved' ? 'Open elsewhere' : full ? 'Room is full' : missing ? 'No room with that code' : kicked ? 'You’re out' : 'Can’t join';
  const sub = opening ? (slow ? 'Still trying to reach the room…' : 'Opening the room…') : door.state === 'lost' ? `We can’t reach room ${p.code} right now.` : door.state === 'moved' ? 'You opened this room in another tab or on another phone.' : full ? `Every seat in ${p.code} is taken. You can still watch.` : missing ? `Nobody is hosting ${p.code}. Check the code, or create the room yourself.` : kicked ? 'The host took you off the list.' : door.why ?? '';
  const home = <Btn grow tone="soft" fs={fs} label="Home" onPress={() => router.replace('/' as Href)} />, go = (params: Record<string, string>) => router.replace({ pathname: '/circle/[code]', params } as Href);
  const main = door.state === 'refused' ? (full ? <Btn grow fs={fs} label="Just watch" onPress={() => go({ code: p.code, spectate: '1' })} /> : missing ? <Btn grow fs={fs} label="Create this room" onPress={() => go({ code: p.code, create: '1' })} /> : null) : opening ? (slow ? <Btn grow fs={fs} label="Play a bot instead" onPress={() => go({ code: 'DESK', practice: '1' })} /> : null) : <Btn grow fs={fs} label={door.state === 'moved' ? 'Play here' : 'Try again'} onPress={p.onReopen} />;
  return <Message title={title} sub={sub} waiting={opening} onBack={p.onBack}>{home}{main}</Message>;
}

function Lobby({ p, seats }: { p: CircleViewProps & { onKick?: (id: string) => void }; seats: Rival[] }) {
  const panel = usePanel(), { fs, kind } = panel, t = panel.side, practice = p.code === 'DESK', [sheet, setSheet] = useState<'qr' | 'who' | 'rules' | 'bot' | null>(null), [topics, setTopics] = useState(false);
  const n = seats.length, can = p.isHost && n >= 2, h = 26 + 10 + 3 + panel.base + 104 * Math.min(1.25, fs) + 8;
  /* the code is the lobby's main job, so it takes whatever sky is free */
  const free = panel.H - panel.insets.top - (t ? 0 : h) - (kind === 'wide' ? 66 : 52) - (kind === 'wide' ? 370 : 330), qr = practice || t || free < 110 ? 0 : Math.round(Math.min(kind === 'wide' ? 250 : 220, free));
  const all = () => p.onSetCategories(p.categories.length === CAT_ORDER.length ? p.categories.slice(0, 1) : [...CAT_ORDER] as CategoryId[]);
  if (topics) return <Pick picked={p.categories} onToggle={p.onToggleCategory} onAll={all} onBack={() => setTopics(false)}><Btn grow fs={fs} label="Back to the room" onPress={() => setTopics(false)} /></Pick>;
  const head = (i: number) => <Head i={i} size={84} look={0.7} />, shown = CAT_ORDER.filter((c) => p.categories.includes(c));
  const invite = practice ? null : <Btn grow tall={t} fs={fs} tone="soft" label={p.copiedLink ? 'Invite copied' : 'Send invite'} art={head(5)} onPress={p.onShareInvite} />, big = practice ? null : <Btn grow tall={t} fs={fs} tone="soft" label="Show QR code" art={head(6)} onPress={() => setSheet('qr')} />;
  const bot = <Btn grow tall={t} fs={fs} tone="soft" label={n >= p.seatCap ? 'Room is full' : 'Add a bot'} disabled={n >= p.seatCap || !p.isHost} art={head(7)} onPress={() => (practice || !p.wsConnected ? p.onAddSeat() : setSheet('bot'))} />;
  const start = <Btn grow tall={t} fs={fs} label={can ? `Start with ${n}` : p.isHost ? 'Waiting for one more' : 'Waiting for the host'} disabled={!can} art={<View style={{ flexDirection: 'row', gap: 6, marginBottom: 14 }}>{seats.slice(0, 3).map((s) => <Portrait key={s.id} i={s.i} size={42} />)}</View>} onPress={p.onHostStart} />;
  return (
    <>
      <Stage plain side={panel.side} panel={panel.panel} dockH={groundH(panel, h, true)} title={practice ? 'Practice' : p.code} max={qr ? 96 : 120} share={qr ? 0.98 : undefined} seats={seats} ghosts={!practice}
        before={<View style={{ alignItems: 'center', gap: qr ? 6 : 0 }}>{qr ? <Tap onPress={() => setSheet('qr')} accessibilityLabel="QR code to join this room. Tap to make it bigger"><QrCodeSvg value={p.inviteUrl} size={qr} /></Tap> : null}<T s={17 * fs} lh={24 * fs} f={F.bold}>{practice ? `You and ${n - 1} ${n === 2 ? 'bot' : 'bots'}` : qr ? 'Scan to join, or type' : 'Room code'}</T></View>} beforeH={24 * fs + (qr ? qr + 6 : 0)} after={<T s={16 * fs} lh={24 * fs}>{p.wsReconnecting ? 'Reconnecting…' : practice ? (p.offline ? 'No connection, so here’s practice' : 'Same rules, no pressure') : `${n} of ${p.seatCap} here. ${p.mode === 'same_prompt' ? 'Everyone at once' : p.mode === 'random' ? 'Random turns' : 'Taking turns'}${panel.W < 380 ? '' : `, ${p.difficulty} clock`}`}</T>} afterH={24 * fs}
        top={<TopBar p={panel} left={<IconBtn name="back" label="Leave room" onPress={p.onBack} />} mid={<Row gap={2}>{shown.slice(0, kind === 'wide' ? 8 : 3).map((c) => <Glyph key={c} cat={c} size={34} />)}{shown.length > (kind === 'wide' ? 8 : 3) ? <T s={15} f={F.bold} style={{ alignSelf: 'center' }}>+{shown.length - (kind === 'wide' ? 8 : 3)}</T> : null}</Row>} right={practice ? <Btn tone="soft" label="Topics" onPress={() => setTopics(true)} /> : <Btn tone="soft" label="Rules" onPress={() => setSheet('rules')} />} />}
        dock={<Dock p={panel} h={h} names><View style={[{ gap: 8, width: '100%', alignSelf: 'center' }, t ? { flex: 1 } : { maxWidth: 760 }]}>{practice ? <><Row grow={t}><Btn grow tall={t} fs={fs} tone="soft" label="Players" art={head(5)} onPress={() => setSheet('who')} />{bot}</Row><Row grow={t}>{start}</Row></> : <><Row grow={t}>{invite}{big}</Row><Row grow={t}>{bot}{start}</Row></>}
</View></Dock>} />
      {sheet === 'qr' ? <Sheet title={`Scan to join ${p.code}`} onClose={() => setSheet(null)} foot={<Btn tone="soft" fs={fs} label={p.isProjectorMode ? 'Play on this screen' : 'Big screen mode'} onPress={() => { setSheet(null); p.onToggleProjector(!p.isProjectorMode); }} />}>
        <View style={{ alignItems: 'center', gap: 8 }}><QrCodeSvg value={p.inviteUrl} size={kind === 'short' ? 190 : 300} /><T s={15} c={C.inkSoft} style={{ textAlign: 'center' }}>{p.shortJoinPath}</T></View></Sheet> : null}
      {sheet === 'rules' ? <Sheet title={p.isHost ? 'Room rules' : 'Room rules, set by the host'} onClose={() => setSheet(null)} foot={n > 1 && p.onKick && p.isHost ? <Btn tone="soft" fs={fs} label="Remove a player" onPress={() => setSheet('who')} /> : undefined}>
        {p.isHost ? <Item title="Topics" meta={shown.map((c) => CAT_LABEL[c]).join(', ')} art={<Glyph cat={shown[0] ?? 'random'} size={46} />} onPress={() => { setSheet(null); setTopics(true); }} /> : null}
        <Choice label="How you play" value={p.mode} options={[['sequence', 'Take turns'], ['random', 'Random turns'], ...(p.wsConnected ? [['same_prompt', 'Everyone at once'] as ['same_prompt', string]] : [])]} onPick={(mode) => p.onRules({ mode })} />
        <T s={15 * fs} c={C.inkSoft}>{p.mode === 'same_prompt' ? 'One question, everyone answers together. Fast and rare scores most, a shared answer pays half, and nobody is knocked out.' : 'One player at a time. Miss your turn and you lose a leaf.'}</T>
        <Choice label="Clock" value={p.difficulty} options={[['relaxed', 'Relaxed'], ['standard', 'Standard'], ['sharp', 'Sharp']]} onPick={(difficulty) => p.onRules({ difficulty })} />
        {p.mode === 'same_prompt' ? <Choice label="Rounds" value={p.rounds} options={[[3, '3'], [5, '5'], [7, '7'], [10, '10']]} onPick={(rounds) => p.onRules({ rounds })} /> : null}</Sheet> : null}
      {sheet === 'bot' ? <Sheet title="Pick a bot" onClose={() => setSheet(null)}><View>{([[9, 'Rookie', 'Forgets a lot, plays it safe', 'rookie'], [5, 'Valor', 'Steady, rarely slips', 'valor'], [1, 'Loki', 'Sly, goes for rare answers', 'loki']] as const).map(([i, l, d, level]) => <Item key={level} art={<Portrait i={i} size={kind === 'short' ? 60 : 80} />} title={l} meta={d} onPress={() => { p.onAddSeat(level); setSheet(null); }} />)}</View></Sheet> : null}
      {sheet === 'who' ? <Sheet title="Players" onClose={() => setSheet(null)}><Table rows={seats} onKick={p.onKick} /></Sheet> : null}
    </>
  );
}

function Over({ p, seats }: { p: CircleViewProps; seats: Rival[] }) {
  const panel = usePanel(), { W, H, insets, kind, fs } = panel, router = useRouter(), last = p.winners?.survivorWinnerId, best = p.winners?.winnerId ?? p.winners?.rarityWinnerId;
  const top = seats.find((s) => s.id === best) ?? [...seats].sort((a, b) => a.place - b.place)[0], called = Object.values(p.calls), foot = 72 + (called.length ? 40 : 0) + Math.max(insets.bottom, 10), bar = kind === 'wide' ? 66 : 50;
  const won = Boolean(top?.me);
  useEffect(() => { if (won) haptic('win'); }, [won]);
  const rank = [...seats].sort((a, b) => Number(b === top) - Number(a === top) || a.place - b.place).map((s, i) => ({ ...s, place: i + 1 })), second = rank[1], mine = rank.find((s) => s.me);
  const sub = p.olaDelta ? `Rating ${p.olaDelta.delta >= 0 ? '+' : ''}${p.olaDelta.delta}, now ${p.olaDelta.nextOla}` : mine && !(mine.id === top?.id) ? `You came ${mine.place} of ${rank.length}` : second && top ? `${top.points - second.points} clear of ${second.name}` : '';
  const many = rank.length > 5 && kind !== 'wide', areaW = W - insets.left - insets.right, areaH = H - insets.top - (kind === 'short' ? 4 : bar) - foot, title = top ? (top.me ? 'You win' : `${top.name} wins`) : 'Match over';
  return (
    <View style={{ flex: 1, overflow: 'hidden', backgroundColor: C.sun, paddingTop: insets.top + (kind === 'short' ? 4 : bar), paddingLeft: insets.left, paddingRight: insets.right }}>
      {many ? (
        <View style={{ height: areaH, flexDirection: kind === 'short' ? 'row-reverse' : 'column' }}>
          <Climb W={kind === 'short' ? areaW * 0.5 : areaW} H={kind === 'short' ? areaH : areaH * 0.54} seats={rank.slice(0, 3)} title={kind === 'short' ? undefined : title} sub={sub} />
          <View style={{ flex: 1, backgroundColor: C.paper, borderTopWidth: 3, borderRightWidth: kind === 'short' ? 3 : 0, borderColor: C.ink, paddingHorizontal: 12, paddingTop: 6 }}>
            {kind === 'short' ? <T s={title.length > 10 ? 25 : 36} lh={44} f={title.length > 14 ? F.slim : F.reg} numberOfLines={1} style={{ marginLeft: 48, marginRight: 46 }}>{title}</T> : null}
            <Scroll>{rank.slice(3).map((r) => <View key={r.id} accessible accessibilityLabel={`${r.place}: ${r.me ? 'You' : r.name}, ${r.points} points, ${r.lives} leaves`} style={{ height: kind === 'short' ? 44 : 52, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 2, borderColor: C.key }}><T s={18} f={F.reg} style={{ width: 28 }}>{r.place}</T><Head i={r.i} size={kind === 'short' ? 36 : 42} out={r.lives < 1} /><View style={{ flex: 1 }}><T s={17} lh={20} f={F.bold} numberOfLines={1}>{r.me ? 'You' : r.name}</T><T s={14} lh={17} c={C.inkSoft}>{r.id === last ? 'Last standing' : `${(top?.points ?? 0) - r.points} behind`}</T></View><Clover leaves={r.lives} size={32} /><T s={22} f={F.reg} style={{ minWidth: 34, textAlign: 'right' }}>{r.points}</T></View>)}</Scroll>
          </View>
        </View>
      ) : <Climb W={areaW} H={areaH} seats={rank} title={title} sub={sub} badges={last ? { [last]: 'Last standing' } : undefined} />}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: foot, backgroundColor: C.paper, borderTopWidth: 3, borderColor: C.ink, paddingTop: 9, paddingHorizontal: Math.max(10, insets.left) }}><View style={{ width: '100%', maxWidth: 760, alignSelf: 'center', gap: 4 }}>{called.length && top ? <CallResult mine={p.calls[p.myPlayerId ?? '']} winner={top.id} seats={seats} calls={called} /> : null}<Row><Btn grow tone="soft" fs={fs} label="Home" onPress={() => router.replace('/' as Href)} /><Btn grow fs={fs} label={p.isHost ? 'Rematch' : p.isSpectator ? 'Watch next match' : 'Ready again'} onPress={p.onPlayAgain} /></Row></View></View>
      <TopBar p={panel} left={<IconBtn name="back" label="Leave room" onPress={p.onBack} />} />
    </View>
  );
}

/** Out of leaves, not out of the game: call who falls next, and vote for the next topic. */
function Bench({ p, seats, call }: { p: CircleViewProps; seats: Rival[]; call?: boolean }) {
  const { fs } = usePanel(), [sheet, setSheet] = useState<'who' | 'vote' | null>(null), [pick, setPick] = useState<string | null>(null), voted = Boolean(p.myPlayerId && p.voted.includes(p.myPlayerId)), right = p.predictionScores[p.myPlayerId ?? ''] ?? 0;
  return (
    <>
      <Row><Btn grow tone={call ? 'soft' : 'sun'} fs={fs} label={pick ? `Your call: ${seats.find((s) => s.id === pick)?.name ?? ''}` : 'Who falls next?'} onPress={() => setSheet('who')} /><Btn grow tone="soft" fs={fs} label={voted ? 'Voted' : 'Vote next topic'} onPress={() => setSheet('vote')} /></Row>
      {sheet === 'who' ? <Sheet title="Who runs out next?" onClose={() => setSheet(null)} foot={<T s={15 * fs} c={C.inkSoft}>{right} right so far</T>}><View>{seats.filter((s) => s.lives > 0).map((s) => <Item key={s.id} art={<Portrait i={s.i} size={60} on={pick === s.id} />} title={s.name} meta={`${s.points} points`} end={<Clover leaves={s.lives} size={36} />} onPress={() => { setPick(s.id); p.onPredict(s.id); setSheet(null); }} />)}</View></Sheet> : null}
      {sheet === 'vote' ? <Sheet title="Next topic" onClose={() => setSheet(null)}><View>{p.categories.map((c) => <Item key={c} art={<Glyph cat={c} size={46} />} title={CAT_LABEL[c]} onPress={() => { p.onVote(c); setSheet(null); }} />)}</View></Sheet> : null}
    </>
  );
}

/** Same Prompt, once you have answered: watch everyone climb. Words stay hidden until the round closes. */
function Together({ p, seats }: { p: CircleViewProps; seats: Rival[] }) {
  const panel = usePanel(), { W, H, insets, kind, fs } = panel, round = p.round!, open = p.remainingMs > p.totalTurnMs && Boolean(round.reveal), wait = seats.filter((s) => !round.locked.includes(s.id)).length;
  const rows = open ? [...round.reveal!].sort((a, b) => b.points - a.points) : [], foot = (open ? Math.min(H * 0.34, 20 + Math.max(1, Math.ceil(rows.length / (W > 700 ? 2 : 1))) * 46) : 74) + Math.max(insets.bottom, 10), bar = kind === 'wide' ? 66 : 50, secs = Math.max(0, Math.ceil(p.remainingMs / 1000));
  return (
    <View style={{ flex: 1, backgroundColor: open ? C.sun : C.sky, paddingTop: insets.top + (kind === 'short' ? 4 : bar), paddingLeft: insets.left, paddingRight: insets.right }}>
      <Climb crown={false} W={W - insets.left - insets.right} H={H - insets.top - (kind === 'short' ? 4 : bar) - foot} seats={seats} title={open ? `Round ${round.revealed?.number ?? round.number} of ${round.of}` : p.currentPrompt.text} sub={open ? (round.revealed?.prompt ?? 'Here’s what everyone said') : wait ? `${wait} still thinking` : 'All in'} done={open ? undefined : round.locked} />
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: foot, backgroundColor: C.paper, borderTopWidth: 3, borderColor: C.ink, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 8), paddingHorizontal: Math.max(12, insets.left) }}>
        {open ? <Scroll><View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{rows.length ? rows.map((r) => { const s = seats.find((x) => x.id === r.playerId); return <View key={r.playerId} style={{ width: W > 700 ? '50%' : '100%', height: 44, flexDirection: 'row', alignItems: 'center', gap: 9, paddingRight: 14 }}>{s ? <Head i={s.i} size={36} /> : null}<Mark tier={r.tier} size={26} /><T s={18 * Math.min(fs, 1.15)} f={F.bold} numberOfLines={1} style={{ flex: 1 }}>{r.word}{r.shared ? ' (shared, half points)' : ''}</T><T s={20} f={F.reg}>+{r.points}</T></View>; }) : <T s={18} f={F.bold}>Nobody found one</T>}</View></Scroll>
          : <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 }}><T s={40} lh={48} f={F.reg}>{secs}</T><T s={19 * Math.min(fs, 1.2)} f={F.reg}>Locked in</T></View>}
      </View>
      <TopBar p={panel} left={<IconBtn name="back" label="Leave the game" onPress={p.onBack} />} />
    </View>
  );
}
