import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Rect } from 'react-native-svg';
import type { CategoryId } from '@drawr/shared';
import { CATEGORY_META, COLORS } from '../theme';

interface CategoryBoardArtProps {
  activeCategory: CategoryId;
  categories: CategoryId[];
}

export function CategoryBoardArt({ activeCategory, categories }: CategoryBoardArtProps) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 680 540" preserveAspectRatio="xMidYMid slice">
        {activeCategory === 'countries' && (
          <G opacity={0.22} stroke="#5b758c" fill="none">
            <Path d="M-20 110 Q120 40 260 120 T540 90 T720 150" strokeWidth={1.6} />
            <Path d="M-20 142 Q140 72 280 152 T560 122 T720 182" strokeWidth={1.1} />
            <Path d="M-20 420 Q160 350 320 430 T640 390" strokeWidth={1.6} />
            <Circle cx={585} cy={445} r={54} strokeWidth={1.5} strokeDasharray="4 3" />
            <Polygon
              points="585,388 593,438 642,445 593,452 585,502 577,452 528,445 577,438"
              fill="#c7b28e"
              opacity={0.45}
            />
          </G>
        )}

        {activeCategory === 'sports' && (
          <G opacity={0.18} stroke="#b86b2b" fill="none">
            <Rect x={26} y={26} width={628} height={488} rx={14} strokeWidth={2.5} />
            <Line x1={340} y1={26} x2={340} y2={514} strokeWidth={2} />
            <Circle cx={340} cy={270} r={190} strokeWidth={2} />
            <Path d="M26 165 A105 105 0 0 1 26 375" strokeWidth={2} />
            <Path d="M654 165 A105 105 0 0 0 654 375" strokeWidth={2} />
          </G>
        )}

        {activeCategory === 'movies' && (
          <G opacity={0.17} fill="#3a4554">
            <Rect x={0} y={0} width={680} height={22} />
            <Rect x={0} y={518} width={680} height={22} />
            <Polygon points="0,0 260,540 120,540" fill="#e5b84b" opacity={0.45} />
            <Polygon points="680,0 420,540 560,540" fill="#e5b84b" opacity={0.45} />
          </G>
        )}

        {activeCategory === 'music' && (
          <G opacity={0.18} stroke="#2f7a44" fill="none">
            <Circle cx={340} cy={270} r={220} strokeWidth={1.5} />
            <Circle cx={340} cy={270} r={195} strokeWidth={1.2} />
            <Circle cx={340} cy={270} r={170} strokeWidth={1.2} />
            <Path d="M30 470 Q170 430 340 470 T650 470" strokeWidth={2} />
            <Path d="M30 486 Q170 446 340 486 T650 486" strokeWidth={1.4} />
          </G>
        )}

        {activeCategory === 'superheroes' && (
          <G opacity={0.16} stroke="#c53a27" fill="none">
            <Line x1={340} y1={270} x2={0} y2={0} strokeWidth={1.5} />
            <Line x1={340} y1={270} x2={680} y2={0} strokeWidth={1.5} />
            <Line x1={340} y1={270} x2={0} y2={540} strokeWidth={1.5} />
            <Line x1={340} y1={270} x2={680} y2={540} strokeWidth={1.5} />
            <Polygon
              points="595,415 612,442 642,438 622,462 636,492 606,478 584,498 588,466 562,450 590,442"
              fill="#f2c43d"
              stroke="#22303e"
              strokeWidth={1.5}
            />
          </G>
        )}

        {activeCategory === 'famous_people' && (
          <G opacity={0.18} stroke="#8a5b32" fill="none">
            <Rect x={38} y={380} width={76} height={92} rx={4} strokeWidth={2} />
            <Rect x={46} y={388} width={60} height={58} strokeWidth={1.2} />
            <Rect x={560} y={40} width={76} height={92} rx={4} strokeWidth={2} />
            <Rect x={568} y={48} width={60} height={58} strokeWidth={1.2} />
          </G>
        )}
      </Svg>

      {/* Die-cut tilted category stickers on board corners */}
      <View style={styles.stickerRow}>
        {categories.slice(0, 4).map((cat, idx) => {
          const meta = CATEGORY_META[cat];
          const tilt = idx % 2 === 0 ? '-5deg' : '5deg';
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
    gap: 6,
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
