import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import type { AutocompleteSuggestion } from '@drawr/shared';
import { hapticImpact, hapticSelect } from '../haptics';
import { COLORS } from '../theme';
import { BackspaceIcon } from './UiIcons';

const ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
];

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
  compact?: boolean;
  /** Smart phonetic & prefix autocomplete suggestions shown once player types 3+ chars */
  suggestions?: AutocompleteSuggestion[];
  onSelectSuggestion?: (canonical: string) => void;
}

export function DeskKeyboard({
  value,
  onChangeText,
  onSubmit,
  useSystemKeyboard,
  onToggleSystemKeyboard,
  canSubmit,
  typingLocked = false,
  compact = false,
  suggestions = [],
  onSelectSuggestion,
}: DeskKeyboardProps) {
  const handleKey = (ch: string) => {
    if (typingLocked || value.length >= 28) return;
    hapticSelect();
    const formatted = value.length === 0 ? ch : ch.toLowerCase();
    onChangeText(value + formatted);
  };

  const handleSpace = () => {
    if (typingLocked || value.length === 0 || value.endsWith(' ')) return;
    hapticSelect();
    onChangeText(`${value} `);
  };

  const handleBackspace = () => {
    if (typingLocked || value.length === 0) return;
    hapticSelect();
    onChangeText(value.slice(0, -1));
  };

  const handleSubmit = () => {
    if (!canSubmit || typingLocked) {
      hapticSelect();
      return;
    }
    hapticImpact(Haptics.ImpactFeedbackStyle.Medium);
    onSubmit();
  };

  const handlePickSuggestion = (canonical: string) => {
    if (typingLocked) return;
    hapticSelect();
    if (onSelectSuggestion) {
      onSelectSuggestion(canonical);
    } else {
      onChangeText(canonical);
    }
  };

  return (
    <View style={[styles.tray, compact && styles.trayCompact, canSubmit && styles.trayMyTurn]}>
      <View style={styles.inputRow}>
        {useSystemKeyboard ? (
          <TextInput
            style={styles.systemInput}
            value={value}
            onChangeText={onChangeText}
            onSubmitEditing={handleSubmit}
            placeholder={canSubmit ? 'Type and tap DRAW!' : 'Pre-type your answer...'}
            placeholderTextColor="#9eb5a6"
            autoCorrect={false}
            editable={!typingLocked}
            returnKeyType={canSubmit ? 'send' : 'done'}
          />
        ) : (
          <View style={[styles.chalkField, canSubmit && styles.chalkFieldActive]}>
            <Text style={styles.chalkValue} numberOfLines={1}>
              {value || (canSubmit ? 'Your turn: type to draw!' : 'Pre-type early while waiting...')}
            </Text>
            {!canSubmit && value.length > 0 && (
              <Text style={styles.draftTag}>DRAFT</Text>
            )}
          </View>
        )}

        <Pressable
          onPress={onToggleSystemKeyboard}
          style={({ pressed }) => [styles.modeBtn, pressed && styles.pressed]}
        >
          <Text style={styles.modeBtnText}>{useSystemKeyboard ? 'Tray' : 'OS'}</Text>
        </Pressable>

        <Pressable
          onPress={handleSubmit}
          disabled={!canSubmit || typingLocked}
          style={({ pressed }) => [
            styles.drawBtn,
            (!canSubmit || typingLocked) && styles.drawBtnLocked,
            pressed && canSubmit && styles.pressed,
          ]}
        >
          <Text style={styles.drawBtnText}>{canSubmit ? 'DRAW!' : 'WAIT'}</Text>
        </Pressable>
      </View>

      {/* Live phonetic & prefix autocomplete strip */}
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
        <View style={styles.keysWrap}>
          {ROWS.map((row, rIdx) => (
            <View key={rIdx} style={styles.row}>
              {rIdx === 2 && (
                <Pressable
                  onPress={handleSpace}
                  style={({ pressed }) => [
                    styles.key,
                    styles.wideKey,
                    compact && styles.keyCompact,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.wideKeyText}>SPACE</Text>
                </Pressable>
              )}

              {row.map((k) => (
                <Pressable
                  key={k}
                  onPress={() => handleKey(k)}
                  style={({ pressed }) => [
                    styles.key,
                    compact && styles.keyCompact,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.keyText}>{k}</Text>
                </Pressable>
              ))}

              {rIdx === 2 && (
                <Pressable
                  onPress={handleBackspace}
                  style={({ pressed }) => [
                    styles.key,
                    styles.wideKey,
                    compact && styles.keyCompact,
                    pressed && styles.pressed,
                  ]}
                >
                  <BackspaceIcon size={16} color={COLORS.ink} />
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
    padding: 7,
    gap: 5,
  },
  trayCompact: {
    padding: 5,
    gap: 4,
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
    height: 36,
    backgroundColor: COLORS.chalkBg,
    borderWidth: 2,
    borderColor: '#7d532d',
    borderRadius: 9,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  chalkFieldActive: {
    borderColor: COLORS.brass,
  },
  systemInput: {
    flex: 1,
    height: 36,
    backgroundColor: COLORS.chalkBg,
    borderWidth: 2,
    borderColor: '#7d532d',
    borderRadius: 9,
    paddingHorizontal: 10,
    color: COLORS.chalkText,
    fontSize: 14.5,
    fontWeight: '700',
  },
  chalkValue: {
    flex: 1,
    color: COLORS.chalkText,
    fontSize: 14.5,
    fontWeight: '700',
  },
  draftTag: {
    fontSize: 9,
    fontWeight: '900',
    color: '#f4e6b4',
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 5,
  },
  modeBtn: {
    height: 36,
    paddingHorizontal: 9,
    borderRadius: 9,
    backgroundColor: '#e9dec9',
    borderWidth: 1.5,
    borderColor: '#c7b59a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.ink,
  },
  drawBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 9,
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
  drawBtnText: {
    color: '#fff9ef',
    fontSize: 12.5,
    fontWeight: '900',
    letterSpacing: 0.5,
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
    paddingHorizontal: 10,
    paddingVertical: 4,
    maxWidth: 190,
  },
  suggestText: {
    fontSize: 11.5,
    fontWeight: '900',
    color: COLORS.ink,
  },
  keysWrap: {
    gap: 4,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 3.5,
  },
  key: {
    flex: 1,
    height: 34,
    borderRadius: 7,
    backgroundColor: '#fbf6eb',
    borderWidth: 1,
    borderColor: '#d9cbb3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyCompact: {
    height: 27,
  },
  wideKey: {
    flex: 1.45,
    backgroundColor: '#e9dec9',
  },
  keyText: {
    color: COLORS.ink,
    fontSize: 12.5,
    fontWeight: '800',
  },
  wideKeyText: {
    color: COLORS.ink,
    fontSize: 10,
    fontWeight: '800',
  },
  pressed: {
    transform: [{ scale: 0.95 }],
  },
});
