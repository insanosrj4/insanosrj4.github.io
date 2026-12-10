# Pendências ADM — plano (versão 1.0)

Aprovado e feito em 10/12/2026 — as duas etapas. Detalhes de como ficou no
código: `CONTEXTO-PROJETO.md`, seção "📌 Pendências do ADM Regional". Card **Pendências** na área ADM, **só no Regional**
(como o Estoque ADM). Ninguém das divisões vê.

## Três tipos de pendência

| Tipo | Para que | Aviso de estoque | Como fecha |
|---|---|---|---|
| 📦 Entrega | colete, patch, camisa para alguém | ✅ tem · ⚠️ parte · ❌ não tem · 🛒 encomendado | **Entregar** — lança a SAÍDA no Estoque ADM (pode ser parcial) |
| 🔄 Devolução *(etapa 2)* | receber de volta de quem saiu | — | **Recebido** — item a item: "volta pro estoque?" (sim = ENTRADA) |
| 📝 Tarefa | anotação livre | — | **Concluída** |

## Entregas

- Etapas: **Falta → Encomendado** (com data) **→ Chegou** (lança a ENTRADA,
  quantidade editável) **→ Entregue**.
- **Reserva por ordem de chegada**: a pendência mais antiga pega o estoque
  primeiro — ninguém é prometido duas vezes.
- Item digitado que ainda não existe no estoque se liga sozinho ao material
  quando ele entrar com o mesmo nome (sem acento/maiúscula).
- Entrega parcial: precisa de 3, tem 1 → "Entregar 1 agora" (fica 2).
- **Entregue fora do estoque**: fecha sem mexer no estoque (o item nunca
  passou por ele).
- No **Estoque ADM**, cada material mostra "4 un · 2 reservados".

## A tela

- **Abertas**: atrasadas no topo, depois as prontas para entregar.
- **Prazo** opcional: vermelho vencido, amarelo faltando 3 dias ou menos.
- **🛒 O que encomendar**: soma por material o que falta, copia pro
  WhatsApp e "marcar tudo como encomendado".
- **Por integrante**: tudo de cada pessoa, com "Entregar tudo que tem no
  estoque".
- **Lote**: "Selecionar" → entrega várias numa operação só. Se uma não
  tiver estoque, **nenhuma** é gravada.
- **Resolvidas**: o histórico, com "Reabrir". Reabrir **não** desfaz a
  saída do estoque — corrigir o estoque é anular o lançamento lá.
- Editar/Excluir nas abertas. Tudo vai pro 📜 Registro.

## Etapa 2 — sugestões automáticas e kits

- Kits editáveis. Já vêm preenchidos:
  - **Entrada no clube**: 1 Camisa oficial;
  - **Saída do clube (devolução)**: 1 Colete + 1 Camisa oficial;
  - **Por grau** (do X ao V; do IV pra cima não tem): vazios (ex.: patch do grau). Kit vazio não sugere.
- Quando sugere: integrante **cadastrado** (kit de entrada + kit do grau),
  **subiu** de grau (kit do grau novo, inclusive subir pro V) e
  **desligamento** (devolução). Transferência, afastamento e retorno não.
- O colete da devolução vem marcado só se houver saída de colete pra ele no
  Estoque ADM; senão vem desmarcado ("marque se ele tiver").
- O servidor anota a sugestão na hora do cadastro (vale para qualquer
  divisão, não é retroativo). Cada sugestão: [Criar pendências] [Ignorar].

## Por trás

- Aba `PendenciasADM` (etapa 2: `PendenciasADMKits`, `PendenciasADMSugestoes`).
- As pendências vêm junto com a leitura do Estoque ADM (`estoqueAdm`) —
  uma ida só à planilha para as duas telas.
- Ações: `pendenciaAdmSalvar`, `pendenciaAdmSituacao`, `pendenciaAdmEntregar`,
  `pendenciaAdmChegou`, `pendenciaAdmExcluir`. Entregar e Chegou levam um
  código de operação: a mesma operação repetida (celular que reenviou) não
  lança duas vezes.
- **Cada etapa pede publicar a nova versão do Apps Script**
  (Implantar > Gerenciar implantações > Nova versão).

## Fora da versão 1.0

Relatório WhatsApp/PDF das pendências e aviso no mural do organizador.
