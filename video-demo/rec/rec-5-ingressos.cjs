const fs = require('fs');
const { launch, login, clickVis, typeVis, BASE } = require('./lib.cjs');
const st = JSON.parse(fs.readFileSync(__dirname + '/state.json', 'utf8'));
const msgs = async (page) => (await page.locator('[data-sonner-toast], [role="alert"], .text-destructive').allInnerTexts()).map(s => s.trim()).filter(Boolean);
(async () => {
  const { browser, ctx, page } = await launch({ video: true, name: '5-ingressos' });
  try {
    await login(page, 'comprador');
    await page.goto(BASE + '/my-tickets', { waitUntil: 'networkidle' }); await page.waitForTimeout(2500);
    await clickVis(page, page.locator('a[href="/my-tickets/' + st.pedidoId + '"]'), 0);
    await page.waitForLoadState('networkidle'); await page.waitForTimeout(3000);
    for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 350); await page.waitForTimeout(900); }
    // cancelamento do segundo ingresso (Bruno)
    const btn = page.getByRole('button', { name: 'Solicitar cancelamento' }).filter({ visible: true }).nth(1);
    await clickVis(page, btn, 1500);
    const dlg = page.locator('[role="dialog"], [role="alertdialog"]').filter({ visible: true }).first();
    console.log('dialog:', (await dlg.innerText().catch(() => '(sem diálogo)')).replace(/\s+/g, ' ').slice(0, 300));
    const ta = dlg.locator('textarea, input[type="text"]');
    if (await ta.count()) await typeVis(page, ta, 'Não vou conseguir comparecer.', 30);
    const ok = dlg.getByRole('button').filter({ hasText: /Solicitar|Confirmar|Enviar/ });
    console.log('botões diálogo:', JSON.stringify(await dlg.getByRole('button').allInnerTexts()));
    await clickVis(page, ok.last(), 3000);
    console.log('após:', JSON.stringify(await msgs(page)));
    await page.waitForTimeout(2500);
    await page.screenshot({ path: __dirname + '/after-cancel-req.png' });
  } catch (e) {
    console.error('FALHA:', e.message.split('\n')[0], '| url:', page.url());
    await page.screenshot({ path: __dirname + '/fail-5.png' });
  } finally { await ctx.close(); await browser.close(); }
})();
