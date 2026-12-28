import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import type { CategoryId } from '@deepcut/shared';
import { haptic } from '../haptics';
import type { SoloViewProps } from './props';
import { Clover, Head, Icon, Mark } from './art';
import { Dock, Pick, TopBar, groundH, usePanel } from './Pick';
import { PlayView } from './PlayView';
import { Stage } from './Stage';
import { C, CAT_ORDER, F, TIERS, TIER_ORDER } from './tokens';
import { Btn, IconBtn, Item, Row, Scroll, Sheet, T } from './ui';
import type { DrawnWordEntry } from './props';

export function SoloView(p: SoloViewProps & { history: DrawnWordEntry[] }) {
  const panel = usePanel(true), { fs } = panel, daily = p.soloMode === 'daily', me = p.avatar ?? 0;
  const best = p.phaseState === 'ended' && p.totalPoints > 0 && p.bestScore != null && p.totalPoints >= p.bestScore;
  useEffect(() => { if (best) haptic('win'); }, [best]);
  const [pickTopics, setPick] = useState(true);
  const marks = useMemo(() => p.history.map((d) => ({ id: d.id, tier: d.tier, word: d.word, fixed: d.fixed, by: 'You', points: d.points, i: me })), [p.history, me]);
  const seats = useMemo(() => [{ id: 'me', name: p.username, i: me, place: p.bestScore != null && p.totalPoints < p.bestScore ? 2 : 1, lives: p.leaves, points: p.totalPoints, active: true, me: true }], [p.username, me, p.bestScore, p.totalPoints, p.leaves]), ghost = useMemo(() => (!daily && p.bestScore != null ? { id: 'ghost', name: 'Your best run', i: me, lives: 3, points: p.bestScore, place: p.totalPoints < p.bestScore ? 1 : 2 } : undefined), [daily, p.bestScore, p.totalPoints, me]);
  if (p.phaseState === 'playing') {
    const goal = daily ? `Question ${p.wave} of 5` : `${p.wavePoints}/${p.waveQuotaPoints} pts${panel.W < 430 ? '\n' : ', '}${p.waveAnswers}/${p.effectiveMinAnswers} words`;
    return <><PlayView mine title={daily ? 'Today’s five' : `Wave ${p.wave}${p.isBossWave ? ', boss' : ''}`} sub={goal} prompt={p.currentPrompt.text} clue={p.currentPrompt.visualClue} systemKeyboard={p.systemKeyboard} onSystemKeyboard={p.onSystemKeyboard} keyboardInset={p.keyboardInset} seats={seats}ghost={ghost} marks={marks}
      remainingMs={p.remainingMs} totalMs={p.totalTurnMs} graceMs={p.graceRemainingMs} beat={p.beatNonce} loss={p.lossTrigger} lives={p.leaves} points={p.totalPoints} draft={p.draft} onDraft={p.onChangeDraft} onSend={p.onSubmitAnswer} busy={p.isValidating}
      notice={p.notice} suggestions={p.suggestions} shake={p.missShakeTrigger} banner={p.sayonaraBanner} onLeave={p.onBack} onSkip={p.onSkipQuestion} onFarewell={p.onSayonara} />
      {p.relics ? <Sheet locked title="Boss beaten. Pick a reward" onClose={() => {}}><View>{p.relics.map((r) => <Item key={r.id} title={r.name} meta={r.description} onPress={() => p.onPickRelic(r)} />)}</View></Sheet> : null}</>;
  }
  const all = () => p.onSetCategories(p.selectedCategories.length === CAT_ORDER.length ? p.selectedCategories.slice(0, 1) : [...CAT_ORDER] as CategoryId[]);
  if (p.phaseState === 'ready' && !daily && pickTopics) return <Pick picked={p.selectedCategories} onToggle={p.onToggleCategory} onAll={all} onBack={p.onBack}><Btn grow fs={fs} label="Start the run" onPress={() => { setPick(false); p.onStartRun('endless'); }} /></Pick>;
  const h = Math.round(panel.H * 0.5), ended = p.phaseState === 'ended';
  const fact = (art: React.ReactNode, label: string, value: string | number) => <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, borderBottomWidth: 2, borderColor: C.key }}><View style={{ width: 30, alignItems: 'center' }}>{art}</View><T s={16 * fs} f={F.bold} style={{ flex: 1 }}>{label}</T><T s={19} f={F.reg}>{value}</T></View>;
  return (
    <Stage plain={!ended} before={ended ? undefined : <View style={{ height: panel.side ? 110 : 84, justifyContent: 'flex-end' }}><Head i={me} size={panel.side ? 104 : 78} mood="happy" /></View>} beforeH={ended ? 0 : panel.side ? 110 : 84} hot={ended} side={panel.side} panel={panel.panel} dockH={groundH(panel, h)} title={ended ? `${p.totalPoints} points` : 'Today’s five'} max={110} marks={ended ? marks : undefined}
      after={<T s={16 * fs} lh={22 * fs} numberOfLines={2} style={{ textAlign: 'center' }}>{ended ? (p.streakAwardNote ?? (p.olaSummary ? `Rating ${p.olaSummary.delta >= 0 ? '+' : ''}${p.olaSummary.delta}, now ${p.olaSummary.nextOla}` : p.bestScore != null && p.totalPoints >= p.bestScore ? 'Your best yet' : p.ghostPaceLabel)) : 'Five questions. The same for everyone, once a day.'}</T>} afterH={46 * fs}
      top={<TopBar p={panel} left={<IconBtn name="back" label="Back" onPress={p.onBack} />} />}
      dock={<Dock p={panel} h={h}><Scroll>{ended ? <>{fact(<Mark tier="drawn_once" size={26} />, 'Drawn Once', p.drawnOnceCount)}{fact(<Mark tier="phantom" size={26} />, 'Phantom', p.phantomCount)}{fact(daily ? <Clover leaves={p.leaves} size={28} /> : <Head i={me} size={28} />, daily ? 'Leaves left' : 'Wave reached', daily ? p.leaves : p.wave)}{p.bestScore != null ? fact(<Icon name="tick" />, 'Best run', Math.max(p.bestScore, p.totalPoints)) : null}</>
        : <>{fact(<Clover leaves={3} size={28} />, 'Leaves', 3)}{TIER_ORDER.map((t) => fact(<Mark tier={t} size={26} />, TIERS[t].label, `+${TIERS[t].pts}`))}</>}</Scroll>
        {daily ? <Row>{ended ? <Btn grow tone="soft" fs={fs} label={p.dailyShareFeedback ?? 'Share score'} onPress={p.onShareDaily} /> : null}<Btn grow tone="soft" fs={fs} label="Leaderboard" onPress={p.onOpenLeaderboard} /></Row> : null}
        <Row>{ended ? <Btn grow tone="soft" fs={fs} label="Done" onPress={p.onBack} /> : null}{ended && daily ? null : <Btn grow fs={fs} label={ended ? 'Run it again' : 'Start'} onPress={() => p.onStartRun(ended ? 'endless' : 'daily')} />}</Row></Dock>} />
  );
}
