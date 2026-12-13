// node stories/render.cjs -> out/story_start.jpg, out/story_payouts.jpg, out/story_cups.jpg (1080x1920, JPEG for Instagram)
const { chromium } = require('playwright');
const path = require('node:path'), fs = require('node:fs'), { pathToFileURL } = require('node:url');
(async () => {
  const data = JSON.parse(fs.readFileSync('out/data.json'));
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  for (const kind of ['start', 'payouts', 'cups']) {
    if (kind === 'payouts' && !(data.payouts.recent || []).length) continue;
    if (kind === 'cups' && !(data.practiceCup && data.practiceCup.live && data.practiceCup.entries)) continue;
    await page.addInitScript(([d, k]) => { window.DATA = d; window.KIND = k; }, [data, kind]);
    await page.goto(pathToFileURL(path.join(__dirname, 'story.html')).href);
    await page.evaluate(() => window.READY);
    await page.screenshot({ path: `out/story_${kind}.jpg`, type: 'jpeg', quality: 92 });
    console.log('wrote', `out/story_${kind}.jpg`);
  }
  await browser.close();
})();
