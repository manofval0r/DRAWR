import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { COLORS } from '../theme';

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
  disabled?: boolean;
  compact?: boolean;
}

export function DeskKeyboard({
  value,
  onChangeText,
  onSubmit,
  useSystemKeyboard,
  onToggleSystemKeyboard,
  disabled = false,
  compact = false,
}: DeskKeyboardProps) {
  const handleKey = (ch: string) => {
    if (disabled || value.length >= 28) return;
    void Haptics.selectionAsync();
    const formatted = value.length === 0 ? ch : ch.toLowerCase();
    onChangeText(value + formatted);
  };

  const handleSpace = () => {
    if (disabled || value.length === 0 || value.endsWith(' ')) return;
    void Haptics.selectionAsync();
    onChangeText(`${value} `);
  };

  const handleBackspace = () => {
    if (disabled || value.length === 0) return;
    void Haptics.selectionAsync();
    onChangeText(value.slice(0, -1));
  };

  const handleSubmit = () => {
    if (disabled) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onSubmit();
  };

  return (
    <View style={[styles.tray, compact && styles.trayCompact]}>
      <View style={styles.inputRow}>
        {useSystemKeyboard ? (
          <TextInput
            style={styles.systemInput}
            value={value}
            onChangeText={onChangeText}
            onSubmitEditing={handleSubmit}
            placeholder="Type your answer..."
            placeholderTextColor="#9eb5a6"
            autoCorrect={false}
            autoFocus
            editable={!disabled}
            returnKeyType="send"
          />
        ) : (
          <View style={styles.chalkField}>
            <Text style={styles.chalkValue} numberOfLines={1}>
              {value || (disabled ? 'Waiting for turn...' : 'Tap keys to draw...')}
            </Text>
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
          disabled={disabled}
          style={({ pressed }) => [
            styles.drawBtn,
            disabled && styles.drawBtnDisabled,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.drawBtnText}>DRAW!</Text>
        </Pressable>
      </View>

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
                  <Text style={styles.wideKeyText}>⌫</Text>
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
    backgroundColor: '#52341b',
    borderWidth: 2,
    borderColor: '#8c5e35',
    borderRadius: 16,
    padding: 8,
    gap: 6,
  },
  trayCompact: {
    padding: 6,
    gap: 4,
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
    justifyContent: 'center',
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
    fontSize: 15,
    fontWeight: '700',
  },
  chalkValue: {
    color: COLORS.chalkText,
    fontSize: 15,
    fontWeight: '700',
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
  drawBtnDisabled: {
    opacity: 0.45,
  },
  drawBtnText: {
    color: '#fff9ef',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  keysWrap: {
    gap: 4,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 4,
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
    height: 28,
  },
  wideKey: {
    flex: 1.5,
    backgroundColor: '#e9dec9',
  },
  keyText: {
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '800',
  },
  wideKeyText: {
    color: COLORS.ink,
    fontSize: 10.5,
    fontWeight: '800',
  },
  pressed: {
    transform: [{ scale: 0.95 }],
  },
});
