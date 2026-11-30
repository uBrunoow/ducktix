const { chromium } = require('playwright');
(async () => {
const BASE = 'https://ducktix.vercel.app';
const OUT = '/home/user/ducktix/video-demo/assets/';
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const shots = [
  ['home', '/'],
  ['vitrine', '/events'],
  ['login', '/login'],
  ['cadastro', '/register'],
];
for (const [name, path] of shots) {
  await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: OUT + name + '.png' });
  console.log('saved', name, page.url());
}
// find an event link on the vitrine (read-only)
await page.goto(BASE + '/events', { waitUntil: 'networkidle' });
const href = await page.locator('a[href^="/events/"]').first().getAttribute('href');
console.log('event href', href);
if (href) {
  await page.goto(BASE + href, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: OUT + 'evento-detalhe.png' });
  console.log('saved evento-detalhe', page.url());
}
await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
