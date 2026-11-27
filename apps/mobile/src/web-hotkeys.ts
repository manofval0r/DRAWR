export type DeskHotkeyAction =
  | 'escape'
  | 'skip'
  | 'sayonara'
  | 'focus_input'
  | 'react_clap'
  | 'react_spark'
  | 'react_respect';

export interface DeskHotkeyEventLike {
  key: string;
  code?: string;
  shiftKey?: boolean;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  isComposing?: boolean;
  keyCode?: number;
}

export interface DeskHotkeyOptions {
  isTypingInput: boolean;
  canSkip: boolean;
  canSayonara: boolean;
  canReact: boolean;
}

/**
 * Pure desktop web keyboard shortcut router for Solo and Circle desks.
 * Never intercepts IME composition or Ctrl/Cmd browser shortcuts.
 */
export function matchDeskHotkey(
  e: DeskHotkeyEventLike,
  opts: DeskHotkeyOptions,
): DeskHotkeyAction | null {
  if (e.isComposing || e.keyCode === 229 || e.ctrlKey || e.metaKey) {
    return null;
  }

  const key = e.key ?? '';
  const lower = key.toLowerCase();
  const code = e.code ?? '';

  if (key === 'Escape') {
    return 'escape';
  }

  // Alt chords work even while focused inside the answer input (never collide with typing).
  if (e.altKey) {
    if (opts.canReact) {
      if (key === '1' || code === 'Digit1') return 'react_clap';
      if (key === '2' || code === 'Digit2') return 'react_spark';
      if (key === '3' || code === 'Digit3') return 'react_respect';
    }
    if (opts.canSkip && (lower === 's' || code === 'KeyS')) {
      return 'skip';
    }
    if (opts.canSayonara && (lower === 'b' || code === 'KeyB')) {
      return 'sayonara';
    }
    return null;
  }

  // Unmodified / Shift shortcuts apply only when NOT typing inside an input/textarea.
  if (opts.isTypingInput) {
    return null;
  }

  if (e.shiftKey) {
    if (opts.canSkip && (lower === 's' || code === 'KeyS')) {
      return 'skip';
    }
    if (opts.canSayonara && (lower === 'b' || code === 'KeyB')) {
      return 'sayonara';
    }
    return null;
  }

  if (key === '/') {
    return 'focus_input';
  }

  return null;
}

/**
 * Detects whether a DOM EventTarget is an editable input element.
 */
export function isEditableEventTarget(target: unknown): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as {
    tagName?: string;
    isContentEditable?: boolean;
  };
  if (el.isContentEditable) return true;
  const tag = el.tagName?.toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

/**
 * Focuses the active desk answer input on web when the user presses `/` outside an input.
 */
export function focusWebDeskInput(): boolean {
  if (typeof document === 'undefined') return false;
  const input = document.querySelector<HTMLInputElement>(
    'input:not([disabled]):not([readonly])',
  );
  if (!input || typeof input.focus !== 'function') return false;
  input.focus();
  return true;
}
