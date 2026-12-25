{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const wait = ms => new Promise(r => setTimeout(r, ms));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const INK = '#1B1730';

/* ---------- content ---------- */
const TIERS = [['Common', 1], ['Clever', 3], ['Obscure', 8], ['Phantom', 16], ['Drawn Once', 30]];
const PROMPTS = [
  { q: 'Animals that end in K', a: [
    ['Shark', 'Duck', 'Hawk'], ['Elk', 'Yak', 'Skunk', 'Mink', 'Peacock', 'Stork', 'Chipmunk'],
    ['Aardvark', 'Haddock', 'Lark', 'Skink', 'Springbok', 'Woodcock'], ['Dik-dik', 'Gemsbok', 'Whelk', 'Blesbok'], ['Bobolink', 'Grysbok']] },
  { q: 'Countries with no coastline', a: [
    ['Switzerland', 'Austria', 'Nepal'], ['Hungary', 'Mongolia', 'Uganda', 'Bolivia', 'Chad', 'Mali'],
    ['Paraguay', 'Rwanda', 'Laos', 'Zambia', 'Niger', 'Slovakia', 'Ethiopia'], ['Lesotho', 'Bhutan', 'Moldova', 'Andorra', 'Eswatini'], ['Liechtenstein', 'San Marino']] }];
const LONG_Q = 'Famous people born in a country that no longer exists under the name it had on the day they were born';
const NAMES = ['You', 'Ada', 'Tobi', 'Mina', 'Jules', 'Kofi', 'Priya', 'Sam', 'Noor', 'Leo'];
const LONGS = ['You', 'Oluwaseun-Alexandria', 'WWWWWWWWWWWWWWWWWWWW', 'Maximiliana_the_4th!', 'Jules', 'Kwame Nkrumah Jr III', 'Priyadarshini R. Rao', 'Sam', 'Noor al-Din Hassan X', 'Leo'];
const COLS = ['#FFFFFF', '#FF8163', '#7BE0B0', '#5B8CFF', '#FF8FD0', '#C9A6FF', '#FFB13A', '#4FD1D9', '#D8E85A', '#C48F6A'];
const SHAPES = ['M3 38V20a17 17 0 0 1 34 0v18z', 'M4 38V12a8 8 0 0 1 8-8h16a8 8 0 0 1 8 8v26z', 'M2 38C4 14 12 3 20 3s16 11 18 35z', 'M3 38V16l6-12 6 8h10l6-8 6 12v22z', 'M3 38V22c0-5 3-8 6-8 0-7 5-11 11-11s11 4 11 11c3 0 6 3 6 8v16z'];
const CATS = [
  ['countries', 'Countries', '<circle cx="21" cy="21" r="14"/><ellipse cx="21" cy="21" rx="6" ry="14"/><path d="M7 21h28"/>'],
  ['sports', 'Sports', '<circle cx="21" cy="21" r="14"/><path d="M11 11c6 6 6 14 0 20M31 11c-6 6-6 14 0 20"/>'],
  ['movies', 'Movies', '<rect x="7" y="17" width="28" height="18" rx="2"/><path d="m7 16 27-8 1 5-27 8zM15 14l3 4M23 11l3 5"/>'],
  ['famous', 'Famous people', '<rect x="8" y="6" width="26" height="30" rx="2"/><circle cx="21" cy="17" r="5"/><path d="M12 32c1-6 4-8 9-8s8 2 9 8"/>'],
  ['music', 'Music', '<circle cx="13" cy="30" r="5"/><circle cx="29" cy="27" r="5"/><path d="M18 30V11l16-4v20"/>'],
  ['heroes', 'Heroes', '<path d="M7 14c6 3 9 0 14 3 5-3 8 0 14-3 0 10-4 15-14 14C11 29 7 24 7 14z"/><path d="m12 20 5 2M30 20l-5 2"/>'],
  ['korea', 'Korea', '<circle cx="21" cy="21" r="13"/><path d="M8 21c0-7 13-7 13 0s13 7 13 0"/>'],
  ['nigeria', 'Nigeria', '<rect x="6" y="10" width="30" height="22" rx="2"/><path d="M16 10v22M26 10v22"/>'],
  ['animals', 'Animals', '<ellipse cx="21" cy="28" rx="8" ry="6"/><circle cx="10" cy="20" r="3"/><circle cx="17" cy="13" r="3.4"/><circle cx="26" cy="13" r="3.4"/><circle cx="32" cy="20" r="3"/>'],
  ['random', 'Random', '<rect x="8" y="8" width="26" height="26" rx="6"/><circle cx="15" cy="15" r="1.5"/><circle cx="27" cy="27" r="1.5"/><circle cx="21" cy="21" r="1.5"/>'],
  ['hardware', 'Hardware', '<rect x="12" y="12" width="18" height="18" rx="2"/><path d="M16 12V6M26 12V6M16 36v-6M26 36v-6M12 16H6M12 26H6M36 16h-6M36 26h-6"/>'],
  ['software', 'Software', '<rect x="6" y="9" width="30" height="24" rx="3"/><path d="M6 16h30M13 22l4 3-4 3M21 28h7"/>'],
  ['history', 'History', '<path d="M7 15 21 7l14 8zM11 15v15M21 15v15M31 15v15M7 34h28M9 30h24"/>'],
  ['english', 'English', '<path d="m7 32 8-21 8 21M10 25h10"/><circle cx="29" cy="27" r="5"/><path d="M34 21v11"/>']];

/* ---------- drawings ---------- */
const poly = (n, R, r, c = 16) => Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI * i / n - Math.PI / 2, q = i % 2 ? r : R; return `${(c + q * Math.cos(a)).toFixed(1)},${(c + q * Math.sin(a)).toFixed(1)}`; }).join(' ');
/* the pointier the rarer: 0, 2, 3, 5 and 12 points */
const MARK = [
  '<circle cx="16" cy="16" r="9" fill="#fff"/>',
  '<path d="M16 2c9 8 9 20 0 28C7 22 7 10 16 2z" fill="#7BE0B0"/>',
  `<polygon points="${poly(3, 15, 6.5, 16)}" transform="translate(0 2)" fill="#5B8CFF"/>`,
  `<polygon points="${poly(5, 15, 7)}" fill="#FF8FD0"/>`,
  `<polygon points="${poly(12, 15, 10)}" fill="#FFD43A"/>`];
const mark = (t, s = 22, inv) => `<svg width="${s}" height="${s}" viewBox="0 0 32 32"><g stroke="${inv ? '#fff' : INK}" stroke-width="2.6" stroke-linejoin="round">${MARK[t]}</g></svg>`;
const leaf = 'M0 0C-9-3-10-13-4-14c2 0 4 1 4 3 0-2 2-3 4-3 6 1 5 11-4 14z';
const clover = (n, s = 34) => `<svg width="${s}" height="${s}" viewBox="-17 -17 34 36"><path d="M0 0c1 7 3 12 7 16" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>${[0, 120, 240].map((r, i) => `<path class="leaf" d="${leaf}" transform="rotate(${r}) scale(1.05)" fill="${i < n ? '#2FA866' : 'none'}" stroke="${INK}" stroke-width="2" ${i < n ? '' : 'stroke-dasharray="2.5 2.5"'}/>`).join('')}</svg>`;
const head = (p, i, dx = 0, dy = -1) => {
  const out = p.lives < 1;
  return `<svg viewBox="0 0 40 40"><path d="${SHAPES[i % 5]}" fill="${out ? '#D5DAE6' : COLS[i]}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>${out
    ? `<path d="M10 20h7M23 20h7" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`
    : `<g stroke="${INK}" stroke-width="1.6" fill="#fff"><circle cx="14" cy="19" r="5"/><circle cx="26" cy="19" r="5"/></g><g class="pu" fill="${INK}" style="transform:translate(${dx * 2.3}px,${dy * 2.3}px)"><circle cx="14" cy="19" r="2.5"/><circle cx="26" cy="19" r="2.5"/></g>`}</svg>`;
};
const I = (d, w = 26) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = { back: I('<path d="M15 5l-7 7 7 7"/>'), help: I('<path d="M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 18v.1"/>'), menu: I('<path d="M4 7h16M4 12h16M4 17h16"/>'), x: I('<path d="M6 6l12 12M18 6L6 18"/>'),
  snd: I('<path d="M4 9v6h4l5 4V5L8 9zM17 9c1.5 2 1.5 4 0 6"/>'), mute: I('<path d="M4 9v6h4l5 4V5L8 9zM17 10l4 4M21 10l-4 4"/>'), tick: I('<path d="M5 12l5 5 9-10"/>', 14), del: I('<path d="M9 6h11v12H9l-6-6zM12.5 10l4 4M16.5 10l-4 4"/>', 24) };
const glyph = c => `<svg viewBox="0 0 42 42" fill="#fff" stroke="${INK}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="21" cy="21" r="20" fill="var(--sun)" stroke="none"/><g transform="translate(5.3 5.3) scale(.75)">${c[2]}</g></svg>`;
const QR = '__QR__';
const qr = () => { const r = QR.split('/'), n = r.length; return `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" width="190" height="190" role="img" aria-label="QR code to join room WYR4K" style="align-self:center;flex:none" shape-rendering="crispEdges"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path fill="${INK}" d="${r.map((l, y) => [...l].map((c, x) => c === '1' ? `M${x} ${y}h1v1h-1z` : '').join('')).join('')}"/></svg>`; };

/* ---------- sound and touch ---------- */
let ac, mute = false;
const tone = (f, d = .1, v = .15, type = 'sine', to = f, at = 0) => {
  if (mute || !ac) return;
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
};
const S = {
  key: () => tone(520, .04, .05, 'triangle', 420), tap: () => tone(360, .06, .08, 'triangle', 500),
  beat: h => { for (const at of [0, .13]) { tone(150, .13, .22 + h * .2, 'triangle', 55, at); tone(75, .16, .4 + h * .25, 'sine', 42, at); } },
  lane: i => tone([392, 494, 587, 784, 1047][i], .16, .16, 'triangle'), bad: () => { tone(200, .16, .16, 'square', 140); },
  out: () => tone(300, .6, .2, 'sawtooth', 70), turn: () => [392, 587, 784].forEach((f, i) => tone(f, .16, .15, 'triangle', f, i * .08)),
  once: () => [131, 262, 392, 523, 659, 1047].forEach((f, i) => tone(f, 1.6, .12, 'triangle', f, i * .07)), join: () => tone(440, .12, .12, 'triangle', 660) };
const buzz = p => { try { navigator.vibrate?.(p); } catch { /* unsupported */ } };
addEventListener('pointerdown', () => { try { ac ??= new AudioContext(); ac.resume(); } catch { /* no audio */ } }, true);

/* ---------- state ---------- */
const st = { dev: 'desk', scr: 'home', n: 4, long: false, big: false, rm: false };
const G = { players: [], turn: 0, start: 0, dur: 20000, marks: [], used: new Set(), p: 0, round: 0, phase: '', text: '', say: null, hill: null, sheet: null, picks: new Set(['countries', 'movies', 'animals']), mode: 'solo', log: [], run: 0 };
let W = 0, H = 0, ins = [0, 0, 0, 0], L = {};
const app = $('#app'), ui = $('#ui'), marks = $('#marks'), crowd = $('#crowd'), fx = $('#fx'), field = $('#field');
const reduced = () => st.rm || matchMedia('(prefers-reduced-motion:reduce)').matches;
const live = t => { $('#live').textContent = t; };
const me = () => G.players[0], cur = () => G.players[G.turn];
const prompt = () => st.long ? LONG_Q : PROMPTS[G.p].q;
const newPlayers = () => { G.players = (st.long ? LONGS : NAMES).slice(0, st.n).map((n, i) => ({ n, lives: 3, pts: 0, best: null })); };

/* ---------- layout: height first, then width ---------- */
const kind = () => H <= 430 && W > H ? 'short' : W >= 900 ? 'wide' : 'tall';
const sidePanel = () => { const k = kind(); return (k === 'short' && ['home', 'pick', 'lobby', 'over'].includes(st.scr)) || (k === 'wide' && ['pick', 'over'].includes(st.scr)); };

/* the widest letterforms that still fit: short prompts go wide, long prompts go narrow */
function fit(el, max, hi, lines = 6) {
  if (!el) return;
  el.style.overflowWrap = 'normal';
  for (const [top, min, ws] of [[hi, 22, [130, 100, 75]], [30, 18, [55]]]) for (let s = Math.min(hi, top); s >= min; s -= 2) for (const w of ws) {
    el.style.fontSize = s + 'px'; el.style.fontStretch = w + '%';
    if (el.scrollHeight <= max && el.scrollWidth <= el.clientWidth + 1 && el.offsetHeight <= s * 1.03 * lines + 2) return;
  }
  el.style.overflowWrap = 'anywhere'; /* one unbroken word wider than the hill */
}

const key = (c, l = c, cls = '') => `<button class="k ${cls}" data-k="${c}" aria-label="${{ del: 'Delete', ' ': 'Space' }[c] || c}">${l}</button>`;
const rowK = s => `<div class="kr">${[...s].map(c => key(c)).join('')}</div>`;
const kbTall = () => `<div class="keys" data-ob>${rowK('qwertyuiop')}${rowK('asdfghjkl')}<div class="kr">${[...'zxcvbnm'].map(c => key(c)).join('')}${key('del', ICON.del, 'x')}</div><div class="kr">${key('-', '-', 'x')}${key(' ', 'space', 'sp')}${key("'", "'", 'x')}</div></div>`;
const bar = (left, mid = '', right = '') => `<div class="top" data-ob>${left}<div class="now">${mid}</div>${right}</div>`;
const mic = () => `<button class="ic" data-a="mute" aria-label="${mute ? 'Turn sound on' : 'Turn sound off'}" aria-pressed="${mute}">${mute ? ICON.mute : ICON.snd}</button>`;

/* ---------- screens ---------- */
const bot1 = i => `<div>${head({ lives: 3 }, i, i % 2 ? -.7 : .7, -.6)}</div>`;
const art = (...i) => `<span class="art" aria-hidden="true">${i.map(x => typeof x === 'number' ? bot1(x) : x).join('')}</span>`;
const VIEWS = {
  home: () => ({
    top: bar(`<button class="ic" data-a="menu" aria-label="Menu">${ICON.menu}</button>`, '', mic() + `<button class="ic" data-a="help" aria-label="How to play">${ICON.help}</button>`),
    hill: `<h1 class="big1" data-max="150">Wayward</h1><p>Beat the sun with an answer your friends won’t think of. The rarer it is, the further it flies.</p>`,
    dock: `<div class="row acts"><button class="b f1" data-a="room">Start a room${art(1, 2, 3)}</button><button class="b w f1" data-a="join">Join with a code${art(4)}</button></div><div class="row acts"><button class="b w f1" data-a="solo">Play solo${art(0)}</button><button class="b go f1" data-a="daily">Today’s five${art(...[0, 1, 2, 3, 4].map(i => mark(i, 24)))}</button></div>` }),
  pick: () => ({
    top: bar(`<button class="ic" data-a="home" aria-label="Back">${ICON.back}</button>`, '', mic()),
    hill: `<h1 class="big1" data-max="${kind() === 'tall' ? 40 : 54}">${G.picks.size ? `${G.picks.size} ${G.picks.size > 1 ? 'topics' : 'topic'}` : 'Pick a topic'}</h1>`,
    dock: `<div class="pane tiles" id="tiles">${CATS.map(c => `<button class="tile" data-c="${c[0]}" aria-pressed="${G.picks.has(c[0])}"><b>${glyph(c)}<i>${ICON.tick}</i></b><span>${c[1]}</span></button>`).join('')}</div>
      <div class="row foot"><button class="b w" data-a="all">${G.picks.size === CATS.length ? 'Clear' : 'All 14'}</button><button class="b f1" data-a="go" ${G.picks.size ? '' : 'disabled'}>${G.mode === 'room' ? 'Open the room' : 'Play solo'}</button></div>` }),
  lobby: () => ({
    top: bar(`<button class="ic" data-a="home" aria-label="Leave room">${ICON.back}</button>`, '', mic()),
    hill: `<p style="margin:0 0 .2em">Room code</p><h1 class="big1" data-max="120" aria-label="W Y R 4 K">WYR4K</h1><p>${G.players.length} of 10 here</p>`,
    dock: `<div class="row acts"><button class="b w f1" data-a="copy">Copy invite link${art(5)}</button><button class="b w f1" data-a="qr">Show QR code${art(6)}</button></div><div class="row acts"><button class="b w f1" data-a="bot" ${G.players.length > 9 ? 'disabled' : ''}>Add a bot${art(7)}</button><button class="b f1" data-a="start" ${G.players.length < 2 ? 'disabled' : ''}>${G.players.length < 2 ? 'Waiting for one more' : `Start with ${G.players.length}`}${art(...G.players.map((_, i) => i).slice(0, 4))}</button></div>` }),
  play: () => {
    const mine = G.turn === 0, h = G.hill, k = kind(), typing = mine && !h;
    const nxt = G.players[nextSeat()];
    const inp = `<input class="in" id="ans" maxlength="80" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="send" ${k === 'wide' ? '' : 'inputmode="none"'} aria-label="Your answer" placeholder="${k === 'short' ? 'Answer' : 'Type an answer'}" value="${esc(G.text)}">`;
    const send = `<button class="b" data-a="send" ${G.text.trim() ? '' : 'disabled'}>Send</button>`;
    const say = G.say ? `<div class="say pop" role="status" data-ob><span>${esc(G.say.t)}</span>${G.say.d ? `<button data-a="dispute">Count it?</button>` : ''}</div>` : '';
    const react = `<div class="row acts" data-ob><button class="b w f1" data-r="Nice">Nice</button><button class="b w f1" data-r="How?!">How?!</button><button class="b w f1" data-r="Robbed">Robbed</button></div>`;
    let dock = react;
    if (typing) dock = k === 'short'
      ? `<div class="split"><div class="half keys" data-ob>${rowK('qwert')}${rowK('asdfg')}${rowK('zxcvb')}</div><div class="mid" data-ob>${inp}${say || `<div class="row">${send}</div>`}${key(' ', 'space')}</div><div class="half keys" data-ob>${rowK('yuiop')}<div class="kr">${[..."hjkl'"].map(c => key(c)).join('')}</div><div class="kr">${key('n')}${key('m')}${key('-')}${key('del', ICON.del, 'x')}</div></div></div>`
      : `${say}<div class="row wideform">${inp}${send}</div>${k === 'tall' ? kbTall() : ''}`;
    return {
      top: bar(`<button class="ic" data-a="home" aria-label="Leave match">${ICON.back}</button><button class="life" data-a="board" aria-label="${me().lives} lives, ${me().pts} points. Open standings">${clover(me().lives)}<span>${me().pts}<small> pts</small></span></button>`,
        `<div class="tk"><b>${mine ? 'Your turn' : `${esc(cur().n)}’s turn`}</b><span>${nxt === me() ? 'You’re next' : `${esc(nxt.n)} is next`}</span></div>`, `<button class="tkn" data-a="taken" aria-label="${G.used.size} answers taken. Open the list">${G.used.size}<small>taken</small></button>` + mic()),
      hill: h || `<h1 class="big1" data-max="84">${esc(prompt())}</h1>`, dock };
  },
  over: () => {
    const r = [...G.players].sort((a, b) => b.pts - a.pts), w = r[0];
    return {
      top: bar(`<button class="ic" data-a="home" aria-label="Home">${ICON.back}</button>`, '', mic()),
      hill: `<h1 class="big1" data-max="96">${w === me() ? 'You win' : esc(w.n) + ' wins'}</h1><p>${w.best ? `Furthest out: ${esc(w.best.w)}, ${TIERS[w.best.t][0]}` : `${w.pts} points`}</p>`,
      dock: `<div class="pane">${table(r)}<h2 style="margin:20px 0 10px;font-size:1.15em">Nobody said these</h2><div class="lad">${missed().map(([w, t]) => `${mark(t, 28)}<span>${w}</span><span>${TIERS[t][0]} +${TIERS[t][1]}</span>`).join('')}</div></div><div class="row foot"><button class="b w f1" data-a="share">Share</button><button class="b f1" data-a="rematch">Rematch</button></div>` };
  } };
const table = r => r.map((p, i) => `<div class="st"><b class="rk">${i + 1}</b><div style="width:40px;height:40px">${head(p, G.players.indexOf(p))}</div><div class="n">${esc(p.n)} ${st.scr === 'play' ? clover(p.lives, 20) : ''}<small>${p.best ? `${mark(p.best.t, 16)}${esc(p.best.w)}` : 'No answers yet'}</small></div><b>${p.pts}</b></div>`).join('');
const missed = () => PROMPTS[0].a.flatMap((l, t) => l.map(w => [w, t])).filter(([w]) => !G.used.has(w.toLowerCase())).reverse().slice(0, 3);
const SHEETS = {
  help: () => `<h2>Rarer answers fly further</h2><div class="lad">${TIERS.map((t, i) => `${mark(i, 32)}<span>${t[0]}</span><span>+${t[1]}</span>`).join('')}</div><p style="margin:0">The sun is your clock. If it sets before you answer, you lose a clover leaf. Lose all three and you’re out.</p><button class="b" data-a="close">Got it</button>`,
  qr: () => `<h2>Scan to join WYR4K</h2>${qr()}<button class="b" data-a="close">Done</button>`,
  board: () => `<h2>Standings</h2><div>${table([...G.players].sort((a, b) => b.pts - a.pts))}</div><button class="b w" data-a="help">How scoring works</button><button class="b" data-a="close">Back to the game</button>`,
  taken: () => `<h2>${G.marks.length ? 'Already taken' : 'Nothing taken yet'}</h2><div class="lad two">${[...G.marks].sort((a, b) => b.t - a.t).map(m => `${mark(m.t, 26)}<span style="overflow-wrap:anywhere;line-height:1.15">${esc(m.w)}<small style="display:block;font-weight:500">${esc(G.players[m.i].n)}</small></span><span>+${TIERS[m.t][1]}</span>`).join('')}</div><button class="b" data-a="close">Back to the game</button>`,
  menu: () => `<h2>Menu</h2>${['Profile and rating', 'Answer ledger', 'Avatar locker', 'Settings'].map(t => `<button class="b w" data-a="close">${t}</button>`).join('')}<button class="b" data-a="close">Close</button>`,
  join: () => `<h2>Join a room</h2><input class="in" id="code" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Room code" placeholder="5-letter code" style="flex:none;text-transform:uppercase;letter-spacing:.12em"><div class="row"><button class="b w f1" data-a="close">Cancel</button><button class="b f1" data-a="dojoin">Join</button></div>` };

/* ---------- render ---------- */
const place = (el, x, y, w, h) => { el.style.left = x + 'px'; el.style.top = y + 'px'; if (w != null) el.style.width = w + 'px'; if (h != null) el.style.height = h + 'px'; };
function render() {
  const k = kind(), play = st.scr === 'play', v = VIEWS[st.scr](), [it, ir, ib, il] = ins, side = sidePanel();
  const mine = play && G.turn === 0 && G.phase !== 'over';
  const keepTiles = $('#tiles')?.scrollTop, focused = document.activeElement?.id, fk = document.activeElement?.dataset?.c;
  app.className = `app ${k} ${st.big ? 'big' : ''} ${reduced() ? 'rm' : ''} ${mine || ['pick', 'over'].includes(st.scr) ? 'mine' : ''} ${G.phase === 'once' ? 'once' : ''}`;
  ui.innerHTML = `<div class="hill" data-ob>${v.hill}</div>${v.top}<div class="dock ${side ? 'pane' : ''}">${v.dock}</div>${G.sheet ? `<div class="scrim" data-a="close"></div><div class="sheet" role="dialog" aria-modal="true">${SHEETS[G.sheet]()}</div>` : ''}`;
  const top = $('.top', ui), hill = $('.hill', ui), dock = $('.dock', ui), pad = k === 'wide' ? 24 : 10;
  const pw = side ? Math.round(k === 'wide' ? Math.max(440, W * .36) : (W - il - ir) * .5) + ir : 0, FW = W - pw;
  place(top, il + pad, it + (k === 'wide' ? 12 : 2), FW - il - (side ? 0 : ir) - pad * 2);
  /* ground strip under the crowd holds names when there is room */
  const showCrowd = ['lobby', 'play', 'over'].includes(st.scr) && !(k === 'short' && mine && !G.hill);
  const n = G.players.length, cw = Math.min(k === 'wide' ? 1100 : FW, FW) - (il + (side ? 0 : ir)) - 16, slot = Math.min(cw / n, k === 'wide' ? 130 : 110);
  const hs = Math.min(k === 'wide' ? 64 : k === 'short' ? 40 : 46, slot - 3), names = showCrowd ? 24 : 0;
  dock.style.padding = side ? `${it + 10}px ${ir + 14}px ${Math.max(ib, 10)}px 14px` : `${names + 10}px ${Math.max(ir, pad)}px ${Math.max(ib, 10)}px ${Math.max(il, pad)}px`;
  let oy;
  if (side) { place(dock, FW, 0, pw, H); oy = H - Math.max(ib, 8) - names; }
  else {
    dock.style.width = W + 'px';
    if (k === 'wide') $$('.acts,.wideform', dock).forEach(r => { r.style.cssText = 'width:min(760px,100%);margin-inline:auto'; });
    if (st.scr === 'home' && k === 'wide') { dock.style.flexDirection = 'row'; $$('.acts', dock).forEach(r => { r.style.cssText = 'flex:1;width:auto;margin:0'; }); }
    if (st.scr === 'pick') dock.style.height = Math.round(H * .66) + 'px';
    if (st.scr === 'over') dock.style.height = Math.round(H * .56) + 'px';
    oy = H - dock.offsetHeight; place(dock, 0, oy);
  }
  const typeShort = play && k === 'short' && mine && !G.hill;
  if (typeShort) {
    Object.assign(dock.style, { background: 'none', padding: `0 ${Math.max(ir, 6)}px ${Math.max(ib, 6)}px ${Math.max(il, 6)}px` });
    const iw = W - Math.max(il, 6) - Math.max(ir, 6), hw = clamp((iw - 210) / 2, 215, 270);
    $('.split', dock).style.cssText = `display:grid;grid-template-columns:${hw}px 1fr ${hw}px;gap:8px;align-items:stretch`;
    $('.mid', dock).style.cssText = 'display:grid;gap:6px;grid-template-rows:52px 48px 48px;align-content:end';
    $$('.mid .b', dock).forEach(b => { b.style.flex = 1; b.style.minHeight = '48px'; });
    oy = H - dock.offsetHeight; place(dock, 0, oy);
  }
  if (side && !$('.foot', dock)) $$('.acts', dock).forEach(r => { r.classList.add('fill'); });
  const ft = $('.foot', dock), pn = $('.pane', dock);
  if (ft) { dock.style.overflow = 'hidden'; pn.style.flex = '1 1 0'; ft.style.flex = 'none'; }
  /* hill: text sets its height, the bands take what is left */
  const ox = FW / 2 + (side ? il / 2 : 0), topB = it + (k === 'wide' ? 66 : 52), sky = oy - topB;
  const crowdPad = showCrowd ? hs + 8 : 6, track = play ? (k === 'short' ? 46 : k === 'wide' ? 84 : 58) : 0;
  const hw = Math.min(FW - il - (side ? 0 : ir) - (k === 'short' ? 30 : 36), k === 'wide' ? 860 : k === 'short' ? 640 : 600);
  hill.style.width = hw + 'px'; hill.style.paddingBottom = crowdPad + 'px';
  const big1 = $('.big1', hill), rest = hill.offsetHeight - (big1?.offsetHeight || 0);
  const share = play ? (k === 'short' ? .66 : st.big || st.long ? .58 : .5) : .72;
  if (big1) fit(big1, Math.max(26, sky * share - rest - track * .5), Math.min(+big1.dataset.max, k === 'short' ? 44 : k === 'tall' ? 76 : 200), k === 'short' ? 3 : 6);
  const hh = hill.offsetHeight; place(hill, ox - hw / 2, oy - hh);
  const ry0 = Math.min(hh + (k === 'wide' ? 34 : 16), sky - track - 10), rx0 = Math.max(hw * .5 + 30, FW * (k === 'wide' ? .36 : .56));
  const step = Math.max(6, (sky - ry0 - track + (k === 'wide' ? 40 : 16)) / 5);
  L = { k, ox, oy, rx0, ry0, track, step, stepx: Math.max(step * 1.35, FW * .07), FW, topB, hs, side, il, ir: side ? 0 : ir, sunR: track * .44, hill: [ox - hw / 2, oy - hh - 3, ox + hw / 2, oy], txt: textBox(big1, ox, oy - hh) };
  geom(); drawMarks(); drawCrowd(showCrowd, n, slot, hs, ox, oy, names);
  drawSun();
  const sh = $('.sheet', ui);
  if (sh) { const sw = k === 'wide' ? 440 : k === 'short' ? Math.min(420, W - il - ir - 24) : W; sh.style.maxHeight = (k === 'tall' ? H * .86 : H - 16) + 'px'; sh.style.borderRadius = k === 'tall' ? '26px 26px 0 0' : '26px'; if (k === 'tall') sh.style.paddingBottom = Math.max(ib, 18) + 'px'; sh.style.width = sw + 'px'; sh.style.left = (W - sw) / 2 + 'px'; sh.style.top = (k === 'tall' ? H - sh.offsetHeight : k === 'short' && $('input', sh) ? 8 : (H - sh.offsetHeight) / 2) + 'px'; $('.scrim', ui).style.zIndex = 5; sh.style.zIndex = 6; }
  ui.style.zIndex = G.sheet ? 5 : 'auto'; crowd.style.zIndex = G.sheet ? 0 : 2;
  if (keepTiles) $('#tiles') && ($('#tiles').scrollTop = keepTiles);
  if (focused === 'ans' || (mine && k === 'wide' && !G.sheet)) { const a = $('#ans'); if (a) { a.focus({ preventScroll: true }); a.setSelectionRange(a.value.length, a.value.length); } }
  else if (fk) $(`[data-c="${fk}"]`)?.focus({ preventScroll: true });
  if (G.sheet) ($('.sheet input') || $('.sheet .b:last-of-type'))?.focus({ preventScroll: true });
}

function textBox(el, ox, y) { if (!el) return null; const q = document.createRange(); q.selectNodeContents(el); const w = q.getBoundingClientRect().width / ($('#stage').dataset.scale || 1); return { x0: ox - w / 2, x1: ox + w / 2, y }; }
/* field geometry eases between screens so one world carries through the whole app */
let g = null, tgt = null;
const lane = (i, q = g) => ({ rx: q.rx0 + (i + .5) * q.stepx + q.track * .9, ry: q.ry0 + q.track + (i + .5) * q.step });
function geom() { tgt = { ox: L.ox, oy: L.oy, rx0: L.rx0, ry0: L.ry0, step: L.step, stepx: L.stepx, track: L.track }; if (!g || reduced()) g = { ...tgt }; paint(); }
function paint() {
  const dial = st.scr === 'pick' ? wedges() : '';
  const el = (rx, ry, c) => `<ellipse cx="${g.ox}" cy="${g.oy}" rx="${rx}" ry="${ry}" class="${c}"/>`;
  field.innerHTML = `<rect class="g" width="${W}" height="${H}"/><path class="s" id="sw"/>${dial || [4, 3, 2, 1, 0].map(i => el(g.rx0 + g.track * .9 + (i + 1) * g.stepx, g.ry0 + g.track + (i + 1) * g.step, 'band')).join('')}${g.track ? el(g.rx0 + g.track * .9, g.ry0 + g.track, 'band') : ''}<line class="hand" id="hand" visibility="hidden"/>${el(g.rx0, g.ry0, dial ? 'cap' : 'band lit')}<rect x="0" y="${g.oy}" width="${W}" height="${H}" fill="#fff"/><rect x="0" y="${g.oy - 1.5}" width="${L.side ? L.FW : W}" height="3" fill="${INK}"/>`;
}
/* category pick: the sky splits into one slice per topic */
function wedges() {
  const c = CATS.filter(c => G.picks.has(c[0])), n = c.length, R = Math.hypot(W, H), fills = ['var(--sun)', 'var(--sun-spent)', 'var(--sky)', '#7BE0B0'];
  if (!n) return '';
  const r = (g.ry0 + (L.oy - L.topB)) / 2 + 4, rx = Math.min(L.FW / 2 - 34, r * 1.35), s = Math.min(L.k === 'wide' ? 150 : 66, Math.PI * r / n * .82, (L.oy - L.topB - g.ry0) * .8);
  return c.map((c, i) => {
    const a = Math.PI * (1 - i / n), b = Math.PI * (1 - (i + 1) / n), m = (a + b) / 2, P = t => `${g.ox + R * Math.cos(t)} ${g.oy - R * Math.sin(t)}`;
    const f = fills[i === n - 1 && n % 4 === 1 && n > 1 ? 1 : i % 4];
    return `<path d="M${g.ox} ${g.oy}L${P(a)}L${P(m)}L${P(b)}z" fill="${f}" stroke="${INK}" stroke-width="3"/>${s > 15 ? `<g transform="translate(${g.ox + rx * Math.cos(m) - s / 2} ${Math.min(g.oy - Math.max(r * Math.sin(m), s * .8), g.oy - g.ry0 * Math.sqrt(Math.max(0, 1 - (rx * Math.cos(m) / g.rx0) ** 2)) - s * .55) - s / 2}) scale(${s / 42})" fill="#fff" stroke="${INK}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${c[2]}</g>` : ''}`;
  }).join('');
}
const cx2 = document.createElement('canvas').getContext('2d'), tw = (t, px) => { cx2.font = `600 ${px}px "Instrument Sans"`; return Math.ceil(cx2.measureText(t).width); };
const short = (n, w) => { n = n.split(/[ _-]/)[0]; if (tw(n, 14) <= w) return n; while (n.length > 1 && tw(n + '…', 14) > w) n = n.slice(0, -1); return n + '…'; };
const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
function drawMarks() {
  if (st.scr === 'pick') { marks.innerHTML = ''; return; }
  const q = tgt, sc = $('#stage').dataset.scale || 1, base = app.getBoundingClientRect(), boxes = [];
  $$('.top,.dock [data-ob]', ui).forEach(e => { const r = e.getBoundingClientRect(); boxes.push([(r.left - base.left) / sc - 4, (r.top - base.top) / sc - 2, (r.right - base.left) / sc + 4, (r.bottom - base.top) / sc + 2]); });
  boxes.push(L.hill);
  const lo = L.il + 6, hiX = L.FW - L.ir - 6, fs = st.big ? 1.15 : 1, small = q.step < 25, s = small ? clamp(q.step, 16, 20) : L.k === 'wide' ? 30 : 22;
  if (st.scr === 'play' && !G.hill) for (let f = 0; f <= 1; f += .03) { const [x, y] = sunPos(f, q); const o = L.sunR * 1.25; boxes.push([x - o, y - o, x + o, y + o]); }
  let html = '';
  if (q.step >= 17) for (let i = 0; i < 5; i++) {
    const { rx, ry } = lane(i, q), t = `${TIERS[i][0]} +${TIERS[i][1]}`, ms = L.k === 'wide' ? 18 : 14, w = ms + 5 + tw(t, L.k === 'wide' ? 15 : 13), x = Math.max(L.k === 'wide' ? lo + 18 : lo, q.ox - rx * .97);
    const dx = x + w / 2 - q.ox; if (Math.abs(dx) >= rx) continue;
    const y = q.oy - ry * Math.sqrt(1 - (dx / rx) ** 2), b = [x, y - 10, x + w + 4, y + 10];
    if (y > q.oy - 14 || b[1] < 4 || boxes.some(o => hit(b, o))) continue;
    boxes.push(b); html += `<div class="lane" style="left:${x}px;top:${y - 9}px">${mark(i, ms, G.phase === 'once')}${t}</div>`;
  }
  const src = st.scr === 'home' ? HOME : st.scr === 'lobby' ? CATS.filter(c => G.picks.has(c[0])).slice(0, 8).map((c, i) => ({ t: 1 + i % 3, w: c[1], g: c })) : G.marks;
  const px = small ? 13 : L.k === 'wide' ? 16.5 : 14 * fs, bh = small ? 10 : L.k === 'wide' ? 15 : 13, rows = q.step > bh * 4 ? [-.22, .22, 0] : [0];
  const strip = L.k === 'short' && st.scr === 'play' && q.step < 17; let sx = lo + 8, left = 0;
  [...src].reverse().forEach((m, n) => {
    const sz = m.g ? s * 1.5 : s, w = sz + 7 + Math.min(tw(m.w, px) + 2, L.k === 'wide' ? 280 : 170);
    const put = (x, y) => { html += `<div class="mk" style="left:${x}px;top:${y - bh}px;height:${bh * 2}px;font-size:${px}px;width:${w}px;${G.fly === m ? 'opacity:0' : ''}">${m.g ? glyph(m.g).replace('<svg', `<svg width="${sz}" height="${sz}"`) : mark(m.t, sz, G.phase === 'once')}<span>${esc(m.w)}</span></div>`; };
    if (strip) { if (left || sx + w > hiX - 76) { left++; return; } put(sx, L.topB + 8); sx += w + 14; return; } /* no room for bands: one readable row */
    const { rx } = lane(m.t, q), want = q.ox + ((n * .37 + m.t * .23) % 1 - .5) * (hiX - lo) * .7;
    for (let d = 0; d < L.FW; d += 7) for (const sg of d ? [1, -1] : [1]) for (const jy of rows) {
      const x = want + d * sg - w / 2, u = (x + w / 2 - q.ox) / rx; if (Math.abs(u) >= 1) continue;
      const y = q.oy - lane(m.t + jy, q).ry * Math.sqrt(1 - u * u), b = [x, y - bh, x + w, y + bh];
      if (x < lo || x + w > hiX || b[1] < 2 || b[3] > q.oy - (st.scr === 'home' ? 4 : L.hs + 10) || boxes.some(o => hit(b, o))) continue;
      boxes.push([b[0] - 8, b[1] - 1, b[2] + 8, b[3] + 1]); return put(x, y);
    }
    left++;
  });
  if (left && st.scr === 'play') html += `<div class="more" style="right:${L.FW - hiX}px;top:${L.topB + 2}px">+${left} more</div>`;
  marks.innerHTML = html;
}
function drawCrowd(on, n, slot, hs, ox, oy, names) {
  if (!on) { crowd.innerHTML = ''; crowd.dataset.n = ''; return; }
  $$('.gh', crowd).forEach(e => e.remove());
  if (st.scr === 'lobby') { slot = Math.min(slot, (L.FW - L.il - L.ir - 16) / 10, 130); hs = Math.min(hs, slot - 3); }
  const N = st.scr === 'lobby' ? 10 : n;
  if (crowd.dataset.n !== String(n)) { crowd.innerHTML = G.players.map(() => '<div class="who"></div>').join('') + G.players.map(() => '<div class="nm"></div>').join(''); crowd.dataset.n = n; }
  const all = slot >= 82, act = st.scr === 'play' ? G.turn : st.scr === 'over' ? G.players.indexOf([...G.players].sort((a, b) => b.pts - a.pts)[0]) : -1, x0 = ox - slot * N / 2;
  const w = $$('.who:not(.gh)', crowd), nm = $$('.nm', crowd);
  for (let i = n; i < N; i++) crowd.insertAdjacentHTML('beforeend', `<div class="who gh" style="left:${x0 + slot * (i + .5) - hs / 2}px;top:${oy - hs * .95}px;width:${hs}px;height:${hs}px"><svg viewBox="0 0 40 40"><path d="${SHAPES[i % 5]}" fill="#fff" fill-opacity=".5" stroke="${INK}" stroke-opacity=".55" stroke-width="2" stroke-dasharray="4 4"/></svg></div>`);
  G.players.forEach((p, i) => {
    const cx = x0 + slot * (i + .5), a = i === act, s = a ? Math.min(hs * 1.12, slot) : hs;
    w[i].className = 'who' + (a && p.lives ? ' act' : ''); place(w[i], cx - s / 2, oy - s * .95, s, s);
    const dx = act < 0 ? (cx < ox ? .5 : -.5) : a ? 0 : Math.sign(act - i), sig = `${p.lives > 0}${dx}${a}`;
    if (w[i].dataset.sig !== sig) { w[i].innerHTML = head(p, i, dx * .8, a || act < 0 ? -.9 : -.1); w[i].dataset.sig = sig; }
    const show = true, nw = all ? slot - 8 : slot, nx = cx - nw / 2;
    nm[i].className = 'nm' + (a ? ' a' : ''); nm[i].textContent = all ? p.n : short(p.n, slot + 1); place(nm[i], nx, oy + 5, nw);
    
  });
}

/* the sun crosses the hill; the hand behind it wipes the sky */
let sunEl = null, frac = 0;
function drawSun() {
  if (st.scr !== 'play' || G.hill) { sunEl?.remove(); sunEl = null; $('#sw')?.setAttribute('d', ''); $('#hand')?.setAttribute('visibility', 'hidden'); return; }
  if (!sunEl) { sunEl = document.createElement('div'); sunEl.id = 'sun'; fx.append(sunEl); }
  const d = L.sunR * 2; Object.assign(sunEl.style, { width: d + 'px', height: d + 'px', fontSize: d * .46 + 'px' });
  sunAt(frac);
}
function sunPos(f, g) {
  const r = L.sunR, a = g.rx0 + g.track * .45, b = g.ry0 + g.track * .5, x0 = L.il + r + 8, x1 = L.FW - L.ir - r - 8, x = x0 + (x1 - x0) * f, u = clamp((x - g.ox) / a, -.999, .999);
  let y = Math.min(g.oy - b * Math.sqrt(1 - u * u), g.oy - r - 6 - (L.k === 'short' && G.turn === 0 ? 0 : L.hs));
  if (L.txt) y = Math.min(y, L.txt.y - r - 5 + Math.max(0, L.txt.x0 - x - r, x - r - L.txt.x1) * 1.1); /* never over the question */
  return [x, y];
}
function sunAt(f) {
  if (!sunEl || !g) return;
  const r = L.sunR, [x, y] = sunPos(f, g);
  sunEl.style.left = x - r + 'px'; sunEl.style.top = y - r + 'px';
  const an = Math.atan2(g.oy - y, x - g.ox), R = W + H, hx = g.ox + R * Math.cos(an), hy = g.oy - R * Math.sin(an);
  $('#sw')?.setAttribute('d', `M${g.ox} ${g.oy}L${-R} ${g.oy}L${-R} ${-R}L${Math.max(hx, -R)} ${-R}L${hx} ${hy}z`);
  const h = $('#hand'); if (h) { h.setAttribute('visibility', 'visible'); h.setAttribute('x1', x); h.setAttribute('y1', y); h.setAttribute('x2', x + Math.cos(an) * r * 1.3); h.setAttribute('y2', y - Math.sin(an) * r * 1.3); }
}

/* ---------- turn loop ---------- */
let lastBeat = 0, lastSec = -1;
function frame(t) {
  if (g && tgt) {
    let moving = false; for (const k in tgt) { const d = tgt[k] - g[k]; if (Math.abs(d) > .4) { g[k] += d * .16; moving = true; } else g[k] = tgt[k]; }
    if (moving) { paint(); if (sunEl) sunAt(frac); }
  }
  if (st.scr === 'play' && G.phase === 'live' && !G.sheet) {
    const left = G.start + G.dur - performance.now(); frac = clamp(1 - left / G.dur, 0, 1); sunAt(frac);
    const s = Math.max(0, Math.ceil(left / 1000)), mine = G.turn === 0;
    if (s !== lastSec) { lastSec = s; sunEl && (sunEl.textContent = s); if (mine && (s === 10 || s === 5)) live(`${s} seconds left`); const hot = mine && s <= 5; sunEl?.classList.toggle('hot', hot); app.classList.toggle('hot', hot); const gh = $('#ghost'); gh.textContent = hot ? s : ''; if (hot) { const h = Math.min(L.oy - L.topB - L.hill[3] + L.hill[1], 460); gh.style.cssText = `font-size:${h * 1.15}px;left:${L.ox - 400}px;top:${L.topB}px;height:${h}px`; } }
    if (mine) {
      const heat = clamp(1 - left / 12000, 0, 1), gap = 1050 - heat * 700;
      if (left < 12000 && left > 0 && t - lastBeat > gap) {
        lastBeat = t; S.beat(heat); buzz(left < 5000 ? [30, 60, 30] : 18);
        if (!reduced()) {
          sunEl?.animate([{ transform: 'scale(1)' }, { transform: `scale(${1.1 + heat * .22})` }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
          app.animate([{ boxShadow: 'none' }, { boxShadow: `inset 0 0 0 ${4 + heat * 10}px #C8321A` }, { boxShadow: 'none' }], { duration: 300 });
          if (left < 5000) for (const e of [$('.hill', ui), $('.in', ui), $('#ghost')]) e?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.035)' }, { transform: 'scale(1)' }], { duration: 260 });
          field.animate([{ transform: 'scale(1)' }, { transform: `scale(${1 + heat * .02})` }, { transform: 'scale(1)' }], { duration: 280, easing: 'ease-out' });
        }
      }
    }
    if (left <= 0) timeout();
  } else if (st.scr === 'play' && G.phase === 'live') G.start += t - (frame.p ?? t); /* a sheet pauses the demo clock */
  frame.p = t; requestAnimationFrame(frame);
}
const nextSeat = () => { for (let i = 1; i <= G.players.length; i++) { const j = (G.turn + i) % G.players.length; if (G.players[j].lives > 0) return j; } return G.turn; };
const alive = run => run === G.run && st.scr === 'play';
function begin(seat, dur = 20000, at = 0) {
  G.turn = seat; G.dur = dur; G.start = performance.now() - at; G.phase = 'live'; G.hill = null; G.say = null; G.text = ''; frac = at / dur; lastSec = -1; lastBeat = 0;
  const run = ++G.run; $('#ghost').textContent = ''; render();
  if (seat === 0) { S.turn(); buzz([20, 40, 40]); live(`Your turn. ${prompt()}`); if (!reduced()) app.animate([{ transform: 'scale(1.03)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'cubic-bezier(.2,.9,.25,1)' }); }
  else { live(`${cur().n}’s turn`); bot(run); }
}
async function bot(run) {
  await wait(2600 + Math.random() * 3600); while (alive(run) && G.sheet) await wait(300);
  if (!alive(run)) return;
  if (Math.random() < .1) return timeout();
  const pool = PROMPTS[G.p].a.flatMap((l, t) => l.map(w => [w, t])).filter(([w]) => !G.used.has(w.toLowerCase()));
  const r = Math.random(), t = r < .3 ? 0 : r < .62 ? 1 : r < .86 ? 2 : 3, c = pool.filter(x => x[1] === t);
  const p = (c.length ? c : pool)[Math.floor(Math.random() * (c.length || pool.length))];
  p ? reveal(p[0], p[1]) : timeout();
}
async function reveal(w, t) {
  const run = ++G.run, p = cur(), mine = G.turn === 0, rm = reduced(), m = { t, w, i: G.turn };
  G.phase = 'reveal'; G.used.add(w.toLowerCase()); G.marks.push(m); G.fly = m; G.text = ''; G.say = null;
  const show = i => `<div class="sum">${mark(i, 40)}<span>${TIERS[i][0]}</span><span>+${TIERS[i][1]}</span></div><p style="font-size:1.25em;font-weight:700;overflow-wrap:anywhere">${esc(w)}</p>`;
  $('#ghost').textContent = ''; G.hill = show(rm ? t : 0); render();
  const f = document.createElement('div'); f.className = 'mk'; f.style.transition = 'none'; fx.append(f);
  const size = L.k === 'wide' ? 64 : 44, at = i => [tgt.ox - size / 2, tgt.oy - (i < 0 ? tgt.ry0 : lane(i, tgt).ry) - size / 2];
  if (!rm) for (let i = 0; i <= t; i++) {
    const [ax, ay] = at(i - 1), [bx, by] = at(i); place(f, bx, by, size, size); f.innerHTML = mark(i, size);
    f.animate([{ transform: `translate(${ax - bx}px,${ay - by}px) scale(.8)` }, { transform: 'scale(1.15)' }, { transform: 'scale(1)' }], { duration: 230 + i * 45, easing: 'cubic-bezier(.3,.8,.4,1)' });
    $('.hill', ui).innerHTML = show(i); S.lane(i); buzz(10 + i * 8);
    await wait(250 + i * 55); if (!alive(run)) return f.remove();
  } else S.lane(t);
  p.pts += TIERS[t][1]; if (!p.best || t > p.best.t) p.best = m;
  if (t === 4) { G.phase = 'once'; S.once(); buzz([60, 50, 60, 50, 160]); }
  live(`${p.n}: ${w}. ${TIERS[t][0]}, ${TIERS[t][1]} points`);
  G.hill = `<div class="sum pop">${mark(t, 40, t === 4)}<span>${TIERS[t][0]}</span><span>+${TIERS[t][1]}</span></div><p style="font-size:1.25em;font-weight:700;overflow-wrap:anywhere">${esc(w)}</p>${t === 4 ? '<p>Nobody has ever played this before.</p>' : ''}`;
  G.fly = null; f.remove(); render();
  if (t === 4 && !rm) burst();
  await wait(t === 4 ? 3400 : mine ? 1700 : 1300); while (alive(run) && G.sheet) await wait(300);
  if (alive(run) && !G.hold) next();
}
function burst() {
  const b = document.createElement('div'); b.className = 'boom'; const s = Math.hypot(W, H) * 1.2, y = L.oy - L.ry0 * .5;
  b.innerHTML = `<svg width="${s}" height="${s}" viewBox="0 0 32 32"><polygon points="${poly(12, 16, 9)}" fill="#FFD43A"/></svg>`; place(b, L.ox - s / 2, y - s / 2, s, s); app.insertBefore(b, marks);
  b.animate([{ transform: 'scale(0) rotate(0)', opacity: 1 }, { transform: 'scale(.75) rotate(30deg)', opacity: 1, offset: .35 }, { transform: 'scale(1.2) rotate(50deg)', opacity: 0 }], { duration: 1100, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' }).onfinish = () => b.remove();
}
async function timeout() {
  const run = ++G.run, p = cur(); G.phase = 'out'; p.lives--; S.out(); buzz(220);
  G.hill = `<div class="pop" style="display:flex;justify-content:center">${clover(p.lives, L.k === 'short' ? 60 : 84)}</div><div class="sum" style="font-size:1.7em;margin-top:.2em">${p.lives ? 'The sun set' : 'Out of leaves'}</div><p>${esc(p.n)} ${p === me() ? 'have' : 'has'} ${p.lives} ${p.lives === 1 ? 'leaf' : 'leaves'} left.</p>`;
  $('#ghost').textContent = ''; live(`Time’s up. ${p.n}, ${p.lives} leaves left`); render();
  await wait(1900); if (alive(run)) next();
}
function next() {
  if (G.players.filter(p => p.lives > 0).length < 2) return go('over');
  const s = nextSeat(); if (s <= G.turn) G.round++;
  if (G.round >= 6) return go('over');
  if (G.round === 3 && s <= G.turn) { G.p = 1; G.marks = []; }
  G.turn = s; begin(s, s === 0 ? Math.max(12000, 20000 - G.round * 1500) : 20000);
}
function submit() {
  const w = G.text.trim(); if (!w || G.phase !== 'live' || G.turn) return;
  const n = w.toLowerCase().replace(/[^a-z]/g, ''), all = PROMPTS[G.p].a;
  if ([...G.used].some(u => u.replace(/[^a-z]/g, '') === n)) return no(L.k === 'short' ? 'Already taken' : `${w} is taken. Try another.`);
  for (let t = 0; t < 5; t++) { const f = all[t].find(a => a.toLowerCase().replace(/[^a-z]/g, '') === n); if (f) return reveal(f, t); }
  no(L.k === 'short' ? 'Not on the list' : `${w} isn’t on the list.`, true);
}
function no(t, d) { G.say = { t, d }; S.bad(); buzz([40, 30, 40]); live(t); render(); if (!reduced()) $('#ans')?.animate([0, -9, 8, -5, 3, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 280 }); }
function type(c) {
  if (G.phase !== 'live' || G.turn) return; S.key(); buzz(5);
  G.text = c === 'del' ? G.text.slice(0, -1) : (G.text + c).slice(0, 80); sync();
}
function sync() {
  const a = $('#ans'); if (a && a.value !== G.text) a.value = G.text; if (a) a.scrollLeft = 1e5;
  if (G.say) { G.say = null; render(); } const b = $('[data-a=send]'); if (b) b.disabled = !G.text.trim();
}

/* ---------- navigation ---------- */
const HOME = [[0, 'Shark'], [0, 'Duck'], [1, 'Yak'], [1, 'Chipmunk'], [1, 'Peacock'], [2, 'Springbok'], [2, 'Skink'], [3, 'Dik-dik'], [4, 'Bobolink'], [0, 'Hawk'], [2, 'Aardvark'], [3, 'Whelk']].map(([t, w]) => ({ t, w }));
const seed = k => { newPlayers(); G.used = new Set; G.marks = []; G.p = 0; G.round = 0; G.log = [];
  if (k) [[0, 'Shark'], [1, 'Yak'], [2, 'Skink'], [0, 'Duck'], [1, 'Chipmunk'], [3, 'Dik-dik'], [2, 'Springbok'], [1, 'Peacock']].forEach(([t, w], j) => { const i = (j + 1) % st.n, p = G.players[i], m = { t, w: st.long && j === 6 ? 'Lesser long-nosed springbok of the western Kalahari' : w, i }; G.marks.push(m); G.used.add(w.toLowerCase()); p.pts += TIERS[t][1]; if (!p.best || t > p.best.t) p.best = m; }); };
function go(s) {
  G.run++; G.sheet = null; G.hill = null; G.phase = ''; G.fly = null; G.hold = false; fx.innerHTML = ''; sunEl = null; $$('.boom').forEach(b => b.remove());
  $('#ghost').textContent = ''; const was = st.scr; st.scr = s; render();
  if (was !== s && !reduced()) [$('.hill', ui), $('.dock', ui)].forEach((e, i) => e?.animate([{ opacity: 0, transform: `translateY(${i ? 24 : 40}px)` }, { opacity: 1, transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.9,.25,1)' }));
}
function jump(s) {
  G.round = 0;
  if (s === 'home' || s === 'pick') return go(s);
  if (s === 'lobby') { seed(); return go(s); }
  seed(true); if (s === 'over') { G.players[0].pts += 3; G.players[0].best ??= { t: 1, w: 'Elk' }; return go('over'); }
  go('play'); if (s === 'turn') begin(0, 20000, 5000); if (s === 'wait') begin(1, 20000, 3000);
  if (s === 'reveal') { begin(0, 20000, 6000); G.hold = true; reveal('Gemsbok', 3); } if (s === 'once') { begin(0, 20000, 6000); G.hold = true; reveal('Bobolink', 4); }
}
let toastT;
const toast = t => { $('#toast')?.remove(); const e = document.createElement('div'); e.id = 'toast'; e.className = 'b pop'; e.textContent = t; e.style.cssText = `position:absolute;z-index:9;top:${L.topB + 6}px;left:50%;translate:-50%;width:max-content;max-width:88%`; app.append(e); live(t); clearTimeout(toastT); toastT = setTimeout(() => e.remove(), 1800); };
const ACT = {
  home: () => go('home'), room: () => { G.mode = 'room'; go('pick'); }, solo: () => { G.mode = 'solo'; go('pick'); }, daily: () => { seed(); go('play'); begin(0); },
  go: () => { seed(); if (G.mode === 'room') { G.players.length = 1; go('lobby'); joinIn(); } else { G.players.length = 2; go('play'); begin(0); } },
  start: () => { go('play'); begin(0); }, rematch: () => { seed(); go('play'); begin(0); },
  bot: () => { if (G.players.length < 10) { G.players.push({ n: (st.long ? LONGS : NAMES)[G.players.length], lives: 3, pts: 0, best: null }); S.join(); buzz(15); render(); } },
  all: () => { G.picks = new Set(G.picks.size === CATS.length ? [] : CATS.map(c => c[0])); render(); },
  copy: () => { navigator.clipboard?.writeText('Join my Wayward room: WYR4K').catch(() => {}); toast('Invite copied'); }, share: () => { navigator.clipboard?.writeText('I played Wayward').catch(() => {}); toast('Result copied'); },
  help: () => open('help'), qr: () => open('qr'), board: () => open('board'), taken: () => open('taken'), menu: () => open('menu'), join: () => open('join'), close: () => open(null),
  dojoin: () => { if ($('#code').value.trim().length < 5) { $('#code').focus(); return toast('Codes have 5 characters'); } seed(); go('lobby'); }, dispute: () => { G.say = { t: 'Sent for review. Try another.' }; render(); },
  mute: () => { mute = !mute; render(); if (!mute) S.tap(); }, send: submit };
const open = s => { G.sheet = s; render(); };
async function joinIn() { const run = G.run; for (let i = 1; i < st.n; i++) { await wait(900); if (run !== G.run || st.scr !== 'lobby') return; ACT.bot(); toast(`${G.players.at(-1).n} joined`); } }
app.addEventListener('click', e => {
  const b = e.target.closest('[data-a],[data-k],[data-c],[data-r]'); if (!b || b.disabled) return; const d = b.dataset;
  if (d.k) return type(d.k); S.tap(); buzz(8);
  if (d.c) { G.picks.has(d.c) ? G.picks.delete(d.c) : G.picks.add(d.c); return render(); }
  if (d.r) return toast(d.r); ACT[d.a]?.();
});
app.addEventListener('input', e => { if (e.target.id === 'ans') { G.text = e.target.value; S.key(); sync(); } });
app.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'ans') { e.preventDefault(); submit(); } if (e.key === 'Enter' && e.target.id === 'code') ACT.dojoin(); if (e.key === 'Escape' && G.sheet) open(null);
  if (e.key === 'Tab' && G.sheet) { const f = $$('.sheet button,.sheet input'), i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); } });

/* ---------- device frame ---------- */
const DEV = { desk: [1440, 900, [0, 0, 0, 0]], port: [390, 844, [47, 0, 34, 0], [130, 11, 130, 30]], land: [844, 390, [0, 47, 21, 47], [11, 130, 30, 130]], se: [667, 375, [0, 0, 0, 0]] };
function size() {
  const w = $('#wrap').clientWidth, h = $('#wrap').clientHeight, s = $('#stage'), d = DEV[st.dev], nt = $('#notch');
  if (d) {
    [W, H, ins] = d; const m = 20, k = Math.min(1, (w - m * 2) / W, (h - m * 2) / H);
    s.style.cssText = `width:${W}px;height:${H}px;left:${(w - W * k) / 2}px;top:${Math.max(m, (h - H * k) / 2)}px;transform:scale(${k})`; s.dataset.scale = k; s.className = 'framed' + (d[3] ? '' : ' flat');
    nt.style.display = d[3] ? 'block' : 'none'; if (d[3]) place(nt, d[3][0], d[3][1], d[3][2], d[3][3]);
  } else {
    const c = getComputedStyle($('#probe')), p = x => parseFloat(c['padding' + x]) || 0; [W, H] = [w, h]; ins = [0, p('Right'), p('Bottom'), p('Left')];
    s.style.cssText = `width:${w}px;height:${h}px`; s.dataset.scale = 1; s.className = ''; nt.style.display = 'none';
  }
  field.setAttribute('viewBox', `0 0 ${W} ${H}`); g = null; render();
}
for (const [id, k, f] of [['dev', 'dev'], ['scr', 'scr'], ['n', 'n'], ['long', 'long'], ['big', 'big'], ['rm', 'rm']]) $('#d-' + id).addEventListener('change', e => {
  const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value; if (k !== 'scr') st[k] = k === 'n' ? +v : v;
  if (k === 'dev') size(); if (k !== 'dev') jump($('#d-scr').value);
});
if (innerWidth < 900) st.dev = 'full';
$('#d-dev').value = st.dev; newPlayers();
new ResizeObserver(size).observe($('#wrap')); size(); document.fonts?.ready.then(() => render()); requestAnimationFrame(frame);
window.demo = { st, G, jump, size, render, set: o => { Object.assign(st, o); size(); }, submit: w => { G.text = w; submit(); } };
}
