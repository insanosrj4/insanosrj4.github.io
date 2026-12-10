# Confirmação de Presença — Insanos MC RJ4

Contexto e decisões de arquitetura do projeto. O passo a passo de como rodar
e publicar está no [README.md](README.md); os links e PINs, no
[LINK.md](LINK.md).

## O que é

App de página única para substituir a lista de confirmação de presença no
WhatsApp. Membros abrem um link, tocam no próprio nome e marcam o status.
Além disso, o app guarda o histórico: cada evento encerrado vira número nos
relatórios, e cada integrante tem uma ficha com a própria caminhada.

Três modos de entrada, todos no mesmo link:

- **Público, sem PIN** — confirmar presença, ver o Calendário, o Rank de
  Presença e o Rank de Insights.
- **Modo organizador (PIN)** — criar eventos, cadastrar membros, registrar
  rodadas de Insight, ver percentuais e **gerar o texto da convocação** para
  colar no grupo. A primeira tela é um menu, com o **mural de avisos** no
  topo.
- **Relatórios (PIN)** — os painéis de análise e o fluxo de colar uma
  convocação do WhatsApp para virar evento.

## Stack

- HTML + CSS + JavaScript puro, em **módulos ES nativos**. Sem framework,
  sem build step, sem dependências além das fontes do Google.
- `index.html` é só o esqueleto; o visual em `css/estilo.css`; o código em
  `js/`, repartido em 79 módulos.
- Hospedado no GitHub Pages (estático). Todo `git push` atualiza o site.
- Backend: planilha do Google Sheets via Apps Script publicado como Web App.
  A URL fica em `API_URL`, em `js/nucleo/api.js`.
- Como usa `import`/`export`, **precisa de um servidor para rodar local**:
  `py ferramentas/servidor.py 8765`. Abrir por `file://` não funciona.
  Use esse servidor, e não o `python -m http.server` direto — ele desliga o
  cache. Sem isso o navegador mistura arquivos novos com antigos e uma
  mudança pode simplesmente não aparecer, sem erro nenhum.

### Os endereços (25/11/2026)

O site mudou da conta pessoal (`vini04rock.github.io/Presenca-RJ4/`) pra
organização **insanosrj4** no GitHub, repositório `insanosrj4.github.io`, com
endereços limpos escolhidos pelo Social Regional:

| | Endereço |
|---|---|
| App | `insanosrj4.github.io/App` (a raiz também abre o app) |
| Ficha | `insanosrj4.github.io/Ficha-pretendentes/Barra` (uma pasta por divisão, sem acento) |
| Mesa | `insanosrj4.github.io/Controle-pretendentes` |
| Atualizar cadastro | `insanosrj4.github.io/Atualizar-cadastro` (27/11/2026) |

- Cada endereço é uma **pasta com um `index.html` gerado** por
  `ferramentas/paginas.mjs` a partir de `index.html`, `ficha.html`,
  `mesa.html` e `cadastro.html`: a mesma página com `<base href="/">`, pra `css/`, `js/` e
  `img/` serem achados na raiz. A ficha tira a divisão do nome da pasta
  (`divisaoDaPasta`). O `regras.mjs` acusa cópia desatualizada.
- O **`404.html`** (também gerado) leva o endereço escrito em minúscula, sem
  acento ou com barra no fim pro certo.
- Os links que o app mostra (ficha e Mesa, no card 📝 Pretendentes) saem do
  `document.baseURI` (`linkDaFicha`/`linkDaMesa`, em `dominio/admissao.js`).
- Os **endereços antigos continuam**: `ficha.html?divisao=…` e `mesa.html`
  no site novo, e o site velho é um repositório pequeno em
  `vini04rock/Presenca-RJ4` com só a página de `ferramentas/link-antigo/`,
  que manda cada link velho pro novo.
- Os dados não mudaram de lugar: planilha e Code.gs são os mesmos.

### A hierarquia dos módulos

Cada camada só pode depender das de baixo. É isso que impede que mexer numa
tela alcance o resto do app.

```
app.js                    roteador de telas + ouvintes de clique/digitação
  ↓
telas/ · fluxos/          uma tela por arquivo; as ações de cada uma
  ↓
ui/                       pedaços reaproveitados (cards, listas) e gráficos
  ↓
fila/                     gravação otimista de presença
  ↓
dominio/                  as regras: status, parser, estatísticas, texto
  ↓
dados/                    carrega da planilha para o estado; confere PIN
  ↓
nucleo/                   config, estado, api, util, imagens, render
```

Não há import circular. Duas consequências práticas: a ação de uma tela mora
no mesmo arquivo que a tela (mexer no Calendário é abrir
`js/telas/calendario.js` e mais nada), e `ferramentas/estrutura.py` consegue
provar que a hierarquia continua de pé.

O Modo organizador é a exceção ao "uma tela por arquivo", porque é grande
demais para uma: `js/telas/admin.js` ficou só com o esqueleto (cabeçalho,
barra de abas, troca de aba), e cada seção tem o próprio arquivo —
`admin-eventos.js`, `admin-membros.js`, `admin-insights.js` e as demais
seções administrativas. O esqueleto
sabe **qual** aba desenhar, nunca **como**. Cada um exporta as próprias
ações, e o `app.js` junta todos os mapas.

O menu organiza essas seções em três áreas, sem mudar permissões: **ADM**
(Caixinha, Estoque ADM no Regional, Entrada/Saída, Membros — com a aba
Carteirinhas — e Pretendentes), **Operacional** (Relatórios, Relatório
individual, Insights, Funções especiais no Regional e Eventos) e **Social**
(Painel Social no Regional, Doações e Ações Sociais). A lista dos cards e
de onde cada um aparece fica em `js/telas/menu-organizador.js`. Depois do PIN, o
mural e os avisos continuam na raiz; tocar numa área abre apenas as
ferramentas dela. Uma área sem nenhuma ferramenta liberada naquele escopo
fica escondida. O PIN continua sendo um só por divisão — essa separação é
visual, não um controle de acesso por cargo.

Dentro de cada área, todo card de seção tem arte própria desde 21/10/2026
(`IMG_SECOES`, em `js/nucleo/imagens.js`, pela aba ou pela ação da seção).
A arte entra inteira, na proporção dela, sem corte. Na maioria, o título e
a descrição já vêm desenhados. Eventos e Insights vieram dos cards antigos
"Eventos" e "Rank de Insights": o texto foi apagado da imagem e o app
escreve o nome e a descrição no lugar. Nas Doações, só a linha da
descrição foi apagada, porque ela muda no Regional ("O estoque do
Regional"). As artes de origem ficam fora do repositório; as daqui foram
recortadas, arredondadas e reduzidas para 1200 px de largura. Seção sem
arte continua com o card de ícone e texto.

O `render()` em `js/nucleo/render.js` é só um interruptor de 4 linhas: o
roteador de verdade vive no `app.js`, que é quem conhece as telas, e se
registra com `definirRender()` na partida. Sem esse desvio haveria ciclo —
o roteador conhece as telas, e as telas pedem redesenho.

## Como os dados vão e voltam

Não controlamos os cabeçalhos de resposta do Apps Script, então o CORS
normal não funciona. Daí três caminhos, todos em `js/nucleo/api.js`:

- **`api(acao, params)`** — leitura e gravação comuns. Usa **JSONP** (injeta
  uma tag `<script>`), com 20s de limite e 2 retentativas. Desde 17/11/2026
  só repete falha de **conexão** (ou "planilha ocupada"): quando a planilha
  responde que não, o erro sobe na hora, sem 10s de "Salvando…".
- **`apiPost(acao, params)`** — para payloads grandes (convocação colada,
  calendário em lote), que não cabem numa URL. `fetch` POST **sem**
  `Content-Type` de propósito: assim o navegador trata como requisição
  simples e não dispara o preflight `OPTIONS`, que o Apps Script não
  responde.
- **`apiBeacon(acao, params)`** — rede de segurança no `pagehide`: se a aba
  for fechada com gravação pendente, o navegador entrega mesmo assim.

**Balão de erro (17/11/2026).** Quando uma gravação falha, o próprio `api()`/
`apiPost()` mostra um balão vermelho ("❌ Não foi possível registrar a saída.
Motivo: …") que fica até o "Entendi" — vale pra todas as telas de uma vez. O
texto vem de `js/nucleo/falhas.js`: a frase de cada gravação (toda ação
gravada precisa estar lá; o `regras.mjs` confere contra o `ACOES_PROTEGIDAS`
do Code.gs) e o motivo em português (sem internet, planilha ocupada, PIN
vencido e os acentos que a planilha não põe). Leituras não abrem balão, nem a
ficha do pretendente (que mostra o erro no formulário). O `alert()` do
`salvarOuAvisar` saiu: o balão faz o papel dele.

**A gravação de presença é otimista.** A tela responde na hora, e a gravação
corre por fora, agrupando toques seguidos em 600ms (`js/fila/presenca.js`).
Cada membro grava na própria linha da planilha, então duas pessoas
confirmando ao mesmo tempo não se sobrescrevem.

## Por que Google Sheets, e não armazenamento no navegador

Histórico da decisão, que ainda explica o formato de hoje.

O app nasceu como Artifact publicado da Claude (claude.ai), usando
`window.storage`. Saiu de lá por dois motivos:

1. `window.storage` exigia que cada usuário tivesse conta Claude logada —
   inviável para os integrantes do clube.
2. Artifacts rodam num sandbox com CSP que bloqueia chamadas externas —
   então nem dava para usar um backend próprio de dentro da Claude.

Por isso o app roda fora (GitHub Pages) e conversa livremente com o Apps
Script. O JSONP acima é herança direta disso: é o jeito de contornar o CORS
sem controlar o servidor.

## Onde os dados ficam, na planilha

**A planilha é só o banco de dados do app** (decisão do Social Regional,
04/12/2026): todo o clube usa só o app, e ninguém mais abre a planilha pra
ler. Uma linha por registro, e cada aba **nasce sozinha**, com o cabeçalho,
no primeiro uso (`aba()`, no `Code.gs`) — uma planilha vazia vira um banco
pronto. Dá pra abrir e consertar um dado à mão, se preciso.

| Aba | O que guarda |
|---|---|
| `Membros` | id, nome, grau, divisão, funções, **cargo**, situação (afastado), data de ingresso no clube (coluna Entrada), grau a confirmar (quem chegou por transferência) |
| `Eventos` | id, nome, data, horário, endereço, outros, status, categoria, tipo, texto original, **chamada** (JSON) |
| `Presencas` | uma linha por evento × membro, com status e as flags Direto/Destacado/Acompanhado |
| `InsightRodadas` | uma linha por rodada |
| `InsightPresencas` | uma linha por rodada × membro (Sim/Não) |
| `InsightExcluidos` | só quem foi tirado do Insight; sem linha = participa |
| `Responsaveis` | quem assina a chamada, uma linha por divisão e uma pelo Regional |
| `TextosChamada` | Regras do clube e Atenção personalizadas pelo Regional; sem linha = o padrão |
| `Movimentacoes` | o livro de Entrada/Saída: uma linha por entrada, afastamento, retorno, desligamento ou ponta de transferência (com o `De/Para`). Nada é apagado |
| `Doacoes` | uma linha por evento × integrante que levou alimento, com os kg; sem linha = não levou |
| `EstoqueDoacoesItens` | os itens do estoque das doações de cada divisão, com a medida (un, par ou kg); o dos alimentos dos eventos não precisa de linha |
| `EstoqueDoacoesMov` | o livro do estoque das doações: uma linha por entrada (avulsa ou dos eventos), saída (com o destino) ou correção automática; corrigir é anular. Nada é apagado |
| `EstoqueADMItens` | cadastro dos materiais administrativos do Regional; uma linha por material |
| `EstoqueADMMovimentacoes` | livro permanente de entradas, saídas e anulações do Estoque ADM; o saldo é calculado a partir dele |
| `PendenciasADM` | as Pendências do ADM Regional: uma linha por entrega, devolução ou tarefa, com a situação, o quanto já saiu do estoque e o prazo; resolvida fica no histórico |
| `PendenciasADMKits` | os kits das Pendências (entrada, saída e um por grau), itens em JSON; sem linha vale o padrão |
| `PendenciasADMSugestoes` | as sugestões de kit anotadas quando alguém entra, sobe de grau ou é desligado; aberta, criada ou ignorada |
| `FormularioSocial` | as Ações Sociais da RJ4 lidas do formulário oficial do clube (de 01/12/2026 em diante, sem e-mail), reescrita a cada busca; só o Painel Social lê |
| `FichaWhatsApp` | quem recebe a ficha de admissão no WhatsApp: uma linha por link (as 6 divisões e o Regional), com nome e telefone |
| `PainelSocial` | o caderno do Painel Social: o que o Social Regional registra no ➕ (Ação Social de uma divisão ou Reunião dos sociais, com a ATA); não é evento e só o Painel lê |
| `Caixinha` | uma linha por divisão × mês × integrante que devia pagar, com Sim/Não e o **valor** pago |
| `CaixinhaFinanceiro` | o controle financeiro da caixinha: uma linha por entrada ou saída lançada, e o saldo inicial de cada divisão |
| `FuncoesEventos` | os eventos das Funções especiais (Batedores e Caveiras): id, função, nome, data, horário, endereço, status |
| `FuncoesPresencas` | uma linha por evento de função × integrante, com o retrato de nome, grau e divisão, o status e se a falta veio do encerramento |
| `FuncoesConfig` | os ajustes das Funções especiais, uma linha por chave; hoje só o `caveira01` (o titular que abre o Relatório Caveiras) |

Mais as abas `MembrosFicha`, `Pretendentes`, `DoacoesExternas`,
`AcoesSociais*` e `Registro`, descritas nas seções delas.

**O que saiu em 04/12/2026** (código `2026-12-04-planilha-banco`): o botão
"📊 Gerar relatório na planilha" (Eventos do Regional) e o "Gerar relatorio
agora" do menu da planilha, com as abas que eles montavam do zero
(`Relatorio`, `Regional RJ4`, `Insight RJ4`, `Calendário` e uma por
divisão); a migração da aba `KV` (o formato do começo do app), que ainda
era conferida a cada leitura; e os utilitários de uma vez só (converter
eventos antigos, dados de mentira). Nada disso era lido pelo app. Essas
abas, a `KV` e a `EstoqueDoacoes` antiga (o estoque de antes do livro)
**continuam na planilha da RJ4** até alguém apagar à mão: o código não
apaga aba nenhuma, e nada lê delas.

## PIN

Os PINs **não ficam no código do navegador** — quem souber olhar o
código-fonte não acha nada. Cada uma das 7 divisões tem o seu, guardado nas
Propriedades do Script do Apps Script. O app manda o que a pessoa digitou e
recebe de volta só um sim/não (`verificarPin` no `Code.gs`).

O PIN do **Regional é chave-mestra**: abre qualquer divisão.

**Cada divisão só mexe no que é dela — também no servidor.** O PIN é
conferido duas vezes: contra a divisão em que a pessoa entrou e contra a
divisão **dos dados**. Assim, mesmo montando o endereço do Apps Script à
mão (fora dos botões do app), quem tem o PIN da Barra não lê nem grava
nada do Oeste ou do Regional. Doações, caixinha, estoque e Entrada/Saída
fazem isso desde que nasceram (`podeNaDivisao`); membros, eventos
(inclusive convocação colada e Calendário), o responsável da chamada,
e o Insight ganharam a mesma guarda em 19/10/2026 (`guardaDaDivisao`, no
`Code.gs`). O Insight é só do Regional. O bloco "isolamento" do
`ferramentas/planilha.mjs` tenta cada ação da Barra contra o Oeste e o
Regional.

Ficam públicas, de propósito, as leituras que a tela inicial usa (lista
de eventos e membros, presenças, ranks, relatório individual) e a
gravação da própria presença — a confirmação é sem PIN.

Trocar um PIN é editar a propriedade correspondente na planilha, sem mexer
em código nem publicar nada. Os valores em uso estão no [LINK.md](LINK.md).

## Os conceitos que sustentam o app

**Escopo / divisão** — a coisa mais central. 7 chaves em `js/nucleo/config.js`:
`barra`, `oeste`, `recreio`, `curicica`, `taquara`, `gardenia` e `regional`.
Define a categoria de todo evento criado, a divisão de todo membro
cadastrado, e filtra tudo que aparece. Acrescentar uma divisão é um item a
mais nessa lista, mais o PIN dela nas Propriedades do Script.

A categoria do evento é um **campo de verdade** na planilha, não filtro por
nome. Evento regional que aparece dentro de uma tela de divisão fica
rotulado como tal, para não se confundir com um evento próprio.

No **Calendário**, desde 19/10/2026, o quadradinho do dia mostra **sempre**
o nome de quem criou o evento ("Regional", "Barra"...), inclusive no
calendário da própria divisão; antes só aparecia o de outra origem, e o
próprio ficava só com o emoji (`nomeDaOrigem`, em `telas/calendario.js`,
nas grades de ver e de editar). Dia com mais de um evento continua com
"2 eventos". O rótulo é de 9px, com as letras um pouco mais juntas, para
"Regional" e "Gardênia" caberem inteiros num celular comum.

O Calendário também sai **em texto pro WhatsApp** ("📋 Copiar pro
WhatsApp", ao lado do "Gerar imagem"; `dominio/calendario-texto.js`): os
mesmos eventos e a mesma ordem da imagem do mês, no formato que o clube já
usava no grupo - "📍 *Dia 07 · Ter*", e embaixo "🍻 Div. Barra: Pub" para
evento de divisão ou o nome em destaque para evento do Regional ("🏍️
*BATE E VOLTA - SERRA*"); mais de um no mesmo dia vira itens com "•". A
caixa **"Relatar dias vazios"** leva do dia 1 ao último, com os sem evento
em branco; desmarcada (o padrão), só os dias com evento. Abaixo do título
"CALENDÁRIO" vai, em negrito e itálico, "Acompanhe aqui tudo que acontece
na sua Regional" (no Regional) ou "... na sua Divisão" (numa divisão).

**Status** — os 4 do seletor manual (⚠️ Aguardando, ✅ Confirmado, ❌ Família,
❌ Trabalho) e mais 2 que só nascem da convocação colada (❌ Justificada,
⭕ Não justificada).

> **Regra-chave:** ao encerrar um evento, quem ficou em "Aguardando" vira
> **"Não justificada"**. Não responder à convocação é falta igual à falta sem
> justificativa — decisão do clube. Isso vale tanto na planilha
> (`converterAguardandoParaInfracionalAoEncerrar`) quanto na tela
> (`statusEfetivo`).

> **O nome mudou, o dado nao.** Ate 21/09/2026 esse status se chamava
> **"Infracional"**, e o nome saiu por ser ofensivo demais para o que
> descreve. Trocou so o que a pessoa le. Nao mudaram, de proposito:
>
> - **`STATUS_ROTULO.infracional`, que continua gravando `'Infracional'`
>   na planilha.** `statusParaChave` compara o texto exato, entao renomear
>   ali faria todo registro ja salvo cair silenciosamente em "Aguardando" —
>   perda de historico sem nenhum erro na tela.
> - A **chave interna** `infracional`, os nomes de funcao
>   (`rankingFaltasInfracionais`) e a variavel de cor CSS
>   (`--status-infracional`). Ninguem ve, e renomear so espalharia risco.
>
> O parser reconhece **as duas palavras** (`js/dominio/parser.js`): as
> convocacoes antigas continuam no grupo do WhatsApp e ainda sao recoladas
> pelo "Corrigir". E la a ordem dos testes importa — `"nao justificad"`
> tem que ser checado **antes** de `"justificad"`, senao toda falta nao
> justificada seria lida como justificada, que e o oposto.

**Mural de avisos** — o contrapeso dessa regra, no topo do menu do
organizador (`js/dominio/pendencias.js` + `js/telas/menu-organizador.js`).
Mostra os eventos ativos da divisão que acontecem de hoje até dois dias à
frente (`JANELA_DIAS`), dizendo quantos convocados ainda não responderam.
Existe justamente porque não responder vira falta não justificada: a janela
é a última chance de cobrar quem falta, e sem ela a pessoa levaria a falta
sem nunca ter sido cutucada.

Por isso cada aviso com gente faltando tem o botão **📋 Chamado**, e a tela
do evento, aberta pelo organizador, tem o **📋 Chamado de quem falta (N)**
(até 19/10/2026 era "Cobrar", palavra que o clube achou forte demais). Os
dois copiam para o WhatsApp a lista de quem está ⚠️ Aguardando, em ordem
hierárquica (no regional, um bloco por divisão, na ordem oficial),
terminando com as **Regras do clube**, o mesmo bloco da chamada (prazo da
justificativa e Respaldo RDI): o padrão, ou o que o Regional personalizou.
O texto personalizado é buscado na entrada do menu do organizador
(`carregarTextosChamada`, junto com o responsável); se não chegar, vale o
padrão. A lista e o texto ficam em `quemFalta`/`textoCobranca`
(`dominio/pendencias.js`), com teste no `regras.mjs`.

Três decisões que valem lembrar antes de mexer nele:

- **O mural tem sempre a mesma altura**, vazio ou cheio — duas linhas. É um
  quadro fixo na parede, e os avisos é que vão e vêm; assim as seções
  abaixo nunca dançam na tela quando um evento entra ou sai. Passando de
  dois avisos, rola por dentro. Por isso a altura da linha é fixa no CSS, e
  não `min-height`: a altura do mural é uma conta em cima dela.
- **Vazio, ele diz "Nada nos próximos 2 dias"** em vez de sumir. Sumir era
  ambíguo — não dava para saber se era "nada para ver" ou "ainda
  carregando".
- **As presenças dos eventos do mural são buscadas a cada entrada no menu**,
  não guardadas: o número muda a cada integrante que responde, e mostrar
  valor velho seria pior que não mostrar. Até chegarem, o aviso diz que
  está vendo — sem os dados, todo mundo pareceria não ter respondido.

O mural também avisa as **honrarias por tempo de clube**
(`js/dominio/honrarias.js`): medalhas de 3, 6 e 9 anos, calculadas a partir
da coluna Entrada de `Membros`, sem dado novo na planilha. O aviso começa 60
dias antes e fica até 30 dias depois da data. Cada divisão vê os próprios
integrantes; o Regional vê toda a RJ4, com a divisão na linha. Afastados
continuam contando e desligados já não estão no cadastro. Eventos com gente
sem resposta vêm antes; depois vêm medalhas até 30 dias, medalhas entre 31 e
60 dias e eventos em que todos responderam. Quem entrou em 29/02 completa a
honraria em 28/02 nos anos correspondentes. Sem nenhum evento ou honraria, o
mural diz **"Nenhum aviso no momento"**.

> **A armadilha da data vazia:** evento sem data fica de fora do mural de
> propósito. Na comparação de texto `''` é anterior a qualquer data, então
> sem essa guarda ele apareceria sempre. O encerramento automático, abaixo,
> tem a mesma guarda pelo mesmo motivo.

**Obrigatoriedades do mês** — só no menu do organizador do **Regional**,
logo abaixo do mural (`js/dominio/obrigatoriedades.js` +
`js/telas/menu-organizador.js`), criado em 19/10/2026. Todo mês, cada
divisão tem que fazer pelo menos um evento de cada tipo obrigatório:
📊 Reunião, 🍻 Pub, 🏍️ Bate e Volta e 🤝 Ação Social
(`TIPOS_OBRIGATORIOS`, no topo do arquivo de regras: mudou a regra, muda
essa linha). O card lista as divisões que ainda não marcaram algum deles
no **mês atual**, com o que falta; tocar numa abre os 4 tipos, com o
evento que cobre cada um. O **📋 Chamado** copia as pendências pro grupo.

- **Confere as 6 divisões**, na ordem oficial, inclusive as que ainda não
  usam o app: o retrato é o real.
- **Marcado no calendário já conta**, mesmo que ainda não tenha
  acontecido: o que se cobra é a divisão ter planejado.
- **Evento do Regional com a caixa "Evento regional" marcada vale para todas:** um Bate e Volta do Regional no
  mês tira o Bate e Volta da pendência de todas as divisões (decisão do
  clube; o detalhe diz "pelo Regional").
- No formulário de criar/editar evento do Regional, essa caixa começa
  marcada. Desmarcar mantém o evento no Regional e no calendário, mas ele
  não atende à obrigação das divisões. Eventos antigos sem essa opção
  continuam contando. A escolha fica em `chamada.dispensaObrigatoriedade`,
  no JSON já salvo na coluna Chamada; editar a convocação preserva o valor.
  Não exige coluna nova nem alteração do Apps Script.
- **O Regional cria evento em qualquer divisão** (desde 10/11/2026): ao criar
  (não ao editar), o formulário do Regional → Eventos tem "Onde vai ser o
  evento" (Regional + as 6 divisões). Escolher uma divisão faz o evento
  nascer com a `categoria` dela, como se ela mesma tivesse criado: fica no
  Eventos dela, no calendário e conta nas obrigatoriedades dela. A lista
  de quem participa passa a ser só os ativos daquela divisão, e a caixa
  "Evento regional" só aparece com o destino Regional. Como o evento não
  fica na lista do Regional, um aviso diz onde ele ficou. O PIN do Regional
  já abre qualquer divisão, então o Code.gs não mudou.
- **Evento de Comando** (29/11/2026, pedido do Social Regional): evento que
  junta várias regionais. No formulário do Regional, com destino Regional,
  a caixa "Evento de Comando" fica ao lado de "Evento regional" e não
  depende dela. É um evento regional em tudo (categoria `regional`,
  convidados, %, bloco "Eventos do Regional" nos resumos, obrigatoriedades
  conforme a outra caixa); só o nome muda: "Comando" no quadradinho do
  Calendário, "Evento de Comando" no texto do calendário, na capa e nos
  cards do evento, no relatório do evento (WhatsApp, PDF, imagem) e
  "⚙️ EVENTO DE COMANDO ⚙️" no topo da chamada. A marca é
  `chamada.eventoComando`, no JSON da coluna Chamada (`ehEventoDeComando`,
  `nomeDaOrigemDoEvento`, em `dominio/status.js`). Sem Code.gs.
- **A cor acompanha o mês:** amarelo enquanto há tempo, vermelho nos
  últimos 10 dias (`DIAS_URGENTES`), pra não gritar no dia 1º, quando todo
  mundo ainda "deve" tudo.
- Como o mural, **não some** quando está tudo em dia: diz que está.
- Usa os eventos que o app já tem (`state.events`, de todas as
  divisões): nada novo vem da planilha, e o `Code.gs` não mudou.

**Encerramento automático** — o outro lado da regra. Todo evento cuja data
já passou é encerrado sozinho, e encerrar converte quem ficou "Aguardando"
em "Não justificada". É o que torna a regra justa: o prazo passa a valer sempre,
não só quando alguém lembra de apertar "Encerrar".

Quem faz isso é o **`Code.gs`**, por um gatilho de tempo, de madrugada
(`encerrarEventosVencidos`) — **não o app**. Duas razões: a tela inicial é
pública, sem PIN, então "encerrar quando alguém abre o app" seria o
navegador de qualquer visitante gravando na planilha; e o evento só
encerraria quando alguém aparecesse, o que num fim de semana parado deixaria
todo mundo "Aguardando" sem virar falta.

- **A virada é no dia seguinte ao do evento.** Um evento de hoje fica aberto
  o dia inteiro, porque quem está lá ainda confirma pelo celular.
- **Evento sem data nunca é encerrado** — a mesma armadilha acima, só que
  aqui o estrago seria pior: encerrar dá falta a quem não respondeu.
- Ele reusa `converterAguardandoParaInfracionalAoEncerrar`, a mesma função do
  botão "Encerrar" do app. Regra escrita duas vezes vira duas regras
  diferentes no dia em que uma delas mudar.
- Ligar o gatilho é rodar `instalarGatilhoDeEncerramento` **uma vez** — está
  no menu "Confirmacao MC" da planilha, junto com um "encerrar agora" para
  forçar uma passada sem esperar a madrugada.

> Como é a única parte do projeto que roda sozinha e escreve na planilha de
> produção, é a única do `Code.gs` com teste: `ferramentas/planilha.mjs`.

**Reabrir desfaz a falta** (21/10/2026). Um organizador encerrou eventos
só para ver o relatório e reabriu, e quem não tinha respondido ficou com
falta num evento que ainda nem tinha acontecido. Agora, salvar aberto um
evento feito à mão devolve quem está "Não justificada" para Aguardando
(`desfazerInfracionalAoReabrir`, no `Code.gs`): ali o seletor só tem os 4
status, então essa falta só pode ter vindo de um encerramento. Evento de
convocação colada (com texto original) fica de fora, porque nele a falta
veio do texto.

A aba **Ativos** do organizador mostra só os eventos abertos, do mais
próximo para o mais distante (sem data no fim); o encerrado
fica só em **Encerrados** (do mais recente para o mais antigo, com a
mesma arte do tipo no fundo), que ganhou o **Editar** e o **Reabrir** (o
formulário de edição abre ali mesmo). Encerrar ou reabrir troca o evento
de aba, com um aviso dizendo para onde ele foi.

E para ninguém precisar encerrar para ver o relatório: cada evento ativo
da aba Eventos tem o **📊 Gerar relatório**, um botão só, que busca as
respostas na hora e abre no card o mesmo detalhe da aba Encerrados, com
"⚠️ Ainda não responderam" no lugar da falta, e as três saídas:
**📋 Copiar pro WhatsApp** (o texto sai como "RELATÓRIO PARCIAL", em
`buildReportText`), **📄 Gerar PDF** (a impressão do navegador; com o
relatório aberto, o resto da aba é `no-print` e o papel sai só com aquele
evento) e **🖼️ Gerar imagem** (`imagemResultadoEvento`, que num evento
aberto vira "PARCIAL DO EVENTO", com a fatia cinza de Aguardando em vez de
somar quem não respondeu às faltas).

**A ordem dos nomes no relatório de um evento** (26/11/2026, pedido do Social
Regional): os do Regional primeiro e depois os irmãos das divisões, todos
juntos, na ordem hierárquica (grau, cargo no VI e no V, nome), com o grau ao
lado do nome: "Bull (VI)". Vale na tela (Gerar relatório e Encerrados), no
📋 WhatsApp e no 📄 PDF, que saem todos de `getReportGroups`
(`ordemDoRelatorio`/`nomeNoRelatorio`, em `dominio/status.js`). Até ali saía
na ordem da convocação. A imagem não leva nomes.

**Percentual de presença** — só conta evento **encerrado** (um evento aberto
ainda pode mudar), e só conta membro que estava convidado, isto é, que tem
linha em `Presencas`. Assim quem entrou no clube depois não é penalizado por
evento antigo. A % pessoal de um membro só soma eventos da própria divisão
dele; presença em evento regional conta para o Regional e não mistura.

**Período do Resumo dos Relatórios** (desde 31/10/2026) — dois períodos,
cada um no seu lugar. Na **tela**, cada gráfico tem os botões 1/6/12 meses
(de hoje para trás; sempre abre em 1 mês), só para olhar. O **relatório
gerado** sai do card **📊 Gerar relatório** (no lugar do "Filtrar por
período", só no Resumo): botões 1/6/12 meses (de hoje para trás; tocar
num limpa as datas), ou datas inicial/final (com datas, valem as datas), e
os botões 📋 WhatsApp, 📄 PDF e 🖼️ Imagem; abre em 1 mês. O relatório usa só as datas do card,
em tudo (gráficos, mais faltas, % de cada integrante). O PDF redesenha a tela
com esse período (`state.relatorioGerando`) e volta no `afterprint`. As abas
por tipo (Pub, Bate e Volta…) seguem com o "Filtrar por período" de antes.
Ver `periodoDoRelatorioGerado` e `janelaDoGrafico`, em
`dominio/estatisticas.js`.

**🥫 Doações no Resumo dos Relatórios** (04/11/2026) — a cópia, na área
Operacional, do relatório de Doações da área Social. Um card embaixo dos
tipos, com os botões 1/6/12 meses: a pizza "foram e levaram × foram e não
levaram" (dos ✅ de cada evento encerrado com alguma doação marcada,
quantos levaram), os kg e o **Ver eventos**, com a % de cada evento em
barras e tabela (em blocos por divisão no Regional com "Todas"). Entra
também no 📊 Gerar relatório: no texto, com uma linha por divisão; na
imagem, como uma linha a mais embaixo dos tipos. **Sem nomes**: quem não
levou fica no relatório de Doações. Só conta as divisões que usam as
Doações (`temDoacoesECaixinha`); filtrado numa que não usa, o card some.
Os dados vêm da mesma leitura das Doações, uma por divisão, na entrada dos
Relatórios (`carregarDoacoesDoRelatorio`); a conta é
`resumoDoacoesPeriodo`, em `dominio/doacoes.js`.

**Relatórios agrupados por divisão** — no Regional, com "Todas as
divisões", a lista de eventos (o "Ver eventos" de cada card e as abas por
tipo) sai em blocos, um por divisão, cada um com quantos eventos e o % do
bloco. Sem isso, dois "Pub" de divisões diferentes ficavam lado a lado sem
dar para saber de quem era cada um. A ordem dos blocos é a oficial do clube
(`escoposNaOrdemOficial`, em `js/nucleo/config.js`), a mesma da lista do
Bonde Regional. Numa divisão só, a lista é a de sempre, sem blocos. Nenhuma
conta mudou, só a forma de mostrar.

**Tipos de evento** — Pub 🍻, Bate e Volta 🏍️, Ação Social 🤝, Reunião 📊.
Cada um com cor e arte próprias.

**Funções** — Sargento de Armas ⚔️, Caveira 💀, Caveira Suplente 🪖, Combate Insanos 🥋,
Batedor 🛡️, Comunicação 📷. Acumuláveis, aparecem como selos ao lado do nome.

**Graus** — I a X. Atenção: o **mais alto na hierarquia é o de número
menor** — VI vem antes de VIII, que vem antes de X.

**Cargos** — só existem nos graus **VI** e **V**, os "graus de cargo", em que
vários integrantes dividem o mesmo grau ocupando funções diferentes. A lista
fica em `CARGOS`, em `js/nucleo/config.js`, **já na ordem hierárquica**:

| Grau | Cargos, do mais alto para o mais baixo |
|---|---|
| VI | Diretor › Subdiretor › Social › ADM › Sgt de Armas de Divisão |
| V | Diretor Regional › Operacional › Social Regional › ADM Regional › Comunicação |

Não confundir com as **funções** acima: função é atribuição operacional,
acumulável e sem hierarquia; cargo é um só por pessoa e tem ordem.

> **A ordem das listas** (`ordenarPorHierarquia`, em `js/nucleo/util.js`) é:
> grau, depois cargo, depois nome. Nos graus VIII, IX e X a ordem de verdade
> no clube é a **antiguidade**, que o app não guarda — ficou combinado usar
> ordem alfabética ali. Se um dia isso incomodar, a saída é guardar a
> antiguidade no cadastro.

**Insight** — rodadas registradas algumas vezes por semana, só com membros
de divisão (o Regional fica de fora: quem faz insight é a base). Por padrão
todo membro participa; quem for removido entra em `InsightExcluidos`.

- **Só os graus IX e X fazem Insight** (regra do clube, 07/12/2026). Mudar
  o grau no cadastro pra VIII ou acima tira o irmão das rodadas **novas**,
  da lista de marcação e do Rank de Insights (`grauFazInsight`, no
  `Code.gs`). As rodadas antigas continuam com ele (cada rodada guarda a
  própria lista) e seguem somando na divisão. No Relatório individual, as
  rodadas de antes aparecem com "Não faz mais Insight (grau VIII pra
  cima)" (`saiuPeloGrau`). Grau em branco continua participando. Afastado
  e Regional continuam fora como antes. **Precisa do Code.gs
  `2026-12-07-insight-grau`.**

- **✏️ Ajustar uma rodada** corrige quem fez, quem está na rodada e, desde
  02/12/2026, a **data** (campo "📅 Data da rodada" no topo do painel, já
  com a data atual; nunca no futuro). A data só vai pra planilha se mudou
  (`ajustarInsightRodada`, no `Code.gs`), e o 📜 Registro diz "data A → B".
  Um Code.gs antigo ignoraria a data calado; por isso o app confere a
  resposta e avisa. **Precisa do Code.gs `2026-12-02-insight-data`.**
- **As rodadas vêm pela data**, não pela ordem em que foram registradas
  (`listarInsightRodadas`; mesma data = ordem de registro). Assim uma
  rodada registrada com outra data, ou com a data corrigida, entra no lugar
  certo na lista, no gráfico de tendência e nas "últimas 20" da planilha.

**Relatório individual** — um card do menu do organizador, nas 7 divisões
(`js/telas/relatorio-individual.js`, contas em
`js/dominio/relatorio-individual.js`). Numa divisão lista os integrantes
dela; no Regional, cada divisão é um grupo que abre ao toque. O relatório de
um integrante tem presença na divisão (geral e por tipo), os eventos do
Regional **à parte**, o Insight e o histórico evento a evento, com filtro
de período.

- **Só aparece o que ele podia fazer.** Um tipo de evento só ganha bloco se
  ele foi convocado para pelo menos um evento encerrado daquele tipo; o
  Insight só aparece se ele participa do Insight. "0% em Bate e Volta" para
  quem nunca foi chamado seria uma acusação, não um número.
- **Divisão e Regional não se somam**, pela mesma regra do percentual
  pessoal acima. Para quem é do Regional, os eventos do Regional são os da
  divisão dele, e o bloco à parte não existe.
- **Uma chamada só à planilha** (`relatorioIndividual`, no `Code.gs`), que
  devolve os dados crus; o período é recortado no app. Buscar presença
  evento por evento, como a Ficha dos Relatórios faz, viraria centenas de
  chamadas em alguns meses.
- **Três saídas:** o PDF de um integrante (a impressão do navegador, igual
  aos Relatórios), o texto pro WhatsApp e o **PDF de vários**. O texto leva
  os números e, do histórico, só as faltas não justificadas, que é o que se
  cobra (`textoRelatorioIndividual`). O PDF de vários tem um modo de
  seleção na lista: a caixa da divisão marca todos dela, e cada integrante
  sai completo, numa página nova. Os marcados vêm numa chamada só
  (`relatorioIndividualVarios`), que lê as abas uma vez e monta cada um com
  a mesma função do relatório de um, então os dois nunca discordam.

## Entrada/Saída de integrantes

Criado em 18/10/2026, em todas as divisões e no Regional. Registra quem
entra, quem se afasta e quem sai do clube, e transforma isso em relatório.

**O registro fica no cadastro de Membros.** Ao lado do grau de cada
integrante há **⏸️ Afastamento** (ou **▶️ Retorno**, para quem já está
afastado) e **🚪 Desligamento**. Cada um abre um painel na própria linha,
com a data (hoje, se nada for escrito; nunca no futuro), o motivo
(opcional) e o que vai acontecer, dito antes de confirmar. A **entrada** é
registrada pelo próprio cadastro: o formulário de integrante novo tem
"Data de ingresso", e salvar já anota no livro. Quem foi cadastrado antes
disso não conta como entrada.

**Data de ingresso e tempo de clube** (19/10/2026). A data de ingresso
fica no cadastro (coluna Entrada de `Membros`) e aparece no canto direito
do card, na altura do nome, como "D.A: 12/03/2019" (data de admissão). O
card do cadastro tem três andares: nome, grau, cargo e os emojis das
funções (com a D.A à direita); os botões de movimentação; e Editar e
Remover nas pontas. Na **carteirinha do Relatório
individual** (e no PDF e no texto dele) sai com o tempo de clube: "No
clube desde 12/03/2019 · 7 anos e 7 meses" (`tempoDeClube`/`textoIngresso`,
em `dominio/movimentos.js`; conta meses inteiros).

- Os integrantes novos já nascem com ela. Os antigos ganham pelo
  **Editar** (que agora tem o campo) ou pelo **"🗓️ Preencher datas"**: o
  cadastro avisa quantos estão sem data, e o botão abre uma lista só com
  eles para preencher todos de uma vez (`membrosEntradaSalvar`, que confere
  a divisão de cada um e todas as datas antes de gravar qualquer uma).
- **Preencher a data de quem já era do clube não conta como "entrou"** no
  livro de Entrada/Saída: senão o relatório diria que dezenas entraram de
  uma vez. Só quem já tem a Entrada no livro (cadastrado como integrante
  novo) tem a data de lá corrigida junto (`gravarDataDeIngresso`).
- Um app antigo que salva pelo Editar sem mandar a data não apaga a data
  de ninguém.

O que cada um faz (`registrarMovimento`, no `Code.gs`):

- **Afastamento:** a aba `Membros` ganha "Afastado" na coluna Situação. O
  afastado **sai dos eventos ainda abertos**, para não levar falta não
  justificada no encerramento, e fica fora das **listas novas** enquanto
  durar: evento novo (formulário e Calendário, via `soAtivos` em
  `dominio/movimentos.js`), mês novo da Caixinha e Insight (filtrado no
  próprio `Code.gs`). O histórico de antes não muda.
- **Retorno:** a situação volta a vazia e ele volta às listas novas. Os
  eventos já abertos não recebem ele de volta sozinhos; o organizador
  inclui pelo Editar do evento, se quiser.
- **Desligamento:** sai da aba `Membros` e dos eventos abertos, mas **as
  presenças dos eventos encerrados ficam**. É a diferença para o
  **Remover**, que apaga o histórico e existe só para cadastro feito
  errado. Tirar o desligado da aba `Membros` faz todo o resto do app (mais
  de 30 lugares leem o cadastro) parar de enxergá-lo sem mexer em nenhum
  deles. Ele continua existindo no livro e nas linhas antigas de
  `Presencas`.
- **Remover** (o botão do cadastro) é o oposto: cadastro feito errado, que
  some **de tudo**, como se nunca tivesse existido. Desde 19/10/2026 apaga
  o integrante do cadastro, das presenças, do livro de Entrada/Saída, das
  doações, da caixinha e do Insight (`removerMembro`, no `Code.gs`), e
  pede confirmação na própria linha antes, dizendo isso. Antes ele
  esquecia o livro, e um integrante de teste removido continuava contando
  como "entrou". Para os removidos antes da correção, o livro não conta
  quem **não está no cadastro e nunca teve desligamento** (`lerMovimentos`):
  o desligado também saiu do cadastro, mas tem o Desligamento registrado.
  Essa conferência vale só no livro. Nas doações e na caixinha, quem saiu
  do clube antes do livro existir tem o mesmo jeito de removido, e não
  pode sumir.

**O relatório** é o card **🔄 Entrada/Saída** do menu do organizador
(`telas/admin-movimentos.js`, contas em `dominio/movimentos.js`):

- Numa divisão: quatro números (entraram, afastados agora, desligados e
  transferências — chegaram · saíram), os
  afastados de hoje e a linha do tempo. O período (desde 19/10/2026) é
  **1 mês** (os últimos 30 dias), **Tudo** (o padrão) ou **Por período**,
  de uma data a outra, com "De" ou "Até" em branco valendo sem limite
  daquele lado (`PERIODOS_MOVIMENTOS`/`rotuloPeriodoMovimentos`, em
  `dominio/movimentos.js`). É uma lista própria: Doações e Caixinha
  continuam com 3, 6, 12 meses e tudo. **Entraram, desligados e
  transferências contam no período; afastados contam agora**, porque
  afastamento é um estado e não um acontecimento.
- Os quatro números também viram uma **pizza** (`renderPizza`, em
  `ui/graficos.js`), entre o placar e os botões: no Regional, a soma de
  todas as divisões; numa divisão, só a dela.
- No Regional: o quadro de todas as divisões na ordem oficial, com o total
  da RJ4. Tocar numa divisão abre a linha do tempo dela. O Regional lê o
  livro inteiro; uma divisão lê só o dela (`lerMovimentos`).
- **O motivo só aparece dentro do app.** O texto pro WhatsApp e a imagem
  levam nome e data, nunca o motivo: pode ser assunto pessoal, e o que
  vai pro grupo circula.
- Registrar e ler pedem PIN, e o `Code.gs` confere contra a divisão do
  integrante (`podeNaDivisao`). A Barra não afasta ninguém do Oeste.

**Transferência** (19/10/2026) — o **🔁 Transferência** no card do
integrante, ao lado do Afastamento. Antes, mudar alguém de divisão era
criar outro cadastro e perder o histórico. O painel pede a **Regional**
(RJ4 ou outra), a **Divisão**, a data e o motivo (`transferirMembro`, no
`Code.gs`; a tela em `telas/admin-membros.js`).

- **Na RJ4**, a divisão é escolhida em botões, não escrita: o app precisa do
  nome exato. O cadastro muda de divisão com o **mesmo ID**, então
  presenças, Insight, doações e caixinha continuam dele. O **cargo sai** (era
  da divisão antiga) e o grau fica **⏳ a confirmar** pela divisão nova.
  Sai dos eventos ainda abertos da divisão antiga (os do Regional ficam) e
  **entra como ⚠️ Aguardando** nos abertos da nova, só os com data a partir
  do dia da transferência ou sem data: um evento de ontem ainda não
  encerrado daria falta num evento de antes de ele chegar. Afastado não
  entra em evento nenhum.
- **Para outra regional**, a regional e a divisão são escritas. Sai do
  cadastro e de todos os eventos abertos, como no desligamento, e o
  histórico fica.
- **Quem transfere é a divisão de origem**, com o PIN dela, ou o Regional.
- **No livro são duas linhas**: a saída na divisão de origem e a entrada na
  de destino, com o outro lado na coluna `De/Para`. Para outra regional, só
  a saída. No relatório de cada divisão entra o 🔁 (chegaram · saíram); no
  quadro do Regional, a transferência entre divisões da RJ4 se anula, e o
  total conta só quem foi para outra regional (`saiuDaRJ4`).
- **⏳ Grau a confirmar** (coluna `Grau a Confirmar` de `Membros`): o selo
  aparece no card, com o **✅ Confirmar grau** (grau e, no VI e no V, o
  cargo da divisão nova; `confirmarGrau` confere o PIN contra a divisão
  atual dele), e o mural da divisão avisa. É só lembrete: enquanto isso,
  ele participa de tudo com o grau que veio.
- **O Editar não troca mais a divisão** de quem já está cadastrado — nem o
  app manda, nem o `Code.gs` aceita (`salvarMembro` mantém a da planilha).
  Toda troca passa pela Transferência e fica no livro.
- **O % pessoal** só conta os eventos da divisão em que ele está agora: na
  divisão nova, começa do zero. O histórico da antiga continua no Relatório
  individual, evento a evento.

**Grau V é o Regional** (06/11/2026). Todos os regionais são grau V, e o
Regional fica acima das divisões. Mudar o grau de um irmão atravessando o V,
pelo próprio **Editar** do cadastro, muda ele de lugar com o **mesmo
cadastro**, sem ser transferência (`mudancaDeNivel`, no `Code.gs` e em
`dominio/movimentos.js`; `mudarDeNivel`, no `Code.gs`):

- **Subir** (irmão de divisão, de outro grau pro V): vai pro Regional. Só
  com o **PIN do Regional** (a chave-mestra, entrando na divisão): com o
  da divisão, o `salvarMembro` recusa e nada muda. Antes de salvar, o
  formulário avisa o que vai acontecer e mostra os cargos do V; o cargo de
  divisão sai. Ele sai dos eventos abertos da divisão e entra como
  ⚠️ Aguardando nos abertos do Regional, de hoje em diante.
- **Descer** (irmão do Regional, do V pra VI a X): o formulário pede a
  divisão, em botões, já marcando a de onde ele subiu quando o livro de
  Entrada/Saída estiver carregado (`divisaoDeOrigem`). Continua nos eventos
  do Regional e entra nos abertos da divisão, de hoje em diante.
- **No livro, duas linhas** (uma na divisão e outra no Regional, com o
  outro lado no `De/Para`): ⬆️ `Subida ao Regional` e ⬇️ `Descida para
  divisao`. **Não conta como transferência** nem como saída: no relatório
  de Entrada/Saída aparece numa contagem à parte, embaixo dos quatro
  números, na linha do tempo, no texto e na imagem (`resumoGrauV`). O
  quadro do Regional não muda.
- O resto vem sozinho de o cadastro estar no Regional: o % passa a contar
  os eventos do Regional (o histórico da divisão fica no Relatório
  individual), ele sai do Insight e da caixinha da divisão (meses novos), e
  dos Caveiras, que deixam o grau V de fora.
- **Não muda de lugar:** quem já era V numa divisão antes da regra (a
  divisão edita e ele fica), e os graus **I a IV**, que serão outro comando,
  a criar mais pra frente. Cadastro **novo** de grau V numa divisão é
  recusado no app: o V se cadastra pelo Regional.
- Subir ou descer de grau dentro da divisão, trocar cargo e função
  continuam sendo só o Editar.

### Relatório 10 dias do ADM Regional (14/11/2026)

A segunda aba da Entrada/Saída, **só no Regional** (`soRegional: true` na
aba; `abasVisiveis` em `telas/admin.js` esconde nas divisões). Por enquanto
**só para ver**: não tem WhatsApp, PDF nem imagem.

- Mesmo período do Relatório 10 dias do Social (`periodoDecendial`,
  `periodoVizinho` e `rotuloDoDecendio` de `dominio/painel-social.js`):
  1 a 10, 11 a 20 e 21 ao fim do mês, com o ‹ › para trocar de período
  (`movimentosRelatorioInicio`, que volta para hoje ao entrar na seção).
- Organizado **por divisão**, na ordem oficial, com o Regional primeiro.
  Divisão sem nada mostra "— nenhuma movimentação no período".
- Entram 🟢 entrada, ⏸️ afastamento, ▶️ retorno, 🚪 desligamento e 🔁
  transferência (`TIPOS_RELATORIO_ADM`). A transferência aparece nas duas
  pontas; no total, a que foi entre divisões da RJ4 conta uma vez só (a
  saída), e a que veio de fora conta. A subida e a descida do grau V ficam
  de fora.
- O **motivo aparece na tela**, como na linha do tempo, porque só quem
  abre o Regional vê. Se um dia virar texto para o grupo, o motivo fica de
  fora, como nos outros relatórios.
- A conta é `relatorioDecendialMovimentos` em `dominio/movimentos.js`. Lê
  o mesmo livro que o app já carrega, então o Code.gs não mudou.

## Doações e Caixinha

Duas seções do menu do organizador, criadas em 18/10/2026 para dar número
à conversa do clube: quem está bem e onde dá para melhorar. **Só aparecem
nas divisões de `DIVISOES_COM_DOACOES_E_CAIXINHA`** (`js/nucleo/config.js`),
que desde 14/11/2026 são **as 7** (até ali, só a Barra e o Regional). Tirar
uma divisão é tirar a chave dela dali, e mais nada: telas, planilha e PIN
funcionam para qualquer uma. As cinco que entraram em 14/11/2026 (Oeste,
Recreio, Curicica, Taquara e Gardênia) contam nas Doações só os eventos
**desse dia em diante** (`DOACOES_DESDE`), pelo mesmo motivo do Regional: os
de antes nunca foram marcados. Os **Relatórios** vieram depois, em
04/12/2026 (pedido do Social Regional: a Barra era a divisão de testes, e
tudo que ela tem vai pra todas): o card 📋 Relatórios e o ✏️ Corrigir da
convocação colada existem nas 7. A trava `escoposAtivos` saiu.

**No Regional as duas têm jeito próprio** (decisão do clube, 19/10/2026):

- **A caixinha do Regional vem das divisões**, não de integrantes: as
  divisões contribuem para ela. A lista de cada mês são as 6 divisões, na
  ordem oficial (`divisoesContribuintes`), cada uma com o valor que
  contribuiu, **sempre digitado**, sem botão de valor padrão. Na planilha,
  a linha guarda a chave da divisão no lugar do ID do integrante, e o
  `Code.gs` só aceita divisão ali. Rank, controle financeiro e relatórios
  são os mesmos, e os textos mudam junto: "contribuíram",
  "Contribuições das divisões", "divisões com tudo em dia"
  (`vocabularioCaixinha`, em `dominio/caixinha.js`, usado pela tela, pelo
  texto e pela imagem). **Cada caixa lança o seu:** marcar que a Barra
  contribuiu não mexe no caixa da Barra, que lança a própria saída.
- **Das Doações, o Regional tinha só o estoque até 04/11/2026.** Desde
  então ele tem o **Por evento** dos eventos dele, como a Barra: a lista de
  cada evento sai em **um bloco por divisão**, na ordem oficial, com os ✅
  primeiro e quantos daquela divisão levaram no título
  (`blocosPorDivisao`, em `dominio/doacoes.js`), e a busca "Ache o nome".
  Os kg vão pro **estoque do Regional**, que ganhou o item dos alimentos.
  Só entram os eventos **de 04/11/2026 em diante** (`doacoesDesde`, em
  `nucleo/config.js`, aplicado em `carregarDoacoes`): os de antes nunca
  foram marcados. A exceção é a **Festa Halloween - Comando I** (30/10/2026),
  que entra pelo id (`DOACOES_EXCECOES`, em `entraNasDoacoes`). O **Rank do Regional é por divisão** (`rankPorDivisao`):
  a pizza do Regional inteiro e uma linha por divisão com o cumprimento e
  os kg de quem é dela, da que mais cumpre para a que menos; tocar numa
  abre os integrantes e o "📌 Foram e não levaram" dela. O texto pro
  WhatsApp (e o PDF) leva o bloco das divisões e quem não levou separado
  por divisão; a imagem leva o cumprimento de cada divisão, sem nomes.

**Doações** (`telas/admin-doacoes.js`, contas em `dominio/doacoes.js`). A
regra do clube é levar 1 kg de alimento em todo evento.

- **Por evento:** os eventos da divisão, ativos e encerrados. Tocar num
  evento abre os convocados (os ✅ primeiro, depois a hierarquia). Um toque
  no nome marca 1 kg, e o − / + ajusta de 1 em 1. Salvar troca as doações
  do evento inteiro, então abrir de novo é corrigir. Evento sem convocado
  mostra a divisão inteira.
- **🤝 Doações de fora** (desde 31/10/2026): no evento aberto, acima do
  Salvar, uma lista do que veio de gente de fora do clube ou de outro
  motoclube — texto livre (agasalho, roupa, comida…) e quantidade; escrever
  na última linha abre outra embaixo. A medida é a do item do estoque com o
  mesmo nome; item novo vem com a medida sugerida pelo nome, e um toque
  troca (un → par → kg). Dinheiro não entra (é da Caixinha). Salva junto com
  os kg, na aba `DoacoesExternas`, e **vai sozinha para o estoque**, item por
  item, pela mesma regra da diferença dos alimentos
  (`registrarExternasDoEvento`; descrição "De fora · evento", ícone 🤝 no
  extrato). **Não conta no Rank nem no cumprimento.** O card do evento
  mostra "🤝 N de fora".
- **📋 Colar lista de quem doou** (04/11/2026): no evento aberto, entre as
  Doações de fora e o Salvar. Cola-se a lista do grupo, um nome por linha
  (com ou sem ✅; toda linha com nome é alguém que doou), com o nome da
  divisão antes de cada bloco no Regional ("Barra", "Div. Oeste"), e o
  **🔎 Reconhecer** lê os nomes (`lerListaDeDoacao`, em `dominio/doacoes.js`,
  com a mesma comparação de nomes da convocação colada). Antes de marcar,
  mostra para conferir: os da convocação, os **🚩 fora da convocação**
  (marcados mesmo assim, com aviso) e os **❓ não reconhecidos**, com o
  "Quis dizer…?" ou Ignorar. Só o "Está tudo ok" marca: **sempre 1 kg**, e
  quem já estava marcado fica como estava. Nada é salvo sozinho. Quem tem
  doação sem ter sido convocado aparece num bloco à parte, **🚩 Fora da
  convocação**, na lista do evento.
- **Relatório** (a aba se chamava "Rank" até 04/11/2026): o kg de cada um e o **cumprimento**: dos eventos *encerrados*
  em que a pessoa estava ✅ Confirmada, em quantos ela levou. São dois
  números de propósito. O kg é o lado de quem está bem; o cumprimento é o
  da melhoria, e só cobra de quem foi. Quem faltou já responde pela falta,
  e cobrar a doação de um evento a que ele nem foi seria cobrar duas vezes.
  Doação de quem não estava como Confirmado soma no kg, mas fica fora do
  cumprimento. **Evento encerrado sem nenhuma doação marcada fica fora do
  cumprimento** (decisão do clube, 04/11/2026): o mais provável é que
  ninguém tenha conferido. A tela e o texto dizem quantos ficaram de fora.

**Estoque** (`telas/admin-doacoes-estoque.js`, contas em
`dominio/estoque.js`): a 3ª aba de Doações. É o **estoque do clube**, que
não é de integrante nenhum: alimentos, roupas, cobertores, sapatos e o que
mais vier. Desde 19/10/2026 é um **livro de entradas e saídas**, no molde
do Estoque ADM e do Controle financeiro da Caixinha (antes era um retrato
da quantidade de hoje, sem histórico; o clube começou o livro do zero).

- **O saldo nunca é digitado:** é a soma do livro, que o `Code.gs` devolve
  pronto (`dadosEstoqueDoacoes`), na mesma leitura das Doações.
- **Entra** pelo **🟢 Lançar entrada** (item já cadastrado ou novo, com a
  medida **un**, **par** ou **kg** sugerida pelo nome — `sugerirMedida`;
  quantidade, data e "de onde veio") e, **sozinho, pelos eventos**: o item
  "🥫 Alimentos (dos eventos)" existe em toda divisão (e no Regional desde
  04/11/2026), e
  cada vez que as doações de um evento são salvas em "Por evento" o
  `Code.gs` grava no livro só a **diferença** do que o evento já tinha
  posto (`registrarAlimentosDoEvento`). A primeira entrada leva a data do
  evento. Mais kg vira um "acréscimo"; **menos kg, ou o evento removido,
  vira uma linha de correção** (com sinal), que fica no histórico.
- **Sai só pelo 🔴 Lançar saída:** item com saldo (nunca mais do que tem),
  quantidade, data e **pra onde foi** — 🤝 Ação social, 👨‍👩‍👧 Família,
  🏠 Instituição ou 📦 Outro (este pede a descrição) — mais a descrição.
  O destino é o que agrupa a pizza "Para onde foi".
- **Corrigir é anular** (tocar na linha do extrato): a linha fica, riscada,
  e sai do saldo. Uma entrada que já foi usada em saídas não se anula se o
  saldo ficaria negativo. O que veio dos eventos não se anula na mão:
  corrige-se pelas doações do evento.
- **A tela**, no molde do Controle financeiro: botões com os itens no
  topo (as medidas não se somam, então o painel mostra um item por vez;
  o padrão é Alimentos), o saldo atual, Entrou × Saiu com a pizza, as
  barras mês a mês, "De onde veio" (eventos × avulsas) e "Para onde foi",
  todos os itens com o saldo e o extrato do item.
- **O relatório** (📊 Relatório): período de 3, 6 ou 12 meses, tudo, ou de
  um mês a outro; a tabela de todos os itens (início → fim, com entrou,
  correções e saiu — `resumoDaLinha`); o item escolhido com a conta, os
  gráficos e as saídas do período. **As correções ficam numa linha à
  parte**, e não descontadas do "Entrou": início + entrou + correções −
  saiu = fim. Sai em texto pro WhatsApp, PDF e **imagens do mesmo tamanho**
  (`imagensRelatorioEstoque`): o resumo do item com o gráfico Entrou ×
  Saiu × Saldo e a pizza "Para onde foi", a tabela de todos os itens e as
  saídas detalhadas. Nenhum nome de integrante. A 🖼️ imagem do estoque
  (o saldo de hoje de cada item) continua.
- Na planilha: `EstoqueDoacoesItens` (os itens, com a medida) e
  `EstoqueDoacoesMov` (o livro). A aba antiga `EstoqueDoacoes` pode ser
  apagada: nada a lê.
- O Remover de integrante apaga as doações dele, mas não mexe no livro:
  é cadastro feito errado, que não deveria ter doação.

**Caixinha** (`telas/admin-caixinha.js`, contas em `dominio/caixinha.js`).
Três abas: Mês a mês, Rank e Controle financeiro. Desde 18/10/2026 guarda
**quanto** cada um pagou, e não só se pagou (antes disso a decisão era
"sem valores em dinheiro no app"; o clube mudou para poder controlar o
caixa).

- **Mês a mês:** uma grade do mês que vem até um ano atrás. Um mês novo
  começa com a divisão inteira na lista e ninguém marcado; um mês já
  lançado abre com o que foi gravado, e salvar corrige em vez de duplicar.
  Dá para tirar alguém da lista daquele mês ou acrescentar, como no
  "Ajustar" do Insight.
- **O valor de cada um:** o toque no nome (ou no **💵 R$ 30**) marca o
  valor padrão, `VALOR_CAIXINHA_PADRAO` em `js/nucleo/config.js` (o
  `Code.gs` tem o mesmo número). Quem pagou outro valor escreve na caixa
  ao lado. Digitar ali **não redesenha a tela**, senão o teclado do
  celular fecharia a cada número: `atualizarValorCaixinha` acerta só o selo
  da linha e o total do mês. Valor que não é valor ("3o", R$ 50 mil) é
  avisado ao salvar, em vez de virar zero calado.
- **Os meses lançados antes do valor** só têm "Pagou: Sim/Não". Um "Sim"
  sem valor vale R$ 30 (decisão do clube); corrigir uma exceção é reabrir
  o mês. A aba `Caixinha` ganhou a coluna **Valor** no fim e continua
  gravando o "Pagou", então nada que já lia a aba mudou.
- **A lista de cada mês fica congelada** na planilha. É isso que impede
  quem entrou no clube depois de aparecer devendo mês antigo: ele não está
  na lista daquele mês.
- **Rank:** % de meses pagos por integrante, os meses que cada um deve,
  quantos pagaram em cada mês (barras), o % da divisão e quanto cada um
  pagou no período (e o total arrecadado).
- **Relatório de cada mês:** cada mês lançado tem 🖼️ Relatório em imagem e
  📋 Relatório pro WhatsApp. Os dois mostram a pizza (ou o "X de Y") e os
  nomes dos dois lados: ✅ quem pagou e ❌ quem não pagou, os emojis da
  confirmação de presença. Saem do mesmo `relatorioMesCaixinha`, então
  nunca discordam. A imagem cresce para baixo quando a lista não cabe.
  Esse é o **relatório de pagamentos**, e de propósito não leva quanto cada
  um pagou: o de dinheiro é o de controle, abaixo.

**Controle financeiro** (`telas/admin-caixinha-financeiro.js`, contas em
`dominio/caixinha-financeiro.js`). O caixa da divisão: o saldo de hoje, o
que entrou, o que saiu e com o que se gastou, no lugar da planilha de
controle que a Barra mantinha à mão.

- **As mensalidades não são lançadas de novo.** Elas entram no caixa
  direto do Mês a mês, uma entrada por mês. Cada real tem um lugar só, e
  corrigir um pagamento é corrigir o mês.
- **Lançamentos:** 🔴 saída (data, uma das categorias de
  `CATEGORIAS_SAIDA_CAIXINHA`, descrição e valor; no Regional sem a
  "Contribuição Caixinha Regional", que é saída das divisões —
  `categoriasSaidaCaixinha`) e 🟢 entrada avulsa
  (doação extra, rifa… numa categoria só, "Outras entradas"). Data em
  branco é hoje, e nunca no futuro. Tocar num lançamento do extrato abre a
  correção, com o excluir.
- **O saldo inicial é o ponto de partida, informado uma vez e travado**
  (decisão do clube, 18/10/2026). Enquanto não existe, um card no topo do
  painel pergunta "quanto tem na caixinha agora?", com uma confirmação
  ("depois trava") antes de gravar. Ele guarda o **dia** em que foi
  definido, e o mês desse dia já está dentro do valor: quem já pagou a
  caixinha daquele mês, o dinheiro já está no caixa. Por isso, para nada
  contar duas vezes, as **mensalidades contam do mês seguinte** e as
  **entradas e saídas do próprio dia** do saldo em diante (até 19/10/2026
  era do dia seguinte; mudou para o gasto lançado logo depois de informar
  o saldo contar) (`corteDoSaldo`, em
  `dominio/caixinha-financeiro.js`). Quem pagar a caixinha daquele mês
  depois entra como entrada avulsa. O que fica de fora fica de fora da
  conta, e a tela diz quanto ficou. Sem saldo inicial, o caixa conta do
  zero.
- **A trava é na planilha também:** o `Code.gs` recusa um segundo saldo
  inicial. Corrigir é só com o **PIN do Regional**, digitado no próprio
  formulário de correção (o da divisão não destrava, e entrar na Barra com
  a chave-mestra não basta, de propósito). A correção muda só o valor; o
  dia continua o mesmo. Saldo salvo antes da trava tem só o mês e vale do
  jeito antigo, "no começo daquele mês", com o mês inteiro contando.
- **Relatório de controle:** período de 3, 6 ou 12 meses, tudo, ou **de
  um mês a outro**, nos seletores De/Até (o "📊 Controle financeiro do
  mês" de cada mês lançado abre direto num mês só). O período é por mês, e
  não por dia, porque a mensalidade é mensal. Saldo no início, + mensalidades, + outras entradas, − saídas por
  categoria (cada lançamento embaixo da sua) e saldo final. Sai em texto
  pro WhatsApp, imagem pro grupo e PDF (a impressão do navegador), todos
  de `controleCaixinha`, então nunca discordam.
- **O relatório em imagem** (`imagensRelatorioCaixinha`, em `ui/imagem.js`)
  tem botão à vista no painel da aba, e são **várias imagens do mesmo
  tamanho**, não uma que cresce (imagem comprida o WhatsApp encolhe até
  ninguém ler). A 1ª é o resumo: saldo no início → no fim, entrou e saiu,
  o gráfico **Entrou × Saiu × Saldo** (barras do mês embaixo, a linha do
  saldo em escala própria na faixa de cima, pra um não cobrir o outro) e a
  pizza "Com o que gastamos" (passando de 6 categorias, as menores viram
  "Outras"). As seguintes detalham **só as saídas**, mês a mês, com dia,
  categoria, descrição e valor; as entradas ficam nos totais (decisão do
  clube). Mês que não cabe continua na página seguinte com "(continua)". A
  prévia mostra todas e compartilha ou baixa as várias de uma vez.
- **Pro grupo vão as despesas e o saldo** (decisão do clube, 18/10/2026),
  mas nunca nome de integrante: isso é do relatório de pagamentos.
- Tudo vem na mesma leitura da Caixinha (`lerCaixinha` devolve os meses,
  o saldo inicial e os lançamentos), e grava pelas ações
  `caixinhaLancamentoSalvar` e `caixinhaLancamentoRemover`, atrás do PIN e
  conferidas contra a divisão da linha gravada: a Barra não corrige um
  lançamento do Oeste dizendo que ele é da Barra.

Regras que valem para as duas:

- **Ler também pede PIN**, ao contrário do Insight: quem deve a caixinha
  não é coisa para qualquer um com a URL ver. E o `Code.gs` confere o PIN
  de novo contra a **divisão dos dados** (`podeNaDivisao`), não só contra a
  de entrada. Assim quem entrou pela Barra não lê nem grava o Oeste, e o
  PIN do Regional continua abrindo tudo. A divisão vai no parâmetro
  `divisao`, e não em `escopo`, porque o `api()` sobrescreve `escopo` com a
  divisão de entrada.
- **As listas mostram os integrantes atuais** da divisão. Quem saiu do
  clube não aparece no rank, mas o que ele doou ou pagou continua somando
  no total da divisão e nos meses. O nome dele fica gravado em cada linha,
  igual em `Presencas`.
- **A imagem pro grupo não leva nome de quem falhou**, a regra de sempre.
  Na de Doações vai o pódio de quem mais levou; na do Rank da Caixinha, só
  os números do grupo. Os nomes de quem não levou ficam no **texto**, que é
  o que serve para cobrar. **A exceção é o relatório de um mês da
  Caixinha**, que mostra quem não pagou também na imagem: decisão do clube,
  em 18/10/2026.
- Os dados são buscados ao **entrar** na seção, não a cada troca de aba:
  "Por evento" e "Rank" são o mesmo dado visto de dois jeitos.
- Remover um evento apaga as doações dele.

## Carteirinha do integrante

Criada em 21/10/2026. Desde 30/10/2026 fica na aba **Carteirinhas** de
Membros (ao lado de Cadastro e Presenças), no Regional e em cada divisão: a
lista dos integrantes, um card por grau na ordem hierárquica, e tocar no
nome abre a carteirinha na própria aba. No Regional a lista é de todas as
divisões: um card por divisão, fechado, e tocar no nome dela abre os
integrantes por grau (`telas/admin-carteirinha.js`; contas
em `dominio/carteirinha.js`). Antes era um botão 🪪 em cada card do cadastro,
que saiu.

- **Em cima, a mesma carteirinha do Relatório individual** (as mesmas
  classes `carteirinha*`): a foto no lugar do emblema quando houver, nome,
  grau, cargo, divisão, funções, tempo de clube e a **% total de
  presença**, calculada com `montarRelatorioIndividual` sem período.
- **Embaixo, os dados pessoais:** 🧥 nome de colete (é o nome do cadastro,
  o que o app inteiro usa; muda só no Cadastro), 👤 nome completo,
  telefone (📞 Ligar e 💬 WhatsApp), contato de emergência (nome,
  parentesco e telefone), nascimento com a idade, tipo sanguíneo, 🏥 plano
  de saúde e alergias/condições. Nome completo e plano de saúde entraram em
  30/10/2026, como as duas últimas colunas de `MembrosFicha`. Só o
  organizador preenche, pelo ✏️ Editar dados.
- **A foto** é reduzida no próprio celular para um quadrado de 320 px em
  JPEG, abaixando a qualidade até caber nos 48 mil caracteres de uma
  célula, e vai para a planilha por POST. Não usa Drive nem link público.
- **Dado pessoal fica fora da lista pública.** A aba `MembrosFicha` é
  separada de `Membros` (que o `dados` entrega a qualquer um) e só se lê
  com o PIN conferido contra a divisão atual do integrante
  (`integranteDaDivisao`, no `Code.gs`). Até 30/10/2026 nada saía do app;
  desde então, a pedido, a carteirinha aberta tem no topo **🖼️ Imagem**
  (`imagemCarteirinha`, em `ui/imagem.js`), **📄 PDF** (a impressão da
  tela) e **📋 WhatsApp** (`textoCarteirinha`, em `dominio/carteirinha.js`),
  com os dados da ficha junto. **No topo da lista** os mesmos três botões
  exportam várias: o botão liga a seleção (tocar na linha marca; caixa por
  grau e, no Regional, por divisão; "Marcar todos" marca todas as
  divisões juntas), e Exportar busca tudo em duas chamadas
  (`fichasVarias`, protegida, que recusa tudo se um só for de outra
  divisão; e `relatorioIndividualVarios`, para a %). As prontas aparecem
  embaixo de um botão do formato — o toque nele é que gera as imagens,
  imprime ou copia, porque o navegador só deixa copiar logo depois de um
  toque. No 📋 WhatsApp há o **Simplificado**, ao lado do Marcar todos:
  sem a data de ingresso, sem a % e sem o "Nome de colete" repetido
  embaixo (para relatório com os dados do irmão). O Remover, o Desligamento e a
  Transferência para fora da RJ4 apagam a carteirinha (`apagarFicha`).
- **🎂 O aniversário no mural:** com a data de nascimento na carteirinha,
  o mural do organizador avisa de 7 dias antes até o dia
  (`aniversariosProximos`). Cada divisão vê os seus e o Regional vê todos.
  A ação `aniversarios` devolve só nome, grau, divisão e data. Quem nasceu
  em 29/02 faz aniversário em 28/02 nos anos que não são bissextos.

## 🔗 Atualizar cadastro (o irmão completa a própria carteirinha)

Criado em 27/11/2026, a pedido do Social Regional: pedir os dados de cada
irmão e redigitar na carteirinha estava dando trabalho. O link
`insanosrj4.github.io/Atualizar-cadastro` (`cadastro.html` + `js/cadastro.js`,
desenho em `js/telas/cadastro.js`, regras em `js/dominio/cadastro-link.js`)
abre com os 7 cards das divisões (ordem oficial, com "✅ X de Y completos");
tocar na divisão mostra os irmãos por grau, como em Membros, cada um com
"✅ completo" ou "📝 faltam N"; tocar no nome abre um formulário só com o que
está **em branco**: nome completo, telefone, nascimento, data de entrada no
clube, contato de emergência (nome, parentesco, telefone), tipo sanguíneo,
plano de saúde e alergia/condição (Sim/Não → "Qual?", como na ficha do
pretendente; a planilha junta as duas no campo único da carteirinha). Sem
foto (decisão do clube).

- **É uma página à parte**, irmã da ficha e da Mesa: não pede PIN e não leva
  a lugar nenhum do app.
- **Ninguém lê nada pelo link.** `cadastroLista` (pública) devolve nome,
  grau, cargo, divisão e QUAIS campos faltam - nunca o valor de um campo. O
  que já está na carteirinha aparece só como "✅ já informado".
- **Só se grava campo vazio** (`cadastroCompletar`, pública, no Code.gs):
  o que já estava fica, inclusive a foto e a data de ingresso. Corrigir é com
  o organizador, no ✏️ Editar dados. A data de entrada vai pro cadastro de
  Membros (coluna Entrada) e não conta como entrada no livro de Entrada/Saída.
- **Liga/desliga**: card 🔗 no topo da aba Carteirinhas, **só no Regional**
  (`cadastroLinkSalvar`, protegida e só do Regional; a chave é a propriedade
  `CADASTRO_LINK_ABERTO` do script). Nasce fechado. Fechado, a página diz
  "Prazo encerrado" e nada grava; o card mostra quantos já completaram
  quando está aberto.
- No 📜 Registro: "Carteirinha pelo link", com o irmão e **quais** campos
  entraram, nunca o valor. Campo-isca e freio de 400 envios por dia, como na
  ficha.
- Code.gs `2026-11-27-atualizar-cadastro`. Testes: bloco "link
  Atualizar-cadastro" no `planilha.mjs` e no `regras.mjs`, telas `cadastro /`
  e `carteirinhas / regional: link` no `telas.mjs`.

## Ficha de Admissão (o link do pretendente)

Criada em 14/11/2026 para tirar do WhatsApp (e do PDF editável) a ficha de
quem quer entrar no clube. Em três etapas: **1)** o link e a gravação;
**2)** o card **📝 Pretendentes** (abaixo); **3)** (25/11/2026) o
**✅ Aprovado** e o **❌ Desistiu** (abaixo).

- **Uma página à parte**, `ficha.html` + `js/ficha.js`, irmã do `index.html`:
  só a ficha, sem calendário, rank nem menu. **Um link por divisão**:
  `ficha.html?divisao=curicica` (as 7 chaves de `ESCOPOS`, inclusive
  `regional`). Sem divisão válida, a página diz que o link está incompleto.
- **As regras moram em `dominio/admissao.js`**: as 7 partes do PDF, mais a **6. Saúde** (25/11/2026, abaixo)
  (`PARTES_FICHA`), as máscaras (CPF, CEP, telefone), o `cpfValido`, o
  `conferirFicha` e o `fichaParaEnvio`. Ajustada pro celular: o "Sim ou Não",
  os tamanhos, o material, a forma de pagamento e a origem viraram botões;
  "Em quantas vezes?" só aparece no Parcelado e "Quem te indicou ao clube (seu
  futuro padrinho)" só no
  Indicado (`soSe`). **Tudo o que estava no PDF é obrigatório** (decisão do
  clube). O complemento e o telefone residencial têm a caixinha **"Não tem" /
  "Não tenho"** (`sem`): marcada, o campo fica riscado e o texto vai assim
  pra planilha (o Code.gs aceita o "Não tenho" no lugar do número). Camisa: P a XGG; **colete: P, M, G, GG e G3
  a G8**. Parcelado: **até 10x, com juros da operadora** (o aviso aparece no
  botão e no campo).
- **Desenhada uma vez só**, ao contrário do app: é formulário, e redesenhar
  fecharia o teclado. Botões e máscaras mexem direto no elemento.
- **O CEP preenche o endereço** pelo ViaCEP (grátis, só recebe o CEP). Só
  preenche o que está vazio ou o que ele mesmo preencheu; se falhar, digita-se
  à mão.
- **A gravação é pública**, a única além da presença: `admissaoEnviar`, fora
  de `ACOES_PROTEGIDAS` de propósito (o pretendente não tem PIN). Por isso o
  `receberFichaAdmissao` (`Code.gs`) confere tudo de novo, remonta CPF, CEP e
  telefones só com os dígitos, recusa **CPF repetido** (em vez de trocar a
  ficha: senão quem tivesse o link e o CPF de alguém sobrescreveria), para em
  **40 fichas por dia** e tem um **campo-isca** escondido que robô preenche
  (aí finge que recebeu e não grava). As listas de opções estão escritas nos
  dois lados; o `regras.mjs` confere que batem.
- **O pretendente só envia.** Não há leitura pública da ficha, nem da dele;
  corrigir é com o ADM. As observações do fim do PDF (grupos do WhatsApp,
  site 18mc, boleto de R$ 100 e mensalidade de R$ 75, assinadas "Regional
  RJ4") aparecem no fim da ficha, antes do Enviar, e de novo depois de
  enviar (`htmlObservacoes`).
- Na planilha: a aba `Pretendentes`, uma linha por ficha, com a divisão do
  link e a situação `Em análise` (até 25/11/2026 era `Novo`). É o dado mais sensível da planilha (CPF, RG,
  endereço): fica fora de `Membros`, e a leitura (Etapa 2) vai pedir PIN.
  **Precisa do Code.gs na versão `2026-11-14-ficha-admissao`.**

**📝 Pretendentes** (Etapa 2, 14/11/2026), na área ADM das 7 divisões
(`telas/admin-pretendentes.js`; texto e ordem em `dominio/admissao.js`):

- **🔗 Link da ficha** no topo, com o 📋 Copiar: na divisão, o dela; no
  Regional, os 7 (o endereço sai do próprio app, `linkDaFicha`).
- **A lista**: o mais recente em cima, os aprovados dobrados no fim
  (`ordenarPretendentes`). No Regional, um bloco por divisão na ordem
  oficial, com "— nenhuma ficha" nas vazias.
- **Tocar abre a ficha** inteira, nas 8 partes, com 📞 Ligar e 💬 WhatsApp
  pro celular dele e o 📊 Gerar relatório com
  📋 WhatsApp e 📄 PDF: o mesmo texto (`textoFichaAdmissao`), pra passar os
  dados pro sistema do clube.
- **Ler e mudar pedem PIN** (`pretendentes` e `pretendenteSituacao` em
  `ACOES_PROTEGIDAS`), conferido contra a divisão do link: a Barra não lê nem
  mexe na ficha da Curicica, e o Regional vê todas. As situações são
  Em análise e Aprovado (`SITUACOES_PRETENDENTE`, nos dois lados); o
  `pretendenteSituacao` ficou só pra um app antigo aberto num celular.
- Busca as fichas ao entrar na seção (`carregarPretendentes`).
- **✏️ Editar ficha** (25/11/2026): na ficha aberta, corrige o que o
  pretendente avisou que errou. O formulário tem os mesmos campos e a mesma
  conferência da ficha do link (`conferirFicha`); digitar não redesenha a
  tela (`atualizarCampoPretendente`), e os botões de escolha redesenham, pra
  aparecer ou sumir o "Qual?". No Code.gs, `editarPretendente` usa a mesma
  conferência de quem envia (`camposDaFicha`, separada do
  `receberFichaAdmissao`), com o PIN da divisão do link, e recusa o CPF de
  outra ficha. O ID, a divisão, a situação, o "Enviado em" e o ID Membro ficam
  como estavam. Numa ficha já aprovada, muda só a ficha guardada (o cadastro
  e a carteirinha se corrigem em Membros). No Registro, "Pretendente: ficha
  corrigida", só com o nome. **Precisa do Code.gs na versão
  `2026-11-25-editar-ficha`.**

**✅ Aprovado e ❌ Desistiu** (Etapa 3, 25/11/2026), na ficha aberta.
Também na página da Mesa (abaixo). Os dois abrem uma confirmação na própria ficha,
dizendo o que vai acontecer.

- **✅ Aprovado** (`aprovarPretendente`, no `Code.gs`, numa ida só): o irmão
  entra em Membros com o **nome no colete**, grau **X**, a divisão do link e
  a data de ingresso **de hoje** (pelo `salvarMembro`, que já anota a
  Entrada no livro). A carteirinha (`MembrosFicha`) nasce com nome completo,
  celular, nascimento e contato de emergência. Cadastro novo não entra nos
  eventos já abertos, igual ao Cadastro. Se já existe irmão com o mesmo
  nome, a confirmação avisa (`irmaosComMesmoNome`), sem impedir.
- **Ficha vinda pelo link do Regional:** a confirmação pede a divisão, em
  botões (o Regional é grau V; o novo entra como X numa divisão). O
  `Code.gs` recusa sem divisão ou com o Regional.
- **A ficha não é apagada** (decisão do clube, 25/11/2026: o sistema oficial
  usa esses dados). Vira `Aprovado`, com o ID do irmão na coluna
  **ID Membro** (a última de `Pretendentes`, acrescentada sozinha), e fica
  dobrada no fim da lista ("✅ N aprovados ▸"). Não volta pra Em análise à mão
  nem sai pelo Desistiu.
- **📝 Ficha de cadastro**, na carteirinha do irmão (Membros › Carteirinhas):
  um botão que busca e mostra a ficha inteira, com 📋 WhatsApp e 📄 PDF
  próprios. Fica fora da Imagem, do PDF e do WhatsApp da carteirinha. Lê
  pela ação `fichaCadastro`, com o PIN conferido contra a divisão **atual**
  do irmão (como a carteirinha). Quem entrou antes da ficha não tem.
- **❌ Desistiu** (`removerPretendente`): apaga a linha inteira. O CPF pode
  mandar a ficha de novo.
- **Remover o irmão** (cadastro feito errado, inclusive um Aprovado tocado sem
  querer) devolve a ficha pra **Em análise**, sem o ID (`devolverPretendente`).
  **Desligamento e transferência pra fora da RJ4** apagam a ficha junto com a
  carteirinha (`apagarFicha`).
- No 📜 Registro entram "Pretendente aprovado" e "Pretendente desistiu", com o
  nome no colete, nunca o CPF.
- **6. Saúde** (25/11/2026, pedido do clube): tipo sanguíneo (os 8, sem
  "Não sei": o integrante tem de informar), "Possui convênio?", "Tem alguma alergia?" e "Tem alguma
  condição de saúde?" — as três em Sim/Não, com o "Qual?" aparecendo só no
  Sim. Alergia e condição são perguntas separadas. Tudo obrigatório. Foto
  ficou de fora, por enquanto. Na planilha, são as 7 colunas depois do
  ID Membro (`ADMISSAO_CHAVES_SAUDE`). A página da ficha aberta antes do app
  novo, que não manda nenhum desses campos, ainda grava (com a saúde em
  branco); quem manda um tem de mandar todos.
- **O Aprovado leva a saúde pra carteirinha** (`saudeDaFicha`): o tipo,
  o convênio no Plano de saúde ("Não tem" no
  Não) e alergia e condição juntas no campo "Alergias e condições"
  ("Alergia: Dipirona · Condição: Diabetes"; "Nenhuma" se as duas forem
  Não). Ficha de antes da parte 6 deixa esses campos em branco.
- **Precisa do Code.gs na versão `2026-11-25-admissao-aprovado`, publicado
  antes do app.**
- **CNH** (30/11/2026, pedido do Social Regional): na tela, na parte
  **1. Identificação**, logo depois de Profissão: "Número da CNH" (texto
  livre, até 20) com a caixinha **"Não tenho CNH"**, e "Categoria da CNH" em
  botões (A, B, AB, C, D, E, AC, AD, AE). Marcar "Não tenho CNH" esconde a
  categoria (`naoSe`, em `campoVisivel`: o contrário do `soSe`). Na planilha
  são as 2 **últimas** colunas (`CNH Numero`, `CNH Categoria`, depois da
  saúde; `ADMISSAO_CHAVES_CNH`), pra as fichas já gravadas não se
  desalinharem. Ficha de antes fica com elas em branco; o ✏️ Editar de um app
  antigo (que não manda a CNH) mantém a que estava. Não vai pra carteirinha:
  fica só na ficha (📝 Ficha de cadastro), como CPF e RG. **Precisa do Code.gs
  `2026-11-30-cnh-ficha` publicado antes do app.**

## 📲 A ficha vai pro WhatsApp do ADM (10/12/2026)

Pedido do Social Regional: o pretendente termina a ficha e o ADM da divisão
já recebe tudo no WhatsApp, no mesmo texto do 📋 WhatsApp do card
Pretendentes, sem ninguém copiar e colar.

- **Quem manda é o celular do pretendente**, pelo link do WhatsApp
  (`wa.me`), e não um serviço de fora: nada pago, nada de API da Meta, e
  CPF, saúde e endereço não passam por empresa nenhuma. A API oficial (chip
  próprio, conta empresarial, pago por mensagem) e os serviços não oficiais
  (risco de bloqueio, dado sensível em servidor de terceiro) foram vistos e
  deixados de lado.
- **Um toque só:** o "Enviar ficha" grava e, com a planilha confirmando,
  já abre o WhatsApp na conversa com o ADM, com a ficha escrita
  (`mensagemFichaWhatsApp` = "Fala, *Nome*! Acabei de preencher..." + o
  `textoFichaAdmissao`; `linkFichaWhatsApp`, em `dominio/admissao.js`). O
  WhatsApp só abre **depois** de gravada: o ADM nunca recebe ficha que não
  está no app. Celular que não deixa abrir outro app sozinho (às vezes o
  iPhone) fica com o botão "📲 O WhatsApp não abriu? Toque aqui" na tela de
  recebida. A tela de recebida fica guardada na aba (`sessionStorage`), pra
  quem volta do WhatsApp não ver a ficha em branco; "📝 Preencher outra
  ficha" limpa.
- **Quem recebe** se cadastra no card 📝 Pretendentes, embaixo de cada link:
  **📲 Recebe no WhatsApp: Nome · telefone** com ✏️ Trocar, ou o aviso
  "⚠️ Ninguém recebe no WhatsApp" com ➕ Cadastrar. Nome e telefone, **um
  por link** (as 6 divisões e o Regional; decisão do Social Regional). O
  Regional mexe nos 7; a divisão, só no dela. Telefone vazio (🗑️ Tirar o
  número) volta a ficha a chegar só no app. Sem número, a ficha funciona
  como antes.
- **O número não fica à vista na página da ficha:** só volta, junto com o
  "recebido" (`receberFichaAdmissao`), pra quem acabou de mandar uma ficha
  que passou em tudo. O campo-isca (robô) não recebe.
- Code.gs: aba `FichaWhatsApp` (Divisao, Nome, Telefone, Atualizado em),
  ações `fichaWhatsApp` e `fichaWhatsAppSalvar`, protegidas pelo PIN da
  divisão (`podeNaDivisao`). No 📜 Registro, "WhatsApp da ficha", com o nome
  de quem recebe e **nunca o telefone**. Code.gs antigo: o card avisa que
  não deu pra ver quem recebe, e a ficha chega só no app.
- **Precisa do Code.gs `2026-12-10-ficha-whatsapp` publicado antes do app.**

## 🗂️ A página da Mesa (os pretendentes fora do app)

Criada em 25/11/2026, a pedido do Social Regional: um link pros integrantes
de mesa de cada divisão verem as fichas de admissão e lançarem os dados no
sistema oficial do M.C., **sem entrar no app**. `mesa.html` + `js/mesa.js`
(estado, toques e idas à planilha), com o desenho em `js/telas/mesa.js`
(`htmlMesa`, que o `telas.mjs` desenha). Irmã da `ficha.html`: sem menu,
calendário nem rank.

- **Um link só, aberto:** abre com os 7 cards na ordem oficial, cada um com
  quantas fichas esperam (`pretendentesContagem`, pública: só números).
- **Tocar num card pede o PIN daquela divisão, o mesmo do Modo organizador**
  (decisão do Social Regional, depois de ver as alternativas: página sem
  senha, código no link ou senha só da mesa). O do Regional abre qualquer
  card. Quem sabe o PIN também entra no Modo organizador — é o mesmo. O PIN
  fica só na memória da página: "Sair" e recarregar pedem de novo.
- **A lista:** só as fichas 🔎 Em análise (`pretendentesDaMesa`); os
  aprovados não aparecem (ficam na carteirinha, no app). O card do Regional
  mostra as das 7, em blocos. Cada linha tem o ✅ Aprovar ao lado, que abre a
  ficha já com a confirmação.
- **A ficha:** os dados, **cada campo com um 📋 que copia só ele** (data em
  dd/mm/aaaa, "Não" com acento), 📋 Copiar ficha inteira e 📄 PDF, mais o
  **✅ Aprovar** e o **❌ Desistiu**, com a mesma confirmação do app
  (divisão escolhida na ficha do link do Regional; aviso de nome repetido,
  com o cadastro público da ação `dados`).
- **Usa as mesmas ações do card 📝 Pretendentes** (`pretendentes`,
  `pretendenteAprovar`, `pretendenteRemover`), com o PIN conferido contra a
  divisão da ficha no Code.gs. Vão com `origem: 'mesa'`, e o 📜 Registro
  escreve "pela Mesa" (`pelaMesa`).
- **Junto, o "🆕 Novo" saiu:** toda ficha já entra 🔎 Em análise
  (`receberFichaAdmissao`); a antiga com "Novo" é lida como Em análise
  (`pretendenteDaLinha`). No app, o botão "Marcar Em análise" saiu, e o card
  📝 Pretendentes ganhou o **🗂️ Link da Mesa**, com o 📋 Copiar.
- **Precisa do Code.gs na versão `2026-11-25-mesa`.**

## Ações Sociais (o planejador de cada divisão)

Card **🤝 Ações Sociais** na área Social, criado em 21/10/2026, nas 7
divisões, **cada uma com o seu**: o PIN é conferido contra a divisão dos
dados, e para corrigir ou apagar vale a divisão da linha gravada
(`linhaDaDivisao`, no `Code.gs`). **É só um planejador:** não mexe em
evento, presença, percentual nem obrigatoriedade. A única ponte é o
**🏍️ Criar evento**, que só age quando a pessoa toca nele e confirma.
Telas em `telas/admin-acoes-sociais.js`; regras e textos em
`dominio/acoes-sociais.js`.

- **Agenda do ano** (‹ ano ›): os 12 meses. Cada mês aceita várias
  ideias, uma embaixo da outra: as que estão em 💡 Ideia são **opções**,
  com o botão **Escolher** ao lado; escolher passa para 📅 Planejada e a
  ação sobe para o topo do mês, e as outras continuam ali para trocar
  (`ehEscolhida`). Cada ação tem data, horário, local, observação e a
  situação (💡 Ideia, 📅 Planejada, ✅ Confirmada, 🏁 Realizada).
  Cada mês mostra as etiquetas de contexto (frio, calor, férias, viagens,
  datas comemorativas), com a legenda do porquê
  (`CONTEXTO_DOS_MESES`/`LEGENDA_CONTEXTO`, do rascunho do Social). No
  topo fica o quadro da rotina do Social (só lembrete) e o resumo do ano;
  o 📊 Gerar relatório tem WhatsApp, PDF e Imagem (a grade dos 12 meses,
  `imagemAgendaAcoesSociais`). Em cada ação, o **📣
  Convocação** copia um texto de divulgação próprio (não é a chamada
  oficial de 8 quadros) e o **🏍️ Criar evento** cria "Ação Social - …"
  com os integrantes ativos convocados; o mês guarda o ID do evento e
  passa a mostrar "Já virou evento".
- **Banco de ideias:** emoji, nome, descrição e "o que precisa". O mês
  guarda uma cópia do nome e do emoji da ação: apagar a ideia não apaga o
  que já foi planejado, e renomear atualiza os meses que a usam.
- **Textos prontos:** título e texto (com a assinatura), para copiar.
- **O rascunho do Social da Barra** (`dominio/acoes-sociais-rascunho.js`:
  a agenda de 2027, 28 ideias e 3 textos) entra pelo card **📥 Começar com
  o rascunho**, que só aparece na Barra com o planejador vazio. Vai numa
  ida só (`acoesSociaisImportar`, por POST), e o `Code.gs` recusa se a
  divisão já tiver qualquer coisa, para nunca duplicar.
- Na planilha: `AcoesSociaisIdeias`, `AcoesSociaisAgenda` (o mês como
  texto `yyyy-mm`) e `AcoesSociaisTextos`. Nascem sozinhas.

## Painel Social (o acompanhamento do Social Regional)

Card **📅 Painel Social** em Regional → Social, criado em 10/11/2026 para o
Social Regional, que cobra de cada divisão **pelo menos 1 Ação Social por
mês**. Só no Regional, e o primeiro card da área. Tela em
`telas/admin-painel-social.js`; contas e texto em `dominio/painel-social.js`.

- **Lê os eventos** (`state.events`, os de tipo 🤝 Ação Social de todas
  as divisões e do Regional), mais o caderno do Painel e o formulário
  oficial (abaixo). Ao entrar, busca os três de novo, sem tirar a tela do
  lugar, porque as divisões marcam com o app já aberto.
- **Dois degraus:** 📅 marcada (o evento está no calendário) e 🏁 realizada
  (o evento foi encerrado). Mês que passou sem nada é ⭕ não fez; o de hoje
  sem nada, ⚠️ ainda não marcou (vermelho nos últimos 10 dias); o que ainda
  vem fica em branco.
- **A Ação Social do Regional vale para todas as divisões** (decisão do
  Social Regional), a mesma regra das Obrigatoriedades, que agora mora numa
  função só (`valeParaAsDivisoes`, em `dominio/obrigatoriedades.js`). A
  divisão pode fazer a dela também, e aí aparece a dela.
- **A tela**, toda num mês (‹ mês ›, abre no de hoje): o calendário só com
  as Ações Sociais (o nome de quem marcou no dia), a lista delas com o
  degrau (tocar abre o evento), o quadro das 6 divisões na ordem oficial com
  o **📋 Chamado** (`textoChamadoSocial`) e a **grade do ano** (divisão ×
  mês, com os meses cumpridos dos que já fecharam; tocar num mês abre ele).
- **As 4 obrigatórias do Regional** (Etapa 2, 10/11/2026): 🐣 Páscoa
  (domingo calculado), 🧸 Dia das Crianças (12/10), 🩸 Doação de sangue
  (fim de novembro, sem dia fixo — sugere o último sábado; 28/11 em 2026) e
  🎄 Natal (25/12). Cumpre a Ação Social **do escopo Regional** dentro da
  janela (Páscoa: 30 dias antes até 7 depois; as outras: o mês inteiro);
  com mais de uma, vale a que tem o nome da obrigatória, senão a mais perto
  e o painel pede "confira se é esta". Card "Obrigatórias do Regional em
  <ano>" no Painel, dia tracejado no calendário enquanto não tem evento, e
  **aviso no mural do Regional** de 45 dias antes (vermelho nos últimos 15)
  até ter evento marcado — tocar abre o Painel. `obrigatoriasDoAno` /
  `obrigatoriasParaAvisar`, em `dominio/painel-social.js`.
- **Relatório 10 dias** (Etapa 3, 10/11/2026): segunda aba da seção.
  Períodos 1–10, 11–20 e 21–último dia (‹ › anda entre eles; abre no de
  hoje). Por divisão, na ordem oficial, as Ações Sociais do período: o nome
  do evento (é o "tipo" da ação — não há campo próprio), a data e se foi
  🏁 realizada (encerrada) ou 📅 só marcada; as do Regional vêm primeiro,
  com "vale para todas as divisões". 📋 copia o texto pro WhatsApp
  (`relatorioDecendial` / `textoRelatorioDecendial`). Por ora só essas
  informações (pedido do Social Regional).
- **Planejadores** (Etapa 4, 10/11/2026): terceira aba. Lê o planejador
  de Ações Sociais das 6 divisões (o mesmo `acoesSociais` de cada uma — o
  PIN do Regional é chave-mestra, então o `Code.gs` não mudou), as 6 em
  paralelo, uma vez por entrada na seção (🔄 busca de novo). **Só
  leitura.** Usa o mesmo mês do Painel: o que cada divisão planejou pra ele
  (escolhidas primeiro, ideias apagadas, "📌 já virou evento" quando tem
  `eventoId`), e a grade do ano com o ponto mais adiantado de cada mês
  (💡/📅/✅/🏁). `planejadoresDoMes` / `gradePlanejadores`;
  `carregarPlanejadoresDivisoes` em `dados/carregar.js`.
- **➕ Registrar: o caderno do Painel** (07/12/2026, decisão do Social
  Regional: "o Painel é só o meu controle"). O que ele registra no ➕,
  embaixo do calendário, **não é evento**: vai pra aba `PainelSocial` da
  planilha, que só o Painel lê. Por isso não aparece em calendário, tela
  inicial, mural, Doações, Eventos nem Obrigatoriedades, não tem convocado,
  presença nem encerramento, e fica fora de toda conta (rank, Relatórios,
  Relatório individual). A Ação Social que a **divisão** cria no Eventos
  dela continua contando em tudo.
  - **Dois tipos:** 🤝 Ação Social (de qualquer divisão ou do Regional: nome,
    detalhes, data, horário, local, 📅 marcada ou 🏁 já aconteceu) e
    📊 Reunião dos sociais (sempre do Regional: nome, pauta, data, horário e
    local). Data que já passou conta como realizada.
  - **No Painel** (`juntarComCaderno`, `registroComoEvento`, em
    `dominio/painel-social.js`): cada registro vira um "evento" só pra tela,
    e entra no calendário, na lista do mês, no quadro das divisões, na grade
    do ano, nas 4 obrigatórias do Regional e no Relatório 10 dias (a reunião
    à parte, como antes). A Ação Social do Regional no caderno vale pras
    divisões, como valia. **Mesma divisão e mesma data de uma Ação Social do
    app = a mesma ação:** fica o evento da divisão, com "📝 Também no seu
    registro"; só no caderno, "📝 Seu registro". O formulário oficial junta
    por cima, do mesmo jeito.
  - **✏️ Editar e 🗑️ Excluir** em todo registro (só no registro: o evento da
    divisão junto não muda). O Editar troca tudo, até a divisão; o tipo não.
  - **📝 ATA** (só na reunião): botão na linha da reunião, que abre a caixa
    com 💾 Salvar ATA e 📋 WhatsApp (`ataParaWhatsApp`). Só o Social
    Regional lê, aqui no Painel. A ATA saiu da tela do evento.
  - **O aviso das obrigatórias no mural do Regional** também conta com o
    caderno (lido na entrada do menu do Regional), pra não avisar de uma
    obrigatória já registrada.
  - **📦 Trazer pro Painel:** até 07/12/2026 o ➕ criava um evento de verdade
    (com a marca `foraDoRank` e, na reunião, convocados e a ATA na chamada).
    Enquanto houver algum, o Painel mostra o cartão 📦, que traz todos pro
    caderno (com local, detalhes, situação e a ATA; o evento de origem fica
    na coluna "Evento de origem") e apaga os eventos, com as respostas
    (`painelSocialMigrar`; rodar de novo não duplica).
  - Ações `painelSocial`, `painelSocialSalvar`, `painelSocialRemover` e
    `painelSocialMigrar`: só o PIN do Regional, com `escopo=regional` (a
    chave-mestra dentro de uma divisão não abre). No 📜 Registro, "Painel
    Social: registro", sem os detalhes nem a ATA. **Precisa do Code.gs
    `2026-12-07-caderno-social`.**
- **📋 Formulário oficial** (05/12/2026): o clube registra toda Ação
  Social num formulário do Google, que cai numa planilha de todas as
  regionais, aberta pelo link (não é nossa: é dos superiores). O Social
  Regional monta o relatório dele com ela, e pediu que o Painel mostre o
  mesmo que ela.
  - **Code.gs** (`2026-12-05-formulario-social`, seção FORMULARIO OFICIAL):
    `buscarFormularioSocial` pede ao Google só as linhas da "Rio de Janeiro 4"
    (gviz com `where D = ...`, ~30 KB em vez de 11 MB); se as colunas mudarem
    de lugar, baixa a planilha inteira e acha as colunas pelo nome
    (`COLUNAS_FORM_SOCIAL`). Só lê; nunca o e-mail. Fica só o que tem data
    de `FORM_SOCIAL_DESDE` (01/12/2026) em diante.
  - **Divisão** digitada à mão: `DIVISOES_FORM_SOCIAL` reconhece as
    variações ("Oeste RJ 4", "Barra da tijuca", "Ação Regional" = Regional).
    A Leste (saiu da RJ4) e o que não bater ficam de fora, contados.
  - **Data** sem ano ("29/11"): o ano que deixa a ação mais perto do carimbo
    de envio, nunca mais de 31 dias depois dele (`dataDoFormulario`). O
    carimbo vem em dia/mês ou mês/dia (`carimboDoFormulario`); sem carimbo,
    vale hoje.
  - Guarda na aba `FormularioSocial` (reescrita inteira a cada busca). Busca
    no gatilho da madrugada (`buscarFormularioSocialAutomatico`, anota
    "Formulário oficial" no Registro, certo ou errado) e no **🔄 Buscar
    agora** do Painel (`formularioSocialBuscar`). Ler é `formularioSocial`.
    As duas só com o PIN do Regional. Menu da planilha: "Buscar o
    formulário oficial agora" — é ele que pede a autorização de acessar
    endereço de fora (`UrlFetchApp`), uma vez só.
  - **No app** (`juntarComFormulario`, `dominio/painel-social.js`): mesma
    divisão + mesma data = a mesma ação. O evento do app fica, com
    "📋 Também no formulário" e como realizada se a data já chegou. O que só
    está no formulário vira uma ação `form-…` ("📋 Do formulário · Social"),
    que não abre evento e não vale pelas divisões (mesmo do Regional). A
    Ação Social do app já feita, de 01/12 em diante, sem formulário ganha
    "⚠️ Sem formulário enviado".
  - Usado **só no Painel Social**: calendário, lista do mês, quadro das
    divisões, grade do ano e Relatório 10 dias (`eventosDoPainel()`). As
    obrigatórias do Regional, as reuniões e os planejadores seguem só com
    o app. Nada vai pro rank, Relatórios, Obrigatoriedades ou mural.
  - Cartão "📋 Formulário oficial" no topo do Painel e do Relatório 10 dias:
    quantas ações, quando foi a última busca, 🔄 Buscar agora e o erro.
## Funções especiais (Batedores e Caveiras)

Card **🛡️ Funções especiais** em Regional → Operacional, criado em
28/10/2026. Abre dois cards, **🛡️ Batedores** e **💀 Caveiras**, e cada um
tem quatro abas: **Eventos** (criar e marcar a presença), **Encerrados** (o
relatório de cada evento), **Estatísticas** e **Individuais**. Tela em
`telas/admin-funcoes-especiais.js`; contas e textos em
`dominio/funcoes-especiais.js`. Os três cards têm arte própria
(`IMG_SECOES['funcoes-especiais']` e `IMG_FUNCOES_ESPECIAIS`, em
`nucleo/imagens.js`); a do Caveira vem com fundo transparente e é mais
alta que as outras. Quantos têm cada função sai numa linha embaixo do card.

- **Totalmente à parte do resto do app** (decisão do clube). Os eventos
  ficam em abas próprias da planilha (`FuncoesEventos` e
  `FuncoesPresencas`) e no state em `funcoesDados`, **nunca** em
  `state.events`. Por isso não aparecem no calendário, na tela inicial, no
  mural, nas obrigatoriedades, nos ranks, no % do clube nem no Relatório
  individual, e o encerramento automático de madrugada não os toca. Nenhum
  dos mais de 40 lugares que leem `state.events` precisou de filtro.
- **Evento de Batedor só tem Batedor, e de Caveira só Caveira:** a lista
  nasce com quem tem a função no cadastro de Membros (afastados de fora),
  por divisão na ordem oficial, e dá para desmarcar alguém. O `Code.gs`
  confere de novo e recusa quem não tem a função
  (`ajustarChamadosDaFuncao`). Quem já está num evento e perdeu a função
  depois continua nele. O **🪖 Caveira Suplente** (28/10/2026) é uma função
  do cadastro como as outras, com selo próprio, e é chamado também para os
  eventos de Caveira (`tambem`, em `FUNCOES_ESPECIAIS` do domínio, e
  `FUNCOES_QUE_ENTRAM`, no `Code.gs`: as duas listas andam juntas).
- **O evento é só nome, data, horário e endereço** — sem tipo (Pub, Ação,
  Reunião) e sem chamada.
- **O organizador marca a presença** (como no Insight; não há link
  público), com os status do clube: ✅ Presente (o Confirmado), ❌ Família,
  ❌ Trabalho, ❌ Justificada e ⭕ Não justificada. **Nos Caveiras é só
  ✅ Presente e ❌ Faltou** (29/10/2026, sem justificativa; `marcaveis`, em
  `FUNCOES_ESPECIAIS`): o Faltou grava como Não justificada, a mesma do
  encerramento, e por isso nem o `Code.gs` nem o % mudaram. Os relatórios
  dos Caveiras também não separam mais: texto, tela, rosca e imagem dizem
  "❌ Faltaram", e uma Família/Trabalho/Justificada marcada antes da regra
  soma na falta (`soFalta`/`statusDaConta`; a `chave` da função vai em
  `contagemEvento` e `estatisticasFuncao`). **O grau V fica de fora de
  tudo dos Caveiras** (29/10/2026), mesmo com a função no cadastro: não é
  chamado, some dos eventos já gravados (pelo grau de hoje no cadastro),
  das estatísticas, das individuais, da lista do Relatório Caveiras e da
  escolha do Caveira 01 (`semGraus`, `foraDaFuncao`, `eventosDaFuncao`).
  O cabeçalho do Relatório, com o Diretor Regional e o Operacional, continua.
  É só no app: a planilha guarda as linhas antigas, e o Editar do evento as
  tira. Nos Batedores o grau V continua. A marcação fica na tela
  até o 💾 Salvar marcação, e trocar de evento ou de aba pergunta antes de
  perder.
- **Encerrar é sempre manual.** Quem ficou sem marcação vira ⭕ Não
  justificada, a mesma regra do clube; a planilha marca essas linhas
  ("Pelo Encerramento"), e o **Reabrir devolve só elas** para sem
  marcação. A falta marcada à mão continua.
- **Saídas:** cada evento tem o 📊 Gerar relatório (📋 WhatsApp, 📄 PDF e
  🖼️ Imagem, a mesma do resultado de evento, com "🛡️ Batedores" no lugar
  da divisão). As Estatísticas contam só os encerrados, no período de 3,
  6 ou 12 meses, tudo ou de uma data a outra: o % geral com a rosca e
  mês a mês, com o relatório total (WhatsApp, PDF e imagem), e embaixo
  **cada evento** com a própria rosca e o próprio 📊 Gerar relatório (o
  mesmo da aba Encerrados; o PDF sai só com ele). O "por divisão" saiu em
  28/10/2026. A aba **Individuais** (mesmo período) tem cada integrante,
  com pódio, e o relatório dela: o texto leva a lista e as faltas não
  justificadas, que é o que se cobra; a imagem leva só o pódio, nunca o
  nome de quem faltou. O relatório total não leva integrante nenhum
  (`textoEstatisticasFuncao` × `textoIndividuaisFuncao`).
- **Relatório Caveiras** (28/10/2026): uma 5ª aba, **Relatório**, que só
  existe nos Caveiras (`soNaFuncao`, em `telas/admin.js`). Monta o texto no
  formato que o clube já usava no grupo (`relatorioCaveiras` /
  `textoRelatorioCaveiras`): o cabeçalho com o Diretor Regional e o
  Operacional do cadastro (uma vez só - o modelo do clube repetia, e o
  clube pediu pra tirar), a legenda, os 💀 titulares e os 🪖 suplentes
  (completados até 10 linhas cada), cada um com um emoji por evento
  encerrado do período, do mais antigo pro mais novo — ✅ presente, ❌
  qualquer falta, ➖ não estava no evento — e o % dele (o ➖ não conta).
  Embaixo, a Avaliação (os meses do período), os eventos na ordem dos
  emojis, os "Patchs caveiras em uso" (digitados na hora, não gravados),
  as Virtudes e o I.S.S.I. Sai em WhatsApp e PDF. Desde 29/10/2026 tem
  uma **Observação** opcional, também digitada na hora e não gravada: com
  texto, sai num bloco "Observação:" logo abaixo dos Patchs; em branco, o
  bloco nem aparece. Entram os que têm a
  função hoje, afastados inclusive; Caveira e Suplente ao mesmo tempo
  conta só como titular. O **💀 Caveira 01** é escolhido na própria aba
  e fica gravado na aba `FuncoesConfig` (chave `caveira01`, ação
  `funcaoConfigSalvar`, que recusa quem não é titular); o resto da lista
  segue a hierarquia.
- **Só o Regional:** as ações (`funcoesEspeciais`, `funcaoEventoSalvar`,
  `funcaoEventoStatus`, `funcaoEventoRemover`, `funcaoPresencasSalvar`, `funcaoConfigSalvar`)
  pedem o PIN do Regional e também `escopo=regional`, como o Estoque ADM —
  a chave-mestra digitada dentro de uma divisão não abre.
- **Quem sai sai junto:** afastamento, desligamento e transferência para
  fora da RJ4 tiram o integrante dos eventos de função **abertos**; o
  histórico dos encerrados fica. O Remover apaga dele tudo, inclusive aqui.

## Estoque ADM do Regional

O card **Estoque ADM** aparece somente em Regional → ADM. A seção tem três
abas: **Movimentar**, **Estoque** e **Relatório**. Movimentar abre com dois
cards lado a lado, Entrada e Saída, e mostra apenas o formulário escolhido.

- Entrada recebe material, quantidade, data e observação opcional. Um nome
  já cadastrado é reconhecido mesmo com diferença de acento ou maiúscula.
- Saída exige um material com saldo, quantidade, data e destino: uma divisão
  ou um integrante. O nome do destino fica congelado no histórico.
- O saldo não é editável. Ele é sempre a soma das entradas menos as saídas
  ativas, e o servidor bloqueia retirada acima do disponível.
- Corrigir significa **anular** o lançamento. A linha continua no relatório;
  uma entrada que já sustenta saídas não pode ser anulada se isso deixaria o
  saldo negativo.
- As ações `estoqueAdm`, `estoqueAdmMovimentar` e `estoqueAdmAnular` pedem
  PIN e também exigem `escopo=regional`. A chave-mestra usada dentro de uma
  divisão não abre este estoque.
- A aba **Relatório** tem o **📊 Gerar relatório** (desde 11/11/2026), com
  📋 WhatsApp, 📄 PDF e 🖼️ Imagem, igual às Doações. Ele segue o filtro da
  aba (Tudo / Entradas / Saídas) e traz o saldo de cada material e as
  movimentações, com o destino da saída e a observação. Lançamento anulado
  fica fora do relatório, mas continua na lista da tela. O texto sai de
  `textoRelatorioEstoqueAdm` e a imagem de `imagensRelatorioEstoqueAdm`, que
  pagina quando a lista não cabe. O Code.gs não mudou.
- **A aba Estoque virou um card só** (17/11/2026). Antes era um card grande
  por material, e 25 materiais enchiam várias telas. Agora os materiais
  aparecem em linhas finas, agrupados por **tipo**: 🦺 Coletes,
  🚩 Bandeiras, 🏷️ Patches (graus, vírgula, caveira) e 🎖️ Honrarias.
  Dentro de cada grupo vêm primeiro os que têm saldo e depois os zerados,
  apagados, em ordem alfabética (`gruposEstoqueAdm`).
- **O tipo vem do nome ou de uma pergunta.** `palpiteTipoMaterialAdm` lê o
  nome: "colete" vai para Coletes (antes de "caveira", porque "1º Colete
  Caveira" é o colete do Caveira), "bandeira" para Bandeiras,
  "honraria"/"medalha" para Honrarias e "patch"/"grau"/"vírgula"/"caveira"
  para Patches. Não existe "Outros": o que o app não entende aparece num
  card **❓ Onde colocar?** no topo, com os 4 botões, até alguém escolher.
  A escolha fica gravada na coluna **Tipo** de `EstoqueADMItens`, que é
  acrescentada sozinha, e vale mais que o palpite. Tocar numa linha da
  lista abre a troca de tipo. Ao cadastrar material novo, o tipo vem
  marcado pelo palpite, que acompanha a digitação sem redesenhar a tela.
  Sem palpite, a escolha é obrigatória.
- **➕ Novo tipo** (17/11/2026): onde se escolhe o tipo, também dá para
  criar um tipo com o nome que se quiser ("Camisas"). Não existe cadastro
  de tipos à parte: o tipo criado é o próprio texto na coluna Tipo, e
  existe enquanto algum material o usa (`tiposMaterialAdm`). Ele vira um
  grupo 📦 depois dos 4 fixos, e um material com nome parecido, no singular
  ou no plural, entra nele sozinho ("Camisa oficial M2" vai para
  "Camisas"). O palpite dos fixos vem antes. O Code.gs arruma o texto
  (`tipoMaterialArrumado`): "COLETES" vira o fixo, "camisas" reaproveita
  "Camisas" se ele já existe, o texto tem até 30 letras e começo de
  fórmula é tirado.
- **Relatório rápido na aba Estoque:** o **📊 Gerar relatório** do card,
  com 📋 WhatsApp, 📄 PDF e 🖼️ Imagem, traz só o saldo de hoje, por tipo e
  **sem os zerados** (`estoqueAtualAdm`, `textoEstoqueAtualAdm` e
  `imagensEstoqueAtualAdm`). O relatório completo continua na aba Relatório.
- Ação nova `estoqueAdmTipo`, com a mesma guarda das outras. **Precisa do
  Code.gs na versão `2026-11-17-estoque-adm-tipos`.**
- **Tipos que abrem e fecham (17/11/2026):** na aba Estoque cada tipo é um
  título ("🦺 Coletes · 7 materiais · 17 un ▸"); tocar abre a lista dele.
  Um aberto por vez (`estoqueAdmGrupoAberto`), todos fechados ao entrar.
- **Saída com o material certo (17/11/2026, relato do colete do Amorim):** a
  lista da Saída só mostra quem tem saldo, mas o formulário nascia com o 1º
  material da lista inteira (às vezes um zerado). O celular mostrava um e o
  app mandava outro, e a planilha recusava. Agora o escolhido é sempre um
  dos que aparecem (`novoForm` e `seletorMaterial`).

- **Movimentar com painel (17/11/2026):** no lugar dos dois cartões
  Entrada/Saída, o mesmo painel do estoque das Doações: saldo atual (em un,
  e quantos materiais têm saldo), 🟢 Entrou / 🔴 Saiu desde o começo, a
  pizza e os botões **🔴 Lançar saída** e **🟢 Lançar entrada** (tocar de
  novo fecha o formulário). Embaixo do formulário, o **📅 Mês a mês** dos 6
  últimos meses. A conta é `painelEstoqueAdm`; anulado não entra.
- **Relatório em duas colunas (17/11/2026):** a aba Relatório não tem mais
  os filtros Tudo/Entradas/Saídas. São duas colunas lado a lado, até no
  celular: 🟢 Entradas (borda verde) e 🔴 Saídas (borda vermelha), com linhas
  finas (nome, quantidade, data e o destino). Tocar abre os detalhes e o
  "anular". Os anulados ficam dobrados no fim da coluna ("🗂️ 3 anulados ▸")
  e, abertos, cada um tem **🗑️ Excluir de vez**. Excluir só vale para um
  anulado (`excluirMovimentoEstoqueAdm`, ação `estoqueAdmExcluir`), então o
  saldo não muda; a exclusão fica no 📜 Registros. O Gerar relatório traz
  sempre as entradas e as saídas. **Precisa do Code.gs na versão
  `2026-11-17-estoque-adm-excluir`.**
- **✕ Remover material zerado (10/12/2026):** na aba Estoque, todo material
  com saldo zero ganha um ✕ do lado ("zerado ✕"), com confirmação na própria
  linha. Remove **de vez** (decisão do clube: é o colete de quem saiu, não
  volta): apaga só a linha da aba de itens (`removerMaterialEstoqueAdm`,
  ação `estoqueAdmRemover`). Os lançamentos ficam no livro com o nome gravado
  neles, então histórico e relatórios não mudam. Recusa material com saldo e
  material com pendência aberta ligada a ele (aí o ✕ nem aparece). Fica no
  📜 Registros. **Precisa do Code.gs na versão `2026-12-10-b-remover-material-adm`.**
- **Reservado (10/12/2026):** na aba Estoque, cada material mostra embaixo
  do nome o que as Pendências já prometeram dele ("📌 2 reservados · falta
  1"). Conta de `reservasPorMaterial` (`js/dominio/pendencias-adm.js`).

## 📌 Pendências do ADM Regional (10/12/2026)

O plano inteiro, com a etapa 2 (kits e sugestões automáticas), está em
`PLANO-PENDENCIAS-ADM.md`. O card **Pendências** aparece só em Regional →
ADM, logo depois do Estoque ADM. Com as pendências já lidas, a explicação do
card vira o resumo ("3 abertas · 1 pra entregar · 1 atrasada"); a área ADM
do Regional busca o Estoque ADM em segundo plano ao abrir, pra isso.

- **Dados:** aba `PendenciasADM` (ver `CAB_PENDENCIAS_ADM` no Code.gs).
  Chegam **junto com o Estoque ADM**: `dadosEstoqueAdm` devolve `itens`,
  `movimentos` e `pendencias`, e toda gravação dos dois devolve os três
  (`guardarEstoqueAdm` em `dados/carregar.js` guarda). Sem `pendencias` na
  resposta (Code.gs antigo), a tela avisa que falta publicar.
- **Tipos:** 📦 entrega (material do estoque ou digitado, quantidade e pra
  quem — integrante ou divisão, obrigatório) e 📝 tarefa (texto livre, pra
  quem opcional). Situação: `aberta`, `encomendado` (só entrega) ou
  `resolvida` (`como`: `estoque`, `fora` ou `concluida`).
- **O aviso de estoque não é gravado:** `coberturaPendencias` calcula pelo
  saldo de hoje, por ordem de chegada (`criadaEm`): a mais antiga pega o
  estoque primeiro — duas pendências de 1 colete com 1 no estoque, uma ✅ e
  a outra ❌. ✅ tem · ⚠️ tem só parte · ❌ não tem · 🛒 encomendado. A
  digitada liga no material pelo nome (sem acento/maiúscula) quando ele
  existir.
- **Entregar** (`pendenciaAdmEntregar`) lança a SAÍDA no Estoque ADM pra
  quem a pendência é e soma no "Entregue"; pode ser parcial ("Entregar 4
  agora (fica 1)"). O **lote** (☑️ Entregar várias de uma vez, e o "Entregar
  tudo que tem no estoque" da aba Por integrante) é tudo ou nada no
  servidor. **Chegou** (`pendenciaAdmChegou`) lança a ENTRADA (cadastra o
  material, com o tipo adivinhado pelo nome) e a pendência volta a aberta.
  Os dois levam um código de operação (`op`): o mesmo pedido repetido (o
  `api()` reenvia quando a conexão cai) não lança duas vezes.
- **🛒 O que encomendar:** `listaDeCompras` soma por material o que as
  abertas pedem e o estoque não cobre (sem as já encomendadas); copia pro
  WhatsApp e "marca tudo como encomendado" (`pendenciaAdmSituacao`, várias
  de uma vez, tudo ou nada).
- **Ordem das abertas:** atrasadas, prontas pra entregar, prazo perto
  (até 3 dias), tarefas, parte, sem estoque, encomendadas.
- **Corrigir:** editar e excluir só nas abertas; a resolvida tem **Reabrir**,
  que **não desfaz** a saída do estoque (a tela avisa: anula-se lá).
- Exclusivas do Regional pela mesma guarda do Estoque ADM
  (`exigirRegionalEstoqueAdm`). Tudo vai pro 📜 Registros.
  **Precisa do Code.gs na versão `2026-12-10-pendencias-adm`.**
- **Etapa 2 (também 10/12/2026) — kits, sugestões e devolução:**
  - **🔄 Devolução** (tipo `devolucao`): o que quem saiu tem de devolver.
    Fica no card "A receber", fora das abertas, do aviso de estoque e da
    lista de compras. **Recebido** (`pendenciaAdmReceber`, uma ou todas de
    um integrante) pergunta item a item se volta pro estoque: sim lança a
    ENTRADA (`como: 'estoque'`), não só fecha (`como: 'guardado'`). Editar a
    devolução de quem já saiu mantém quem devolve (o servidor guarda o
    destino quando ele não mudou).
  - **🧰 Kits** (aba Kits, `PendenciasADMKits`): `entrada`, `saida` e
    `grau-X` a `grau-V` (do IV pra cima não tem kit; o Code.gs ainda aceita, a tela não oferece). Sem linha vale o padrão (entrada: 1 Camisa oficial;
    saída: 1 Colete "só se ele tiver" + 1 Camisa oficial; graus vazios);
    gravado vazio é vazio. O padrão está nos dois lados:
    `KITS_PADRAO_PENDENCIAS_ADM` (Code.gs) e `KITS_PADRAO` (domínio).
  - **💡 Sugestões** (`PendenciasADMSugestoes`): o servidor anota em
    `salvarMembro` (integrante novo — inclusive a ficha aprovada — e quem
    **sobe** de grau) e no desligamento (`registrarMovimento`), só se o kit
    tiver item. `anotarSugestaoPendenciaAdm` nunca derruba o cadastro. O
    `membroRemover` (cadastro feito errado) apaga a sugestão aberta dele.
    Na tela, `rascunhoDaSugestao` monta os itens já com o material do
    estoque quando dá; no "só se ele tiver", `saidaPraMembro` procura saída
    do mesmo material — ou de qualquer colete — pra ele no Estoque ADM: achou,
    vem marcado e com o colete dele escolhido. [Criar pendências]
    (`pendenciaAdmSugestaoCriar`) vira entrega (entrou/subiu) ou devolução
    (saiu); [Ignorar] (`pendenciaAdmSugestaoIgnorar`). Não é retroativo.

## 📜 Registros (o diário do app)

Pedido em 17/11/2026, para achar erro sem depender de alguém saber explicar.

- **O que entra:** toda gravação feita pelo app (inclusive a presença e a
  ficha de admissão), com data e hora, o que foi, por qual PIN, um detalhe
  legível e se deu certo, ou a mensagem exata do erro. Mais os **erros de
  tela** do celular (`js/fila/erros-de-tela.js`, pelo `sendBeacon`, até 5
  por vez que o app abre; o Code.gs freia em 300 por dia).
- **Como:** o `doGet`/`doPost` chamam `executarERegistrar`, que roda a ação
  e anota a linha na aba **Registro** (`appendRow`, tudo como texto). Anotar
  nunca derruba a ação. Leitura não entra. Ação nova que grava precisa de
  um rótulo em `ROTULOS_REGISTRO` e um caso em `detalheDoRegistro`.
- **O que nunca entra:** PIN, CPF, RG, telefone, endereço, foto, saúde,
  contato de emergência e motivo de afastamento. O detalhe é montado campo a
  campo; o `planilha.mjs` confere.
- **Quem:** o app não sabe quem mexeu, só por qual PIN entrou. Presença e
  ficha aparecem como "Sem PIN"; na presença vai o nome de quem tocou.
- **Onde ver:** a aba Registro da planilha e o botãozinho **📜 Registros** no
  canto do menu do organizador, só no Regional (`telas/registro.js`, ação
  `registro`, só PIN do Regional). Separado por dia, mais recente primeiro,
  com filtros "Só erros" e por divisão, 150 por vez e "Ver mais antigos".
- **90 dias:** o gatilho da madrugada (`encerrarEventosVencidos`) também
  chama `limparRegistroAntigo`.
- **Precisa do Code.gs na versão `2026-11-17-registro` ou mais nova.**

**Todo erro entra** (03/12/2026, pedido do Social Regional, depois de um
aviso do Insight que não apareceu no "Só erros": a planilha antiga respondeu
OK e quem achou o problema foi o app). O "relatório" dos erros é a própria
lista, com o filtro ❌ Só erros; não há resumo nem exportação. Aviso de
preenchimento ("Escreva a data") e PIN digitado errado **não** entram: não
são erro, são digitação.

- **📥 Erro ao carregar:** leitura que a planilha recusou ou que quebrou lá
  dentro (`ROTULOS_LEITURA` e `anotarErroDeLeitura`, no `Code.gs`). Só as
  leituras da lista; o `verificarPin` e ação desconhecida ficam fora. Freio
  de 300 por dia.
- **📶 Sem conexão:** o pedido que a planilha nunca viu (internet caiu,
  demorou mais de 20s, Google fora do ar). Quem anota é o celular: o `api()`
  e o `apiPost()` chamam `anotarErro('conexao', …)` quando não houve
  resposta. Como sem internet não dá pra mandar, a lista fica no
  `localStorage` (até 20; o mesmo erro na mesma tela só soma "vezes") e sai
  pela ação `erroApp` logo em seguida, quando volta a internet (`online`) ou
  na próxima vez que a página abre (`enviarErrosPendentes`). Chegando 5
  minutos depois ou mais, o detalhe diz "aconteceu 03/12 às 14:32". Uma
  demora pode ter gravado mesmo assim: aí aparece o OK da planilha **e** o
  "Sem conexão" do celular.
- **🧩 Erro no app:** o problema que o próprio app acha depois de a planilha
  dizer OK (hoje, a data do Insight que não mudou). Anota com
  `anotarErro('app', …)` e marca o erro com `jaAnotado`, pra não ir duas vezes.
- **Erro na tela:** o de sempre, agora pela mesma fila (antes era um
  `sendBeacon`, que sem internet se perdia), e ligado também na ficha, na
  Mesa e no Atualizar-cadastro (`definirPagina` dá o nome da página).
- **O defeito que a tela pegou:** os ~80 `catch` das telas, fluxos e
  leituras chamam `anotarErroPego(e)` (em `nucleo/api.js`). Ele deixa passar
  o que veio da planilha (`daPlanilha`, já anotado lá ou como Sem conexão) e o
  já anotado (`jaAnotado`); o resto é defeito do app e entra como "Erro na
  tela". A validação de digitação fica fora dos `try`, então não entra. Ficam
  sem ele, de propósito, os `catch` que esperam falhar e têm saída pronta:
  montar link, copiar (tem plano B), vibrar, fonte, foto que vira emblema na
  imagem, compartilhar cancelado e a busca de CEP (serviço de fora). Catch
  novo de tela: chamar `anotarErroPego`.
- O detalhe diz a tela e o que se tentava ("ao gravar: Caixinha: mês", "ao
  carregar a caixinha"), com os rótulos do próprio `Code.gs`.
- **Precisa do Code.gs `2026-12-03-registro-erros`.** Com o antigo, o app
  novo funciona: os erros do celular entram como "Erro na tela", sem o
  detalhe, e o erro ao carregar não entra.

## 💾 Backup automático da planilha

Criado em 04/12/2026, junto com a decisão de a planilha ser só o banco de
dados: ela é o único lugar onde estão os dados do clube, e ninguém mais olha
pra ela, então um estrago podia passar semanas sem ninguém ver.

- **Uma cópia inteira por semana** (`backupSePreciso` / `fazerBackup`, no
  `Code.gs`), na pasta **"Backups do app"** do Drive do dono da planilha,
  com o nome "Backup aaaa-mm-dd - <nome da planilha>". Ficam as **8 mais
  novas** (dois meses); as mais velhas vão pra lixeira do Drive, que ainda
  segura 30 dias. Só o que o backup criou (nome começando com "Backup ") é
  mexido; outro arquivo posto na pasta fica.
- **Quem chama é o gatilho da madrugada** (`encerrarEventosVencidos`), que
  roda todo dia: só copia quando o último backup que **deu certo** tem 7 dias
  ou mais (`BACKUP_ULTIMO`, nas Propriedades do Script). O encerramento vem
  antes e nunca depende do backup.
- **Falhou, tenta de novo** na madrugada seguinte. Certo ou errado, entra uma
  linha no 📜 Registro ("Backup da planilha", com "Automático" no lugar da
  divisão), então uma falha aparece no ❌ Só erros.
- A pasta é guardada pelo ID (`BACKUP_PASTA_ID`): renomear não cria outra.
- **Precisa de autorização do Drive** na primeira vez: menu da planilha
  "Confirmacao MC" › **"Fazer backup agora"** (`fazerBackupManual`), que
  também serve pra forçar um backup na hora.
- **Restaurar** é manual, se um dia precisar: abrir a cópia no Drive e
  trazer a aba estragada (ou os dados dela) de volta pra planilha. A cópia
  leva junto o Apps Script, mas sem a implantação nem o gatilho: ela não
  responde ao app nem roda de madrugada.
- Testes: bloco "backup automático" do `planilha.mjs`, com um Drive de
  mentira. **Precisa do Code.gs `2026-12-04-backup`.**

## A convocação: o app lê e escreve

Este é um ciclo fechado que vale entender junto, porque as duas pontas usam
o mesmo formato.

**Ler** (existe há mais tempo): a tela Relatórios aceita uma convocação
colada do WhatsApp e transforma em evento — `parseConvocacaoTexto`, em
`js/dominio/parser.js`. Ele casa os nomes com o cadastro por semelhança
(distância de Levenshtein), então "Fabio Big" bate com "FÁBIO BIG".

Depois de colado, dá para **recolar por cima** ("Corrigir", que conserta uma
convocação lida errada sem apagar e refazer o evento) e **ver o texto
original**. Os dois ficam na aba **Encerrados do organizador**, não nos
Relatórios — a aba Eventos de lá mostrava quase a mesma lista e saiu, mas os
dois botões só existiam nela, então vieram junto antes da remoção.
"Corrigir" leva aos Relatórios, que desde 04/12/2026 existem nas 7
divisões (até ali o botão só aparecia no Regional e na Barra); "ver o texto
original" é só leitura.

**Escrever**: o botão **📋 Criar chamada**, no card de cada evento da aba
Eventos, monta o texto da chamada para colar no grupo —
`js/dominio/convocacao.js` e a tela `js/telas/convocacao.js`. Fora o
responsável (abaixo), ele não grava nada: só lê o evento e devolve texto.

**O molde é a chamada oficial do clube**, numa versão limpa: um separador
só, acentos certos, "PE 1" com espaço, sem espaço duplo. O primeiro exemplo
oficial foi o do Bonde Regional de Paraíba do Sul (19/09), guardado em
`ferramentas/exemplos/` com o telefone trocado. Onde o app e um exemplo
oficial divergirem, vale o exemplo. A ideia é ir ajustando a cada chamada
nova que aparecer até ficar perfeito.

A tela e o texto são divididos nos mesmos **8 quadros**, na mesma ordem:

| Quadro | O que é | De onde vem |
|---|---|---|
| 1. Tipo de chamada | o tipo no topo (`🤝 AÇÃO SOCIAL 🤝`), a linha do bonde, o subtítulo e a estrada de 🏍️ | tipo e nome do evento |
| 2. Informações | `🎯` destino, `📅 Data: 19/09`, `⏰ Horário: 07:00h` | data do evento; destino e horário sugeridos |
| 3. Roteiro | um bloco por P.E. (nome, endereço, Maps, Concentração/Briefing/Saída), o `🏁 Destino` e o roteiro do bonde | formulário; o roteiro é montado dos P.E. |
| 4. Legenda | 🐯 Esposa, 👨‍👩‍👦 Família, ✅, 🚘 De carro, ⚠️, ❌ Não irei (Família, Trabalho) | fixo |
| 5. Membros | ver abaixo | cadastro |
| 6. Regras do clube | prazo e Respaldo RDI | padrão do clube, ou o que o Regional salvou |
| 7. Atenção | checklist da moto e briefing do comboio | padrão do clube, ou o que o Regional salvou |
| 8. Responsável | "Bora rodar!!!!!!", nome - cargo, contato | salvo na planilha |

**Todo evento tem um bonde para chegar até ele**, seja Pub, Reunião, Bate e
Volta ou Ação Social. Por isso não há mais um modelo por tipo, e
"Bonde Regional" não é um tipo de evento: o tipo só muda a primeira linha.
Embaixo dela vem `⚙️ BONDE REGIONAL - RJ4 ⚙️`, ou `⚙️ DIVISÃO BARRA - RJ4 ⚙️`
num evento de divisão.

**O evento já nasce com a chamada.** O formulário de criar e editar
evento tem os mesmos quadros 1 a 3 (tipo e subtítulo; destino, data e
horário; P.E., destino final e roteiro), desenhados pelo mesmo
`js/ui/quadros-chamada.js`. Eles ficam guardados em JSON na coluna
`Chamada` da aba Eventos, e o "Criar chamada" abre com eles. O que for
mudado na tela da chamada volta para o evento pelo botão **💾 Salvar no
evento**. Os campos antigos continuam preenchidos (endereço = destino +
endereço do destino), então relatórios, planilha e tudo o mais que lê o
endereço de uma linha seguem iguais. Evento sem a coluna (os antigos, e os
de convocação colada) continua abrindo a chamada com as sugestões tiradas
do endereço e do "Outros".

> Só o formulário e o "Salvar no evento" mandam a chamada, e vão por POST
> (não cabe numa URL). Encerrar, reabrir e mudar a data pelo Calendário não
> a mandam, e o `Code.gs` mantém a que já estava, do mesmo jeito que faz
> com o texto original.

**O subtítulo aparece nos cards.** O subtítulo do quadro 1 ("Aniversariantes
do mês") vai logo depois do nome do evento, em letra menor, nos cards do
organizador, na tela inicial, na capa do evento e na folha do Calendário
(`subtituloDoEvento`, em `ui/comuns.js`). Evento sem subtítulo fica igual.

**A tela do membro mostra a chamada enxuta.** Num evento com chamada
salva, o cartão de informações vira data e horário, o 🏁 destino com o
endereço e um "Abrir no mapa", e uma linha curta por P.E. com os horários.
As vias e os textos do clube ficam de fora: são da chamada, e no celular
virariam uma parede de texto.

> O formulário de evento guarda cada campo no state enquanto se digita
> (`aoDigitarNoFormulario`). Antes ele só lia os campos na hora de salvar,
> e qualquer redesenho (escolher o tipo, acrescentar um P.E.) apagava o que
> já tinha sido digitado.

**O roteiro do bonde é montado dos P.E.** A pessoa só escreve as vias de
cada trecho, uma por linha; a sequência (`PE 1 → PE 2 → DESTINO`), o
`📍 PE 1 — Saída`, os `🛣️ TRECHO` e o `🏁` o app escreve. As vias ficam
guardadas no próprio P.E. (o trecho que sai dele), então acrescentar ou
remover um P.E. não apaga nem embaralha as vias dos outros. O roteiro só
entra na chamada quando alguma via ou observação foi preenchida, e um
trecho sem via sai como `* (vias)`, à vista.

**Regras do clube e Atenção podem ser personalizadas**, para quando o
clube mudar uma regra. É um texto só para a RJ4 inteira, na aba
`TextosChamada`, e só quem entra pelo Regional vê o botão "✏️ Personalizar";
as divisões usam o mesmo texto. Salvar o texto igual ao padrão (ou pelo
"Voltar ao texto padrão") grava vazio, e vazio quer dizer "use o padrão do
app".

**A lista de membros muda conforme o evento:**

- **Regional (Bonde Regional):** um bloco por divisão, na ordem da chamada
  oficial — Regional, Oeste, Recreio, Barra, Curicica, Taquara, Gardênia —,
  que **não** é a do resto do app. Quem faz a chamada escolhe como sai (caixa
  **"Lista com nomes"**, no topo do quadro 5 – Membros do Criar chamada, só
  em evento regional, 30/11/2026). Marcar atualiza o quadro e a prévia na
  hora; o "💾 Salvar no evento" guarda a escolha em `chamada.listaComNomes`,
  e a próxima chamada já abre assim. Sem salvar, vale só pra aquela cópia:
  - **desmarcada** (o padrão, e todo evento de antes): **em branco**, com
    "Colocar NOME e GRAU" e 5 linhas no Regional, 3 nas outras; cada
    integrante se coloca no grupo;
  - **marcada**: os convocados de cada divisão em `1. Nome (Grau)`, na ordem
    hierárquica; a divisão sem ninguém convocado continua com as linhas em
    branco. Atenção ao colar essa lista de volta (Relatórios › colar): quem
    ficou sem marca nenhuma é lido como ⭕ Não justificada, como na chamada de
    divisão.

  (Em 29/11/2026 a lista passou a sair sempre com os nomes; no dia seguinte
  virou escolha do evento.)

**A legenda vem antes da lista** (29/11/2026): o quadro 4 é a Legenda e o 5
é Membros, pra quem lê a lista já saber o que cada emoji quer dizer. O
"❌ Desistência" virou "❌ Não irei (Família, Trabalho)". O texto colado de
volta continua sendo lido: o parser acha a lista pela linha "MEMBROS" e
para na linha de pontos.
- **Divisão:** os convocados daquela divisão, em `1. Nome (Grau)`, na ordem
  hierárquica. Quem é de fora da divisão não entra.

**O responsável (quadro 8) fica salvo por divisão**, na aba `Responsaveis`
da planilha: uma linha para cada divisão e uma para o Regional, com nome,
cargo e telefone. Toda chamada daquela divisão já abre com ele. Mudou o
telefone? Troca ali e salva. Até alguém salvar, o app sugere o
**Subdiretor** da divisão, ou o **Operacional** no Regional, a partir do
cadastro. Sem ninguém no cargo, sai `(nome)` / `(telefone)` para preencher:
uma mensagem assinada pela pessoa errada é pior que um espaço em branco
visível.

> Ler e salvar o responsável **pedem PIN**, ao contrário das outras
> leituras, porque ele traz telefone. E salvar confere o PIN contra a
> divisão gravada, não só contra a de entrada: quem entrou pela Barra não
> troca o responsável do Regional. O PIN do Regional, chave-mestra, troca o
> de qualquer uma.

> **O teste que protege o formato:** `ferramentas/regras.mjs` gera a
> chamada e passa de volta pelo parser, e também lê a chamada oficial
> preenchida. É isso que garante que, depois do evento, a chamada colada nos
> Relatórios continua virando evento. Foi por isso que o parser aprendeu a
> data sem ano (`📅 Data: 19/09` — o ano é o que deixa a data mais perto de
> hoje), o `⏰ Horário: 07:00h` e o bloco `REGIONAL` da lista.

## As ferramentas de conferência

Em `ferramentas/`, rodam offline e não tocam a planilha. Existem porque o
app não tem teste automatizado de verdade e a alternativa era clicar em tudo
a cada mudança:

| | O que faz |
|---|---|
| `servidor.py` | serve o app local com o cache desligado |
| `estrutura.py` | 7 verificações: imports circulares, hierarquia de camadas, sintaxe, nome sem import, import sobrando, ações sem tratador |
| `regras.mjs` | as regras do clube que, se quebrarem, saem erradas numa convocação sem ninguém perceber |
| `telas.mjs` | desenha as 425 telas e abas com dados falsos; com `--html` grava tudo para comparar antes/depois |
| `planilha.mjs` | roda o `Code.gs` de verdade contra uma planilha de mentira: encerramento automático, PIN, relatório individual, responsável, textos, chamada do evento, doações, caixinha e entrada/saída |

O `--html` do `telas.mjs` é a rede de proteção mais útil: captura o HTML de
todas as telas, você mexe, captura de novo e compara. Diferença que aparecer
ali é mudança de verdade. Foi assim que a reorganização em módulos foi feita
sem quebrar nada. Detalhes em [ferramentas/README.md](ferramentas/README.md).

## Identidade visual

- Base preto e branco, do clube, com cor usada **só onde carrega
  significado**: status (verde confirmado, amarelo justificada, vermelho
  não justificada), tipo de evento e divisão. Os status também se distinguem por
  forma e peso, não só por cor.
- Fonte de destaque: **Rye** — entalhada, remete ao emblema do clube.
- Fonte de corpo: **IBM Plex Sans**.
- O crest e as artes dos cards ficam em `img/` (já foram base64 dentro do
  HTML; saíram na reorganização, que derrubou o `index.html` de 1,1 MB para
  16 linhas).
- **Os emojis são regra do clube, não enfeite.** Os dos status, dos tipos,
  das funções e da legenda são o padrão interno do Insanos MC, usado nas
  convocações e no grupo. Nada pode removê-los, escondê-los ou trocá-los
  por ícones; melhoria visual entra em volta deles (cor, barra, relevo).
  Pelo mesmo motivo, os títulos com emoji ganham só o relevo de metal, e
  não o ouro recortado no texto, que apagaria o emoji.

## Visual e movimento

Desde 08/10/2026 o app tem uma camada de acabamento: cards de vidro escuro
(a foto de fundo desfocada por trás), botões com relevo e reflexo, e
movimento. Quase tudo está no fim do `css/estilo.css`, a partir de
"ACABAMENTO", e apagar aquele trecho volta ao visual antigo. Regras que
valem antes de mexer:

- **Nunca o atalho `background:` num `:active`, `:hover` ou no `.card`.**
  Os cards de arte recebem a imagem pelo `style` e o tamanho (`cover`) pela
  classe; o atalho zera o tamanho, e a arte aparecia gigante no toque. Use
  `background-color` / `background-image`.
- **O app redesenha a tela inteira a cada toque**, então animação de CSS
  pura rodaria de novo a cada confirmação. Quem decide o que se mexe é o
  `app.js`:
  - `.tela-entrando` só na **troca** de tela (a chave da tela fica em
    `marcarTrocaDeTela`); entra pela direita, ou pela esquerda quando o toque
    foi num "Voltar".
  - `data-anima="chave"` desenha uma vez por tela (rosca, barras, linha,
    carteirinha); `data-conta` faz o número subir de 0 até o valor; o HTML
    já nasce com o valor final.
  - `data-muda="lugar"` + `data-valor` faz o elemento saltar quando o valor
    daquele lugar muda (o selo de status de um integrante). Na primeira vez
    que aparece, só é lembrado.
- **A busca "Ache seu nome" não redesenha**: redesenhar fecharia o teclado
  do celular. Todas as linhas do evento vão para o HTML, inclusive as das
  divisões fechadas, e `aplicarBusca` (`ui/comuns.js`) só liga e desliga
  classes. Ela roda a cada letra e depois de todo redesenho.
- **Fora do `#app`**, porque o `#app` é refeito a cada toque: o aviso
  flutuante (`mostrarAviso`, que todo "copiar" usa) e a pastilha
  "Salvando… / Salvo" (`atualizarPastilhaSalvar`). O **erro** ao salvar
  continua como faixa na tela, de propósito.
- **Pódio dos ranks** (`posicoesDoPodio`): empate divide a medalha, e o
  seguinte fica com a próxima (dois ouros, depois prata). O Rank de
  Presença ordena divisões e integrantes pelo %.
- **Iniciais e carteirinha** usam a cor do grau (`nivelDoGrau`): ouro do I
  ao V, prata no VI, bronze no VII e VIII, neutro no IX e X.
  As mesmas iniciais (`selinhoIniciais`) estão na lista do evento, no
  cadastro de Membros (um card por grau, em ordem hierárquica) e na lista
  do Relatório individual.
- **O Rank de Presença abre calculado**, mas só na primeira vez que a tela
  abre: o resultado fica no state enquanto o app está aberto, e o
  "🔄 Atualizar" busca de novo. Assim cada visita ao app custa no máximo uma
  conta na planilha, a mesma que o antigo botão "Calcular rank" custava.
  Enquanto calcula, mostra o esqueleto em vidro, e as divisões entram em
  cascata (`data-anima`, uma vez por janela).
- **Relatórios**: as 6 abas sempre à vista (3 por linha, rótulo curto com o
  emoji do tipo), período em pílula (`.pilulas-periodo`), títulos dos
  painéis em `.painel-titulo`, e esqueleto da rosca e das listas
  (`esqueletoRosca`/`esqueletoLista`, em `ui/graficos.js`) no lugar do
  "Carregando…".
- Quem pediu "reduzir movimento" no aparelho fica sem animação, e a
  impressão/PDF desliga vidro, sombra e enfeites (`@media print`).
- **Imagens para o grupo** (`ui/imagem.js`): o resultado de um evento
  encerrado (aba Encerrados do organizador), o Rank de Presença, cada rodada
  de Insight (ranking das divisões naquela rodada) e o relatório completo do
  Insight no período (média e divisões; os "destaques", quem mais fez, saíram
  em 31/10/2026 para não gerar comparação entre os irmãos). Nenhuma traz nome de
  quem faltou ou não fez: a imagem circula, e a cobrança é do texto. Desenhadas
  num `<canvas>` com o fundo, o emblema e a Rye. Abrem numa prévia com
  Compartilhar/Baixar, e não direto: o celular só deixa compartilhar
  arquivo logo depois de um toque, e desenhar leva um instante. O título
  diminui com nome longo e a rosca se ajusta ao espaço, para nada se
  sobrepor. Cantos arredondados feitos à mão (`retangulo`), porque o
  `roundRect` não existe antes do iOS 16.
- **📊 Gerar relatório** (21/10/2026): todo relatório com mais de uma
  saída tem um botão só, que abre as opções na própria tela: 📋 WhatsApp,
  📄 PDF e 🖼️ Imagem, as que aquele relatório tiver
  (`botaoGerarRelatorio`, em `ui/comuns.js`; um menu aberto por vez, em
  `state.gerarRelatorioAberto`). Está nos eventos (ativos e encerrados;
  os encerrados ganharam o PDF, que sai só com aquele evento), nas rodadas
  e no relatório completo do Insight, no Relatório individual, na Caixinha
  (cada mês, Rank e Controle financeiro), no Rank de Doações, no relatório
  do Estoque e na Entrada/Saída. **Desde 28/10/2026 todo relatório tem as
  três** (pedido do clube): o Resumo dos Relatórios ganhou o WhatsApp e a
  imagem (`textoResumoRelatorios`/`imagemResumoRelatorios`, cada tipo no
  período do próprio card), o Relatório individual a imagem, o Relatório
  completo do Insight o WhatsApp, o saldo do Estoque e o Rank de Presença
  (público) o WhatsApp e o PDF. Onde a tela não tem uma página própria pro
  papel (cada mês e o Rank da Caixinha, o Rank das Doações, cada rodada de
  Insight, a Entrada/Saída, o saldo do Estoque e o Rank), o **PDF leva o
  mesmo texto do WhatsApp** numa folha limpa (`imprimirTexto`, em
  `nucleo/util.js`, montada fora do `#app` só durante a impressão), então
  os dois nunca discordam. Ficaram de fora o Calendário, que não é
  relatório, e os chamados e a chamada, que são mensagens.
- **Prévia do link** no WhatsApp: as tags `og:` no `index.html` e a
  imagem `img/compartilhar.jpg` (1200×630). O WhatsApp guarda a prévia de
  um link por um tempo, então mudança ali demora a aparecer. Desde
  10/12/2026 as páginas de fora do app têm a imagem delas, no mesmo molde
  (estrada, logo, título em Rye dourado), pra não dizer "Confirmação de
  Presença" num link de ficha: `compartilhar-ficha.jpg` (Ficha de
  Admissão), `compartilhar-mesa.jpg` (Controle de Fichas) e
  `compartilhar-cadastro.jpg` (Atualizar Cadastro).
- **Atualizar respostas** no evento (botão e "puxar para baixo"): busca as
  respostas sem travar a lista (`atualizarConfirmacoes`, `fluxos/evento.js`)
  e **não roda com marcação ainda não salva**, que a resposta do servidor
  apagaria da tela. Na tela de evento o `overscroll-behavior` impede o
  Chrome do Android de recarregar a página no mesmo gesto. Atualização
  automática a cada minuto ficou de fora por enquanto: com o clube inteiro
  com o evento aberto, os pedidos simultâneos ao Apps Script podem esbarrar
  no limite dele.
- **Folha do dia** no Calendário, **toque na fatia** da rosca, **linha do
  tempo** no relatório individual, **etapas** presas no topo do formulário
  de evento (atualizadas a cada letra sem redesenhar) e a **saudação** da
  tela inicial.
- **Luz e vida** (fim do `estilo.css`, "LUZ E VIDA"), cada um uma classe
  no `<html>` ligada pelo `app.js` (`ACABAMENTOS`); `?sem=reflexo,brasas`
  no endereço desliga os citados, para comparar:
  - **reflexo**: atravessa uma vez os cards de arte (`.event-card`) quando
    a tela chega, um depois do outro (`.recem-chegada`, 2,6s);
  - **clima**: halo no topo na cor do tipo do evento aberto
    (`atualizarClima`);
  - **brasas**: 16 faíscas subindo no fundo de todas as telas, fora do
    `#app`, criadas uma vez (`atualizarBrasas`);
  - **divisores**: filetes dourados nos rótulos de seção e no rodapé.

  Testados e recusados em 09/10: brilho dourado no toque, e couro,
  costura, moldura e rebites nos cards. Não trazer de volta.

## Antes de subir

Os quatro testes, que rodam offline e não tocam a planilha (ver a seção das
ferramentas, acima):

    py ferramentas/estrutura.py     # imports, camadas, sintaxe, ações
    node ferramentas/regras.mjs     # ordem hierárquica e formato da convocação
    node ferramentas/telas.mjs      # desenha as 425 telas e abas
    node ferramentas/planilha.mjs   # o encerramento automático, no Code.gs

Eles dizem que o app **não quebrou**, não que está bonito: não cobrem
aparência, impressão/PDF, o caminho de rede real nem o resto do `Code.gs` —
o `planilha.mjs` só alcança o encerramento automático, a guarda de PIN, o
relatório individual, o responsável, os textos da chamada, a chamada
guardada no evento, as doações, a caixinha (com os valores e o controle
financeiro), o Estoque ADM, a entrada/saída de integrantes, a carteirinha e
as Funções especiais.

Se a mudança mexeu no `Code.gs`, ele precisa ser **republicado à parte** no
Apps Script — não vai junto no `git push`. Confira depois chamando a URL do
Web App com `?action=versao`; o passo a passo está no [LINK.md](LINK.md).

> O app lê e grava na **planilha de produção**. Não existe ambiente de teste
> separado — cuidado ao mexer com eventos reais abertos.

## Próximos passos possíveis

Ideias registradas, nada pedido ainda:

- **Transferência, segunda etapa** (combinada com o clube em 19/10/2026): no
  Relatório individual de quem foi transferido, um bloco a mais com a
  presença na divisão antiga ("Na Barra (até 19/10/2026)"). Hoje esses
  eventos só aparecem no histórico, fora do %.

- **Doações e Caixinha, segunda etapa:** mostrar as duas no Relatório
  individual de cada integrante e nas abas de resumo da planilha; e uma
  visão do Regional com todas as divisões juntas (inclusive o caixa de cada
  uma). Levar para as outras divisões já foi feito: desde 14/11/2026 as
  duas estão nas 7.

- **Multi-divisão de verdade** (um jogo de abas por divisão na planilha) —
  ver [PLANO-MULTI-DIVISAO.md](PLANO-MULTI-DIVISAO.md). Combinado que fica
  para uma sessão dedicada.
- `js/telas/relatorios.js` é hoje a maior tela (937 linhas; no `js/`, só o
  `ui/imagem.js` é maior, com cerca de 2 mil). É uma tela coerente com abas
  internas; se um dia incomodar, dá para repartir por aba, como já foi feito
  com o organizador.
