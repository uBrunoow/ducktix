const fs = require('fs');
const { launch, login, clickVis, typeVis, BASE } = require('./lib.cjs');
async function typePreco(page, sel, digits) {
  const l = page.locator(sel).first();
  await clickVis(page, l, 150);
  await l.fill(digits);
  await page.waitForTimeout(300);
  console.log(sel, '=>', await l.inputValue());
}
(async () => {
  const { browser, ctx, page } = await launch({ video: true, name: '1-criar-evento' });
  try {
    await login(page, 'organizador', { visible: true });
    await page.waitForTimeout(1500);
    await page.goto(BASE + '/organizer/events/new', { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    await typeVis(page, 'input[name="nome"]', 'Meetup Demo Fase 2 · MongoDB');
    await clickVis(page, page.getByLabel('Categoria'));
    await clickVis(page, page.getByRole('option', { name: 'Tecnologia' }));
    await typeVis(page, 'input[name="endereco.cep"]', '88036-002', 30);
    await page.waitForTimeout(1500);
    const set = async (name, v) => { const l = page.locator(`input[name="${name}"]`); if ((await l.inputValue()) !== v) await typeVis(page, l, v, 25); };
    await set('endereco.logradouro', 'Rua Lauro Linhares');
    await set('endereco.numero', '500');
    await set('endereco.bairro', 'Trindade');
    await set('endereco.cidade', 'Florianópolis');
    await set('endereco.uf', 'SC');
    await clickVis(page, 'input[name="comecaEm"]', 100); await page.fill('input[name="comecaEm"]', '2026-12-19T19:00');
    await clickVis(page, 'input[name="terminaEm"]', 100); await page.fill('input[name="terminaEm"]', '2026-12-19T23:00');
    await page.waitForTimeout(800);
    await clickVis(page, page.getByRole('button', { name: 'Continuar' }), 1200);
    // etapa 2: descrição
    const ed = page.locator('[contenteditable="true"]').first();
    await clickVis(page, ed, 200);
    await page.keyboard.type('Evento de demonstração da Fase 2 do DuckTix, agora sobre MongoDB.', { delay: 25 });
    await page.waitForTimeout(800);
    await clickVis(page, page.getByRole('button', { name: 'Continuar' }), 1200);
    // etapa 3: lotes (embutidos no documento do evento)
    await typeVis(page, 'input[name="lotes.0.nome"]', 'Lote promocional');
    await typePreco(page, 'input[name="lotes.0.precoReais"]', '40');
    await typeVis(page, 'input[name="lotes.0.vagas"]', '5');
    await clickVis(page, page.getByRole('button', { name: 'Adicionar lote' }), 800);
    await typeVis(page, 'input[name="lotes.1.nome"]', 'Lote 1');
    await typePreco(page, 'input[name="lotes.1.precoReais"]', '60');
    await typeVis(page, 'input[name="lotes.1.vagas"]', '100');
    await page.waitForTimeout(800);
    await clickVis(page, page.getByRole('button', { name: 'Continuar' }), 1500);
    // etapa 4: revisão, visibilidade e publicação
    await page.mouse.wheel(0, 500); await page.waitForTimeout(1200);
    await clickVis(page, page.getByText('Não listado', { exact: true }), 600);
    console.log('radios:', JSON.stringify(await page.$$eval('input[type=radio]', r => r.map(x => x.value + ':' + x.checked))));
    await clickVis(page, page.getByText(/Li e concordo com os Termos/), 600);
    console.log('termos:', await page.locator('input[type=checkbox]').first().isChecked().catch(() => 'n/a'),
      await page.getByRole('checkbox').first().getAttribute('aria-checked').catch(() => 'n/a'));
    await clickVis(page, page.getByRole('button', { name: 'Publicar agora' }), 0);
    await page.waitForURL(u => /\/organizer\/events\/[^/]+$/.test(u.pathname) && !u.pathname.endsWith('/new'), { timeout: 45000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);
    const id = page.url().split('/').pop();
    fs.writeFileSync(__dirname + '/state.json', JSON.stringify({ eventoId: id, eventoUrl: page.url() }, null, 2));
    console.log('evento criado:', page.url());
    await page.screenshot({ path: __dirname + '/after-create.png' });
  } catch (e) {
    console.error('FALHA:', e.message.split('\n')[0], '| url:', page.url());
    await page.screenshot({ path: __dirname + '/fail-1.png' });
  } finally {
    await ctx.close(); await browser.close();
  }
})();
