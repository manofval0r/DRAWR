import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, TextInput, View } from 'react-native';
import type { ReactionId, RarityTier, VisualClue } from '@deepcut/shared';
import { Clue, clueH } from './Clue';
import { haptic } from '../haptics';
import { playSound } from '../sound';
import { Clover, Head, Mark } from './art';
import { Handover } from './Handover';
import { Keys } from './Keys';
import { fitText } from './layout';
import { Others, type Rival } from './Rival';
import { verdict, type SkyAct, type SkyHit } from './Sky';
import { Burst, Stage, type Seat } from './Stage';
import { C, F, TIERS, TIER_ORDER } from './tokens';
import { Btn, IconBtn, MuteBtn, Row, Item, Sheet, T, Tap, useReducedMotion, useScreen } from './ui';

export interface PlayMark { id: string; tier: RarityTier; word: string; by: string; points: number; i?: number; fixed?: boolean }
export interface PlayProps {
  mine: boolean; watching?: boolean; title: string; sub: string; prompt: string; seats: Rival[]; marks: PlayMark[];
  remainingMs: number; totalMs: number; graceMs: number; beat: number; loss: number; lives: number; points: number;
  draft: string; onDraft: (t: string) => void; onSend: (word?: string) => void; busy: boolean; notice: string | null; suggestions: string[]; shake?: number;
  banner?: string | null; reactions?: Array<{ id: string; username: string; reactionId: ReactionId }>; onReact?: (r: ReactionId) => void;
  /** Solo: your best run stands in as the rival. */
  ghost?: Rival;
  /** Shown in place of the reactions, for players who are out. */
  bench?: React.ReactNode; /** A second row under the horizon, above the first. */ bar?: React.ReactNode; clue?: VisualClue; systemKeyboard?: boolean; keyboardInset?: number; /** The player switched keyboards; remember it. */
  onSystemKeyboard?: (own: boolean) => void;
  onLeave: () => void; /** Left out in live rooms, where the server has no skip. */
  onSkip?: () => void; /** Only works on the last leaf. */
  onFarewell?: () => void;
}
const REACT: Record<ReactionId, string> = { clap: 'Nice', spark: 'How?!', respect: 'Respect' };

/** The newest answer races up the ladder, one note and one buzz per band, then lands. About a second, then play goes on. */
function useFlight(last: PlayMark | undefined, still: boolean, mine: boolean) {
  const [fly, set] = useState<{ m: PlayMark; step: number; done: boolean } | null>(null), seen = useRef(last?.id), timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    if (!last || last.id === seen.current) return;
    seen.current = last.id; timers.current.forEach(clearTimeout); timers.current = []; // a cleared board must not cancel the hide timer
    const end = TIERS[last.tier].i; let at = 0;
    haptic(mine ? last.tier : 'rival');
    for (let i = still ? end : 0; i <= end; i++) {
      timers.current.push(setTimeout(() => { set({ m: last, step: i, done: i === end }); playSound(i === end ? 'accept' : 'tick');  }, at));
      at += 85;
    }
    timers.current.push(setTimeout(() => set(null), at + (end === 4 ? 1500 : 800)));
    AccessibilityInfo.announceForAccessibility(`${last.by}: ${last.word}. ${TIERS[last.tier].label}, ${last.points} points`);
  }, [last, still]); // eslint-disable-line react-hooks/exhaustive-deps
  return fly;
}

/** Same value, or lists with the same things in them. */
const same = (a: unknown, b: unknown) => Object.is(a, b) || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => Object.is(x, b[i])));

/** The clock ticks ten times a second, but only the turning sky needs that. Everything else redraws when it changes, or twice a second. */
export function PlayView(p: PlayProps) {
  const live = useRef(p), turn = useRef(new Animated.Value(0)).current, calls = useRef<Record<string, (...a: unknown[]) => unknown>>({}); live.current = p;
  const f = 1 - Math.max(0, p.remainingMs) / Math.max(1, p.totalMs);
  useLayoutEffect(() => { turn.setValue(Math.min(1, Math.max(0, f))); }, [f, turn]);
  const calm = { ...p } as Record<string, unknown>;
  for (const k of ['remainingMs', 'graceMs']) calm[k] = Math.ceil((calm[k] as number) / 500) * 500;
  for (const k in calm) if (typeof calm[k] === 'function') calm[k] = calls.current[k] ??= (...a) => (live.current as unknown as Record<string, (...x: unknown[]) => unknown>)[k]?.(...a);
  return <Play {...(calm as unknown as PlayProps)} turn={turn} />;
}

const Play = React.memo(function Play(p: PlayProps & { turn: Animated.Value }) {
  const { W, H, insets, kind, fs } = useScreen(), still = useReducedMotion();
  const [sheet, setSheet] = useState<'taken' | 'leave' | 'score' | 'board' | null>(null), [out, setOut] = useState<string | null>(null), lossSeen = useRef(p.loss);
  const last = p.marks[p.marks.length - 1], fly = useFlight(last, still, last?.by === 'You' || Boolean(last && p.seats.some((x) => x.me && x.name === last.by))), dark = Boolean(fly?.done && fly.m.tier === 'drawn_once');
  useEffect(() => { if (p.loss === lossSeen.current) return; lossSeen.current = p.loss; setOut('Time’s up for this one'); const t = setTimeout(() => setOut(null), 1700); return () => clearTimeout(t); }, [p.loss]);
  /* Once the last answer has had its moment, the turn changes hands. */
  const upNow = p.seats.find((x) => x.active)?.id, upSeen = useRef(upNow), [hand, setHand] = useState<Rival | null>(null), solo = p.seats.length < 2;
  useLayoutEffect(() => {
    if (fly || out || !upNow || upNow === upSeen.current) return;
    upSeen.current = upNow; if (!still && !solo) setHand(p.seats.find((x) => x.id === upNow) ?? null);
  }, [upNow, fly, out, still, solo]); // eslint-disable-line react-hooks/exhaustive-deps
  const [act, setAct] = useState<SkyAct | null>(null), acts = useRef(0), react = (a: SkyHit) => setAct({ ...a, n: ++acts.current });
  useEffect(() => { const v = p.mine ? verdict(p.notice) : null; if (v) react(v); else setAct((a) => (a?.kind === 'taken' ? null : a)); }, [p.notice, p.shake, p.mine]);
  useEffect(() => { if (fly?.done) react({ kind: 'land', tier: fly.m.tier }); }, [fly?.done, fly?.m.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const livesSeen = useRef(p.seats);
  useEffect(() => {
    const was = livesSeen.current.find((o) => o.me)?.lives, now = p.seats.find((o) => o.me)?.lives;
    if (was != null && now != null && was !== now) haptic(now < was ? 'leafLost' : 'leafGained');
    const hurt = p.seats.find((s) => (livesSeen.current.find((o) => o.id === s.id)?.lives ?? 0) > s.lives); livesSeen.current = p.seats;
    if (hurt) react({ kind: 'leaf', mine: Boolean(hurt.me) });
    if (hurt) setOut((o) => o && `${hurt.me ? 'You lost' : `${hurt.name} lost`} a leaf, ${hurt.lives} left`);
  }, [p.seats]);

  const shake = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (p.shake && !still) Animated.sequence([-9, 8, -5, 3, 0].map((v) => Animated.timing(shake, { toValue: v, duration: 55, useNativeDriver: Platform.OS !== 'web' }))).start(); }, [p.shake, still, shake]);
  const secs = Math.max(0, Math.ceil((p.remainingMs > 0 ? p.remainingMs : p.graceMs) / 1000)), hotLast = p.mine && secs <= 5;
  useEffect(() => { if (p.mine && !solo) haptic('turn'); }, [p.mine, solo]);
  useEffect(() => { if (p.mine) AccessibilityInfo.announceForAccessibility(`Your turn. ${p.prompt}`); }, [p.mine, p.prompt]);
  useEffect(() => { if (p.mine && (secs === 10 || secs === 5) && p.remainingMs > 0) AccessibilityInfo.announceForAccessibility(`${secs} seconds left`); }, [secs, p.mine]); // eslint-disable-line react-hooks/exhaustive-deps

  /* On-screen keys on every phone and on native tablets; a laptop brings its own. */
  const canSwitch = !(kind === 'wide' && Platform.OS === 'web'), system = Boolean(p.systemKeyboard) && canSwitch, lift = system && p.mine ? p.keyboardInset ?? 0 : 0;
  /* sideways with the phone's keyboard up there is barely a strip left: question, clock and field only */
  const strip = kind === 'short' && lift > 0;
  const keys = p.mine && !system && !(kind === 'wide' && Platform.OS === 'web'), split = keys && kind === 'short', tiny = kind === 'tall' && H - insets.top - insets.bottom < 640,  inputH = split || (kind === 'short' && system) ? 50 : Math.round(kind === 'wide' ? 65 : 56 * (fs > 1 ? 1.08 : 1));
  const swap = useRef(p.onSystemKeyboard); swap.current = p.onSystemKeyboard;
  const input = useRef<React.ComponentRef<typeof TextInput>>(null), can = p.draft.trim().length > 0 && !p.busy;
  useEffect(() => { if (p.mine && !sheet) input.current?.focus(); }, [p.mine, sheet, p.prompt]);
  /* A field that already has focus keeps its old keyboard, so hand focus back and take it again. */
  const wasSystem = useRef(system);
  useLayoutEffect(() => {
    if (wasSystem.current === system) return;
    wasSystem.current = system;
    if (!p.mine) return;
    input.current?.blur();
    if (Platform.OS === 'web') { input.current?.focus(); return; } // iPhones open the keyboard only inside the tap itself
    const t = setTimeout(() => input.current?.focus(), 80); return () => clearTimeout(t);
  }, [system, p.mine]);
  /* Two quick taps can land before a redraw, so keys build on the latest text, not the drawn one. */
  const text = useRef(p.draft), put = useRef(p.onDraft); text.current = p.draft; put.current = p.onDraft;
  const onKey = useCallback((k: string) => { text.current = k === 'del' ? text.current.slice(0, -1) : (text.current + k).slice(0, 80); put.current(text.current); }, []);
  const submit = (word?: string) => { haptic('submit'); p.onSend(word); if (system) input.current?.focus(); /* tapping Send must not close the phone's keyboard */ };
  const back = system && p.mine && p.onSystemKeyboard ? <Tap onPress={() => p.onSystemKeyboard!(false)} accessibilityLabel="Back to the game’s keyboard" style={{ height: inputH, minWidth: 62, paddingHorizontal: 8, borderRadius: 18, backgroundColor: C.sun, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}><T s={14} lh={15} f={F.bold}>Game</T><T s={14} lh={15} f={F.bold}>keys</T></Tap> : null, own = useCallback(() => swap.current?.(true), []);
  const field = (
    <Animated.View style={{ flex: split ? undefined : 1, transform: [{ translateX: shake }] }}>
      <TextInput ref={input} value={p.draft} onChangeText={(t) => p.onDraft(t.slice(0, 80))} onSubmitEditing={() => can && submit()} submitBehavior="submit" maxLength={80} allowFontScaling={false} accessibilityLabel="Your answer" placeholder={p.busy ? 'Checking…' : split ? 'Answer' : 'Type an answer'} placeholderTextColor={C.inkSoft}
        autoCorrect={false} autoCapitalize="none" autoComplete="off" spellCheck={false} returnKeyType="send" disableFullscreenUI showSoftInputOnFocus={!keys} {...(Platform.OS === 'web' && keys ? { inputMode: 'none' as const } : null)}
        style={[{ height: inputH, borderRadius: 18, borderWidth: hotLast ? 5 : 3, borderColor: hotLast ? C.alarm : C.ink, backgroundColor: C.paper, paddingHorizontal: 14, paddingVertical: 0, fontFamily: F.bold, fontSize: 20 * fs, color: C.ink, width: '100%' }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]} />
    </Animated.View>
  );
  const send = <Btn h={split ? 48 : 52} label={p.busy ? 'Wait' : 'Send'} fs={fs} disabled={!can} onPress={() => submit()} />;
  /* A "did you mean" is accepted with one tap, never retyped against the clock. */
  const meant = /^Did you mean "(.+)"\?/.exec(p.notice ?? '')?.[1];
  const hints = meant ? [meant] : p.suggestions.slice(0, split ? 1 : 2), sayOn = p.mine && Boolean(p.notice || hints.length);
  const say = sayOn ? (
    <View accessibilityLiveRegion="polite" style={{ height: split || strip ? 32 : 48, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.say, borderRadius: 16, paddingLeft: 12, paddingRight: 4 }}>
      {p.notice && !(split && hints.length) ? <T s={strip ? 13 : 15 * fs} lh={strip ? 15 : 17 * fs} f={F.bold} numberOfLines={split ? 1 : 2} style={{ flex: 1 }}>{p.notice}</T> : null}
      {hints.map((h) => <Tap key={h} onPress={() => submit(h)} accessibilityLabel={`Send ${h}`} style={{ minHeight: split || strip ? 28 : 40, maxWidth: 160, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 20, backgroundColor: C.paper }} hitSlop={split ? 12 : 6}><T s={15 * fs} f={F.bold} numberOfLines={1}>{h}</T></Tap>)}
    </View>
  ) : null;

  const pad = kind === 'wide' ? 24 : 10, base = Math.max(insets.bottom, 10), col = { width: '100%' as const, maxWidth: 760, alignSelf: 'center' as const };
  const showReact = !p.mine && Boolean(p.onReact || p.bench);
  const dockH = split ? 160 + 12 + Math.max(insets.bottom, 6) : 8 + (p.mine ? (kind === 'wide' ? 58 : 0) + inputH + (keys ? 10 + 210 : 0) : showReact ? 52 * Math.min(1.25, fs) * (p.bar ? 2 : 1) + (p.bar ? 8 : 0) : 0) + (lift ? 10 + lift : base);
  const dock = (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: dockH, paddingTop: split ? 6 : 8, paddingBottom: split ? Math.max(insets.bottom, 6) : lift ? 10 + lift : base, paddingLeft: Math.max(insets.left, split ? 6 : pad), paddingRight: Math.max(insets.right, split ? 6 : pad), backgroundColor: hotLast ? C.hotDock : C.paper, borderTopWidth: 3, borderColor: C.ink, gap: 10 }}>
      {split ? <Keys split hot={hotLast} onKey={onKey} onOwn={p.onSystemKeyboard ? own : undefined} half={Math.max(215, Math.min(270, (W - Math.max(insets.left, 6) - Math.max(insets.right, 6) - 210) / 2))} mid={(space) => <>{field}{send}{space}</>} />
        : p.mine ? <View style={[col, { gap: 10 }]}>{kind === 'wide' ? <View style={{ height: 48 }}>{say}</View> : null}<Row>{back}{field}{send}</Row>{keys ? <Keys hot={hotLast} onKey={onKey} onOwn={p.onSystemKeyboard ? own : undefined} /> : null}</View>
        : p.bench ? <View style={[col, { gap: 8 }]}>{p.bar ? <Row>{p.bar}</Row> : null}{p.bench}</View> : showReact ? <View style={[col, { gap: 8 }]}>{p.bar ? <Row>{p.bar}</Row> : null}<Row>{(Object.keys(REACT) as ReactionId[]).map((r) => <Btn key={r} grow tone="soft" fs={fs} label={REACT[r]} onPress={() => p.onReact!(r)} />)}</Row></View> : null}
    </View>
  );
  const fg = dark ? C.paper : C.ink;
  /* Opposing sides: you against whoever is up, or against the best of the rest while you play. */
  const me = p.seats.find((x) => x.me), foes = [...p.seats.filter((x) => !x.me), ...(p.ghost ? [p.ghost] : [])].sort((a, b) => a.place - b.place), foe = foes.find((x) => x.active) ?? foes.find((x) => x.lives > 0) ?? foes[0];
  const others = useMemo(() => foes.filter((x) => x !== foe), [p.seats, p.ghost, foe]) /* eslint-disable-line react-hooks/exhaustive-deps */, gap = me && foe ? me.points - Math.max(...foes.map((x) => x.points)) : 0, lead = foes.find((x) => x.points === Math.max(...foes.map((y) => y.points)));
  const race = !me || !foe ? p.sub : gap > 0 ? `You lead by ${gap}` : gap < 0 ? `${lead!.name.length > 12 ? `${lead!.name.slice(0, 11)}…` : lead!.name} leads by ${-gap}` : 'All level';
  const duel = { me: me && { ...me, typing: p.mine ? p.draft : undefined }, foe, others };
  const top = (
    <View style={{ position: 'absolute', top: insets.top + (kind === 'wide' ? 12 : 2), left: insets.left + pad, right: insets.right + pad, height: 48, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <IconBtn name="back" color={fg} label="Leave or skip" onPress={() => setSheet('leave')} />
      <Tap onPress={() => setSheet('board')} accessibilityLabel={`${p.title}. ${race}. Open standings`} style={{ flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
        {kind === 'short' && others.length ? <Others list={others} w={W - insets.left - insets.right - 240} fg={fg} /> : <><T s={(kind === 'wide' ? 24 : 18) * Math.min(fs, 1.15)} lh={kind === 'wide' ? 28 : 21} f={F.reg} c={fg} numberOfLines={1}>{p.title}</T><T s={kind === 'wide' ? 18 : 14} lh={kind === 'wide' ? 22 : 17} f={F.bold} c={fg} numberOfLines={1}>{foe ? race : p.sub}</T></>}
      </Tap>
      <Tap onPress={() => setSheet('taken')} accessibilityLabel={`${p.marks.length} answers taken. Open the list`} style={{ height: 48, minWidth: 52, paddingHorizontal: 10, borderRadius: 24, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center' }}><T s={17} lh={19} f={F.reg}>{p.marks.length}</T><T s={13} lh={15} f={F.bold}>taken</T></Tap>
      <MuteBtn color={fg} />
    </View>
  );
  const tight = () => {
    const bandH = H - dockH - insets.top, room = W - insets.left - insets.right - 48 - 96 - 118 - 44, words = fly ? `${TIERS[TIER_ORDER[fly.step]!].label}: ${fly.m.word}` : p.prompt, q = fitText(words, room, bandH - (sayOn ? 46 : 14), 40, 4);
    const score = (r: Rival, name: string) => <View accessible accessibilityLabel={`${name}: ${r.points} points, ${r.lives} leaves`} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 5 }}><T s={14} f={F.bold} numberOfLines={1} style={{ maxWidth: 52 }}>{name}</T><T s={20} lh={24} f={F.reg}>{r.points}</T><Clover leaves={r.lives} size={22} /></View>;
    return (
      <View style={{ position: 'absolute', top: insets.top, left: insets.left + 6, right: insets.right + 10, height: bandH, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconBtn name="back" label="Leave or skip" onPress={() => setSheet('leave')} />
        <T s={62} lh={72} f={F.reg} c={secs <= 5 ? '#B81E0A' : secs <= 10 ? '#C8321A' : C.ink} accessible accessibilityRole="timer" accessibilityLabel={`${secs} seconds left`} style={{ width: 96, textAlign: 'center' }}>{secs}</T>
        <View style={{ flex: 1, gap: 4, justifyContent: 'center' }}><View accessible accessibilityRole="header" accessibilityLabel={words}>{q.lines.map((l, i) => <T key={i} s={q.size} lh={q.lineHeight} f={q.font} numberOfLines={1}>{l}</T>)}</View>{say}</View>
        <View style={{ width: 118, gap: 2 }}>{me ? score(me, 'You') : null}{foe ? score(foe, foe.name.length > 8 ? `${foe.name.slice(0, 7)}…` : foe.name) : null}</View>
      </View>
    );
  };
  const tier = fly ? TIER_ORDER[fly.step]! : 'common', pts = fly ? (fly.done ? fly.m.points : TIERS[tier].pts) : 0;
  const pill = !fly && (out || p.banner) ? (
    <View pointerEvents="none" style={{ position: 'absolute', top: insets.top + (kind === 'wide' ? 84 : split ? 3 : 56), left: 12 + insets.left, right: 12 + insets.right, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.paper, borderRadius: 28, paddingVertical: split ? 2 : 9, paddingLeft: 14, paddingRight: 18, maxWidth: 520, borderWidth: 3, borderColor: C.ink }}>
        {out ? <Clover leaves={Number(/(\d) left$/.exec(out)?.[1] ?? p.lives)} size={split ? 30 : 44} /> : null}
        <View style={{ flexShrink: 1 }}><T s={split ? 17 : 21} lh={split ? 20 : 25} f={F.reg} numberOfLines={1}>{out ? 'Time’s up' : p.banner}</T>{out ? <T s={16} lh={19} f={F.bold} numberOfLines={2}>{out}</T> : null}</View>
      </View>
    </View>
  ) : null;
  const clock = useMemo(() => ({ f: 1 - Math.max(0, p.remainingMs) / Math.max(1, p.totalMs), turn: p.turn, secs, beat: p.beat, last: hotLast }), [p.turn, p.remainingMs, p.totalMs, secs, p.beat, hotLast]);
  const ranked = [...p.seats].sort((a, b) => b.points - a.points);
  return (
    <>
      <Stage act={act} drained={Boolean(me && me.lives < 1)} flying={fly ? { reach: fly.step, tier: fly.m.tier } : null} charge={{ me: me ? { i: me.i, letters: p.mine ? p.draft.length : 0 } : null, foe: foe ? { i: foe.i, letters: foe.typing?.length ?? 0 } : null }} strip={strip ? tight() : undefined} busy={Boolean(pill)} hot={p.mine} dark={dark} plain={!fly} flash={fly?.done ? fly.m.tier : null} duel={duel} top={top} dock={dock} dockH={dockH} max={fly ? (kind === 'wide' ? 120 : 52) : kind === 'wide' ? 104 : 84} share={tiny ? 0.62 : kind === 'short' ? 0.72 : p.prompt.length > 60 || fs > 1.1 ? 0.68 : 0.62}
        title={fly ? `${TIERS[tier].label} +${pts}` : p.prompt} before={fly ? <View style={{ height: 52, justifyContent: 'center' }}><Mark tier={tier} size={48} inverse={dark} /></View> : p.clue ? <Clue clue={p.clue} slim={kind === 'short' || tiny} /> : undefined} beforeH={fly ? 52 : p.clue ? clueH(kind === 'short' || tiny) : 0}
        after={fly ? <T s={kind === 'wide' ? 28 : 19} lh={kind === 'wide' ? 34 : 24} f={F.bold} c={fg} numberOfLines={1}>{`${fly.m.by}: ${fly.m.word}${fly.m.fixed ? ' (spelling fixed)' : ''}`}</T> : undefined} afterH={fly ? (kind === 'wide' ? 36 : 26) : 0}
        marks={p.marks} clock={fly && kind === 'short' ? null : clock} headroom={kind === 'tall' && others.length ? 56 : 0}
        over={<>{kind === 'tall' && others.length ? <View pointerEvents="none" style={{ position: 'absolute', top: insets.top + 54, left: 8, right: 8 }}><Others list={others} w={W - 16} fg={fg} /></View> : null}{/* messages float over the scores for a moment, so nothing else moves */}{say && kind === 'tall' ? <View style={{ position: 'absolute', left: insets.left + 10, right: insets.right + 10, bottom: dockH + 10 }}>{say}</View> : null}{split && say && !strip ? <View style={{ position: 'absolute', top: insets.top + 51, left: 0, right: 0, alignItems: 'center' }} pointerEvents="box-none"><View style={{ width: Math.min(460, W - insets.left - insets.right - 40) }}>{say}</View></View> : null}{dark ? <Burst /> : null}{hand ? <Handover key={hand.id} who={hand} W={W} H={H - dockH + 12} onDone={() => setHand(null)} /> : null}{pill}{(p.reactions ?? []).map((r, i) => <View key={r.id} pointerEvents="none" style={{ position: 'absolute', bottom: dockH + 110 + i * 44, alignSelf: 'center', backgroundColor: C.ink, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8 }}><T s={17} f={F.bold} c={C.paper} numberOfLines={1}>{r.username}: {REACT[r.reactionId]}</T></View>)}</>} />
      {sheet === 'taken' ? <Sheet title={p.marks.length ? 'Already taken' : 'Nothing taken yet'} onClose={() => setSheet(null)}><View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{[...p.marks].sort((a, b) => TIERS[b.tier].i - TIERS[a.tier].i).map((m) => <View key={m.id} style={{ width: '100%', flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 5, paddingRight: 10 }}><Mark tier={m.tier} size={26} /><View style={{ flex: 1 }}><T f={F.bold} s={16 * fs}>{m.word}</T><T s={14} c={C.inkSoft} numberOfLines={1}>{m.by}, {TIERS[m.tier].label}</T></View><T f={F.reg} s={16}>+{m.points}</T></View>)}</View></Sheet> : null}
      {sheet === 'board' ? <Sheet title="Standings" onClose={() => setSheet(null)}><Table rows={ranked} /></Sheet> : null}
      {sheet === 'score' ? <ScoreSheet onClose={() => setSheet(null)} /> : null}
      {sheet === 'leave' ? <Sheet title="Game menu" onClose={() => setSheet(null)}>
        <View>{p.mine && p.onSkip ? <Item title="Skip this one" meta="Costs a leaf" onPress={() => { setSheet(null); p.onSkip?.(); }} /> : null}
          <Item title="How scoring works" onPress={() => setSheet('score')} />
          {p.watching || !p.onFarewell || p.lives !== 1 ? null : <Item title="Say goodbye and forfeit" onPress={() => { setSheet(null); p.onFarewell?.(); }} />}
          <Item title="Leave the game" onPress={p.onLeave} /></View></Sheet> : null}
    </>
  );
}, (a, b) => Object.keys({ ...a, ...b }).every((k) => same(a[k as keyof typeof a], b[k as keyof typeof b])));

export function ScoreSheet({ onClose }: { onClose: () => void }) {
  const { fs } = useScreen();
  return (
    <Sheet title="How to play" onClose={onClose}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{TIER_ORDER.map((t) => <View key={t} style={{ width: '100%', flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4, paddingRight: 16 }}><Mark tier={t} size={32} /><T f={F.bold} s={16 * fs} style={{ flex: 1 }}>{TIERS[t].label}</T><T f={F.reg} s={16}>+{TIERS[t].pts}</T></View>)}</View>
      <T s={16 * fs}>The most points wins. In Everyone at once, a word is worth ten times as much plus a speed bonus, and half if someone else said it too. If the clock runs out before you answer, you lose a clover leaf; lose them all and you’re out. The last one standing earns an award.</T>
      <T s={16 * fs}>Stay near the top for several questions and a leaf grows back, up to five. Players who are behind get 3 extra seconds. On your last leaf the clock waits a little longer. In live rooms, the first turn you miss while disconnected is free.</T>
    </Sheet>
  );
}

export function Table({ rows, onKick }: { rows: Array<Seat & { points: number; place?: number; best?: { tier: RarityTier; word: string } | null; note?: string }>; onKick?: (id: string) => void }) {
  const { fs } = useScreen();
  return <>{rows.map((r, n) => (
    <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 2, borderColor: C.key }}>
      <T f={F.reg} s={18} style={{ width: 26 }}>{n + 1}</T><Head i={r.i} size={40} out={r.lives < 1} />
      <View style={{ flex: 1 }}><T f={F.bold} s={16 * fs}>{r.name}{r.me && r.name !== 'You' ? ' (you)' : ''}</T>
        {r.best ? <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><Mark tier={r.best.tier} size={16} /><T s={14} c={C.inkSoft} style={{ flex: 1 }}>{r.best.word}</T></View> : r.note ? <T s={14} c={C.inkSoft}>{r.note}</T> : null}</View>
      <Clover leaves={r.lives} size={24} />
      {onKick && !r.me ? <IconBtn name="close" label={`Remove ${r.name}`} onPress={() => onKick(r.id)} /> : <T f={F.reg} s={19} style={{ minWidth: 34, textAlign: 'right' }}>{r.points}</T>}
    </View>
  ))}</>;
}
