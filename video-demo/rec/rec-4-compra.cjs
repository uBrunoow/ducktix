const fs = require('fs');
const { launch, login, clickVis, typeVis, BASE } = require('./lib.cjs');
const msgs = async (page) => (await page.locator('[data-sonner-toast], [role="alert"], .text-destructive').allInnerTexts()).map(s => s.trim()).filter(Boolean);
(async () => {
  const { browser, ctx, page } = await launch({ video: true, name: '4-compra' });
  try {
    await login(page, 'comprador');
    // (a) vitrine com busca e filtro
    await page.goto(BASE + '/events', { waitUntil: 'networkidle' }); await page.waitForTimeout(2000);
    await typeVis(page, page.getByPlaceholder(/Buscar evento/), 'Festival');
    await clickVis(page, page.getByRole('button', { name: 'Buscar' }), 0);
    await page.waitForLoadState('networkidle'); await page.waitForTimeout(2500);
    await clickVis(page, page.getByText('Festival de Verão de Urubici', { exact: false }).first(), 0);
    await page.waitForLoadState('networkidle'); await page.waitForTimeout(3000);
    await page.mouse.wheel(0, 400); await page.waitForTimeout(1500); await page.mouse.wheel(0, -400);
    // evento da demo (não listado, acesso pelo link)
    await page.goto(BASE + '/events/meetup-demo-fase-2-mongodb', { waitUntil: 'networkidle' }); await page.waitForTimeout(2000);
    await clickVis(page, page.getByText('Lote promocional', { exact: true }), 600);
    await clickVis(page, page.getByRole('button', { name: 'Aumentar quantidade' }), 600);
    await clickVis(page, page.getByRole('button', { name: 'Continuar' }), 0);
    await page.waitForURL(/\/checkout\//, { timeout: 30000 }); await page.waitForLoadState('networkidle'); await page.waitForTimeout(2000);
    const pedidoUrl = page.url();
    // cupom
    await typeVis(page, page.getByPlaceholder('Cupom de desconto'), 'FASE2');
    await clickVis(page, page.getByRole('button', { name: 'Aplicar' }), 2500);
    console.log('cupom:', JSON.stringify(await msgs(page)));
    // participantes
    const P = [
      { nome: 'Ana', sobrenome: 'Teste', cpf: '12345678909', email: 'ana.teste@example.com', cel: '48999990001' },
      { nome: 'Bruno', sobrenome: 'Teste', cpf: '98765432100', email: 'bruno.teste@example.com', cel: '48999990002' },
    ];
    for (let i = 0; i < 2; i++) {
      const nome = page.locator(`input[name="participantes.${i}.nome"]`);
      if (!(await nome.isVisible())) { await clickVis(page, page.locator('fieldset').nth(i).locator('button').first(), 800); }
      await typeVis(page, nome, P[i].nome);
      await typeVis(page, `input[name="participantes.${i}.sobrenome"]`, P[i].sobrenome);
      await typeVis(page, `input[name="participantes.${i}.cpf"]`, P[i].cpf, 30);
      await typeVis(page, `input[name="participantes.${i}.email"]`, P[i].email, 20);
      await typeVis(page, `input[name="participantes.${i}.confirmarEmail"]`, P[i].email, 20);
      await typeVis(page, `input[name="participantes.${i}.celular"]`, P[i].cel, 30);
    }
    // cobrança
    await typeVis(page, 'input[name="cpf"]', '12345678909', 30);
    for (const [n, v] of [['endereco.cep', '88036002'], ['endereco.logradouro', 'Rua Lauro Linhares'], ['endereco.numero', '500'], ['endereco.bairro', 'Trindade'], ['endereco.cidade', 'Florianópolis'], ['endereco.uf', 'SC']]) {
      const l = page.locator(`input[name="${n}"]`);
      if (await l.count()) await typeVis(page, l, v, 20);
    }
    await clickVis(page, page.locator('label[for="metodo-cartao"]'), 600);
    await clickVis(page, page.getByRole('button', { name: 'Continuar para pagamento' }), 0);
    await page.waitForURL(/\/payment/, { timeout: 30000 }).catch(async () => { console.log('sem /payment:', JSON.stringify(await msgs(page))); throw new Error('checkout não avançou'); });
    await page.waitForLoadState('networkidle'); await page.waitForTimeout(2000);
    await typeVis(page, 'input[name="numeroCartao"]', '4111111111111111', 30);
    await typeVis(page, 'input[name="nomeNoCartao"]', 'PERFIL TESTE COMPRADOR', 25);
    await typeVis(page, 'input[name="validade"]', '12/30', 40);
    await typeVis(page, 'input[name="cvv"]', '123', 40);
    await clickVis(page, page.getByRole('button', { name: /^Pagar/ }), 0);
    await page.waitForURL(/thank-you/, { timeout: 45000 });
    await page.waitForLoadState('networkidle'); await page.waitForTimeout(4000);
    console.log('pedido confirmado:', page.url());
    const st = JSON.parse(fs.readFileSync(__dirname + '/state.json', 'utf8')); st.pedidoUrl = pedidoUrl;
    fs.writeFileSync(__dirname + '/state.json', JSON.stringify(st, null, 2));
    await page.screenshot({ path: __dirname + '/after-compra.png' });
  } catch (e) {
    console.error('FALHA:', e.message.split('\n')[0], '| url:', page.url());
    await page.screenshot({ path: __dirname + '/fail-4.png', fullPage: true });
  } finally { await ctx.close(); await browser.close(); }
})();
