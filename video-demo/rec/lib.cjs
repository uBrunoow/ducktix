const { chromium } = require('playwright');
const fs = require('fs');
const BASE = 'https://ducktix.vercel.app';
const CREDS_FILE = '/tmp/claude-0/-home-user-ducktix/a3d53644-1c6e-5338-8bfc-6e10592c4675/scratchpad/perfis-teste.txt';
function creds(papel) {
  const l = fs.readFileSync(CREDS_FILE, 'utf8').split('\n').find(x => x.startsWith(papel + ':'));
  const m = l.match(/^(\w+): (\S+) \/ (\S+)$/);
  return { email: m[2], senha: m[3] };
}
// Cursor visível (o vídeo do Playwright não mostra o ponteiro do sistema)
const CURSOR_JS = `(() => { if (window.__cur) return; const d = document.createElement('div'); d.id='__cur';
  d.style.cssText='position:fixed;z-index:2147483647;width:22px;height:22px;border-radius:50%;background:rgba(255,214,10,.85);border:2px solid #1d1d1b;pointer-events:none;transform:translate(-50%,-50%);left:-50px;top:-50px;transition:width .1s,height .1s';
  const add = () => document.body && document.body.appendChild(d); add(); document.addEventListener('DOMContentLoaded', add);
  document.addEventListener('mousemove', e => { d.style.left = e.clientX+'px'; d.style.top = e.clientY+'px'; }, true);
  document.addEventListener('mousedown', () => { d.style.width='32px'; d.style.height='32px'; }, true);
  document.addEventListener('mouseup', () => { d.style.width='22px'; d.style.height='22px'; }, true);
  window.__cur = d; })();`;
async function launch({ video, name }) {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', slowMo: video ? 60 : 0 });
  const opts = { viewport: { width: 1920, height: 1080 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' };
  if (video) opts.recordVideo = { dir: '/home/user/ducktix/video-demo/rec/raw/' + name, size: { width: 1920, height: 1080 } };
  const ctx = await browser.newContext(opts);
  await ctx.addInitScript(CURSOR_JS);
  const page = await ctx.newPage();
  page.setDefaultTimeout(30000);
  return { browser, ctx, page };
}
// Move o cursor visível até o elemento antes de clicar
const vis = (page, loc) => (typeof loc === 'string' ? page.locator(loc) : loc).filter({ visible: true }).first();
async function clickVis(page, loc, pause = 500) {
  const l = vis(page, loc);
  await l.scrollIntoViewIfNeeded();
  const b = await l.boundingBox();
  if (b) await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 18 });
  await page.waitForTimeout(250);
  await l.click();
  await page.waitForTimeout(pause);
}
async function typeVis(page, loc, text, delay = 45) {
  const l = vis(page, loc);
  await clickVis(page, l, 150);
  await l.fill('');
  await l.pressSequentially(text, { delay });
}
async function login(page, papel, { visible = false } = {}) {
  const c = creds(papel);
  await page.goto(BASE + '/login', { waitUntil: 'networkidle' });
  if (visible) {
    await typeVis(page, 'input[name="email"]', c.email, 25);
    await typeVis(page, 'input[name="senha"]', c.senha, 25);
    await clickVis(page, 'button[type="submit"]', 0);
  } else {
    await page.fill('input[name="email"]', c.email);
    await page.fill('input[name="senha"]', c.senha);
    await page.click('button[type="submit"]');
  }
  await page.waitForURL(u => !u.pathname.startsWith('/login'), { timeout: 30000 });
  await page.waitForLoadState('networkidle');
}
module.exports = { BASE, creds, launch, clickVis, typeVis, login };
