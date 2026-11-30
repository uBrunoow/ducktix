const fs = require('fs');
const { launch, login, clickVis, typeVis, BASE } = require('./lib.cjs');
const st = JSON.parse(fs.readFileSync(__dirname + '/state.json', 'utf8'));
const EV = BASE + '/organizer/events/' + st.eventoId;
const msgs = async (page) => (await page.locator('[data-sonner-toast], [role="status"], [role="alert"], .text-destructive').allInnerTexts()).map(s => s.trim()).filter(Boolean);
async function addLote(page, nome, preco, vagas) {
  await typeVis(page, 'form input[name="nome"]', nome);
  const p = page.locator('form input[name="precoReais"]').first();
  await clickVis(page, p, 150); await p.fill(preco);
  await typeVis(page, 'form input[name="vagas"]', vagas);
  await clickVis(page, page.getByRole('button', { name: 'Adicionar lote' }), 2500);
  console.log('lote', nome, '->', JSON.stringify(await msgs(page)));
}
(async () => {
  const { browser, ctx, page } = await launch({ video: true, name: '2-lotes-cupom' });
  try {
    await login(page, 'organizador');
    await page.goto(EV, { waitUntil: 'networkidle' }); await page.waitForTimeout(2500);
    await clickVis(page, page.getByRole('link', { name: 'Lotes', exact: true }), 0);
    await page.waitForLoadState('networkidle'); await page.waitForTimeout(2000);
    await addLote(page, 'Lote 2', '80', '50');
    await page.waitForTimeout(1500);
    await addLote(page, 'Lote 1', '70', '10');   // nome repetido: deve ser recusado
    await page.waitForTimeout(3000);
    await page.screenshot({ path: __dirname + '/after-lotes.png' });
    // cupom
    await clickVis(page, page.getByRole('link', { name: 'Cupons', exact: true }), 0);
    await page.waitForLoadState('networkidle'); await page.waitForTimeout(1500);
    await page.goto(EV + '/coupons/new', { waitUntil: 'networkidle' }); await page.waitForTimeout(1200);
    await typeVis(page, 'input[name="codigo"]', 'DEMO10');
    await typeVis(page, 'input[name="valor"]', '10');
    await typeVis(page, 'input[name="limiteDeUso"]', '3');
    await clickVis(page, page.getByRole('button', { name: 'Criar cupom' }), 3000);
    await page.waitForLoadState('networkidle');
    console.log('cupom ->', page.url(), JSON.stringify(await msgs(page)));
    await page.waitForTimeout(2500);
    await page.screenshot({ path: __dirname + '/after-cupom.png' });
  } catch (e) {
    console.error('FALHA:', e.message.split('\n')[0], '| url:', page.url());
    await page.screenshot({ path: __dirname + '/fail-2.png' });
  } finally { await ctx.close(); await browser.close(); }
})();
