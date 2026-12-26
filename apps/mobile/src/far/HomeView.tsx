import React, { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import type { BotPersonaId, CategoryId, RarityTier } from '@deepcut/shared';
import type { HomeViewProps } from './props';
import { Head, Mark } from './art';
import { Dock, Pick, TopBar, usePanel } from './Pick';
import { ScoreSheet } from './PlayView';
import { fitText } from './layout';
import { C, CAT_ORDER, F, TIERS, TIER_ORDER } from './tokens';
import { Btn, IconBtn, Row, Sheet, T, Tap } from './ui';

/* What the game is, in one picture: rivals answer the same question, and the rarer answer stands higher. */
const CAST: Array<{ i: number; word: string; tier: RarityTier; pts: number; up: number }> = [{ i: 1, word: 'Shark', tier: 'common', pts: 1, up: 0 }, { i: 3, word: 'Springbok', tier: 'obscure', pts: 8, up: 0.5 }, { i: 5, word: 'Dik-dik', tier: 'phantom', pts: 16, up: 1 }];
function Hero({ w, h }: { w: number; h: number }) {
  const col = Math.min(w / 3, 260), head = Math.min(col * 0.8, h * 0.3), step = Math.max(0, h - head - 74 - 44) , f = head > 110 ? 24 : 16;
  return (
    <View accessible accessibilityLabel="Animals that end in K. Shark scores 1, Springbok scores 8, Dik-dik scores 16." style={{ width: w, height: h, flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end' }}>
      <View style={{ position: 'absolute', left: (w - col * 3) / 2 + 6, top: 4, maxWidth: col * 2 - 10 }}><T s={f + 2} lh={f * 1.3} f={F.reg}>Animals that end in K</T></View>
      {CAST.map((c) => (
        <View key={c.i} style={{ width: col, alignItems: 'center' }}>
          <View style={{ backgroundColor: C.paper, borderWidth: 2.5, borderColor: C.ink, borderRadius: 14, paddingHorizontal: 8, paddingVertical: 2, marginBottom: 3, flexDirection: 'row', alignItems: 'center', gap: 4 }}><T s={f} lh={f * 1.3} f={F.bold}>{c.word}</T></View>
          <Head i={c.i} size={head} look={c.i === 5 ? 0 : 0.8} mood={c.i === 5 ? 'happy' : c.i === 1 ? 'worried' : 'calm'} />
          <View style={{ width: col - 8, height: 44 + step * c.up, marginTop: -3, backgroundColor: TIERS[c.tier].fill, borderWidth: 3, borderBottomWidth: 0, borderColor: C.ink, borderTopLeftRadius: 14, borderTopRightRadius: 14, alignItems: 'center', paddingTop: 5 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Mark tier={c.tier} size={f + 6} /><T s={f + 6} f={F.reg}>+{c.pts}</T></View></View>
        </View>
      ))}
    </View>
  );
}
const MENU: Array<[string, string]> = [['Profile', '/profile'], ['Progress', '/progress'], ['Daily leaderboard', '/daily-leaderboard'], ['Your ledger', '/ledger'], ['Pack studio', '/create-pack']];
const heads = (...i: number[]) => i.map((n) => <Head key={n} i={n} size={i.length > 1 ? 42 : 84} look={n % 2 ? 0.8 : -0.8} up />);

export function Field(p: React.ComponentProps<typeof TextInput>) {
  return <TextInput allowFontScaling={false} placeholderTextColor={C.inkSoft} autoCorrect={false} {...p} style={[{ height: 56, borderRadius: 18, borderWidth: 3, borderColor: C.ink, backgroundColor: C.paper, paddingHorizontal: 14, fontFamily: F.bold, fontSize: 20, color: C.ink }, p.style]} />;
}

export function HomeView(p: HomeViewProps) {
  const router = useRouter(), panel = usePanel(), { fs, kind } = panel;
  const [view, setView] = useState<'home' | 'room' | 'solo'>(p.start ?? 'home'), [sheet, setSheet] = useState<'menu' | 'join' | 'score' | 'opts' | 'rooms' | null>(null);
  const go = (href: string) => { setSheet(null); router.push(href as Href); }, shut = () => setSheet(null);
  const all = () => p.onSetSelectedCats(p.selectedCats.length === CAT_ORDER.length ? p.selectedCats.slice(0, 1) : [...CAT_ORDER] as CategoryId[]);
  const sheets = (
    <>
      {sheet === 'menu' ? <Sheet title={p.username} onClose={shut} foot={<Btn fs={fs} label="Close" onPress={shut} />}>
        <T s={15 * fs} c={C.inkSoft}>{p.rankLabel}, rating {p.vp}. {p.streakDays}-day streak, {p.freezeCount} streak {p.freezeCount === 1 ? 'freeze' : 'freezes'}.</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -4 }}>{MENU.map(([l, h]) => <View key={h} style={{ width: kind === 'short' || fs < 1.15 ? '50%' : '100%', padding: 4 }}><Btn tone="soft" fs={fs} label={l} onPress={() => go(h)} /></View>)}</View>
        <Row><Btn grow tone="soft" fs={fs} label="How to play" onPress={() => setSheet('score')} /><Btn grow tone="soft" fs={fs} label="Settings" onPress={() => { shut(); p.onOpenSettings(); }} /></Row></Sheet> : null}
      {sheet === 'score' ? <ScoreSheet onClose={shut} /> : null}
      {sheet === 'join' ? <Sheet input title="Join a room" onClose={shut} foot={<Row><Btn grow tone="soft" fs={fs} label="Cancel" onPress={shut} /><Btn grow fs={fs} label="Join" disabled={p.joinCode.trim().length < 4} onPress={() => { shut(); p.onJoinCode(); }} /></Row>}>
        <Field value={p.joinCode} onChangeText={(t) => p.onChangeJoinCode(t.toUpperCase())} autoFocus autoCapitalize="characters" maxLength={8} placeholder="Room code" accessibilityLabel="Room code" returnKeyType="go" onSubmitEditing={() => { if (p.joinCode.trim().length >= 4) { shut(); p.onJoinCode(); } }} /></Sheet> : null}
      {sheet === 'rooms' ? <Sheet title="Open rooms" onClose={shut} foot={<Btn fs={fs} label="Close" onPress={shut} />}>{p.publicCircles.map((c) => <Btn key={c.code} tone="soft" fs={fs} label={`${c.title || c.code}, ${c.playerCount} of ${c.maxPlayers}`} onPress={() => go(`/c/${c.code}`)} />)}</Sheet> : null}
      {sheet === 'opts' ? <Sheet title="Room options" onClose={shut} foot={<Btn fs={fs} label="Done" onPress={shut} />}>
        <Choice label="How you play" value={p.mode} options={[['sequence', 'Take turns'], ['random', 'Random turns'], ['same_prompt', 'Everyone at once']]} onPick={p.onSetMode} />
        <Choice label="Seats" value={p.maxPlayers} options={[[2, '2'], [4, '4'], [6, '6'], [8, '8'], [10, '10']]} onPick={p.onSetMaxPlayers} />
        <Choice label="Who can join" value={p.isPublic} options={[[false, 'Friends with the code'], [true, 'Anyone']]} onPick={p.onSetIsPublic} /></Sheet> : null}
    </>
  );
  if (view === 'room') return <><Pick picked={p.selectedCats} onToggle={p.onToggleCategory} onAll={all} onBack={() => setView('home')} options={() => setSheet('opts')}><Btn grow fs={fs} label={p.creatingCircle ? 'Opening…' : 'Open the room'} disabled={p.creatingCircle || !p.selectedCats.length} onPress={p.onHostCircle} /></Pick>{sheets}</>;
  if (view === 'solo') return (
    <><Pick picked={p.selectedCats} onToggle={p.onToggleCategory} onAll={all} onBack={() => setView('home')}>
      <Btn grow fs={fs} label="Choose your opponent" disabled={!p.selectedCats.length} onPress={() => setSheet('opts')} /></Pick>
    {sheet === 'opts' ? <Sheet title="Who are you up against?" onClose={shut}><View style={{ flexDirection: kind === 'tall' ? 'column' : 'row', gap: 10 }}>{([[0, 'Your past self', 'Chase your best run, wave by wave', 'valor', 'sprint'], [6, 'Valor', 'A steady bot that rarely slips', 'valor', 'duel'], [5, 'Loki', 'A sly bot that goes for rare answers', 'loki', 'duel']] as Array<[number, string, string, BotPersonaId, 'sprint' | 'duel']>).map(([i, l, d, b, m]) => (
      <Tap key={l} onPress={() => { shut(); p.onStartSoloBot(b, m); }} accessibilityLabel={`${l}. ${d}`} style={{ flex: kind === 'tall' ? undefined : 1, backgroundColor: C.key, borderRadius: 22, padding: 12, flexDirection: kind === 'tall' ? 'row' : 'column', alignItems: 'center', gap: 12 }}><Head i={i} size={kind === 'tall' ? 76 : 84} mood={i === 5 ? 'happy' : 'calm'} /><View style={{ flex: kind === 'tall' ? 1 : undefined }}><T s={21 * fs} f={F.reg}>{l}</T><T s={16 * fs}>{d}</T></View></Tap>))}</View></Sheet> : null}</>
  );
  const bh = 52 * Math.min(1.25, fs), h = 10 + panel.base + 3 + (kind === 'wide' ? bh : bh * 2 + 8), t = panel.side;
  const sky = { w: panel.W - panel.panel - panel.insets.left - (t ? 0 : panel.insets.right), h: panel.H - panel.insets.top - (kind === 'wide' ? 60 : 50) - (t ? 0 : h) };
  const name = fitText('Wayward', kind === 'wide' ? sky.w * 0.42 : sky.w - 40, kind === 'short' ? 46 : 150, 150, 1), text = name.lineHeight + 62 * fs;
  const room = <Btn grow tall={t} fs={fs} label="Start a room" art={heads(1, 2, 3)} onPress={() => setView('room')} />, join = <Btn grow tall={t} fs={fs} tone="soft" label="Join with a code" art={heads(4)} onPress={() => setSheet('join')} />;
  const solo = <Btn grow tall={t} fs={fs} tone="soft" label="Play solo" art={heads(0)} onPress={() => setView('solo')} />, daily = <Btn grow tall={t} fs={fs} tone="sun" label="Today’s five" art={TIER_ORDER.map((x) => <View key={x} style={{ marginBottom: 14, flexShrink: 1 }}><Mark tier={x} size={22} /></View>)} onPress={() => router.push({ pathname: '/solo', params: { mode: 'daily' } } as Href)} />;
  return (
    <>
      <View style={{ flex: 1, backgroundColor: C.sky }}>
        <View style={{ position: 'absolute', left: panel.insets.left, top: panel.insets.top + (kind === 'wide' ? 60 : 50), width: sky.w, height: sky.h }}>
          <View style={kind === 'wide' ? { flex: 1, flexDirection: 'row', alignItems: 'flex-end' } : { flex: 1 }}>
            <View style={kind === 'wide' ? { width: sky.w * 0.46, height: sky.h, justifyContent: 'center', paddingLeft: 48 } : { alignItems: 'center', height: text }}>
              {name.lines.map((l) => <T key={l} s={name.size} lh={name.lineHeight} f={name.font} accessibilityRole="header">{l}</T>)}
              <T s={(kind === 'wide' ? 20 : 16) * fs} lh={(kind === 'wide' ? 27 : 20) * fs} style={{ textAlign: kind === 'wide' ? 'left' : 'center', maxWidth: 460 }}>Beat your friends to the answer nobody else thinks of. The rarer it is, the higher you stand.</T>
            </View>
            <Hero w={kind === 'wide' ? sky.w * 0.54 : sky.w} h={kind === 'wide' ? sky.h : sky.h - text} />
          </View>
        </View>
        <TopBar p={panel} left={<IconBtn name="menu" label="Menu" onPress={() => setSheet('menu')} />} right={<>{p.publicCircles.length ? <Btn tone="soft" label={`${p.publicCircles.length} open`} hint="Shows rooms anyone can join" onPress={() => setSheet('rooms')} /> : null}<IconBtn name="help" label="How to play" onPress={() => setSheet('score')} /></>} mid={p.serverStatus === 'offline' ? <T s={14} f={F.bold} numberOfLines={1}>Offline. Solo still works</T> : null} />
        <Dock p={panel} h={h}>{kind === 'wide' ? <Row>{room}{join}{solo}{daily}</Row> : <><Row grow={t}>{room}{join}</Row><Row grow={t}>{solo}{daily}</Row></>}</Dock>
      </View>
      {sheets}
    </>
  );
}

export function Choice<V extends string | number | boolean>({ label, value, options, onPick }: { label: string; value: V; options: Array<[V, string]>; onPick: (v: V) => void }) {
  const { fs, W } = usePanel();
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ gap: 6 }}><T s={15 * fs} f={F.bold}>{label}</T>{(options.length === 4 && W < 380 ? [options.slice(0, 2), options.slice(2)] : options.length === 3 && W < 500 && options.some((o) => o[1].length > 11) ? options.map((o) => [o]) : [options]).map((part, i) => <Row key={i}>{part.map(([v, l]) => <Btn key={String(v)} grow fs={fs * 0.92} on={v === value} label={l} onPress={() => onPick(v)} />)}</Row>)}</View>;
}
