// node render.cjs [--stills 1,5,9]  -> out/frames video (out/silent.mp4) or out/sheet.jpg
const { chromium } = require('playwright');
const { spawn, execFileSync } = require('node:child_process');
const path = require('node:path'), fs = require('node:fs'), { pathToFileURL } = require('node:url');
(async () => {
  const s = JSON.parse(fs.readFileSync('out/script.json')), t = JSON.parse(fs.readFileSync('out/timing.json'));
  fs.writeFileSync('out/reel.js', 'window.REEL=' + JSON.stringify({ beats: s.beats, data: s.data, timing: t, style: s.style }) + ';');
  const args = process.argv.slice(2), si = args.indexOf('--stills');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.error('page error:', e.message));
  await page.goto(pathToFileURL(path.join(__dirname, 'engine', 'index.html')).href);
  await page.evaluate(() => window.READY);
  const { DURATION, FPS } = await page.evaluate(() => ({ DURATION: window.DURATION, FPS: window.FPS }));
  const shot = async tt => { await page.evaluate(x => window.seek(x), tt);
    return page.screenshot({ type: 'jpeg', quality: 92 }); };
  if (si >= 0) {
    const times = args[si + 1].split(',').map(Number), files = [];
    for (const tt of times) { const f = `out/still_${tt}.jpg`; fs.writeFileSync(f, await shot(tt)); files.push(f); }
    const cols = Math.min(files.length, 6);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...files.flatMap(f => ['-i', f]), '-filter_complex',
      files.map((_, i) => `[${i}]scale=360:-1[v${i}]`).join(';') + ';' + files.map((_, i) => `[v${i}]`).join('') +
      (files.length > 1 ? `xstack=inputs=${files.length}:layout=${files.map((_, i) => `${(i % cols) * 360}_${Math.floor(i / cols) * 640}`).join('|')}:fill=black` : 'null'),
      'out/sheet.jpg']);
    console.log('wrote out/sheet.jpg');
  } else {
    const frames = Math.round(DURATION * FPS);
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', 'out/silent.tmp.mp4'], { stdio: ['pipe', 'ignore', 'inherit'] });
    for (let i = 0; i < frames; i++) { const buf = await shot(i / FPS);
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); if (i % 150 === 0) console.log(`frame ${i}/${frames}`); }
    ff.stdin.end(); const code = await new Promise(r => ff.on('close', r));
    if (code !== 0) throw new Error('ffmpeg failed'); fs.renameSync('out/silent.tmp.mp4', 'out/silent.mp4'); console.log('wrote out/silent.mp4');
  }
  await browser.close();
})();
