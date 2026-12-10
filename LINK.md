# Links do projeto

## App — link para mandar no grupo

    https://insanosrj4.github.io/App

Desde 25/11/2026 o site é da organização **insanosrj4** no GitHub (antes era
`vini04rock.github.io/Presenca-RJ4/`, que continua funcionando: um
repositório pequeno no lugar antigo manda cada link velho pro novo — ver
`ferramentas/link-antigo/`). O endereço puro, `https://insanosrj4.github.io`,
também abre o app. Escrito em minúscula (`/app`) também chega: o `404.html`
acerta.

Não precisa de conta nem instalar nada — abre no navegador do celular.
Para virar ícone no aparelho:

- iPhone: botão de compartilhar → "Adicionar à Tela de Início"
- Android: menu ⋮ → "Adicionar à tela inicial"

PIN do modo organizador: cada uma das 7 divisões (Barra, Oeste, Recreio,
Curicica, Taquara, Gardênia, Regional) tem o próprio PIN, guardado nas
Propriedades do Script do Apps Script — não fica mais no código. O PIN do
Regional funciona como chave-mestra, abrindo qualquer divisão.

## Ficha de admissão e Mesa

Links fora do app, no mesmo site:

- **Ficha do pretendente**, um por divisão (sem acento: `Gardenia`):
  `https://insanosrj4.github.io/Ficha-pretendentes/Barra` — também Regional,
  Oeste, Recreio, Curicica, Taquara e Gardenia. O app mostra todos em ADM ›
  📝 Pretendentes.
- **Mesa**, um só pra todas as divisões:
  `https://insanosrj4.github.io/Controle-pretendentes`. Cada card abre com
  o PIN da divisão (o mesmo do Modo organizador; o do Regional abre todas).

Os endereços antigos (`ficha.html?divisao=barra`, `mesa.html`) continuam
valendo. As páginas das pastas (`App/`, `Ficha-pretendentes/…`,
`Controle-pretendentes/`) e o `404.html` são **geradas**: depois de mexer em
`index.html`, `ficha.html` ou `mesa.html`, rodar `node ferramentas/paginas.mjs`
(o `regras.mjs` avisa se esqueceu).

## Repositório

    https://github.com/insanosrj4/insanosrj4.github.io

O site é publicado pelo GitHub Pages a partir da branch `main`, pasta raiz.
Todo `git push` atualiza o site no ar em cerca de 1 minuto.

## Backend — Google Apps Script

URL do Web App (constante `API_URL` em `js/nucleo/api.js`):

    https://script.google.com/macros/s/AKfycbyotQH6FypFdkC6D42WQHszNiuG29wqIBal2jBcwXdoCsT-Om_0gyDxFE02hxfwrZegxw/exec

Conferir qual versão está publicada:

    <URL acima>?action=versao

O código vive em [apps-script/Code.gs](apps-script/Code.gs) e precisa ser
colado no editor do Apps Script a cada alteração:

    Extensões > Apps Script > colar > Ctrl+S
    Implantar > Gerenciar implantações > lápis > Versão: Nova versão > Implantar

Usar "Gerenciar implantações", nunca "Nova implantação" — esta última cria
uma URL diferente e quebra o app.

### Encerramento automático (ligar uma vez só)

O `Code.gs` encerra sozinho, de madrugada, todo evento cuja data já passou —
e encerrar converte quem ficou "Aguardando" em "Não justificada". Isso depende de
um **gatilho de tempo**, que **não vai junto no código colado**: publicar o
`Code.gs` não liga o gatilho.

Depois de publicar a versão que trouxe isso, ligar uma vez:

    Planilha > menu "Confirmacao MC" > "Ligar o encerramento automatico"

Rodar de novo é inofensivo — ele substitui o gatilho anterior em vez de criar
um segundo. Para conferir que ficou de pé: `Extensões > Apps Script >
Acionadores` (o relógio, na barra da esquerda) deve listar
`encerrarEventosVencidos`, diário.

No mesmo menu há **"Encerrar eventos vencidos agora"**, que força uma passada
sem esperar a madrugada — útil para conferir na hora, e para o dia em que o
gatilho falhar. O que cada passada fez fica registrado em
`Extensões > Apps Script > Execuções`.

> O gatilho roda por volta de **1h da manhã**, no fuso da planilha. Um evento
> de hoje fica aberto o dia inteiro de propósito: quem está lá ainda confirma
> presença pelo celular.

### Backup automático (autorizar uma vez só)

Desde o Code.gs `2026-12-04-backup`, o gatilho da madrugada também guarda,
uma vez por semana, uma cópia da planilha na pasta **"Backups do app"** do
Drive (ficam as 8 últimas). Mexer no Drive pede uma autorização a mais do
Google. Na primeira vez, logo depois de colar o código:

    Apps Script > escolher a função fazerBackup (lista no topo) > Executar
    > Revisar permissões > escolher a conta > Avançado > Acessar > Permitir

Só depois disso: Implantar > Gerenciar implantações > Nova versão. Depois,
o menu "Confirmacao MC" da planilha tem o **"Fazer backup agora"**, pra
forçar um backup na hora. Cada backup (ou falha) aparece no 📜 Registro
como "Backup da planilha".

### Formulário oficial das Ações Sociais (autorizar uma vez só)

Desde o Code.gs `2026-12-05-formulario-social`, o gatilho da madrugada
também lê, uma vez por dia, as Ações Sociais da RJ4 no formulário oficial do
clube (a planilha de todas as regionais, aberta pelo link) e guarda na aba
`FormularioSocial`, pro Painel Social. Acessar um endereço de fora pede uma
autorização a mais do Google. Na primeira vez, logo depois de colar o código:

    Apps Script > escolher a função buscarFormularioSocialManual (lista no topo) > Executar
    > Revisar permissões > escolher a conta > Avançado > Acessar > Permitir

Em 05/12/2026 o Google não pediu a permissão nova sozinho (o projeto já
estava autorizado). A saída foi escrever a lista de permissões no
`appsscript.json` (engrenagem > "Mostrar arquivo de manifesto"), que hoje é:

    "oauthScopes": [
      "https://www.googleapis.com/auth/spreadsheets",
      "https://www.googleapis.com/auth/script.container.ui",
      "https://www.googleapis.com/auth/drive",
      "https://www.googleapis.com/auth/script.scriptapp",
      "https://www.googleapis.com/auth/script.external_request"
    ]

Com a lista escrita, o Google NÃO descobre mais sozinho: se o Code.gs passar
a usar outro serviço do Google (Gmail, Agenda...), a permissão dele tem de
entrar nessa lista, senão dá "Você não tem permissão para chamar...".

Só depois disso: Implantar > Gerenciar implantações > Nova versão. Depois,
o menu "Confirmacao MC" da planilha tem o **"Buscar o formulario oficial
agora"**, e o Painel tem o 🔄 Buscar agora. Cada busca (ou falha) aparece no
📜 Registro como "Formulário oficial". Se eles trocarem de planilha, o
endereço fica em `FORM_SOCIAL_PLANILHA` e `FORM_SOCIAL_GID` no Code.gs.

## Planilha

**A planilha é só o banco de dados do app** (desde 04/12/2026): ninguém
precisa abrir. Cada aba nasce sozinha no primeiro uso. Abas em uso:

- `Membros`, `Eventos`, `Presencas` — os dados. O app lê e grava aqui,
  filtrando por uma coluna de divisão/categoria (não há aba separada por
  divisão para os dados — ver `PLANO-MULTI-DIVISAO.md`).
- `Responsaveis` — quem assina a chamada do WhatsApp (tela "Criar chamada"),
  uma linha por divisão e uma pelo Regional. É dado de verdade, gravado pelo
  app: editar aqui também vale. Nasce sozinha no primeiro "Salvar
  responsável".
- `TextosChamada` — Regras do clube e Atenção da chamada, quando o Regional
  personaliza. Um texto só para a RJ4 inteira; sem linha, o app usa o
  padrão dele. Nasce sozinha no primeiro "Salvar".
- `Doacoes` — quem levou alimento em cada evento, com os kg (seção Doações
  do organizador). Uma linha por evento × integrante que levou. É dado de
  verdade, gravado pelo app. Nasce sozinha no primeiro uso.
- `EstoqueDoacoesItens` e `EstoqueDoacoesMov` — o estoque das Doações
  (aba "Estoque"), como livro de entradas e saídas: a primeira guarda os
  itens de cada divisão com a medida (un, par ou kg); a segunda, uma linha
  por entrada, saída ou correção, e nada é apagado (corrigir é anular, na
  coluna "Anulado em"). As doações salvas em "Por evento" entram sozinhas
  no item dos alimentos. Nascem sozinhas no primeiro uso.
- `Caixinha` — nas linhas com Divisao = `regional`, o "ID Membro" é a
  chave de uma divisão (`barra`, `oeste`...): a caixinha do Regional vem
  das divisões, não de integrantes.
- `Caixinha` — quem pagou a caixinha em cada mês (seção Caixinha do
  organizador). Uma linha por divisão × mês × integrante que devia pagar,
  com Sim/Não e o Valor pago. Nasce sozinha no primeiro uso. A coluna
  Valor veio depois e é acrescentada sozinha; linha antiga com "Sim" e sem
  valor vale R$ 30.
- `CaixinhaFinanceiro` — o controle financeiro da caixinha: uma linha por
  entrada ou saída lançada (data, categoria, descrição, valor) e uma linha
  "Saldo inicial" por divisão. As mensalidades não entram aqui: o app soma
  da aba `Caixinha`. É dado de verdade, gravado pelo app. Nasce sozinha no
  primeiro uso. O saldo inicial é travado: pelo app, só o PIN do Regional
  corrige. Se for preciso começar de novo, apagar a linha "Saldo inicial"
  da divisão aqui faz o app pedir o valor outra vez.
- `Movimentacoes` — o livro de Entrada/Saída de integrantes: entrada,
  afastamento, retorno, desligamento e transferência (uma linha na divisão
  de origem e outra na de destino, com o outro lado na coluna De/Para), com
  data e motivo. Gravado pelo app (cadastro de Membros). Nada é apagado
  dela. Nasce sozinha no primeiro uso. A aba `Membros` também ganhou as
  colunas Situação, Situação Desde, Entrada e Grau a Confirmar,
  acrescentadas sozinhas.
- `EstoqueADMItens` — cadastro dos materiais administrativos do Regional.
  Uma linha por material; nasce no primeiro acesso ao Estoque ADM.
- `FormularioSocial` — as Ações Sociais da RJ4 lidas do formulário oficial
  do clube, de 01/12/2026 em diante e sem e-mail. Reescrita a cada busca
  (madrugada ou 🔄 Buscar agora); só o Painel Social lê. Apagar não estraga
  nada: volta na próxima busca.
- `FichaWhatsApp` — quem recebe a ficha de admissão no WhatsApp (nome e
  telefone, um por link), cadastrado no card 📝 Pretendentes. Nasce sozinha
  no primeiro cadastro.
- `PainelSocial` — o caderno do Painel Social (desde 07/12/2026): o que o
  Social Regional registra no ➕ (Ação Social de uma divisão ou Reunião dos
  sociais, com a ATA). Não é evento: só o Painel lê. Nasce sozinha no
  primeiro registro.
- `EstoqueADMMovimentacoes` — livro de entradas e saídas do Estoque ADM,
  com data, quantidade e destino. Lançamentos corrigidos ficam na aba com
  a data de anulação; o saldo é calculado a partir das linhas ativas.

**Abas que podem ser apagadas à mão** (nada lê delas desde o Code.gs
`2026-12-04-planilha-banco`): `Relatorio`, `Regional RJ4`, `Insight RJ4`,
`Calendário`, as abas por divisão (`Barra - RJ4`, `Oeste - RJ4`…), `KV` e
`EstoqueDoacoes`. Cuidado pra não apagar `EstoqueDoacoesItens` nem
`EstoqueDoacoesMov`, que são o estoque de verdade.
