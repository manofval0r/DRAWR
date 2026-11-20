import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Polygon, Rect } from 'react-native-svg';
import type { CategoryId } from '@deepcut/shared';
import { CATEGORY_META, COLORS } from '../theme';

interface CategoryBoardArtProps {
  activeCategory: CategoryId;
  categories: CategoryId[];
  showStickers?: boolean;
}

export function CategoryBoardArt({
  activeCategory,
  categories,
  showStickers = true,
}: CategoryBoardArtProps) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 680 540" preserveAspectRatio="xMidYMid slice">
        {activeCategory === 'countries' && (
          <G opacity={0.24} stroke="#4e718c" fill="none">
            <Path d="M-20 110 Q120 40 260 120 T540 90 T720 150" strokeWidth={1.8} />
            <Path d="M-20 144 Q140 74 280 154 T560 124 T720 184" strokeWidth={1.2} />
            <Path d="M-20 420 Q160 350 320 430 T640 390" strokeWidth={1.8} />
            <Circle cx={585} cy={435} r={54} strokeWidth={1.6} strokeDasharray="4 3" />
            <Polygon
              points="585,378 593,428 642,435 593,442 585,492 577,442 528,435 577,428"
              fill="#c7b28e"
              opacity={0.5}
            />
            <Circle cx={95} cy={120} r={40} strokeWidth={1.6} />
            <Circle cx={95} cy={120} r={32} strokeWidth={1} strokeDasharray="3 2" />
          </G>
        )}

        {activeCategory === 'sports' && (
          <G opacity={0.2} stroke="#b86b2b" fill="none">
            <Rect x={26} y={26} width={628} height={488} rx={14} strokeWidth={2.5} />
            <Line x1={340} y1={26} x2={340} y2={514} strokeWidth={2} />
            <Circle cx={340} cy={270} r={190} strokeWidth={2} />
            <Path d="M26 165 A105 105 0 0 1 26 375" strokeWidth={2} />
            <Path d="M654 165 A105 105 0 0 0 654 375" strokeWidth={2} />
            <Path d="M88 92 L106 110 M106 92 L88 110" strokeWidth={2.2} />
            <Path d="M116 108 Q154 90 176 124" strokeWidth={1.8} strokeDasharray="4 3" />
          </G>
        )}

        {activeCategory === 'movies' && (
          <G opacity={0.2} fill="#3a4554">
            <Rect x={0} y={0} width={680} height={24} />
            <Rect x={0} y={516} width={680} height={24} />
            {[30, 80, 130, 180, 230, 280, 330, 380, 430, 480, 530, 580, 630].map((x) => (
              <G key={x} fill="#f6efe1">
                <Rect x={x} y={6} width={22} height={12} rx={2} />
                <Rect x={x} y={522} width={22} height={12} rx={2} />
              </G>
            ))}
            <Polygon points="0,0 260,540 120,540" fill="#e5b84b" opacity={0.42} />
            <Polygon points="680,0 420,540 560,540" fill="#e5b84b" opacity={0.42} />
          </G>
        )}

        {activeCategory === 'music' && (
          <G opacity={0.2} stroke="#2f7a44" fill="none">
            <Circle cx={340} cy={270} r={225} strokeWidth={1.6} />
            <Circle cx={340} cy={270} r={198} strokeWidth={1.3} />
            <Circle cx={340} cy={270} r={172} strokeWidth={1.3} />
            <Path d="M30 462 Q170 422 340 462 T650 462" strokeWidth={2} />
            <Path d="M30 478 Q170 438 340 478 T650 478" strokeWidth={1.4} />
            <Path d="M30 494 Q170 454 340 494 T650 494" strokeWidth={1.1} />
          </G>
        )}

        {activeCategory === 'superheroes' && (
          <G opacity={0.18} stroke="#c53a27" fill="none">
            <Line x1={340} y1={270} x2={0} y2={0} strokeWidth={1.5} />
            <Line x1={340} y1={270} x2={680} y2={0} strokeWidth={1.5} />
            <Line x1={340} y1={270} x2={0} y2={540} strokeWidth={1.5} />
            <Line x1={340} y1={270} x2={680} y2={540} strokeWidth={1.5} />
            <Line x1={340} y1={270} x2={340} y2={0} strokeWidth={1.2} />
            <Line x1={340} y1={270} x2={340} y2={540} strokeWidth={1.2} />
            <Polygon
              points="595,405 612,432 642,428 622,452 636,482 606,468 584,488 588,456 562,440 590,432"
              fill="#f2c43d"
              stroke="#22303e"
              strokeWidth={1.5}
            />
          </G>
        )}

        {activeCategory === 'famous_people' && (
          <G opacity={0.2} stroke="#8a5b32" fill="none">
            <Rect x={36} y={368} width={82} height={98} rx={4} strokeWidth={2} />
            <Rect x={45} y={377} width={64} height={60} strokeWidth={1.2} />
            <Rect x={556} y={42} width={82} height={98} rx={4} strokeWidth={2} />
            <Rect x={565} y={51} width={64} height={60} strokeWidth={1.2} />
            <Circle cx={340} cy={270} r={195} strokeWidth={1.4} strokeDasharray="6 6" />
          </G>
        )}

        {activeCategory === 'korea' && (
          <G opacity={0.24} fill="none">
            {/* Traditional curved hanok tiled roof eaves at top corners */}
            <Path
              d="M16 118 Q110 92 214 54 L224 72 Q122 108 26 132 Z"
              fill="#b83244"
              opacity={0.35}
              stroke="#22303e"
              strokeWidth={1.5}
            />
            <Path
              d="M664 118 Q570 92 466 54 L456 72 Q558 108 654 132 Z"
              fill="#2a5b8c"
              opacity={0.35}
              stroke="#22303e"
              strokeWidth={1.5}
            />
            {/* Subtle taegeuk dual-wave medallion */}
            <Circle cx={586} cy={436} r={46} stroke="#b83244" strokeWidth={1.8} />
            <Path
              d="M540 436 A23 23 0 0 1 586 436 A23 23 0 0 0 632 436"
              stroke="#2a5b8c"
              strokeWidth={2}
            />
            {/* Traditional hanging paper lantern sketch on bottom left */}
            <Line x1={88} y1={345} x2={88} y2={372} stroke="#8a5b32" strokeWidth={2} />
            <Ellipse cx={88} cy={406} rx={26} ry={34} stroke="#b83244" strokeWidth={2} />
            <Path d="M64 396 H112 M64 416 H112" stroke="#b83244" strokeWidth={1.2} />
            <Line x1={88} y1={440} x2={88} y2={466} stroke="#b83244" strokeWidth={2} />
          </G>
        )}
      </Svg>

      {showStickers && (
        <View style={styles.stickerRow}>
          <View style={styles.stickerCorner}>
            {categories.slice(0, 2).map((cat, idx) => {
              const meta = CATEGORY_META[cat];
              const tilt = idx % 2 === 0 ? '-5deg' : '3deg';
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
          <View style={styles.stickerCorner}>
            {categories.slice(2, 4).map((cat, idx) => {
              const meta = CATEGORY_META[cat];
              const tilt = idx % 2 === 0 ? '4deg' : '-4deg';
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
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stickerRow: {
    position: 'absolute',
    bottom: 8,
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: 112,
  },
  stickerCorner: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    maxWidth: '34%',
  },
  sticker: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 11,
    borderWidth: 2,
    shadowColor: '#22303e',
    shadowOpacity: 0.16,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  stickerText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.ink,
    letterSpacing: 0.2,
  },
});
