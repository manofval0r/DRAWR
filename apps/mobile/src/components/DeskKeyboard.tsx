import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import type { AutocompleteSuggestion } from '@deepcut/shared';
import { hapticImpact, hapticSelect } from '../haptics';
import { playSound } from '../sound';
import { COLORS } from '../theme';
import { BackspaceIcon } from './UiIcons';

const PORTRAIT_NUMBER_ROW = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

const PORTRAIT_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
];

const SPLIT_LEFT_NUMBERS = ['1', '2', '3', '4', '5'];
const SPLIT_RIGHT_NUMBERS = ['6', '7', '8', '9', '0'];

const SPLIT_LEFT_ROWS = [
  ['Q', 'W', 'E', 'R', 'T'],
  ['A', 'S', 'D', 'F', 'G'],
  ['Z', 'X', 'C', 'V', 'B'],
];

const SPLIT_RIGHT_ROWS = [
  ['Y', 'U', 'I', 'O', 'P'],
  ['H', 'J', 'K', 'L'],
  ['N', 'M'],
];

function ClearDraftIcon({ size = 14, color = '#d6e3da' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M5.5 5.5L14.5 14.5M14.5 5.5L5.5 14.5"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

interface DeskKeyboardProps {
  value: string;
  onChangeText: (next: string) => void;
  onSubmit: () => void;
  useSystemKeyboard: boolean;
  onToggleSystemKeyboard: () => void;
  /** Players can ALWAYS pre-type their draft; only submitting is gated on isMyTurn! */
  canSubmit: boolean;
  /** True while spectating or lobby hasn't started */
  typingLocked?: boolean;
  /** Enables two-handed split-thumb landscape ergonomics */
  landscapeSplit?: boolean;
  /** Desktop Web mode: hides touch key tray, uses physical keyboard input bar */
  desktopWeb?: boolean;
  /** Optional casual-only Common/Clever hints (empty in Rescue Only / competitive mode) */
  suggestions?: AutocompleteSuggestion[];
  onSelectSuggestion?: (canonical: string) => void;
  /** True while an online validation request is in flight (prevents double-submit and shows instant checking state) */
  isValidating?: boolean;
  /** Increment on rejected answer to trigger a crisp non-destructive horizontal shake on the input field */
  missShakeTrigger?: number;
}

export function DeskKeyboard({
  value,
  onChangeText,
  onSubmit,
  useSystemKeyboard,
  onToggleSystemKeyboard,
  canSubmit,
  typingLocked = false,
  landscapeSplit = false,
  desktopWeb = false,
  suggestions = [],
  onSelectSuggestion,
  isValidating = false,
  missShakeTrigger = 0,
}: DeskKeyboardProps) {
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const [showSplitNumbers, setShowSplitNumbers] = useState(windowHeight >= 415);
  const [missFlash, setMissFlash] = useState(false);
  const imeEnterGuardRef = useRef(false);
  const shakeX = useSharedValue(0);
  const splitKeyHitSlop = { top: 4, bottom: 4, left: 2, right: 2 } as const;

  useEffect(() => {
    if (missShakeTrigger <= 0) return;
    setMissFlash(true);
    const t = setTimeout(() => setMissFlash(false), 480);
    if (!reduceMotion) {
      shakeX.value = withSequence(
        withTiming(-7, { duration: 42 }),
        withTiming(7, { duration: 44 }),
        withTiming(-5, { duration: 44 }),
        withTiming(5, { duration: 44 }),
        withTiming(0, { duration: 46 }),
      );
    }
    return () => clearTimeout(t);
  }, [missShakeTrigger, reduceMotion, shakeX]);

  const inputShakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  // Viewport-adaptive sizing so 0% of the keyboard ever clips off the bottom on compact phones
  const isCompactHeight = windowHeight < 740;
  const portraitKeyH = Math.max(36, Math.min(47, Math.round(windowHeight * 0.053)));
  const portraitNumH = Math.max(27, Math.min(34, Math.round(windowHeight * 0.038)));
  const portraitInputH = isCompactHeight ? 38 : 42;
  const portraitRowGap = isCompactHeight ? 4.5 : 5.5;
  const portraitKeyFont = isCompactHeight ? 15.5 : 16.5;
  const portraitBottomPad = useSystemKeyboard
    ? 4
    : Math.max(isCompactHeight ? 6 : 8, Math.min(12, Math.round(insets.bottom * 0.4)));

  const splitKeyH = Math.max(30, Math.min(40, Math.round(windowHeight * 0.092)));
  const splitNumH = Math.max(24, Math.min(30, Math.round(windowHeight * 0.068)));

  const handleKey = (ch: string) => {
    if (typingLocked || value.length >= 30) return;
    hapticSelect();
    playSound('key');
    const formatted = value.length === 0 ? ch : ch.toLowerCase();
    onChangeText(value + formatted);
  };

  const handleSpace = () => {
    if (typingLocked || value.length === 0 || value.endsWith(' ')) return;
    hapticSelect();
    playSound('key');
    onChangeText(`${value} `);
  };

  const handleBackspace = () => {
    if (typingLocked || value.length === 0) return;
    hapticSelect();
    playSound('key');
    onChangeText(value.slice(0, -1));
  };

  const handleSubmit = () => {
    if (!canSubmit || typingLocked || isValidating) {
      hapticSelect();
      return;
    }
    hapticImpact(Haptics.ImpactFeedbackStyle.Medium);
    onSubmit();
  };

  const handlePickSuggestion = (canonical: string) => {
    if (typingLocked) return;
    hapticSelect();
    playSound('key');
    if (onSelectSuggestion) {
      onSelectSuggestion(canonical);
    } else {
      onChangeText(canonical);
    }
  };

  // DESKTOP WEB MODE: Physical keyboard native chalk dock (no on-screen touch keys)
  if (desktopWeb) {
    const canPressDraw = canSubmit && !typingLocked && !isValidating;
    const isWeb = Platform.OS === 'web';

    return (
      <View style={[styles.desktopDock, canSubmit && styles.trayMyTurn]}>
        {!typingLocked && suggestions.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="always"
            contentContainerStyle={styles.suggestRow}
          >
            {suggestions.map((s) => (
              <Pressable
                key={s.canonicalKey}
                onPress={() => handlePickSuggestion(s.canonical)}
                style={(state) => {
                  const hovered = Boolean((state as { hovered?: boolean }).hovered);
                  return [
                    styles.suggestPill,
                    isWeb && styles.desktopPointer,
                    hovered && styles.suggestPillHovered,
                    state.pressed && styles.pressed,
                  ];
                }}
              >
                <Text style={styles.suggestText} numberOfLines={1}>
                  {s.canonical}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        <Animated.View style={[styles.desktopInputRow, inputShakeStyle]}>
          <TextInput
            style={[
              styles.desktopInput,
              canSubmit && styles.chalkFieldActive,
              missFlash && styles.chalkFieldMiss,
            ]}
            value={value}
            onChangeText={onChangeText}
            onKeyPress={(e) => {
              const nativeEvt = e.nativeEvent as unknown as {
                key?: string;
                isComposing?: boolean;
                keyCode?: number;
                which?: number;
              };
              const isIme =
                Boolean(nativeEvt.isComposing) ||
                nativeEvt.keyCode === 229 ||
                nativeEvt.which === 229;
              if (isIme) {
                imeEnterGuardRef.current = true;
                if (
                  nativeEvt.key === 'Enter' ||
                  nativeEvt.keyCode === 229 ||
                  nativeEvt.which === 229
                ) {
                  e.preventDefault?.();
                }
                return;
              }
              imeEnterGuardRef.current = false;
            }}
            onSubmitEditing={(e) => {
              const nativeEvt = e.nativeEvent as unknown as {
                isComposing?: boolean;
                keyCode?: number;
                which?: number;
              };
              if (
                imeEnterGuardRef.current ||
                nativeEvt?.isComposing ||
                nativeEvt?.keyCode === 229 ||
                nativeEvt?.which === 229
              ) {
                imeEnterGuardRef.current = false;
                return;
              }
              handleSubmit();
            }}
            placeholder={
              typingLocked
                ? 'Spectating desk...'
                : canSubmit
                  ? 'Type your answer and press Enter...'
                  : 'Pre-type your draft before your turn...'
            }
            placeholderTextColor="#9eb5a6"
            autoFocus={!typingLocked}
            autoCorrect={false}
            blurOnSubmit={false}
            editable={!typingLocked && !isValidating}
            disableFullscreenUI
            returnKeyType={canSubmit ? 'send' : 'done'}
          />
          <Pressable
            onPress={handleSubmit}
            disabled={!canPressDraw}
            style={(state) => {
              const hovered = Boolean((state as { hovered?: boolean }).hovered);
              return [
                styles.desktopDrawBtn,
                isWeb && (canPressDraw ? styles.desktopPointer : styles.desktopDisabledCursor),
                (!canSubmit || typingLocked) && styles.drawBtnLocked,
                isValidating && styles.drawBtnValidating,
                hovered && canPressDraw && styles.desktopDrawBtnHovered,
                state.pressed && canPressDraw && styles.pressed,
              ];
            }}
          >
            {isValidating ? (
              <ActivityIndicator size="small" color="#fff9ef" />
            ) : (
              <Text style={styles.drawBtnText}>{canSubmit ? 'DRAW!' : 'WAIT'}</Text>
            )}
          </Pressable>
        </Animated.View>

        <Text style={styles.desktopHint}>
          Enter to DRAW! · Esc to clear · Alt+1 / 2 / 3 Reactions
        </Text>
      </View>
    );
  }

  // LANDSCAPE SPLIT-THUMB MODE:
  // Left thumb handles 1-5 / Q-T / A-G / Z-B; right thumb handles 6-0 / Y-P / H-L / N-M + BKSP + DRAW!
  // Center channel stays open for the live chalk input bar, SPACE/OS utility, and casual hints.
  if (landscapeSplit && !useSystemKeyboard) {
    return (
      <View
        style={[
          styles.splitTray,
          {
            paddingLeft: Math.max(insets.left, 8),
            paddingRight: Math.max(insets.right, 8),
            paddingBottom: Math.max(5, Math.min(10, Math.round(insets.bottom * 0.4))),
          },
          canSubmit && styles.trayMyTurn,
        ]}
      >
        {/* Left Thumb Wing */}
        <View style={styles.wing}>
          {showSplitNumbers && (
            <View style={styles.splitRow}>
              {SPLIT_LEFT_NUMBERS.map((n) => (
                <Pressable
                  key={n}
                  hitSlop={splitKeyHitSlop}
                  onPressIn={() => handleKey(n)}
                  style={({ pressed }) => [styles.splitNumKey, { height: splitNumH }, pressed && styles.keyPressed]}
                >
                  <Text style={styles.splitNumKeyText}>{n}</Text>
                </Pressable>
              ))}
            </View>
          )}
          {SPLIT_LEFT_ROWS.map((row, rIdx) => (
            <View key={rIdx} style={styles.splitRow}>
              {row.map((k) => (
                <Pressable
                  key={k}
                  hitSlop={splitKeyHitSlop}
                  onPressIn={() => handleKey(k)}
                  style={({ pressed }) => [styles.splitKey, { height: splitKeyH }, pressed && styles.keyPressed]}
                >
                  <Text style={styles.splitKeyText}>{k}</Text>
                </Pressable>
              ))}
            </View>
          ))}
        </View>

        {/* Center Chalk Channel */}
        <View style={styles.splitCenter}>
          <Animated.View
            style={[
              styles.chalkField,
              styles.splitChalkField,
              canSubmit && styles.chalkFieldActive,
              missFlash && styles.chalkFieldMiss,
              inputShakeStyle,
            ]}
          >
            <Text style={styles.chalkValue} numberOfLines={1}>
              {value || (canSubmit ? 'Type & tap DRAW!' : 'Pre-type draft...')}
            </Text>
            {!canSubmit && value.length > 0 && <Text style={styles.draftTag}>DRAFT</Text>}
          </Animated.View>

          {!typingLocked && suggestions.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="always"
              contentContainerStyle={styles.suggestRow}
            >
              {suggestions.map((s) => (
                <Pressable
                  key={s.canonicalKey}
                  onPress={() => handlePickSuggestion(s.canonical)}
                  style={({ pressed }) => [styles.suggestPill, pressed && styles.pressed]}
                >
                  <Text style={styles.suggestText} numberOfLines={1}>
                    {s.canonical}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : (
            <View style={[styles.splitUtilRow, { height: splitKeyH }]}>
              <Pressable
                hitSlop={splitKeyHitSlop}
                onPress={handleSpace}
                style={({ pressed }) => [styles.splitSpaceBtn, pressed && styles.pressed]}
              >
                <Text style={styles.wideKeyText}>SPACE</Text>
              </Pressable>
              <Pressable
                hitSlop={splitKeyHitSlop}
                onPress={() => {
                  hapticSelect();
                  setShowSplitNumbers((v) => !v);
                }}
                style={({ pressed }) => [
                  styles.splitOsBtn,
                  showSplitNumbers && styles.splitNumToggleOn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.modeBtnText}>123</Text>
              </Pressable>
              <Pressable
                hitSlop={splitKeyHitSlop}
                onPress={onToggleSystemKeyboard}
                style={({ pressed }) => [styles.splitOsBtn, pressed && styles.pressed]}
              >
                <Text style={styles.modeBtnText}>OS</Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* Right Thumb Wing */}
        <View style={styles.wing}>
          {showSplitNumbers && (
            <View style={styles.splitRow}>
              {SPLIT_RIGHT_NUMBERS.map((n) => (
                <Pressable
                  key={n}
                  hitSlop={splitKeyHitSlop}
                  onPressIn={() => handleKey(n)}
                  style={({ pressed }) => [styles.splitNumKey, { height: splitNumH }, pressed && styles.keyPressed]}
                >
                  <Text style={styles.splitNumKeyText}>{n}</Text>
                </Pressable>
              ))}
            </View>
          )}
          <View style={styles.splitRow}>
            {SPLIT_RIGHT_ROWS[0]!.map((k) => (
              <Pressable
                key={k}
                hitSlop={splitKeyHitSlop}
                onPressIn={() => handleKey(k)}
                style={({ pressed }) => [styles.splitKey, { height: splitKeyH }, pressed && styles.keyPressed]}
              >
                <Text style={styles.splitKeyText}>{k}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.splitRow}>
            {SPLIT_RIGHT_ROWS[1]!.map((k) => (
              <Pressable
                key={k}
                hitSlop={splitKeyHitSlop}
                onPressIn={() => handleKey(k)}
                style={({ pressed }) => [styles.splitKey, { height: splitKeyH }, pressed && styles.keyPressed]}
              >
                <Text style={styles.splitKeyText}>{k}</Text>
              </Pressable>
            ))}
            <Pressable
              hitSlop={splitKeyHitSlop}
              onPressIn={handleBackspace}
              style={({ pressed }) => [styles.splitKey, styles.wideKey, { height: splitKeyH }, pressed && styles.keyPressed]}
            >
              <BackspaceIcon size={16} color={COLORS.ink} />
            </Pressable>
          </View>
          <View style={styles.splitRow}>
            {SPLIT_RIGHT_ROWS[2]!.map((k) => (
              <Pressable
                key={k}
                hitSlop={splitKeyHitSlop}
                onPressIn={() => handleKey(k)}
                style={({ pressed }) => [styles.splitKey, { height: splitKeyH }, pressed && styles.keyPressed]}
              >
                <Text style={styles.splitKeyText}>{k}</Text>
              </Pressable>
            ))}
            <Pressable
              hitSlop={splitKeyHitSlop}
              onPress={handleSubmit}
              disabled={!canSubmit || typingLocked || isValidating}
              style={({ pressed }) => [
                styles.splitDrawBtn,
                { height: splitKeyH },
                (!canSubmit || typingLocked) && styles.drawBtnLocked,
                isValidating && styles.drawBtnValidating,
                pressed && canSubmit && !isValidating && styles.pressed,
              ]}
            >
              {isValidating ? (
                <ActivityIndicator size="small" color="#fff9ef" />
              ) : (
                <Text style={styles.drawBtnText}>{canSubmit ? 'DRAW!' : 'WAIT'}</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  // PORTRAIT (AND OS KEYBOARD) MODE: Viewport-adaptive keycaps + mechanical numbers row
  return (
    <View
      style={[
        styles.tray,
        {
          paddingTop: isCompactHeight ? 6 : 8,
          paddingBottom: portraitBottomPad,
          gap: portraitRowGap,
        },
        canSubmit && styles.trayMyTurn,
      ]}
    >
      <View style={styles.inputRow}>
        {useSystemKeyboard ? (
          <Animated.View
            style={[
              styles.systemInputWrap,
              { height: portraitInputH + 2 },
              canSubmit && styles.chalkFieldActive,
              missFlash && styles.chalkFieldMiss,
              inputShakeStyle,
            ]}
          >
            <TextInput
              style={styles.systemInput}
              value={value}
              onChangeText={(text) => onChangeText(text.slice(0, 30))}
              onSubmitEditing={handleSubmit}
              placeholder={canSubmit ? 'Type and tap DRAW!' : 'Pre-type your answer...'}
              placeholderTextColor="#9eb5a6"
              autoFocus={!typingLocked}
              autoCorrect={false}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="words"
              blurOnSubmit={false}
              editable={!typingLocked && !isValidating}
              disableFullscreenUI
              returnKeyType={canSubmit ? 'send' : 'done'}
            />
            {!typingLocked && !isValidating && value.length > 0 && (
              <Pressable
                hitSlop={8}
                onPress={() => {
                  hapticSelect();
                  onChangeText('');
                }}
                accessibilityLabel="Clear answer"
                accessibilityRole="button"
                style={({ pressed }) => [styles.clearDraftBtn, pressed && styles.pressed]}
              >
                <ClearDraftIcon size={13} color="#d6e3da" />
              </Pressable>
            )}
          </Animated.View>
        ) : (
          <Animated.View
            style={[
              styles.chalkField,
              { height: portraitInputH },
              canSubmit && styles.chalkFieldActive,
              missFlash && styles.chalkFieldMiss,
              inputShakeStyle,
            ]}
          >
            <Text style={styles.chalkValue} numberOfLines={1}>
              {value || (canSubmit ? 'Your turn: type to draw!' : 'Pre-type early while waiting...')}
            </Text>
            {!canSubmit && value.length > 0 && <Text style={styles.draftTag}>DRAFT</Text>}
          </Animated.View>
        )}

        <Pressable
          hitSlop={4}
          onPress={onToggleSystemKeyboard}
          accessibilityLabel={useSystemKeyboard ? 'Switch to desk tray keyboard' : 'Switch to system keyboard'}
          accessibilityRole="button"
          style={({ pressed }) => [styles.modeBtn, { height: portraitInputH }, pressed && styles.pressed]}
        >
          <Text style={styles.modeBtnText}>{useSystemKeyboard ? 'Tray' : 'OS'}</Text>
        </Pressable>

        <Pressable
          hitSlop={4}
          onPress={handleSubmit}
          disabled={!canSubmit || typingLocked || isValidating}
          accessibilityRole="button"
          accessibilityLabel={isValidating ? 'Checking answer' : canSubmit ? 'Submit answer' : 'Waiting for turn'}
          style={({ pressed }) => [
            styles.drawBtn,
            { height: portraitInputH },
            (!canSubmit || typingLocked) && styles.drawBtnLocked,
            isValidating && styles.drawBtnValidating,
            pressed && canSubmit && !isValidating && styles.pressed,
          ]}
        >
          {isValidating ? (
            <ActivityIndicator size="small" color="#fff9ef" />
          ) : (
            <Text style={styles.drawBtnText}>{canSubmit ? 'DRAW!' : 'WAIT'}</Text>
          )}
        </Pressable>
      </View>

      {/* Optional Casual Hints (Common/Clever only — never shown in Rescue Only / competitive mode) */}
      {!typingLocked && suggestions.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="always"
          contentContainerStyle={styles.suggestRow}
        >
          {suggestions.map((s) => (
            <Pressable
              key={s.canonicalKey}
              onPress={() => handlePickSuggestion(s.canonical)}
              style={({ pressed }) => [styles.suggestPill, pressed && styles.pressed]}
            >
              <Text style={styles.suggestText} numberOfLines={1}>
                {s.canonical}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {!useSystemKeyboard && (
        <View style={[styles.keysWrap, { gap: portraitRowGap }]}>
          {/* Crisp Mechanical Numbers Row (1-0) */}
          <View style={styles.row}>
            {PORTRAIT_NUMBER_ROW.map((n) => (
              <Pressable
                key={n}
                hitSlop={3}
                onPressIn={() => handleKey(n)}
                style={({ pressed }) => [styles.numKey, { height: portraitNumH }, pressed && styles.keyPressed]}
              >
                <Text style={styles.numKeyText}>{n}</Text>
              </Pressable>
            ))}
          </View>

          {PORTRAIT_ROWS.map((row, rIdx) => (
            <View key={rIdx} style={styles.row}>
              {rIdx === 2 && (
                <Pressable
                  hitSlop={4}
                  onPressIn={handleSpace}
                  style={({ pressed }) => [styles.key, styles.wideKey, { height: portraitKeyH }, pressed && styles.keyPressed]}
                >
                  <Text style={styles.wideKeyText}>SPACE</Text>
                </Pressable>
              )}

              {row.map((k) => (
                <Pressable
                  key={k}
                  hitSlop={4}
                  onPressIn={() => handleKey(k)}
                  style={({ pressed }) => [styles.key, { height: portraitKeyH }, pressed && styles.keyPressed]}
                >
                  <Text style={[styles.keyText, { fontSize: portraitKeyFont }]}>{k}</Text>
                </Pressable>
              ))}

              {rIdx === 2 && (
                <Pressable
                  hitSlop={4}
                  onPressIn={handleBackspace}
                  style={({ pressed }) => [styles.key, styles.wideKey, { height: portraitKeyH }, pressed && styles.keyPressed]}
                >
                  <BackspaceIcon size={isCompactHeight ? 17 : 19} color={COLORS.ink} />
                </Pressable>
              )}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tray: {
    backgroundColor: '#4c3018',
    borderWidth: 2,
    borderColor: '#8c5e35',
    borderRadius: 16,
    padding: 8,
    gap: 6,
  },
  trayMyTurn: {
    borderColor: COLORS.brass,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chalkField: {
    flex: 1,
    height: 42,
    backgroundColor: COLORS.chalkBg,
    borderWidth: 2,
    borderColor: '#7d532d',
    borderRadius: 10,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  chalkFieldActive: {
    borderColor: COLORS.brass,
  },
  chalkFieldMiss: {
    borderColor: '#e0533c',
    backgroundColor: '#2d221f',
  },
  systemInputWrap: {
    flex: 1,
    height: 44,
    backgroundColor: COLORS.chalkBg,
    borderWidth: 2,
    borderColor: '#7d532d',
    borderRadius: 10,
    paddingLeft: 11,
    paddingRight: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  systemInput: {
    flex: 1,
    height: '100%',
    paddingVertical: 0,
    textAlignVertical: 'center',
    color: COLORS.chalkText,
    fontSize: 15,
    fontWeight: '700',
  },
  clearDraftBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chalkValue: {
    flex: 1,
    color: COLORS.chalkText,
    fontSize: 15,
    fontWeight: '700',
  },
  draftTag: {
    fontSize: 9,
    fontWeight: '900',
    color: '#f4e6b4',
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 5,
  },
  modeBtn: {
    height: 42,
    paddingHorizontal: 11,
    borderRadius: 10,
    backgroundColor: '#e9dec9',
    borderWidth: 1.5,
    borderColor: '#c7b59a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBtnText: {
    fontSize: 11.5,
    fontWeight: '900',
    color: COLORS.ink,
  },
  drawBtn: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: '#c53a27',
    borderWidth: 2,
    borderColor: '#f0c975',
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawBtnLocked: {
    backgroundColor: '#69533f',
    borderColor: '#8d735b',
    opacity: 0.72,
  },
  drawBtnValidating: {
    backgroundColor: '#b97510',
    borderColor: '#f6d687',
    minWidth: 74,
  },
  drawBtnText: {
    color: '#fff9ef',
    fontSize: 13.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  suggestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 1,
  },
  suggestPill: {
    backgroundColor: '#f7efd8',
    borderWidth: 1.5,
    borderColor: COLORS.brass,
    borderRadius: 99,
    paddingHorizontal: 11,
    paddingVertical: 5,
    maxWidth: 190,
  },
  suggestText: {
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.ink,
  },
  keysWrap: {
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 4.5,
  },
  numKey: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#f5ecda',
    borderWidth: 1.2,
    borderColor: '#d4c2a3',
    borderBottomWidth: 2.8,
    borderBottomColor: '#ae9672',
    alignItems: 'center',
    justifyContent: 'center',
  },
  numKeyText: {
    color: COLORS.ink,
    fontSize: 14.5,
    fontWeight: '800',
  },
  key: {
    flex: 1,
    height: 53,
    borderRadius: 9,
    backgroundColor: '#fcf7ec',
    borderWidth: 1.2,
    borderColor: '#d9cbb3',
    borderBottomWidth: 3.4,
    borderBottomColor: '#b7a282',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wideKey: {
    flex: 1.5,
    backgroundColor: '#ebe0cc',
    borderBottomColor: '#ab9574',
  },
  keyPressed: {
    backgroundColor: '#f1e3c4',
    borderBottomWidth: 1.5,
    transform: [{ translateY: 1.5 }, { scale: 0.96 }],
  },
  keyText: {
    color: COLORS.ink,
    fontSize: 17,
    fontWeight: '800',
  },
  wideKeyText: {
    color: COLORS.ink,
    fontSize: 11,
    fontWeight: '900',
  },
  // Split-Thumb Landscape Tray
  splitTray: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: '#4c3018',
    borderWidth: 2,
    borderColor: '#8c5e35',
    borderRadius: 16,
    padding: 6,
    gap: 8,
  },
  wing: {
    flex: 1.15,
    gap: 4,
    justifyContent: 'space-between',
  },
  splitRow: {
    flexDirection: 'row',
    gap: 4,
  },
  splitNumKey: {
    flex: 1,
    height: 32,
    borderRadius: 7,
    backgroundColor: '#f5ecda',
    borderWidth: 1.1,
    borderColor: '#d4c2a3',
    borderBottomWidth: 2.4,
    borderBottomColor: '#ae9672',
    alignItems: 'center',
    justifyContent: 'center',
  },
  splitNumKeyText: {
    color: COLORS.ink,
    fontSize: 12.5,
    fontWeight: '800',
  },
  splitKey: {
    flex: 1,
    height: 43,
    borderRadius: 8,
    backgroundColor: '#fcf7ec',
    borderWidth: 1.2,
    borderColor: '#d9cbb3',
    borderBottomWidth: 3,
    borderBottomColor: '#b7a282',
    alignItems: 'center',
    justifyContent: 'center',
  },
  splitKeyText: {
    color: COLORS.ink,
    fontSize: 14.5,
    fontWeight: '800',
  },
  splitCenter: {
    flex: 0.95,
    justifyContent: 'space-between',
    gap: 5,
  },
  splitChalkField: {
    flex: 1,
    minHeight: 48,
  },
  splitUtilRow: {
    flexDirection: 'row',
    gap: 5,
    height: 40,
  },
  splitSpaceBtn: {
    flex: 1,
    borderRadius: 8,
    backgroundColor: '#e9dec9',
    borderWidth: 1.2,
    borderColor: '#c7b59a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  splitOsBtn: {
    width: 40,
    borderRadius: 8,
    backgroundColor: '#e9dec9',
    borderWidth: 1.2,
    borderColor: '#c7b59a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  splitNumToggleOn: {
    backgroundColor: '#d7edd9',
    borderColor: COLORS.clover,
  },
  splitDrawBtn: {
    flex: 2.3,
    height: 43,
    borderRadius: 8,
    backgroundColor: '#c53a27',
    borderWidth: 2,
    borderColor: '#f0c975',
    alignItems: 'center',
    justifyContent: 'center',
  },
  desktopDock: {
    backgroundColor: '#3a2212',
    borderWidth: 2,
    borderColor: '#5c381f',
    borderRadius: 16,
    padding: 12,
    gap: 8,
  },
  desktopInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  desktopInput: {
    flex: 1,
    height: 46,
    backgroundColor: COLORS.chalkBg,
    borderWidth: 2,
    borderColor: COLORS.brass,
    borderRadius: 12,
    paddingHorizontal: 14,
    color: '#fffdf7',
    fontSize: 16,
    fontWeight: '800',
  },
  desktopDrawBtn: {
    height: 46,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: '#c53a27',
    borderWidth: 2,
    borderColor: '#f0c975',
    alignItems: 'center',
    justifyContent: 'center',
  },
  desktopDrawBtnHovered: {
    backgroundColor: '#d9452f',
    borderColor: '#f8dc96',
  },
  desktopPointer: {
    cursor: 'pointer',
  },
  desktopDisabledCursor: {
    cursor: 'auto',
  },
  suggestPillHovered: {
    backgroundColor: '#fff6de',
    borderColor: '#e2b659',
  },
  desktopHint: {
    fontSize: 11,
    fontWeight: '700',
    color: '#d4be96',
    textAlign: 'center',
  },
  pressed: {
    transform: [{ scale: 0.97 }],
  },
});
