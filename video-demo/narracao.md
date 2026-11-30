# Narração — Demo DuckTix Fase 2 (MongoDB)

Vídeo total: **8:30** (limite da professora: 10 min). Tempos em `tempos.md`, gerados pelo `gen.mjs`.
Grave cada bloco como um arquivo de áudio separado (ex.: `audio/01-abertura.m4a`), lendo no ritmo normal.
Se uma fala ficar mais longa que o bloco, tudo bem: eu ajusto a duração da cena ao áudio.

O enunciado pede a narração na voz dos integrantes. Por isso não use voz sintética.

## Parte 1 — Como foi a migração (slides)

**01 · 0:00–0:20 · Abertura**
> Sou o Bruno Werner e este é o DuckTix, um sistema de gestão de eventos, ingressos e participantes. Na fase 1 ele rodava sobre PostgreSQL. Na fase 2 eu substituí o banco por MongoDB 8 e ajustei todas as consultas da aplicação para operar só sobre ele.

**02 · 0:20–0:50 · O que mudou na aplicação**
> Como a aplicação é organizada em camadas, só a camada de infraestrutura foi reescrita. Os sete repositórios que usavam Drizzle e PostgreSQL viraram sete repositórios MongoDB, com as mesmas interfaces. Domínio, casos de uso e telas continuam os mesmos. Saíram o Drizzle, os drivers do PostgreSQL e as migrations; entraram o driver oficial do MongoDB e 44 testes de integração rodando contra o banco novo.

**03 · 0:50–1:40 · 18 tabelas → 7 collections**
> Eu não copiei uma tabela por collection. Modelei a partir de como a aplicação lê os dados: o que aparece junto numa tela fica junto num documento, e o que cresce sem limite fica em documento próprio, ligado por id. Assim, 18 tabelas viraram 7 collections. O organizador fica embutido no usuário. Itens, pagamentos e cobrança ficam dentro do pedido. Cada ingresso é um documento de inscrição, com participante, check-in e cancelamentos embutidos. Na fase 1, uma linha da lista de inscritos saía de um JOIN de sete tabelas; agora é um documento só.

**04 · 1:40–2:05 · Documento de evento**
> Este é um documento de evento. Lotes e categorias ficam dentro dele, porque são poucos e aparecem em toda página do evento. Já as inscrições não ficam no evento: um evento pode passar de mil inscrições, e cada check-in reescreveria um documento enorme.

**05 · 2:05–2:40 · Restrições**
> O MongoDB não tem CREATE TABLE nem CHECK. Cada restrição da fase 1 virou um validador $jsonSchema, ou uma condição no próprio update. O SELECT FOR UPDATE da venda virou um update que só acontece se ainda houver vaga. O limite de uso do cupom e o check-in único funcionam do mesmo jeito: o filtro do update só encontra o documento se a regra ainda vale. E os JOINs dos relatórios viraram pipelines de agregação.

**06 · 2:40–3:05 · Script de criação**
> O script de criação do banco está em database/criar-banco.js. Ele cria as 7 collections, os validadores e os 25 índices. O seed converte o backup da fase 1 em documentos, e a conferência bate os mesmos números da fase 1.

## Parte 2 — A aplicação funcionando (gravação real, perfis de teste)

**07 · 3:05–4:03 · Organizador cria o evento**
> Agora a aplicação rodando. Entro como organizador e crio um evento: nome, categoria, local, datas, descrição e dois lotes. Ao publicar, é um insertOne na collection eventos, com os lotes e a categoria dentro do mesmo documento.

**08 · 4:03–4:29 · Novo lote e nome repetido**
> Na aba de lotes, adiciono o Lote 2. Depois tento criar outro lote com o nome Lote 1, que já existe, e o sistema recusa. No PostgreSQL isso era um UNIQUE; aqui o filtro do update exige que nenhum lote tenha esse nome.

**09 · 4:29–4:47 · Cupom**
> Crio o cupom FASE2, com dez por cento de desconto, limite de três usos e período de validade.

**10 · 4:47–6:06 · Vitrine, checkout e pagamento**
> Agora como comprador. Na vitrine, busco eventos e abro a página de um deles: é um findOne que já traz lotes, categorias e organizador, sem JOIN. No evento da demo, escolho o lote promocional, dois ingressos, e aplico o cupom. Preencho os participantes, a cobrança e pago com cartão. Na confirmação, o cupom é registrado só se ainda estiver abaixo do limite, o estoque do lote baixa só se ainda houver vaga, e cada ingresso vira um documento de inscrição. Nos testes, doze compras simultâneas num lote de cinco vagas resultam em exatamente cinco vendas.

**11 · 6:06–6:27 · Meus ingressos e cancelamento**
> Em Meus ingressos aparecem os dois ingressos, cada um com seu QR Code. Peço o cancelamento do ingresso do Bruno: é um push no array de cancelamentos da inscrição.

**12 · 6:27–7:05 · Cancelamento aceito e check-in**
> De volta ao organizador, aceito o cancelamento. Na portaria, digito o código do ingresso da Ana e a entrada é liberada. Se o mesmo código for lido de novo, não entra uma segunda vez, porque o update exige que o check-in ainda esteja nulo. E o ingresso cancelado do Bruno é recusado.

**13 · 7:05–7:37 · Relatórios**
> Os três relatórios estão nas abas do evento: participação, vendas por lote e cupons. Cada um é um pipeline de agregação com lookup, unwind e filter, e os números batem com o que acabamos de fazer: um ingresso vendido, um cancelado, um check-in e um uso do cupom.

**14 · 7:37–8:00 · Atualização**
> Também dá para editar: aumento as vagas do Lote 2, o que só é permitido enquanto o lote não tem venda, e altero o nome do evento.

## Parte 3 — Fechamento

**15 · 8:00–8:30 · Fechamento**
> O repositório tem o código-fonte, o script de criação do banco e as instruções de execução. A limitação conhecida é que não há transação entre collections: a confirmação do pedido é uma sequência de passos, cada um atômico. E as remoções de usuário, cupom, participante, organizador e categoria continuam pendentes, como está declarado no documento de entrega. Obrigado.
