const fs = require('fs');
const { launch, login, clickVis, typeVis, BASE } = require('./lib.cjs');
const st = JSON.parse(fs.readFileSync(__dirname + '/state.json', 'utf8'));
const EV = BASE + '/organizer/events/' + st.eventoId;
const msgs = async (page) => (await page.locator('[data-sonner-toast], [role="status"], [role="alert"], .text-destructive').allInnerTexts()).map(s => s.trim()).filter(Boolean);
(async () => {
  const { browser, ctx, page } = await launch({ video: true, name: '3-cupom' });
  try {
    await login(page, 'organizador');
    await page.goto(EV + '/coupons', { waitUntil: 'networkidle' }); await page.waitForTimeout(2000);
    await page.goto(EV + '/coupons/new', { waitUntil: 'networkidle' }); await page.waitForTimeout(1200);
    await typeVis(page, 'input[name="codigo"]', 'FASE2');
    await typeVis(page, 'input[name="valor"]', '10');
    await typeVis(page, 'input[name="limiteDeUso"]', '3');
    await clickVis(page, 'input[name="validoDe"]', 100); await page.fill('input[name="validoDe"]', '2026-11-29');
    await clickVis(page, 'input[name="validoAte"]', 100); await page.fill('input[name="validoAte"]', '2026-12-19');
    await page.waitForTimeout(800);
    await clickVis(page, page.getByRole('button', { name: 'Criar cupom' }), 3000);
    await page.waitForLoadState('networkidle');
    console.log('cupom ->', page.url(), JSON.stringify(await msgs(page)));
    await page.waitForTimeout(3000);
    await page.screenshot({ path: __dirname + '/after-cupom.png' });
  } catch (e) {
    console.error('FALHA:', e.message.split('\n')[0], '| url:', page.url());
    await page.screenshot({ path: __dirname + '/fail-3.png' });
  } finally { await ctx.close(); await browser.close(); }
})();
