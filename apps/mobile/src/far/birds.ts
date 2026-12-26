import { BOT_MASCOTS, type MascotId } from '@deepcut/shared';

/** How the upper eyelid sits: [height at the back of the eye, height at the beak], -1 is the top of the eye and 1 the bottom. */
export type Look = [back: number, front: number];
/** One painted shape: path, fill, outline width (0 for none). */
export type Layer = [d: string, fill: string, line?: number];
export interface Bird { id: MascotId; name: string; skin: string; under?: Layer[]; body: string; paint: Layer[]; eyes: Array<[x: number, y: number, r: number]>; look: Look }
export const INK = '#1B1730';
export const disc = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const W = '#FFFFFF', SUN = '#FFD43A', ORANGE = '#FFB13A', CORAL = '#FF8163';

/** The Flock. All face right in a 100 x 100 box that starts at y = -4 and is cut by the ground at y = 96. The order is the player order. */
export const BIRDS: Bird[] = [
  { id: 'plane', look: [-0.3, -0.3], name: 'Goose', skin: W, eyes: [[56, 21, 8.5]],
    body: 'M12 98C12 82 34 79 34 61C34 48 31 41 31 29C31 13 42 4 55 4C69 4 77 14 76 27C75 38 66 43 59 47C54 51 55 57 58 63C62 74 77 80 78 98z',
    paint: [['M16 97C17 86 32 81 37 69C42 78 54 82 65 84C71 88 74 92 75 97z', '#D3DEF0'], ['M72 16C85 16 95 22 98 30C94 38 82 39 70 36C74 30 75 22 72 16z', '#FF9A3C', 4], ['M75 28C82 30 90 31 97 30', 'none', 3]] },
  { id: 'mask', look: [-0.8, 0.12], name: 'Cardinal', skin: CORAL, eyes: [[47, 38, 9]],
    body: 'M12 98C11 80 20 69 23 57C19 41 13 24 3 12C13 11 20 11 26 14C24 8 21 4 16 -1C36 -1 52 8 61 20C71 27 76 37 75 48C73 63 71 74 78 98z',
    paint: [['M15 97C15 86 20 77 25 69C36 76 41 86 40 97z', '#E2543A'], ['M62 34C70 34 76 41 75 49C74 60 69 68 61 70C54 67 58 59 58 54C54 48 56 38 62 34z', INK], ['M67 35C82 34 93 42 98 50C91 58 79 62 66 61C72 53 72 44 67 35z', SUN, 4], ['M71 49C80 51 88 51 97 50', 'none', 3]] },
  { id: 'cassette', look: [-0.05, -0.05], name: 'Parrot', skin: '#7BE0B0', eyes: [[54, 36, 9]],
    under: [['M44 18C28 16 16 9 12 -1C28 -2 42 4 52 14z', CORAL, 4], ['M34 24C22 25 10 21 4 12C17 9 30 12 42 20z', SUN, 4]],
    body: 'M12 98C6 62 12 16 48 12C73 10 84 27 80 46C76 63 72 74 80 98z',
    paint: [['M15 97C12 76 16 62 21 51C34 64 37 81 33 97z', '#3DB883'], ['M45 22C62 16 78 26 79 42C78 55 66 60 55 55C44 50 38 30 45 22z', W], ['M68 54C76 53 83 57 83 65C77 70 68 67 65 58z', '#FF9A3C', 4], ['M67 24C85 21 98 34 95 54C94 63 89 69 83 71C85 61 81 57 71 56C64 47 62 34 67 24z', SUN, 4]] },
  { id: 'kingfisher', look: [-0.7, -0.15], name: 'Kingfisher', skin: '#5B8CFF', eyes: [[50, 33, 9]],
    body: 'M11 98C11 80 21 69 25 59C17 59 9 55 4 48C11 47 18 45 23 42C14 40 7 34 4 26C12 28 20 28 27 26C21 20 18 12 18 4C36 6 62 12 69 31C74 47 62 58 62 70C62 82 72 88 74 98z',
    paint: [['M31 97C29 83 36 72 44 64C52 70 59 68 62 70C62 82 70 88 73 97z', '#FF9A5C'], ['M45 53C53 47 64 46 70 47C69 56 64 64 55 68C46 67 41 60 45 53z', W], ['M66 29C80 32 91 37 98 45C90 50 78 53 65 51C70 44 70 36 66 29z', INK, 4]] },
  { id: 'eraser', look: [0, -0.1], name: 'Flamingo', skin: '#FF8FD0', eyes: [[47, 20, 8.5]],
    body: 'M14 98C16 85 42 82 42 69C42 57 12 51 12 30C12 12 28 2 46 3C62 4 71 14 70 26C69 36 61 40 52 39C43 38 37 32 33 35C30 40 40 46 51 53C66 63 66 84 77 98z',
    paint: [['M18 97C21 88 43 86 50 74C58 82 66 89 73 97z', '#E85FAE'], ['M63 10C81 8 97 21 97 41C97 52 92 60 84 65C83 54 75 46 61 38C69 30 69 19 63 10z', W, 4], ['M96 34C99 48 94 60 84 65C83 56 80 51 75 47C84 47 92 42 96 34z', INK]] },
  { id: 'owl', look: [-0.62, 0.05], name: 'Owl', skin: '#C9A6FF', eyes: [[38, 42, 10], [69, 42, 8.6]],
    body: 'M10 98C5 72 6 46 12 28C11 18 8 9 3 0C17 3 27 8 34 13C44 10 56 10 66 13C73 8 82 4 94 2C91 11 88 19 87 28C92 46 92 72 88 98z',
    paint: [['M13 97C9 79 11 63 15 51C27 62 30 81 27 97z', '#9F7BEB'], ['M38 97C36 80 44 70 56 70C68 70 75 80 73 97z', '#F1E6FF'], ['M50 78l6 6 6-6M50 87l6 6 6-6', 'none', 3], [disc(37, 39, 17), '#E2D0FF', 3], [disc(70, 39, 14.5), '#E2D0FF', 3], ['M13 25L51 40L55 45L59 40L86 24L70 20L55 29L36 20z', '#7A56CC', 4], ['M49 47C53 43 59 43 63 47C64 56 60 63 57 67C52 63 48 56 49 47z', ORANGE, 4]] },
  { id: 'toucan', look: [-0.25, -0.4], name: 'Toucan', skin: INK, eyes: [[48, 33, 8]],
    body: 'M12 98C8 72 7 42 16 26C25 10 42 6 54 13C65 20 66 34 64 47C62 63 70 78 77 98z',
    paint: [['M40 21C52 16 64 24 64 38C65 57 62 74 49 76C35 74 28 52 30 38C31 30 35 24 40 21z', W], [disc(48, 33, 12.5), '#4FD1D9'], ['M57 17C78 4 99 16 99 43C99 53 97 60 93 65C87 54 76 50 59 50C65 40 64 27 57 17z', ORANGE, 4], ['M89 17C99 26 101 44 97 56C96 60 95 63 93 65C89 58 86 55 81 53C90 45 93 30 89 17z', '#E2543A'], ['M64 36C76 33 86 38 95 49', 'none', 3], ['M57 17C78 4 99 16 99 43C99 53 97 60 93 65C87 54 76 50 59 50C65 40 64 27 57 17z', 'none', 4]] },
  { id: 'peacock', look: [-0.45, -0.2], name: 'Peacock', skin: '#4FD1D9', eyes: [[52, 42, 8]],
    under: [['M36 36L15 17M42 32L36 8M47 32L59 10', 'none', 5], [disc(13, 15, 9), SUN, 4], [disc(36, 6, 9), SUN, 4], [disc(60, 9, 9), SUN, 4], [`${disc(13, 15, 4)}${disc(36, 6, 4)}${disc(60, 9, 4)}`, '#3463DB']],
    body: 'M11 98C11 82 26 76 27 61C18 40 28 24 45 24C61 24 70 34 68 47C66 59 57 63 57 73C57 84 73 88 77 98z',
    paint: [['M15 97C17 87 29 82 33 72C41 80 50 81 57 78C59 87 68 91 73 97z', '#1FA3AC'], ['M41 33C52 29 64 34 65 40C63 53 52 57 44 54C36 49 36 37 41 33z', W], ['M65 37C76 38 85 43 91 50C83 56 73 57 62 56C67 50 68 43 65 37z', ORANGE, 4]] },
  { id: 'mug', look: [-0.1, -0.3], name: 'Pelican', skin: '#FFDDB5', eyes: [[41, 20, 8]],
    body: 'M11 98C11 83 31 77 31 62C31 50 20 44 20 27C20 11 31 4 42 5C55 6 61 16 59 27C57 40 52 47 54 58C57 72 75 80 78 98z',
    paint: [['M15 97C17 87 32 82 36 70C42 80 54 83 65 85C71 89 74 93 75 97z', '#F0B67C'], ['M54 30C68 32 82 33 94 34C93 55 80 72 66 70C54 67 50 48 54 30z', ORANGE, 4], ['M64 44C66 52 69 57 73 60M76 45C77 50 79 53 81 55', 'none', 3], ['M53 16C67 20 82 23 95 25C101 27 101 36 97 42C95 38 93 36 89 35C78 33 67 33 54 32C58 27 57 21 53 16z', CORAL, 4]] },
  { id: 'kiwi', look: [-0.55, 0], name: 'Kiwi', skin: '#C48F6A', eyes: [[51, 42, 7.5]],
    under: [['M36 30C31 22 33 12 41 6C41 14 44 18 48 20C49 14 53 11 58 11C55 17 54 24 52 30z', '#A0714F', 4]],
    body: 'M5 98C-2 60 14 27 42 26C64 25 73 38 72 53C71 68 78 82 78 98z',
    paint: [['M9 97C6 78 12 64 21 55C34 68 38 83 36 97z', '#A0714F'], ['M50 97C48 84 56 74 68 74C72 82 75 90 75 97z', '#E9C7A6'], ['M70 43C83 51 94 67 98 89C85 80 74 70 63 59C68 55 70 49 70 43z', '#F6DFC4', 4]] },
];

/** Which character a saved choice stands for. */
export const birdOf = (id?: string) => Math.max(0, BIRDS.findIndex((b) => b.id === id));
/** One character each, for players in the order they joined: a pick belongs to whoever joined first, everyone else gets the next free one. */
export function castBirds(joined: Array<{ playerId: string; mascot: string }>): Map<string, number> {
  const owner = new Map<number, string>(), bird = new Map<string, number>(), give = (id: string, i: number) => { owner.set(i, id); bird.set(id, i); };
  for (const s of joined) if (!owner.has(birdOf(s.mascot))) give(s.playerId, birdOf(s.mascot));
  /* the two bot characters go last, when a full room leaves nothing else */
  const spare = [...BIRDS.keys()].sort((a, b) => Number(BOT_MASCOTS.includes(BIRDS[a]!.id)) - Number(BOT_MASCOTS.includes(BIRDS[b]!.id)));
  for (const s of joined) if (!bird.has(s.playerId)) {
    const from = spare.indexOf(birdOf(s.mascot)), free = spare.filter((i) => !owner.has(i));
    give(s.playerId, free.find((i) => spare.indexOf(i) > from) ?? free[0] ?? birdOf(s.mascot));
  }
  return bird;
}

/** The part of an eye above the lid line, as a shape to paint over it. */
export function lid([x, y, r]: [number, number, number], [a, b]: Look): string {
  const at = (h: number, side: number) => `${(x + side * r * Math.sqrt(1 - h * h)).toFixed(1)} ${(y + h * r).toFixed(1)}`;
  return `M${at(a, -1)}A${r} ${r} 0 ${a + b > 0 ? 1 : 0} 1 ${at(b, 1)}z`;
}
export type Mood = 'calm' | 'worried' | 'happy';
/** Eyes for a mood, shared by the app and the character sheet. No smiles: pleased is a narrowed, knowing look. */
export function eyeLayers(b: Bird, mood: Mood | 'out'): Layer[] {
  return b.eyes.flatMap((e, n): Layer[] => {
    const [x, y, r] = e, far = n > 0, look: Look = far ? [b.look[1], b.look[0]] : b.look;
    if (mood === 'out') return [[`M${x - 5} ${y - 5}l10 10M${x + 5} ${y - 5}l-10 10`, 'none', 4]];
    const lidded: Look = mood === 'happy' ? [Math.max(look[0], 0) + 0.02, Math.max(look[1], 0) + 0.02] : look, skin = b.id === 'owl' ? '#7A56CC' : b.id === 'toucan' ? '#1FA3AC' : b.skin;
    const px = x + r * (far ? 0.12 : 0.26);
    return [[disc(x, y, r), W, 3], [disc(px, y + (mood === 'worried' ? 0 : r * 0.12), r * (mood === 'worried' ? 0.26 : 0.46)), INK], ...(mood === 'worried' ? [[`M${x - r} ${y - r * 1.2}l${r * 1.7} ${-r * 0.45}`, 'none', 4] as Layer] : [[disc(px + r * 0.17, y - r * 0.02, r * 0.13), W] as Layer, [lid(e, lidded), skin, 3] as Layer])];
  });
}
