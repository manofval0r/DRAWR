import { Pick } from '../src/far/Pick';
import { Btn } from '../src/far/ui';
import { CAT_ORDER } from '../src/far/tokens';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import {
  type CategoryId,
} from '@deepcut/shared';
import { hapticImpact, hapticSelect } from '../src/haptics';
import { CATEGORY_META } from '../src/theme';





export default function CategoryGalleryScreen() {
  const router = useRouter();
  useWindowDimensions();
  const params = useLocalSearchParams<{ target?: 'solo' | 'circle'; cats?: string }>();

  const target = params.target === 'circle' ? 'circle' : 'solo';
  const initialSelected = useMemo<CategoryId[]>(() => {
    if (!params.cats) return ['countries', 'korea', 'movies'];
    const parsed = params.cats
      .split(',')
      .filter((c): c is CategoryId => c in CATEGORY_META);
    return parsed.length > 0 ? parsed : ['countries', 'korea'];
  }, [params.cats]);

  const [selected, setSelected] = useState<CategoryId[]>(initialSelected);
  const [, setFocused] = useState<CategoryId>(initialSelected[0] ?? 'korea');
  const [inspectOpen, setInspectOpen] = useState(false);

  const navigateBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }, [router]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)
      ) {
        return;
      }
      if (inspectOpen) {
        setInspectOpen(false);
      } else {
        navigateBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectOpen, navigateBack]);


  const handleToggle = (cat: CategoryId) => {
    hapticSelect();
    setFocused(cat);
    setSelected((prev) => {
      if (prev.includes(cat)) {
        return prev.length > 1 ? prev.filter((c) => c !== cat) : prev;
      }
      return [...prev, cat];
    });
  };

  const handleLaunch = () => {
    hapticImpact(Haptics.ImpactFeedbackStyle.Medium);
    const catsParam = selected.join(',');
    if (target === 'solo') {
      router.replace({ pathname: '/solo', params: { cats: catsParam } });
    } else {
      router.replace({
        pathname: '/circle/[code]',
        params: { code: 'DESK', practice: '1', cats: catsParam },
      });
    }
  };

  return (
    <Pick picked={selected} onToggle={handleToggle} onAll={() => setSelected(selected.length === CAT_ORDER.length ? selected.slice(0, 1) : [...CAT_ORDER])} onBack={navigateBack}>
      <Btn grow label={target === 'solo' ? 'Play solo' : 'Play a bot'} onPress={handleLaunch} />
    </Pick>
  );
}
