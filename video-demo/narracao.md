# Narração — Demo DuckTix Fase 2 (MongoDB)

Texto por cena, no tempo do vídeo (`index.html` gerado por `gen.mjs`).
Leia no ritmo normal e pare um segundo entre as cenas.
Cenas sem fala ficam em silêncio, só com a tela.

| Tempo | Cena | Fala |
|---|---|---|
| 0:00–0:40 | 1 · Abertura | Sou o Bruno Werner e este é o DuckTix. Na fase 1 ele rodava sobre PostgreSQL; na fase 2 troquei o banco por MongoDB 8 e ajustei todas as consultas. |
| 0:40–2:00 | 2 · Tabelas viraram collections | Modelei a partir de como o app lê os dados: o que aparece junto numa tela fica junto num documento. Na fase 1 uma linha da lista de inscritos saía de um JOIN de sete tabelas; agora é um documento só. |
| 2:00–2:40 | 2 · Documento de evento | Os lotes ficam dentro do evento, porque são poucos e aparecem em toda página dele. As inscrições não ficam dentro do evento: um evento pode passar de mil inscrições. |
| 2:40–3:40 | 3 · Script de criação | O MongoDB não tem CREATE TABLE nem CHECK, então cada restrição da fase 1 virou um validador. Um documento que viola a regra é recusado pelo próprio banco. |
| 3:40–4:20 | 4a · Vitrine | Na fase 1 esta página precisava de JOIN com organizador, lote e categoria. Agora é uma leitura só. |
| 4:20–4:40 | 4a · Página do evento | *(sem fala)* |
| 4:40–5:00 | 4b · Cadastro e login | *(sem fala)* |
| 5:00–6:10 | 4c · Checkout com cupom e pagamento | A venda do último ingresso usava SELECT FOR UPDATE. Agora é um update que só acontece se ainda houver vaga. Nos testes, 12 compras simultâneas num lote de 5 vagas resultam em exatamente 5 vendas. |
| 6:10–6:40 | 4d · Meus ingressos | *(sem fala)* |
| 6:40–7:20 | 4e · Criar evento | *(sem fala)* |
| 7:20–7:50 | 4f · Check-in | O mesmo padrão garante um check-in por ingresso: o filtro exige checkIn nulo. |
| 7:50–8:20 | 4g · Relatórios | As três consultas SQL da fase 1 viraram agregações. Rodando a agregação no mongosh para o Festival de Verão de Urubici, o resultado é o mesmo que a tela mostra. |
| 8:20–9:00 | 5 · Fechamento | Só a camada de infraestrutura mudou: os 7 repositórios do PostgreSQL deram lugar a 7 repositórios MongoDB com as mesmas interfaces. Obrigado. |

Observação: o roteiro original só traz falas para as partes 1, 2, 3, 5 e para os pontos-chave de (a), (c), (f) e (g). As cenas sem fala acima seguem isso. Se quiser narrar essas telas também, escreva o texto aqui e eu ajusto o `gen.mjs`.

## Como gravar o áudio

1. **Você mesmo, com microfone.** É o caminho mais natural para a demo. Use um microfone externo ou fone com microfone, num cômodo sem eco. No OBS, grave só o áudio em uma faixa separada, para poder trocar a voz sem regravar a tela.
2. **Ensaie com o vídeo rodando.** Grave a narração enquanto assiste à versão renderizada, para casar as falas com as cenas.
3. **Narração por texto (sem sua voz).** O Hyperframes tem um comando `tts` com voz local (Kokoro). Dá para gerar a narração a partir deste arquivo, mas a voz é sintética e precisa de instalação extra (`pip install kokoro-onnx soundfile`). Não testei ainda.

Quando você tiver o áudio, me passe o arquivo e eu coloco na composição (`audio` no `index.html`) antes da renderização final.
