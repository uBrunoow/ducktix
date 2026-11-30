// Gera index.html (composição Hyperframes) a partir do roteiro cronometrado da demo (9 min).
// Uso: node gen.mjs   e depois: npm run check / npm run render
import { writeFileSync } from 'node:fs';

const TOTAL = 540; // 9 min
const FADE = 0.4;

// Tempos conforme o roteiro (segundos): abertura 0–40, fase 2.2 40–160, script 160–220,
// app 220–500 (a–g), fechamento 500–540.
const scenes = [
  {
    id: 'abertura', start: 0, dur: 40, label: '1 · Abertura',
    title: 'DuckTix — Fase 2', sub: 'Sistema de gestão de eventos, ingressos e participantes. Agora sobre MongoDB 8.',
    img: 'assets/home.png',
    fala: 'Sou o Bruno Werner e este é o DuckTix. Na fase 1 ele rodava sobre PostgreSQL; na fase 2 troquei o banco por MongoDB 8 e ajustei todas as consultas.',
  },
  {
    id: 'modelagem', start: 40, dur: 80, label: '2 · Do PostgreSQL para o MongoDB',
    title: '18 tabelas viraram 7 collections',
    table: [
      ['Collection', 'Tabelas da fase 1', 'Decisão'],
      ['usuarios', 'usuario, organizador', 'organizador embutido (1:1)'],
      ['eventos', 'evento, lote, evento_categoria', 'lotes e categorias embutidos; organizador como referência'],
      ['pedidos', 'pedido, item_pedido, pagamento', 'itens, pagamentos e cobrança embutidos'],
      ['inscricoes', 'inscricao, participante, ingresso, check_in, cancelamento', 'um documento por ingresso; referência ao evento e ao pedido'],
      ['cupons', 'cupom, cupom_evento, uso_de_cupom', 'eventosIds e historicoDeUsos embutidos'],
      ['categorias', 'categoria', 'separada'],
      ['tokensRedefinicaoSenha', 'token_redefinicao_senha', 'separada, com índice TTL'],
    ],
    fala: 'Modelei a partir de como o app lê os dados: o que aparece junto numa tela fica junto num documento. Na fase 1 uma linha da lista de inscritos saía de um JOIN de sete tabelas; agora é um documento só.',
  },
  {
    id: 'evento-doc', start: 120, dur: 40, label: '2 · Documento de evento',
    title: 'db.eventos.findOne({ slug })',
    code: `{
  slug: "festival-de-verao-de-urubici",
  nome: "Festival de Verão de Urubici 2026",
  status: "publicado",
  comecaEm: ISODate("2026-12-12T19:00:00Z"),
  organizador: { _id, nome },                       // referência
  lotes: [ { nome, preco, quantidade, vendidos } ], // embutidos
  categorias: [ ... ]                               // embutidas
}`,
    fala: 'Os lotes ficam dentro do evento, porque são poucos e aparecem em toda página dele. As inscrições não ficam dentro do evento: um evento pode passar de mil inscrições.',
  },
  {
    id: 'script', start: 160, dur: 60, label: '3 · Script de criação do banco',
    title: 'Num MongoDB local vazio',
    code: `$ pnpm db:setup      # 7 collections, validação $jsonSchema e 25 índices
$ pnpm db:seed       # converte o backup da fase 1 em documentos
$ pnpm db:conferir   # esperado: 30 eventos · 8.864 inscrições ativas · 4.779 check-ins`,
    fala: 'O MongoDB não tem CREATE TABLE nem CHECK, então cada restrição da fase 1 virou um validador. Um documento que viola a regra é recusado pelo próprio banco.',
  },
  {
    id: 'a', start: 220, dur: 40, label: '4a · Vitrine e página do evento',
    title: '(a) Vitrine com busca e filtros',
    op: 'find em eventos por status e data (índice status, comecaEm). O detalhe é um findOne({slug}) que já traz lotes, categorias e organizador.',
    img: 'assets/vitrine.png',
    fala: 'Na fase 1 esta página precisava de JOIN com organizador, lote e categoria. Agora é uma leitura só.',
  },
  {
    id: 'a2', start: 260, dur: 20, label: '4a · Página do evento',
    title: '(a) Detalhe do evento',
    op: 'findOne({ slug }) em eventos: lotes, categorias e organizador vêm no mesmo documento.',
    img: 'assets/evento-detalhe.png',
  },
  {
    id: 'b', start: 280, dur: 20, label: '4b · Cadastro e login',
    title: '(b) Cadastro e login',
    op: 'insertOne em usuarios; índice único em email.',
    img: 'assets/cadastro.png',
  },
  {
    id: 'c', start: 300, dur: 70, label: '4c · Carrinho, cupom e pagamento',
    title: '(c) Checkout com cupom e pagamento',
    op: '$push ou $inc em pedidos.itens; cupom com updateOne filtrando usos < limiteUso; baixa de estoque com $elemMatch e $inc em lotes.$.vendidos; insertOne em inscricoes por ingresso.',
    fala: 'A venda do último ingresso usava SELECT FOR UPDATE. Agora é um update que só acontece se ainda houver vaga. Nos testes, 12 compras simultâneas num lote de 5 vagas resultam em exatamente 5 vendas.',
  },
  {
    id: 'd', start: 370, dur: 30, label: '4d · Meus ingressos e cancelamento',
    title: '(d) Meus ingressos com QR',
    op: 'find em inscricoes por compradorId; cancelamento como $push em cancelamentos.',
  },
  {
    id: 'e', start: 400, dur: 40, label: '4e · Criar evento com lotes e cupom',
    title: '(e) Criar evento',
    op: "insertOne em eventos com lotes embutidos; lote novo com 'lotes.nome': {$ne: nome} no filtro, no lugar do UNIQUE.",
  },
  {
    id: 'f', start: 440, dur: 30, label: '4f · Check-in na portaria',
    title: '(f) Check-in',
    op: 'updateOne({_id, checkIn: null}, {$set: {checkIn: …}}): um segundo check-in não acha documento.',
    fala: 'O mesmo padrão garante um check-in por ingresso: o filtro exige checkIn nulo.',
  },
  {
    id: 'g', start: 470, dur: 30, label: '4g · Relatórios',
    title: '(g) Os 3 relatórios',
    op: 'Três pipelines aggregate com $lookup, $unwind e $filter, com o mesmo resultado da tela.',
    fala: 'As três consultas SQL da fase 1 viraram agregações. Rodando a agregação no mongosh para o Festival de Verão de Urubici, o resultado é o mesmo que a tela mostra.',
  },
  {
    id: 'fechamento', start: 500, dur: 40, label: '5 · Fechamento',
    title: 'Testes e repositório',
    code: `44 testes de integração rodando contra o MongoDB

Limitação conhecida: não há transação entre collections;
a confirmação do pedido é uma sequência de passos atômicos.

Código, script de criação e instruções: no repositório`,
    fala: 'Só a camada de infraestrutura mudou: os 7 repositórios do PostgreSQL deram lugar a 7 repositórios MongoDB com as mesmas interfaces. Obrigado.',
  },
];

// Verificação: cenas contíguas, sem sobreposição, cobrindo 0..TOTAL.
let cursor = 0;
for (const s of scenes) {
  if (s.start !== cursor) throw new Error(`buraco/sobreposição antes de "${s.id}": esperado ${cursor}, veio ${s.start}`);
  cursor = s.start + s.dur;
}
if (cursor !== TOTAL) throw new Error(`cenas terminam em ${cursor}s, esperado ${TOTAL}s`);

const esc = (s = '') => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function sceneHtml(s, i) {
  const body = [];
  if (s.table) {
    body.push(`<table class="tbl">${s.table.map((r, k) => `<tr class="${k === 0 ? 'th' : ''}">${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>`);
  }
  if (s.code) body.push(`<pre class="code">${esc(s.code)}</pre>`);
  if (s.op) body.push(`<p class="op"><b>MongoDB:</b> ${esc(s.op)}</p>`);
  if (s.img) body.push(`<img class="shot" src="${s.img}" alt="">`);
  if (s.sub) body.push(`<p class="sub">${esc(s.sub)}</p>`);
  return `
    <section class="clip scene" id="s-${s.id}" data-start="${s.start}" data-duration="${s.dur}" data-track-index="${i}">
      <div class="label">${esc(s.label)}</div>
      <h1>${esc(s.title)}</h1>
      ${body.join('\n      ')}
      ${s.fala ? `<div class="fala"><span>Fala:</span> ${esc(s.fala)}</div>` : ''}
    </section>`;
}

const sceneBlocks = scenes.map(sceneHtml).join('\n');
const anim = scenes
  .map(
    (s) => `tl.set("#s-${s.id}", { opacity: 0 }, 0);
tl.to("#s-${s.id}", { opacity: 1, duration: ${FADE} }, ${s.start});
tl.to("#s-${s.id}", { opacity: 0, duration: ${FADE} }, ${s.start + s.dur - FADE});`,
  )
  .join('\n');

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
    .scene { position: absolute; inset: 0; padding: 96px 140px 160px; opacity: 0; display: flex; flex-direction: column; gap: 28px; }
    .label { font-size: 26px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); }
    h1 { font-size: 84px; font-weight: 700; letter-spacing: -0.03em; line-height: 1.05; }
    .sub { font-size: 36px; color: var(--muted); max-width: 1300px; line-height: 1.35; }
    .op { font-size: 34px; line-height: 1.4; max-width: 1500px; background: #fff; border-left: 10px solid var(--accent); padding: 22px 28px; border-radius: 8px; }
    .op b { color: #7a5c00; }
    .code { font-family: "JetBrains Mono", "DejaVu Sans Mono", monospace; font-size: 32px; line-height: 1.45; background: #1d1d1b; color: #f5f5ef; padding: 36px 44px; border-radius: 14px; max-width: 1500px; white-space: pre-wrap; }
    .tbl { border-collapse: collapse; font-size: 28px; background: #fff; border-radius: 10px; overflow: hidden; }
    .tbl td { padding: 12px 22px; border-bottom: 1px solid #e3e1d6; vertical-align: top; }
    .tbl tr.th td { background: var(--ink); color: #fff; font-weight: 600; }
    .shot { max-height: 560px; width: auto; max-width: 1400px; border-radius: 14px; border: 2px solid #d8d6c9; }
    .fala { position: absolute; left: 140px; right: 140px; bottom: 56px; font-size: 28px; line-height: 1.4; background: rgba(29,29,27,.92); color: #fff; padding: 22px 28px; border-radius: 12px; }
    .fala span { color: var(--accent); font-weight: 700; }
  </style>
</head>
<body>
  <div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="1920" data-height="1080">
${sceneBlocks}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
${anim}
    window.__timelines["main"] = tl;
    tl.seek(0);
  </script>
</body>
</html>
`;

writeFileSync(new URL('./index.html', import.meta.url), html);
console.log('index.html gerado:', scenes.length, 'cenas, total', TOTAL, 's');
