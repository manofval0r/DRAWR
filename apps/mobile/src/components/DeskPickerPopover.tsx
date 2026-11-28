import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ImageSourcePropType,
} from 'react-native';
import { getQuestionsForCategories, type CategoryId } from '@deepcut/shared';
import Svg, { Path } from 'react-native-svg';
import { DESK_ART_MAP, type BaseDeskArtKey } from '../desk-composer';
import { CATEGORY_META, WEB_ATLAS } from '../theme';

const ALL_CATEGORIES = Object.keys(CATEGORY_META) as CategoryId[];

const DESK_THUMBS: Record<BaseDeskArtKey, ImageSourcePropType> = {
  countries: require('../../assets/desks/countries.jpg') as ImageSourcePropType,
  korea: require('../../assets/desks/korea.jpg') as ImageSourcePropType,
  movies: require('../../assets/desks/movies.jpg') as ImageSourcePropType,
  sports: require('../../assets/desks/sports.jpg') as ImageSourcePropType,
  music: require('../../assets/desks/music.jpg') as ImageSourcePropType,
  famous_people: require('../../assets/desks/famous_people.jpg') as ImageSourcePropType,
  superheroes: require('../../assets/desks/superheroes.jpg') as ImageSourcePropType,
  grand: require('../../assets/desks/grand_desk.jpg') as ImageSourcePropType,
};

function getThumbForCategory(cat: CategoryId | 'grand'): ImageSourcePropType {
  const mapped = DESK_ART_MAP[cat] ?? DESK_ART_MAP.grand;
  return DESK_THUMBS[mapped.artKey];
}

export interface DeskPickerPopoverProps {
  /** Currently active category for the round (used for the trigger thumbnail & primary label) */
  activeCategory: CategoryId;
  /** Currently selected categories (supports selecting 1 or more categories!) */
  selectedCategories: CategoryId[];
  /** Toggle a category in/out of the active pool */
  onToggleCategory: (cat: CategoryId) => void;
  /** Replace the full selection (e.g., Select All 14 or reset to 1) */
  onSetCategories: (cats: CategoryId[]) => void;
  /** True when viewer cannot edit room categories (e.g. non-host multiplayer guest) */
  readOnly?: boolean;
}

/**
 * Custom Nocturnal Celestial Desk Picker Popover.
 * Replaces native OS <select> with a brass-and-midnight popover featuring painted
 * school desk thumbnails and multi-category selection (1..14 desks).
 */
export function DeskPickerPopover({
  activeCategory,
  selectedCategories,
  onToggleCategory,
  onSetCategories,
  readOnly = false,
}: DeskPickerPopoverProps) {
  const { width: winW, height: winH } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<{ top: number; left: number }>({ top: 52, left: 16 });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const triggerRef = useRef<any>(null);

  const packCounts = useMemo(() => {
    const counts = {} as Record<CategoryId, number>;
    for (const cat of ALL_CATEGORIES) {
      counts[cat] = getQuestionsForCategories([cat]).length;
    }
    return counts;
  }, []);

  useEffect(() => {
    if (!open || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const openMenu = () => {
    const node = triggerRef.current as
      | { measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void }
      | null;
    if (node && typeof node.measureInWindow === 'function') {
      node.measureInWindow((x: number, y: number, _w: number, h: number) => {
        const safeLeft = Math.max(10, Math.min(x, winW - 292));
        const safeTop = Math.max(10, Math.min(y + h + 6, winH - 220));
        setAnchor({ top: safeTop, left: safeLeft });
        setOpen(true);
      });
    } else {
      setOpen(true);
    }
  };

  const count = selectedCategories.length;
  const triggerThumb = count >= ALL_CATEGORIES.length ? DESK_THUMBS.grand : getThumbForCategory(activeCategory);
  const triggerLabel =
    count >= ALL_CATEGORIES.length
      ? `All ${ALL_CATEGORIES.length} Desks`
      : count === 1
        ? CATEGORY_META[selectedCategories[0] ?? activeCategory].label
        : `${CATEGORY_META[activeCategory].label} +${count - 1}`;

  return (
    <>
      <View ref={triggerRef} collapsable={false}>
        <Pressable
          onPress={() => (open ? setOpen(false) : openMenu())}
          style={({ pressed }) => [
            styles.trigger,
            open && styles.triggerOpen,
            pressed && styles.pressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={`Category desks: ${triggerLabel}`}
          accessibilityState={{ expanded: open }}
        >
          <Image source={triggerThumb} style={styles.triggerThumb} resizeMode="cover" />
          <Text style={styles.triggerLabel} numberOfLines={1}>
            {triggerLabel}
          </Text>
          <View style={open ? styles.chevRotated : undefined}>
            <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
              <Path d="M6 9l6 6 6-6" stroke={WEB_ATLAS.brass} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </View>
        </Pressable>
      </View>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
          <View
            style={[
              styles.popover,
              {
                top: anchor.top,
                left: anchor.left,
                maxHeight: Math.max(240, Math.min(460, winH - anchor.top - 18)),
              },
            ]}
          >
            <View style={styles.popoverHeader}>
              <View>
                <Text style={styles.popoverTitle}>
                  Category Desks ({count}/{ALL_CATEGORIES.length})
                </Text>
                <Text style={styles.popoverSub}>
                  {readOnly ? 'Active categories in this Circle' : 'Pick 1 or more desks to mix'}
                </Text>
              </View>
              {!readOnly && (
                <View style={styles.quickActions}>
                  <Pressable
                    onPress={() =>
                      onSetCategories(
                        count >= ALL_CATEGORIES.length ? [activeCategory] : [...ALL_CATEGORIES],
                      )
                    }
                    style={({ pressed }) => [styles.quickBtn, pressed && styles.pressed]}
                  >
                    <Text style={styles.quickBtnText}>
                      {count >= ALL_CATEGORIES.length ? 'Only 1' : 'All 14'}
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>

            <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
              {ALL_CATEGORIES.map((cat) => {
                const isSelected = selectedCategories.includes(cat);
                const isCurrent = cat === activeCategory;
                return (
                  <Pressable
                    key={cat}
                    disabled={readOnly}
                    onPress={() => onToggleCategory(cat)}
                    style={({ pressed }) => [
                      styles.optRow,
                      isSelected && styles.optRowActive,
                      pressed && !readOnly && styles.pressed,
                    ]}
                  >
                    <Image
                      source={getThumbForCategory(cat)}
                      style={styles.optThumb}
                      resizeMode="cover"
                    />
                    <View style={styles.optMeta}>
                      <Text
                        style={[styles.optLabel, isSelected && styles.optLabelActive]}
                        numberOfLines={1}
                      >
                        {CATEGORY_META[cat].label}
                        {isCurrent ? ' · Now' : ''}
                      </Text>
                      <Text style={styles.optSub}>{packCounts[cat]} decks</Text>
                    </View>
                    <View style={[styles.checkBox, isSelected && styles.checkBoxActive]}>
                      {isSelected && (
                        <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                          <Path
                            d="M20 6L9 17l-5-5"
                            stroke="#0b1220"
                            strokeWidth={3}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </Svg>
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.98 }],
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 34,
    paddingLeft: 5,
    paddingRight: 10,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: WEB_ATLAS.brassBorder,
    backgroundColor: WEB_ATLAS.surfaceFolio,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  triggerOpen: {
    borderColor: WEB_ATLAS.brassBright,
    backgroundColor: WEB_ATLAS.goldBg,
  },
  triggerThumb: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: WEB_ATLAS.brassBorder,
  },
  triggerLabel: {
    color: WEB_ATLAS.inkPrimary,
    fontSize: 12,
    fontWeight: '700',
    maxWidth: 140,
  },
  chevRotated: {
    transform: [{ rotate: '180deg' }],
  },
  modalRoot: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  popover: {
    position: 'absolute',
    width: 280,
    borderRadius: 15,
    backgroundColor: 'rgba(10, 19, 36, 0.98)',
    borderWidth: 1.2,
    borderColor: WEB_ATLAS.brass,
    padding: 8,
    shadowColor: '#000',
    shadowOpacity: 0.55,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
    elevation: 16,
    ...Platform.select({
      web: { backdropFilter: 'blur(16px)' } as object,
    }),
  },
  popoverHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 6,
    paddingBottom: 8,
    marginBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: WEB_ATLAS.hairline,
  },
  popoverTitle: {
    color: WEB_ATLAS.inkPrimary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  popoverSub: {
    color: WEB_ATLAS.inkSecondary,
    fontSize: 11,
  },
  quickActions: {
    flexDirection: 'row',
    gap: 4,
  },
  quickBtn: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: WEB_ATLAS.brassBorder,
    backgroundColor: WEB_ATLAS.surfaceSubtle,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  quickBtnText: {
    color: WEB_ATLAS.goldInk,
    fontSize: 11,
    fontWeight: '700',
  },
  list: {
    maxHeight: 380,
  },
  optRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'transparent',
    marginBottom: 2,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  optRowActive: {
    backgroundColor: WEB_ATLAS.goldBg,
    borderColor: WEB_ATLAS.goldBorder,
  },
  optThumb: {
    width: 28,
    height: 28,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: WEB_ATLAS.brassBorder,
  },
  optMeta: {
    flex: 1,
    minWidth: 0,
  },
  optLabel: {
    color: WEB_ATLAS.inkPrimary,
    fontSize: 12.5,
    fontWeight: '600',
  },
  optLabelActive: {
    color: WEB_ATLAS.goldInk,
    fontWeight: '700',
  },
  optSub: {
    color: WEB_ATLAS.inkSecondary,
    fontSize: 11,
  },
  checkBox: {
    width: 19,
    height: 19,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: WEB_ATLAS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  checkBoxActive: {
    backgroundColor: WEB_ATLAS.brassBright,
    borderColor: WEB_ATLAS.brassBright,
  },
});
