import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ Platform: { OS: 'web' }, Animated: {}, Easing: { out: () => 0, quad: 0 }, View: 'View' }));
vi.mock('react-native-svg', () => ({ default: 'Svg', Path: 'Path' }));
vi.mock('../far/art', () => ({ LEAF: '' }));
vi.mock('../far/ui', () => ({ useReducedMotion: () => false }));
import { verdict } from '../far/Sky';

/* The sky reads the same messages the player does, so rewording one must not silence it. */
describe('what a message means for the sky', () => {
  it('points at the taken answer', () => {
    expect(verdict('"Ghana" already drawn. Try another.')).toEqual({ kind: 'taken', word: 'Ghana' });
    expect(verdict('"Guinea-Bissau" already drawn.')).toEqual({ kind: 'taken', word: 'Guinea-Bissau' });
  });
  it('recoils at a refusal and ignores news', () => {
    for (const no of ['"zzqx" did not match. Keep trying.', 'Did you mean "Ghana"? Tap it.', 'Boss Wave: Common words are locked out. Go rarer.']) expect(verdict(no), no).toEqual({ kind: 'wrong' });
    for (const news of [null, 'Corrected to Ghana', 'Couldn’t check that one. No leaf at risk this turn; try another.', 'Question skipped. -1 clover leaf.', 'Wave 2 cleared. +3.0s banked.']) expect(verdict(news)).toBeNull();
  });
});
