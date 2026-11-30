# Sistema de Gestão de Eventos, Ingressos e Participantes (Ducktix)

Disciplina: Banco de Dados II — UDESC
Equipe: Bruno Werner

**Repositório (público):** <https://github.com/uBrunoow/ducktix>
**Vídeo de demonstração — Fase 2:** _link a incluir após a publicação no YouTube (não listado)_
**Vídeo de demonstração — Fase 1:** <https://youtu.be/fovdRduLR8Y>

> **Fase 2 — banco NoSQL MongoDB.** Este documento descreve o sistema como ele
> é entregue na Fase 2: o PostgreSQL da Fase 1 foi **substituído** por um banco
> equivalente orientado a documentos (**MongoDB 8**), e a aplicação passou a
> operar só sobre ele. Domínio e esquema conceitual (seções 1 e 2) são os
> mesmos da Fase 1; o esquema lógico (seção 3), as operações da aplicação
> (seção 4) e o banco (seção 5) são os do MongoDB. O que mudou em relação à
> Fase 1 está resumido no [Apêndice A](#apêndice-a--migração-a-partir-da-fase-1).
> O documento da Fase 1, com o esquema relacional, segue na branch
> `postgresql` do repositório, e os artefatos do PostgreSQL estão preservados
> em `ducktix/database/legacy-postgres/`.

## Onde está cada item da entrega

**Fase 2 — repositório**

| Exigência | Onde |
|---|---|
| (a) Código-fonte da aplicação, operando sobre o MongoDB | `ducktix/src/` — acesso ao banco em `ducktix/src/server/*/infrastructure/mongo-*.ts` |
| (b) Scripts de criação do banco de dados | `ducktix/database/criar-banco.js` (coleções, validadores e índices) e `ducktix/database/scripts/seed.mjs` (dados iniciais) — seção [5](#5-banco-de-dados) |
| (c) Instruções de compilação e execução | `README.md` (raiz do repositório) — resumidas na seção [6](#6-instruções-de-compilação-e-execução) |
| Demonstração | vídeo da Fase 2 (link acima) |

**Documento**

| Item | Seção |
|---|---|
| Introdução ao domínio de informação | [1](#1-introdução-ao-domínio-de-informação) |
| Esquema conceitual | [2](#2-esquema-conceitual) |
| Esquema lógico (MongoDB) na forma de dicionário de dados | [3](#3-esquema-lógico--modelo-de-documentos-mongodb) |
| Aplicação: CRUD, processos e relatórios sobre o MongoDB | [4](#4-a-aplicação) |

**Requisitos da aplicação**

| Exigência | Seção | Situação |
|---|---|---|
| CRUD de todas as entidades | [4.2](#42-crud-das-entidades) | parcial — ver [8.2](#82-pendente) |
| Processo de negócio para todas as associações (antigas tabelas associativas) | [4.3](#43-processos-de-negócio-das-associações) | 6 de 6 |
| Mínimo de 3 relatórios cruzando mais de uma entidade | [4.4](#44-relatórios-do-sistema) | 3 de 3 |
| Banco com dados previamente inseridos | [5](#5-banco-de-dados) | ✅ |
| Interface final não pode ser REST | [4.1](#41-interface-final) | ✅ interface gráfica |

---

## 1. Introdução ao Domínio de Informação

O domínio escolhido é a **gestão de eventos, ingressos e participantes** — um
sistema equivalente, em complexidade, a plataformas comerciais de venda de
ingressos e inscrições (ex.: Sympla, Eventbrite). O projeto, batizado
**Ducktix**, cobre o ciclo completo de vida de um evento: criação, publicação,
comercialização de ingressos, inscrição de participantes, emissão de ingressos,
check-in no dia do evento e tratamento de cancelamentos.

O domínio foi deliberadamente explorado além do trio trivial
"Evento – Participante – Ingresso", incorporando os seguintes aspectos do mundo
real:

- **Organizadores**: especialização de usuário responsável por criar e publicar
  eventos. Um organizador mantém múltiplos eventos ao longo do tempo.
- **Local do evento**: endereço em texto livre no próprio evento —
  obrigatório para eventos presenciais e híbridos, proibido para eventos 100%
  online (restrição garantida no banco).
- **Categorias**: taxonomia reutilizável (música, tecnologia, esporte…)
  associada a eventos em relação **muitos-para-muitos**: o modelo permite que
  um evento pertença a mais de uma categoria (a tela de criação usa uma).
- **Modalidade e ciclo de publicação**: um evento é presencial, online ou
  híbrido, transita por estados (rascunho, publicado, encerrado, cancelado) e
  tem visibilidade própria (público ou não listado) — o que impacta a venda e a
  aparição na vitrine.
- **Lotes de ingresso**: a venda não tem preço único fixo — o evento é dividido
  em lotes (1º lote, 2º lote, Pista, Meia), cada um com preço, vagas, prazo de
  encerramento e contador de vendas controlados.
- **Pedidos e itens de pedido**: o participante realiza um pedido que pode
  conter múltiplos itens (lotes diferentes, quantidades diferentes), refletindo
  o comportamento real de um carrinho. Carrinho e compra são a mesma entidade em
  estados distintos, com **reserva temporária de 30 minutos** das vagas.
- **Pagamentos**: entidade própria, com método (cartão, Pix, boleto), status
  (pendente, aprovado, recusado, estornado) e valor — desacoplando a etapa
  financeira da emissão dos ingressos e permitindo mais de uma tentativa.
- **Cupons de desconto**: com tipo (percentual ou fixo), janela de validade,
  limite de uso e **restrição opcional a eventos específicos**. Cada aplicação
  é registrada individualmente, com o desconto rateado por evento.
- **Participantes**: quem ocupa a vaga **não precisa ter conta**. Uma pessoa
  pode comprar 3 ingressos nominais a 3 amigos diferentes, e cada um deles
  existe como participante próprio.
- **Inscrições**: o vínculo participante × evento, criado na confirmação do
  pedido — uma inscrição por unidade comprada. É a entidade central dos
  relatórios de ocupação, presença e receita.
- **Ingressos**: cada inscrição materializa um ingresso com código único, que
  vira o QR apresentado na entrada.
- **Check-in**: controle de entrada, vinculado a um ingresso específico e ao
  usuário que operou a portaria. No máximo um por ingresso.
- **Cancelamentos**: fluxo de pós-venda — o participante solicita o
  cancelamento de uma inscrição, com motivo, e o organizador aprova ou nega;
  ficam registradas as datas de solicitação e resolução.

Regras de negócio que o modelo sustenta: um evento publicado precisa de
informações mínimas; a quantidade vendida de um lote nunca ultrapassa as vagas
(a concorrência de venda é resolvida no banco, com um update condicional
atômico); o preço pago é
histórico e não muda se o lote for reajustado; um ingresso só é emitido após a
confirmação do pedido; e presença é um fato datado, distinto de estar inscrito
— quem não comparece é o *no-show*, que o relatório precisa evidenciar.

---

## 2. Esquema Conceitual

### 2.1 Diagrama Entidade-Relacionamento

![Diagrama entidade-relacionamento do Ducktix](ducktix/docs/diagramas/modelo-conceitual.png)

Notação pé-de-galinha: `||` exatamente um, `o|` zero ou um, `|{` um ou mais,
`o{` zero ou mais. Fonte editável do diagrama:
`ducktix/docs/diagramas/modelo-conceitual.mmd` (Mermaid); versão vetorial em
`modelo-conceitual.svg`.

### 2.2 Entidades e atributos principais

| Entidade | Atributos principais |
|---|---|
| **USUARIO** | nome, e-mail (único), senha (hash), papel, CPF/CNPJ, foto, criado em |
| **ORGANIZADOR** | nome fantasia, documento, e-mail de contato |
| **PARTICIPANTE** | nome, sobrenome, e-mail, CPF, celular, nome no crachá, LinkedIn, GitHub, empresa, segmento, cargo, nível |
| **CATEGORIA** | nome (único), slug |
| **EVENTO** | slug, nome, descrição, local, modalidade, formato online, status, visibilidade, início, término, imagem, destaque na vitrine |
| **LOTE** | nome, preço, vagas, vendidos, início e fim da venda, ordem |
| **PEDIDO** | status, criado em, reservado até, confirmado em, CPF e endereço de cobrança; enquanto aberto: cupom aplicado e rascunho dos participantes |
| **ITEM_PEDIDO** | quantidade, preço unitário congelado |
| **PAGAMENTO** | método, status, valor, código externo, pago em |
| **CUPOM** | código (único dentro de cada evento), tipo, valor, validade, limite, usos, ativo |
| **USO_DE_CUPOM** | desconto concedido, usado em |
| **INSCRICAO** | preço pago, status, como conheceu, inscrito em |
| **INGRESSO** | código (único), status, emitido em |
| **CHECK_IN** | realizado em, operador |
| **CANCELAMENTO** | motivo, status, solicitado em, resolvido em |

### 2.3 Cardinalidades e participação

| Relacionamento | Cardinalidade | Participação |
|---|---|---|
| USUARIO — ORGANIZADOR | 1 : 0..1 | Um usuário tem no máximo um perfil de organizador |
| USUARIO — PARTICIPANTE | 1 : N | Participante pode não ter conta (ingresso nominal a terceiro) |
| USUARIO — PEDIDO | 1 : N | Todo pedido tem um comprador com conta |
| ORGANIZADOR — EVENTO | 1 : N | Evento obrigatoriamente tem organizador |
| EVENTO — CATEGORIA | N : N | Via `EVENTO_CATEGORIA` |
| EVENTO — LOTE | 1 : N | O assistente de criação exige o primeiro lote |
| PEDIDO — ITEM_PEDIDO | 1 : N | Pedido confirmado tem ao menos um item |
| LOTE — ITEM_PEDIDO | 1 : N | Item aponta exatamente um lote |
| PEDIDO — PAGAMENTO | 1 : N | Pedido aberto pode ter zero pagamentos |
| CUPOM — PEDIDO | 0..1 : N | Cupom aplicado durante o checkout (opcional) |
| CUPOM — EVENTO | N : N | Via `CUPOM_EVENTO` (restrição da campanha) |
| CUPOM — PEDIDO — EVENTO | ternário | Via `USO_DE_CUPOM`, registrado na confirmação |
| ITEM_PEDIDO — INSCRICAO | 1 : N | Uma inscrição por unidade comprada |
| PARTICIPANTE — INSCRICAO | 1 : N | Quem ocupa a vaga |
| INSCRICAO — INGRESSO | 1 : 1 | Toda inscrição materializa um ingresso |
| INGRESSO — CHECK_IN | 1 : 0..1 | No máximo um check-in por ingresso |
| USUARIO — CHECK_IN | 0..1 : N | Operador da portaria (nulo se a conta for removida) |
| INSCRICAO — CANCELAMENTO | 1 : N | Inscrição pode não ter nenhuma solicitação |

### 2.4 Observações de modelagem

1. **Participante não é usuário.** São entidades separadas porque o comprador
   (sempre um `USUARIO`) pode emitir ingressos nominais a terceiros sem conta
   no sistema. O vínculo com quem pagou fica no pedido (`compradorId`).
2. **Carrinho não é entidade própria.** É o `PEDIDO` com status `aberto` —
   modelar um "carrinho" separado duplicaria itens e preços.
3. **Inscrição é a associativa central.** Ela liga participante, evento, item de
   pedido e lote, e é dela que saem os três relatórios.
4. **Cupom é criado dentro de um evento.** Na aplicação, o organizador cria o
   cupom a partir da página do evento, o que gera a linha em `CUPOM_EVENTO`. O
   mesmo código pode existir em eventos diferentes, mas não duas vezes no mesmo
   evento, e o checkout só aceita o cupom no evento vinculado.
5. **Relações 1:1 ficam dentro da entidade dona.** Dados de cobrança pertencem
   ao pedido e dados profissionais pertencem ao participante: em ambos os casos
   a cardinalidade é 1:1 e o dado nunca é lido sem a entidade dona, então eles
   são campos (ou subdocumentos) dela, não estruturas à parte.
6. **Não há cadastro de locais.** O endereço do evento é texto livre no próprio
   evento — a plataforma não reutiliza locais entre eventos.
7. **Estado transitório do carrinho fica no pedido.** Enquanto o pedido está
   `aberto`, `pedidos.cupomId` guarda o cupom digitado e
   `pedidos.participantesRascunho` guarda o formulário de participantes ainda
   não enviado. O fato definitivo só é gravado na confirmação (`USO_DE_CUPOM`,
   `PARTICIPANTE`, `INSCRICAO`).
---

## 3. Esquema Lógico — Modelo de Documentos (MongoDB)

**SGBD:** MongoDB 8 (local via Docker; MongoDB Atlas em produção), acessado
pelo driver oficial `mongodb` para Node.js, sem ODM.
**Script de criação:** `ducktix/database/criar-banco.js` — cria as coleções com
validador `$jsonSchema` (`validationLevel: strict`, `validationAction: error`)
e os índices. Os tipos dos documentos na aplicação estão em
`ducktix/src/server/db/colecoes.ts`.

### 3.1 Do esquema conceitual às coleções

A modelagem partiu de **como a aplicação lê os dados**, não de uma coleção por
entidade:

- **Embutir** (*embedding*) o que aparece junto numa tela, tem tamanho limitado
  e muda junto com o documento dono: lotes e categorias no evento; itens,
  pagamentos e cobrança no pedido; vínculo com eventos e histórico de usos no
  cupom; participante, ingresso, check-in e cancelamentos na inscrição.
- **Referenciar** (por id) o que cresce sem limite ou é consultado por outro
  caminho: inscrições não ficam dentro do evento (um evento passa de mil
  inscrições, e cada uma recebe check-in separadamente) nem dentro do pedido
  (a lista de inscritos é consultada e paginada por evento).
- **Cópias controladas** (*referência estendida*): o nome do organizador no
  evento e o nome do lote na inscrição evitam leituras extras nas telas mais
  acessadas. O nome do lote não diverge porque lote com venda não pode ser
  editado.

| Coleção | Entidades e associações do esquema conceitual | Como ficaram |
|---|---|---|
| `usuarios` | USUARIO, ORGANIZADOR | organizador **embutido** (1:1, sempre lido com o usuário) |
| `tokensRedefinicaoSenha` | token de redefinição de senha | documento próprio; índice **TTL** apaga os vencidos |
| `categorias` | CATEGORIA | documento próprio (lista de filtros da vitrine) |
| `eventos` | EVENTO, LOTE, EVENTO_CATEGORIA | lotes e categorias **embutidos**; organizador como referência estendida |
| `cupons` | CUPOM, CUPOM_EVENTO, USO_DE_CUPOM | eventos válidos (`eventosIds`) e histórico de usos **embutidos** |
| `pedidos` | PEDIDO, ITEM_PEDIDO, PAGAMENTO | itens, pagamentos e cobrança **embutidos** |
| `inscricoes` | INSCRICAO, PARTICIPANTE, INGRESSO, CHECK_IN, CANCELAMENTO | um documento por ingresso nominal, com tudo **embutido**; **referencia** evento e pedido |

```text
usuarios ──(organizador.usuarioId)──< eventos >──(eventosIds)── cupons
   │                                    │  ▲
   │ compradorId                        │  │ itens.eventoId / itens.loteId
   ▼                                    │  │
pedidos ──(pedidoId, itemPedidoId)──< inscricoes (eventoId) >───┘
```

`>` marca o lado "muitos"; o que não aparece no diagrama está embutido.

**Convenções:** coleções no plural em `camelCase`; `_id` do tipo **string**
com UUID v4 gerado pela aplicação (não `ObjectId`), para que ids de URLs,
sessões e QR codes sejam estáveis; subdocumentos com identidade própria (lote,
item, pagamento, uso de cupom, cancelamento) também têm `_id`; dinheiro em
**centavos** inteiros (`int`/`long`), nunca ponto flutuante; datas como
`date` (UTC).

**Legenda:** `R` obrigatório (`required`) · `N` aceita `null` · `E` enumeração ·
`UK` índice único · `→` referência a outra coleção · `[]` array de
subdocumentos · `{}` subdocumento.

### 3.2 `usuarios`

| Campo | Tipo BSON | Restrições | Descrição |
|---|---|---|---|
| _id | string | R | UUID do usuário |
| nome | string | R, máx. 120 | Nome de exibição |
| email | string | R, máx. 160, **UK** | Login e contato |
| senhaHash | string | R, máx. 255 | Hash scrypt da senha |
| papel | string | R, E {participante, organizador} | Área de acesso |
| cpfCnpj | string | N, padrão `^([0-9]{11}\|[0-9]{14})$` | Só dígitos |
| fotoUrl | string | N | Foto de perfil (Vercel Blob) |
| criadoEm | date | R | Cadastro |
| organizador | {} | N | Perfil de organizador (1:1); nasce no primeiro evento da conta |
| organizador.id | string | R | Id do perfil (copiado nos eventos) |
| organizador.nomeFantasia | string | R, máx. 140 | Nome na vitrine |
| organizador.documento | string | N | CNPJ/CPF |
| organizador.emailContato | string | N | Contato público |

### 3.3 `tokensRedefinicaoSenha`

| Campo | Tipo BSON | Restrições | Descrição |
|---|---|---|---|
| _id | string | R | O próprio token (chave) |
| usuarioId | string | R, → `usuarios` | Dono do token |
| expiraEm | date | R, **índice TTL** | O MongoDB remove o documento ao vencer |

### 3.4 `categorias`

| Campo | Tipo BSON | Restrições | Descrição |
|---|---|---|---|
| _id | string | R | UUID |
| nome | string | R, máx. 60, **UK** | Ex.: Música, Tecnologia |
| slug | string | R, máx. 60, **UK** | Usado na URL da vitrine |

### 3.5 `eventos`

| Campo | Tipo BSON | Restrições | Descrição |
|---|---|---|---|
| _id | string | R | UUID |
| slug | string | R, máx. 160, **UK** | URL pública do evento |
| nome | string | R, máx. 140 | Título |
| descricao | string | R | Texto rico (HTML) |
| local | string | N; ver regra *local × modalidade* | Endereço em texto livre |
| modalidade | string | R, E {presencial, online, hibrido} | Formato do evento |
| formatoOnline | string | N, E {ao-vivo, videoconferencia, desafio-virtual, conteudo-digital} | Como acontece a parte online |
| status | string | R, E {rascunho, publicado, encerrado, cancelado} | Ciclo de publicação |
| visibilidade | string | R, E {publico, nao-listado} | Aparece ou não na vitrine |
| comecaEm / terminaEm | date | R; `terminaEm > comecaEm` | Período |
| imagemUrl | string | N | Capa |
| isHighlighted | bool | R | Destaque na vitrine |
| criadoEm | date | R | Criação |
| organizador | {} | R | Referência estendida ao organizador |
| organizador.id | string | R | → `usuarios.organizador.id` |
| organizador.usuarioId | string | N, → `usuarios` | Conta dona do evento |
| organizador.nome | string | R | Cópia do nome fantasia (vitrine sem leitura extra) |
| categorias | [] | R | Associação evento × categoria (N:N) |
| categorias[].id / .nome | string | R | → `categorias`, com o nome copiado |
| lotes | [] | R; nomes únicos no evento | Lotes de ingresso (1:N) |
| lotes[]._id | string | R | UUID do lote (referenciado por itens e inscrições) |
| lotes[].nome | string | R | Ex.: 1º lote, Meia |
| lotes[].precoCentavos | int | R, ≥ 0 | Preço atual (0 = gratuito) |
| lotes[].vagas | int | R, ≥ 1 | Capacidade do lote |
| lotes[].vendidos | int | R, ≥ 0, `vendidos ≤ vagas` | Contador de vendas |
| lotes[].iniciaEm / encerraEm | date | N; `encerraEm > iniciaEm` quando ambos existem | Janela de venda |
| lotes[].ordem | int | R | Posição na fila de lotes |

Regras entre campos, no validador (`$expr`/`$or`), que equivalem aos `CHECK`s
da Fase 1:

- **período:** `terminaEm > comecaEm`;
- **local × modalidade:** online ⇒ `local` nulo e `formatoOnline` preenchido;
  presencial ⇒ `local` preenchido e `formatoOnline` nulo; híbrido ⇒ ambos
  preenchidos;
- **cada lote:** `vendidos ≤ vagas` e janela de venda coerente;
- **nome do lote único no evento:** `$size` do conjunto de nomes = `$size` de
  `lotes`.

### 3.6 `cupons`

| Campo | Tipo BSON | Restrições | Descrição |
|---|---|---|---|
| _id | string | R | UUID |
| codigo | string | R, máx. 24 | Código digitado no checkout (único dentro de cada evento) |
| tipoDesconto | string | R, E {percentual, fixo} | Tipo do desconto |
| valor | int | R, ≥ 1; percentual ⇒ ≤ 100 | Percentual ou centavos |
| validoDe / validoAte | date | R; `validoAte > validoDe` | Janela de validade |
| limiteUso | int | R, ≥ 1 | Teto de usos |
| usos | int | R, ≥ 0, `usos ≤ limiteUso` | Contador de usos |
| ativo | bool | R | Pode ser desativado pelo organizador |
| criadoEm | date | R | Criação |
| eventosIds | [string] | R, → `eventos` | Associação cupom × evento: eventos onde o cupom vale |
| historicoDeUsos | [] | R | Associação cupom × pedido × evento: um registro por uso |
| historicoDeUsos[]._id | string | R | UUID do uso |
| historicoDeUsos[].pedidoId | string | R, → `pedidos` | Pedido que usou |
| historicoDeUsos[].eventoId | string | R, → `eventos` | Evento do desconto |
| historicoDeUsos[].descontoCentavos | int | R, ≥ 0 | Desconto concedido nesse evento |
| historicoDeUsos[].usadoEm | date | R | Momento da confirmação |

O histórico fica embutido porque é limitado por `limiteUso`.

### 3.7 `pedidos`

| Campo | Tipo BSON | Restrições | Descrição |
|---|---|---|---|
| _id | string | R | UUID |
| compradorId | string | R, → `usuarios` | Quem compra (sempre tem conta) |
| status | string | R, E {aberto, confirmado, cancelado} | `aberto` é o carrinho |
| criadoEm | date | R | Abertura |
| reservadoAte | date | N | Fim da reserva de 30 min das vagas |
| confirmadoEm | date | N | Confirmação |
| cupomId | string | N, → `cupons` | Cupom digitado enquanto o pedido está aberto |
| participantesRascunho | array | N | Formulário de participantes ainda não confirmado |
| cobranca | {} | N; existe inteiro ou é nulo | Dados de cobrança (1:1) |
| cobranca.cpf | string | R, 11 dígitos | CPF do pagador |
| cobranca.endereco | {} | R: cep (máx. 8), logradouro, cidade, uf (2) | Endereço; numero, complemento e bairro opcionais |
| itens | [] | R; um item por lote | Itens do pedido (associação pedido × lote) |
| itens[]._id | string | R | UUID do item (referenciado pelas inscrições) |
| itens[].loteId | string | R, → `eventos.lotes._id` | Lote comprado |
| itens[].eventoId | string | R, → `eventos` | Evento do lote |
| itens[].quantidade | int | R, ≥ 1 | Unidades |
| itens[].precoUnitarioCentavos | int | R, ≥ 0 | Preço **congelado** no momento da compra |
| pagamentos | [] | R | Tentativas de pagamento (1:N) |
| pagamentos[]._id | string | R | UUID |
| pagamentos[].metodo | string | R, E {cartao, pix, boleto} | Método |
| pagamentos[].status | string | R, E {pendente, aprovado, recusado, estornado} | Situação |
| pagamentos[].valorCentavos | int | R, ≥ 0 | Valor |
| pagamentos[].codigoExterno | string | N | Id no gateway (simulado) |
| pagamentos[].criadoEm / pagoEm | date | R / N | Datas |

### 3.8 `inscricoes`

Um documento por ingresso nominal.

| Campo | Tipo BSON | Restrições | Descrição |
|---|---|---|---|
| _id | string | R | UUID da inscrição |
| eventoId | string | R, → `eventos` | Evento |
| pedidoId | string | R, → `pedidos` | Pedido de origem |
| itemPedidoId | string | R, → `pedidos.itens._id` | Item de origem |
| compradorId | string | R, → `usuarios` | Quem comprou |
| lote | {} | R | `id` (→ `eventos.lotes._id`) e `nome` copiado |
| precoPagoCentavos | int | R, ≥ 0 | Preço histórico pago |
| status | string | R, E {ativa, cancelada} | Situação |
| comoConheceu | string | N | Origem informada no checkout |
| inscritoEm | date | R | Emissão |
| pedidoCriadoEm / pedidoConfirmadoEm | date | R / N | Cópias do pedido, usadas para ordenar a lista de inscritos |
| participante | {} | R | Quem ocupa a vaga (não precisa ter conta) |
| participante.nome / sobrenome | string | R, máx. 80 | Nome |
| participante.email | string | R, máx. 160 | Contato |
| participante.cpf, celular, nomeCracha, linkedin, github, empresa, segmento, cargo, nivel | string | N | Dados pessoais e profissionais (1:1) |
| ingresso | {} | R | Ingresso da inscrição (1:1) |
| ingresso.id | string | R, **UK** | UUID do ingresso |
| ingresso.codigo | string | R, máx. 64, **UK** | Conteúdo do QR Code |
| ingresso.status | string | R, E {emitido, utilizado, cancelado} | Situação |
| ingresso.emitidoEm | date | R | Emissão |
| checkIn | {} | N | Entrada (0..1); `null` = ainda não entrou |
| checkIn.realizadoEm | date | R | Momento da entrada |
| checkIn.operadorId | string | N, → `usuarios` | Quem operou a portaria |
| cancelamentos | [] | R | Solicitações de cancelamento (0..N) |
| cancelamentos[]._id | string | R | UUID |
| cancelamentos[].motivo | string | N, máx. 200 | Motivo |
| cancelamentos[].status | string | R, E {solicitado, aprovado, negado} | Decisão |
| cancelamentos[].solicitadoEm / resolvidoEm | date | R / N | Datas |

### 3.9 Entidades e associações no modelo de documentos

| Tipo | Onde está |
|---|---|
| **Entidade** com documento próprio | `usuarios`, `tokensRedefinicaoSenha`, `categorias`, `eventos`, `cupons`, `pedidos`, `inscricoes` |
| **Entidade** embutida | organizador (em `usuarios`), lote (em `eventos`), pagamento (em `pedidos`), participante, ingresso e cancelamento (em `inscricoes`) |
| **Associação** | evento × categoria → `eventos.categorias`; pedido × lote → `pedidos.itens`; cupom × evento → `cupons.eventosIds`; cupom × pedido × evento → `cupons.historicoDeUsos`; participante × evento → documento de `inscricoes`; ingresso × check-in → `inscricoes.checkIn` |

### 3.10 Redundâncias deliberadas

O modelo de documentos troca normalização por leituras de um documento só.
Cada redundância tem dono e motivo:

| Campo | Motivo |
|---|---|
| `eventos.organizador.nome` | A vitrine mostra o organizador sem ler `usuarios` |
| `eventos.categorias[].nome` | Filtro e exibição da categoria sem ler `categorias` |
| `eventos.lotes[].vendidos`, `cupons.usos` | Contadores verificados e incrementados de forma atômica na venda e no uso do cupom |
| `pedidos.itens[].precoUnitarioCentavos`, `inscricoes.precoPagoCentavos` | **Não é redundância**: é o preço histórico, que não muda se o lote for reajustado |
| `pedidos.itens[].eventoId` | Pedido de um evento sem desmontar os lotes |
| `inscricoes.lote.nome`, `pedidoCriadoEm`, `pedidoConfirmadoEm`, `compradorId` | Lista de inscritos paginada sem ler pedidos nem eventos; o nome do lote não diverge porque lote com venda não pode ser editado |

### 3.11 Restrições

O MongoDB não tem `CHECK` nem chave estrangeira. Cada tipo de regra tem o seu
mecanismo:

| Regra | Mecanismo no MongoDB |
|---|---|
| Campos obrigatórios, tipos, tamanhos, domínios | `$jsonSchema` (`required`, `bsonType`, `maxLength`, `enum`, `minimum`, `pattern`) |
| Regras entre campos (período, local × modalidade, `vendidos ≤ vagas`, `usos ≤ limiteUso`) | `$expr` / `$or` no validador |
| Unicidade global (e-mail, slug, código do ingresso) | índices únicos |
| Unicidade dentro do documento (nome do lote no evento, um item por lote no pedido) | validador (`$setUnion`) e condição no filtro do update que insere |
| Remoção em cascata | os subdocumentos saem junto com o documento dono |
| Remoção bloqueada por referência (lote ou evento com pedidos) | verificação no repositório antes de excluir |
| Concorrência (estoque, limite de cupom, um check-in por ingresso) | update condicional atômico num único documento |

Um documento que viole o validador é recusado pelo próprio banco
(`Document failed validation`).

### 3.12 Índices

25 índices, declarados em `criar-banco.js`:

| Coleção | Índice | Tipo | Uso |
|---|---|---|---|
| `usuarios` | `{ email: 1 }` | único | login |
| `tokensRedefinicaoSenha` | `{ expiraEm: 1 }` | **TTL** | remove tokens vencidos |
| `tokensRedefinicaoSenha` | `{ usuarioId: 1 }` | | tokens do usuário |
| `categorias` | `{ nome: 1 }`, `{ slug: 1 }` | únicos | filtros da vitrine |
| `eventos` | `{ slug: 1 }` | único | página pública |
| `eventos` | `{ status: 1, comecaEm: 1 }` | | vitrine |
| `eventos` | `{ isHighlighted: 1, status: 1, visibilidade: 1, comecaEm: 1 }` | | destaques |
| `eventos` | `{ 'organizador.usuarioId': 1, comecaEm: 1 }` | | painel do organizador |
| `eventos` | `{ 'categorias.nome': 1 }` | | filtro por categoria |
| `cupons` | `{ codigo: 1, eventosIds: 1 }` | | cupom digitado no checkout |
| `cupons` | `{ 'historicoDeUsos.eventoId': 1 }`, `{ criadoEm: -1 }` | | relatório de cupons, listagem |
| `pedidos` | `{ compradorId: 1, status: 1, criadoEm: -1 }` | | carrinho e meus ingressos |
| `pedidos` | `{ 'itens._id': 1 }`, `{ 'itens.loteId': 1 }`, `{ 'itens.eventoId': 1 }` | | emissão, exclusão de lote/evento, pedidos do evento |
| `inscricoes` | `{ 'ingresso.codigo': 1 }`, `{ 'ingresso.id': 1 }` | únicos | leitura do QR na portaria |
| `inscricoes` | `{ eventoId: 1, pedidoCriadoEm: -1 }` | | lista de inscritos paginada |
| `inscricoes` | `{ eventoId: 1, 'participante.cpf': 1, status: 1 }` | | "este CPF já tem ingresso no evento?" |
| `inscricoes` | `{ eventoId: 1, 'checkIn.realizadoEm': -1 }` | | últimas entradas |
| `inscricoes` | `{ itemPedidoId: 1 }`, `{ pedidoId: 1 }`, `{ 'cancelamentos.status': 1, eventoId: 1 }` | | ingressos do pedido, cancelamentos pendentes |

---

## 4. A Aplicação

### 4.1 Interface final

A interface final é uma **aplicação web com interface gráfica**, construída em
Next.js (App Router) + TypeScript. As leituras são feitas por **Server
Components** e as escritas por **Server Actions** — funções que rodam no
servidor e são invocadas diretamente pelos formulários da interface.

> [!important] Sobre a exigência "REST não será aceito como interface final"
> O sistema **não expõe uma API REST como interface final**. A interface é a
> própria aplicação gráfica, e a camada de aplicação
> (`src/server/*/application/`) é chamada diretamente pelas Server Actions. A
> rota HTTP existente em `src/app/api/uploads` é apenas um adaptador auxiliar
> para upload de imagens e não acessa o banco.

Arquitetura em camadas, por contexto (`identity`, `event`, `ticketing`,
`participation`):

```
domain/            regras de negócio puras (sem banco, HTTP ou React)
application/       casos de uso — orquestram domínio + ports
ports/             interfaces de repositório
infrastructure/    repositórios MongoDB (mongo-*.ts) e integrações
```

Todo acesso ao banco está nos 7 repositórios de `infrastructure/`:
`mongo-usuarios.ts`, `mongo-catalogo.ts`, `mongo-pedidos.ts`,
`mongo-cupons.ts`, `mongo-inscricoes.ts`, `mongo-ingressos.ts` e
`mongo-cancelamentos.ts`.

### 4.2 CRUD das entidades

O enunciado define CRUD como **cadastro, consulta, atualização e remoção**.

| # | Entidade | Coleção | C | R | U | D | Onde na aplicação · operação no MongoDB |
|---|---|---|:--:|:--:|:--:|:--:|---|
| 1 | Usuário | `usuarios` | ✅ | ✅ | ✅ | ⬜ | `/register`, `/login`, `/account` · `insertOne`, `findOne({ email })`, `findOneAndUpdate({ _id }, { $set })` |
| 2 | Evento | `eventos` | ✅ | ✅ | ✅ | ✅ | `/organizer/events/new`, `/organizer/events`, `/organizer/events/{id}/edit` · `insertOne` com lotes e categoria, `find`, `findOneAndUpdate`, `deleteOne` (bloqueado se houver pedidos) |
| 3 | Lote | `eventos.lotes` | ✅ | ✅ | ✅ | ✅ | `/organizer/events/{id}/lotes` · `$push`, `$set` em `lotes.$`, `$pull` — editar e excluir só sem vendas |
| 4 | Cupom | `cupons` | ✅ | ✅ | 🟡 | ⬜ | `/organizer/events/{id}/coupons` · `insertOne`, `find`, `updateOne({ $set: { ativo } })` — atualização limitada a ativar/desativar |
| 5 | Pedido | `pedidos` | ✅ | ✅ | ✅ | 🟡 | carrinho → `/checkout/{id}` → pagamento · `insertOne`, `findOneAndUpdate`; remoção lógica (status `cancelado`) |
| 6 | Pagamento | `pedidos.pagamentos` | ✅ | ✅ | — | — | `/checkout/{id}/payment` · pipeline de update que substitui o pendente e calcula o valor |
| 7 | Ingresso | `inscricoes.ingresso` | ✅ | ✅ | ✅ | — | emitido na confirmação; `/my-tickets` · `insertOne`; status `cancelado` quando o cancelamento é aprovado |
| 8 | Participante | `inscricoes.participante` | ✅ | ✅ | ⬜ | ⬜ | criado no checkout; `/organizer/events/{id}/attendees` · `find` paginado |
| 9 | Cancelamento | `inscricoes.cancelamentos` | ✅ | ✅ | ✅ | — | `/my-tickets/{id}` e `/organizer/events/{id}/cancellations` · `$push` da solicitação; decisão com `$set` em `cancelamentos.$` |
| 10 | Token de redefinição | `tokensRedefinicaoSenha` | ✅ | ✅ | — | ✅ | `/forgot-password`, `/reset-password` · `insertOne`, `findOne`, `deleteOne` + TTL |
| 11 | Organizador | `usuarios.organizador` | 🟡 | ✅ | ⬜ | ⬜ | criado junto com o primeiro evento · `findOneAndUpdate({ _id, organizador: null }, { $set })` |
| 12 | Categoria | `categorias` | ⬜ | ✅ | ⬜ | ⬜ | consumida na criação de evento e na vitrine; **sem tela de cadastro** |

✅ implementado · 🟡 parcial · ⬜ pendente · — não se aplica (registro
histórico, que não deve ser alterado ou apagado)

> [!warning] Situação declarada honestamente
> A aplicação **ainda não cobre o CRUD completo de todas as entidades**. As
> lacunas, as mesmas da Fase 1, estão na seção [8.2](#82-pendente).

### 4.3 Processos de negócio das associações

Cada uma das 6 associações do esquema conceitual tem um processo de negócio
próprio, não um CRUD genérico.

| # | Associação | Onde fica | Processo de negócio | Operação no MongoDB | Onde |
|---|---|---|---|---|---|
| 1 | pedido × lote | `pedidos.itens` | **Adicionar ao carrinho** — valida se o lote está aberto, congela o preço e abre a reserva de 30 min | `$inc` na quantidade do item do mesmo lote, ou `$push` de um item novo com `'itens.loteId': { $ne }` no filtro | `/events/{slug}` |
| 2 | participante × evento | `inscricoes` | **Emitir ingresso** — na confirmação, uma inscrição por unidade comprada, nominal, e baixa das vagas do lote | `updateOne` condicional em `eventos` (`$inc` em `lotes.$.vendidos`) + `insertOne` em `inscricoes` com participante e ingresso | `/checkout/{id}/payment` |
| 3 | cupom × pedido × evento | `cupons.historicoDeUsos` | **Aplicar cupom** — valida janela, limite e evento; na confirmação rateia o desconto entre os eventos do pedido | um `updateOne` com `$expr: { $lt: ['$usos', '$limiteUso'] }` no filtro, `$inc: { usos: 1 }` e `$push` no histórico | `/checkout/{id}` |
| 4 | cupom × evento | `cupons.eventosIds` | **Restringir campanha** — o cupom é criado dentro do evento e só vale nele | `findOne({ codigo, eventosIds: eventoId })` | `/organizer/events/{id}/coupons/new` |
| 5 | evento × categoria | `eventos.categorias` | **Classificar evento** — define em que trilha da vitrine o evento aparece | gravado no `insertOne` do evento; filtro por `categorias.nome` | assistente de criação e vitrine |
| 6 | ingresso × check-in | `inscricoes.checkIn` | **Realizar check-in** — valida que o ingresso existe, é do evento e não foi usado; marca presença | `findOne({ 'ingresso.codigo' })` + `updateOne({ _id, checkIn: null }, { $set: { checkIn } })` | `/organizer/events/{id}/check-in` |

Detalhes dos processos com concorrência:

**Baixa de estoque** (`mongo-catalogo.ts`, `registrarVenda`). O teste da vaga e
o incremento acontecem na mesma operação atômica do documento do evento; se
outro comprador levou a última vaga, o filtro não casa e a compra é recusada:

```js
db.eventos.updateOne(
  { _id: eventoId, lotes: { $elemMatch: { _id: loteId, vendidos: { $lte: vagas - quantidade } } } },
  { $inc: { 'lotes.$.vendidos': quantidade } }
)
// modifiedCount === 0 → sem estoque
```

Os testes confirmam: 12 confirmações simultâneas de 1 ingresso num lote de 5
vagas resultam em exatamente 5 vendas.

**Check-in** (`mongo-inscricoes.ts`, `registrarCheckIn`). O filtro
`checkIn: null` garante uma entrada por ingresso: a segunda leitura do mesmo
código não altera nada e a portaria informa "já utilizado".

**Cancelamento aprovado** (`mongo-cancelamentos.ts`). Decisão da solicitação,
status da inscrição e status do ingresso mudam num único `updateOne` sobre o
documento da inscrição, que só casa se a solicitação ainda estiver
`solicitado`; em seguida a vaga volta ao lote (`$inc: -1` em
`lotes.$.vendidos`).

**Confirmação do pedido.** Não há transação entre coleções: a confirmação
grava, em sequência, o uso do cupom, a baixa de estoque, os ingressos e o
status do pedido — cada passo atômico e protegido por filtro —, e um pedido
já confirmado não pode ser confirmado de novo.

### 4.4 Relatórios do sistema

Os três relatórios são **por evento** e ficam nas abas da página do evento no
painel do organizador (`/organizer/events/{id}`). Cada um cruza mais de uma
entidade.

| # | Relatório | Onde | Dados cruzados | Métricas |
|---|---|---|---|---|
| 1 | **Participação** | abas *Visão geral* e *Participantes* | `eventos` × `inscricoes` (com ingresso e check-in embutidos) | inscritos, presentes, ausentes (*no-show*), taxa de presença, ocupação |
| 2 | **Vendas por lote** | aba *Visão geral* | `eventos.lotes` × `pedidos.itens` (pedidos confirmados) | vendidos, vagas, ocupação, receita, ticket médio |
| 3 | **Cupons do evento** | aba *Cupons* | `cupons` (com vínculo e usos embutidos) × `pedidos` | usos, aproveitamento do limite, pedidos com desconto, desconto concedido |

As agregações abaixo produzem cada relatório. Para rodar no `mongosh`
(`docker compose exec mongo mongosh ducktix`):

```js
const eventoId = db.eventos.findOne({ slug: 'festival-de-inverno-tardio' })._id;
```

**Relatório 1 — Participação.** O `$lookup` traz as inscrições do evento;
ingresso e check-in já estão dentro de cada uma:

```js
db.eventos.aggregate([
  { $match: { _id: eventoId } },
  { $lookup: { from: 'inscricoes', localField: '_id', foreignField: 'eventoId', as: 'i',
               pipeline: [{ $project: { status: 1, presente: { $ne: ['$checkIn', null] } } }] } },
  { $project: {
      _id: 0, evento: '$nome', vagas: { $sum: '$lotes.vagas' },
      inscritos: { $size: { $filter: { input: '$i', cond: { $eq: ['$$this.status', 'ativa'] } } } },
      presentes: { $size: { $filter: { input: '$i', cond: '$$this.presente' } } },
      ausentes:  { $size: { $filter: { input: '$i', cond: {
                   $and: [{ $eq: ['$$this.status', 'ativa'] }, { $not: ['$$this.presente'] }] } } } } } },
  { $set: {
      presencaPct: { $round: [{ $multiply: [100, { $divide: ['$presentes', { $max: ['$inscritos', 1] }] }] }, 0] },
      ocupacaoPct: { $round: [{ $multiply: [100, { $divide: ['$inscritos', '$vagas'] }] }, 0] } } },
  { $unset: 'vagas' }
])
```

```js
[ { evento: 'Festival de Inverno Tardio', inscritos: 1084, presentes: 921, ausentes: 163,
    presencaPct: 85, ocupacaoPct: 43 } ]
```

**Relatório 2 — Vendas por lote** (pedidos confirmados; receita bruta, antes
de cupons). `$unwind` abre os lotes embutidos e os itens dos pedidos:

```js
db.eventos.aggregate([
  { $match: { _id: eventoId } },
  { $unwind: '$lotes' },
  { $lookup: { from: 'pedidos', as: 'vendas', let: { loteId: '$lotes._id' }, pipeline: [
      { $match: { status: 'confirmado', $expr: { $in: ['$$loteId', '$itens.loteId'] } } },
      { $unwind: '$itens' },
      { $match: { $expr: { $eq: ['$itens.loteId', '$$loteId'] } } },
      { $group: { _id: null, vendidos: { $sum: '$itens.quantidade' },
                  receitaCentavos: { $sum: { $multiply: ['$itens.quantidade', '$itens.precoUnitarioCentavos'] } } } } ] } },
  { $set: { v: { $ifNull: [{ $first: '$vendas' }, { vendidos: 0, receitaCentavos: 0 }] } } },
  { $project: {
      _id: 0, lote: '$lotes.nome', vagas: '$lotes.vagas', vendidos: '$v.vendidos',
      ocupacaoPct: { $round: [{ $multiply: [100, { $divide: ['$v.vendidos', '$lotes.vagas'] }] }, 0] },
      receita: { $divide: ['$v.receitaCentavos', 100] },
      ticketMedio: { $cond: [{ $eq: ['$v.vendidos', 0] }, null,
                     { $round: [{ $divide: ['$v.receitaCentavos', { $multiply: ['$v.vendidos', 100] }] }, 2] }] },
      ordem: '$lotes.ordem' } },
  { $sort: { ordem: 1 } }, { $unset: 'ordem' }
])
```

```js
[ { lote: 'Solidário', vagas: 500,  vendidos: 500, ocupacaoPct: 100, receita: 0,     ticketMedio: 0 },
  { lote: 'Inteira',   vagas: 2000, vendidos: 612, ocupacaoPct: 31,  receita: 55080, ticketMedio: 90 } ]
```

Como cada lote guarda o contador `vendidos`, a tela de visão geral lê esse
número direto do documento do evento; a agregação acima recalcula a partir
dos pedidos.

**Relatório 3 — Cupons do evento.** O vínculo com o evento e os usos estão no
próprio cupom; o `$lookup` só confere quais pedidos foram confirmados:

```js
db.cupons.aggregate([
  { $match: { eventosIds: eventoId } },
  { $set: { usosNoEvento: { $filter: { input: '$historicoDeUsos', cond: { $eq: ['$$this.eventoId', eventoId] } } } } },
  { $lookup: { from: 'pedidos', localField: 'usosNoEvento.pedidoId', foreignField: '_id', as: 'pedidos',
               pipeline: [{ $match: { status: 'confirmado' } }, { $project: { _id: 1 } }] } },
  { $project: {
      _id: 0, codigo: 1, tipoDesconto: 1, usos: 1, limiteUso: 1,
      aproveitamentoPct: { $round: [{ $multiply: [100, { $divide: ['$usos', '$limiteUso'] }] }, 0] },
      pedidos: { $size: '$pedidos' },
      descontoConcedido: { $divide: [{ $sum: '$usosNoEvento.descontoCentavos' }, 100] } } },
  { $sort: { usos: -1 } }
])
```

```js
[ { codigo: 'INVERNO25', tipoDesconto: 'percentual', limiteUso: 200, usos: 0,
    aproveitamentoPct: 0, pedidos: 0, descontoConcedido: 0 } ]
```

O banco de demonstração não tem usos de cupom registrados; eles aparecem ao
comprar com cupom pela aplicação. No vídeo da Fase 2, as três agregações
rodadas no evento da demonstração dão o mesmo resultado que as telas: 2
inscritos, 1 presente, 2 ingressos vendidos e R$ 8,00 de desconto do cupom
`MONGO10`.

---

## 5. Banco de Dados

O banco é criado pelos scripts do repositório e já vem **com dados
previamente inseridos**, conforme exigido.

### 5.1 Scripts

| Arquivo | Papel | Como rodar |
|---|---|---|
| `ducktix/database/criar-banco.js` | Cria as 7 coleções com os validadores `$jsonSchema` e os 25 índices. Idempotente: rodar de novo só atualiza validadores e garante índices | `pnpm db:setup`, ou pelo mongosh: `docker compose exec mongo mongosh ducktix /database/criar-banco.js` |
| `ducktix/database/scripts/seed.mjs` | Popula as coleções com os dados de demonstração. Cada documento passa pela validação do banco ao ser inserido | `pnpm db:seed` (`pnpm db:reset` apaga e popula de novo) |
| `ducktix/database/scripts/conferir.mjs` | Conferência somente leitura: compara as contagens do banco com a fonte dos dados | `pnpm db:conferir` |
| `ducktix/database/README.md` | Ordem de execução e lista de índices | — |

A fonte do seed é o conjunto de dados de demonstração da Fase 1
(`database/legacy-postgres/backup.sql`), lido como texto — **não é preciso
ter PostgreSQL** — e convertido em documentos.

### 5.2 Dados

| Coleção | Documentos | Subdocumentos embutidos |
|---|---|---|
| `usuarios` | 29 | 28 organizadores |
| `categorias` | 13 | — |
| `eventos` | 30 | 39 lotes, 30 vínculos de categoria |
| `cupons` | 4 | 3 vínculos com evento, 0 usos |
| `pedidos` | 3.643 | 3.645 itens, 3.643 pagamentos |
| `inscricoes` | 9.111 (8.864 ativas, 247 canceladas) | 9.111 participantes e ingressos, 4.779 check-ins |
| `tokensRedefinicaoSenha` | 0 | — |

Receita total representada: **R$ 730.715,00** · Taxa de presença média: **84%**
nos 16 eventos já realizados.

> Todos os dados são **sintéticos**. Nenhuma pessoa, organizador ou evento
> existe; os e-mails usam o domínio `example.com`, reservado pela RFC 2606 e
> não entregável.

**Contas para a avaliação** (senha `ducktix123`):
`prefeitura-de-urubici@example.com` (organizador do *Festival de Inverno
Tardio*, evento com vendas, check-ins e cupom) e `comprador@example.com`
(participante).

---

## 6. Instruções de Compilação e Execução

Instruções completas, com a lista de ferramentas e como instalá-las, em
`README.md` (raiz do repositório) — item (c) da entrega. Resumo:

### 6.1 Requisitos

Git, Node.js 20+, pnpm 10+ (ou npm 10+) e Docker com Docker Compose (que
fornece o MongoDB 8). Sem Docker, um MongoDB 7+ instalado localmente ou um
cluster MongoDB Atlas também serve. **PostgreSQL não é necessário.**

### 6.2 Banco de dados

```bash
git clone https://github.com/uBrunoow/ducktix.git
cd ducktix/ducktix
docker compose up -d mongo
cp .env.example .env.local      # MONGODB_URI e MONGODB_DB
pnpm install
pnpm db:setup                   # coleções, validação $jsonSchema e índices
pnpm db:seed                    # dados de demonstração
```

Conferência:

```bash
docker compose exec mongo mongosh ducktix --quiet --eval 'printjson({eventos: db.eventos.countDocuments(), inscricoesAtivas: db.inscricoes.countDocuments({status: "ativa"}), checkIns: db.inscricoes.countDocuments({checkIn: {$ne: null}})})'
```

Esperado: **30 eventos, 8.864 inscrições ativas, 4.779 check-ins**.

O `docker compose` também sobe o **mongo-express** em <http://localhost:8081>,
para navegar pelas coleções e documentos.

### 6.3 Aplicação

```bash
pnpm build
pnpm start       # http://localhost:3000
pnpm test        # 48 testes de integração contra o MongoDB (database ducktix_test)
```

Para desenvolvimento, `pnpm dev` no lugar de `build` + `start`.

### 6.4 Roteiro de demonstração

**Participante (vitrine):** `/events` → escolher evento → selecionar lote →
`/checkout/{id}` (dados dos participantes, cupom, cobrança, método) →
`/checkout/{id}/payment` (QR do Pix ou boleto) → `/my-tickets` (QR de entrada).

**Organizador (back-office):** `/organizer` (indicadores) →
`/organizer/events` (lista com ocupação e receita) →
`/organizer/events/{id}` (visão geral, vendas por lote) → abas *Lotes*,
*Pedidos*, *Participantes*, *Check-in*, *Cupons* e *Cancelamentos* →
`/organizer/events/{id}/edit`.

---

## 7. Repositório do Projeto

**Link:** <https://github.com/uBrunoow/ducktix> (público)

| Item exigido (Fase 2) | Onde |
|---|---|
| (a) Código-fonte da aplicação | `ducktix/src/` |
| (b) Scripts de criação do banco de dados | `ducktix/database/criar-banco.js` e `ducktix/database/scripts/seed.mjs` |
| (c) Instruções de compilação e execução | `README.md` (raiz) |

Nenhum arquivo está compactado. O link permanece público e sem alterações
após o prazo de entrega.

**Vídeos:** Fase 2 — _link a incluir_ · Fase 1 — <https://youtu.be/fovdRduLR8Y>

---

## 8. Situação da Implementação

Declaração do que está pronto e do que falta, para que a avaliação possa ser
feita sobre o estado real do sistema.

### 8.1 Completo

- Aplicação operando **só sobre o MongoDB**, em desenvolvimento (Docker) e em
  produção (MongoDB Atlas, <https://ducktix.vercel.app>).
- Modelo de documentos com 7 coleções, cobrindo as 18 tabelas da Fase 1, com
  dicionário de dados (seção 3).
- Regras de negócio garantidas no banco, não só em código: validadores
  `$jsonSchema` (tipos, domínios, período, local × modalidade, estoque do
  lote, teto de uso do cupom, cobrança completa ou ausente), índices únicos e
  updates condicionais atômicos (estoque, limite do cupom, um check-in por
  ingresso).
- Scripts de criação e de carga do banco, com os dados de demonstração.
- 6 de 6 processos de negócio das associações.
- Os 3 relatórios exigidos, com interface e agregação equivalente.
- CRUD completo de evento e lote; fluxo de cancelamento de inscrição
  (solicitar e decidir).
- Interface gráfica completa da vitrine e do back-office.
- 48 testes de integração contra o MongoDB, incluindo concorrência.

### 8.2 Pendente

| Pendência | Impacto na avaliação |
|---|---|
| **Remoção (Delete)** de usuário, cupom, participante, organizador e categoria | O enunciado define CRUD incluindo remoção |
| **Edição completa de cupom** | Hoje só é possível ativar/desativar |
| **Edição de participante** | Dados ficam como informados no checkout |
| **CRUD de categoria** | Entidade sem tela de cadastro |
| **CRUD de organizador** | Criado junto com o primeiro evento; sem tela própria |
| **Transação entre coleções** | A confirmação do pedido é uma sequência de operações atômicas, não uma transação única |

Pagamento, ingresso e cancelamento são registros históricos: não têm remoção
por decisão de projeto, para preservar a integridade dos pedidos e dos
relatórios.

---

## Apêndice A — Migração a partir da Fase 1

Enunciado da Fase 2: *substituir o banco de dados por um banco equivalente em
um modelo NoSQL e ajustar a aplicação (requisições e consultas ao banco) para
operar sobre o novo banco.* Relatório técnico completo, com cada consulta SQL
da Fase 1 e a operação MongoDB que a substitui:
`ducktix/docs/migracao-postgresql-mongodb.md`.

### A.1 O que mudou na aplicação

- Só a camada `infrastructure/` foi reescrita: os 7 repositórios Drizzle /
  PostgreSQL deram lugar a 7 repositórios MongoDB com as **mesmas
  interfaces**. Domínio, casos de uso, telas e rotas são os da Fase 1.
- Removidos: Drizzle ORM, drivers do PostgreSQL e do Neon, migrations e a
  variável `DATABASE_URL`. A configuração agora é `MONGODB_URI` e
  `MONGODB_DB`.
- O backup da Fase 1 virou a fonte de dados do seed; os ids continuam sendo os
  UUIDs da Fase 1, então links, sessões e QR codes valem nas duas fases.
- Adicionados os testes de integração contra o MongoDB.

### A.2 Tabelas da Fase 1 → coleções

| Tabela (Fase 1) | Onde está na Fase 2 |
|---|---|
| `usuario` | `usuarios` |
| `organizador` | `usuarios.organizador` |
| `token_redefinicao_senha` | `tokensRedefinicaoSenha` |
| `categoria` | `categorias` |
| `evento` | `eventos` |
| `evento_categoria` | `eventos.categorias` |
| `lote` | `eventos.lotes` |
| `cupom` | `cupons` |
| `cupom_evento` | `cupons.eventosIds` |
| `uso_de_cupom` | `cupons.historicoDeUsos` |
| `pedido` (+ 8 colunas `cobranca_*`) | `pedidos` (+ subdocumento `cobranca`) |
| `item_pedido` | `pedidos.itens` |
| `pagamento` | `pedidos.pagamentos` |
| `inscricao` | `inscricoes` |
| `participante` | `inscricoes.participante` |
| `ingresso` | `inscricoes.ingresso` |
| `check_in` | `inscricoes.checkIn` |
| `cancelamento_de_inscricao` | `inscricoes.cancelamentos` |

### A.3 Restrições e consultas

| PostgreSQL (Fase 1) | MongoDB (Fase 2) |
|---|---|
| `NOT NULL`, tipos, `varchar(n)`, `CHECK ... IN (...)` | `$jsonSchema` (`required`, `bsonType`, `maxLength`, `enum`) |
| `CHECK` entre colunas | `$expr` / `$or` no validador |
| `PRIMARY KEY`, `UNIQUE` | `_id` e índices únicos |
| `UNIQUE` dentro do mesmo pai | validador e condição no filtro do update |
| `FOREIGN KEY ... ON DELETE CASCADE` | subdocumentos saem junto com o documento |
| `FOREIGN KEY` sem cascade | verificação no repositório antes de excluir |
| `SELECT ... FOR UPDATE` + transação | update condicional atômico num único documento |
| `JOIN` | dado embutido (nenhuma leitura extra) ou `$lookup` nas agregações |
| `GROUP BY` | `$group`, `$size` + `$filter` nas agregações |

Exemplos: a página do evento, que exigia `evento` + `JOIN organizador` + duas
consultas (lotes e categorias), é um `findOne` em `eventos`; a lista de
inscritos, que era um JOIN de sete tabelas, é um `find` paginado em
`inscricoes`; a emissão de um ingresso, que eram três `INSERT`s numa
transação, é um `insertOne`.
