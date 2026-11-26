/**
 * Compact, dependency-free Double Metaphone + sound-alike phonetic normalizer
 * tuned for fast (<0.1ms) trivia post-submit rescue under Cloudflare Workers'
 * 128 MB RAM limit.
 */

export const NON_PERSON_PARENTHETICAL_RE =
  /\((?:film|movie|tv series|television series|television|video game|album|song|band|book|novel|company|inc\.?|comics|character|soundtrack|musical|franchise|\d{4}\s+film)\)\s*$/i;

export const NON_MUSIC_PARENTHETICAL_RE =
  /\((?:film|movie|tv series|television series|television|video game|novel|book|\d{4}\s+film)\)\s*$/i;

export function normalizeGuess(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/([a-z0-9])\+\+(?=$|[^a-z0-9+])/g, '$1 plus plus')
    .replace(/(^|[^a-z0-9])([a-z])#(?=$|[^a-z0-9])/g, '$1$2 sharp')
    .replace(/(^|[^a-z0-9*])([a-z])\*(?=$|[^a-z0-9*])/g, '$1$2star')
    .replace(/(^|[^a-z0-9])a-star(?=$|[^a-z0-9])/g, '$1astar')
    .replace(/\([^)]*\)/g, ' ') // strip parenthetical disambiguations like "Washington (state)"
    .replace(/[-–—−_'’.,:!&/]/g, ' ')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(the|a|an)\s+(?!sharp\b)/, '');
}

export function phoneticNormalize(raw: string): string {
  return normalizeGuess(raw)
    .replace(/ph/g, 'f')
    .replace(/ck/g, 'k')
    .replace(/qu/g, 'k')
    .replace(/c(?=[eiy])/g, 's')
    .replace(/[cq]/g, 'k')
    .replace(/z/g, 's')
    .replace(/y/g, 'i')
    .replace(/w/g, 'v')
    .replace(/x/g, 'ks')
    .replace(/kn/g, 'n')
    .replace(/wr/g, 'r')
    .replace(/gh/g, 'g')
    .replace(/j/g, 'g')
    .replace(/([a-z0-9])\1+/g, '$1');
}

const VOWELS = new Set(['A', 'E', 'I', 'O', 'U', 'Y']);

/**
 * Lightweight Double Metaphone encoder for a single normalized token.
 * Returns [primary, alternate] phonetic codes (max 6 chars) so foreign names,
 * silent letters, and phonetically equivalent spellings collide cleanly
 * (e.g. "wisard"/"wizard", "kong"/"congo", "phrans"/"france", "swartzeneger"/"schwarzenegger").
 */
export function doubleMetaphoneToken(token: string): [string, string] {
  const s = token.toUpperCase().replace(/[^A-Z]/g, '');
  if (!s) return ['', ''];

  let primary = '';
  let alternate = '';
  let i = 0;
  const len = s.length;

  const add = (p: string, a = p) => {
    primary += p;
    alternate += a;
  };

  // Skip silent initial prefixes
  if (/^(GN|KN|PN|WR|PS)/.test(s)) {
    i = 1;
  }
  if (s[0] === 'X') {
    add('S');
    i = 1;
  }

  while (i < len && (primary.length < 6 || alternate.length < 6)) {
    const ch = s[i]!;
    const next = s[i + 1] ?? '';
    const next2 = s[i + 2] ?? '';
    const prev = i > 0 ? s[i - 1]! : '';

    // Skip consecutive duplicate letters (except C)
    if (ch === prev && ch !== 'C') {
      i += 1;
      continue;
    }

    if (VOWELS.has(ch)) {
      if (i === 0) add('A');
      i += 1;
      continue;
    }

    switch (ch) {
      case 'B':
        add('P');
        i += next === 'B' ? 2 : 1;
        break;
      case 'C':
        if (next === 'H') {
          add('X', 'K');
          i += 2;
        } else if (next === 'K') {
          add('K');
          i += 2;
        } else if (next === 'I' || next === 'E' || next === 'Y') {
          add('S', 'K');
          i += 1;
        } else {
          add('K');
          i += 1;
        }
        break;
      case 'D':
        if (next === 'G' && (next2 === 'E' || next2 === 'I' || next2 === 'Y')) {
          add('J');
          i += 2;
        } else {
          add('T');
          i += next === 'T' || next === 'D' ? 2 : 1;
        }
        break;
      case 'F':
        add('F');
        i += 1;
        break;
      case 'G':
        if (next === 'H') {
          if (i > 0 && !VOWELS.has(prev)) {
            i += 2;
          } else {
            add('K', '');
            i += 2;
          }
        } else if (next === 'N' && i === len - 2) {
          add('N');
          i += 2;
        } else if (next === 'E' || next === 'I' || next === 'Y') {
          add('J', 'K');
          i += 1;
        } else {
          add('K');
          i += 1;
        }
        break;
      case 'H':
        if (VOWELS.has(next) && !VOWELS.has(prev)) {
          add('H');
        }
        i += 1;
        break;
      case 'J':
        add('J', 'H');
        i += 1;
        break;
      case 'K':
        add('K');
        i += 1;
        break;
      case 'L':
        add('L');
        i += 1;
        break;
      case 'M':
        add('M');
        i += 1;
        break;
      case 'N':
        add('N');
        i += 1;
        break;
      case 'P':
        if (next === 'H') {
          add('F');
          i += 2;
        } else {
          add('P');
          i += 1;
        }
        break;
      case 'Q':
        add('K');
        i += 1;
        break;
      case 'R':
        add('R');
        i += 1;
        break;
      case 'S':
        if (next === 'C' && next2 === 'H') {
          add('X', 'SK');
          i += 3;
        } else if (next === 'H') {
          add('X');
          i += 2;
        } else if (next === 'I' && (next2 === 'O' || next2 === 'A')) {
          add('X', 'S');
          i += 3;
        } else {
          add('S');
          i += 1;
        }
        break;
      case 'T':
        if (next === 'H') {
          add('0', 'T');
          i += 2;
        } else if (next === 'I' && (next2 === 'O' || next2 === 'A')) {
          add('X');
          i += 3;
        } else if (next === 'Z' || next === 'S') {
          add('S', 'TS');
          i += 2;
        } else {
          add('T');
          i += 1;
        }
        break;
      case 'V':
        add('F');
        i += 1;
        break;
      case 'W':
        if (next === 'H') {
          add('A', 'F');
          i += 2;
        } else if (VOWELS.has(next)) {
          add('A', 'F');
          i += 1;
        } else {
          i += 1;
        }
        break;
      case 'X':
        add('KS');
        i += 1;
        break;
      case 'Z':
        add('S', 'TS');
        i += 1;
        break;
      default:
        i += 1;
        break;
    }
  }

  return [primary.slice(0, 6), alternate.slice(0, 6)];
}

export function phoneticPhraseSignature(raw: string): string {
  const norm = normalizeGuess(raw);
  if (!norm) return '';
  return norm
    .split(' ')
    .filter(Boolean)
    .map((t) => doubleMetaphoneToken(t)[0])
    .filter(Boolean)
    .join('-');
}
