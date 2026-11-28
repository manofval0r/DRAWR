import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import type { CategoryId } from '@deepcut/shared';
import {
  BackArrowIcon,
  CheckMarkIcon,
  ForwardArrowIcon,
} from '../src/components/UiIcons';
import { WebScreenFrame } from '../src/components/ObservatoryShell';
import {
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
import { CATEGORY_META, COLORS } from '../src/theme';
import { buildCustomPackImportUrl, shareOrCopyText } from '../src/web-share';

const ALL_CATEGORIES = Object.keys(CATEGORY_META) as CategoryId[];

export default function CreatePackScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ import?: string }>();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height && width >= 560;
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
    <WebScreenFrame activeTab="home">
    <SafeAreaView
      style={[styles.deskBg, Platform.OS === 'web' && { backgroundColor: 'transparent' }]}
      edges={['top', 'bottom', 'left', 'right']}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.topRow}>
          <Pressable
            onPress={() => {
              hapticSelect();
              router.back();
            }}
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
          >
            <BackArrowIcon size={16} color={COLORS.ink} />
            <Text style={styles.backText}>Back</Text>
          </Pressable>
          <View style={styles.titlePill}>
            <Text style={styles.titlePillText}>CUSTOM PROMPT DECKS</Text>
          </View>
          <View style={styles.countPill}>
            <Text style={styles.countPillText}>{packs.length} saved</Text>
          </View>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[
            styles.scrollContent,
            isLandscape && styles.scrollContentLandscape,
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={isLandscape ? styles.landscapeGrid : styles.portraitStack}>
            {/* Builder Card */}
            <View style={[styles.card, isLandscape && styles.landscapeColLeft]}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>Draft a Custom Desk Pack</Text>
              <Text style={styles.cardSub}>
                Write a prompt and list valid answers. Earlier answers score as Common; deeper answers score as Obscure and Phantom.
              </Text>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>DECK TITLE</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. Nigerian Jollof & Street Food"
                placeholderTextColor="#8a7c66"
                style={styles.input}
                disableFullscreenUI
                maxLength={48}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>CHALKBOARD PROMPT</Text>
              <TextInput
                value={prompt}
                onChangeText={setPrompt}
                placeholder="e.g. Name a classic West African dish"
                placeholderTextColor="#8a7c66"
                style={styles.input}
                disableFullscreenUI
                maxLength={90}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>DESK BACKDROP THEME</Text>
              <View style={styles.catChipRow}>
                {ALL_CATEGORIES.map((cat) => {
                  const active = cat === category;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => {
                        hapticSelect();
                        setCategory(cat);
                      }}
                      style={[styles.catChip, active && styles.catChipActive]}
                    >
                      <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                        {CATEGORY_META[cat].label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>ANSWERS (COMMA OR NEW LINE)</Text>
                <Text
                  style={[
                    styles.answerCounter,
                    parsedAnswers.length >= 5 && styles.answerCounterReady,
                  ]}
                >
                  {parsedAnswers.length} / 5 min
                </Text>
              </View>
              <TextInput
                value={rawAnswers}
                onChangeText={setRawAnswers}
                placeholder="Jollof Rice, Suya, Egusi, Akara, Pounded Yam, Moi Moi, Puff Puff..."
                placeholderTextColor="#8a7c66"
                style={[styles.input, styles.textArea]}
                disableFullscreenUI
                multiline
                textAlignVertical="top"
              />
            </View>

            {errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}
            {savedNotice && <Text style={styles.successText}>{savedNotice}</Text>}

            <Pressable
              onPress={handleSave}
              style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed]}
            >
              <CheckMarkIcon size={16} color="#f5d87a" />
              <Text style={styles.saveBtnText}>Save Custom Deck</Text>
            </Pressable>
          </View>

          <View style={isLandscape ? styles.landscapeColRight : styles.portraitStack}>
            {/* Import Shared Deck Code */}
            <View style={styles.importCard}>
              <Text style={styles.label}>IMPORT SHARED DECK CODE</Text>
              <View style={styles.importRow}>
                <TextInput
                  value={importCode}
                  onChangeText={setImportCode}
                  placeholder="Paste DCK1:... code"
                  placeholderTextColor="#8a7c66"
                  style={[styles.input, { flex: 1 }]}
                  disableFullscreenUI
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Pressable
                  onPress={handleImportCode}
                  style={({ pressed }) => [styles.importBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.importBtnText}>Import</Text>
                </Pressable>
              </View>
              {importNotice && <Text style={styles.importNotice}>{importNotice}</Text>}
            </View>

            {/* Saved Custom Decks */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>YOUR SAVED DECKS</Text>
          </View>

          {packs.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No custom decks yet</Text>
              <Text style={styles.emptySub}>
                Create a deck above for your friend group, classroom subject, or inside jokes, then play it in Solo or Practice Desk.
              </Text>
            </View>
          ) : (
            packs.map((pack) => (
              <View key={pack.id} style={styles.packCard}>
                <View style={styles.packTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.packTitle}>{pack.title}</Text>
                    <Text style={styles.packPrompt}>{pack.prompt}</Text>
                  </View>
                  <View style={styles.packBadge}>
                    <Text style={styles.packBadgeText}>{pack.answers.length} ans</Text>
                  </View>
                </View>

                <View style={styles.packMetaRow}>
                  <Text style={styles.packThemeTag}>
                    {CATEGORY_META[pack.category]?.label ?? pack.category} Desk
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <Pressable onPress={() => void handleSharePack(pack)}>
                      <Text style={styles.shareCodeText}>
                        {sharedPackNotice?.id === pack.id ? sharedPackNotice.label : 'Share Deck Link'}
                      </Text>
                    </Pressable>
                    <Pressable onPress={() => handleDelete(pack.id)}>
                      <Text style={styles.deleteText}>Delete</Text>
                    </Pressable>
                  </View>
                </View>

                <View style={styles.packActions}>
                  <Pressable
                    onPress={() => handlePlaySolo(pack)}
                    style={({ pressed }) => [styles.playBtn, pressed && styles.pressed]}
                  >
                    <Text style={styles.playBtnText}>Play Solo</Text>
                    <ForwardArrowIcon size={14} color="#f5d87a" />
                  </Pressable>
                  <Pressable
                    onPress={() => handlePlayPractice(pack)}
                    style={({ pressed }) => [styles.playBtnAlt, pressed && styles.pressed]}
                  >
                    <Text style={styles.playBtnAltText}>Spar Practice Desk</Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
    </WebScreenFrame>
  );
}

const styles = StyleSheet.create({
  deskBg: { flex: 1, backgroundColor: COLORS.woodMid },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.boardPaper,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  backText: { fontSize: 13, fontWeight: '900', color: COLORS.ink },
  titlePill: {
    backgroundColor: COLORS.chalkBg,
    borderWidth: 1.5,
    borderColor: COLORS.brass,
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  titlePillText: { color: '#f4e6b4', fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  countPill: {
    backgroundColor: COLORS.boardPaper,
    borderWidth: 1.5,
    borderColor: COLORS.ink,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.ink,
    fontVariant: ['tabular-nums'],
  },
  scrollContent: {
    padding: 14,
    paddingBottom: 32,
    gap: 14,
    maxWidth: 1040,
    width: '100%',
    alignSelf: 'center',
  },
  scrollContentLandscape: {
    paddingHorizontal: 22,
    paddingTop: 10,
  },
  portraitStack: { gap: 14 },
  landscapeGrid: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  landscapeColLeft: { flex: 1.05 },
  landscapeColRight: { flex: 0.95, gap: 12 },
  importCard: {
    backgroundColor: COLORS.boardPaper,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 16,
    padding: 12,
    gap: 7,
  },
  importRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  importBtn: {
    backgroundColor: COLORS.cloverDeep,
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  importBtnText: {
    color: '#fffdf7',
    fontSize: 12.5,
    fontWeight: '900',
  },
  importNotice: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.cloverDeep,
  },
  shareCodeText: {
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.cloverDeep,
  },
  card: {
    backgroundColor: COLORS.boardPaper,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  cardHeader: { gap: 4 },
  cardTitle: { fontSize: 19, fontWeight: '900', color: COLORS.ink },
  cardSub: { fontSize: 12.5, fontWeight: '600', color: COLORS.inkSoft, lineHeight: 17 },
  fieldGroup: { gap: 5 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: 10.5, fontWeight: '900', color: COLORS.inkSoft, letterSpacing: 1 },
  answerCounter: { fontSize: 11, fontWeight: '800', color: '#9a3b2a' },
  answerCounterReady: { color: COLORS.clover },
  input: {
    backgroundColor: '#fffdf7',
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.ink,
  },
  textArea: {
    minHeight: 100,
  },
  catChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  catChip: {
    backgroundColor: '#f3ead5',
    borderWidth: 1.5,
    borderColor: COLORS.inkSoft,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  catChipActive: {
    backgroundColor: COLORS.chalkBg,
    borderColor: COLORS.brass,
  },
  catChipText: { fontSize: 11.5, fontWeight: '800', color: COLORS.ink },
  catChipTextActive: { color: '#f5d87a' },
  errorText: { fontSize: 12.5, fontWeight: '800', color: '#b42318' },
  successText: { fontSize: 12.5, fontWeight: '800', color: COLORS.clover },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.chalkBg,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    borderRadius: 14,
    paddingVertical: 13,
  },
  saveBtnText: { fontSize: 15, fontWeight: '900', color: '#f5d87a' },
  sectionHeader: { paddingHorizontal: 4 },
  sectionTitle: { fontSize: 12, fontWeight: '900', color: '#f4e6b4', letterSpacing: 1.2 },
  emptyCard: {
    backgroundColor: 'rgba(255, 250, 236, 0.92)',
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 16,
    padding: 16,
    gap: 5,
  },
  emptyTitle: { fontSize: 15, fontWeight: '900', color: COLORS.ink },
  emptySub: { fontSize: 12.5, fontWeight: '600', color: COLORS.inkSoft, lineHeight: 18 },
  packCard: {
    backgroundColor: COLORS.boardPaper,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  packTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  packTitle: { fontSize: 16, fontWeight: '900', color: COLORS.ink },
  packPrompt: { fontSize: 13, fontWeight: '700', color: COLORS.inkSoft, marginTop: 2 },
  packBadge: {
    backgroundColor: COLORS.chalkBg,
    borderWidth: 1.5,
    borderColor: COLORS.brass,
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  packBadgeText: { fontSize: 11, fontWeight: '900', color: '#f4e6b4' },
  packMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  packThemeTag: { fontSize: 11.5, fontWeight: '800', color: COLORS.clover },
  deleteText: { fontSize: 12, fontWeight: '800', color: '#b42318' },
  packActions: { flexDirection: 'row', gap: 8 },
  playBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.chalkBg,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 12,
    paddingVertical: 10,
  },
  playBtnText: { fontSize: 13, fontWeight: '900', color: '#f5d87a' },
  playBtnAlt: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f3ead5',
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 12,
    paddingVertical: 10,
  },
  playBtnAltText: { fontSize: 13, fontWeight: '900', color: COLORS.ink },
  pressed: { opacity: 0.85, transform: [{ scale: 0.985 }] },
});
