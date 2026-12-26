import React, { useState } from 'react';
import { View } from 'react-native';
import type { AppSettings, BgmTrackId } from '../settings';
import type { OtaUpdateState } from '../ota-updates';
import { Choice, Field } from './HomeView';
import { C } from './tokens';
import { Btn, Row, Sheet, T, useScreen } from './ui';

export interface SettingsSheetProps {
  settings: AppSettings; onChange: (patch: Partial<AppSettings>) => void; onClose: () => void;
  ota: OtaUpdateState; onCheckOta: () => void; server: 'checking' | 'live' | 'offline'; serverLabel: string; servers: Array<[string, string]>; onServer: (host: string) => void;
}
export function SettingsSheet({ settings: s, onChange, onClose, ota, onCheckOta, server, serverLabel, servers, onServer }: SettingsSheetProps) {
  const { fs, kind } = useScreen(), [farewell, setFarewell] = useState(s.customSayonaraMessage), [host, setHost] = useState(s.serverHost);
  const busy = ota.status === 'checking' || ota.status === 'downloading';
  const on: Array<[boolean, string]> = [[true, 'On'], [false, 'Off']];
  return (
    <Sheet input title="Settings" onClose={onClose} foot={<Btn fs={fs} label="Done" onPress={() => { if (farewell !== s.customSayonaraMessage) onChange({ customSayonaraMessage: farewell }); onClose(); }} />}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{[
      <Choice key="0" label="Sound" value={s.soundEnabled} options={on} onPick={(soundEnabled) => onChange({ soundEnabled })} />,
      <Choice key="1" label="Vibration" value={s.hapticsEnabled} options={on} onPick={(hapticsEnabled) => onChange({ hapticsEnabled })} />,
      <Choice<BgmTrackId | false> key="2" label="Music" value={s.bgmEnabled && s.bgmTrack} options={[[false, 'Off'], ['study_desk', 'Calm'], ['chalkboard_groove', 'Groove'], ['clock_sprint', 'Fast']]} onPick={(t) => onChange(t ? { bgmEnabled: true, bgmTrack: t } : { bgmEnabled: false })} />,
      <Choice key="3" label="Keyboard in portrait" value={s.defaultSystemKeyboard} options={[[false, 'Wayward keys'], [true, 'My keyboard']]} onPick={(defaultSystemKeyboard) => onChange({ defaultSystemKeyboard })} />,
      <Choice key="4" label="Practice hints" value={s.typingAssist} options={[['rescue_only', 'Only fix typos'], ['casual_hints', 'Suggest easy ones']]} onPick={(typingAssist) => onChange({ typingAssist })} />,
      ].map((c, n) => <View key={n} style={{ width: kind === 'short' && n !== 2 ? '48%' : '100%' }}>{c}</View>)}</View>
      <T s={15 * fs}>Goodbye message when you forfeit</T>
      <Field value={farewell} onChangeText={setFarewell} maxLength={80} accessibilityLabel="Goodbye message" />
      <T s={15 * fs}>Server: {server === 'live' ? 'connected' : server}{serverLabel ? `, ${serverLabel}` : ''}</T>
      <Row>{servers.map(([l, h]) => <Btn key={l} grow tone="soft" fs={fs * 0.92} label={l} onPress={() => { setHost(h); onServer(h); }} />)}</Row>
      <Field value={host} onChangeText={setHost} onEndEditing={() => host !== s.serverHost && onServer(host)} autoCapitalize="none" accessibilityLabel="Server address" />
      <View style={{ gap: 6 }}><Btn tone={ota.status === 'ready' ? 'sun' : 'soft'} fs={fs} disabled={busy} label={ota.status === 'ready' ? 'Restart and update' : ota.status === 'checking' ? 'Checking…' : ota.status === 'downloading' ? `Downloading, ${Math.round(ota.progress * 100)}%` : 'Check for updates'} onPress={onCheckOta} /><T s={14 * fs} c={C.inkSoft}>Version {ota.runtimeVersion}, {ota.channel}</T>{ota.message ? <T s={14 * fs} c={C.inkSoft}>{ota.message}</T> : null}</View>
    </Sheet>
  );
}
