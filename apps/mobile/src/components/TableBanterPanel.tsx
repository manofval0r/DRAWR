import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import type { ReactionId } from '@deepcut/shared';
import Svg, { Path } from 'react-native-svg';
import { WEB_ATLAS } from '../theme';

export interface BanterMessage {
  id: string;
  author: string;
  text: string;
  tone?: 'default' | 'me' | 'bot';
}

const QUICK_QUIPS = ['Too slow!', 'Deep cut!', 'Clock is cooked'] as const;
const QUICK_REACTIONS: ReadonlyArray<{ id: ReactionId; label: string }> = [
  { id: 'clap', label: 'Bravo' },
  { id: 'spark', label: 'Sharp' },
  { id: 'respect', label: 'Crown' },
];

export interface TableBanterPanelProps {
  title?: string;
  messages: BanterMessage[];
  onSendMessage: (text: string) => void;
  onTriggerReaction?: (id: ReactionId, label: string) => void;
  /** Desktop wide open state (default true on >=1160px) */
  open: boolean;
  onClose: () => void;
}

/**
 * Responsive Table Banter quick-chat panel:
 * - Wide web (>=1160px): vertically centered on the middle-right of the playing deck,
 *   gently shifting the circle left so nothing overlaps; toggleable from the top-right Chat button.
 * - Compact laptops & mobile (<1160px): slides cleanly in as a dismissible right-side drawer
 *   triggered by the top-right Chat button (never pushed below the answer input bar).
 */
export function TableBanterPanel({
  title = 'Table Banter',
  messages,
  onSendMessage,
  onTriggerReaction,
  open,
  onClose,
}: TableBanterPanelProps) {
  const { width } = useWindowDimensions();
  const isWideDocked = width >= 1160;
  const [draft, setDraft] = useState('');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const scrollRef = useRef<any>(null);

  useEffect(() => {
    const t = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 40);
    return () => clearTimeout(t);
  }, [messages.length, open]);

  useEffect(() => {
    if (!open || isWideDocked || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, isWideDocked, onClose]);

  if (!open) return null;

  const submitDraft = () => {
    const clean = draft.trim().slice(0, 60);
    if (!clean) return;
    onSendMessage(clean);
    setDraft('');
  };

  const panelBody = (
    <View style={[styles.panel, !isWideDocked && styles.panelDrawer]}>
      <View style={styles.head}>
        <Text style={styles.title}>{title.toUpperCase()}</Text>
        <View style={styles.headRight}>
          <Text style={styles.countText}>{messages.length} notes</Text>
          <Pressable
            onPress={onClose}
            style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Dismiss chat"
          >
            <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
              <Path d="M18 6L6 18M6 6l12 12" stroke={WEB_ATLAS.inkSecondary} strokeWidth={2.2} strokeLinecap="round" />
            </Svg>
          </Pressable>
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.feed}
        contentContainerStyle={styles.feedContent}
        showsVerticalScrollIndicator={false}
      >
        {messages.map((m) => (
          <Text key={m.id} style={styles.msgLine}>
            <Text
              style={[
                styles.msgAuthor,
                m.tone === 'me' && styles.msgAuthorMe,
                m.tone === 'bot' && styles.msgAuthorBot,
              ]}
            >
              {m.author}:{' '}
            </Text>
            {m.text}
          </Text>
        ))}
      </ScrollView>

      <View style={styles.quipsWrap}>
        {QUICK_QUIPS.map((q) => (
          <Pressable
            key={q}
            onPress={() => onSendMessage(q)}
            style={({ pressed }) => [styles.quipBtn, pressed && styles.pressed]}
          >
            <Text style={styles.quipText}>{q}</Text>
          </Pressable>
        ))}
        {onTriggerReaction &&
          QUICK_REACTIONS.map((r) => (
            <Pressable
              key={r.id}
              onPress={() => onTriggerReaction(r.id, `${r.label}!`)}
              style={({ pressed }) => [styles.quipBtn, styles.quipReaction, pressed && styles.pressed]}
            >
              <Text style={styles.quipText}>{r.label}</Text>
            </Pressable>
          ))}
      </View>

      <View style={styles.formRow}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={submitDraft}
          placeholder="Quick witty remark..."
          placeholderTextColor={WEB_ATLAS.inkMuted}
          maxLength={60}
          returnKeyType="send"
          style={styles.input}
        />
        <Pressable
          onPress={submitDraft}
          style={({ pressed }) => [styles.sendBtn, pressed && styles.pressed]}
        >
          <Text style={styles.sendText}>Send</Text>
        </Pressable>
      </View>
    </View>
  );

  if (isWideDocked) {
    return <View style={styles.wideRailAnchor}>{panelBody}</View>;
  }

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.drawerRoot}>
        <Pressable style={styles.drawerScrim} onPress={onClose} />
        <View style={styles.drawerContainer}>{panelBody}</View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.97 }],
  },
  wideRailAnchor: {
    width: 248,
    alignSelf: 'center',
    flexShrink: 0,
    zIndex: 20,
  },
  drawerRoot: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  drawerScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(4, 8, 18, 0.56)',
  },
  drawerContainer: {
    zIndex: 10,
    width: 300,
    maxWidth: '88%',
    height: '100%',
    padding: 12,
    justifyContent: 'center',
  },
  panel: {
    height: 368,
    maxHeight: '100%',
    borderRadius: 16,
    backgroundColor: WEB_ATLAS.surfaceFolio,
    borderWidth: 1,
    borderColor: WEB_ATLAS.brassBorder,
    padding: 12,
    gap: 8,
    shadowColor: '#000',
    shadowOpacity: 0.42,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    ...Platform.select({
      web: { backdropFilter: 'blur(16px)' } as object,
    }),
  },
  panelDrawer: {
    height: '100%',
    maxHeight: 540,
    backgroundColor: 'rgba(10, 18, 34, 0.98)',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 7,
    borderBottomWidth: 1,
    borderBottomColor: WEB_ATLAS.hairline,
  },
  title: {
    color: WEB_ATLAS.brassBright,
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 1.4,
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontDisplay } }),
  },
  headRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  countText: {
    color: WEB_ATLAS.inkSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  closeBtn: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: WEB_ATLAS.hairline,
    backgroundColor: WEB_ATLAS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  feed: {
    flex: 1,
    minHeight: 0,
  },
  feedContent: {
    gap: 6,
    paddingRight: 2,
  },
  msgLine: {
    color: WEB_ATLAS.inkPrimary,
    fontSize: 12,
    lineHeight: 17,
  },
  msgAuthor: {
    color: WEB_ATLAS.goldInk,
    fontWeight: '700',
  },
  msgAuthorMe: {
    color: WEB_ATLAS.emeraldInk,
  },
  msgAuthorBot: {
    color: WEB_ATLAS.crimsonInk,
  },
  quipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: WEB_ATLAS.hairline,
  },
  quipBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: WEB_ATLAS.hairline,
    backgroundColor: WEB_ATLAS.surfaceSubtle,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  quipReaction: {
    borderColor: WEB_ATLAS.brassBorder,
  },
  quipText: {
    color: WEB_ATLAS.inkSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  formRow: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 34,
    paddingHorizontal: 10,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: WEB_ATLAS.hairline,
    backgroundColor: 'rgba(6, 12, 24, 0.72)',
    color: WEB_ATLAS.inkPrimary,
    fontSize: 12,
  },
  sendBtn: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 9,
    backgroundColor: WEB_ATLAS.brass,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  sendText: {
    color: '#0b1220',
    fontSize: 12,
    fontWeight: '700',
  },
});
