// node film.cjs <outdir> [size]: films the demo's real play screen reacting: typing, a wrong answer, a taken one, a good one, a rare one, time running out. Run after app-demo/build.mjs
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), [, , out, size = 'port'] = process.argv, [w, h] = { port: [390, 844], land: [844, 390], desk: [1440, 900] }[size];
const type = async (p, word, gap = 130) => { const f = p.getByLabel('Your answer'); await f.fill(''); for (let i = 1; i <= word.length; i++) { await f.fill(word.slice(0, i)); await p.waitForTimeout(gap); } };
const SCENES = {
  answers: ['turn,4', async (p) => { await type(p, 'zzqx'); await p.keyboard.press('Enter'); await p.waitForTimeout(1100); await type(p, 'ghana'); await p.keyboard.press('Enter'); await p.waitForTimeout(1300); await type(p, 'angola'); await p.keyboard.press('Enter'); await p.waitForTimeout(2300); }],
  rare: ['reveal,4', async (p) => p.waitForTimeout(2600)],
  time: ['late,4', async (p) => p.waitForTimeout(8300)],
};
(async () => {
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] }); fs.mkdirSync(out, { recursive: true });
  for (const [name, [hash, run]] of Object.entries(SCENES)) {
    const p = await b.newPage({ viewport: { width: w, height: h } }), frames = []; p.on('pageerror', (e) => console.log(name, e.message)); await p.goto(`file://${path.resolve(__dirname, '../app-demo/dist/app.html')}#${hash}`); await p.waitForTimeout(name === 'answers' ? 900 : 150);
    const cdp = await p.context().newCDPSession(p); cdp.on('Page.screencastFrame', (e) => { frames.push([e.metadata.timestamp, e.data]); cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}); });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88 }); await run(p); await cdp.send('Page.stopScreencast'); await p.close();
    const dir = path.join(out, `${size}-${name}`); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir); let list = '';
    frames.forEach(([t, d], i) => { const f = path.join(dir, `${String(Math.round((t - frames[0][0]) * 1000)).padStart(5, '0')}.jpg`); fs.writeFileSync(f, Buffer.from(d, 'base64')); list += `file '${path.resolve(f)}'\nduration ${Math.max(0.005, (frames[i + 1]?.[0] ?? t + 0.05) - t)}\n`; });
    fs.writeFileSync(path.join(dir, 'list.txt'), list); execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'list.txt'), '-vf', 'fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-crf', '26', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(out, `${size}-${name}.mp4`)]);
    console.log(name, frames.length, 'frames', fs.statSync(path.join(out, `${size}-${name}.mp4`)).size);
  }
  await b.close();
})();
