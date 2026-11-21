import React, { useMemo } from 'react';
import { Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import type { CategoryId } from '@deepcut/shared';
import {
  DESK_ART_MAP,
  resolveDeskComposition,
  TOTAL_CATEGORY_COUNT,
  type BaseDeskArtKey,
} from '../desk-composer';
import { CATEGORY_META, COLORS } from '../theme';

const BASE_DESK_IMAGES: Record<BaseDeskArtKey, ImageSourcePropType> = {
  countries: require('../../assets/desks/countries.jpg') as ImageSourcePropType,
  korea: require('../../assets/desks/korea.jpg') as ImageSourcePropType,
  movies: require('../../assets/desks/movies.jpg') as ImageSourcePropType,
  sports: require('../../assets/desks/sports.jpg') as ImageSourcePropType,
  music: require('../../assets/desks/music.jpg') as ImageSourcePropType,
  famous_people: require('../../assets/desks/famous_people.jpg') as ImageSourcePropType,
  superheroes: require('../../assets/desks/superheroes.jpg') as ImageSourcePropType,
  grand: require('../../assets/desks/grand_desk.jpg') as ImageSourcePropType,
};

function getDeskImage(cat: CategoryId | 'grand'): ImageSourcePropType {
  const mapped = DESK_ART_MAP[cat] ?? DESK_ART_MAP.grand;
  return BASE_DESK_IMAGES[mapped.artKey];
}

function getDeskTint(cat: CategoryId | 'grand'): string | undefined {
  return DESK_ART_MAP[cat]?.tint;
}

interface CategoryBoardArtProps {
  activeCategory: CategoryId;
  categories: CategoryId[];
  showStickers?: boolean;
}

/**
 * High-Definition Custom Category Desk Renderer:
 * - Single category: pure full-bleed HD tabletop artwork for that category
 * - 2 categories (e.g. Korea + Countries): 50/50 split desk fusing both real HD halves
 * - 3 categories: top-half spotlight HD desk + 2 bottom HD corner quadrants + pinned parchment center
 * - 4 to 6 categories: 4-corner mosaic collage of real HD desks + pinned parchment play mat
 * - All 7 categories: falls back cleanly to the upgraded Grand Playing Desk
 */
export function CategoryBoardArt({
  activeCategory,
  categories,
  showStickers = true,
}: CategoryBoardArtProps) {
  const comp = useMemo(
    () => resolveDeskComposition(categories, activeCategory),
    [categories, activeCategory],
  );

  const leftStickers = categories.slice(0, Math.ceil(Math.min(categories.length, 6) / 2));
  const rightStickers = categories.slice(
    Math.ceil(Math.min(categories.length, 6) / 2),
    Math.min(categories.length, 6),
  );

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* MODE 1: All 14 Categories -> Upgraded Grand Playing Desk */}
      {comp.mode === 'grand_fallback' && (
        <Image
          source={getDeskImage('grand')}
          resizeMode="cover"
          style={styles.fullImage}
        />
      )}

      {/* MODE 2: Pure Single High-Def Category Desk */}
      {comp.mode === 'single' && comp.slots[0] && (
        <View style={StyleSheet.absoluteFill}>
          <Image
            source={getDeskImage(comp.slots[0])}
            resizeMode="cover"
            style={styles.fullImage}
          />
          {getDeskTint(comp.slots[0]) && (
            <View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: getDeskTint(comp.slots[0]) },
              ]}
            />
          )}
        </View>
      )}

      {/* MODE 3: 2-Category Split Blend (e.g. Korea x Countries) */}
      {comp.mode === 'split_pair' && comp.slots[0] && comp.slots[1] && (
        <View style={StyleSheet.absoluteFill}>
          {/* Left half displays true left side of Desk A */}
          <View
            style={[
              styles.splitLeftClip,
              { opacity: comp.slots[0] === comp.activeCategory ? 1 : 0.88 },
            ]}
          >
            <Image
              source={getDeskImage(comp.slots[0])}
              resizeMode="cover"
              style={styles.splitLeftImage}
            />
            {getDeskTint(comp.slots[0]) && (
              <View
                style={[
                  StyleSheet.absoluteFill,
                  { backgroundColor: getDeskTint(comp.slots[0]) },
                ]}
              />
            )}
          </View>
          {/* Right half displays true right side of Desk B */}
          <View
            style={[
              styles.splitRightClip,
              { opacity: comp.slots[1] === comp.activeCategory ? 1 : 0.88 },
            ]}
          >
            <Image
              source={getDeskImage(comp.slots[1])}
              resizeMode="cover"
              style={styles.splitRightImage}
            />
            {getDeskTint(comp.slots[1]) && (
              <View
                style={[
                  StyleSheet.absoluteFill,
                  { backgroundColor: getDeskTint(comp.slots[1]) },
                ]}
              />
            )}
          </View>
          {/* Subtle tactile masking-tape seam between the two fused desks */}
          <View style={styles.splitSeam} />
          <View style={styles.splitCenterGlow} />
        </View>
      )}

      {/* MODE 4: 3-Category Collage (Spotlight Top Half + 2 Bottom HD Corners + Pinned Parchment Mat) */}
      {comp.mode === 'trio_collage' && comp.slots.length === 3 && (
        <View style={StyleSheet.absoluteFill}>
          <View style={styles.trioTopClip}>
            <Image
              source={getDeskImage(comp.slots[0]!)}
              resizeMode="cover"
              style={styles.trioTopImage}
            />
            {getDeskTint(comp.slots[0]!) && (
              <View
                style={[
                  StyleSheet.absoluteFill,
                  { backgroundColor: getDeskTint(comp.slots[0]!) },
                ]}
              />
            )}
          </View>
          <View style={styles.quadBLClip}>
            <Image
              source={getDeskImage(comp.slots[1]!)}
              resizeMode="cover"
              style={styles.quadBLImage}
            />
            {getDeskTint(comp.slots[1]!) && (
              <View
                style={[
                  StyleSheet.absoluteFill,
                  { backgroundColor: getDeskTint(comp.slots[1]!) },
                ]}
              />
            )}
          </View>
          <View style={styles.quadBRClip}>
            <Image
              source={getDeskImage(comp.slots[2]!)}
              resizeMode="cover"
              style={styles.quadBRImage}
            />
            {getDeskTint(comp.slots[2]!) && (
              <View
                style={[
                  StyleSheet.absoluteFill,
                  { backgroundColor: getDeskTint(comp.slots[2]!) },
                ]}
              />
            )}
          </View>
          <View style={styles.seamHoriz} />
          <View style={styles.seamVertBottom} />
          {/* Clean Pinned Center Parchment Play Mat */}
          <View style={styles.pinnedMat}>
            <View style={[styles.brassPin, styles.pinTL]} />
            <View style={[styles.brassPin, styles.pinTR]} />
            <View style={[styles.brassPin, styles.pinBL]} />
            <View style={[styles.brassPin, styles.pinBR]} />
          </View>
        </View>
      )}

      {/* MODE 5: 4+ Category Mosaic Collage (4 Real HD Corner Desks + Pinned Parchment Mat) */}
      {comp.mode === 'quad_collage' && comp.slots.length === 4 && (
        <View style={StyleSheet.absoluteFill}>
          <View style={styles.quadTLClip}>
            <Image
              source={getDeskImage(comp.slots[0]!)}
              resizeMode="cover"
              style={styles.quadTLImage}
            />
            {getDeskTint(comp.slots[0]!) && (
              <View
                style={[
                  StyleSheet.absoluteFill,
                  { backgroundColor: getDeskTint(comp.slots[0]!) },
                ]}
              />
            )}
          </View>
          <View style={styles.quadTRClip}>
            <Image
              source={getDeskImage(comp.slots[1]!)}
              resizeMode="cover"
              style={styles.quadTRImage}
            />
            {getDeskTint(comp.slots[1]!) && (
              <View
                style={[
                  StyleSheet.absoluteFill,
                  { backgroundColor: getDeskTint(comp.slots[1]!) },
                ]}
              />
            )}
          </View>
          <View style={styles.quadBLClip}>
            <Image
              source={getDeskImage(comp.slots[2]!)}
              resizeMode="cover"
              style={styles.quadBLImage}
            />
            {getDeskTint(comp.slots[2]!) && (
              <View
                style={[
                  StyleSheet.absoluteFill,
                  { backgroundColor: getDeskTint(comp.slots[2]!) },
                ]}
              />
            )}
          </View>
          <View style={styles.quadBRClip}>
            <Image
              source={getDeskImage(comp.slots[3]!)}
              resizeMode="cover"
              style={styles.quadBRImage}
            />
            {getDeskTint(comp.slots[3]!) && (
              <View
                style={[
                  StyleSheet.absoluteFill,
                  { backgroundColor: getDeskTint(comp.slots[3]!) },
                ]}
              />
            )}
          </View>
          <View style={styles.seamHoriz} />
          <View style={styles.seamVertFull} />
          {/* Clean Pinned Center Parchment Play Mat so Clock & Avatars Pop */}
          <View style={styles.pinnedMat}>
            <View style={[styles.brassPin, styles.pinTL]} />
            <View style={[styles.brassPin, styles.pinTR]} />
            <View style={[styles.brassPin, styles.pinBL]} />
            <View style={[styles.brassPin, styles.pinBR]} />
          </View>
        </View>
      )}

      {/* Soft center contrast scrim so brass clock & player glyphs always read cleanly */}
      <View style={styles.readabilityVeil} />

      {/* Category Corner Stickers */}
      {showStickers && (
        <View style={styles.stickerRow}>
          {comp.mode === 'grand_fallback' ? (
            <View style={[styles.sticker, styles.grandSticker]}>
              <Text style={styles.grandStickerText}>
                All {TOTAL_CATEGORY_COUNT} · {CATEGORY_META[activeCategory].label}
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.stickerCorner}>
                {leftStickers.map((cat, idx) => {
                  const meta = CATEGORY_META[cat];
                  const tilt = idx % 2 === 0 ? '-4deg' : '3deg';
                  const isActive = cat === activeCategory;
                  return (
                    <View
                      key={cat}
                      style={[
                        styles.sticker,
                        {
                          backgroundColor: meta.tint,
                          transform: [{ rotate: tilt }],
                          borderColor: isActive ? COLORS.ink : '#ffffff',
                        },
                      ]}
                    >
                      <Text style={styles.stickerText}>{meta.label}</Text>
                    </View>
                  );
                })}
              </View>
              <View style={[styles.stickerCorner, { justifyContent: 'flex-end' }]}>
                {rightStickers.map((cat, idx) => {
                  const meta = CATEGORY_META[cat];
                  const tilt = idx % 2 === 0 ? '4deg' : '-3deg';
                  const isActive = cat === activeCategory;
                  return (
                    <View
                      key={cat}
                      style={[
                        styles.sticker,
                        {
                          backgroundColor: meta.tint,
                          transform: [{ rotate: tilt }],
                          borderColor: isActive ? COLORS.ink : '#ffffff',
                        },
                      ]}
                    >
                      <Text style={styles.stickerText}>{meta.label}</Text>
                    </View>
                  );
                })}
              </View>
            </>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fullImage: {
    width: '100%',
    height: '100%',
  },
  // 2-category 50/50 split desk
  splitLeftClip: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: '50%',
    overflow: 'hidden',
  },
  splitLeftImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '200%',
    height: '100%',
  },
  splitRightClip: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: '50%',
    overflow: 'hidden',
  },
  splitRightImage: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: '200%',
    height: '100%',
  },
  splitSeam: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '50%',
    marginLeft: -2,
    width: 4,
    backgroundColor: 'rgba(246, 239, 225, 0.72)',
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(138, 91, 50, 0.32)',
  },
  splitCenterGlow: {
    position: 'absolute',
    top: '18%',
    bottom: '18%',
    left: '16%',
    right: '16%',
    borderRadius: 24,
    backgroundColor: 'rgba(250, 245, 235, 0.32)',
  },
  // 3-category top half
  trioTopClip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '50%',
    overflow: 'hidden',
  },
  trioTopImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '200%',
  },
  // 4-category quadrant clips
  quadTLClip: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '50%',
    height: '50%',
    overflow: 'hidden',
  },
  quadTLImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '200%',
    height: '200%',
  },
  quadTRClip: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: '50%',
    height: '50%',
    overflow: 'hidden',
  },
  quadTRImage: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: '200%',
    height: '200%',
  },
  quadBLClip: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: '50%',
    height: '50%',
    overflow: 'hidden',
  },
  quadBLImage: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: '200%',
    height: '200%',
  },
  quadBRClip: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: '50%',
    height: '50%',
    overflow: 'hidden',
  },
  quadBRImage: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: '200%',
    height: '200%',
  },
  seamHoriz: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    marginTop: -1.5,
    height: 3,
    backgroundColor: 'rgba(246, 239, 225, 0.78)',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(90, 54, 25, 0.25)',
  },
  seamVertFull: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '50%',
    marginLeft: -1.5,
    width: 3,
    backgroundColor: 'rgba(246, 239, 225, 0.78)',
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(90, 54, 25, 0.25)',
  },
  seamVertBottom: {
    position: 'absolute',
    top: '50%',
    bottom: 0,
    left: '50%',
    marginLeft: -1.5,
    width: 3,
    backgroundColor: 'rgba(246, 239, 225, 0.78)',
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(90, 54, 25, 0.25)',
  },
  pinnedMat: {
    position: 'absolute',
    top: '15%',
    bottom: '15%',
    left: '14%',
    right: '14%',
    backgroundColor: 'rgba(250, 245, 234, 0.84)',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(138, 91, 50, 0.34)',
    shadowColor: '#2c1808',
    shadowOpacity: 0.16,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  brassPin: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 99,
    backgroundColor: COLORS.brass,
    borderWidth: 1.3,
    borderColor: COLORS.ink,
  },
  pinTL: { top: 7, left: 7 },
  pinTR: { top: 7, right: 7 },
  pinBL: { bottom: 7, left: 7 },
  pinBR: { bottom: 7, right: 7 },
  readabilityVeil: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(255, 252, 245, 0.1)',
  },
  stickerRow: {
    position: 'absolute',
    bottom: 8,
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: 100,
  },
  stickerCorner: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    maxWidth: '35%',
  },
  sticker: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1.8,
    shadowColor: '#22303e',
    shadowOpacity: 0.18,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  stickerText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.ink,
    letterSpacing: 0.2,
  },
  grandSticker: {
    backgroundColor: 'rgba(34, 59, 49, 0.92)',
    borderColor: COLORS.brass,
  },
  grandStickerText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#f4e6b4',
    letterSpacing: 0.3,
  },
});
