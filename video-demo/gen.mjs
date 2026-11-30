// Gera index.html (composição Hyperframes) da demo da Fase 2.
// Slides da migração + gravações reais do app (clips/*.mp4, feitas com Playwright em rec/).
// Uso: node gen.mjs   e depois: npx hyperframes render -o renders/demo-fase2-mongodb.mp4
import { writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const FADE = 0.4;
const dur = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());

// ---------- slides ----------
const slides = {
  abertura: {
    secs: 20, label: 'DuckTix · BD II · Fase 2',
    title: 'Do PostgreSQL para o MongoDB',
    sub: 'Sistema de gestão de eventos, ingressos e participantes — a mesma aplicação da Fase 1, agora operando só sobre MongoDB 8.',
    img: 'assets/home.png',
  },
  mudou: {
    secs: 30, label: 'Migração · o que mudou na aplicação',
    title: 'Só a camada de infraestrutura foi reescrita',
    bullets: [
      ['Arquitetura em camadas', 'domínio, casos de uso, telas e rotas são os mesmos da Fase 1'],
      ['7 repositórios Drizzle/PostgreSQL → 7 repositórios MongoDB', 'mesmas interfaces, em src/server/*/infrastructure/mongo-*.ts'],
      ['Saíram', 'Drizzle ORM, drivers do PostgreSQL/Neon, migrations e DATABASE_URL'],
      ['Entraram', 'driver oficial mongodb, MONGODB_URI / MONGODB_DB e 44 testes de integração contra o MongoDB'],
    ],
  },
  modelagem: {
    secs: 50, label: 'Migração · modelagem',
    title: '18 tabelas → 7 collections',
    table: [
      ['Collection', 'Tabelas da Fase 1', 'Decisão'],
      ['usuarios', 'usuario, organizador', 'organizador embutido (1:1)'],
      ['eventos', 'evento, lote, evento_categoria', 'lotes e categorias embutidos; organizador por referência'],
      ['pedidos', 'pedido, item_pedido, pagamento', 'itens, pagamentos e cobrança embutidos'],
      ['inscricoes', 'inscricao, participante, ingresso, check_in, cancelamento', 'um documento por ingresso; referência ao evento e ao pedido'],
      ['cupons', 'cupom, cupom_evento, uso_de_cupom', 'eventosIds e historicoDeUsos embutidos'],
      ['categorias', 'categoria', 'separada'],
      ['tokensRedefinicaoSenha', 'token_redefinicao_senha', 'separada, com índice TTL'],
    ],
  },
  documento: {
    secs: 25, label: 'Migração · documento de evento',
    title: 'O que é lido junto fica junto',
    code: `db.eventos.findOne({ slug: "meetup-demo-fase-2-mongodb" })
{
  _id, slug, nome, status: "publicado", comecaEm, terminaEm,
  organizador: { _id, nome },                 // referência
  categorias: [ "Tecnologia" ],               // embutidas (era evento_categoria)
  lotes: [                                    // embutidos (era a tabela lote)
    { _id, nome: "Lote promocional", precoCentavos: 4000, vagas: 5, vendidos: 0 }
  ]
}
// inscricoes NÃO ficam no evento: crescem sem limite`,
  },
  restricoes: {
    secs: 35, label: 'Migração · restrições',
    title: 'CHECK, UNIQUE e FOR UPDATE viraram…',
    table: [
      ['Fase 1 (PostgreSQL)', 'Fase 2 (MongoDB)'],
      ['CREATE TABLE + tipos + CHECK', 'validador $jsonSchema por collection (+ $expr entre campos)'],
      ['UNIQUE (email), UNIQUE (codigo)', 'índices únicos'],
      ['UNIQUE (evento_id, nome) do lote', "updateOne com 'lotes.nome': { $ne: nome } no filtro"],
      ['SELECT … FOR UPDATE no estoque', "$elemMatch { vendidos ≤ vagas − qtd } + $inc 'lotes.$.vendidos'"],
      ['CHECK usos < limite do cupom', "$expr: { $lt: ['$usos', '$limiteUso'] } no filtro do updateOne"],
      ['UNIQUE no check_in', 'updateOne({ _id, checkIn: null }, { $set: { checkIn } })'],
      ['JOINs dos relatórios', 'pipelines aggregate com $lookup, $unwind e $filter'],
    ],
  },
  script: {
    secs: 25, label: 'Migração · script de criação do banco',
    title: 'database/criar-banco.js',
    code: `pnpm db:setup      # 7 collections, validadores $jsonSchema e 25 índices (idempotente)
pnpm db:seed       # converte o backup da Fase 1 em documentos validados
pnpm db:conferir   # 30 eventos · 8.864 inscrições ativas · 4.779 check-ins

# também roda direto no shell:
mongosh ducktix database/criar-banco.js`,
  },
  fechamento: {
    secs: 30, label: 'Fechamento',
    title: 'O que foi entregue na Fase 2',
    bullets: [
      ['Repositório', 'código-fonte, script de criação (database/criar-banco.js) e instruções (README.md)'],
      ['Testes', '44 testes de integração rodando contra o MongoDB (pnpm test)'],
      ['Limitação conhecida', 'sem transação entre collections: a confirmação do pedido é uma sequência de passos atômicos'],
      ['Pendências declaradas', 'remoção de usuário, cupom, participante, organizador e categoria (ENTREGA.md, seção 8.2)'],
    ],
  },
};

// ---------- gravações do app (Playwright) ----------
const videos = [
  ['1-criar-evento', '(b)(e) Organizador: login e criação do evento', "insertOne em eventos — lotes e categoria embutidos no mesmo documento"],
  ['2-lotes-cupom', '(e) Novo lote e lote com nome repetido', "updateOne { _id, 'lotes.nome': { $ne: nome } } → $push em lotes  ·  nome repetido não acha documento"],
  ['3-cupom', '(e) Cupom do evento', 'insertOne em cupons com eventosIds e limiteUso'],
  ['4-compra', '(a)(c) Vitrine, checkout com cupom e pagamento', "find/findOne em eventos · $inc em pedidos.itens · cupom: $expr usos < limiteUso · estoque: $elemMatch + $inc 'lotes.$.vendidos' · insertOne em inscricoes"],
  ['5-ingressos', '(d) Meus ingressos e pedido de cancelamento', 'find em inscricoes por compradorId · $push em cancelamentos'],
  ['6-portaria', '(f) Cancelamento aceito e check-in na portaria', 'um updateOne na inscrição · check-in: updateOne({ _id, checkIn: null }) — o segundo não acha documento'],
  ['7-relatorios', '(g) Relatórios: participação, vendas por lote e cupons', 'três pipelines aggregate com $lookup, $unwind e $filter'],
  ['8-edicao', 'Atualização de lote e do evento', "$set em 'lotes.$' só se vendidos = 0 · $set no documento do evento"],
].map(([id, title, op]) => ({ id, title, op, secs: dur(`clips/${id}.mp4`) }));

// ---------- linha do tempo ----------
const order = ['abertura', 'mudou', 'modelagem', 'documento', 'restricoes', 'script', ...videos.map((v) => 'v:' + v.id), 'fechamento'];
let t = 0;
const timeline = order.map((key) => {
  const item = key.startsWith('v:') ? { kind: 'video', ...videos.find((v) => v.id === key.slice(2)) } : { kind: 'slide', id: key, ...slides[key] };
  const start = Math.round(t * 1000) / 1000;
  t += item.secs;
  return { ...item, start, end: Math.round(t * 1000) / 1000 };
});
const TOTAL = Math.round(t * 1000) / 1000;
if (TOTAL > 600) throw new Error(`vídeo com ${TOTAL}s passa de 10 min`);

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

let track = 0;
const blocks = [];
const anim = [];
for (const it of timeline) {
  const d = Math.round((it.end - it.start) * 1000) / 1000;
  if (it.kind === 'slide') {
    const body = [];
    if (it.table) body.push(`<table class="tbl">${it.table.map((r, k) => `<tr class="${k === 0 ? 'th' : ''}">${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>`);
    if (it.bullets) body.push(`<ul class="bl">${it.bullets.map(([a, b]) => `<li><b>${esc(a)}</b><span>${esc(b)}</span></li>`).join('')}</ul>`);
    if (it.code) body.push(`<pre class="code">${esc(it.code)}</pre>`);
    if (it.img) body.push(`<img class="shot" src="${it.img}" alt="">`);
    if (it.sub) body.push(`<p class="sub">${esc(it.sub)}</p>`);
    blocks.push(`
    <section class="clip scene" id="s-${it.id}" data-start="${it.start}" data-duration="${d}" data-track-index="${track++}">
      <div class="label">${esc(it.label)}</div>
      <h1>${esc(it.title)}</h1>
      ${body.join('\n      ')}
    </section>`);
    anim.push(`tl.set("#s-${it.id}", { opacity: 0 }, 0);`, `tl.to("#s-${it.id}", { opacity: 1, duration: ${FADE} }, ${it.start});`, `tl.to("#s-${it.id}", { opacity: 0, duration: ${FADE} }, ${Math.max(it.start, it.end - FADE)});`);
  } else {
    blocks.push(`
    <video class="clip app" id="v-${it.id}" src="clips/${it.id}.mp4" muted playsinline data-start="${it.start}" data-duration="${d}" data-media-start="0" data-track-index="${track++}"></video>
    <div class="clip tag" id="t-${it.id}" data-start="${it.start}" data-duration="${d}" data-track-index="${track++}"><b>${esc(it.title)}</b><span>MongoDB: ${esc(it.op)}</span></div>`);
    anim.push(`tl.set("#t-${it.id}", { opacity: 0, y: 20 }, 0);`, `tl.to("#t-${it.id}", { opacity: 1, y: 0, duration: 0.5 }, ${it.start + 0.3});`);
  }
}

const html = `<!doctype html>
<html lang="pt-BR" data-resolution="landscape">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=1920, height=1080" />
  <script src="vendor/gsap.min.js"></script>
  <style>
    :root { --ground: #f0efe6; --ink: #1d1d1b; --accent: #ffd60a; --muted: #5b5a52; --font-display: "Inter", "Helvetica Neue", Arial, sans-serif; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 1920px; height: 1080px; overflow: hidden; background: var(--ground); }
    #root { position: relative; width: 1920px; height: 1080px; font-family: var(--font-display); color: var(--ink); }
    .scene { position: absolute; inset: 0; padding: 90px 140px; opacity: 0; display: flex; flex-direction: column; gap: 26px; background: var(--ground); }
    .label { font-size: 24px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); }
    h1 { font-size: 76px; font-weight: 700; letter-spacing: -0.03em; line-height: 1.05; }
    .sub { font-size: 34px; color: var(--muted); max-width: 1400px; line-height: 1.35; }
    .code { font-family: "JetBrains Mono", "DejaVu Sans Mono", monospace; font-size: 27px; line-height: 1.5; background: #1d1d1b; color: #f5f5ef; padding: 32px 40px; border-radius: 14px; white-space: pre-wrap; }
    .tbl { border-collapse: collapse; font-size: 27px; background: #fff; border-radius: 10px; overflow: hidden; }
    .tbl td { padding: 12px 22px; border-bottom: 1px solid #e3e1d6; vertical-align: top; }
    .tbl tr.th td { background: var(--ink); color: #fff; font-weight: 600; }
    .bl { list-style: none; display: grid; gap: 22px; }
    .bl li { background: #fff; border-left: 10px solid var(--accent); border-radius: 8px; padding: 20px 28px; display: grid; gap: 6px; }
    .bl b { font-size: 34px; }
    .bl span { font-size: 28px; color: var(--muted); }
    .shot { max-height: 560px; width: auto; max-width: 1400px; border-radius: 14px; border: 2px solid #d8d6c9; }
    .app { position: absolute; inset: 0; width: 1920px; height: 1080px; object-fit: cover; }
    .tag { position: absolute; left: 40px; bottom: 36px; max-width: 1180px; background: rgba(29,29,27,.93); color: #fff; padding: 18px 24px; border-radius: 12px; display: grid; gap: 6px; opacity: 0; }
    .tag b { font-size: 28px; color: var(--accent); }
    .tag span { font-family: "JetBrains Mono", "DejaVu Sans Mono", monospace; font-size: 20px; line-height: 1.4; }
  </style>
</head>
<body>
  <div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="1920" data-height="1080">
${blocks.join('\n')}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    ${anim.join('\n    ')}
    window.__timelines["main"] = tl;
    tl.seek(0);
  </script>
</body>
</html>
`;
writeFileSync(new URL('./index.html', import.meta.url), html);

// Tabela de tempos para a narração
const rows = timeline.map((it) => `| ${mmss(it.start)}–${mmss(it.end)} | ${it.kind === 'slide' ? it.label : it.title} |`);
writeFileSync(new URL('./tempos.md', import.meta.url), `# Linha do tempo do vídeo (gerada por gen.mjs)\n\nTotal: ${mmss(TOTAL)}\n\n| Tempo | Cena |\n|---|---|\n${rows.join('\n')}\n`);
console.log(`index.html gerado: ${timeline.length} cenas, total ${mmss(TOTAL)} (${TOTAL}s)`);
console.log(rows.join('\n'));
