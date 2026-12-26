import React, { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BOT_MASCOTS, MASCOTS } from '@deepcut/shared';
import { haptic, setHapticsEnabled } from '../haptics';
import { setReduceMotion } from '../motion';
import { INITIAL_OTA_STATE, applyDownloadedUpdate, checkAndFetchOtaUpdate, getOtaMetadata, type OtaUpdateState } from '../ota-updates';
import { loadGuestProfile, saveGuestProfile, type GuestProfile } from '../profile';
import { checkServerHealth } from '../server-client';
import { PRODUCTION_EDGE_HOST, detectLiveLanServerHost, loadSettings, saveSettings, type AppSettings, type BgmTrackId } from '../settings';
import { playSound, setBgmEnabled, setBgmTrack, setSoundEnabled, startBgm, stopBgm } from '../sound';
import { Portrait, visorOf } from './art';
import { VISORS } from './visors';
import { Choice, Field } from './HomeView';
import { H } from './Page';
import { C, F } from './tokens';
import { Btn, Row, Sheet, T, Tap, Toggle, useScreen } from './ui';

/** Pick a character. Eight, in two rows; the knight and the trickster belong to the bots. */
export function VisorPicker({ value, onPick }: { value: number; onPick: (i: number) => void }) {
  const [w, setW] = useState(0), size = Math.min(96, Math.floor((w - 24) / 4));
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Your character" onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, minHeight: 2 * 48 + 8 }}>
      {w ? VISORS.map((b, i) => BOT_MASCOTS.includes(b.id) ? null : <Tap key={b.id} accessibilityRole="radio" accessibilityLabel={b.name} accessibilityState={{ checked: i === value }} onPress={() => onPick(i)} style={{ width: size }}><Portrait i={i} size={size} on={i === value} /></Tap>) : null}
    </View>
  );
}

/** Name and character, saved as you go. Used here and on the profile page. */
export function Who({ onSaved }: { onSaved?: (p: GuestProfile) => void }) {
  const [me, setMe] = useState<GuestProfile | null>(null), [name, setName] = useState(''), [saved, setSaved] = useState(false), latest = useRef({ me, name }), { fs } = useScreen(); latest.current = { me, name };
  useEffect(() => { void loadGuestProfile(AsyncStorage).then((p) => { setMe(p); setName(p.username); }); }, []);
  const save = async (patch: Partial<GuestProfile>) => {
    /* read again first: a match may have changed the rating since this opened */
    const next = await saveGuestProfile(AsyncStorage, { ...(await loadGuestProfile(AsyncStorage)), ...patch });
    setMe(next); onSaved?.(next); return next;
  };
  const commit = async () => { const { me: m, name: n } = latest.current; if (!m || !n.trim() || n.trim() === m.username) return; const next = await save({ username: n }); setName(next.username); setSaved(true); };
  useEffect(() => { const t = setTimeout(() => void commit(), 700); return () => clearTimeout(t); }, [name]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => void commit(), []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!me) return null;
  return (
    <View style={{ gap: 12 }}>
      <VisorPicker value={visorOf(me.mascot)} onPick={(i) => void save({ mascot: MASCOTS[i]! })} />
      <T s={15 * fs} c={C.inkSoft}>Friends see your {VISORS[visorOf(me.mascot)]!.name.toLowerCase()} in every room. If someone who joined first has it too, you get the next free one.</T>
      <T s={16 * fs} f={F.bold}>{saved ? 'Name saved' : 'Name'}</T>
      <Field value={name} onChangeText={(t) => { setName(t); setSaved(false); }} onBlur={() => void commit()} onSubmitEditing={() => void commit()} maxLength={16} placeholder="Your name" accessibilityLabel="Your name" />
    </View>
  );
}

/** Everything the app lets you change. A page on the web, a drawer in the app. */
export function SettingsPanel({ onSaved }: { onSaved?: (p: GuestProfile) => void }) {
  const { fs, kind } = useScreen(), web = Platform.OS === 'web', [s, setS] = useState<AppSettings | null>(null), [bye, setBye] = useState(''), [host, setHost] = useState(''), [server, setServer] = useState('checking');
  const [ota, setOta] = useState<OtaUpdateState>(() => ({ ...INITIAL_OTA_STATE, ...getOtaMetadata() })), busy = ota.status === 'checking' || ota.status === 'downloading';
  const probe = (h: string) => { setServer('checking'); void checkServerHealth(h).then((r) => setServer(r.ok ? `connected to ${r.host}` : 'offline')).catch(() => setServer('offline')); };
  useEffect(() => { void loadSettings(AsyncStorage).then((x) => { setS(x); setBye(x.customSayonaraMessage); setHost(x.serverHost); probe(x.serverHost); }); }, []);
  if (!s) return null;
  const set = async (patch: Partial<AppSettings>) => {
    setS({ ...s, ...patch });
    const x = await saveSettings(AsyncStorage, patch); setS(x);
    setHapticsEnabled(x.hapticsEnabled); setSoundEnabled(x.soundEnabled); setBgmEnabled(x.bgmEnabled); setBgmTrack(x.bgmTrack); setReduceMotion(x.reduceMotion);
    if (patch.soundEnabled) playSound('accept');
    if (patch.hapticsEnabled) haptic('turn');
    if (patch.soundEnabled === false || patch.bgmEnabled === false) stopBgm(); else if ((patch.bgmEnabled || patch.bgmTrack || patch.soundEnabled) && x.bgmEnabled && x.soundEnabled) startBgm(x.bgmTrack);
    if (patch.serverHost) { setHost(x.serverHost); probe(x.serverHost); }
  };
  const update = async () => { if (ota.status === 'ready') { await applyDownloadedUpdate(); return; } const r = await checkAndFetchOtaUpdate(setOta); if (r.status === 'ready' || r.status === 'up_to_date') playSound('accept'); };
  const canBuzz = !web || (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && kind !== 'wide');
  return (
    <View style={{ gap: 14 }}>
      <H>You</H><Who onSaved={onSaved} />
      <H>Sound and feel</H>
      <View>
        <Toggle label="Sound" value={s.soundEnabled} onChange={(soundEnabled) => void set({ soundEnabled })} />
        <Toggle label="Music" note={s.soundEnabled ? undefined : 'Turns sound on too'} value={s.bgmEnabled && s.soundEnabled} onChange={(on) => void set(on ? { bgmEnabled: true, soundEnabled: true } : { bgmEnabled: false })} />
        {canBuzz ? <Toggle label="Vibration" value={s.hapticsEnabled} onChange={(hapticsEnabled) => void set({ hapticsEnabled })} /> : null}
        <Toggle label="Reduce motion" note="No bouncing, shaking or sliding. Your device’s own setting counts too." value={s.reduceMotion} onChange={(reduceMotion) => void set({ reduceMotion })} />
      </View>
      {s.bgmEnabled && s.soundEnabled ? <Choice<BgmTrackId> label="Track" value={s.bgmTrack} options={[['study_desk', 'Calm'], ['chalkboard_groove', 'Groove'], ['clock_sprint', 'Fast']]} onPick={(bgmTrack) => void set({ bgmTrack })} /> : null}
      <H>Playing</H>
      {web && kind === 'wide' ? null : <Choice label="Keyboard" value={s.defaultSystemKeyboard} options={[[false, 'Waywarrd keys'], [true, 'My phone’s keyboard']]} onPick={(defaultSystemKeyboard) => void set({ defaultSystemKeyboard })} />}
      <Choice label="Practice hints" value={s.typingAssist} options={[['rescue_only', 'Only fix typos'], ['casual_hints', 'Suggest easy ones']]} onPick={(typingAssist) => void set({ typingAssist })} />
      <T s={16 * fs} f={F.bold}>Goodbye message when you forfeit</T>
      <Field value={bye} onChangeText={setBye} onBlur={() => void set({ customSayonaraMessage: bye })} onSubmitEditing={() => void set({ customSayonaraMessage: bye })} maxLength={80} accessibilityLabel="Goodbye message" />
      <H>Connection</H>
      <T s={16 * fs}>Server: {server}</T>
      <Row>{([['Waywarrd cloud', PRODUCTION_EDGE_HOST], ['This network', detectLiveLanServerHost()]] as const).filter(([, h], i, all) => !i || h !== all[0]![1]).map(([l, h]) => <Btn key={l} grow on={s.serverHost === h} fs={fs * 0.92} label={l} onPress={() => void set({ serverHost: h })} />)}</Row>
      <Field value={host} onChangeText={setHost} onBlur={() => host.trim() && host !== s.serverHost && void set({ serverHost: host })} autoCapitalize="none" accessibilityLabel="Server address" />
      {web ? null : <><H>Updates</H>
        <Btn tone={ota.status === 'ready' ? 'sun' : 'soft'} fs={fs} disabled={busy} label={ota.status === 'ready' ? 'Restart and update' : ota.status === 'checking' ? 'Checking…' : ota.status === 'downloading' ? `Downloading, ${Math.round(ota.progress * 100)}%` : 'Check for updates'} onPress={() => void update()} />
        <T s={15 * fs} c={C.inkSoft}>Version {ota.runtimeVersion}, {ota.channel}. {ota.message}</T></>}
    </View>
  );
}
export const SettingsDrawer = ({ onClose, onSaved }: { onClose: () => void; onSaved?: (p: GuestProfile) => void }) => <Sheet title="Settings" onClose={onClose}><SettingsPanel onSaved={onSaved} /></Sheet>;
