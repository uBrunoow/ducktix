const fs = require('fs');
const { launch, login, clickVis, BASE } = require('./lib.cjs');
const st = JSON.parse(fs.readFileSync(__dirname + '/state.json', 'utf8'));
const EV = BASE + '/organizer/events/' + st.eventoId;
(async () => {
  const { browser, ctx, page } = await launch({ video: true, name: '7-relatorios' });
  try {
    await login(page, 'organizador');
    await page.goto(EV, { waitUntil: 'networkidle' }); await page.waitForTimeout(3500);
    for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, 380); await page.waitForTimeout(1600); }
    await page.mouse.wheel(0, -2000); await page.waitForTimeout(1000);
    for (const aba of ['Participantes', 'Cupons', 'Pedidos']) {
      await clickVis(page, page.getByRole('link', { name: aba, exact: true }), 0);
      await page.waitForLoadState('networkidle'); await page.waitForTimeout(3500);
      await page.mouse.wheel(0, 350); await page.waitForTimeout(1500); await page.mouse.wheel(0, -350); await page.waitForTimeout(600);
      await page.screenshot({ path: __dirname + '/rel-' + aba.toLowerCase() + '.png' });
    }
    await page.goto(EV, { waitUntil: 'networkidle' }); await page.screenshot({ path: __dirname + '/rel-visao-geral.png', fullPage: true });
  } catch (e) {
    console.error('FALHA:', e.message.split('\n')[0], '| url:', page.url());
    await page.screenshot({ path: __dirname + '/fail-7.png' });
  } finally { await ctx.close(); await browser.close(); }
})();
