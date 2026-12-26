import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import type { CategoryId, PlayerSeat } from '@deepcut/shared';
import { QrCodeSvg } from '../components/QrCodeSvg';
import type { CircleViewProps } from './props';
import { Glyph, Head } from './art';
import { Climb } from './Climb';
import { Dock, Pick, TopBar, groundH, usePanel } from './Pick';
import { PlayView, Table } from './PlayView';
import type { Rival } from './Rival';
import { Stage } from './Stage';
import { C, CAT_ORDER, F } from './tokens';
import { Btn, IconBtn, Row, Scroll, Sheet, T } from './ui';

/** Same character for the same player on every phone: order of joining, not order on this screen. */
export function seatsFor(display: PlayerSeat[], active: string, me?: string, bonus: string[] = []): Rival[] {
  const order = [...display].sort((a, b) => a.joinedAt - b.joinedAt || a.playerId.localeCompare(b.playerId)).map((s) => s.playerId);
  const rank = [...display].sort((a, b) => b.points - a.points || a.joinedAt - b.joinedAt).map((s) => s.playerId);
  return display.map((s) => ({ place: rank.indexOf(s.playerId) + 1, typing: s.liveTyping || undefined, bonus: bonus.includes(s.playerId), id: s.playerId, name: s.username, i: order.indexOf(s.playerId), lives: s.leaves, points: s.points, active: s.playerId === active, me: s.playerId === me }));
}

export function CircleView(p: CircleViewProps & { onKick?: (id: string) => void }) {
  const seats = useMemo(() => seatsFor(p.displaySeats, p.matchStatus === 'playing' ? p.activePlayerId : '', p.myPlayerId, p.bonusPlayerIds), [p.displaySeats, p.activePlayerId, p.matchStatus, p.myPlayerId, p.bonusPlayerIds]);
  const marks = useMemo(() => p.drawnHistory.map((d) => ({ id: d.id, tier: d.tier, word: d.word, by: d.playerName, points: d.points, i: seats.find((s) => s.name === d.playerName)?.i })), [p.drawnHistory, seats]);
  if (p.matchStatus === 'waiting') return <Lobby p={p} seats={seats} />;
  if (p.matchStatus === 'finished') return <Over p={p} seats={seats} />;
  const mine = seats.find((s) => s.me), active = seats.find((s) => s.active);
  const alive = seats.filter((s) => s.lives > 0), at = alive.findIndex((s) => s.active), next = p.mode === 'sequence' ? alive[(at + 1) % Math.max(1, alive.length)] : undefined;
  const status = p.wsReconnecting ? 'Reconnecting…' : next && next !== active ? (next.me ? 'You’re next' : `${next.name.length > 14 ? `${next.name.slice(0, 13)}…` : next.name} is next`) : `${p.lifecycleValid} of ${p.lifecycleMax} found`;
  return (
    <PlayView mine={p.isYourTurn} watching={p.isSpectator} title={p.isYourTurn ? 'Your turn' : active ? `${active.name} is up` : 'Next turn'} sub={status} prompt={p.currentPrompt.text} clue={p.currentPrompt.visualClue} systemKeyboard={p.systemKeyboard} keyboardInset={p.keyboardInset} seats={seats} marks={marks}
      remainingMs={p.remainingMs} totalMs={p.totalTurnMs} graceMs={p.graceRemainingMs} beat={p.beatNonce} loss={p.lossTrigger} lives={mine?.lives ?? p.myLeaves} points={mine?.points ?? 0}
      draft={p.draft} onDraft={p.onChangeDraft} onSend={p.onSubmitAnswer} busy={p.isValidating} notice={p.retryNotice} suggestions={p.suggestions} shake={p.missShakeTrigger}
      banner={p.sayonaraBanner} reactions={p.reactions} onReact={p.onSendReaction} onLeave={p.onBack} onSkip={p.wsConnected ? undefined : p.onSkipTurn} onFarewell={p.wsConnected ? undefined : p.onSayonara} />
  );
}

function Lobby({ p, seats }: { p: CircleViewProps & { onKick?: (id: string) => void }; seats: Rival[] }) {
  const panel = usePanel(), { fs, kind } = panel, t = panel.side, practice = p.code === 'DESK', [sheet, setSheet] = useState<'qr' | 'who' | null>(null), [topics, setTopics] = useState(false);
  const n = seats.length, can = p.isHost && n >= 2, h = 26 + 10 + 3 + panel.base + 104 * Math.min(1.25, fs) + 8;
  const all = () => p.onSetCategories(p.categories.length === CAT_ORDER.length ? p.categories.slice(0, 1) : [...CAT_ORDER] as CategoryId[]);
  if (topics) return <Pick picked={p.categories} onToggle={p.onToggleCategory} onAll={all} onBack={() => setTopics(false)}><Btn grow fs={fs} label="Back to the room" onPress={() => setTopics(false)} /></Pick>;
  const head = (i: number) => <Head i={i} size={84} look={0.7} up />, shown = CAT_ORDER.filter((c) => p.categories.includes(c));
  const invite = practice ? null : <Btn grow tall={t} fs={fs} tone="soft" label={p.copiedLink ? 'Invite copied' : 'Send invite'} art={head(5)} onPress={p.onShareInvite} />, qr = practice ? null : <Btn grow tall={t} fs={fs} tone="soft" label="Show QR code" art={head(6)} onPress={() => setSheet('qr')} />;
  const bot = <Btn grow tall={t} fs={fs} tone="soft" label={n >= 10 ? 'Room is full' : 'Add a bot'} disabled={n >= 10 || !p.isHost} art={head(7)} onPress={p.onAddSeat} />;
  const start = <Btn grow tall={t} fs={fs} label={can ? `Start with ${n}` : p.isHost ? 'Waiting for one more' : 'Waiting for the host'} disabled={!can} art={seats.slice(0, 3).map((s) => <Head key={s.id} i={s.i} size={42} up />)} onPress={p.onHostStart} />;
  return (
    <>
      <Stage plain side={panel.side} panel={panel.panel} dockH={groundH(panel, h, true)} title={practice ? 'Practice' : p.code} max={120} seats={seats} ghosts={!practice}
        before={<T s={17 * fs} lh={24 * fs} f={F.bold}>{practice ? `You and ${n - 1} ${n === 2 ? 'bot' : 'bots'}` : 'Room code'}</T>} beforeH={24 * fs} after={<T s={16 * fs} lh={24 * fs}>{p.wsReconnecting ? 'Reconnecting…' : practice ? 'Same rules, no pressure' : `${n} of 10 here`}</T>} afterH={24 * fs}
        top={<TopBar p={panel} left={<IconBtn name="back" label="Leave room" onPress={p.onBack} />} mid={<Row gap={2}>{shown.slice(0, kind === 'wide' ? 8 : 3).map((c) => <Glyph key={c} cat={c} size={34} />)}{shown.length > (kind === 'wide' ? 8 : 3) ? <T s={15} f={F.bold} style={{ alignSelf: 'center' }}>+{shown.length - (kind === 'wide' ? 8 : 3)}</T> : null}</Row>} right={p.isHost ? <Btn tone="soft" label="Topics" onPress={() => setTopics(true)} /> : null} />}
        dock={<Dock p={panel} h={h} names><View style={[{ gap: 8, width: '100%', alignSelf: 'center' }, t ? { flex: 1 } : { maxWidth: 760 }]}>{practice ? <><Row grow={t}><Btn grow tall={t} fs={fs} tone="soft" label="Players" art={head(5)} onPress={() => setSheet('who')} />{bot}</Row><Row grow={t}>{start}</Row></> : <><Row grow={t}>{invite}{qr}</Row><Row grow={t}>{bot}{start}</Row></>}
</View></Dock>}
        over={!practice && p.isHost && p.onKick && n > 1 ? <View style={{ position: 'absolute', top: panel.insets.top + (kind === 'wide' ? 72 : 56), right: panel.panel + (t ? 0 : panel.insets.right) + 10 }}><Btn tone="soft" label="Players" onPress={() => setSheet('who')} /></View> : null} />
      {sheet === 'qr' ? <Sheet title={`Scan to join ${p.code}`} onClose={() => setSheet(null)} foot={<Row><Btn grow tone="soft" fs={fs} label={p.isProjectorMode ? 'Play on this screen' : 'Big screen mode'} onPress={() => { setSheet(null); p.onToggleProjector(!p.isProjectorMode); }} /><Btn grow fs={fs} label="Done" onPress={() => setSheet(null)} /></Row>}>
        <View style={{ alignItems: 'center', gap: 8 }}><QrCodeSvg value={p.inviteUrl} size={kind === 'short' ? 170 : 220} color={C.ink} backgroundColor={C.paper} /><T s={15} c={C.inkSoft} style={{ textAlign: 'center' }}>{p.shortJoinPath}</T></View></Sheet> : null}
      {sheet === 'who' ? <Sheet title="Players" onClose={() => setSheet(null)} foot={<Btn fs={fs} label="Done" onPress={() => setSheet(null)} />}><Table rows={seats} onKick={p.onKick} /></Sheet> : null}
    </>
  );
}

function Over({ p, seats }: { p: CircleViewProps; seats: Rival[] }) {
  const panel = usePanel(), { W, H, insets, kind, fs } = panel, router = useRouter(), last = p.winners?.survivorWinnerId, best = p.winners?.winnerId ?? p.winners?.rarityWinnerId;
  const top = seats.find((s) => s.id === best) ?? [...seats].sort((a, b) => a.place - b.place)[0], foot = 72 + Math.max(insets.bottom, 10), bar = kind === 'wide' ? 66 : 50;
  const rank = [...seats].sort((a, b) => Number(b === top) - Number(a === top) || a.place - b.place).map((s, i) => ({ ...s, place: i + 1 })), second = rank[1], mine = rank.find((s) => s.me);
  const sub = p.olaDelta ? `Rating ${p.olaDelta.delta >= 0 ? '+' : ''}${p.olaDelta.delta}, now ${p.olaDelta.nextOla}` : mine && !(mine.id === top?.id) ? `You came ${mine.place} of ${rank.length}` : second && top ? `${top.points - second.points} clear of ${second.name}` : '';
  return (
    <View style={{ flex: 1, backgroundColor: C.sun, paddingTop: insets.top + (kind === 'short' ? 4 : bar), paddingLeft: insets.left, paddingRight: insets.right }}>
      <Climb W={W - insets.left - insets.right} H={H - insets.top - (kind === 'short' ? 4 : bar) - foot} seats={rank} title={top ? (top.me ? 'You win' : `${top.name} wins`) : 'Match over'} sub={sub} badges={last ? { [last]: 'Last standing' } : undefined} />
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: foot, backgroundColor: C.paper, borderTopWidth: 3, borderColor: C.ink, paddingTop: 9, paddingHorizontal: Math.max(10, insets.left) }}><View style={{ width: '100%', maxWidth: 760, alignSelf: 'center' }}><Row><Btn grow tone="soft" fs={fs} label="Home" onPress={() => router.replace('/' as Href)} /><Btn grow fs={fs} label={p.isHost ? 'Rematch' : 'Ready again'} onPress={p.onPlayAgain} /></Row></View></View>
      <TopBar p={panel} left={<IconBtn name="back" label="Leave room" onPress={p.onBack} />} />
    </View>
  );
}
