import { Text, TextInput } from 'react-native';

/**
 * Caps system font scaling across the game UI so Android Display Size / Font Scale
 * (130%-150%) and wide custom OEM theme fonts never push buttons off-screen or crush
 * the playing desk, while still honoring mild accessibility scaling up to 1.12x.
 */
export const MAX_UI_FONT_SCALE = 1.12;
export const MAX_TIGHT_FONT_SCALE = 1.05;

let applied = false;

export function applyGlobalFontScaleGuard(): void {
  if (applied) return;
  applied = true;
  try {
    const textAny = Text as unknown as { defaultProps?: Record<string, unknown> };
    textAny.defaultProps = {
      ...(textAny.defaultProps ?? {}),
      maxFontSizeMultiplier: MAX_UI_FONT_SCALE,
    };
    const inputAny = TextInput as unknown as { defaultProps?: Record<string, unknown> };
    inputAny.defaultProps = {
      ...(inputAny.defaultProps ?? {}),
      maxFontSizeMultiplier: MAX_UI_FONT_SCALE,
    };
  } catch {
    // React 19 strict-mode fallback: explicit maxFontSizeMultiplier props handle critical nodes.
  }
}
