import React, { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import type { BotPersonaId, CategoryId, RarityTier } from '@deepcut/shared';
import type { HomeViewProps } from './props';
import { Head, Mark } from './art';
import { Dock, Pick, TopBar, groundH, usePanel } from './Pick';
import { ScoreSheet } from './PlayView';
import { Stage } from './Stage';
import { C, CAT_ORDER, F, TIER_ORDER } from './tokens';
import { Btn, IconBtn, Row, Sheet, T } from './ui';

const SAMPLE = ([['common', 'Shark'], ['common', 'Duck'], ['clever', 'Yak'], ['clever', 'Chipmunk'], ['clever', 'Peacock'], ['obscure', 'Springbok'], ['obscure', 'Skink'], ['phantom', 'Dik-dik'], ['drawn_once', 'Bobolink'], ['obscure', 'Aardvark'], ['phantom', 'Whelk']] as Array<[RarityTier, string]>).map(([tier, word]) => ({ id: word, tier, word }));
const MENU: Array<[string, string]> = [['Profile', '/profile'], ['Progress', '/progress'], ['Daily leaderboard', '/daily-leaderboard'], ['Your ledger', '/ledger'], ['Pack studio', '/create-pack']];
const heads = (...i: number[]) => i.map((n) => <Head key={n} i={n} size={i.length > 1 ? 42 : 84} look={n % 2 ? 0.8 : -0.8} up />);

export function Field(p: React.ComponentProps<typeof TextInput>) {
  return <TextInput allowFontScaling={false} placeholderTextColor={C.inkSoft} autoCorrect={false} {...p} style={[{ height: 56, borderRadius: 18, borderWidth: 3, borderColor: C.ink, backgroundColor: C.paper, paddingHorizontal: 14, fontFamily: F.bold, fontSize: 20, color: C.ink }, p.style]} />;
}

export function HomeView(p: HomeViewProps) {
  const router = useRouter(), panel = usePanel(), { fs, kind } = panel;
  const [view, setView] = useState<'home' | 'room' | 'solo'>('home'), [sheet, setSheet] = useState<'menu' | 'join' | 'score' | 'opts' | 'rooms' | null>(null), [bot, setBot] = useState<BotPersonaId>('valor');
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
        <Choice label="Turn order" value={p.mode} options={[['sequence', 'Around the table'], ['random', 'Random']]} onPick={p.onSetMode} />
        <Choice label="Seats" value={p.maxPlayers} options={[[2, '2'], [4, '4'], [6, '6'], [8, '8'], [10, '10']]} onPick={p.onSetMaxPlayers} />
        <Choice label="Who can join" value={p.isPublic} options={[[false, 'Friends with the code'], [true, 'Anyone']]} onPick={p.onSetIsPublic} /></Sheet> : null}
    </>
  );
  if (view === 'room') return <><Pick picked={p.selectedCats} onToggle={p.onToggleCategory} onAll={all} onBack={() => setView('home')} options={() => setSheet('opts')}><Btn grow fs={fs} label={p.creatingCircle ? 'Opening…' : 'Open the room'} disabled={p.creatingCircle || !p.selectedCats.length} onPress={p.onHostCircle} /></Pick>{sheets}</>;
  if (view === 'solo') return (
    <><Pick picked={p.selectedCats} onToggle={p.onToggleCategory} onAll={all} onBack={() => setView('home')} options={() => setSheet('opts')}>
      <Btn grow tone="sun" fs={fs} label="Solo run" disabled={!p.selectedCats.length} onPress={() => p.onStartSoloBot(bot, 'sprint')} /><Btn grow fs={fs} label={`Duel ${bot === 'loki' ? 'Loki' : 'Valor'}`} disabled={!p.selectedCats.length} onPress={() => p.onStartSoloBot(bot, 'duel')} /></Pick>
    {sheet === 'opts' ? <Sheet title="Your rival" onClose={shut} foot={<Btn fs={fs} label="Done" onPress={shut} />}><Choice label="Duel against" value={bot} options={[['valor', 'Valor, steady'], ['loki', 'Loki, steals time']]} onPick={setBot} /></Sheet> : null}</>
  );
  const h = 10 + panel.base + 3 + (kind === 'wide' ? 52 : 112), t = panel.side;
  const room = <Btn grow tall={t} fs={fs} label="Start a room" art={heads(1, 2, 3)} onPress={() => setView('room')} />, join = <Btn grow tall={t} fs={fs} tone="soft" label="Join with a code" art={heads(4)} onPress={() => setSheet('join')} />;
  const solo = <Btn grow tall={t} fs={fs} tone="soft" label="Play solo" art={heads(0)} onPress={() => setView('solo')} />, daily = <Btn grow tall={t} fs={fs} tone="sun" label="Today’s five" art={TIER_ORDER.map((x) => <View key={x} style={{ marginBottom: 14, flexShrink: 1 }}><Mark tier={x} size={22} /></View>)} onPress={() => router.push({ pathname: '/solo', params: { mode: 'daily' } } as Href)} />;
  return (
    <>
      <Stage side={panel.side} panel={panel.panel} dockH={groundH(panel, h)} title="Wayward" busy max={150} marks={SAMPLE}
        after={<T s={(kind === 'wide' ? 18 : 16) * fs} lh={21 * fs} style={{ textAlign: 'center', maxWidth: 420, marginTop: 4 }}>Beat the sun with an answer your friends won’t think of. The rarer it is, the further it flies.</T>} afterH={(kind === 'wide' ? 46 : 67) * fs + 4}
        top={<TopBar p={panel} left={<IconBtn name="menu" label="Menu" onPress={() => setSheet('menu')} />} right={<>{p.publicCircles.length ? <Btn tone="soft" label={`${p.publicCircles.length} open`} hint="Shows rooms anyone can join" onPress={() => setSheet('rooms')} /> : null}<IconBtn name="help" label="How to play" onPress={() => setSheet('score')} /></>} mid={p.serverStatus === 'offline' ? <T s={14} f={F.bold} numberOfLines={1}>Offline. Solo still works</T> : null} />}
        dock={<Dock p={panel} h={h}>{kind === 'wide' ? <Row>{room}{join}{solo}{daily}</Row> : <><Row grow={t}>{room}{join}</Row><Row grow={t}>{solo}{daily}</Row></>}</Dock>} />
      {sheets}
    </>
  );
}

export function Choice<V extends string | number | boolean>({ label, value, options, onPick }: { label: string; value: V; options: Array<[V, string]>; onPick: (v: V) => void }) {
  const { fs, W } = usePanel();
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ gap: 6 }}><T s={15 * fs} f={F.bold}>{label}</T>{(options.length === 4 && W < 380 ? [options.slice(0, 2), options.slice(2)] : [options]).map((part, i) => <Row key={i}>{part.map(([v, l]) => <Btn key={String(v)} grow fs={fs * 0.92} tone={v === value ? 'ink' : 'soft'} label={l} onPress={() => onPick(v)} />)}</Row>)}</View>;
}
