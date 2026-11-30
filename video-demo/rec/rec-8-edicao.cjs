const fs = require('fs');
const { launch, login, clickVis, typeVis, BASE } = require('./lib.cjs');
const st = JSON.parse(fs.readFileSync(__dirname + '/state.json', 'utf8'));
const EV = BASE + '/organizer/events/' + st.eventoId;
const t0 = Date.now(); const mark = (m) => console.log('MARK', ((Date.now() - t0) / 1000).toFixed(1), m);
const msgs = async (page) => (await page.locator('[data-sonner-toast], [role="alert"], .text-destructive').allInnerTexts()).map(s => s.trim()).filter(Boolean);
(async () => {
  const { browser, ctx, page } = await launch({ video: true, name: '8-edicao' });
  try {
    await login(page, 'organizador');
    await page.goto(EV + '/lotes', { waitUntil: 'networkidle' }); mark('lotes'); await page.waitForTimeout(2000);
    // editar o Lote 2: mais vagas
    const linha = page.locator('li, tr, div').filter({ hasText: /^Lote 2/ }).filter({ has: page.getByRole('button', { name: 'Editar' }) }).last();
    await clickVis(page, linha.getByRole('button', { name: 'Editar' }), 1200);
    const forms = page.locator('form').filter({ visible: true });
    const n = await forms.count(); let idx = -1;
    for (let i = 0; i < n; i++) { const v = await forms.nth(i).locator('input[name="nome"]').inputValue().catch(() => ''); if (v === 'Lote 2') idx = i; }
    console.log('forms visíveis:', n, 'form do Lote 2:', idx);
    const f = forms.nth(idx);
    await typeVis(page, f.locator('input[name="vagas"]'), '60');
    console.log('botões do form:', JSON.stringify(await f.getByRole('button').allInnerTexts()));
    await clickVis(page, f.locator('button[type="submit"]'), 2500);
    mark('lote salvo'); console.log('lote ->', JSON.stringify(await msgs(page)));
    await page.waitForTimeout(1500);
    // editar o evento
    await clickVis(page, page.getByRole('link', { name: 'Editar evento' }), 0);
    await page.waitForLoadState('networkidle'); mark('editar evento'); await page.waitForTimeout(2000);
    const campos = await page.$$eval('input, textarea, [contenteditable="true"], button', es => es.filter(e => e.offsetParent).map(e => (e.name || e.getAttribute('aria-label') || e.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40)).filter(Boolean));
    console.log('campos edição:', JSON.stringify(campos));
    const nome = page.locator('input[name="nome"]').filter({ visible: true }).first();
    await typeVis(page, nome, 'Meetup Demo Fase 2 · MongoDB 8');
    const salvarEv = page.getByRole('button', { name: /Salvar/ }).filter({ visible: true });
    console.log('salvar evento:', JSON.stringify(await salvarEv.allInnerTexts()));
    await clickVis(page, salvarEv.last(), 3000);
    await page.waitForLoadState('networkidle'); mark('evento salvo');
    console.log('evento ->', page.url(), JSON.stringify(await msgs(page)));
    await page.waitForTimeout(2500);
    await page.screenshot({ path: __dirname + '/after-edicao.png' });
  } catch (e) {
    console.error('FALHA:', e.message.split('\n')[0], '| url:', page.url());
    await page.screenshot({ path: __dirname + '/fail-8.png' });
  } finally { await ctx.close(); await browser.close(); }
})();
