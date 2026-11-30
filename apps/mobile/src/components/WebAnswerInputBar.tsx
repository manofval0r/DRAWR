import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { WEB_ATLAS } from '../theme';

export interface WebAnswerInputBarProps {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit: (override?: string) => void;
  isActive: boolean;
  isYourTurn: boolean;
  isValidating: boolean;
  submitLabel: string;
  placeholder: string;
  suggestions: string[];
  /** Incrementing nonce that triggers a crisp horizontal miss-shake + crimson flash */
  missShakeTrigger?: number;
  /** Prompt / wave / turn identifier so focus automatically snaps back on new prompt */
  focusKey?: string;
  showSkip?: boolean;
  onSkip?: () => void;
  showBye?: boolean;
  onBye?: () => void;
}

/**
 * Low-latency, focus-resilient answer input bar for Web playing decks (Solo & Circle):
 * - Auto-focuses on turn/wave start & keeps focus after submit (blurOnSubmit={false})
 * - Captures stray printable keystrokes on window when focus drifts off the input
 * - Supports Enter (submit), Tab (accept top suggestion), and Escape (instant clear)
 * - Gives immediate tactile feedback (horizontal shake + crimson edge flash on miss, inline clear)
 */
export function WebAnswerInputBar({
  value,
  onChangeText,
  onSubmit,
  isActive,
  isYourTurn,
  isValidating,
  submitLabel,
  placeholder,
  suggestions,
  missShakeTrigger = 0,
  focusKey,
  showSkip = false,
  onSkip,
  showBye = false,
  onBye,
}: WebAnswerInputBarProps) {
  const inputRef = useRef<any>(null);
  const [shaking, setShaking] = useState(false);

  const focusInput = () => {
    if (!isActive) return;
    requestAnimationFrame(() => {
      inputRef.current?.focus?.();
    });
  };

  // Auto-focus when gameplay begins, turn switches to you, or prompt/wave advances
  useEffect(() => {
    if (!isActive || !isYourTurn) return;
    focusInput();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive, isYourTurn, focusKey]);

  // Trigger crisp miss shake + crimson border flash and keep input focused for instant retry
  useEffect(() => {
    if (missShakeTrigger <= 0) return;
    setShaking(true);
    focusInput();
    const t = setTimeout(() => setShaking(false), 260);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missShakeTrigger]);

  // Global keystroke rescue on web: if player starts typing while focus drifted to body/button,
  // snap focus straight into the answer bar without swallowing the character.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !isActive) return;
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) return;
      if (e.key.length === 1 && /^[a-zA-Z0-9'\- ]$/.test(e.key)) {
        inputRef.current?.focus?.();
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [isActive]);

  const handleKeyPress = (e: any) => {
    if (Platform.OS !== 'web') return;
    const key = e?.nativeEvent?.key ?? e?.key;
    if (key === 'Escape' && value.length > 0) {
      e?.preventDefault?.();
      onChangeText('');
      focusInput();
      return;
    }
    if (key === 'Tab' && suggestions.length > 0 && isYourTurn) {
      e?.preventDefault?.();
      const top = suggestions[0]!;
      onChangeText(top);
      onSubmit(top);
      focusInput();
    }
  };

  const handleSubmitPress = () => {
    if (!isYourTurn || isValidating) return;
    onSubmit();
    focusInput();
  };

  const canSubmit = isYourTurn && !isValidating && value.trim().length > 0;

  return (
    <View style={styles.wrap}>
      {suggestions.length > 0 && isYourTurn && (
        <View style={styles.suggestRow}>
          {suggestions.slice(0, 4).map((s, idx) => (
            <Pressable
              key={s}
              onPress={() => {
                onChangeText(s);
                onSubmit(s);
                focusInput();
              }}
              style={({ pressed }) => [
                styles.suggestItem,
                idx === 0 && styles.suggestItemTop,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.suggestText}>
                {idx === 0 ? `${s}  [Tab]` : s}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      <View
        style={[
          styles.inputRow,
          shaking && Platform.OS === 'web' && ({ animation: 'waywardMissShake 240ms ease' } as object),
        ]}
      >
        <View
          style={[
            styles.inputShell,
            isYourTurn && styles.inputShellActive,
            shaking && styles.inputShellMiss,
          ]}
        >
          <TextInput
            ref={inputRef}
            value={value}
            onChangeText={onChangeText}
            onSubmitEditing={handleSubmitPress}
            onKeyPress={handleKeyPress}
            placeholder={placeholder}
            placeholderTextColor={WEB_ATLAS.inkMuted}
            editable={isActive}
            returnKeyType="send"
            blurOnSubmit={false}
            autoFocus={isActive && isYourTurn}
            autoCorrect={false}
            spellCheck={false}
            accessibilityLabel="Type your answer"
            style={styles.input}
          />
          {value.length > 0 && !isValidating && (
            <Pressable
              onPress={() => {
                onChangeText('');
                focusInput();
              }}
              accessibilityRole="button"
              accessibilityLabel="Clear answer"
              style={({ pressed }) => [styles.clearBtn, pressed && styles.pressed]}
            >
              <Text style={styles.clearBtnText}>×</Text>
            </Pressable>
          )}
          {isValidating && (
            <Text style={styles.checkingHint}>Checking…</Text>
          )}
        </View>

        <Pressable
          onPress={handleSubmitPress}
          disabled={!canSubmit}
          accessibilityRole="button"
          accessibilityLabel={submitLabel}
          style={({ pressed }) => [
            styles.submitBtn,
            !canSubmit && styles.submitBtnDisabled,
            pressed && canSubmit && styles.pressed,
          ]}
        >
          <Text style={styles.submitBtnText}>
            {isValidating ? '…' : submitLabel}
          </Text>
        </Pressable>

        {showSkip && onSkip && (
          <Pressable
            onPress={() => {
              onSkip();
              focusInput();
            }}
            style={({ pressed }) => [styles.skipBtn, pressed && styles.pressed]}
          >
            <Text style={styles.skipBtnText}>Skip</Text>
          </Pressable>
        )}

        {showBye && onBye && (
          <Pressable
            onPress={onBye}
            style={({ pressed }) => [styles.byeBtn, pressed && styles.pressed]}
          >
            <Text style={styles.byeBtnText}>Bye</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.86, transform: [{ scale: 0.97 }] },
  wrap: { width: '100%', gap: 6 },
  suggestRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
  },
  suggestItem: {
    paddingHorizontal: 4,
    paddingVertical: 3,
    borderBottomWidth: 1.5,
    borderBottomColor: WEB_ATLAS.brassBorder,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  suggestItemTop: {
    borderBottomColor: WEB_ATLAS.brassBright,
  },
  suggestText: {
    color: WEB_ATLAS.goldInk,
    fontSize: 12,
    fontWeight: '600',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  inputShell: {
    flex: 1,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: 'rgba(10, 18, 34, 0.92)',
    borderWidth: 1.5,
    borderColor: WEB_ATLAS.hairline,
    paddingLeft: 14,
    paddingRight: 8,
  },
  inputShellActive: {
    borderColor: WEB_ATLAS.brassBright,
    shadowColor: WEB_ATLAS.brass,
    shadowOpacity: 0.24,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
  },
  inputShellMiss: {
    borderColor: '#e05a47',
    backgroundColor: 'rgba(54, 16, 22, 0.92)',
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 42,
    color: WEB_ATLAS.inkPrimary,
    fontSize: 15,
    fontWeight: '600',
    ...Platform.select({ web: { outlineStyle: 'none' } as object }),
  },
  clearBtn: {
    width: 26,
    height: 26,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  clearBtnText: {
    color: WEB_ATLAS.inkSecondary,
    fontSize: 17,
    lineHeight: 19,
    fontWeight: '700',
  },
  checkingHint: {
    color: WEB_ATLAS.goldInk,
    fontSize: 11.5,
    fontWeight: '700',
    paddingHorizontal: 6,
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontMono } }),
  },
  submitBtn: {
    minHeight: 46,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: WEB_ATLAS.brass,
    borderWidth: 1,
    borderColor: WEB_ATLAS.brassBright,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  submitBtnDisabled: {
    opacity: 0.45,
  },
  submitBtnText: {
    color: '#0b1220',
    fontSize: 14,
    fontWeight: '700',
  },
  skipBtn: {
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: WEB_ATLAS.surfaceFolio,
    borderWidth: 1,
    borderColor: WEB_ATLAS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  skipBtnText: {
    color: WEB_ATLAS.inkPrimary,
    fontSize: 12.5,
    fontWeight: '600',
  },
  byeBtn: {
    minHeight: 46,
    paddingHorizontal: 13,
    borderRadius: 12,
    backgroundColor: WEB_ATLAS.crimsonBg,
    borderWidth: 1,
    borderColor: WEB_ATLAS.crimsonBorder,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  byeBtnText: {
    color: WEB_ATLAS.crimsonInk,
    fontSize: 12.5,
    fontWeight: '700',
  },
});
