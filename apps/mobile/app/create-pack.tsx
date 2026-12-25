import { Page, H, Note, Line } from '../src/far/Page';
import { Field } from '../src/far/HomeView';
import { Btn, Row, T } from '../src/far/ui';
import { Glyph } from '../src/far/art';
import { C, CAT_LABEL, CAT_ORDER, F } from '../src/far/tokens';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  useWindowDimensions,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { resolveRarityTier, type CategoryId } from '@deepcut/shared';
import {
  customPackToQuestion,
  decodeCustomPackCode,
  deleteCustomPack,
  encodeCustomPackCode,
  loadCustomPacks,
  parseAnswerList,
  saveCustomPack,
  validateCustomPackInput,
  type CustomPromptPack,
} from '../src/custom-packs';
import { hapticImpact, hapticNotify, hapticSelect } from '../src/haptics';
import { buildCustomPackImportUrl, shareOrCopyText } from '../src/web-share';


export default function CreatePackScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ import?: string }>();
  useWindowDimensions();
  const [packs, setPacks] = useState<CustomPromptPack[]>([]);
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [rawAnswers, setRawAnswers] = useState('');
  const [category, setCategory] = useState<CategoryId>('countries');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [importCode, setImportCode] = useState('');
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [sharedPackNotice, setSharedPackNotice] = useState<{ id: string; label: string } | null>(null);
  const shareTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handledImportParamRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (shareTimerRef.current) clearTimeout(shareTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const rawImport = typeof params.import === 'string' ? params.import.trim() : '';

    void loadCustomPacks().then(async (loaded) => {
      if (!active) return;
      setPacks(loaded);

      if (!rawImport || handledImportParamRef.current === rawImport) return;
      handledImportParamRef.current = rawImport;
      setImportCode(rawImport);

      const decoded = decodeCustomPackCode(rawImport);
      if (!decoded) {
        hapticNotify(Haptics.NotificationFeedbackType.Warning);
        setImportNotice('Shared deck link is invalid or incomplete. Paste a full DCK1:... code.');
        return;
      }

      const incomingCode = encodeCustomPackCode(decoded);
      const duplicate = loaded.find(
        (existing) =>
          encodeCustomPackCode(existing) === incomingCode ||
          (existing.title.trim().toLowerCase() === decoded.title.trim().toLowerCase() &&
            existing.prompt.trim().toLowerCase() === decoded.prompt.trim().toLowerCase() &&
            existing.category === decoded.category),
      );
      if (duplicate) {
        setImportCode('');
        setImportNotice(`"${duplicate.title}" is already saved on your desk.`);
        return;
      }

      const updated = await saveCustomPack(decoded);
      if (!active) return;
      setPacks(updated);
      setImportCode('');
      setImportNotice(`Imported "${decoded.title}" (${decoded.answers.length} answers) from link.`);
      hapticNotify(Haptics.NotificationFeedbackType.Success);
    });

    return () => {
      active = false;
    };
  }, [params.import]);

  const parsedAnswers = useMemo(() => parseAnswerList(rawAnswers), [rawAnswers]);

  /* Each answer appears in the sky at the height it will score. */
  const preview = useMemo(() => customPackToQuestion({ id: 'new', title, prompt, category, answers: parsedAnswers, createdAt: '' }).answers.map((a) => ({ id: a.canonical, word: a.canonical, tier: resolveRarityTier({ baseRarityScore: a.baseRarityScore, globalDrawCount: 1 }) })), [parsedAnswers, title, prompt, category]);

  const handleSave = async () => {
    const err = validateCustomPackInput(title, prompt, parsedAnswers);
    if (err) {
      setErrorMsg(err);
      setSavedNotice(null);
      hapticNotify(Haptics.NotificationFeedbackType.Warning);
      return;
    }
    setErrorMsg(null);
    const updated = await saveCustomPack({
      title,
      prompt,
      answers: parsedAnswers,
      category,
    });
    setPacks(updated);
    setTitle('');
    setPrompt('');
    setRawAnswers('');
    setSavedNotice('Custom deck saved to your desk.');
    hapticNotify(Haptics.NotificationFeedbackType.Success);
  };

  const handleDelete = async (id: string) => {
    hapticSelect();
    const updated = await deleteCustomPack(id);
    setPacks(updated);
  };

  const handleSharePack = async (pack: CustomPromptPack) => {
    hapticSelect();
    const code = encodeCustomPackCode(pack);
    const importUrl = buildCustomPackImportUrl(code);
    const res = await shareOrCopyText({
      title: `Wayward Deck: ${pack.title}`,
      text: `Wayward Custom Deck: "${pack.title}"\n1-click import: ${importUrl}\nDeck code: ${code}`,
      url: importUrl,
    });
    if (res === 'dismissed') return;
    if (shareTimerRef.current) clearTimeout(shareTimerRef.current);
    setSharedPackNotice({
      id: pack.id,
      label: res === 'copied' ? 'Copied deck link!' : 'Shared deck link!',
    });
    shareTimerRef.current = setTimeout(() => {
      setSharedPackNotice(null);
      shareTimerRef.current = null;
    }, 2400);
  };

  const handleImportCode = async () => {
    const decoded = decodeCustomPackCode(importCode);
    if (!decoded) {
      hapticNotify(Haptics.NotificationFeedbackType.Warning);
      setImportNotice('Invalid deck code. Paste a full DCK1:... code.');
      return;
    }
    const incomingCode = encodeCustomPackCode(decoded);
    const duplicate = packs.find(
      (existing) =>
        encodeCustomPackCode(existing) === incomingCode ||
        (existing.title.trim().toLowerCase() === decoded.title.trim().toLowerCase() &&
          existing.prompt.trim().toLowerCase() === decoded.prompt.trim().toLowerCase() &&
          existing.category === decoded.category),
    );
    if (duplicate) {
      setImportCode('');
      setImportNotice(`"${duplicate.title}" is already saved on your desk.`);
      return;
    }
    const updated = await saveCustomPack(decoded);
    setPacks(updated);
    setImportCode('');
    setImportNotice(`Imported "${decoded.title}" (${decoded.answers.length} answers).`);
    hapticNotify(Haptics.NotificationFeedbackType.Success);
  };

  const handlePlaySolo = (pack: CustomPromptPack) => {
    hapticImpact(Haptics.ImpactFeedbackStyle.Medium);
    router.push({
      pathname: '/solo',
      params: { customPackId: pack.id, cats: pack.category },
    } as Href);
  };

  const handlePlayPractice = (pack: CustomPromptPack) => {
    hapticImpact(Haptics.ImpactFeedbackStyle.Medium);
    router.push({
      pathname: '/circle/[code]',
      params: { code: 'DESK', practice: '1', customPackId: pack.id, cats: pack.category },
    } as Href);
  };

  return (
    <Page marks={preview} art={<Glyph cat={category} size={52} />} title="Pack studio" sub="Your own question, your own answers" onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} foot={<Btn grow label={parsedAnswers.length < 5 ? `Add ${5 - parsedAnswers.length} more answers` : 'Save pack'} onPress={() => void handleSave()} />}>
      {errorMsg ? <View accessibilityLiveRegion="polite" style={{ backgroundColor: C.say, borderRadius: 16, padding: 14 }}><T f={F.bold}>{errorMsg}</T></View> : null}
      {savedNotice ? <T f={F.bold}>{savedNotice}</T> : null}
      <H>Name</H><Field value={title} onChangeText={setTitle} placeholder="Jollof and street food" accessibilityLabel="Pack name" maxLength={48} />
      <H>Question</H><Field value={prompt} onChangeText={setPrompt} placeholder="Name a West African dish" accessibilityLabel="Question" maxLength={90} />
      <H>{`Answers, ${parsedAnswers.length} so far`}</H><Note>Put the obvious ones first. Later answers score higher; watch them land in the sky. Separate with commas or new lines.</Note>
      <Field value={rawAnswers} onChangeText={setRawAnswers} placeholder="Jollof rice, Suya, Egusi, Akara, Moi moi" accessibilityLabel="Answers" multiline textAlignVertical="top" style={{ height: 130, paddingTop: 12, fontSize: 17 }} />
      <H>Topic</H>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{CAT_ORDER.map((c) => <Btn key={c} tone={c === category ? 'ink' : 'soft'} label={CAT_LABEL[c]} onPress={() => setCategory(c)} />)}</View>
      <H>Add a friend’s pack</H>
      <Field value={importCode} onChangeText={setImportCode} placeholder="Paste a pack code" accessibilityLabel="Pack code" autoCapitalize="none" /><Btn tone="soft" label="Add pack" onPress={() => void handleImportCode()} />
      {importNotice ? <T f={F.bold}>{importNotice}</T> : null}
      <H>Saved packs</H>
      {packs.length === 0 ? <Note>Packs you save show up here, ready to play or share.</Note> : packs.map((pack) => (
        <View key={pack.id} style={{ gap: 8, paddingBottom: 12, borderBottomWidth: 2, borderColor: C.key }}>
          <Line art={<Glyph cat={pack.category} size={36} />} title={pack.title} meta={pack.prompt} value={pack.answers.length} />
          <Row><Btn grow label="Play solo" onPress={() => handlePlaySolo(pack)} /><Btn grow label="Play a bot" onPress={() => handlePlayPractice(pack)} /></Row>
          <Row><Btn grow tone="soft" label={sharedPackNotice?.id === pack.id ? sharedPackNotice.label : 'Share'} onPress={() => void handleSharePack(pack)} /><Btn grow tone="soft" label="Delete" onPress={() => void handleDelete(pack.id)} /></Row>
        </View>
      ))}
    </Page>
  );
}
