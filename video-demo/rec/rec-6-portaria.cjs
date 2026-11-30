const fs = require('fs');
const { launch, login, clickVis, typeVis, BASE } = require('./lib.cjs');
const st = JSON.parse(fs.readFileSync(__dirname + '/state.json', 'utf8'));
const EV = BASE + '/organizer/events/' + st.eventoId;
const bodyTxt = async (page) => (await page.innerText('body')).replace(/\s+/g, ' ');
(async () => {
  const { browser, ctx, page } = await launch({ video: true, name: '6-portaria' });
  try {
    await login(page, 'organizador');
    await page.goto(EV + '/cancellations', { waitUntil: 'networkidle' }); await page.waitForTimeout(2500);
    const btns = await page.getByRole('button').filter({ visible: true }).allInnerTexts();
    console.log('botões cancelamentos:', JSON.stringify(btns.map(b => b.trim()).filter(Boolean)));
    const aprovar = page.getByRole('button', { name: 'Aceitar', exact: true }).filter({ visible: true }).first();
    await clickVis(page, aprovar, 1500);
    const dlg = page.locator('[role="dialog"], [role="alertdialog"]').filter({ visible: true });
    if (await dlg.count()) {
      console.log('diálogo:', (await dlg.first().innerText()).replace(/\s+/g, ' ').slice(0, 200));
      await clickVis(page, dlg.first().getByRole('button', { name: /Aceitar|Confirmar/ }).last(), 2500);
    }
    await page.waitForTimeout(2500);
    console.log('cancelamentos depois:', (await bodyTxt(page)).match(/Cancelamentos.{0,300}/)?.[0]);
    // portaria
    await clickVis(page, page.getByRole('link', { name: 'Check-in', exact: true }), 0);
    await page.waitForLoadState('networkidle'); await page.waitForTimeout(2500);
    await clickVis(page, page.getByRole('button', { name: 'Digitar código manualmente' }), 1000);
    const campo = page.locator('input').filter({ visible: true }).first();
    const enviar = async (codigo, rotulo) => {
      await typeVis(page, campo, codigo, 20);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(3500);
      const t = await bodyTxt(page);
      console.log(rotulo, '->', (t.match(/(Entrada liberada|liberad[ao]|recusad[ao]|j[aá] (fez|realizou|entrou)|cancelad[ao]|n[aã]o encontrad[ao])[^.]{0,90}/i) || ['(sem mensagem reconhecida)'])[0]);
      await page.waitForTimeout(1500);
    };
    await enviar(st.ingressoAna, 'check-in Ana');
    await enviar(st.ingressoAna, 'check-in Ana de novo');
    await enviar(st.ingressoBruno, 'check-in Bruno (cancelado)');
    await page.screenshot({ path: __dirname + '/after-checkin.png' });
    await page.waitForTimeout(1500);
  } catch (e) {
    console.error('FALHA:', e.message.split('\n')[0], '| url:', page.url());
    await page.screenshot({ path: __dirname + '/fail-6.png' });
  } finally { await ctx.close(); await browser.close(); }
})();
