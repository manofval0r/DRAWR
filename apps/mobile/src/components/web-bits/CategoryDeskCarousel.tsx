import React, { useMemo, useRef } from 'react';
import { Image, Platform, View, type ImageSourcePropType } from 'react-native';
import { getQuestionsForCategories, type CategoryId } from '@deepcut/shared';
import { DESK_ART_MAP, type BaseDeskArtKey } from '../../desk-composer';
import { CATEGORY_META, WEB_ATLAS } from '../../theme';

const ALL_CATEGORIES = Object.keys(CATEGORY_META) as CategoryId[];

const DESK_THUMBS: Record<BaseDeskArtKey, ImageSourcePropType> = {
  countries: require('../../../assets/desks/countries.jpg') as ImageSourcePropType,
  korea: require('../../../assets/desks/korea.jpg') as ImageSourcePropType,
  movies: require('../../../assets/desks/movies.jpg') as ImageSourcePropType,
  sports: require('../../../assets/desks/sports.jpg') as ImageSourcePropType,
  music: require('../../../assets/desks/music.jpg') as ImageSourcePropType,
  famous_people: require('../../../assets/desks/famous_people.jpg') as ImageSourcePropType,
  superheroes: require('../../../assets/desks/superheroes.jpg') as ImageSourcePropType,
  grand: require('../../../assets/desks/grand_desk.jpg') as ImageSourcePropType,
};

/**
 * Interactive Horizontal Category Desk Carousel:
 * Replaces generic flat chips with tactile painted-desk miniature cards,
 * subtle 2D pixel-grid texture overlay, accent bars, pack counts, and smooth arrow controls.
 */
export function CategoryDeskCarousel({
  onSelectCategory,
  onExploreAll,
}: {
  onSelectCategory: (cat: CategoryId) => void;
  onExploreAll: () => void;
}) {
  const railRef = useRef<HTMLDivElement | null>(null);

  const items = useMemo(
    () =>
      ALL_CATEGORIES.map((cat) => ({
        cat,
        meta: CATEGORY_META[cat],
        count: getQuestionsForCategories([cat]).length,
        art: DESK_THUMBS[(DESK_ART_MAP[cat] ?? DESK_ART_MAP.grand).artKey],
      })),
    [],
  );

  if (Platform.OS !== 'web') return <View />;

  const scrollByAmount = (delta: number) => {
    railRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div>
          <div
            style={{
              color: WEB_ATLAS.brassBright,
              fontSize: 11.5,
              fontWeight: 700,
              letterSpacing: '0.14em',
              fontFamily: WEB_ATLAS.fontDisplay,
            }}
          >
            CATEGORY ATLAS — 14 PAINTED DESKS
          </div>
          <div style={{ color: WEB_ATLAS.inkSecondary, fontSize: 13, marginTop: 2 }}>
            Mix multiple desks in Host Circle or Solo — the playing mat fuses them automatically.
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            aria-label="Scroll desks left"
            onClick={() => scrollByAmount(-340)}
            style={navBtnStyle}
          >
            ←
          </button>
          <button
            type="button"
            aria-label="Scroll desks right"
            onClick={() => scrollByAmount(340)}
            style={navBtnStyle}
          >
            →
          </button>
          <button
            type="button"
            onClick={onExploreAll}
            style={{
              ...navBtnStyle,
              width: 'auto',
              padding: '0 14px',
              color: WEB_ATLAS.goldInk,
              borderColor: WEB_ATLAS.brassBorder,
            }}
          >
            Explore All 14 →
          </button>
        </div>
      </div>

      {/* Horizontal Carousel Rail */}
      <div
        ref={railRef}
        role="region"
        aria-label="Category Desk Carousel"
        style={{
          display: 'flex',
          gap: 12,
          overflowX: 'auto',
          paddingBottom: 6,
          paddingTop: 4,
          scrollSnapType: 'x proximity',
        }}
      >
        {items.map(({ cat, meta, count, art }) => (
          <button
            key={cat}
            type="button"
            onClick={() => onSelectCategory(cat)}
            className="ww-carousel-card"
            style={{
              position: 'relative',
              flexShrink: 0,
              width: 162,
              height: 114,
              borderRadius: 14,
              overflow: 'hidden',
              border: `1.5px solid ${WEB_ATLAS.hairline}`,
              background: '#0b1428',
              padding: 0,
              cursor: 'pointer',
              textAlign: 'left',
              scrollSnapAlign: 'start',
              boxShadow: '0 10px 24px rgba(0,0,0,0.35)',
            }}
          >
            {/* Painted Desk Background */}
            <Image
              source={art}
              resizeMode="cover"
              style={{
                position: 'absolute',
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                width: '100%',
                height: '100%',
                opacity: 0.56,
              }}
            />

            {/* Procedural Pixel-Dot Overlay + Dark Scrim */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'linear-gradient(180deg, rgba(6,12,24,0.18) 0%, rgba(6,12,24,0.88) 100%)',
                backgroundImage:
                  'radial-gradient(rgba(244,211,126,0.14) 1px, transparent 1px), linear-gradient(180deg, rgba(6,12,24,0.15) 0%, rgba(6,12,24,0.92) 100%)',
                backgroundSize: '10px 10px, 100% 100%',
              }}
            />

            {/* Top Accent Bar */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: 3,
                background: meta.accent,
              }}
            />

            {/* Card Footer Meta */}
            <div
              style={{
                position: 'absolute',
                left: 11,
                right: 11,
                bottom: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
              }}
            >
              <span
                style={{
                  color: WEB_ATLAS.inkPrimary,
                  fontSize: 14,
                  fontWeight: 700,
                  fontFamily: WEB_ATLAS.fontUi,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {meta.label}
              </span>
              <span
                style={{
                  color: WEB_ATLAS.goldInk,
                  fontSize: 11,
                  fontWeight: 600,
                  fontFamily: WEB_ATLAS.fontMono,
                }}
              >
                {count} decks
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

const navBtnStyle: React.CSSProperties = {
  width: 34,
  height: 34,
  borderRadius: 10,
  border: `1px solid ${WEB_ATLAS.hairline}`,
  background: WEB_ATLAS.surfaceSubtle,
  color: WEB_ATLAS.inkPrimary,
  fontSize: 13,
  fontWeight: 700,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontFamily: WEB_ATLAS.fontUi,
};
