import { BOT_MASCOTS, type MascotId } from '@deepcut/shared';

/** One flat plane of colour. No outlines: light comes from the left. */
export type Layer = [d: string, fill: string];
export interface Visor { id: MascotId; name: string; /** Their colour on the podium and the turn change; ink text reads on it. */ color: string; body: Layer[]; /** The slit you are watched through: lit, flaring, or dark when out. */ slit: string; light: string; /** Parts in front of the slit. */ over?: Layer[]; /** Silhouette, for an empty seat. */ shape: string }

type Pt = [number, number];
const poly = (p: Pt[]) => `M${p.map((q) => q.join(' ')).join('L')}z`, flip = (p: Pt[]): Pt[] => p.map(([x, y]) => [100 - x, y]);
/** A plane and its mirror, lit from the left. */
const both = (p: Pt[]) => poly(p) + poly(flip(p)), whole = (p: Pt[]) => poly([...p, ...flip(p).reverse()]);
const two = (p: Pt[], lit: string, dark: string): Layer[] => [[p[0]![0] === 50 && p[p.length - 1]![0] === 50 ? whole(p) : both(p), dark], [poly(p), lit]]; // the dark side runs under the lit one, so no seam shows
const disc = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const PIT = '#10131F';

const KNIGHT: Pt[] = [[50, 6], [30, 11], [18, 28], [16, 60], [26, 84], [50, 96]], TRICK: Pt[] = [[50, 18], [33, 24], [23, 40], [27, 62], [40, 84], [50, 96]], HORN: Pt[] = [[33, 26], [19, 20], [10, 6], [12, -4], [3, 8], [4, 28], [16, 42], [27, 43]];
const HOOD: Pt[] = [[50, 0], [30, 7], [14, 28], [8, 60], [4, 97], [50, 97]], WELD: Pt[] = [[50, 4], [24, 8], [15, 24], [13, 62], [24, 84], [50, 96]], FAN: Pt[][] = [[[50, 40], [44, -4], [50, -6]], [[48, 40], [26, 0], [40, -4]], [[46, 42], [9, 12], [22, 2]], [[44, 46], [0, 32], [6, 17]]];
const SENT: Pt[] = [[50, 16], [36, 22], [28, 40], [30, 66], [40, 88], [50, 96]], BRIM: Pt[] = [[50, 22], [26, 25], [-1, 37], [20, 43], [50, 45]], SCARF: Pt[] = [[50, 54], [26, 50], [18, 62], [14, 97], [50, 97]];
const PILOT = 'M50 5C26 5 12 22 12 46C12 58 15 68 20 76L28 88H50z', RACER = 'M50 3C23 3 9 22 10 47C11 66 14 78 23 88C31 95 40 97 50 97z', MESH = 'M50 3C27 3 16 20 17 44C18 64 27 80 50 88z';
/** The same curve on the other side. */
const mirror = (d: string) => d.replace(/([MCL])([^A-Za-z]+)/g, (_, c: string, n: string) => c + n.trim().split(/[\s,]+/).map((v, i) => (i % 2 ? v : `${100 - Number(v)}`)).join(' ')).replace(/H(\d+)/g, (_, x: string) => `H${100 - Number(x)}`);
const half = (d: string, lit: string, dark: string): Layer[] => [[d + mirror(d), dark], [d, lit]];

/** The order is the player order. */
export const VISORS: Visor[] = [
  { id: 'plane', name: 'Pilot', color: '#E3E8F2', light: '#5B8CFF', shape: PILOT + mirror(PILOT),
    body: [[poly([[24, 86], [76, 86], [84, 97], [16, 97]]), '#2A3049'], ...half(PILOT, '#F2F5FA', '#B4BDCD'), ['M44 5h6v25H42z', '#FF6B2C'], ['M50 5h6l2 25H50z', '#C94A15'], ['M18 38C30 30 70 30 82 38C84 52 78 66 66 70H34C22 66 16 52 18 38z', PIT], [poly([[36, 77], [64, 77], [60, 83], [40, 83]]), PIT], ['M6 40h8v20H8z', '#8D97AB'], ['M94 40h-8v20h6z', '#566074']],
    slit: 'M23 41C34 35 62 35 77 41C78 47 76 51 74 54C60 48 40 48 26 54C24 51 22 47 23 41z' },
  { id: 'mask', name: 'Trickster', color: '#5CC79A', light: '#5CF2A8', shape: whole(TRICK) + both(HORN),
    body: [...two(HORN, '#E0CB86', '#A08A45'), ...two(TRICK, '#1C453E', '#0C231F'), ...two([[50, 18], [40, 27], [44, 52], [50, 60]], '#2B685C', '#173B35'), ...two([[23, 40], [45, 55], [41, 62], [28, 55]], '#07110F', '#07110F'), ...two([[25, 60], [33, 64], [42, 84], [39, 82]], '#E0CB86', '#A08A45'), ...two([[50, 18], [47, 21], [48, 40], [50, 43]], '#E0CB86', '#A08A45'), ...two([[50, 66], [43, 72], [45, 76], [50, 71]], '#07110F', '#07110F')],
    slit: both([[27, 45.5], [42, 56], [38, 58.5], [30, 53]]) },
  { id: 'cassette', name: 'Hood', color: '#FF8163', light: '#FFF3D6', shape: whole(HOOD),
    body: [...two(HOOD, '#C7472F', '#8E2C1D'), ...two([[50, 0], [38, 10], [26, 32], [22, 62], [30, 97], [50, 97]], '#8E2C1D', '#6A1F14'), ...two([[50, 20], [36, 27], [29, 44], [31, 66], [42, 82], [50, 86]], '#2B2F47', '#171A2A'), ...two([[50, 20], [36, 27], [31, 38], [50, 42]], '#3D4362', '#262A40'), [poly([[29, 46], [71, 46], [70, 55], [30, 55]]), '#0B0D16'], ...two([[50, 62], [42, 65], [44, 78], [50, 81]], '#3D4362', '#262A40')],
    slit: poly([[32, 48.3], [68, 48.3], [67.4, 52.7], [32.6, 52.7]]) },
  { id: 'kingfisher', name: 'Diver', color: '#EDB54A', light: '#7DF0E4', shape: disc(50, 44, 41) + poly([[18, 74], [82, 74], [92, 97], [8, 97]]),
    body: [[poly([[43, -5], [57, -5], [59, 6], [41, 6]]), '#8A5A18'], [disc(8, 45, 9), '#8A5A18'], [disc(92, 45, 9), '#5F3D0E'], ['M50 3a41 41 0 0 0 0 82z', '#E3A63C'], ['M50 3a41 41 0 0 1 0 82z', '#AF7522'], ['M24 20C30 13 37 9 45 8C36 16 28 27 26 42L17 44C16 34 18 27 24 20z', '#F7D386'], [poly([[18, 74], [50, 78], [50, 97], [8, 97]]), '#B87C26'], [poly([[82, 74], [50, 78], [50, 97], [92, 97]]), '#7F5316'], ...[20, 36, 64, 80].map((x): Layer => [disc(x, 88, 3.2), '#5F3D0E']), [disc(50, 45, 28), '#7F5316'], [disc(50, 45, 23), PIT]],
    slit: 'M29 40C38 34 62 34 71 40V50C62 55 38 55 29 50z', over: [[poly([[37, 24], [41, 23], [41, 67], [37, 65]]), '#7F5316'], [poly([[63, 24], [59, 23], [59, 67], [63, 65]]), '#7F5316']] },
  { id: 'eraser', name: 'Fencer', color: '#FF8FD0', light: '#FF6FC4', shape: `${MESH}${mirror(MESH)}M22 70L4 97H96L78 70z`,
    body: [['M50 80L20 66L4 97H50z', '#F4F1F8'], ['M50 80L80 66L96 97H50z', '#BDB6CC'], ['M44 84L50 86V97H40z', '#E0479F'], ['M56 84L50 86V97H60z', '#A82C74'], ...half(MESH, '#454B78', '#23274A'), ['M50 10C33 10 24 23 25 43C26 60 33 73 50 80z', '#2E3358'], ['M50 10C67 10 76 23 75 43C74 60 67 73 50 80z', '#181B36'], ...[20, 28, 62, 70].map((y): Layer => [`M${27 + Math.abs(y - 44) * 0.18} ${y}H${73 - Math.abs(y - 44) * 0.18}V${y + 1.8}H${27 + Math.abs(y - 44) * 0.18}z`, '#545B8E'])],
    slit: 'M26 40L74 40L73 50L27 50z', over: [34, 42, 50, 58, 66].map((x): Layer => [`M${x - 0.9} 13H${x + 0.9}V77H${x - 0.9}z`, '#454B78']) },
  { id: 'owl', name: 'Knight', color: '#B9C2D2', light: '#FFD43A', shape: whole(KNIGHT),
    body: [...two(KNIGHT, '#949EB3', '#566074'), ...two([[50, 6], [30, 11], [18, 28], [17, 41], [50, 46]], '#C9D1DF', '#7A8499'), ...two([[17, 40], [50, 45], [50, 56], [17, 50]], PIT, PIT), ...[60, 67, 74].flatMap((y) => two([[25, y], [39, y + 2.5], [39, y + 5.5], [26, y + 3]], PIT, PIT))],
    slit: both([[20, 43], [45, 47], [45, 52.5], [20, 48]]), over: [...two([[50, 46], [45.5, 45], [44, 80], [50, 96]], '#E6EAF2', '#9AA4B8'), ...two([[50, -5], [45.5, 0], [45.5, 28], [50, 31]], '#E0452F', '#A92C1C')] },
  { id: 'toucan', name: 'Racer', color: '#FFB13A', light: '#FF9A2E', shape: RACER + mirror(RACER),
    body: [...half(RACER, '#30354C', '#171A29'), ['M50 3C41 3 34 5 28 9L38 32H50z', '#FFB13A'], ['M50 3C59 3 66 5 72 9L62 32H50z', '#D9801A'], ['M11 36C30 28 70 28 89 36C91 50 87 60 80 65H20C13 60 9 50 11 36z', '#05060C'], ['M16 40C32 33 68 33 84 40L82 46C66 40 34 40 18 46z', '#4C5580'], [poly([[34, 76], [47, 78], [47, 84], [37, 82]]), '#FFB13A'], [poly([[66, 76], [53, 78], [53, 84], [63, 82]]), '#D9801A']],
    slit: 'M18 50C34 44 66 44 82 50L79 58C64 53 36 53 21 58z' },
  { id: 'peacock', name: 'Sentinel', color: '#4FD1D9', light: '#8CFBFF', shape: whole(SENT) + FAN.map(both).join(''),
    body: [...FAN.slice().reverse().flatMap((f, i) => two(f, i % 2 ? '#1E9AA3' : '#46C9D1', i % 2 ? '#0F5C66' : '#1B7E88')), ...two(SENT, '#1D4B63', '#0D2838'), ...two([[50, 16], [42, 26], [41, 62], [50, 74]], '#2C6B8A', '#17405A'), ...two([[30, 42], [42, 47], [41, 68], [34, 62]], '#06121A', '#06121A'), ...two([[50, 76], [43, 78], [46, 90], [50, 93]], '#46C9D1', '#1B7E88')],
    slit: both([[33, 45.5], [39.5, 48.5], [39, 63], [35, 59]]) },
  { id: 'mug', name: 'Welder', color: '#C9DB52', light: '#F2FF7A', shape: whole(WELD),
    body: [...two(WELD, '#8A9A2E', '#4F5A16'), ...two([[50, 4], [24, 8], [15, 24], [50, 28]], '#B4C644', '#6E7C20'), [poly([[20, 32], [80, 32], [78, 62], [22, 62]]), '#2B3010'], [poly([[25, 37], [75, 37], [73.5, 57], [26.5, 57]]), PIT], ...two([[36, 70], [47, 72], [47, 76], [38, 74]], '#2B3010', '#2B3010'), ...two([[38, 80], [47, 82], [47, 86], [41, 84]], '#2B3010', '#2B3010'), [disc(12, 44, 6), '#5C6072'], [disc(88, 44, 6), '#383B4A']],
    slit: poly([[28, 41], [72, 41], [71, 52], [29, 52]]) },
  { id: 'kiwi', name: 'Wanderer', color: '#C9A6FF', light: '#E7CBFF', shape: whole(BRIM) + whole(SCARF) + poly([[28, 26], [34, 0], [66, 0], [72, 26]]),
    body: [[poly([[27, 38], [73, 38], [72, 66], [28, 66]]), '#0F0A1C'], ...two(SCARF, '#8A5BD1', '#55318F'), ...two([[50, 62], [30, 56], [24, 72], [50, 84]], '#A87BE8', '#6B42AB'), ...two([[50, 84], [30, 76], [26, 97], [50, 97]], '#6F43B4', '#432473'), ...two([[50, 26], [28, 27], [33, 2], [42, -2], [50, 2]], '#4A3A70', '#2A1F47'), ...two([[50, 26], [28, 27], [29.5, 19], [50, 18]], '#C9A6FF', '#8A5BD1'), ...two(BRIM, '#5B4889', '#352859')],
    slit: both([[31, 45.5], [45, 48], [44, 51], [33, 49.5]]) },
];

/** Which character a saved choice stands for. */
export const visorOf = (id?: string) => Math.max(0, VISORS.findIndex((b) => b.id === id));
/** One character each, for players in the order they joined: a pick belongs to whoever joined first, everyone else gets the next free one. */
export function seatVisors(joined: Array<{ playerId: string; mascot: string }>): Map<string, number> {
  const owner = new Map<number, string>(), visor = new Map<string, number>(), give = (id: string, i: number) => { owner.set(i, id); visor.set(id, i); };
  for (const s of joined) if (!owner.has(visorOf(s.mascot))) give(s.playerId, visorOf(s.mascot));
  /* the two bot characters go last, when a full room leaves nothing else */
  const spare = [...VISORS.keys()].sort((a, b) => Number(BOT_MASCOTS.includes(VISORS[a]!.id)) - Number(BOT_MASCOTS.includes(VISORS[b]!.id)));
  for (const s of joined) if (!visor.has(s.playerId)) {
    const from = spare.indexOf(visorOf(s.mascot)), free = spare.filter((i) => !owner.has(i));
    give(s.playerId, free.find((i) => spare.indexOf(i) > from) ?? free[0] ?? visorOf(s.mascot));
  }
  return visor;
}
/** calm: lit. happy: flaring. worried: narrowed and dim. */
export type Mood = 'calm' | 'worried' | 'happy';
