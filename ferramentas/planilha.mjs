// Confere as regras que moram no apps-script/Code.gs — o único pedaço do
// projeto que roda fora do navegador, e o único que mexe na planilha sem
// ninguém olhando.
//
//     node ferramentas/planilha.mjs
//
// Ele não fala com o Google: monta uma planilha de mentira em memória,
// carrega o Code.gs de verdade por cima dela e confere o que ficou gravado.
// Vale porque `py ferramentas/estrutura.py` e os outros dois só enxergam o
// que está em js/ — o Code.gs sempre foi ponto cego, e é justamente ele que
// roda de madrugada, sozinho, na planilha de produção.
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const CODE_GS = path.join(AQUI, '..', 'apps-script', 'Code.gs');
const SAIDA = process.argv[2] || path.join(AQUI, 'ultimo-planilha.txt');
const linhas = [];
const log = (s) => { linhas.push(s); try { console.log(s); } catch (e) {} };

let falhas = 0;
function confere(nome, obtido, esperado) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  log(`  ${ok ? 'ok   ' : 'FALHA'} ${nome}`);
  if (!ok) {
    log(`         esperado: ${JSON.stringify(esperado)}`);
    log(`         obtido  : ${JSON.stringify(obtido)}`);
  }
}

// ---------- a planilha de mentira ----------------------------------------
// Só o que o Code.gs usa de verdade. Cada aba é um array de linhas, com o
// cabeçalho na posição 0 — igual à planilha real, onde os dados começam na
// linha 2. As coordenadas do getRange são 1-indexadas, como no Apps Script.
function novaAba(nome, linhasIniciais) {
  const dados = linhasIniciais.map(l => l.slice());
  const s = {
    nome,
    dados,
    getLastRow: () => dados.length,
    getLastColumn: () => dados.reduce((m, l) => Math.max(m, l.length), 0),
    setFrozenRows() { return s; },
    // O apostrofo do comeco e a marca de "isto e texto" da planilha de
    // verdade, que nao guarda ele - aqui tambem nao (ver gravarNoRegistro).
    appendRow(l) { dados.push(l.map(v => (typeof v === 'string' && v[0] === "'" ? v.slice(1) : v))); return s; },
    deleteRows(linha, n) { dados.splice(linha - 1, n); return s; },
    // 1-indexada como no Apps Script, e a linha 1 e o cabecalho. Quem apaga
    // varias percorre de tras pra frente (ver apagarLinhas no Code.gs) -
    // apagar de frente pra tras embaralharia os indices no meio do caminho.
    deleteRow(linha) { dados.splice(linha - 1, 1); return s; },
    getRange(linha, coluna, nLinhas, nColunas) {
      const altura = nLinhas === undefined ? 1 : nLinhas;
      const largura = nColunas === undefined ? 1 : nColunas;
      const range = {
        getValues() {
          const saida = [];
          for (let i = 0; i < altura; i++) {
            const l = dados[linha - 1 + i] || [];
            const linhaSaida = [];
            for (let j = 0; j < largura; j++) {
              linhaSaida.push(l[coluna - 1 + j] === undefined ? '' : l[coluna - 1 + j]);
            }
            saida.push(linhaSaida);
          }
          return saida;
        },
        setValues(vals) {
          for (let i = 0; i < altura; i++) {
            if (!dados[linha - 1 + i]) dados[linha - 1 + i] = [];
            for (let j = 0; j < largura; j++) dados[linha - 1 + i][coluna - 1 + j] = vals[i][j];
          }
          return range;
        },
        setValue(v) { return range.setValues([[v]]); },
        // Na planilha de verdade a linha fica, vazia; aqui some do fim, que
        // e o que o getLastRow de verdade ve (a ultima linha com conteudo).
        clearContent() {
          for (let i = 0; i < altura; i++) { const l = dados[linha - 1 + i]; if (l) for (let j = 0; j < largura; j++) l[coluna - 1 + j] = ''; }
          while (dados.length > 1 && dados[dados.length - 1].every(v => v === '' || v === undefined)) dados.pop();
          return range;
        },
        setFontWeight() { return range; },
        setNumberFormat() { return range; },
        setBackground() { return range; },
        setFontColor() { return range; },
      };
      return range;
    },
  };
  return s;
}

const CAB_EVENTOS = ['ID', 'Nome', 'Data', 'Horario', 'Endereco', 'Outros', 'Status', 'Criado em', 'Categoria', 'Tipo', 'Texto Original'];
const CAB_PRESENCAS = ['ID Evento', 'Evento', 'ID Membro', 'Membro', 'Status', 'Direto', 'Destacado', 'Acompanhado', 'Atualizado em'];

function montaPlanilha(eventos, presencas) {
  const abas = {
    Eventos: novaAba('Eventos', [CAB_EVENTOS, ...eventos]),
    Presencas: novaAba('Presencas', [CAB_PRESENCAS, ...presencas]),
  };
  return {
    abas,
    getSheetByName: (n) => abas[n] || null,
    insertSheet: (n) => (abas[n] = novaAba(n, [[]])),
    getSpreadsheetTimeZone: () => 'America/Sao_Paulo',
    getId: () => 'planilha-de-mentira',
    getName: () => 'Confirmacao MC',
  };
}

// ---------- o Drive de mentira (o backup automático) ----------------------
// Pastas e arquivos em memória. `quebrado` faz o makeCopy falhar, como o
// Drive cheio ou sem autorização.
function novoDrive() {
  let n = 0;
  const pastas = [];
  const novoArquivo = (nome, criado) => {
    let lixo = false;
    return { nome, getName: () => nome, getDateCreated: () => criado, isTrashed: () => lixo, setTrashed(v) { lixo = v; } };
  };
  const novaPasta = (nome) => {
    const arquivos = [];
    let lixo = false;
    const pasta = { id: 'pasta' + (++n), nome, arquivos, getId: () => pasta.id, isTrashed: () => lixo, setTrashed(v) { lixo = v; },
      getFiles() { let i = 0; return { hasNext: () => i < arquivos.length, next: () => arquivos[i++] }; },
      // pra montar o cenário: um arquivo criado há `dias` dias
      poe(nome, dias) { const d = new Date(); d.setDate(d.getDate() - dias); arquivos.push(novoArquivo(nome, d)); } };
    pastas.push(pasta);
    return pasta;
  };
  const drive = {
    pastas, quebrado: false, novaPasta,
    DriveApp: {
      getFolderById(id) { const p = pastas.find(x => x.id === id); if (!p) throw new Error('Pasta não encontrada'); return p; },
      getFoldersByName(nome) { const l = pastas.filter(p => p.nome === nome && !p.isTrashed()); let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; },
      createFolder: (nome) => novaPasta(nome),
      getFileById: () => ({
        makeCopy(nome, pasta) {
          if (drive.quebrado) throw new Error('Sem espaço no Drive');
          const f = novoArquivo(nome, new Date(Date.now() + (++n)));
          pasta.arquivos.push(f);
          return f;
        },
      }),
    },
  };
  return drive;
}

// ---------- o ambiente do Apps Script, só o que o Code.gs toca ------------
// O endereco de fora (o formulario oficial das Acoes Sociais): `web.responder(url)`
// devolve { codigo, texto }; cada pedido fica em `web.pedidos`.
function novaWeb(responder) {
  const web = { pedidos: [], responder: responder || (() => ({ codigo: 404, texto: '' })) };
  web.UrlFetchApp = {
    fetch(url) {
      web.pedidos.push(url);
      const r = web.responder(url);
      return { getResponseCode: () => r.codigo, getContentText: () => r.texto };
    },
  };
  return web;
}

function carregaCodeGs(planilhaFalsa, propriedades, drive = novoDrive(), web = novaWeb()) {
  const gatilhos = [];
  const logados = [];
  // Cada addItem do onOpen vira um par [rótulo, nome da função] aqui.
  const itensDeMenu = [];
  const dois = (n) => String(n).padStart(2, '0');
  const cacheFalso = {};
  const contexto = {
    SpreadsheetApp: {
      getActiveSpreadsheet: () => planilhaFalsa,
      getUi: () => ({
        alert() {},
        createMenu() {
          const menu = {
            addItem(rotulo, fn) { itensDeMenu.push([rotulo, fn]); return menu; },
            addToUi() {},
          };
          return menu;
        },
      }),
    },
    // Só os dois formatos que o Code.gs pede.
    Utilities: {
      formatDate(d, tz, fmt) {
        const p = `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
        if (fmt === 'yyyy-MM-dd') return p;
        if (fmt === 'HH:mm') return `${dois(d.getHours())}:${dois(d.getMinutes())}`;
        if (fmt === 'yyyy-MM-dd HH:mm:ss') return `${p} ${dois(d.getHours())}:${dois(d.getMinutes())}:${dois(d.getSeconds())}`;
        return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()} ${dois(d.getHours())}:${dois(d.getMinutes())}`;
      },
      getUuid: () => 'id-de-mentira',
    },
    // A trava não tem o que travar aqui: um teste roda sozinho.
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    // O contador do freio dos erros de tela (receberErroDoApp).
    CacheService: { getScriptCache: () => ({ get: (k) => cacheFalso[k] || null, put: (k, v) => { cacheFalso[k] = v; } }) },
    Logger: { log: (s) => logados.push(String(s)) },
    ScriptApp: {
      getProjectTriggers: () => gatilhos.slice(),
      deleteTrigger: (t) => { const i = gatilhos.indexOf(t); if (i > -1) gatilhos.splice(i, 1); },
      newTrigger(fn) {
        const t = {
          getHandlerFunction: () => fn,
          timeBased: () => t, atHour: () => t, everyDays: () => t,
          create: () => { gatilhos.push(t); return t; },
        };
        return t;
      },
    },
    // Os PINs de mentira do teste da guarda de permissao. Sem nada passado,
    // continua devolvendo null como antes - e ai todo PIN e invalido, que e
    // exatamente o cenario "ninguem configurou PIN".
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (propriedades && propriedades[k] !== undefined ? propriedades[k] : null),
        setProperty(k, v) { if (propriedades) propriedades[k] = v; },
        deleteProperty(k) { if (propriedades) delete propriedades[k]; },
      }),
    },
    ContentService: { createTextOutput: () => ({ setMimeType: () => ({}) }), MimeType: {} },
    DriveApp: drive.DriveApp,
    UrlFetchApp: web.UrlFetchApp,
    console,
  };
  vm.createContext(contexto);
  vm.runInContext(fs.readFileSync(CODE_GS, 'utf8'), contexto, { filename: 'Code.gs' });
  return { contexto, gatilhos, logados, itensDeMenu, cacheFalso, drive };
}

// Datas relativas a hoje, pro teste não depender do dia em que roda.
const emISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daquiA = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return emISO(d); };

// ev(id, data, status) -> uma linha da aba Eventos
const ev = (id, data, status) => [id, 'Evento ' + id, data, '19:00', 'Bar X', '',
  status, '01/09/2026 10:00', 'barra', 'Pub', ''];
// pr(evId, membroId, status) -> uma linha da aba Presencas
const pr = (evId, mid, status) => [evId, 'Evento ' + evId, mid, 'Membro ' + mid,
  status, '', '', '', '01/09/2026 10:00'];

// Lê uma coluna da aba depois que o Code.gs mexeu nela.
const coluna = (p, aba, i) => p.abas[aba].dados.slice(1).map(l => l[i]);

log('=== encerramento automático: quem encerra e quem fica ===');
{
  const p = montaPlanilha([
    ev('ontem',   daquiA(-1), 'ativo'),
    ev('hoje',    daquiA(0),  'ativo'),
    ev('amanha',  daquiA(1),  'ativo'),
    ev('semdata', '',         'ativo'),
    ev('velho',   daquiA(-9), 'encerrado'),
    ev('branco',  daquiA(-3), ''),
  ], []);
  const { contexto } = carregaCodeGs(p);
  const r = contexto.encerrarEventosVencidos();

  confere('encerra o evento de ontem', coluna(p, 'Eventos', 6)[0], 'encerrado');
  // O evento de hoje fica aberto o dia inteiro: quem está lá ainda confirma
  // pelo celular. A virada é na madrugada seguinte.
  confere('NÃO encerra o de hoje', coluna(p, 'Eventos', 6)[1], 'ativo');
  confere('NÃO encerra o de amanhã', coluna(p, 'Eventos', 6)[2], 'ativo');
  // A armadilha: '' é anterior a qualquer data na comparação de texto, então
  // sem a guarda o evento sem data seria encerrado na primeira madrugada.
  confere('NÃO encerra o que está sem data', coluna(p, 'Eventos', 6)[3], 'ativo');
  confere('não mexe no que já estava encerrado', coluna(p, 'Eventos', 6)[4], 'encerrado');
  // Linha antiga, de antes da coluna Status existir: conta como aberta.
  confere('encerra o de status em branco', coluna(p, 'Eventos', 6)[5], 'encerrado');
  confere('conta quantos encerrou', r.encerrados, 2);
}

log('');
log('=== a data pode voltar como texto ou como Date ===');
{
  // Depende de quem escreveu a célula: o Sheets às vezes converte o texto
  // "2026-09-17" num Date de verdade. formatarData resolve os dois, e é por
  // isso que o encerramento passa por ele em vez de comparar l[2] direto.
  const d = new Date(); d.setDate(d.getDate() - 1);
  const p = montaPlanilha([ev('comoDate', d, 'ativo')], []);
  const { contexto } = carregaCodeGs(p);
  contexto.encerrarEventosVencidos();
  confere('encerra igual quando a data é um Date', coluna(p, 'Eventos', 6)[0], 'encerrado');
}

log('');
log('=== encerrar converte quem não respondeu ===');
{
  // A regra do clube: não responder à convocação é falta igual à falta sem
  // justificativa. Encerrar sozinho tem que fazer o mesmo que o botão
  // "Encerrar" do app — senão o automático seria mais brando que o manual.
  const p = montaPlanilha(
    [ev('venceu', daquiA(-1), 'ativo'), ev('aberto', daquiA(3), 'ativo')],
    [
      pr('venceu', 'm1', 'Aguardando'),
      pr('venceu', 'm2', 'Confirmado'),
      pr('venceu', 'm3', 'Familia'),
      pr('aberto', 'm1', 'Aguardando'),
    ]);
  const { contexto } = carregaCodeGs(p);
  contexto.encerrarEventosVencidos();
  const status = coluna(p, 'Presencas', 4);
  confere('quem estava Aguardando vira Infracional', status[0], 'Infracional');
  confere('quem confirmou continua Confirmado', status[1], 'Confirmado');
  confere('falta justificada continua como estava', status[2], 'Familia');
  // A conversão é por evento. Varrer demais aqui infracionaria gente de um
  // evento que ainda nem aconteceu.
  confere('não toca em evento que continua aberto', status[3], 'Aguardando');
}

log('');
log('=== Saúde e Viagem são falta justificada (23/11/2026) ===');
{
  // Um status que o Code.gs não conhece vira Aguardando ao gravar, e
  // Aguardando vira falta não justificada ao encerrar. As duas novas
  // justificativas têm que sobreviver ao encerramento.
  const p = montaPlanilha([ev('venceu', daquiA(-1), 'ativo')],
    [pr('venceu', 'm1', 'Aguardando'), pr('venceu', 'm2', 'Aguardando')]);
  const { contexto } = carregaCodeGs(p);
  contexto.salvarPresenca({ eventoId: 'venceu', membroId: 'm1', status: 'saude' });
  contexto.salvarPresenca({ eventoId: 'venceu', membroId: 'm2', status: 'viagem' });
  confere('grava Saude e Viagem na planilha', coluna(p, 'Presencas', 4), ['Saude', 'Viagem']);
  contexto.encerrarEventosVencidos();
  confere('encerrar não transforma Saude e Viagem em falta', coluna(p, 'Presencas', 4), ['Saude', 'Viagem']);
  confere('a planilha lê de volta as chaves certas',
    ['Saude', 'Viagem'].map(r => contexto.statusParaChave(r)), ['saude', 'viagem']);
}

log('');
log('=== reabrir devolve quem não respondeu pra Aguardando ===');
{
  // Encerrar sem querer e reabrir deixava a falta valendo num evento que
  // ainda nem aconteceu. Na convocação colada a falta veio do texto e fica.
  const colado = ev('colado', daquiA(3), 'ativo'); colado[10] = 'texto da convocação';
  const p = montaPlanilha([ev('reaberto', daquiA(3), 'encerrado'), colado],
    [pr('reaberto', 'm1', 'Infracional'), pr('reaberto', 'm2', 'Confirmado'), pr('colado', 'm1', 'Infracional')]);
  const { contexto } = carregaCodeGs(p);
  contexto.salvarEvento({ id: 'reaberto', nome: 'Evento reaberto', data: daquiA(3), categoria: 'barra', status: 'ativo' });
  contexto.salvarEvento({ id: 'colado', nome: 'Evento colado', data: daquiA(3), categoria: 'barra', status: 'ativo' });
  const status = coluna(p, 'Presencas', 4);
  confere('reabrir volta a falta pra Aguardando', status[0], 'Aguardando');
  confere('quem confirmou continua Confirmado', status[1], 'Confirmado');
  confere('na convocação colada a falta fica', status[2], 'Infracional');
  contexto.salvarEvento({ id: 'reaberto', nome: 'Evento reaberto', data: daquiA(3), categoria: 'barra', status: 'encerrado' });
  confere('encerrar de novo converte de novo', coluna(p, 'Presencas', 4)[0], 'Infracional');
}

log('');
log('=== rodar de novo não estraga nada ===');
{
  // O gatilho é diário e o encerramento manual está no menu da planilha, então
  // duas passadas no mesmo dia acontecem. A segunda tem que ser inofensiva.
  const p = montaPlanilha([ev('venceu', daquiA(-1), 'ativo')],
    [pr('venceu', 'm1', 'Aguardando'), pr('venceu', 'm2', 'Confirmado')]);
  const { contexto } = carregaCodeGs(p);
  contexto.encerrarEventosVencidos();
  const depoisDaPrimeira = JSON.stringify(p.abas.Presencas.dados);
  const segunda = contexto.encerrarEventosVencidos();
  confere('a segunda passada não encerra nada', segunda.encerrados, 0);
  confere('as presenças ficam iguais', JSON.stringify(p.abas.Presencas.dados), depoisDaPrimeira);
}

log('');
log('=== o gatilho ===');
{
  const p = montaPlanilha([], []);
  const { contexto, gatilhos } = carregaCodeGs(p);
  const primeira = contexto.instalarGatilhoDeEncerramento();
  confere('instala um gatilho', gatilhos.length, 1);
  confere('apontando pro encerramento', gatilhos[0].getHandlerFunction(), 'encerrarEventosVencidos');
  confere('na primeira vez não apaga nada', primeira.gatilhosApagados, 0);
  // Rodar de novo tem que TROCAR, não acumular: dois gatilhos fariam o
  // trabalho em duplicata e bagunçariam o log.
  const segunda = contexto.instalarGatilhoDeEncerramento();
  confere('rodar de novo continua com um só', gatilhos.length, 1);
  confere('e diz que substituiu o anterior', segunda.gatilhosApagados, 1);
}

log('');
log('=== o menu da planilha ===');
{
  // O gatilho e o "encerrar agora" só existem, para quem usa, como item de
  // menu: ligar o encerramento sem abrir o editor do Apps Script depende
  // deles estarem aqui. Escrever a função e esquecer de registrar no onOpen
  // não quebra nada — o menu só aparece menor, e o passo fica impossível de
  // achar. Foi o que aconteceu na primeira versão disto.
  const p = montaPlanilha([], []);
  const { contexto, itensDeMenu } = carregaCodeGs(p);
  contexto.onOpen();
  const funcoes = itensDeMenu.map(([, fn]) => fn);
  confere('tem "encerrar agora"', funcoes.includes('encerrarEventosVencidosManual'), true);
  confere('tem "ligar o automático"', funcoes.includes('instalarGatilhoDeEncerramentoManual'), true);
  confere('tem "fazer backup agora"', funcoes.includes('fazerBackupManual'), true);
  // Item apontando pra função que não existe não dá erro na hora de montar o
  // menu: só falha quando alguém clica.
  const orfaos = funcoes.filter(fn => typeof contexto[fn] !== 'function');
  confere('todo item aponta pra uma função que existe', orfaos, []);
}

log('');
log('=== permissao: quem pode gravar na planilha ===');
{
  // Ate 21/09/2026 qualquer um com a URL do Web App (que e publica, vive no
  // js/nucleo/api.js) podia apagar um evento digitando-a no navegador. O PIN
  // so decidia qual TELA o app desenhava. Estes testes existem pra isso nao
  // voltar sem ninguem perceber.
  const PINS = { PIN_REGIONAL: '0418', PIN_BARRA: '1801', PIN_RECREIO: '1805' };
  const monta = () => {
    const p = montaPlanilha([ev('alvo', daquiA(3), 'ativo')], []);
    return { p, ...carregaCodeGs(p, { ...PINS }) };
  };
  const existeAlvo = (p) => coluna(p, 'Eventos', 0).includes('alvo');

  // --- sem PIN nenhum: recusa, e o evento continua la ---
  {
    const { p, contexto } = monta();
    const r = contexto.executar('eventoRemover', { id: 'alvo' });
    confere('sem PIN, a remocao e recusada', r.ok, false);
    confere('e o evento continua na planilha', existeAlvo(p), true);
  }

  // --- PIN errado: idem ---
  {
    const { p, contexto } = monta();
    const r = contexto.executar('eventoRemover', { id: 'alvo', escopo: 'barra', pin: '9999' });
    confere('PIN errado tambem e recusado', r.ok, false);
    confere('e o evento continua na planilha', existeAlvo(p), true);
  }

  // --- PIN certo da divisao: passa ---
  {
    const { p, contexto } = monta();
    const r = contexto.executar('eventoRemover', { id: 'alvo', escopo: 'barra', pin: '1801' });
    confere('com o PIN da divisao, remove', r.ok, true);
    confere('e o evento sai da planilha', existeAlvo(p), false);
  }

  // --- o Regional e chave-mestra, inclusive aqui ---
  {
    const { p, contexto } = monta();
    const r = contexto.executar('eventoRemover', { id: 'alvo', escopo: 'barra', pin: '0418' });
    confere('o PIN Regional abre qualquer divisao', r.ok, true);
    confere('e o evento sai da planilha', existeAlvo(p), false);
  }

  // --- PIN de OUTRA divisao nao serve pro escopo declarado ---
  {
    const { contexto } = monta();
    const r = contexto.executar('eventoRemover', { id: 'alvo', escopo: 'barra', pin: '1805' });
    confere('PIN de outra divisao nao vale', r.ok, false);
  }

  // --- a confirmacao de presenca NAO pode ter sido protegida ---
  // A tela do membro e publica, sem PIN. Se ela entrar na lista por engano,
  // o app quebra pra todo o clube - e essa e a unica coisa que ele faz.
  {
    const { contexto } = monta();
    const r = contexto.executar('presenca', {
      eventoId: 'alvo', membroId: 'm1', status: 'confirmado',
      direto: false, destacado: false, acompanhado: false,
    });
    confere('confirmar presenca continua sem pedir PIN', r.ok, true);
  }

  // --- as leituras continuam publicas ---
  {
    const { contexto } = monta();
    confere('ler os dados continua publico', contexto.executar('dados', {}).ok, true);
    confere('o rank continua publico', contexto.executar('rankPresenca', { janela: 'sempre' }).ok, true);
  }

  // --- toda acao protegida e de fato barrada, uma a uma ---
  {
    const { contexto } = monta();
    const passaram = contexto.ACOES_PROTEGIDAS.filter(a => contexto.executar(a, {}).ok !== false);
    confere('nenhuma acao protegida passa sem PIN', passaram, []);
  }

  // --- e a lista cobre tudo que grava ---
  // Um "if (action === 'x') return comTrava(...)" novo no executar() que nao
  // entre na lista nasce desprotegido, e nada avisaria. Esta conferencia le o
  // proprio Code.gs e cobra a lista.
  {
    const fonte = fs.readFileSync(CODE_GS, 'utf8');
    const { contexto } = monta();
    const gravam = [...fonte.matchAll(/if \(action === '([a-zA-Z]+)'\) return comTrava/g)].map(m => m[1]);
    // As gravacoes publicas de proposito: a presenca, a ficha do pretendente
    // (quem preenche e de fora do clube, nao tem PIN) e o link
    // Atualizar-cadastro (o irmao completa a propria carteirinha, so campo vazio).
    const PUBLICAS = ['presenca', 'admissaoEnviar', 'cadastroCompletar'];
    const desprotegidas = gravam.filter(a => !PUBLICAS.includes(a) && !contexto.ACOES_PROTEGIDAS.includes(a));
    confere('toda acao que grava esta na lista (menos presenca e a ficha de admissao)', desprotegidas, []);
  }
}

log('');
log('=== estoque ADM do Regional: entradas, saidas, saldo e historico ===');
{
  const p = montaPlanilha([], []);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo', 'Situacao', 'Situacao Desde', 'Entrada'],
    ['m1', 'Costa', 'X', 'Barra - RJ4', '', '', '', '', '2026-01-01']]);
  const props = { PIN_REGIONAL:'0418', PIN_BARRA:'1234' };
  const { contexto } = carregaCodeGs(p, props);
  const cred = { escopo:'regional', pin:'0418' };
  const tentar = (fn) => { try { const r = fn(); return r.ok === false ? r.erro : 'ok'; } catch (e) { return e.message; } };

  confere('ler sem PIN e recusado', contexto.executar('estoqueAdm', {}).ok, false);
  confere('PIN Regional dentro de uma divisao nao abre este estoque',
    tentar(() => contexto.executar('estoqueAdm', { escopo:'barra', pin:'0418' })),
    'O Estoque ADM e exclusivo do Regional');
  confere('o estoque nasce vazio', contexto.executar('estoqueAdm', cred).itens, []);

  let r = contexto.executar('estoqueAdmMovimentar', {
    ...cred, tipo:'entrada', materialNome:'Rádio', quantidade:10, data:daquiA(-2), observacao:'Compra inicial',
  });
  const materialId = r.itens[0].id;
  confere('entrada nova cadastra o material e soma o saldo',
    [r.itens[0].nome, r.itens[0].quantidade, r.movimentos.length], ['Rádio', 10, 1]);
  confere('as duas abas nascem com cabecalhos legiveis',
    [p.abas.EstoqueADMItens.dados[0], p.abas.EstoqueADMMovimentacoes.dados[0]],
    [Array.from(contexto.CAB_ESTOQUE_ADM_ITENS), Array.from(contexto.CAB_ESTOQUE_ADM_MOV)]);

  r = contexto.executar('estoqueAdmMovimentar', {
    ...cred, tipo:'entrada', materialNome:' radio ', quantidade:2, data:daquiA(-1),
  });
  confere('nome repetido sem acento reutiliza o mesmo material', [r.itens.length, r.itens[0].quantidade], [1, 12]);

  r = contexto.executar('estoqueAdmMovimentar', {
    ...cred, tipo:'saida', materialId, quantidade:3, data:daquiA(-1), destinoTipo:'divisao', destinoId:'barra',
  });
  confere('saida para divisao desconta e guarda o nome do destino',
    [r.itens[0].quantidade, r.movimentos[0].destinoNome], [9, 'Barra - RJ4']);
  r = contexto.executar('estoqueAdmMovimentar', {
    ...cred, tipo:'saida', materialId, quantidade:2, data:daquiA(-1), destinoTipo:'membro', destinoId:'m1',
  });
  confere('saida para integrante desconta e guarda o nome',
    [r.itens[0].quantidade, r.movimentos[0].destinoNome], [7, 'Costa']);

  confere('nao deixa retirar acima do saldo',
    tentar(() => contexto.executar('estoqueAdmMovimentar', {
      ...cred, tipo:'saida', materialId, quantidade:8, data:daquiA(-1), destinoTipo:'divisao', destinoId:'barra',
    })), 'Quantidade maior que o saldo disponivel');
  confere('quantidade quebrada e recusada',
    tentar(() => contexto.executar('estoqueAdmMovimentar', {
      ...cred, tipo:'entrada', materialId, quantidade:1.5, data:daquiA(-1),
    })), 'Informe uma quantidade inteira entre 1 e 100000');
  confere('data que nao existe e recusada',
    tentar(() => contexto.executar('estoqueAdmMovimentar', {
      ...cred, tipo:'entrada', materialId, quantidade:1, data:'2026-02-31',
    })), 'Data invalida');
  confere('data futura e recusada',
    tentar(() => contexto.executar('estoqueAdmMovimentar', {
      ...cred, tipo:'entrada', materialId, quantidade:1, data:daquiA(1),
    })), 'A data nao pode ser no futuro');

  const entradaGrande = r.movimentos.filter(m => m.tipo === 'entrada' && m.quantidade === 10)[0];
  confere('entrada ja usada nao pode ser anulada',
    tentar(() => contexto.executar('estoqueAdmAnular', { ...cred, id:entradaGrande.id })),
    'Esta entrada ja cobre materiais retirados e nao pode ser anulada');
  const saidaMembro = r.movimentos.filter(m => m.tipo === 'saida' && m.destinoTipo === 'membro')[0];
  r = contexto.executar('estoqueAdmAnular', { ...cred, id:saidaMembro.id });
  confere('anular uma saida devolve o saldo sem apagar o historico',
    [r.itens[0].quantidade, r.movimentos.length, r.movimentos.find(m => m.id === saidaMembro.id).anulado],
    [9, 4, true]);
  confere('anular de novo e recusado',
    tentar(() => contexto.executar('estoqueAdmAnular', { ...cred, id:saidaMembro.id })),
    'Este lancamento ja foi anulado');

  confere('material antigo, sem tipo, volta com tipo vazio', r.itens[0].tipo, '');
  r = contexto.executar('estoqueAdmMovimentar', {
    ...cred, tipo:'entrada', materialNome:'Colete Amorim', materialTipo:'coletes', quantidade:1, data:daquiA(-1),
  });
  confere('material novo grava o tipo escolhido', r.itens.find(x => x.nome === 'Colete Amorim').tipo, 'coletes');
  r = contexto.executar('estoqueAdmMovimentar', {
    ...cred, tipo:'entrada', materialNome:'Camisa oficial G', materialTipo:'  Camisas ', quantidade:2, data:daquiA(-1),
  });
  confere('material novo com tipo criado grava o texto arrumado', r.itens.find(x => x.nome === 'Camisa oficial G').tipo, 'Camisas');
  r = contexto.executar('estoqueAdmTipo', { ...cred, id:materialId, tipo:'patches' });
  confere('"Onde colocar?" grava o tipo sem mexer no saldo',
    [r.itens.find(x => x.id === materialId).tipo, r.itens.find(x => x.id === materialId).quantidade], ['patches', 9]);
  r = contexto.executar('estoqueAdmTipo', { ...cred, id:materialId, tipo:'camisas' });
  confere('tipo criado com outra grafia reaproveita a gravada', r.itens.find(x => x.id === materialId).tipo, 'Camisas');
  r = contexto.executar('estoqueAdmTipo', { ...cred, id:materialId, tipo:'COLETES' });
  confere('nome de tipo fixo vira a chave dele', r.itens.find(x => x.id === materialId).tipo, 'coletes');
  r = contexto.executar('estoqueAdmTipo', { ...cred, id:materialId, tipo:'=Bonés' });
  confere('comeco de formula e tirado', r.itens.find(x => x.id === materialId).tipo, 'Bonés');
  confere('trocar tipo pede um tipo',
    tentar(() => contexto.executar('estoqueAdmTipo', { ...cred, id:materialId, tipo:'   ' })), 'Escolha o tipo do material');
  confere('trocar tipo de material que nao existe',
    tentar(() => contexto.executar('estoqueAdmTipo', { ...cred, id:'nao-existe', tipo:'coletes' })), 'Material nao encontrado');
  confere('trocar tipo sem PIN e recusado', contexto.executar('estoqueAdmTipo', { id:materialId, tipo:'coletes' }).ok, false);
  confere('trocar tipo de dentro de uma divisao e recusado',
    tentar(() => contexto.executar('estoqueAdmTipo', { escopo:'barra', pin:'0418', id:materialId, tipo:'coletes' })),
    'O Estoque ADM e exclusivo do Regional');

  // Excluir de vez: so o anulado (17/11/2026).
  {
    const ex = contexto.executar('estoqueAdm', cred).movimentos;
    const valendo = ex.find(m => !m.anulado);
    confere('excluir um lançamento que vale é recusado', tentar(() => contexto.executar('estoqueAdmExcluir', { ...cred, id: valendo.id })),
      'So lancamento anulado pode ser excluido. Anule primeiro');
    const anulado = ex.find(m => m.anulado);
    const saldoAntes = contexto.executar('estoqueAdm', cred).itens.map(x => x.quantidade);
    confere('excluir pela Barra é recusado', tentar(() => contexto.executar('estoqueAdmExcluir', { escopo:'barra', pin:'1234', id: anulado.id })), 'O Estoque ADM e exclusivo do Regional');
    const depois = contexto.executar('estoqueAdmExcluir', { ...cred, id: anulado.id });
    confere('o anulado some do livro', depois.movimentos.some(m => m.id === anulado.id), false);
    confere('e o saldo não muda', depois.itens.map(x => x.quantidade), saldoAntes);
  }
}

log('');
log('=== Estoque ADM: o X que remove material zerado (10/12/2026) ===');
{
  const p = montaPlanilha([], []);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo', 'Situacao', 'Situacao Desde', 'Entrada'],
    ['m1', 'Costa', 'X', 'Barra - RJ4', '', '', '', '', '2026-01-01']]);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL:'0418', PIN_BARRA:'1234' });
  const cred = { escopo:'regional', pin:'0418' };
  const tentar = (fn) => { try { const r = fn(); return r.ok === false ? r.erro : 'ok'; } catch (e) { return e.message; } };
  const X = (acao, params) => contexto.executar(acao, { ...cred, ...params });

  let r = X('estoqueAdmMovimentar', { tipo:'entrada', materialNome:'Colete Sushiman', materialTipo:'coletes', quantidade:1, data:daquiA(0) });
  const sushi = r.itens[0].id;
  confere('material com saldo nao pode ser removido', tentar(() => X('estoqueAdmRemover', { id:sushi })), 'So material zerado pode ser removido');
  r = X('estoqueAdmMovimentar', { tipo:'saida', materialId:sushi, quantidade:1, data:daquiA(0), destinoTipo:'membro', destinoId:'m1' });
  r = X('pendenciaAdmSalvar', { tipo:'entrega', materialId:sushi, quantidade:1, destinoTipo:'membro', destinoId:'m1' });
  confere('pendencia aberta segura o material', tentar(() => X('estoqueAdmRemover', { id:sushi })),
    'Este material tem pendencia aberta. Resolva ou exclua a pendencia antes');
  X('pendenciaAdmExcluir', { id:r.pendencias[0].id });
  confere('pela Barra e recusado', tentar(() => contexto.executar('estoqueAdmRemover', { escopo:'barra', pin:'1234', id:sushi })),
    'O Estoque ADM e exclusivo do Regional');
  confere('sem PIN e recusado', contexto.executar('estoqueAdmRemover', { id:sushi }).ok, false);
  r = X('estoqueAdmRemover', { id:sushi });
  confere('o material sai da lista', r.itens.some(x => x.id === sushi), false);
  confere('os lancamentos dele ficam no historico, com o nome',
    r.movimentos.filter(m => m.materialId === sushi).map(m => [m.tipo, m.material]),
    [['saida', 'Colete Sushiman'], ['entrada', 'Colete Sushiman']]);
  confere('remover de novo: nao encontrado', tentar(() => X('estoqueAdmRemover', { id:sushi })), 'Material nao encontrado');
}

log('');
log('=== Pendências ADM: entregar, encomendar, chegou, lote e reabrir ===');
{
  const p = montaPlanilha([], []);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo', 'Situacao', 'Situacao Desde', 'Entrada'],
    ['m1', 'Costa', 'X', 'Barra - RJ4', '', '', '', '', '2026-01-01'],
    ['m2', 'Amorim', 'IX', 'Oeste - RJ4', '', '', '', '', '2026-01-01']]);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL:'0418', PIN_BARRA:'1234' });
  const cred = { escopo:'regional', pin:'0418' };
  const tentar = (fn) => { try { const r = fn(); return r.ok === false ? r.erro : 'ok'; } catch (e) { return e.message; } };
  const X = (acao, params) => contexto.executar(acao, { ...cred, ...params });
  const pend = (r, nome) => r.pendencias.find(x => x.material === nome);

  confere('salvar sem PIN e recusado', contexto.executar('pendenciaAdmSalvar', { tipo:'tarefa', materialNome:'x' }).ok, false);
  confere('pela Barra e recusado', tentar(() => contexto.executar('pendenciaAdmSalvar', { escopo:'barra', pin:'1234', tipo:'tarefa', materialNome:'x' })),
    'O Estoque ADM e exclusivo do Regional');
  confere('a leitura do estoque ja traz as pendencias (vazias)', X('estoqueAdm', {}).pendencias, []);

  let r = X('estoqueAdmMovimentar', { tipo:'entrada', materialNome:'Colete', materialTipo:'coletes', quantidade:1, data:daquiA(0) });
  const colete = r.itens[0].id;
  r = X('pendenciaAdmSalvar', { tipo:'entrega', materialId:colete, quantidade:1, destinoTipo:'membro', destinoId:'m1', prazo:daquiA(5) });
  const p1 = r.pendencias[0];
  confere('entrega nova: aberta, com o material, o integrante e o prazo',
    [p1.tipo, p1.situacao, p1.materialId, p1.material, p1.quantidade, p1.entregue, p1.destinoNome, p1.prazo],
    ['entrega', 'aberta', colete, 'Colete', 1, 0, 'Costa', daquiA(5)]);
  confere('a aba nasce com o cabecalho', p.abas.PendenciasADM.dados[0], Array.from(contexto.CAB_PENDENCIAS_ADM));
  r = X('pendenciaAdmSalvar', { tipo:'entrega', materialId:colete, quantidade:1, destinoTipo:'divisao', destinoId:'oeste' });
  confere('segunda entrega do mesmo colete (pra divisao)', r.pendencias.length, 2);
  confere('entrega sem pra quem e recusada',
    tentar(() => X('pendenciaAdmSalvar', { tipo:'entrega', materialId:colete, quantidade:1 })), 'Escolha o destino da saida');
  confere('prazo que nao existe e recusado',
    tentar(() => X('pendenciaAdmSalvar', { tipo:'tarefa', materialNome:'Ligar', prazo:'2026-02-31' })), 'Prazo invalido');

  r = X('pendenciaAdmSalvar', { tipo:'entrega', materialNome:' camisa OFICIAL g ', quantidade:3, destinoTipo:'membro', destinoId:'m2' });
  const camisa = pend(r, 'camisa OFICIAL g');
  confere('digitada, sem o material no estoque: fica so o nome', [camisa.materialId, camisa.quantidade], ['', 3]);
  confere('entregar o que nao esta no estoque e recusado',
    tentar(() => X('pendenciaAdmEntregar', { itens: JSON.stringify([{ id:camisa.id, quantidade:1 }]), op:'a1' })),
    'camisa OFICIAL g ainda nao esta no Estoque ADM');

  r = X('pendenciaAdmSituacao', { acao:'encomendar', ids:camisa.id });
  confere('encomendar grava a situacao e a data', [pend(r, 'camisa OFICIAL g').situacao, pend(r, 'camisa OFICIAL g').encomendadoEm], ['encomendado', daquiA(0)]);
  r = X('pendenciaAdmChegou', { id:camisa.id, quantidade:2, op:'c1', materialTipo:'Camisas' });
  const camisaDepois = pend(r, 'camisa OFICIAL g');
  const itemCamisa = r.itens.find(x => x.nome === 'camisa OFICIAL g');
  confere('chegou: cria o material, lanca a entrada e volta pra aberta',
    [itemCamisa.quantidade, itemCamisa.tipo, camisaDepois.materialId, camisaDepois.situacao],
    [2, 'Camisas', itemCamisa.id, 'aberta']);
  r = X('pendenciaAdmChegou', { id:camisa.id, quantidade:2, op:'c1' });
  confere('chegou repetido (mesmo codigo) nao lanca de novo', r.itens.find(x => x.nome === 'camisa OFICIAL g').quantidade, 2);

  confere('entregar mais do que falta e recusado',
    tentar(() => X('pendenciaAdmEntregar', { itens: JSON.stringify([{ id:camisa.id, quantidade:4 }]), op:'e0' })),
    'camisa OFICIAL g (Amorim): so faltam 3');
  r = X('pendenciaAdmEntregar', { itens: JSON.stringify([{ id:camisa.id, quantidade:2 }]), op:'e1' });
  const parcial = pend(r, 'camisa OFICIAL g');
  confere('entrega parcial: tira do estoque, soma no entregue e continua aberta',
    [r.itens.find(x => x.nome === 'camisa OFICIAL g').quantidade, parcial.entregue, parcial.situacao],
    [0, 2, 'aberta']);
  confere('a saida vai pro livro do estoque pro integrante',
    [r.movimentos[0].tipo, r.movimentos[0].quantidade, r.movimentos[0].destinoNome], ['saida', 2, 'Amorim']);
  r = X('pendenciaAdmEntregar', { itens: JSON.stringify([{ id:camisa.id, quantidade:2 }]), op:'e1' });
  confere('entrega repetida (mesmo codigo) nao tira de novo', pend(r, 'camisa OFICIAL g').entregue, 2);

  // O lote: 2 coletes pedidos, 1 no estoque - nenhum sai.
  const [pa, pb] = r.pendencias.filter(x => x.material === 'Colete');
  const saldoAntes = r.itens.find(x => x.id === colete).quantidade;
  confere('lote acima do saldo: nada e gravado',
    tentar(() => X('pendenciaAdmEntregar', { itens: JSON.stringify([{ id:pa.id, quantidade:1 }, { id:pb.id, quantidade:1 }]), op:'l1' })),
    'Nao tem Colete suficiente: pedido 2, saldo 1');
  r = X('estoqueAdm', {});
  confere('...e o saldo e as pendencias ficam como estavam',
    [r.itens.find(x => x.id === colete).quantidade, r.pendencias.filter(x => x.situacao === 'resolvida').length], [saldoAntes, 0]);
  r = X('pendenciaAdmEntregar', { itens: [{ id:pa.id, quantidade:1 }], op:'l2' });
  confere('entrega completa resolve pelo estoque',
    [r.pendencias.find(x => x.id === pa.id).situacao, r.pendencias.find(x => x.id === pa.id).como, r.pendencias.find(x => x.id === pa.id).resolvidaEm],
    ['resolvida', 'estoque', daquiA(0)]);

  confere('editar a resolvida e recusado',
    tentar(() => X('pendenciaAdmSalvar', { id:pa.id, materialId:colete, quantidade:1, destinoTipo:'membro', destinoId:'m1' })),
    'Esta pendencia ja foi resolvida. Reabra antes de editar');
  confere('excluir a resolvida e recusado',
    tentar(() => X('pendenciaAdmExcluir', { id:pa.id })), 'Pendencia resolvida nao pode ser excluida. Reabra antes, se foi engano');
  r = X('pendenciaAdmSituacao', { acao:'reabrir', ids:pa.id });
  confere('reabrir volta inteira e nao mexe no estoque',
    [r.pendencias.find(x => x.id === pa.id).situacao, r.pendencias.find(x => x.id === pa.id).entregue, r.itens.find(x => x.id === colete).quantidade],
    ['aberta', 0, 0]);

  r = X('pendenciaAdmSalvar', { tipo:'tarefa', materialNome:'=Cobrar patch', prazo:daquiA(-1) });
  const tarefa = pend(r, 'Cobrar patch');
  confere('tarefa sem pra quem; comeco de formula sai', [tarefa.tipo, tarefa.destinoTipo, tarefa.quantidade], ['tarefa', '', 0]);
  confere('encomendar uma tarefa e recusado',
    tentar(() => X('pendenciaAdmSituacao', { acao:'encomendar', ids:tarefa.id })), 'Cobrar patch: isso so vale pra entrega');
  confere('lote com uma errada: nada muda',
    tentar(() => X('pendenciaAdmSituacao', { acao:'encomendar', ids:[pb.id, tarefa.id].join(',') })), 'Cobrar patch: isso so vale pra entrega');
  confere('...a entrega do lote continua aberta', X('estoqueAdm', {}).pendencias.find(x => x.id === pb.id).situacao, 'aberta');
  r = X('pendenciaAdmSituacao', { acao:'concluir', ids:tarefa.id });
  confere('concluir a tarefa', [pend(r, 'Cobrar patch').situacao, pend(r, 'Cobrar patch').como], ['resolvida', 'concluida']);
  r = X('pendenciaAdmSituacao', { acao:'entregueFora', ids:pb.id });
  confere('entregue fora do estoque nao mexe no saldo',
    [r.pendencias.find(x => x.id === pb.id).como, r.itens.find(x => x.id === colete).quantidade], ['fora', 0]);

  confere('editar pra quantidade que ja saiu e recusado',
    tentar(() => X('pendenciaAdmSalvar', { id:camisa.id, materialNome:'Camisa oficial G', quantidade:2, destinoTipo:'membro', destinoId:'m2' })),
    'Ja foram entregues 2. A quantidade tem de ser maior que isso');
  r = X('pendenciaAdmSalvar', { id:camisa.id, materialNome:'camisa oficial g', quantidade:4, destinoTipo:'membro', destinoId:'m2' });
  confere('editar com o nome de um material que existe liga nele', [pend(r, 'camisa OFICIAL g').materialId, pend(r, 'camisa OFICIAL g').quantidade],
    [r.itens.find(x => x.nome === 'camisa OFICIAL g').id, 4]);
  r = X('pendenciaAdmExcluir', { id:camisa.id });
  confere('excluir a aberta', r.pendencias.some(x => x.id === camisa.id), false);
}

log('');
log('=== Pendências ADM, etapa 2: kits, sugestões e devolução ===');
{
  const p = montaPlanilha([], []);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo', 'Situacao', 'Situacao Desde', 'Entrada'],
    ['m1', 'Costa', 'X', 'Barra - RJ4', '', '', '', '', '2026-01-01']]);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL:'0418', PIN_BARRA:'1234' });
  const reg = { escopo:'regional', pin:'0418' };
  const barra = { escopo:'barra', pin:'1234' };
  const tentar = (fn) => { try { const r = fn(); return r.ok === false ? r.erro : 'ok'; } catch (e) { return e.message; } };
  const X = (acao, params) => contexto.executar(acao, { ...reg, ...params });
  const sugestoes = () => X('estoqueAdm', {}).sugestoes;

  let r = X('estoqueAdm', {});
  confere('sem nada gravado: kits vazios (vale o padrão no app) e sem sugestões', [r.kits, r.sugestoes], [{}, []]);

  // Entrou pela Barra: a sugestao nasce mesmo sem o Regional.
  const novo = contexto.executar('membroSalvar', { ...barra, nome:'Novato', grau:'X', divisao:'Barra - RJ4', entrada:daquiA(0) });
  confere('o cadastro novo segue funcionando', novo.ok, true);
  confere('integrante novo vira sugestão de entrada (kit padrão: camisa)',
    sugestoes().map(s => [s.motivo, s.membro, s.divisao, s.grau]), [['entrada', 'Novato', 'Barra - RJ4', 'X']]);

  confere('kit desconhecido é recusado', tentar(() => X('pendenciaAdmKitSalvar', { kit:'grau-XI', itens:'[]' })), 'Kit desconhecido');
  r = X('pendenciaAdmKitSalvar', { kit:'grau-IX', itens: JSON.stringify([{ material:'Patch IX', quantidade:1, seTiver:true }]) });
  confere('kit do grau gravado (seTiver só vale na saída)', r.kits['grau-IX'], [{ material:'Patch IX', materialId:'', quantidade:1, seTiver:false }]);

  contexto.executar('membroSalvar', { ...barra, id:'m1', nome:'Costa', grau:'IX', divisao:'Barra - RJ4' });
  confere('subiu de X pra IX: sugestão do kit do grau', sugestoes().filter(s => s.motivo === 'grau').map(s => [s.membro, s.grau]), [['Costa', 'IX']]);
  contexto.executar('membroSalvar', { ...barra, id:'m1', nome:'Costa', grau:'X', divisao:'Barra - RJ4' });
  contexto.executar('membroSalvar', { ...barra, id:'m1', nome:'Costa', grau:'IX', divisao:'Barra - RJ4' });
  confere('descer não sugere, e subir de novo não repete a aberta', sugestoes().filter(s => s.motivo === 'grau').length, 1);
  contexto.executar('membroSalvar', { ...barra, id:'m1', nome:'Costa', grau:'VIII', divisao:'Barra - RJ4' });
  confere('subir pra um grau de kit vazio não sugere', sugestoes().filter(s => s.motivo === 'grau').length, 1);

  // Criar a da entrada, escolhendo o tamanho.
  X('estoqueAdmMovimentar', { tipo:'entrada', materialNome:'Camisa oficial G', materialTipo:'Camisas', quantidade:3, data:daquiA(0) });
  const camisaG = X('estoqueAdm', {}).itens.find(x => x.nome === 'Camisa oficial G').id;
  const sEntrada = sugestoes().find(s => s.motivo === 'entrada');
  confere('criar sem item é recusado', tentar(() => X('pendenciaAdmSugestaoCriar', { id:sEntrada.id, itens:'[]' })), 'Marque pelo menos um item, ou toque em Ignorar');
  r = X('pendenciaAdmSugestaoCriar', { id:sEntrada.id, itens: JSON.stringify([{ materialId:camisaG, quantidade:1 }]) });
  const pe = r.pendencias.find(x => x.destinoNome === 'Novato');
  confere('a sugestão vira entrega pro integrante e sai da lista',
    [pe.tipo, pe.material, pe.observacao, r.sugestoes.some(s => s.id === sEntrada.id)], ['entrega', 'Camisa oficial G', 'Entrou no clube', false]);
  r = X('pendenciaAdmSugestaoCriar', { id:sEntrada.id, itens: JSON.stringify([{ materialId:camisaG, quantidade:1 }]) });
  confere('criar de novo (reenvio) não duplica', r.pendencias.filter(x => x.destinoNome === 'Novato').length, 1);

  const sGrau = sugestoes().find(s => s.motivo === 'grau');
  r = X('pendenciaAdmSugestaoIgnorar', { id:sGrau.id });
  confere('ignorar tira a sugestão sem criar nada', [r.sugestoes.length, r.pendencias.length], [0, 1]);

  // Saiu: a devolucao, mesmo ele ja fora do cadastro.
  const desl = contexto.executar('membroMovimentar', { ...barra, membroId:'m1', tipo:'desligamento', data:daquiA(0) });
  confere('o desligamento segue funcionando', desl.ok, true);
  const sSaida = sugestoes().find(s => s.motivo === 'saida');
  confere('desligado vira sugestão de devolução', [sSaida.membro, sSaida.membroId], ['Costa', 'm1']);
  r = X('pendenciaAdmSugestaoCriar', { id:sSaida.id, itens: JSON.stringify([{ materialNome:'1º Colete Costa', quantidade:1 }, { materialId:camisaG, quantidade:1 }]) });
  const devs = r.pendencias.filter(x => x.tipo === 'devolucao');
  confere('as devoluções nascem pra quem saiu, sem passar pelo cadastro',
    devs.map(d => [d.material, d.destinoNome, d.destinoId, d.situacao]),
    [['1º Colete Costa', 'Costa', 'm1', 'aberta'], ['Camisa oficial G', 'Costa', 'm1', 'aberta']]);
  confere('entregar uma devolução é recusado',
    tentar(() => X('pendenciaAdmEntregar', { itens: JSON.stringify([{ id:devs[1].id, quantidade:1 }]) })), 'Camisa oficial G (Costa): isso so vale pra entrega');
  const saldoCamisa = X('estoqueAdm', {}).itens.find(x => x.id === camisaG).quantidade;
  r = X('pendenciaAdmReceber', { itens: JSON.stringify([{ id:devs[0].id, volta:false }, { id:devs[1].id, volta:true }]), op:'r1' });
  confere('recebido: a camisa volta pro estoque, o colete só fecha',
    [r.pendencias.find(x => x.id === devs[0].id).como, r.pendencias.find(x => x.id === devs[1].id).como,
      r.itens.find(x => x.id === camisaG).quantidade - saldoCamisa, r.itens.some(x => x.nome === '1º Colete Costa')],
    ['guardado', 'estoque', 1, false]);
  r = X('pendenciaAdmReceber', { itens: JSON.stringify([{ id:devs[0].id, volta:false }, { id:devs[1].id, volta:true }]), op:'r1' });
  confere('recebido repetido (mesmo código) não lança de novo', r.itens.find(x => x.id === camisaG).quantidade - saldoCamisa, 1);
  confere('receber de novo (outro código) é recusado',
    tentar(() => X('pendenciaAdmReceber', { itens: JSON.stringify([{ id:devs[1].id, volta:true }]), op:'r2' })), 'Camisa oficial G (Costa) ja foi recebida');
}

log('');
log('=== Pendências ADM, etapa 2: kit vazio, remover e editar devolução ===');
{
  const p = montaPlanilha([], []);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo', 'Situacao', 'Situacao Desde', 'Entrada'],
    ['m1', 'Costa', 'X', 'Barra - RJ4', '', '', '', '', '2026-01-01']]);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL:'0418', PIN_BARRA:'1234' });
  const reg = { escopo:'regional', pin:'0418' };
  const X = (acao, params) => contexto.executar(acao, { ...reg, ...params });
  X('pendenciaAdmKitSalvar', { kit:'entrada', itens:'[]' });
  contexto.executar('membroSalvar', { ...reg, nome:'Sem kit', grau:'X', divisao:'Barra - RJ4' });
  confere('kit de entrada esvaziado: nada sugerido', X('estoqueAdm', {}).sugestoes, []);
  X('pendenciaAdmKitSalvar', { kit:'entrada', itens: JSON.stringify([{ material:'Camisa oficial', quantidade:1 }]) });
  const errado = contexto.executar('membroSalvar', { ...reg, nome:'Errado', grau:'X', divisao:'Barra - RJ4' });
  confere('cadastro novo sugere de novo com o kit cheio', X('estoqueAdm', {}).sugestoes.length, 1);
  contexto.executar('membroRemover', { ...reg, id:errado.id });
  confere('remover o cadastro feito errado leva a sugestão junto', X('estoqueAdm', {}).sugestoes, []);

  // Devolucao lancada a mao, editada depois que ele saiu.
  let r = X('pendenciaAdmSalvar', { tipo:'devolucao', materialNome:'Bandeira', quantidade:1, destinoTipo:'membro', destinoId:'m1' });
  const dev = r.pendencias[0];
  contexto.executar('membroMovimentar', { ...reg, membroId:'m1', tipo:'desligamento' });
  r = X('pendenciaAdmSalvar', { id:dev.id, materialNome:'Bandeira RJ4', quantidade:2, destinoTipo:'membro', destinoId:'m1' });
  confere('editar a devolução de quem saiu mantém quem devolve', [r.pendencias[0].material, r.pendencias[0].quantidade, r.pendencias[0].destinoNome],
    ['Bandeira RJ4', 2, 'Costa']);
}

log('');
log('=== estoque ADM: aba antiga, sem a coluna Tipo ===');
{
  const p = montaPlanilha([], []);
  p.abas.EstoqueADMItens = novaAba('EstoqueADMItens', [['ID', 'Material', 'Criado em'], ['x1', 'Bandeira RJ4', '01/11/2026']]);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL:'0418' });
  const r = contexto.executar('estoqueAdmTipo', { escopo:'regional', pin:'0418', id:'x1', tipo:'bandeiras' });
  confere('a coluna Tipo nasce sozinha e o tipo fica gravado',
    [p.abas.EstoqueADMItens.dados[0][3], r.itens[0].tipo], ['Tipo', 'bandeiras']);
}

log('');
log('=== Rank de Insights: os números de cada divisão ===');
{
  // O caso real de 25/09/2026, na Gardênia: 4 integrantes, 7 rodadas, 3
  // "Sim" ao todo. A media por rodada (0,43) virava 0 arredondada, e o
  // grafico da divisao saia todo vermelho ao lado de um "11%" certo.
  const membrosG = ['g1', 'g2', 'g3', 'g4'];
  const rodadas = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7'];
  const sim = new Set(['r1|g1', 'r3|g2', 'r6|g1']);
  const p = montaPlanilha([], []);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo'],
    ...membrosG.map(id => [id, 'Membro ' + id, 'X', 'Gardênia - RJ4', '', ''])]);
  p.abas.InsightRodadas = novaAba('InsightRodadas', [['ID', 'Data', 'Criado em'],
    ...rodadas.map((r, i) => [r, `2026-09-0${i + 1}`, ''])]);
  p.abas.InsightPresencas = novaAba('InsightPresencas', [['ID Rodada', 'ID Membro', 'Membro', 'Divisao', 'Fez'],
    ...rodadas.flatMap(r => membrosG.map(m => [r, m, 'Membro ' + m, 'Gardênia - RJ4', sim.has(r + '|' + m) ? 'Sim' : 'Nao']))]);
  const { contexto } = carregaCodeGs(p);
  const r = contexto.executar('insightEstatisticas', {});
  const g = r.divisoes.find(d => d.chave === 'gardenia');
  confere('manda as somas exatas (3 de 28)', [g.fez, g.marcacoes], [3, 28]);
  confere('o percentual continua 11%', g.percentual, 11);
  confere('a média por rodada não vira 0', [g.mediaPorRodada, g.mediaTotalPorRodada], [0.4, 4]);
  const vazia = r.divisoes.find(d => d.chave === 'barra');
  confere('divisão sem rodada nenhuma vem zerada', [vazia.fez, vazia.marcacoes, vazia.percentual], [0, 0, null]);
}

log('');
log('=== Insight: grau VIII pra cima não faz mais (regra do clube, 07/12/2026) ===');
{
  const p = montaPlanilha([], []);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo'],
    ['x1', 'Dez', 'X', 'Barra - RJ4', '', ''], ['x2', 'Nove', 'IX', 'Barra - RJ4', '', ''],
    ['x3', 'Oito', 'VIII', 'Barra - RJ4', '', ''], ['x4', 'Sete', 'VII', 'Oeste - RJ4', '', ''],
    ['x5', 'Seis', 'VI', 'Oeste - RJ4', '', 'Social'], ['x6', 'SemGrau', '', 'Oeste - RJ4', '', '']]);
  // Uma rodada antiga, de quando o Oito ainda era IX.
  p.abas.InsightRodadas = novaAba('InsightRodadas', [['ID', 'Data', 'Criado em'], ['r1', '2026-11-01', '']]);
  p.abas.InsightPresencas = novaAba('InsightPresencas', [['ID Rodada', 'ID Membro', 'Membro', 'Divisao', 'Fez'],
    ['r1', 'x1', 'Dez', 'Barra - RJ4', 'Sim'], ['r1', 'x3', 'Oito', 'Barra - RJ4', 'Sim']]);
  // O Oito tinha sido tirado a mao antes de subir: nao aparece mais em "Fora do Insight".
  p.abas.InsightExcluidos = novaAba('InsightExcluidos', [['ID Membro', 'Nome', 'Removido em'], ['x3', 'Oito', '']]);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL: '0418' });
  const reg = { escopo: 'regional', pin: '0418' };

  const est = contexto.executar('insightEstatisticas', {});
  confere('na lista e no rank, só IX, X e grau em branco', est.membros.map(m => m.id).sort(), ['x1', 'x2', 'x6']);
  confere('quem subiu de grau sai de "Fora do Insight"', est.excluidos.map(m => m.id), []);
  const barra = est.divisoes.find(d => d.chave === 'barra');
  confere('a rodada antiga dele continua somando na divisão', [barra.fez, barra.marcacoes], [2, 2]);

  const nova = contexto.executar('insightSalvar', { ...reg, marcacoes: JSON.stringify({ x1: true }) });
  const daNova = p.abas.InsightPresencas.dados.filter(l => l[0] === nova.id).map(l => l[1]).sort();
  confere('a rodada nova nasce só com IX, X e grau em branco', daNova, ['x1', 'x2', 'x6']);
  confere('e a antiga fica como estava', p.abas.InsightPresencas.dados.filter(l => l[0] === 'r1').map(l => l[1]), ['x1', 'x3']);

  const oito = contexto.executar('relatorioIndividual', { membroId: 'x3' });
  confere('no Relatório individual: fora, mas com o histórico', [oito.insight.elegivel, oito.insight.saiuPeloGrau, oito.insight.rodadas.length], [false, true, 1]);
  const nove = contexto.executar('relatorioIndividual', { membroId: 'x2' });
  confere('o IX continua participando', [nove.insight.elegivel, nove.insight.saiuPeloGrau], [true, false]);
}

log('');
log('=== Insight: ajustar a data de uma rodada ===');
{
  const p = montaPlanilha([], []);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo'],
    ['b1', 'Membro b1', 'X', 'Barra - RJ4', '', ''], ['b2', 'Membro b2', 'X', 'Barra - RJ4', '', '']]);
  // r2 foi registrada por ultimo, mas e a mais antiga: a lista vai pela data.
  p.abas.InsightRodadas = novaAba('InsightRodadas', [['ID', 'Data', 'Criado em'],
    ['r1', '2026-11-10', ''], ['r2', '2026-11-05', '']]);
  p.abas.InsightPresencas = novaAba('InsightPresencas', [['ID Rodada', 'ID Membro', 'Membro', 'Divisao', 'Fez'],
    ['r1', 'b1', 'Membro b1', 'Barra - RJ4', 'Sim'], ['r1', 'b2', 'Membro b2', 'Barra - RJ4', 'Nao'],
    ['r2', 'b1', 'Membro b1', 'Barra - RJ4', 'Nao'], ['r2', 'b2', 'Membro b2', 'Barra - RJ4', 'Nao']]);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL: '0418' });
  const reg = { escopo: 'regional', pin: '0418' };
  const ordem = () => contexto.executar('insightRodadas', {}).rodadas.map(r => r.id);
  const dataDe = (id) => p.abas.InsightRodadas.dados.find(l => l[0] === id)[1];
  confere('a lista vai pela data, não pela ordem de registro', ordem(), ['r1', 'r2']);

  const sem = contexto.executar('insightRodadaAjustar', { ...reg, id: 'r1', marcacoes: JSON.stringify({ b1: true }), membroIds: 'b1,b2' });
  confere('sem data, a data fica a mesma', [sem.data, dataDe('r1')], ['2026-11-10', '2026-11-10']);

  const com = contexto.executar('insightRodadaAjustar', { ...reg, id: 'r1', marcacoes: JSON.stringify({ b1: true, b2: true }), membroIds: 'b1,b2', data: '2026-11-01' });
  confere('com data, troca a data e as marcações', [com.ok, com.data, com.dataAntes, dataDe('r1'), com.totalSim], [true, '2026-11-01', '2026-11-10', '2026-11-01', 2]);
  confere('e a rodada muda de lugar na lista', ordem(), ['r2', 'r1']);

  let recusou = false;
  try { contexto.executar('insightRodadaAjustar', { ...reg, id: 'r2', marcacoes: '{}', membroIds: 'b1,b2', data: '2099-01-01' }); } catch (e) { recusou = true; }
  confere('data no futuro é recusada, sem mexer em nada', [recusou, dataDe('r2')], [true, '2026-11-05']);
  recusou = false;
  try { contexto.executar('insightRodadaAjustar', { ...reg, id: 'r2', marcacoes: '{}', membroIds: 'b1,b2', data: '05/11/2026' }); } catch (e) { recusou = true; }
  confere('data fora do formato é recusada', recusou, true);
}

log('');
log('=== relatório individual: o que o Code.gs devolve de um integrante ===');
{
  // m1 (Barra) foi convocado pra e1 (encerrado, Pub), e2 (encerrado, sem
  // resposta), e3 (ativo) e e5 (Regional, encerrado). Nao estava em e4.
  const p = montaPlanilha([
    ev('e1', '2026-08-01', 'encerrado'),
    ev('e2', '2026-08-15', 'encerrado'),
    ev('e3', '2099-01-01', 'ativo'),
    ev('e4', '2026-08-20', 'encerrado'),
    [...ev('e5', '2026-09-01', 'encerrado').slice(0, 8), 'regional', 'Reunião', ''],
    // Linha antiga, de quando a categoria nao existia: tem que virar "barra".
    [...ev('e6', '2026-06-01', 'encerrado').slice(0, 8), '', 'Pub', ''],
  ], [
    pr('e1', 'm1', 'Confirmado'),
    pr('e2', 'm1', 'Aguardando'),
    pr('e3', 'm1', 'Confirmado'),
    pr('e4', 'm2', 'Confirmado'),
    pr('e5', 'm1', 'Familia'),
    pr('e6', 'm1', 'Confirmado'),
  ]);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo'],
    ['m1', 'Costa', 'VI', 'Barra - RJ4', 'caveira', 'Diretor'],
    ['m2', 'Bull', 'X', 'Barra - RJ4', '', ''],
    ['m3', 'Chefe', 'V', 'Regional RJ4', '', 'Operacional']]);
  p.abas.InsightRodadas = novaAba('InsightRodadas', [['ID', 'Data', 'Criado em'],
    ['r1', '2026-08-02', ''], ['r2', '2026-08-09', '']]);
  p.abas.InsightPresencas = novaAba('InsightPresencas', [['ID Rodada', 'ID Membro', 'Membro', 'Divisao', 'Fez'],
    ['r1', 'm1', 'Costa', 'Barra - RJ4', 'Sim'], ['r2', 'm1', 'Costa', 'Barra - RJ4', 'Nao'],
    ['r1', 'm2', 'Bull', 'Barra - RJ4', 'Sim']]);
  p.abas.InsightExcluidos = novaAba('InsightExcluidos', [['ID Membro', 'Nome', 'Removido em'], ['m2', 'Bull', '']]);
  const { contexto } = carregaCodeGs(p);

  // Sem PIN: e leitura, igual ao resto do que o app le.
  const r = contexto.executar('relatorioIndividual', { membroId: 'm1' });
  confere('é leitura pública (não pede PIN)', r.ok, true);
  confere('só os encerrados em que ele foi convocado, em ordem', r.eventos.map(e => e.id), ['e6', 'e1', 'e2', 'e5']);
  confere('quem não respondeu num encerrado sai como infracional', r.eventos.find(e => e.id === 'e2').status, 'infracional');
  confere('a categoria vem junto (divisão x Regional)', r.eventos.map(e => e.categoria), ['barra', 'barra', 'barra', 'regional']);
  confere('o tipo vem junto', r.eventos.find(e => e.id === 'e5').tipo, 'Reunião');
  confere('o cadastro dele vem junto', [r.membro.nome, r.membro.cargo, r.membro.funcoes], ['Costa', 'Diretor', ['caveira']]);
  // Costa e grau VI: nao faz mais Insight, mas as rodadas de antes vem junto.
  confere('Insight: grau VI não participa, mas as rodadas dele ficam', [r.insight.elegivel, r.insight.saiuPeloGrau, r.insight.rodadas.map(x => x.fez)], [false, true, [true, false]]);

  const excluido = contexto.executar('relatorioIndividual', { membroId: 'm2' });
  confere('removido do Insight não é elegível', excluido.insight.elegivel, false);
  const regional = contexto.executar('relatorioIndividual', { membroId: 'm3' });
  confere('integrante do Regional não faz Insight', regional.insight.elegivel, false);
  confere('e o do Regional não conta como "saiu pelo grau"', regional.insight.saiuPeloGrau, false);
  confere('integrante que não existe é recusado', contexto.executar('relatorioIndividual', { membroId: 'zz' }).ok, false);

  // Varios de uma vez (o "Exportar varios em PDF"): cada um tem que sair
  // IGUAL ao que a chamada de um so devolve - e a mesma regra, so lida uma vez.
  const varios = contexto.executar('relatorioIndividualVarios', { membroIds: 'm3,m1,zz,m2' });
  confere('vários: é leitura pública (não pede PIN)', varios.ok, true);
  confere('vários: na ordem pedida, sem quem não existe', varios.relatorios.map(x => x.membro.id), ['m3', 'm1', 'm2']);
  const soUm = (id) => { const x = contexto.executar('relatorioIndividual', { membroId: id }); return { membro: x.membro, eventos: x.eventos, insight: x.insight }; };
  confere('vários: cada um igual ao relatório de um só',
    JSON.stringify(varios.relatorios), JSON.stringify([soUm('m3'), soUm('m1'), soUm('m2')]));
  confere('vários: a lista também pode vir como array', contexto.executar('relatorioIndividualVarios', { membroIds: ['m2'] }).relatorios.length, 1);
  let semNinguem = null;
  try { contexto.executar('relatorioIndividualVarios', { membroIds: '' }); } catch (e) { semNinguem = e.message; }
  confere('vários: sem ninguém marcado é recusado', semNinguem, 'Nenhum integrante marcado');
}

log('');
log('=== responsável da chamada: salvo por divisão, atrás do PIN ===');
{
  const p = montaPlanilha([], []);
  const PINS = { PIN_REGIONAL: '0418', PIN_BARRA: '1801', PIN_RECREIO: '1805' };
  const { contexto } = carregaCodeGs(p, PINS);
  const barra = { categoria: 'barra', nome: 'Tedboy', cargo: 'Subdiretor Divisão Barra', telefone: '21964506672' };

  confere('ler sem PIN é recusado (devolve telefone)',
    contexto.executar('responsavel', { categoria: 'barra' }).ok, false);
  confere('salvar sem PIN é recusado', contexto.executar('responsavelSalvar', barra).ok, false);
  confere('nada salvo ainda: devolve vazio',
    contexto.executar('responsavel', { categoria: 'barra', escopo: 'barra', pin: '1801' }).responsavel, null);

  confere('a Barra salva o dela', contexto.executar('responsavelSalvar', { ...barra, escopo: 'barra', pin: '1801' }).ok, true);
  confere('e lê de volta igual', contexto.executar('responsavel', { categoria: 'barra', escopo: 'barra', pin: '1801' }).responsavel,
    { nome: 'Tedboy', cargo: 'Subdiretor Divisão Barra', telefone: '21964506672' });

  // A guarda geral só olha o escopo em que a pessoa entrou. Sem a segunda
  // conferência, quem entrou pela Barra trocaria o responsável do Regional.
  const invasao = contexto.executar('responsavelSalvar',
    { categoria: 'regional', nome: 'Errado', cargo: 'x', telefone: 'x', escopo: 'barra', pin: '1801' });
  confere('a Barra NÃO troca o do Regional', invasao.ok, false);
  confere('e o Regional continua sem responsável',
    contexto.executar('responsavel', { categoria: 'regional', escopo: 'regional', pin: '0418' }).responsavel, null);

  // O PIN do Regional é chave-mestra: entra em qualquer divisão.
  contexto.executar('responsavelSalvar', { ...barra, nome: 'Costa', escopo: 'regional', pin: '0418' });
  confere('o PIN do Regional troca o da Barra', p.abas.Responsaveis.dados.slice(1).map(l => [l[0], l[1]]), [['barra', 'Costa']]);
  confere('salvar de novo atualiza a linha, não cria outra', p.abas.Responsaveis.dados.length, 2);
  confere('divisão desconhecida é recusada', (() => {
    try { return contexto.executar('responsavelSalvar', { ...barra, categoria: 'xyz', escopo: 'regional', pin: '0418' }).ok; }
    catch (e) { return false; }
  })(), false);
}

log('');
log('=== regras e atenção da chamada: um texto só, e só o Regional muda ===');
{
  const p = montaPlanilha([], []);
  const PINS = { PIN_REGIONAL: '0418', PIN_BARRA: '1801' };
  const { contexto } = carregaCodeGs(p, PINS);
  const ler = () => contexto.executar('responsavel', { categoria: 'barra', escopo: 'barra', pin: '1801' }).textos;

  confere('nada salvo: textos vazios (o app usa o padrão)', ler(), {});
  confere('salvar sem PIN é recusado', contexto.executar('textoChamadaSalvar', { chave: 'regras', texto: 'x' }).ok, false);
  confere('a Barra NÃO muda (vale pra RJ4 inteira)',
    contexto.executar('textoChamadaSalvar', { chave: 'regras', texto: 'x', escopo: 'barra', pin: '1801' }).ok, false);
  confere('o Regional muda',
    contexto.executar('textoChamadaSalvar', { chave: 'regras', texto: 'Regra nova', escopo: 'regional', pin: '0418' }).ok, true);
  // O PIN do Regional é chave-mestra: quem entrou numa divisão com ele também pode.
  confere('o PIN do Regional dentro de uma divisão também muda',
    contexto.executar('textoChamadaSalvar', { chave: 'atencao', texto: 'Atenção nova', escopo: 'barra', pin: '0418' }).ok, true);
  confere('a Barra lê o que o Regional salvou', ler(), { regras: 'Regra nova', atencao: 'Atenção nova' });
  contexto.executar('textoChamadaSalvar', { chave: 'regras', texto: '', escopo: 'regional', pin: '0418' });
  confere('salvar vazio volta ao padrão, sem criar linha nova',
    [ler().regras, p.abas.TextosChamada.dados.length], ['', 3]);
  confere('texto que não existe é recusado', (() => {
    try { return contexto.executar('textoChamadaSalvar', { chave: 'legenda', texto: 'x', escopo: 'regional', pin: '0418' }).ok; }
    catch (e) { return false; }
  })(), false);
}

log('');
log('=== evento com a chamada guardada (coluna Chamada) ===');
{
  // A aba como ela está hoje na planilha de produção: 11 colunas, sem a
  // "Chamada". O Code.gs tem que acrescentar a coluna sozinho.
  const p = montaPlanilha([ev('antigo', daquiA(5), 'ativo')], []);
  const PINS = { PIN_BARRA: '1801' };
  const { contexto } = carregaCodeGs(p, PINS);
  const cred = { escopo: 'barra', pin: '1801' };
  const lido = (id) => contexto.executar('dados', {}).eventos.find(e => e.id === id);

  confere('evento antigo, sem a coluna: chamada vazia', lido('antigo').chamada, null);
  const chamada = { destino: 'Bandas Bar', pes: [{ nome: 'Posto Ipiranga', concentracao: '06:00' }] };
  // Pelo POST a chamada chega como objeto de verdade.
  contexto.executar('eventoSalvar', { ...cred, id: 'novo', nome: 'Bonde', data: daquiA(9), categoria: 'barra', chamada });
  confere('a coluna Chamada é criada no cabeçalho', p.abas.Eventos.dados[0][11], 'Chamada');
  confere('e a chamada volta igual', lido('novo').chamada, chamada);

  // Encerrar, reabrir ou mudar a data no Calendário não mandam a chamada -
  // e não podem apagá-la.
  contexto.executar('eventoSalvar', { ...cred, id: 'novo', nome: 'Bonde', data: daquiA(9), categoria: 'barra', status: 'encerrado' });
  confere('encerrar não apaga a chamada', lido('novo').chamada, chamada);
  // Pela URL (JSONP) ela chega como texto.
  contexto.executar('eventoSalvar', { ...cred, id: 'novo', nome: 'Bonde', data: daquiA(9), categoria: 'barra',
    chamada: JSON.stringify({ destino: 'Outro' }) });
  confere('chamada em texto também é aceita', lido('novo').chamada, { destino: 'Outro' });
  confere('salvar o evento antigo não quebra a linha dele', lido('antigo').nome, 'Evento antigo');
}

{
  const { contexto } = carregaCodeGs(montaPlanilha([], []), { PIN_REGIONAL: 'teste-regional' });
  const evento = { escopo: 'regional', pin: 'teste-regional', id: 'pub-opcional', nome: 'Pub regional', categoria: 'regional', tipo: 'Pub', data: '2026-11-10' };
  const ler = () => contexto.executar('dados', {}).eventos.find(e => e.id === evento.id);
  contexto.executar('eventoSalvar', { ...evento, chamada: { dispensaObrigatoriedade: false } });
  confere('opcao regional desmarcada volta da planilha como false', ler().chamada.dispensaObrigatoriedade, false);
  contexto.executar('eventoSalvar', { ...evento, status: 'encerrado' });
  contexto.executar('eventoSalvar', { ...evento, status: 'ativo', data: '2026-11-15' });
  confere('encerrar, reabrir e mudar data preservam opcao regional', ler().chamada.dispensaObrigatoriedade, false);
  contexto.executar('eventoSalvar', { ...evento, chamada: { dispensaObrigatoriedade: true } });
  confere('marcar de novo persiste opcao regional', ler().chamada.dispensaObrigatoriedade, true);
}

log('');
log('=== doações: por evento, atrás do PIN da divisão ===');
{
  // b1 e b2 sao da Barra, o1 do Oeste. Em b1, m1 confirmou, m2 ficou
  // aguardando e m3 avisou Familia.
  const p = montaPlanilha([
    ev('b1', '2026-09-05', 'encerrado'),
    ev('b2', daquiA(3), 'ativo'),
    [...ev('o1', '2026-09-06', 'encerrado').slice(0, 8), 'oeste', 'Pub', ''],
  ], [
    pr('b1', 'm1', 'Confirmado'), pr('b1', 'm2', 'Aguardando'), pr('b1', 'm3', 'Familia'),
    pr('b2', 'm1', 'Confirmado'),
    pr('o1', 'o9', 'Confirmado'),
  ]);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo'],
    ['m1', 'Costa', 'VI', 'Barra - RJ4', '', 'Diretor'], ['m2', 'Bull', 'X', 'Barra - RJ4', '', ''],
    ['m3', 'Raposo', 'VI', 'Barra - RJ4', '', 'Social'], ['o9', 'Fabiano', 'IX', 'Oeste - RJ4', '', '']]);
  const PINS = { PIN_REGIONAL: '0418', PIN_BARRA: '1801', PIN_OESTE: '1802' };
  const { contexto } = carregaCodeGs(p, PINS);
  const barra = { escopo: 'barra', pin: '1801' };
  const linhasDoacao = () => p.abas.Doacoes ? p.abas.Doacoes.dados.slice(1).map(l => [l[0], l[3], l[5]]) : [];

  confere('ler sem PIN é recusado', contexto.executar('doacoes', { divisao: 'barra' }).ok, false);
  confere('salvar sem PIN é recusado', contexto.executar('doacoesSalvar', { eventoId: 'b1', kgs: '{"m1":1}' }).ok, false);

  const salvo = contexto.executar('doacoesSalvar', { ...barra, eventoId: 'b1', kgs: JSON.stringify({ m1: 1, m2: '2,5', m3: 0 }) });
  confere('a Barra salva o evento dela', [salvo.ok, salvo.doadores, salvo.totalKg], [true, 2, 3.5]);
  // "2,5" com virgula e o jeito que se digita no Brasil; 0 e "nao levou".
  confere('vírgula vira decimal, e 0 não grava linha', linhasDoacao(), [['b1', 'm1', 1], ['b1', 'm2', 2.5]]);
  confere('o nome do integrante vai junto', p.abas.Doacoes.dados[1][4], 'Costa');

  // Salvar de novo e a lista nova, inteira: m2 saiu, m3 entrou.
  contexto.executar('doacoesSalvar', { ...barra, eventoId: 'b1', kgs: { m1: 1, m3: 1 } });
  confere('salvar de novo troca, não acumula', linhasDoacao(), [['b1', 'm1', 1], ['b1', 'm3', 1]]);
  contexto.executar('doacoesSalvar', { ...barra, eventoId: 'b2', kgs: { m1: 500 } });
  confere('500 kg é erro de digitação, não grava', linhasDoacao().length, 2);

  // A guarda geral so olha a divisao de entrada. Sem a segunda conferencia,
  // a Barra gravaria no evento do Oeste.
  const invasao = contexto.executar('doacoesSalvar', { ...barra, eventoId: 'o1', kgs: { o9: 1 } });
  confere('a Barra NÃO grava no evento do Oeste', [invasao.ok, linhasDoacao().length], [false, 2]);
  confere('a Barra NÃO lê as doações do Oeste', contexto.executar('doacoes', { ...barra, divisao: 'oeste' }).ok, false);
  confere('o PIN do Regional grava em qualquer divisão',
    contexto.executar('doacoesSalvar', { escopo: 'barra', pin: '0418', eventoId: 'o1', kgs: { o9: 1 } }).ok, true);

  const lido = contexto.executar('doacoes', { ...barra, divisao: 'barra' });
  const b1 = lido.eventos.find(e => e.id === 'b1');
  confere('só os eventos da divisão', lido.eventos.map(e => e.id), ['b1', 'b2']);
  confere('convocados e confirmados de cada evento', [b1.convocados, b1.confirmados], [['m1', 'm2', 'm3'], ['m1']]);
  confere('o que cada um levou', b1.doacoes, { m1: 1, m3: 1 });
  confere('e o nome gravado, pra quem sair do cadastro', lido.nomes, { m1: 'Costa', m3: 'Raposo' });

  contexto.executar('eventoRemover', { ...barra, id: 'b1' });
  confere('remover o evento apaga as doações dele', linhasDoacao().map(l => l[0]), ['o1']);
  let semEvento = null;
  try { contexto.executar('doacoesSalvar', { ...barra, eventoId: 'b1', kgs: { m1: 1 } }); } catch (e) { semEvento = e.message; }
  confere('evento que não existe é recusado', semEvento, 'Evento nao encontrado');
}

log('');
log('=== estoque das doações: o livro de entradas e saídas ===');
{
  const p = montaPlanilha([ev('b1', '2026-10-05', 'encerrado'), ev('b2', '2026-10-12', 'ativo')], []);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo'],
    ['m1', 'Costa', 'VI', 'Barra - RJ4', '', ''], ['m2', 'Bull', 'X', 'Barra - RJ4', '', '']]);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL: '0418', PIN_BARRA: '1801', PIN_OESTE: '1802' });
  const barra = { escopo: 'barra', pin: '1801', divisao: 'barra' };
  const tentar = (fn) => { try { const r = fn(); return r.ok === false ? r.erro : 'ok'; } catch (e) { return e.message; } };
  const estoque = (cred = barra) => contexto.executar('doacoes', cred).estoque;
  const saldo = (nome, cred) => (estoque(cred).itens.find(x => x.nome === nome) || {}).saldo;
  const mover = (extra) => contexto.executar('estoqueDoacoesMovimentar', { ...barra, ...extra });
  const anular = (id, cred = barra) => contexto.executar('estoqueDoacoesAnular', { ...cred, id });
  const doar = (eventoId, kgs) => contexto.executar('doacoesSalvar', { ...barra, eventoId, kgs: JSON.stringify(kgs) });
  const doEvento = (id) => estoque().movimentos.filter(m => m.eventoId === id).map(m => [m.tipo, m.quantidade, m.descricao]).reverse();

  confere('movimentar sem PIN é recusado', contexto.executar('estoqueDoacoesMovimentar', { divisao: 'barra', tipo: 'entrada', itemNome: 'X', quantidade: 1 }).ok, false);
  confere('começa do zero, com o item dos alimentos (0 kg) já existindo', estoque(),
    { itens: [{ id: 'alimentos-barra', nome: 'Alimentos (dos eventos)', medida: 'kg', automatico: true, saldo: 0 }], movimentos: [] });
  // Desde 04/11/2026 o Regional marca as doacoes dos eventos dele.
  confere('o Regional também tem o item dos alimentos', estoque({ escopo: 'regional', pin: '0418', divisao: 'regional' }).itens,
    [{ id: 'alimentos-regional', nome: 'Alimentos (dos eventos)', medida: 'kg', automatico: true, saldo: 0 }]);

  // Entradas avulsas.
  const r = mover({ tipo: 'entrada', itemNome: '  Cobertor ', medida: 'un', quantidade: 12, data: '2026-10-10', descricao: 'família do Costa' });
  confere('entrada de item novo: cadastra o item e soma', [r.ok, saldo('Cobertor')], [true, 12]);
  const linha = estoque().movimentos[0];
  confere('a linha do livro', [linha.tipo, linha.origem, linha.data, linha.item, linha.medida, linha.quantidade, linha.descricao],
    ['entrada', 'avulsa', '2026-10-10', 'Cobertor', 'un', 12, 'família do Costa']);
  mover({ tipo: 'entrada', itemNome: 'cobertôr', quantidade: 3 });
  confere('mesmo nome (sem acento/maiúscula) é o mesmo item', [saldo('Cobertor'), estoque().itens.length], [15, 2]);
  mover({ tipo: 'entrada', itemNome: 'Arroz', medida: 'kg', quantidade: '2,5' });
  confere('kg com uma casa decimal', saldo('Arroz'), 2.5);
  confere('kg com duas casas é recusado', tentar(() => mover({ tipo: 'entrada', itemNome: 'Arroz', quantidade: 2.55 })), 'Quantidade invalida (kg, com ate uma casa decimal)');
  confere('unidade quebrada é recusada', tentar(() => mover({ tipo: 'entrada', itemNome: 'Cobertor', quantidade: 1.5 })), 'Quantidade invalida (numero inteiro)');
  confere('data no futuro é recusada', tentar(() => mover({ tipo: 'entrada', itemNome: 'Cobertor', quantidade: 1, data: daquiA(2) })), 'A data nao pode ser no futuro');
  confere('entrada sem nome é recusada', tentar(() => mover({ tipo: 'entrada', itemNome: '  ', quantidade: 1 })), 'Escreva o nome do item');

  // Saidas.
  const cobertor = estoque().itens.find(x => x.nome === 'Cobertor').id;
  const s1 = mover({ tipo: 'saida', itemId: cobertor, quantidade: 5, destino: 'instituicao', descricao: 'Abrigo São José' });
  confere('saída tira do saldo', [s1.ok, saldo('Cobertor')], [true, 10]);
  confere('saída maior que o saldo é recusada', tentar(() => mover({ tipo: 'saida', itemId: cobertor, quantidade: 11, destino: 'familia' })), 'Quantidade maior que o saldo do item');
  confere('saída sem destino é recusada', tentar(() => mover({ tipo: 'saida', itemId: cobertor, quantidade: 1 })), 'Escolha o destino da saida');
  confere('destino "Outro" pede a descrição', tentar(() => mover({ tipo: 'saida', itemId: cobertor, quantidade: 1, destino: 'outro' })), 'Escreva para onde foi');
  confere('saída precisa de um item que existe', tentar(() => mover({ tipo: 'saida', itemNome: 'Cobertor', quantidade: 1, destino: 'familia' })), 'Escolha o item');

  // Anular.
  const idSaida = estoque().movimentos.find(m => m.tipo === 'saida').id;
  anular(idSaida);
  confere('anular a saída devolve ao saldo, e a linha fica marcada', [saldo('Cobertor'), estoque().movimentos.find(m => m.id === idSaida).anulado], [15, true]);
  confere('anular de novo é recusado', tentar(() => anular(idSaida)), 'Este lancamento ja foi anulado');
  mover({ tipo: 'saida', itemId: cobertor, quantidade: 14, destino: 'acao_social' });
  const idEntrada12 = estoque().movimentos.find(m => m.tipo === 'entrada' && m.quantidade === 12).id;
  confere('entrada que já saiu não pode ser anulada (o saldo ficaria negativo)', tentar(() => anular(idEntrada12)), 'Esta entrada ja foi usada em saidas e nao pode ser anulada');

  // Os alimentos dos eventos.
  doar('b1', { m1: 1, m2: 2 });
  confere('as doações de um evento entram sozinhas, com a data do evento', [saldo('Alimentos (dos eventos)'), estoque().movimentos.find(m => m.eventoId === 'b1').data], [3, '2026-10-05']);
  doar('b1', { m1: 1, m2: 2 });
  confere('salvar de novo o mesmo evento não soma duas vezes', [saldo('Alimentos (dos eventos)'), doEvento('b1').length], [3, 1]);
  doar('b1', { m1: 1 });
  confere('corrigir pra menos grava uma linha de correção', [saldo('Alimentos (dos eventos)'), doEvento('b1')],
    [1, [['entrada', 3, 'Evento b1'], ['correcao', -2, 'Correção · Evento b1']]]);
  doar('b1', { m1: 1, m2: 3 });
  confere('corrigir pra mais grava um acréscimo', [saldo('Alimentos (dos eventos)'), doEvento('b1')[2]], [4, ['entrada', 3, 'Evento b1 (acréscimo)']]);
  const auto = estoque().movimentos.find(m => m.eventoId === 'b1').id;
  confere('o que veio do evento não se anula na mão', tentar(() => anular(auto)), 'Lancamento automatico do evento: corrija pelas doacoes do evento');
  doar('b2', { m1: 2 });
  contexto.executar('eventoRemover', { ...barra, id: 'b1' });
  confere('remover o evento tira os kg dele, numa correção', [saldo('Alimentos (dos eventos)'), doEvento('b1').pop()], [2, ['correcao', -4, 'Evento removido · Evento b1']]);
  mover({ tipo: 'saida', itemId: 'alimentos-barra', quantidade: 1.5, destino: 'familia' });
  confere('saída de alimentos', saldo('Alimentos (dos eventos)'), 0.5);
  confere('nada no livro é apagado (3 entradas, 2 saídas, 5 dos eventos, 1 saída de alimentos)', estoque().movimentos.length, 11);

  // Cada divisao no seu.
  confere('a Barra NÃO lança no Oeste', mover({ divisao: 'oeste', tipo: 'entrada', itemNome: 'Calça', quantidade: 1 }).ok, false);
  const doOeste = contexto.executar('estoqueDoacoesMovimentar', { escopo: 'barra', pin: '0418', divisao: 'oeste', tipo: 'entrada', itemNome: 'Calça', quantidade: 4 });
  confere('o Regional lança no Oeste, e a Barra não vê', [doOeste.ok, estoque().itens.map(x => x.nome).includes('Calça')], [true, false]);
  const idOeste = doOeste.estoque.movimentos[0].id;
  confere('a Barra NÃO anula o do Oeste', anular(idOeste).ok, false);
  confere('o livro na planilha: a aba nasce sozinha, e a quantidade é número',
    [p.abas.EstoqueDoacoesMov.dados[0].slice(0, 8), typeof p.abas.EstoqueDoacoesMov.dados[1][7]],
    [['ID', 'Divisao', 'Data', 'Tipo', 'ID Item', 'Item', 'Medida', 'Quantidade'], 'number']);
}

log('');
log('=== doações de fora: as do evento que vêm de quem não é do clube ===');
{
  const p = montaPlanilha([ev('b1', '2026-10-05', 'encerrado'), ev('b2', '2026-10-12', 'ativo')], []);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo'],
    ['m1', 'Costa', 'VI', 'Barra - RJ4', '', '']]);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL: '0418', PIN_BARRA: '1801', PIN_OESTE: '1802' });
  const barra = { escopo: 'barra', pin: '1801', divisao: 'barra' };
  const tentar = (fn) => { try { const r = fn(); return r.ok === false ? r.erro : 'ok'; } catch (e) { return e.message; } };
  const ler = () => contexto.executar('doacoes', barra);
  const saldo = (nome) => (ler().estoque.itens.find(x => x.nome === nome) || {}).saldo;
  const salvar = (eventoId, kgs, externas) => contexto.executar('doacoesSalvar', { ...barra, eventoId, kgs: JSON.stringify(kgs),
    ...(externas === undefined ? {} : { externas: JSON.stringify(externas) }) });
  const doEvento = (id, item) => ler().estoque.movimentos.filter(m => m.eventoId === id && m.item === item).map(m => [m.tipo, m.quantidade, m.descricao]).reverse();

  contexto.executar('estoqueDoacoesMovimentar', { ...barra, tipo: 'entrada', itemNome: 'Agasalho', medida: 'un', quantidade: 2 });
  const r = salvar('b1', { m1: 1 }, [{ descricao: ' Agasalho ', quantidade: '10', medida: 'kg' }, { descricao: 'Cesta básica', quantidade: 3, medida: 'un' },
    { descricao: '', quantidade: '' }, { descricao: 'Arroz', quantidade: '5,5', medida: 'kg' }]);
  confere('salva junto com os kg, e conta as de fora', [r.ok, r.doadores, r.externas], [true, 1, 3]);
  confere('voltam no evento (linha vazia some; item que já existe fica com a medida dele)', ler().eventos.find(e => e.id === 'b1').externas,
    [{ descricao: 'Agasalho', medida: 'un', quantidade: 10 }, { descricao: 'Cesta básica', medida: 'un', quantidade: 3 }, { descricao: 'Arroz', medida: 'kg', quantidade: 5.5 }]);
  confere('entram no estoque: no item que já existia e em itens novos', [saldo('Agasalho'), saldo('Cesta básica'), saldo('Arroz')], [12, 3, 5.5]);
  confere('com a data do evento e "De fora" na descrição', ler().estoque.movimentos.filter(m => m.item === 'Cesta básica').map(m => [m.data, m.origem, m.descricao]),
    [['2026-10-05', 'evento', 'De fora · Evento b1']]);
  confere('os kg dos integrantes seguem só nos Alimentos', saldo('Alimentos (dos eventos)'), 1);

  salvar('b1', { m1: 1 }, [{ descricao: 'Agasalho', quantidade: 10 }, { descricao: 'Cesta básica', quantidade: 3 }, { descricao: 'Arroz', quantidade: 5.5, medida: 'kg' }]);
  confere('salvar de novo igual não soma duas vezes', [saldo('Agasalho'), doEvento('b1', 'Agasalho').length, saldo('Alimentos (dos eventos)')], [12, 1, 1]);
  salvar('b1', { m1: 1 }, [{ descricao: 'Agasalho', quantidade: 4 }, { descricao: 'Cesta básica', quantidade: 5 }]);
  confere('menos vira correção, mais vira acréscimo, tirar da lista corrige tudo',
    [doEvento('b1', 'Agasalho'), doEvento('b1', 'Cesta básica'), saldo('Arroz')],
    [[['entrada', 10, 'De fora · Evento b1'], ['correcao', -6, 'Correção · De fora · Evento b1']],
     [['entrada', 3, 'De fora · Evento b1'], ['entrada', 2, 'De fora · Evento b1 (acréscimo)']], 0]);
  salvar('b1', { m1: 2 });
  confere('sem a lista no pedido (app antigo), as de fora ficam como estavam', [ler().eventos.find(e => e.id === 'b1').externas.length, saldo('Agasalho'), saldo('Alimentos (dos eventos)')], [2, 6, 2]);

  confere('quantidade quebrada em unidade é recusada', tentar(() => salvar('b2', {}, [{ descricao: 'Cobertor', quantidade: '1,5', medida: 'un' }])), 'Quantidade invalida em "Cobertor" (numero inteiro)');
  confere('sem quantidade é recusada', tentar(() => salvar('b2', {}, [{ descricao: 'Cobertor', quantidade: '' }])), 'Quantidade invalida em "Cobertor" (numero inteiro)');
  confere('recusado não grava nada', [ler().eventos.find(e => e.id === 'b2').externas, saldo('Cobertor')], [[], undefined]);
  confere('o que veio de fora não se anula na mão no estoque',
    tentar(() => contexto.executar('estoqueDoacoesAnular', { ...barra, id: ler().estoque.movimentos.find(m => m.item === 'Agasalho' && m.eventoId).id })),
    'Lancamento automatico do evento: corrija pelas doacoes do evento');

  contexto.executar('eventoRemover', { ...barra, id: 'b1' });
  confere('remover o evento tira as de fora do estoque, em correção', [saldo('Agasalho'), saldo('Cesta básica'), saldo('Alimentos (dos eventos)'), doEvento('b1', 'Cesta básica').pop()],
    [2, 0, 0, ['correcao', -5, 'Evento removido · De fora · Evento b1']]);
  confere('e apaga as linhas dele em DoacoesExternas', p.abas.DoacoesExternas.dados.length, 1);
}

log('');
log('=== caixinha: um mês por vez, atrás do PIN da divisão ===');
{
  const p = montaPlanilha([], []);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo'],
    ['m1', 'Costa', 'VI', 'Barra - RJ4', '', 'Diretor'], ['m2', 'Bull', 'X', 'Barra - RJ4', '', ''],
    ['m3', 'Raposo', 'VI', 'Barra - RJ4', '', 'Social'], ['o9', 'Fabiano', 'IX', 'Oeste - RJ4', '', '']]);
  const PINS = { PIN_REGIONAL: '0418', PIN_BARRA: '1801', PIN_OESTE: '1802' };
  const { contexto } = carregaCodeGs(p, PINS);
  const barra = { escopo: 'barra', pin: '1801', divisao: 'barra' };
  const ler = () => contexto.executar('caixinha', barra).meses;
  const nLinhas = () => p.abas.Caixinha.dados.length - 1;

  confere('ler sem PIN é recusado', contexto.executar('caixinha', { divisao: 'barra' }).ok, false);
  confere('nada lançado: lista vazia', ler(), []);

  const r = contexto.executar('caixinhaSalvar', { ...barra, mes: '2026-09', membroIds: 'm1,m2,m3', marcacoes: JSON.stringify({ m1: true, m3: true }) });
  confere('a Barra lança setembro', [r.ok, r.pagaram, r.total], [true, 2, 3]);
  contexto.executar('caixinhaSalvar', { ...barra, mes: '2026-10', membroIds: ['m1', 'm2'], marcacoes: { m2: true } });
  confere('os meses vêm do mais recente pro mais antigo', ler().map(m => m.mes), ['2026-10', '2026-09']);
  // Sem "valores" (o app de antes), quem pagou vale o padrao.
  confere('com quem devia, quem pagou e quanto (app antigo: o padrão)', ler()[1].membros,
    [{ id: 'm1', nome: 'Costa', pagou: true, valor: 30 }, { id: 'm2', nome: 'Bull', pagou: false, valor: 0 },
     { id: 'm3', nome: 'Raposo', pagou: true, valor: 30 }]);

  // Corrigir setembro: m3 saiu da lista, m2 pagou.
  contexto.executar('caixinhaSalvar', { ...barra, mes: '2026-09', membroIds: 'm1,m2', marcacoes: { m1: true, m2: true } });
  confere('lançar o mesmo mês corrige, não duplica', [nLinhas(), ler()[1].membros.map(m => m.id + ':' + m.pagou)],
    [4, ['m1:true', 'm2:true']]);

  let erro = null;
  try { contexto.executar('caixinhaSalvar', { ...barra, mes: '2026-09', membroIds: '', marcacoes: {} }); } catch (e) { erro = e.message; }
  confere('mês sem ninguém é recusado', erro, 'O mes precisa ter pelo menos 1 integrante');
  confere('e o mês que existia continua lá', nLinhas(), 4);
  erro = null;
  try { contexto.executar('caixinhaSalvar', { ...barra, mes: '2026-13', membroIds: 'm1' }); } catch (e) { erro = e.message; }
  confere('mês inválido é recusado', erro, 'Mes invalido');

  const invasao = contexto.executar('caixinhaSalvar', { ...barra, divisao: 'oeste', mes: '2026-09', membroIds: 'o9' });
  confere('a Barra NÃO lança a caixinha do Oeste', [invasao.ok, nLinhas()], [false, 4]);
  confere('a Barra NÃO lê a caixinha do Oeste', contexto.executar('caixinha', { ...barra, divisao: 'oeste' }).ok, false);
  contexto.executar('caixinhaSalvar', { escopo: 'barra', pin: '0418', divisao: 'oeste', mes: '2026-09', membroIds: 'o9', marcacoes: { o9: true } });
  confere('o Regional lança no Oeste, e a Barra não vê', [nLinhas(), ler().length], [5, 2]);

  confere('remover sem permissão é recusado',
    contexto.executar('caixinhaRemover', { ...barra, divisao: 'oeste', mes: '2026-09' }).ok, false);
  contexto.executar('caixinhaRemover', { ...barra, mes: '2026-09' });
  confere('remover apaga só aquele mês daquela divisão', [ler().map(m => m.mes), nLinhas()], [['2026-10'], 3]);
}

log('');
log('=== caixinha: o valor de cada pagamento ===');
{
  const p = montaPlanilha([], []);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo'],
    ['m1', 'Costa', 'VI', 'Barra - RJ4', '', 'Diretor'], ['m2', 'Bull', 'X', 'Barra - RJ4', '', ''],
    ['m3', 'Raposo', 'VI', 'Barra - RJ4', '', 'Social']]);
  // A aba como ela esta hoje na planilha: 6 colunas, sem "Valor".
  p.abas.Caixinha = novaAba('Caixinha', [['Divisao', 'Mes', 'ID Membro', 'Membro', 'Pagou', 'Atualizado em'],
    ['barra', '2026-08', 'm1', 'Costa', 'Sim', '01/08/2026 10:00'], ['barra', '2026-08', 'm2', 'Bull', 'Nao', '01/08/2026 10:00']]);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL: '0418', PIN_BARRA: '1801' });
  const barra = { escopo: 'barra', pin: '1801', divisao: 'barra' };
  const mes = (m) => contexto.executar('caixinha', barra).meses.find(x => x.mes === m);

  confere('mês de antes do valor: "Sim" vale R$ 30, "Nao" vale 0', mes('2026-08').membros.map(m => [m.id, m.pagou, m.valor]),
    [['m1', true, 30], ['m2', false, 0]]);

  const r = contexto.executar('caixinhaSalvar', { ...barra, mes: '2026-09', membroIds: 'm1,m2,m3',
    valores: JSON.stringify({ m1: 30, m2: 35.5, m3: 0 }) });
  confere('salvar com valores: quantos pagaram e o total', [r.pagaram, r.total, r.totalValor], [2, 3, 65.5]);
  confere('a aba ganhou a coluna Valor sozinha', p.abas.Caixinha.dados[0][6], 'Valor');
  const linhas = p.abas.Caixinha.dados.slice(1).filter(l => l[1] === '2026-09').map(l => [l[2], l[4], l[6]]);
  confere('cada linha com Pagou e Valor', linhas, [['m1', 'Sim', 30], ['m2', 'Sim', 35.5], ['m3', 'Nao', '']]);
  confere('e é lido de volta com o valor', mes('2026-09').membros.map(m => [m.id, m.pagou, m.valor]),
    [['m1', true, 30], ['m2', true, 35.5], ['m3', false, 0]]);
  contexto.executar('caixinhaSalvar', { ...barra, mes: '2026-09', membroIds: 'm1,m2', valores: { m1: '30,5', m2: 50000 } });
  // O app manda as marcacoes junto, pro Code.gs antigo; aqui os valores mandam.
  contexto.executar('caixinhaSalvar', { ...barra, mes: '2026-10', membroIds: 'm1,m2',
    valores: JSON.stringify({ m2: 35 }), marcacoes: JSON.stringify({ m2: true }) });
  confere('com valores e marcações juntos, valem os valores', mes('2026-10').membros.map(m => [m.id, m.pagou, m.valor]),
    [['m1', false, 0], ['m2', true, 35]]);
  confere('vírgula vale; R$ 50 mil é erro de digitação e não conta como pago',
    mes('2026-09').membros.map(m => [m.id, m.pagou, m.valor]), [['m1', true, 30.5], ['m2', false, 0]]);
}

log('');
log('=== caixinha: controle financeiro (saldo inicial, entradas e saídas) ===');
{
  const p = montaPlanilha([], []);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo'],
    ['m1', 'Costa', 'VI', 'Barra - RJ4', '', 'Diretor']]);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL: '0418', PIN_BARRA: '1801', PIN_OESTE: '1802' });
  const barra = { escopo: 'barra', pin: '1801', divisao: 'barra' };
  const ler = () => contexto.executar('caixinha', barra);
  const lancar = (extra) => contexto.executar('caixinhaLancamentoSalvar', { ...barra, ...extra });
  const tentar = (fn) => { try { const r = fn(); return r.ok === false ? r.erro : 'ok'; } catch (e) { return e.message; } };
  const nLinhas = () => (p.abas.CaixinhaFinanceiro ? p.abas.CaixinhaFinanceiro.dados.length - 1 : 0);
  const mesAtual = daquiA(0).slice(0, 7);

  confere('lançar sem PIN é recusado', contexto.executar('caixinhaLancamentoSalvar', { divisao: 'barra', tipo: 'saida' }).ok, false);
  confere('nada lançado: sem saldo inicial e sem lançamentos', [ler().saldoInicial, ler().lancamentos], [null, []]);

  // O saldo inicial: o ponto de partida, uma vez so, e trava.
  confere('saldo inicial negativo é recusado', tentar(() => lancar({ tipo: 'saldoInicial', valor: -5 })), 'Valor invalido');
  confere('saldo inicial sem valor é recusado', tentar(() => lancar({ tipo: 'saldoInicial', valor: '' })), 'Valor invalido');
  confere('e nada foi gravado', nLinhas(), 0);
  const definido = lancar({ tipo: 'saldoInicial', valor: '175,5' });
  confere('o saldo inicial guarda o valor e o dia de hoje', [definido.data, ler().saldoInicial],
    [daquiA(0), { mes: mesAtual, data: daquiA(0), valor: 175.5 }]);
  const TRAVADO = 'O saldo inicial ja foi definido e esta travado. So o PIN do Regional corrige';
  confere('definido, trava: salvar de novo é recusado', tentar(() => lancar({ tipo: 'saldoInicial', valor: 999 })), TRAVADO);
  confere('o PIN da Barra no lugar do PIN do Regional não destrava',
    tentar(() => lancar({ tipo: 'saldoInicial', valor: 999, pinRegional: '1801' })), TRAVADO);
  confere('entrar com a chave-mestra não basta: o PIN do Regional é digitado de novo',
    tentar(() => contexto.executar('caixinhaLancamentoSalvar', { escopo: 'barra', pin: '0418', divisao: 'barra', tipo: 'saldoInicial', valor: 999 })), TRAVADO);
  confere('o valor travado continua o mesmo', [ler().saldoInicial.valor, nLinhas()], [175.5, 1]);
  // A correcao muda so o valor: o dia em que foi definido fica.
  p.abas.CaixinhaFinanceiro.dados.find(l => l[2] === 'Saldo inicial')[3] = '2026-09-15';
  lancar({ tipo: 'saldoInicial', valor: 0, pinRegional: '0418' });
  confere('o PIN do Regional corrige só o valor (pode ser zero), e o dia fica',
    [ler().saldoInicial, nLinhas()], [{ mes: '2026-09', data: '2026-09-15', valor: 0 }, 1]);

  // O saldo salvo do jeito antigo (so o mes) continua valendo, e ja travado.
  p.abas.CaixinhaFinanceiro.dados.push(['antigo', 'oeste', 'Saldo inicial', '2026-08', '', '', 300, '01/08/2026 10:00']);
  const regionalNoOeste = { escopo: 'barra', pin: '0418', divisao: 'oeste' };
  confere('o saldo antigo é lido com o mês, sem dia', contexto.executar('caixinha', regionalNoOeste).saldoInicial,
    { mes: '2026-08', data: '', valor: 300 });
  confere('e também fica travado', tentar(() => contexto.executar('caixinhaLancamentoSalvar', { ...regionalNoOeste, tipo: 'saldoInicial', valor: 1 })), TRAVADO);
  p.abas.CaixinhaFinanceiro.dados.pop();

  const saida = lancar({ tipo: 'saida', data: '2026-09-12', categoria: 'Kit Churrasco / lanches', descricao: 'Carne do pub', valor: '120,5' });
  lancar({ tipo: 'entrada', data: '2026-09-20', categoria: 'Outras entradas', descricao: 'Rifa', valor: 60 });
  confere('saída e entrada gravadas, a mais recente primeiro', ler().lancamentos.map(l => [l.tipo, l.data, l.categoria, l.descricao, l.valor]),
    [['entrada', '2026-09-20', 'Outras entradas', 'Rifa', 60], ['saida', '2026-09-12', 'Kit Churrasco / lanches', 'Carne do pub', 120.5]]);
  const semData = lancar({ tipo: 'saida', categoria: 'Adesivos', valor: 15 });
  confere('sem data, vale hoje', ler().lancamentos.find(l => l.id === semData.id).data, daquiA(0));

  confere('valor zero é recusado', tentar(() => lancar({ tipo: 'saida', categoria: 'Adesivos', valor: 0 })), 'Valor invalido');
  confere('R$ 50 mil é recusado', tentar(() => lancar({ tipo: 'saida', categoria: 'Adesivos', valor: 50000 })), 'Valor invalido');
  confere('data no futuro é recusada', tentar(() => lancar({ tipo: 'saida', categoria: 'Adesivos', valor: 5, data: daquiA(2) })), 'A data nao pode ser no futuro');
  confere('saída sem categoria é recusada', tentar(() => lancar({ tipo: 'saida', valor: 5 })), 'Faltou a categoria');
  confere('tipo desconhecido é recusado', tentar(() => lancar({ tipo: 'roubo', valor: 5 })), 'Tipo de lancamento desconhecido');

  // Corrigir: mesmo id, a linha e reescrita no lugar.
  const antes = nLinhas();
  lancar({ id: saida.id, tipo: 'saida', data: '2026-09-13', categoria: 'Kit Churrasco / lanches', descricao: 'Carne e carvão', valor: 130 });
  const corrigida = ler().lancamentos.find(l => l.id === saida.id);
  confere('corrigir reescreve a mesma linha', [nLinhas(), corrigida.data, corrigida.descricao, corrigida.valor], [antes, '2026-09-13', 'Carne e carvão', 130]);
  confere('corrigir um id que não existe é recusado', tentar(() => lancar({ id: 'nao-existe', tipo: 'saida', categoria: 'Adesivos', valor: 5 })), 'Lancamento nao encontrado');

  // O Oeste tem o caixa dele; a Barra nao enxerga nem mexe.
  const doOeste = contexto.executar('caixinhaLancamentoSalvar', { escopo: 'barra', pin: '0418', divisao: 'oeste', tipo: 'saida', categoria: 'Pedágios', valor: 40 });
  confere('o Regional lança no Oeste', doOeste.ok, true);
  confere('e a Barra não vê o lançamento do Oeste', ler().lancamentos.some(l => l.id === doOeste.id), false);
  confere('a Barra NÃO lança no Oeste', lancar({ divisao: 'oeste', tipo: 'saida', categoria: 'Pedágios', valor: 1 }).ok, false);
  confere('a Barra NÃO corrige o lançamento do Oeste dizendo que é da Barra',
    lancar({ id: doOeste.id, tipo: 'saida', categoria: 'Pedágios', valor: 1 }).ok, false);
  confere('a Barra NÃO exclui o lançamento do Oeste',
    contexto.executar('caixinhaLancamentoRemover', { ...barra, id: doOeste.id }).ok, false);
  confere('o lançamento do Oeste continua intacto',
    p.abas.CaixinhaFinanceiro.dados.find(l => l[0] === doOeste.id)[6], 40);

  const saldoId = p.abas.CaixinhaFinanceiro.dados.find(l => l[1] === 'barra' && l[2] === 'Saldo inicial')[0];
  confere('o saldo inicial não se exclui como lançamento',
    tentar(() => contexto.executar('caixinhaLancamentoRemover', { ...barra, id: saldoId })), 'Lancamento nao encontrado');
  contexto.executar('caixinhaLancamentoRemover', { ...barra, id: saida.id });
  confere('excluir apaga só aquele lançamento', ler().lancamentos.map(l => l.descricao).sort(), ['', 'Rifa']);

  const linha = p.abas.CaixinhaFinanceiro.dados.find(l => l[0] === semData.id);
  confere('a linha na planilha: tipo legível e valor como número', [linha[2], typeof linha[6]], ['Saida', 'number']);
}

log('');
log('=== entrada/saída: afastamento, retorno e desligamento ===');
{
  // 'velho' ja encerrou, 'aberto' ainda vai acontecer. m1 e m2 sao da
  // Barra, o9 do Oeste.
  const p = montaPlanilha([ev('velho', '2026-09-05', 'encerrado'), ev('aberto', daquiA(3), 'ativo')], [
    pr('velho', 'm1', 'Confirmado'), pr('aberto', 'm1', 'Aguardando'),
    pr('velho', 'm2', 'Confirmado'), pr('aberto', 'm2', 'Confirmado'),
    pr('aberto', 'o9', 'Aguardando'),
  ]);
  // A aba como esta hoje na planilha: 6 colunas, sem Situacao nem Entrada.
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo'],
    ['m1', 'Costa', 'IX', 'Barra - RJ4', '', ''], ['m2', 'Bull', 'X', 'Barra - RJ4', '', ''],
    ['o9', 'Fabiano', 'IX', 'Oeste - RJ4', '', '']]);
  const PINS = { PIN_REGIONAL: '0418', PIN_BARRA: '1801', PIN_OESTE: '1802' };
  const { contexto } = carregaCodeGs(p, PINS);
  const barra = { escopo: 'barra', pin: '1801' };
  const membro = (id) => contexto.executar('dados', {}).membros.find(m => m.id === id);
  const presencasDe = (mid) => p.abas.Presencas.dados.slice(1).filter(l => l[2] === mid).map(l => l[0]);
  const livro = () => (p.abas.Movimentacoes ? p.abas.Movimentacoes.dados.slice(1) : []).map(l => [l[2], l[3], l[6]]);
  const mover = (extra) => contexto.executar('membroMovimentar', { ...barra, ...extra });

  confere('sem PIN, movimentar é recusado', contexto.executar('membroMovimentar', { membroId: 'm1', tipo: 'afastamento' }).ok, false);
  confere('ler o livro sem PIN é recusado', contexto.executar('movimentos', { divisao: 'barra' }).ok, false);

  // Integrante novo: entrada no cadastro e no livro.
  contexto.executar('membroSalvar', { ...barra, id: 'm3', nome: 'Raposo', grau: 'VI', divisao: 'Barra - RJ4', funcoes: '', cargo: 'Social', entrada: '2026-10-01' });
  confere('integrante novo grava a data de entrada', membro('m3').entrada, '2026-10-01');
  confere('e entra no livro como Entrada', livro(), [['barra', 'm3', 'Entrada']]);
  contexto.executar('membroSalvar', { ...barra, id: 'm4', nome: 'Alfa', divisao: 'Barra - RJ4' });
  confere('sem data de entrada, vale hoje', membro('m4').entrada, daquiA(0));

  const r = mover({ membroId: 'm1', tipo: 'afastamento', data: '2026-10-10', motivo: 'Trabalho fora do estado' });
  confere('a Barra afasta o dela', [r.ok, r.eventosAbertosTirados], [true, 1]);
  confere('o afastado aparece assim no cadastro', [membro('m1').situacao, membro('m1').situacaoDesde], ['afastado', '2026-10-10']);
  confere('sai do evento aberto, fica no encerrado', presencasDe('m1'), ['velho']);
  // Editar pelo formulario (nome/grau) nao pode desfazer o afastamento.
  contexto.executar('membroSalvar', { ...barra, id: 'm1', nome: 'Costa Jr', grau: 'IX', divisao: 'Barra - RJ4', cargo: '' });
  confere('editar o cadastro não tira o afastamento', [membro('m1').nome, membro('m1').situacao], ['Costa Jr', 'afastado']);
  let erro = null;
  try { mover({ membroId: 'm1', tipo: 'afastamento' }); } catch (e) { erro = e.message; }
  confere('afastar de novo é recusado', erro, 'Este integrante ja esta afastado');
  erro = null;
  try { mover({ membroId: 'm2', tipo: 'retorno' }); } catch (e) { erro = e.message; }
  confere('retorno de quem não está afastado é recusado', erro, 'Este integrante nao esta afastado');

  // O Insight deixa o afastado de fora enquanto durar.
  confere('afastado fica fora do Insight', contexto.executar('insightEstatisticas', {}).membros.map(m => m.id).includes('m1'), false);

  mover({ membroId: 'm1', tipo: 'retorno', data: '2026-10-20' });
  confere('retorno volta a ativo', [membro('m1').situacao, membro('m1').situacaoDesde], ['', '']);
  confere('e volta pro Insight', contexto.executar('insightEstatisticas', {}).membros.map(m => m.id).includes('m1'), true);

  const desl = mover({ membroId: 'm2', tipo: 'desligamento', data: '2026-10-21', motivo: 'Pediu pra sair' });
  confere('desligar tira do cadastro', [desl.ok, membro('m2')], [true, undefined]);
  // A diferenca pro "Remover": o historico dos eventos encerrados fica.
  confere('o histórico do evento encerrado fica, o aberto sai', presencasDe('m2'), ['velho']);

  const invasao = mover({ membroId: 'o9', tipo: 'afastamento' });
  confere('a Barra NÃO afasta ninguém do Oeste', [invasao.ok, membro('o9').situacao], [false, '']);
  confere('o Regional afasta em qualquer divisão',
    contexto.executar('membroMovimentar', { escopo: 'barra', pin: '0418', membroId: 'o9', tipo: 'afastamento' }).ok, true);

  confere('o livro guarda tudo, na ordem', livro(), [['barra', 'm3', 'Entrada'], ['barra', 'm4', 'Entrada'],
    ['barra', 'm1', 'Afastamento'], ['barra', 'm1', 'Retorno'], ['barra', 'm2', 'Desligamento'], ['oeste', 'o9', 'Afastamento']]);
  const daBarra = contexto.executar('movimentos', { ...barra, divisao: 'barra' }).movimentos;
  confere('a Barra lê só o livro dela', daBarra.every(m => m.divisao === 'barra') && daBarra.length, 5);
  // A entrada do Alfa leva a data de hoje, entao quem fica no topo muda com
  // o dia em que o teste roda: confere a ordem, e nao quem e o primeiro.
  const bull = daBarra.find(m => m.nome === 'Bull');
  confere('do mais recente pro mais antigo, com tipo e motivo',
    [daBarra.every((m, i) => i === 0 || daBarra[i - 1].data >= m.data), bull.tipo, bull.motivo],
    [true, 'desligamento', 'Pediu pra sair']);
  confere('a Barra NÃO lê o livro do Regional (todas as divisões)', contexto.executar('movimentos', { ...barra, divisao: 'regional' }).ok, false);
  confere('o Regional lê o livro inteiro',
    contexto.executar('movimentos', { escopo: 'regional', pin: '0418', divisao: 'regional' }).movimentos.length, 6);
}

log('');
log('=== entrada/saída: transferência de divisão e grau a confirmar ===');
{
  const evc = (id, data, status, categoria) => { const l = ev(id, data, status); l[8] = categoria; return l; };
  // Barra: um encerrado e um aberto. Regional: um aberto. Oeste: um aberto,
  // um de ontem ainda nao encerrado e um sem data.
  const p = montaPlanilha([
    evc('velhoB', '2026-09-05', 'encerrado', 'barra'), evc('abertoB', daquiA(3), 'ativo', 'barra'),
    evc('abertoR', daquiA(4), 'ativo', 'regional'), evc('abertoO', daquiA(5), 'ativo', 'oeste'),
    evc('ontemO', daquiA(-1), 'ativo', 'oeste'), evc('semDataO', '', 'ativo', 'oeste'),
  ], [
    pr('velhoB', 'm1', 'Confirmado'), pr('abertoB', 'm1', 'Aguardando'), pr('abertoR', 'm1', 'Aguardando'),
    pr('abertoB', 'm2', 'Aguardando'), pr('abertoR', 'm2', 'Aguardando'), pr('abertoO', 'o9', 'Aguardando'),
  ]);
  // A aba como esta hoje: 9 colunas, sem "Grau a Confirmar".
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo', 'Situacao', 'Situacao Desde', 'Entrada'],
    ['m1', 'Costa', 'VI', 'Barra - RJ4', 'batedor', 'Diretor', '', '', '2019-03-12'],
    ['m2', 'Bull', 'X', 'Barra - RJ4', '', '', '', '', ''],
    ['o9', 'Fabiano', 'IX', 'Oeste - RJ4', '', '', '', '', '']]);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL: '0418', PIN_BARRA: '1801', PIN_OESTE: '1802' });
  const barra = { escopo: 'barra', pin: '1801' }, oeste = { escopo: 'oeste', pin: '1802' };
  const membro = (id) => contexto.executar('dados', {}).membros.find(m => m.id === id);
  const eventosDe = (mid) => p.abas.Presencas.dados.slice(1).filter(l => l[2] === mid).map(l => l[0]).sort();
  const tentar = (fn) => { try { const r = fn(); return r.ok === false ? r.erro : 'ok'; } catch (e) { return e.message; } };
  const transferir = (cred, extra) => contexto.executar('membroMovimentar', { ...cred, tipo: 'transferencia', ...extra });

  confere('o Oeste NÃO transfere quem é da Barra', transferir(oeste, { membroId: 'm1', destino: 'oeste' }).ok, false);
  confere('pra mesma divisão é recusado', tentar(() => transferir(barra, { membroId: 'm1', destino: 'barra' })), 'O integrante ja e desta divisao');
  confere('data no futuro é recusada', tentar(() => transferir(barra, { membroId: 'm1', destino: 'oeste', data: daquiA(2) })), 'A data nao pode ser no futuro');

  const r = transferir(barra, { membroId: 'm1', destino: 'oeste', motivo: 'Mudou de bairro' });
  confere('a Barra transfere o dela pro Oeste', [r.ok, r.eventosAbertosTirados, r.eventosAbertosColocados], [true, 1, 2]);
  const m1 = membro('m1');
  confere('muda de divisão, o cargo sai, funções e ingresso ficam, grau a confirmar',
    [m1.divisao, m1.grau, m1.cargo, m1.funcoes, m1.entrada, m1.grauPendente], ['Oeste - RJ4', 'VI', '', ['batedor'], '2019-03-12', true]);
  confere('eventos: o encerrado e o do Regional ficam, sai do aberto da Barra, entra nos do Oeste (sem o de ontem)',
    eventosDe('m1'), ['abertoO', 'abertoR', 'semDataO', 'velhoB']);
  confere('nos eventos do Oeste ele entra como Aguardando',
    p.abas.Presencas.dados.filter(l => l[2] === 'm1' && l[0] === 'abertoO').map(l => [l[3], l[4]]), [['Costa', 'Aguardando']]);

  // Um celular da Barra com a lista velha tenta editar quem ja foi pro Oeste:
  // agora e do Oeste, e a Barra nao mexe mais nele.
  confere('a Barra não edita quem já foi transferido', contexto.executar('membroSalvar',
    { ...barra, id: 'm1', nome: 'Costa Jr', grau: 'VI', divisao: 'Barra - RJ4', funcoes: 'batedor', cargo: '' }).ok, false);
  // O Oeste edita, e mandar outra divisao no pedido nao troca a dele.
  contexto.executar('membroSalvar', { ...oeste, id: 'm1', nome: 'Costa Jr', grau: 'VI', divisao: 'Barra - RJ4', funcoes: 'batedor', cargo: '' });
  confere('o Editar não troca a divisão', [membro('m1').nome, membro('m1').divisao, membro('m1').grauPendente], ['Costa Jr', 'Oeste - RJ4', true]);

  const livro = (cred, divisao) => contexto.executar('movimentos', { ...cred, divisao }).movimentos;
  confere('no livro da Barra: saiu, pro Oeste, com o motivo', livro(barra, 'barra').map(m => [m.tipo, m.nome, m.dePara, m.motivo]),
    [['transferenciaSaida', 'Costa', 'Oeste - RJ4', 'Mudou de bairro']]);
  confere('no livro do Oeste: chegou, da Barra', livro(oeste, 'oeste').map(m => [m.tipo, m.dePara]), [['transferenciaEntrada', 'Barra - RJ4']]);

  confere('a Barra NÃO confirma o grau de quem agora é do Oeste',
    contexto.executar('membroConfirmarGrau', { ...barra, membroId: 'm1', grau: 'VI', cargo: 'Social' }).ok, false);
  confere('confirmar grau sem PIN é recusado', contexto.executar('membroConfirmarGrau', { membroId: 'm1', grau: 'VI' }).ok, false);
  confere('grau inválido é recusado', tentar(() => contexto.executar('membroConfirmarGrau', { ...oeste, membroId: 'm1', grau: 'XX' })), 'Grau invalido');
  contexto.executar('membroConfirmarGrau', { ...oeste, membroId: 'm1', grau: 'VI', cargo: 'Social' });
  confere('o Oeste confirma: grau, cargo e o lembrete sai', [membro('m1').grau, membro('m1').cargo, membro('m1').grauPendente], ['VI', 'Social', false]);
  contexto.executar('membroConfirmarGrau', { ...oeste, membroId: 'm1', grau: 'X', cargo: 'Social' });
  confere('cargo só nos graus VI e V', [membro('m1').grau, membro('m1').cargo], ['X', '']);

  // Pra outra regional: sai do cadastro, o historico fica.
  confere('outra regional sem a divisão é recusado', tentar(() => transferir(barra, { membroId: 'm2', regionalDestino: 'RJ2' })), 'Faltou a divisao de destino');
  confere('"RJ4" como outra regional é recusado',
    tentar(() => transferir(barra, { membroId: 'm2', regionalDestino: 'rj 4', divisaoDestino: 'Oeste' })), 'Para a RJ4, escolha a divisao na lista');
  const fora = transferir(barra, { membroId: 'm2', regionalDestino: 'RJ2', divisaoDestino: 'Centro' });
  confere('pra outra regional: sai do cadastro e de todos os eventos abertos', [fora.ok, fora.eventosAbertosTirados, membro('m2'), eventosDe('m2')],
    [true, 2, undefined, []]);
  confere('e continua no livro, com o destino', livro(barra, 'barra').filter(m => m.membroId === 'm2').map(m => [m.tipo, m.dePara]),
    [['transferenciaSaida', 'RJ2 · Centro']]);

  confere('o Regional transfere em qualquer divisão',
    transferir({ escopo: 'barra', pin: '0418' }, { membroId: 'o9', destino: 'regional' }).ok, true);
  confere('quem vai pro Regional entra nos eventos abertos do Regional', eventosDe('o9'), ['abertoR']);
  confere('o Remover apaga a transferência do livro', (contexto.executar('membroRemover', { ...oeste, id: 'm1' }),
    livro({ escopo: 'regional', pin: '0418' }, 'regional').filter(m => m.membroId === 'm1').length), 0);
}

log('');
log('=== grau V: subir leva pro Regional, sair do V leva pra divisão ===');
{
  const evc = (id, data, status, categoria) => { const l = ev(id, data, status); l[8] = categoria; return l; };
  const p = montaPlanilha([
    evc('velhoB', '2026-09-05', 'encerrado', 'barra'), evc('abertoB', daquiA(3), 'ativo', 'barra'),
    evc('abertoR', daquiA(4), 'ativo', 'regional'), evc('abertoR2', daquiA(6), 'ativo', 'regional'),
    evc('abertoO', daquiA(5), 'ativo', 'oeste'),
  ], [
    pr('velhoB', 'm1', 'Confirmado'), pr('abertoB', 'm1', 'Aguardando'), pr('abertoR', 'm1', 'Aguardando'),
    pr('abertoR', 'r1', 'Aguardando'),
  ]);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo', 'Situacao', 'Situacao Desde', 'Entrada', 'Grau a Confirmar'],
    ['m1', 'Costa', 'VI', 'Barra - RJ4', 'batedor', 'Diretor', '', '', '2019-03-12', ''],
    ['m4', 'Antigo', 'V', 'Barra - RJ4', '', '', '', '', '', ''],
    ['m5', 'Parado', 'VIII', 'Barra - RJ4', '', '', 'Afastado', '2026-10-01', '', ''],
    ['r1', 'Lobo', 'V', 'Regional RJ4', '', 'Operacional', '', '', '', '']]);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL: '0418', PIN_BARRA: '1801', PIN_OESTE: '1802' });
  const barra = { escopo: 'barra', pin: '1801' };
  const regionalNaBarra = { escopo: 'barra', pin: '0418' }, regional = { escopo: 'regional', pin: '0418' };
  const membro = (id) => contexto.executar('dados', {}).membros.find(m => m.id === id);
  const eventosDe = (mid) => p.abas.Presencas.dados.slice(1).filter(l => l[2] === mid).map(l => l[0]).sort();
  const tentar = (fn) => { try { const r = fn(); return r.ok === false ? r.erro : 'ok'; } catch (e) { return e.message; } };
  const salvar = (cred, extra) => contexto.executar('membroSalvar', { ...cred, funcoes: '', cargo: '', ...extra });
  const livro = (divisao) => contexto.executar('movimentos', { ...regional, divisao: 'regional' }).movimentos
    .filter(m => m.divisao === divisao).map(m => [m.tipo, m.membroId, m.dePara]);

  confere('a Barra NÃO sobe ninguém pro V', tentar(() => salvar(barra, { id: 'm1', nome: 'Costa', grau: 'V' })),
    'Só o Regional sobe um irmão pro grau V. Entre no modo organizador com o PIN do Regional');
  confere('e o irmão fica como estava', [membro('m1').divisao, membro('m1').grau, membro('m1').cargo], ['Barra - RJ4', 'VI', 'Diretor']);
  confere('o Editar comum da Barra continua igual', [salvar(barra, { id: 'm1', nome: 'Costa', grau: 'VI', funcoes: 'batedor', cargo: 'Diretor' }).ok,
    membro('m1').divisao, livro('barra').length], [true, 'Barra - RJ4', 0]);

  // O Regional entra na Barra com o PIN dele e sobe o Costa.
  const r = salvar(regionalNaBarra, { id: 'm1', nome: 'Costa', grau: 'V', funcoes: 'batedor', cargo: 'Social Regional' });
  confere('o Regional sobe: vai pro Regional', [r.ok, r.nivel, r.divisao, r.eventosAbertosTirados, r.eventosAbertosColocados],
    [true, 'sobe', 'regional', 1, 1]);
  const m1 = membro('m1');
  confere('mesmo cadastro, no Regional, grau V com o cargo do V, funções e ingresso ficam',
    [m1.id, m1.divisao, m1.grau, m1.cargo, m1.funcoes, m1.entrada, m1.grauPendente],
    ['m1', 'Regional RJ4', 'V', 'Social Regional', ['batedor'], '2019-03-12', false]);
  confere('eventos: sai do aberto da Barra, o encerrado fica, entra nos abertos do Regional que faltavam',
    eventosDe('m1'), ['abertoR', 'abertoR2', 'velhoB']);
  confere('no livro da Barra: subiu, pro Regional', livro('barra'), [['subidaRegional', 'm1', 'Regional RJ4']]);
  confere('no livro do Regional: subiu, vindo da Barra', livro('regional'), [['subidaRegional', 'm1', 'Barra - RJ4']]);
  confere('a Barra não edita mais quem subiu', salvar(barra, { id: 'm1', nome: 'Costa', grau: 'V' }).ok, false);

  // Descer do V pede a divisao, e nunca o proprio Regional.
  confere('descer sem a divisão é recusado', tentar(() => salvar(regional, { id: 'm1', nome: 'Costa', grau: 'VI' })), 'Escolha a divisão para onde ele vai');
  confere('descer "pro Regional" é recusado', tentar(() => salvar(regional, { id: 'm1', nome: 'Costa', grau: 'VI', destino: 'regional' })),
    'Escolha a divisão para onde ele vai');
  const d = salvar(regional, { id: 'm1', nome: 'Costa', grau: 'VI', funcoes: 'batedor', cargo: 'Subdiretor', destino: 'oeste' });
  confere('o Regional desce pro Oeste', [d.ok, d.nivel, d.divisao, d.eventosAbertosTirados, d.eventosAbertosColocados], [true, 'desce', 'oeste', 0, 1]);
  confere('no Oeste, grau VI com o cargo novo', [membro('m1').divisao, membro('m1').grau, membro('m1').cargo], ['Oeste - RJ4', 'VI', 'Subdiretor']);
  confere('eventos: continua nos do Regional e entra no aberto do Oeste', eventosDe('m1'), ['abertoO', 'abertoR', 'abertoR2', 'velhoB']);
  confere('no livro: desceu, dos dois lados', [livro('regional').filter(m => m[0] === 'descidaDivisao'), livro('oeste')],
    [[['descidaDivisao', 'm1', 'Oeste - RJ4']], [['descidaDivisao', 'm1', 'Regional RJ4']]]);

  // O que NAO muda ninguem de lugar.
  salvar(regional, { id: 'r1', nome: 'Lobo Mau', grau: 'V', cargo: 'Operacional' });
  confere('editar um grau V do Regional sem mudar o grau: fica', [membro('r1').nome, membro('r1').divisao], ['Lobo Mau', 'Regional RJ4']);
  salvar(regional, { id: 'r1', nome: 'Lobo Mau', grau: 'II' });
  confere('do V pros graus I a IV: fica no Regional (outro comando, mais pra frente)', [membro('r1').grau, membro('r1').divisao], ['II', 'Regional RJ4']);
  salvar(barra, { id: 'm4', nome: 'Antigo Jr', grau: 'V' });
  confere('quem já era V numa divisão, de antes da regra, a divisão edita e ele fica', [membro('m4').nome, membro('m4').divisao], ['Antigo Jr', 'Barra - RJ4']);

  // Afastado sobe, mas nao entra em evento.
  const a = salvar(regionalNaBarra, { id: 'm5', nome: 'Parado', grau: 'V' });
  confere('afastado sobe sem entrar nos eventos do Regional', [a.nivel, a.eventosAbertosColocados, eventosDe('m5'), membro('m5').situacao],
    ['sobe', 0, [], 'afastado']);
}

log('');
log('=== abertura do app: os convocados de cada evento numa leitura só ===');
{
  // Presencas misturadas fora de ordem, um evento sem ninguem e uma linha
  // sem membro - a resposta tem que ser igual a do jeito antigo (filtrar a
  // aba inteira evento por evento).
  const p = montaPlanilha([ev('e1', '2026-10-01', 'encerrado'), ev('e2', '2026-10-02', 'ativo'), ev('e3', '2026-10-03', 'ativo')], [
    pr('e2', 'm3', 'Aguardando'), pr('e1', 'm1', 'Confirmado'), pr('e2', 'm1', 'Confirmado'),
    pr('e1', 'm2', 'Familia'), pr('e2', '', 'Aguardando'), pr('e1', 'm3', 'Aguardando'),
  ]);
  const { contexto } = carregaCodeGs(p, {});
  const antigo = (id) => p.abas.Presencas.dados.slice(1).filter(l => String(l[0]) === id && l[2]).map(l => String(l[2]));
  const eventos = contexto.executar('dados', {}).eventos;
  confere('cada evento com os mesmos convocados, na mesma ordem, do jeito antigo',
    eventos.map(e => [e.id, e.memberIds]), ['e1', 'e2', 'e3'].map(id => [id, antigo(id)]));
  confere('evento sem ninguém vem com a lista vazia', eventos.find(e => e.id === 'e3').memberIds, []);
}

log('');
log('=== isolamento: cada divisão só mexe no que é dela ===');
{
  const evc = (id, categoria) => { const l = ev(id, daquiA(5), 'ativo'); l[8] = categoria; return l; };
  const p = montaPlanilha([evc('b1', 'barra'), evc('o1', 'oeste'), evc('r1', 'regional')], [pr('o1', 'o9', 'Aguardando')]);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo'],
    ['m1', 'Costa', 'VI', 'Barra - RJ4', '', ''], ['o9', 'Fabiano', 'IX', 'Oeste - RJ4', '', '']]);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL: '0418', PIN_BARRA: '1801', PIN_OESTE: '1802' });
  const barra = { escopo: 'barra', pin: '1801' };
  const regional = { escopo: 'regional', pin: '0418' };
  const chaveMestra = { escopo: 'barra', pin: '0418' };
  const ok = (acao, params) => { try { return contexto.executar(acao, params).ok !== false; } catch (e) { return 'erro: ' + e.message; } };
  const eventos = () => contexto.executar('dados', {}).eventos.map(e => e.id).sort();
  const nomeDe = (id) => (contexto.executar('dados', {}).membros.find(m => m.id === id) || {}).nome;

  // Eventos.
  confere('a Barra NÃO apaga evento do Oeste', [ok('eventoRemover', { ...barra, id: 'o1' }), eventos()], [false, ['b1', 'o1', 'r1']]);
  confere('a Barra NÃO apaga evento do Regional', ok('eventoRemover', { ...barra, id: 'r1' }), false);
  confere('a Barra NÃO edita evento do Oeste', ok('eventoSalvar', { ...barra, id: 'o1', nome: 'Invadido', categoria: 'barra', status: 'ativo' }), false);
  confere('e o evento do Oeste continua como era', contexto.executar('dados', {}).eventos.find(e => e.id === 'o1').nome, 'Evento o1');
  confere('a Barra NÃO cria evento no Oeste', ok('eventoSalvar', { ...barra, nome: 'Novo', categoria: 'oeste' }), false);
  confere('a Barra NÃO muda o evento dela pro Oeste', ok('eventoSalvar', { ...barra, id: 'b1', nome: 'Evento b1', categoria: 'oeste' }), false);
  confere('a Barra edita o evento dela', ok('eventoSalvar', { ...barra, id: 'b1', nome: 'Pub da Barra', categoria: 'barra', status: 'ativo' }), true);
  confere('a Barra NÃO cola convocação no Oeste', ok('criarEventoDeTexto', { ...barra, nome: 'X', categoria: 'oeste', membros: [] }), false);
  confere('a Barra NÃO corrige convocação de evento do Oeste', ok('criarEventoDeTexto', { ...barra, id: 'o1', nome: 'X', categoria: 'barra', membros: [] }), false);
  confere('a Barra NÃO marca no calendário do Oeste', ok('criarEventosDeCalendario', { ...barra, categoria: 'oeste', eventos: [{ data: daquiA(9), tipo: 'Pub' }] }), false);
  confere('a Barra marca no calendário dela', ok('criarEventosDeCalendario', { ...barra, categoria: 'barra', eventos: [{ data: daquiA(9), tipo: 'Pub' }] }), true);

  // Membros.
  confere('a Barra NÃO edita integrante do Oeste', [ok('membroSalvar', { ...barra, id: 'o9', nome: 'Invadido', divisao: 'Oeste - RJ4' }), nomeDe('o9')], [false, 'Fabiano']);
  confere('a Barra NÃO remove integrante do Oeste', [ok('membroRemover', { ...barra, id: 'o9' }), nomeDe('o9')], [false, 'Fabiano']);
  confere('a Barra NÃO cadastra integrante no Oeste', ok('membroSalvar', { ...barra, id: 'n1', nome: 'Novo', divisao: 'Oeste - RJ4' }), false);
  confere('a Barra cadastra na Barra', [ok('membroSalvar', { ...barra, id: 'n2', nome: 'Novo', divisao: 'Barra - RJ4' }), nomeDe('n2')], [true, 'Novo']);
  confere('remover quem não existe avisa', ok('membroRemover', { ...barra, id: 'nao-existe' }), false);

  // Insight: so o Regional.
  confere('a Barra NÃO registra rodada de Insight', ok('insightSalvar', { ...barra, marcacoes: '{}' }), false);
  confere('a Barra NÃO tira ninguém do Insight', ok('insightMembroRemover', { ...barra, id: 'o9' }), false);
  confere('o Regional registra rodada de Insight', ok('insightSalvar', { ...regional, marcacoes: JSON.stringify({ m1: true }) }), true);

  // Responsavel (tem telefone).
  confere('a Barra NÃO lê o responsável do Oeste', ok('responsavel', { ...barra, categoria: 'oeste' }), false);
  confere('a Barra lê o dela', ok('responsavel', { ...barra, categoria: 'barra' }), true);

  // O que ja era protegido continua.
  confere('doações, caixinha e Entrada/Saída do Oeste continuam fechadas pra Barra',
    [ok('doacoes', { ...barra, divisao: 'oeste' }), ok('caixinha', { ...barra, divisao: 'oeste' }), ok('movimentos', { ...barra, divisao: 'oeste' }),
      ok('estoqueDoacoesMovimentar', { ...barra, divisao: 'oeste', tipo: 'entrada', itemNome: 'X', quantidade: 1 })],
    [false, false, false, false]);

  // A chave-mestra do Regional passa em tudo.
  confere('o Regional (chave-mestra) mexe em qualquer divisão',
    [ok('eventoSalvar', { ...chaveMestra, id: 'o1', nome: 'Evento o1', categoria: 'oeste', status: 'ativo' }),
      ok('membroSalvar', { ...chaveMestra, id: 'o9', nome: 'Fabiano', divisao: 'Oeste - RJ4' }),
      ok('responsavel', { ...chaveMestra, categoria: 'oeste' }), ok('eventoRemover', { ...chaveMestra, id: 'o1' })],
    [true, true, true, true]);
}

log('');
log('=== doações nos eventos do Regional (04/11/2026) ===');
{
  const evR = (id, data, status) => { const l = ev(id, data, status); l[8] = 'regional'; return l; };
  const p = montaPlanilha([evR('r1', '2026-11-02', 'ativo'), ev('b1', '2026-11-03', 'ativo')],
    [pr('r1', 'm1', 'Confirmado'), pr('r1', 'o9', 'Aguardando')]);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo'],
    ['m1', 'Costa', 'VI', 'Barra - RJ4', '', ''], ['o9', 'Fabiano', 'X', 'Oeste - RJ4', '', '']]);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL: '0418', PIN_BARRA: '1801' });
  const regional = { escopo: 'regional', pin: '0418', divisao: 'regional' };
  const barra = { escopo: 'barra', pin: '1801', divisao: 'barra' };

  const lido = contexto.executar('doacoes', regional);
  confere('o Regional lê só os eventos dele, com os convocados de todas as divisões',
    lido.eventos.map(e => [e.id, e.convocados, e.confirmados]), [['r1', ['m1', 'o9'], ['m1']]]);
  const salvo = contexto.executar('doacoesSalvar', { ...regional, eventoId: 'r1', kgs: JSON.stringify({ m1: 1, o9: 2 }) });
  confere('o Regional salva as doações do evento dele', [salvo.ok, salvo.doadores, salvo.totalKg], [true, 2, 3]);
  const estoque = contexto.executar('doacoes', regional).estoque;
  confere('o kg vai pro estoque do Regional, com a data do evento',
    [estoque.itens[0].saldo, estoque.movimentos.map(m => [m.tipo, m.data, m.quantidade])], [3, [['entrada', '2026-11-02', 3]]]);
  confere('e não pro da Barra', contexto.executar('doacoes', barra).estoque.itens[0].saldo, 0);
  confere('a Barra NÃO grava no evento do Regional',
    contexto.executar('doacoesSalvar', { ...barra, eventoId: 'r1', kgs: JSON.stringify({ m1: 5 }) }).ok, false);
}

log('');
log('=== caixinha do Regional (das divisões) e o kg no estoque ===');
{
  const p = montaPlanilha([], []);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL: '0418', PIN_BARRA: '1801' });
  const regional = { escopo: 'regional', pin: '0418', divisao: 'regional' };
  const tentar = (fn) => { try { const r = fn(); return r.ok === false ? r.erro : 'ok'; } catch (e) { return e.message; } };

  const r = contexto.executar('caixinhaSalvar', { ...regional, mes: '2026-10', membroIds: 'oeste,barra,recreio',
    valores: JSON.stringify({ oeste: 90, barra: 70 }) });
  confere('o Regional lança o mês das divisões', [r.pagaram, r.total, r.totalValor], [2, 3, 160]);
  confere('cada linha guarda a divisão e o nome dela', p.abas.Caixinha.dados.slice(1).map(l => [l[0], l[2], l[3], l[4], l[6]]), [
    ['regional', 'oeste', 'Oeste - RJ4', 'Sim', 90], ['regional', 'barra', 'Barra - RJ4', 'Sim', 70], ['regional', 'recreio', 'Recreio - RJ4', 'Nao', '']]);
  confere('e é lido de volta', contexto.executar('caixinha', regional).meses[0].membros.map(m => [m.id, m.nome, m.valor]),
    [['oeste', 'Oeste - RJ4', 90], ['barra', 'Barra - RJ4', 70], ['recreio', 'Recreio - RJ4', 0]]);
  confere('na caixinha do Regional só entram divisões', tentar(() => contexto.executar('caixinhaSalvar', { ...regional, mes: '2026-11', membroIds: 'm1' })),
    'Divisao desconhecida: m1');
  confere('o Regional não contribui pra ele mesmo', tentar(() => contexto.executar('caixinhaSalvar', { ...regional, mes: '2026-11', membroIds: 'regional' })),
    'Divisao desconhecida: regional');
  confere('a Barra não mexe na caixinha do Regional',
    contexto.executar('caixinhaSalvar', { escopo: 'barra', pin: '1801', divisao: 'regional', mes: '2026-11', membroIds: 'barra' }).ok, false);

  const entrar = (extra) => contexto.executar('estoqueDoacoesMovimentar', { ...regional, tipo: 'entrada', ...extra });
  entrar({ itemNome: 'Arroz', medida: 'kg', quantidade: 20.5 });
  entrar({ itemNome: 'Cobertor', medida: 'un', quantidade: 3 });
  confere('o estoque do Regional, com kg e casa decimal (e os alimentos dos eventos primeiro)',
    contexto.executar('doacoes', regional).estoque.itens.map(x => [x.nome, x.medida, x.saldo]),
    [['Alimentos (dos eventos)', 'kg', 0], ['Arroz', 'kg', 20.5], ['Cobertor', 'un', 3]]);
  confere('kg com duas casas decimais é recusado', tentar(() => entrar({ itemNome: 'Feijão', medida: 'kg', quantidade: 2.55 })), 'Quantidade invalida (kg, com ate uma casa decimal)');
  confere('un com decimal continua recusado', tentar(() => entrar({ itemNome: 'Blusa', quantidade: 1.5 })), 'Quantidade invalida (numero inteiro)');
}

log('');
log('=== data de ingresso: Editar e "Preencher datas" ===');
{
  const p = montaPlanilha([], []);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo', 'Situacao', 'Situacao Desde', 'Entrada'],
    ['m1', 'Costa', 'VI', 'Barra - RJ4', '', 'Diretor', '', '', ''], ['m2', 'Bull', 'X', 'Barra - RJ4', '', '', '', '', ''],
    ['n1', 'Novo', 'X', 'Barra - RJ4', '', '', '', '', '2026-10-01'], ['o9', 'Fabiano', 'IX', 'Oeste - RJ4', '', '', '', '', '']]);
  p.abas.Movimentacoes = novaAba('Movimentacoes', [['ID', 'Data', 'Divisao', 'ID Membro', 'Membro', 'Grau', 'Tipo', 'Motivo', 'Registrado em'],
    ['v1', '2026-10-01', 'barra', 'n1', 'Novo', 'X', 'Entrada', '', '']]);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL: '0418', PIN_BARRA: '1801', PIN_OESTE: '1802' });
  const barra = { escopo: 'barra', pin: '1801' };
  const entrada = id => p.abas.Membros.dados.find(l => l[0] === id)[8];
  const livro = () => p.abas.Movimentacoes.dados.slice(1).map(l => [l[1], l[3], l[6]]);
  const tentar = (fn) => { try { const r = fn(); return r.ok === false ? r.erro : 'ok'; } catch (e) { return e.message; } };
  const editar = (extra) => contexto.executar('membroSalvar', { ...barra, id: 'm1', nome: 'Costa', grau: 'VI', divisao: 'Barra - RJ4', funcoes: '', cargo: 'Diretor', ...extra });

  editar({ entrada: '2019-03-12' });
  confere('o Editar grava a data de ingresso de quem já estava cadastrado', entrada('m1'), '2019-03-12');
  confere('e NÃO cria entrada no livro de Entrada/Saída', livro(), [['2026-10-01', 'n1', 'Entrada']]);
  editar({});
  confere('um app antigo, que não manda a data, não apaga a de ninguém', entrada('m1'), '2019-03-12');
  confere('data no futuro é recusada', tentar(() => editar({ entrada: daquiA(3) })), 'A data de ingresso nao pode ser no futuro');
  confere('data que não existe é recusada', tentar(() => editar({ entrada: '2019-02-30' })), 'Data de ingresso invalida: 2019-02-30');
  contexto.executar('membroSalvar', { ...barra, id: 'n1', nome: 'Novo', grau: 'X', divisao: 'Barra - RJ4', funcoes: '', cargo: '', entrada: '2026-09-20' });
  confere('corrigir a data de quem entrou pelo cadastro corrige o livro junto', [entrada('n1'), livro()], ['2026-09-20', [['2026-09-20', 'n1', 'Entrada']]]);

  confere('preencher datas sem PIN é recusado', contexto.executar('membrosEntradaSalvar', { datas: '{}' }).ok, false);
  const r = contexto.executar('membrosEntradaSalvar', { ...barra, datas: JSON.stringify({ m2: '2015-06-01', o9: '2010-01-01', m1: '' }) });
  confere('preencher datas: grava os da divisão, recusa o do Oeste, ignora em branco',
    [r.salvos, r.recusados, entrada('m2'), entrada('o9'), entrada('m1')], [1, 1, '2015-06-01', '', '2019-03-12']);
  confere('preencher datas também não mexe no livro', livro().length, 1);
  confere('preencher datas com uma data errada recusa tudo antes de gravar',
    [tentar(() => contexto.executar('membrosEntradaSalvar', { ...barra, datas: JSON.stringify({ m2: '2014-01-01', m1: '2099-01-01' }) })), entrada('m2')],
    ['A data de ingresso nao pode ser no futuro', '2015-06-01']);
  confere('o Regional preenche o Oeste', contexto.executar('membrosEntradaSalvar', { escopo: 'regional', pin: '0418', datas: JSON.stringify({ o9: '2010-01-01' }) }).salvos, 1);
  confere('e a data volta na leitura do cadastro', contexto.executar('dados', {}).membros.find(m => m.id === 'o9').entrada, '2010-01-01');
}

log('');
log('=== remover: cadastro feito errado some de tudo ===');
{
  const p = montaPlanilha([ev('b1', '2026-09-05', 'encerrado')], [pr('b1', 'm1', 'Confirmado'), pr('b1', 'm2', 'Confirmado')]);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo', 'Situacao', 'Situacao Desde', 'Entrada'],
    ['m1', 'Teste', 'X', 'Barra - RJ4', '', '', '', '', '2026-10-18'], ['m2', 'Bull', 'X', 'Barra - RJ4', '', '', '', '', '']]);
  const mv = (id, mid, nome, tipo) => [id, '2026-10-01', 'barra', mid, nome, 'X', tipo, '', '01/10/2026 10:00'];
  p.abas.Movimentacoes = novaAba('Movimentacoes', [['ID', 'Data', 'Divisao', 'ID Membro', 'Membro', 'Grau', 'Tipo', 'Motivo', 'Registrado em'],
    mv('v1', 'm1', 'Teste', 'Entrada'), mv('v2', 'm2', 'Bull', 'Entrada'),
    // Removido ANTES desta correcao: a entrada ficou orfa no livro.
    mv('v3', 'mx', 'Antigo teste', 'Entrada'),
    // Desligado: saiu do cadastro, mas o livro dele continua valendo.
    mv('v4', 'md', 'Saiu', 'Entrada'), mv('v5', 'md', 'Saiu', 'Desligamento')]);
  p.abas.Doacoes = novaAba('Doacoes', [['ID Evento', 'Evento', 'Divisao', 'ID Membro', 'Membro', 'Kg', 'Atualizado em'],
    ['b1', 'Evento b1', 'barra', 'm1', 'Teste', 1, ''], ['b1', 'Evento b1', 'barra', 'm2', 'Bull', 1, '']]);
  p.abas.Caixinha = novaAba('Caixinha', [['Divisao', 'Mes', 'ID Membro', 'Membro', 'Pagou', 'Atualizado em', 'Valor'],
    ['barra', '2026-10', 'm1', 'Teste', 'Sim', '', 30], ['barra', '2026-10', 'm2', 'Bull', 'Nao', '', '']]);
  p.abas.InsightPresencas = novaAba('InsightPresencas', [['ID Rodada', 'ID Membro', 'Membro', 'Divisao', 'Fez'],
    ['r1', 'm1', 'Teste', 'Barra - RJ4', 'Sim'], ['r1', 'm2', 'Bull', 'Barra - RJ4', 'Nao']]);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL: '0418', PIN_BARRA: '1801' });
  const barra = { escopo: 'barra', pin: '1801' };
  const livro = () => contexto.executar('movimentos', { ...barra, divisao: 'barra' }).movimentos.map(m => m.id).sort();
  const ids = (nome, col) => p.abas[nome].dados.slice(1).map(l => l[col]);

  confere('quem foi removido antes da correção some do livro; o desligado fica', livro(), ['v1', 'v2', 'v4', 'v5']);
  confere('remover sem PIN é recusado', contexto.executar('membroRemover', { id: 'm1' }).ok, false);
  contexto.executar('membroRemover', { ...barra, id: 'm1' });
  confere('some do cadastro e das presenças', [ids('Membros', 0), ids('Presencas', 2)], [['m2'], ['m2']]);
  confere('some do livro de Entrada/Saída', [ids('Movimentacoes', 3).filter(x => x === 'm1'), livro()], [[], ['v2', 'v4', 'v5']]);
  confere('some das doações, da caixinha e do Insight', [ids('Doacoes', 3), ids('Caixinha', 2), ids('InsightPresencas', 1)], [['m2'], ['m2'], ['m2']]);
  confere('e remover não cria aba que não existia', p.abas.InsightExcluidos, undefined);
}

log('');
log('=== ações sociais: o planejador de cada divisão ===');
{
  const p = montaPlanilha([], []);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL: '0418', PIN_BARRA: '1801', PIN_OESTE: '1802' });
  const barra = { escopo: 'barra', pin: '1801', divisao: 'barra' };
  const oeste = { escopo: 'oeste', pin: '1802', divisao: 'oeste' };
  const ler = (quem) => contexto.executar('acoesSociais', quem || barra);
  const tenta = (acao, params) => { try { return contexto.executar(acao, params); } catch (e) { return { erro: e.message }; } };

  confere('ler sem PIN é recusado', contexto.executar('acoesSociais', { divisao: 'barra' }).ok, false);
  confere('nada ainda: tudo vazio', [ler().ideias, ler().agenda, ler().textos], [[], [], []]);

  // O banco de ideias.
  const agasalho = contexto.executar('acaoSocialIdeiaSalvar', { ...barra, emoji: '🧥', nome: '  Doação de  agasalhos ', descricao: 'Roupas e cobertores', precisa: 'Ponto de coleta' }).id;
  const sangue = contexto.executar('acaoSocialIdeiaSalvar', { ...barra, emoji: '🩸', nome: 'Doação de sangue' }).id;
  confere('as ideias vêm em ordem de nome, com o espaço arrumado', ler().ideias.map(i => i.emoji + ' ' + i.nome), ['🧥 Doação de agasalhos', '🩸 Doação de sangue']);
  confere('ideia sem nome é recusada', tenta('acaoSocialIdeiaSalvar', { ...barra, nome: '  ' }).erro, 'Escreva o nome da acao');

  // A agenda: a ideia do mes, e mais de uma no mesmo mes.
  const julho = contexto.executar('acaoSocialAgendaSalvar', { ...barra, mes: '2027-07', ideiaId: agasalho, data: '2027-07-10', horario: '09:00', local: 'Sede', situacao: 'planejada' }).id;
  contexto.executar('acaoSocialAgendaSalvar', { ...barra, mes: '2027-02', ideiaId: sangue });
  contexto.executar('acaoSocialAgendaSalvar', { ...barra, mes: '2027-07', acao: 'Bingo no asilo', emoji: '🎱', data: '2027-07-03' });
  confere('a agenda vem por mês e, no mês, por data', ler().agenda.map(a => a.mes + ' ' + a.acao),
    ['2027-02 Doação de sangue', '2027-07 Bingo no asilo', '2027-07 Doação de agasalhos']);
  const j = ler().agenda.find(a => a.id === julho);
  confere('com tudo o que foi marcado', [j.emoji, j.data, j.horario, j.local, j.situacao, j.eventoId], ['🧥', '2027-07-10', '09:00', 'Sede', 'planejada', '']);
  confere('sem situação, é ideia', ler().agenda[0].situacao, 'ideia');
  confere('o mês fica como texto na planilha', p.abas.AcoesSociaisAgenda.dados[1][2], '2027-07');

  confere('data fora do mês é recusada', tenta('acaoSocialAgendaSalvar', { ...barra, mes: '2027-07', ideiaId: agasalho, data: '2027-08-01' }).erro, 'A data tem que ser no mes escolhido');
  confere('mês inválido é recusado', tenta('acaoSocialAgendaSalvar', { ...barra, mes: '2027-13', ideiaId: agasalho }).erro, 'Mes invalido');
  confere('horário inválido é recusado', tenta('acaoSocialAgendaSalvar', { ...barra, mes: '2027-07', ideiaId: agasalho, horario: '25:00' }).erro, 'Horario invalido');
  confere('sem ação é recusado', tenta('acaoSocialAgendaSalvar', { ...barra, mes: '2027-07' }).erro, 'Escolha a acao do mes');

  // Trocar a acao do mes, e o evento criado pelo "Criar evento".
  contexto.executar('acaoSocialAgendaSalvar', { ...barra, id: julho, mes: '2027-07', ideiaId: sangue, situacao: 'confirmada', eventoId: 'ev9' });
  contexto.executar('acaoSocialAgendaSalvar', { ...barra, id: julho, mes: '2027-07', ideiaId: sangue, situacao: 'confirmada' });
  const j2 = ler().agenda.find(a => a.id === julho);
  confere('trocar a ação corrige a mesma linha', [ler().agenda.length, j2.acao, j2.situacao], [3, 'Doação de sangue', 'confirmada']);
  confere('o evento criado fica guardado, mesmo salvando sem ele', j2.eventoId, 'ev9');

  // Renomear a ideia atualiza os meses; apagar a ideia nao apaga os meses.
  contexto.executar('acaoSocialIdeiaSalvar', { ...barra, id: sangue, emoji: '🩸', nome: 'Doação de sangue e plaquetas' });
  confere('renomear a ideia atualiza os meses que a usam', ler().agenda.filter(a => a.ideiaId === sangue).map(a => a.acao),
    ['Doação de sangue e plaquetas', 'Doação de sangue e plaquetas']);
  contexto.executar('acaoSocialIdeiaRemover', { ...barra, id: sangue });
  confere('apagar a ideia não apaga os meses', [ler().ideias.length, ler().agenda.length], [1, 3]);

  // Textos prontos, com as quebras de linha.
  const t = contexto.executar('acaoSocialTextoSalvar', { ...barra, titulo: 'Motivacional', texto: 'Nunca se esqueçam, senhores.\r\nI.S.S.I\n\nAlmeida. VI' }).id;
  confere('o texto guarda as quebras de linha', ler().textos, [{ id: t, titulo: 'Motivacional', texto: 'Nunca se esqueçam, senhores.\nI.S.S.I\n\nAlmeida. VI' }]);
  confere('texto vazio é recusado', tenta('acaoSocialTextoSalvar', { ...barra, titulo: 'X', texto: '  ' }).erro, 'O texto esta vazio');

  // Cada divisao com o seu, e nenhuma mexe na outra.
  contexto.executar('acaoSocialIdeiaSalvar', { ...oeste, nome: 'Plantio de árvores' });
  confere('o Oeste tem o dele, e a Barra não vê', [ler(oeste).ideias.map(i => i.nome), ler().ideias.length], [['Plantio de árvores'], 1]);
  confere('a Barra NÃO lê o do Oeste', ler({ ...barra, divisao: 'oeste' }).ok, false);
  confere('a Barra NÃO cria no Oeste', tenta('acaoSocialIdeiaSalvar', { ...barra, divisao: 'oeste', nome: 'X' }).ok, false);
  confere('ninguém corrige nem apaga o da outra divisão (nem dizendo que é dele)',
    [tenta('acaoSocialAgendaSalvar', { ...oeste, pin: '1801', escopo: 'barra', id: julho, mes: '2027-07', acao: 'X' }).ok,
      tenta('acaoSocialIdeiaRemover', { escopo: 'oeste', pin: '1802', divisao: 'oeste', id: agasalho }).ok,
      tenta('acaoSocialTextoRemover', { escopo: 'oeste', pin: '1802', id: t }).ok],
    [false, false, false]);
  confere('e o da Barra continua inteiro', [ler().ideias.length, ler().agenda.length, ler().textos.length], [1, 3, 1]);
  confere('o Regional (chave-mestra) lê o de qualquer divisão', ler({ escopo: 'barra', pin: '0418', divisao: 'oeste' }).ideias.length, 1);

  contexto.executar('acaoSocialAgendaRemover', { ...barra, id: julho });
  confere('apagar uma ação da agenda', ler().agenda.map(a => a.mes + ' ' + a.acao), ['2027-02 Doação de sangue e plaquetas', '2027-07 Bingo no asilo']);
}

log('');
log('=== ações sociais: o rascunho entra de uma vez, só num planejador vazio ===');
{
  const p = montaPlanilha([], []);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL: '0418', PIN_BARRA: '1801' });
  const barra = { escopo: 'barra', pin: '1801', divisao: 'barra' };
  const tenta = (params) => { try { return contexto.executar('acoesSociaisImportar', params); } catch (e) { return { erro: e.message }; } };
  const rascunho = {
    ideias: [{ emoji: '🧥', nome: 'Doação de agasalhos', descricao: 'No frio', precisa: '' }, { emoji: '🩸', nome: 'Doação de sangue' }],
    agenda: [{ mes: '2027-07', ideia: 'Doação de agasalhos' }, { mes: '2027-02', ideia: 'Doação de sangue' }],
    textos: [{ titulo: 'Motivacional', texto: 'Juntos\nI.S.S.I' }],
  };
  confere('sem PIN é recusado', contexto.executar('acoesSociaisImportar', { ...rascunho, divisao: 'barra' }).ok, false);
  const r = tenta({ ...barra, ...rascunho });
  confere('carrega tudo e devolve o planejador', [r.ok, r.ideias.length, r.agenda.map(a => a.mes + ' ' + a.emoji + ' ' + a.acao + ' ' + a.situacao), r.textos.map(t => t.texto)],
    [true, 2, ['2027-02 🩸 Doação de sangue ideia', '2027-07 🧥 Doação de agasalhos ideia'], ['Juntos\nI.S.S.I']]);
  confere('cada mês aponta pra ideia carregada', r.agenda.every(a => r.ideias.some(i => i.id === a.ideiaId)), true);
  confere('carregar de novo é recusado (não duplica)', [tenta({ ...barra, ...rascunho }).erro, contexto.executar('acoesSociais', barra).ideias.length],
    ['O planejador desta divisao ja tem dados - o rascunho so entra num planejador vazio', 2]);
  confere('mês apontando pra ideia que não veio é recusado', tenta({ escopo: 'regional', pin: '0418', divisao: 'oeste', ideias: [], agenda: [{ mes: '2027-01', ideia: 'X' }] }).erro, 'Agenda invalida: 2027-01 X');
}

log('');
log('=== carteirinha: dado pessoal, só com o PIN da divisão do integrante ===');
{
  const p = montaPlanilha([], []);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo'],
    ['m1', 'Costa', 'VI', 'Barra - RJ4', '', 'Diretor'], ['m2', 'Bull', 'X', 'Barra - RJ4', '', ''], ['o9', 'Fabiano', 'IX', 'Oeste - RJ4', '', '']]);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL: '0418', PIN_BARRA: '1801', PIN_OESTE: '1802' });
  const barra = { escopo: 'barra', pin: '1801' };
  const tenta = (acao, params) => { try { return contexto.executar(acao, params); } catch (e) { return { erro: e.message }; } };
  const foto = 'data:image/jpeg;base64,' + 'A'.repeat(100);

  confere('ler sem PIN é recusado', contexto.executar('fichaMembro', { membroId: 'm1' }).ok, false);
  confere('sem carteirinha ainda: vazia', contexto.executar('fichaMembro', { ...barra, membroId: 'm1' }).ficha, null);
  confere('salva', tenta('fichaMembroSalvar', { ...barra, membroId: 'm1', telefone: '(21) 99999-0000 =x', emergenciaNome: ' Maria  Costa ',
    emergenciaParentesco: 'Esposa', emergenciaTelefone: '21 98888-1111', nascimento: '1985-03-12', tipoSanguineo: 'O+', saude: 'Alérgico a dipirona', foto,
    nomeCompleto: ' João  Carlos da Costa ', planoSaude: 'Unimed' }).ok, true);
  confere('lê tudo de volta, com o telefone limpo', contexto.executar('fichaMembro', { ...barra, membroId: 'm1' }).ficha,
    { telefone: '(21) 99999-0000', emergenciaNome: 'Maria Costa', emergenciaParentesco: 'Esposa', emergenciaTelefone: '21 98888-1111',
      nascimento: '1985-03-12', tipoSanguineo: 'O+', saude: 'Alérgico a dipirona', foto,
      nomeCompleto: 'João Carlos da Costa', planoSaude: 'Unimed' });
  tenta('fichaMembroSalvar', { ...barra, membroId: 'm1', telefone: '21 97777-2222', nascimento: '1985-03-12' });
  confere('editar sem mandar a foto mantém a foto', contexto.executar('fichaMembro', { ...barra, membroId: 'm1' }).ficha.foto, foto);
  // A tela manda a carteirinha inteira a cada salvar; so a foto e opcional.
  tenta('fichaMembroSalvar', { ...barra, membroId: 'm1', nascimento: '1985-03-12', foto: '' });
  confere('foto vazia tira a foto', contexto.executar('fichaMembro', { ...barra, membroId: 'm1' }).ficha.foto, '');
  confere('uma linha só por integrante', p.abas.MembrosFicha.dados.length - 1, 1);

  confere('a ficha não aparece na lista pública de membros', JSON.stringify(contexto.executar('dados', {}).membros).includes('9777'), false);
  confere('nascimento no futuro é recusado', tenta('fichaMembroSalvar', { ...barra, membroId: 'm1', nascimento: '2999-01-01' }).erro, 'Data de nascimento invalida');
  confere('tipo sanguíneo inventado é recusado', tenta('fichaMembroSalvar', { ...barra, membroId: 'm1', tipoSanguineo: 'Z+' }).erro, 'Tipo sanguineo invalido');
  confere('foto que não é JPEG é recusada', tenta('fichaMembroSalvar', { ...barra, membroId: 'm1', foto: 'data:image/png;base64,AAA' }).erro, 'Foto invalida ou grande demais');
  confere('foto grande demais é recusada', tenta('fichaMembroSalvar', { ...barra, membroId: 'm1', foto: 'data:image/jpeg;base64,' + 'A'.repeat(50000) }).erro, 'Foto invalida ou grande demais');

  confere('a Barra NÃO lê nem grava a carteirinha de quem é do Oeste',
    [tenta('fichaMembro', { ...barra, membroId: 'o9' }).ok, tenta('fichaMembroSalvar', { ...barra, membroId: 'o9', telefone: '1' }).ok], [false, false]);
  confere('o Regional (chave-mestra) grava a do Oeste', tenta('fichaMembroSalvar', { escopo: 'barra', pin: '0418', membroId: 'o9', nascimento: '1990-10-25' }).ok, true);

  // Varias de uma vez (exportar varias): o PIN vale pra cada um.
  confere('várias sem PIN é recusado', tenta('fichasVarias', { membroIds: 'm1,m2' }).ok, false);
  const varias = tenta('fichasVarias', { ...barra, membroIds: 'm1,m2,sumiu' });
  confere('várias: a de cada um, {} pra quem não tem e quem sumiu fica de fora',
    [Object.keys(varias.fichas).sort(), varias.fichas.m1.nascimento, varias.fichas.m2], [['m1', 'm2'], '1985-03-12', {}]);
  confere('várias: um só de outra divisão recusa tudo', tenta('fichasVarias', { ...barra, membroIds: 'm1,o9' }).ok, false);
  confere('várias: o Regional lê de todas', Object.keys(tenta('fichasVarias', { escopo: 'regional', pin: '0418', membroIds: 'm1,o9' }).fichas).sort(), ['m1', 'o9']);

  // Os aniversarios: so nome, divisao e data - nada de telefone.
  tenta('fichaMembroSalvar', { ...barra, membroId: 'm2', nascimento: '1992-10-23' });
  const aniv = contexto.executar('aniversarios', { ...barra, divisao: 'barra' }).aniversarios;
  confere('aniversários da Barra: só os dela, com nome e data', aniv.map(a => a.nome + ' ' + a.nascimento).sort(), ['Bull 1992-10-23', 'Costa 1985-03-12']);
  confere('sem telefone nem foto nos aniversários', JSON.stringify(aniv).includes('telefone') || JSON.stringify(aniv).includes('foto'), false);
  confere('a Barra NÃO lê os aniversários do Oeste', contexto.executar('aniversarios', { ...barra, divisao: 'oeste' }).ok, false);
  confere('o Regional vê os de todas', contexto.executar('aniversarios', { escopo: 'regional', pin: '0418', divisao: 'regional' }).aniversarios.length, 3);

  // Quem sai nao deixa dado pessoal pra tras.
  contexto.executar('membroMovimentar', { ...barra, membroId: 'm2', tipo: 'desligamento' });
  confere('desligar apaga a carteirinha', p.abas.MembrosFicha.dados.slice(1).map(l => l[0]).sort(), ['m1', 'o9']);
  contexto.executar('membroRemover', { ...barra, id: 'm1' });
  confere('remover apaga a carteirinha', p.abas.MembrosFicha.dados.slice(1).map(l => l[0]), ['o9']);
}

log('');
log('=== funções especiais: Batedores e Caveiras, à parte do resto ===');
{
  const p = montaPlanilha([], []);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo', 'Situacao', 'Situacao Desde', 'Entrada', 'Grau a Confirmar'],
    ['b1', 'Costa', 'VII', 'Barra - RJ4', 'batedor', '', '', '', '', ''],
    ['b2', 'Bull', 'IX', 'Oeste - RJ4', 'batedor,caveira', '', '', '', '', ''],
    ['c1', 'Tigre', 'VIII', 'Recreio - RJ4', 'caveira', '', '', '', '', ''],
    ['x1', 'Zeca', 'X', 'Barra - RJ4', '', '', '', '', '', ''],
    ['s1', 'Gato', 'IX', 'Recreio - RJ4', 'caveira_suplente', '', '', '', '', '']]);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL: '0418', PIN_BARRA: '1801' });
  const reg = { escopo: 'regional', pin: '0418' };
  const tenta = (acao, params) => { try { return contexto.executar(acao, params); } catch (e) { return { ok: false, erro: e.message }; } };
  const ler = (funcao) => contexto.executar('funcoesEspeciais', { ...reg, funcao }).eventos;

  confere('sem PIN é recusado', tenta('funcoesEspeciais', { funcao: 'batedor' }).ok, false);
  confere('o PIN da Barra é recusado', tenta('funcoesEspeciais', { escopo: 'barra', pin: '1801', funcao: 'batedor' }).ok, false);
  confere('a chave-mestra dentro de uma divisão também', tenta('funcoesEspeciais', { escopo: 'barra', pin: '0418', funcao: 'batedor' }).erro,
    'As Funcoes especiais sao exclusivas do Regional');
  confere('função inventada é recusada', tenta('funcoesEspeciais', { ...reg, funcao: 'sargento_armas' }).erro, 'Funcao especial desconhecida');

  confere('evento de Batedor não aceita quem não é Batedor',
    tenta('funcaoEventoSalvar', { ...reg, funcao: 'batedor', nome: 'Escolta', membroIds: 'b1,c1' }).erro, 'Tigre nao tem a funcao Batedor');
  confere('e nada foi gravado', [p.abas.FuncoesEventos.dados.length, p.abas.FuncoesPresencas.dados.length], [1, 1]);
  confere('evento sem ninguém é recusado', tenta('funcaoEventoSalvar', { ...reg, funcao: 'batedor', nome: 'Escolta', membroIds: '' }).erro,
    'Nenhum integrante com esta funcao para chamar');

  const id = contexto.executar('funcaoEventoSalvar', { ...reg, funcao: 'batedor', nome: 'Escolta Serra', data: daquiA(-1), horario: '07:30',
    endereco: 'Posto BR', membroIds: 'b1,b2' }).id;
  let ev = ler('batedor')[0];
  confere('cria com os Batedores em Aguardando, com divisão e grau',
    [ev.nome, ev.status, ev.presencas.map(x => [x.nome, x.grau, x.divisao, x.status])],
    ['Escolta Serra', 'ativo', [['Costa', 'VII', 'Barra - RJ4', 'aguardando'], ['Bull', 'IX', 'Oeste - RJ4', 'aguardando']]]);
  confere('a lista dos Caveiras não vê o evento dos Batedores', ler('caveira'), []);
  confere('e o resto do app também não', [contexto.executar('dados', {}).eventos, p.abas.Presencas.dados.length], [[], 1]);
  confere('as abas nascem com cabeçalhos legíveis', [p.abas.FuncoesEventos.dados[0], p.abas.FuncoesPresencas.dados[0]],
    [Array.from(contexto.CAB_FUNCOES_EVENTOS), Array.from(contexto.CAB_FUNCOES_PRESENCAS)]);

  contexto.executar('funcaoPresencasSalvar', { ...reg, eventoId: id, marcacoes: JSON.stringify({ b1: 'confirmado' }) });
  confere('marca a presença', ler('batedor')[0].presencas.map(x => x.status), ['confirmado', 'aguardando']);
  confere('status inventado é recusado', tenta('funcaoPresencasSalvar', { ...reg, eventoId: id, marcacoes: { b1: 'sumiu' } }).erro, 'Status invalido');

  contexto.executar('funcaoEventoStatus', { ...reg, id, status: 'encerrado' });
  ev = ler('batedor')[0];
  confere('encerrar: quem ficou Aguardando vira Não justificada', [ev.status, ev.presencas.map(x => x.status)], ['encerrado', ['confirmado', 'infracional']]);
  confere('encerrado não aceita Aguardando', tenta('funcaoPresencasSalvar', { ...reg, eventoId: id, marcacoes: { b2: 'aguardando' } }).erro,
    'Evento encerrado nao tem Aguardando');
  contexto.executar('funcaoEventoStatus', { ...reg, id, status: 'ativo' });
  confere('reabrir desfaz a falta do encerramento', ler('batedor')[0].presencas.map(x => x.status), ['confirmado', 'aguardando']);
  contexto.executar('funcaoPresencasSalvar', { ...reg, eventoId: id, marcacoes: { b2: 'infracional' } });
  contexto.executar('funcaoEventoStatus', { ...reg, id, status: 'encerrado' });
  contexto.executar('funcaoEventoStatus', { ...reg, id, status: 'ativo' });
  confere('mas a falta marcada à mão fica', ler('batedor')[0].presencas.map(x => x.status), ['confirmado', 'infracional']);

  contexto.executar('funcaoEventoSalvar', { ...reg, id, nome: 'Escolta Serra II', data: daquiA(-1), membroIds: 'b2' });
  ev = ler('batedor')[0];
  confere('editar troca o nome e a lista, e quem fica mantém o status',
    [ev.nome, ev.presencas.map(x => x.membroId + ':' + x.status)], ['Escolta Serra II', ['b2:infracional']]);

  confere('o Caveira Suplente não entra no evento de Batedor',
    tenta('funcaoEventoSalvar', { ...reg, funcao: 'batedor', nome: 'Escolta', membroIds: 'b1,s1' }).erro, 'Gato nao tem a funcao Batedor');
  confere('sem Caveira 01 escolhido, a leitura vem sem ele', contexto.executar('funcoesEspeciais', { ...reg, funcao: 'caveira' }).config, {});
  confere('o Caveira 01 é gravado', contexto.executar('funcaoConfigSalvar', { ...reg, chave: 'caveira01', valor: 'c1' }).config, { caveira01: 'c1' });
  confere('e volta na leitura dos Caveiras', contexto.executar('funcoesEspeciais', { ...reg, funcao: 'caveira' }).config, { caveira01: 'c1' });
  confere('o Caveira 01 tem que ser titular (o suplente não)', tenta('funcaoConfigSalvar', { ...reg, chave: 'caveira01', valor: 's1' }).erro, 'Gato nao e Caveira titular');
  confere('ajuste inventado é recusado', tenta('funcaoConfigSalvar', { ...reg, chave: 'outro', valor: '' }).erro, 'Ajuste desconhecido');
  confere('a Barra não escolhe o Caveira 01', tenta('funcaoConfigSalvar', { escopo: 'barra', pin: '1801', chave: 'caveira01', valor: 'c1' }).ok, false);
  confere('vazio tira a escolha, sem linha nova', [contexto.executar('funcaoConfigSalvar', { ...reg, chave: 'caveira01', valor: '' }).config, p.abas.FuncoesConfig.dados.length], [{ caveira01: '' }, 2]);

  const idSup = contexto.executar('funcaoEventoSalvar', { ...reg, funcao: 'caveira', nome: 'Apoio', membroIds: 'c1,s1' }).id;
  confere('mas entra no de Caveira', ler('caveira')[0].presencas.map(x => x.nome), ['Tigre', 'Gato']);
  contexto.executar('funcaoEventoRemover', { ...reg, id: idSup });

  const idCav = contexto.executar('funcaoEventoSalvar', { ...reg, funcao: 'caveira', nome: 'Treino', data: daquiA(2), membroIds: 'b2,c1' }).id;
  contexto.executar('membroMovimentar', { ...reg, membroId: 'c1', tipo: 'afastamento' });
  confere('afastar tira do evento aberto da função', ler('caveira')[0].presencas.map(x => x.membroId), ['b2']);
  contexto.executar('membroRemover', { ...reg, id: 'b2' });
  confere('remover apaga o integrante de todos os eventos da função', [ler('batedor')[0].presencas, ler('caveira')[0].presencas], [[], []]);

  confere('a Barra não apaga evento da função', tenta('funcaoEventoRemover', { escopo: 'barra', pin: '1801', id: idCav }).ok, false);
  contexto.executar('funcaoEventoRemover', { ...reg, id: idCav });
  confere('o Regional apaga', ler('caveira'), []);
}

log('');
log('=== ficha de admissão: o link do pretendente grava sem PIN, e confere tudo ===');
{
  const p = montaPlanilha([], []);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL: '0418', PIN_BARRA: '1801' });
  const ficha = (extra) => ({ divisao: 'curicica', nomeColete: 'Lobo', nomeCompleto: 'João da Silva', cpf: '529.982.247-25',
    rg: '12.345.678-9', nascimento: '1990-05-21', profissao: 'Mecânico', moto: 'Sim', carro: 'Nao', cep: '22790-000',
    endereco: 'Av. das Américas', numero: '100', complemento: 'Bloco 2', bairro: 'Recreio', cidade: 'Rio de Janeiro', uf: 'rj',
    celular: '21999998888', telResidencial: '2122223333', email: 'joao@email.com', emergenciaNome: 'Maria',
    emergenciaParentesco: 'Esposa', emergenciaTelefone: '(21) 98888-7777', camisa: 'G', colete: 'G6',
    coleteMaterial: 'Jeans', pagamento: 'À vista', parcelas: '5', coletePagamento: '2026-12-10', origem: 'Evento',
    quemIndicou: 'Fulano', site: '', ...extra });
  const tenta = (x) => { try { return contexto.executar('admissaoEnviar', x); } catch (e) { return { ok: false, erro: e.message }; } };
  const linhasP = () => (p.abas.Pretendentes ? p.abas.Pretendentes.dados.slice(1) : []);
  const outro = '111.444.777-35';

  confere('enviar sem PIN passa', tenta(ficha()).ok, true);
  const l = linhasP()[0];
  confere('uma linha, na divisão do link, já Em análise', [linhasP().length, l[1], l[2]], [1, 'curicica', 'Em análise']);
  confere('CPF, CEP, UF e telefones gravados no formato certo', [l[7], l[13], l[19], l[20], l[25]],
    ['529.982.247-25', '22790-000', 'RJ', '(21) 99999-8888', '(21) 98888-7777']);
  confere('à vista: as parcelas não valem; quem indicou só no Indicado', [l[30], l[33]], ['', '']);
  confere('o cabeçalho tem uma coluna por valor (o ID Membro vai vazio até o Aprovado)', [p.abas.Pretendentes.dados[0].length, l[34]], [l.length, '']);
  confere('a página antiga, sem a Saúde e a CNH, ainda grava (com elas em branco)', l.slice(35), ['', '', '', '', '', '', '', '', '']);
  confere('o mesmo CPF de novo é recusado e não troca a ficha',
    [tenta(ficha({ nomeColete: 'Outro' })).ok, linhasP().length, linhasP()[0][5]], [false, 1, 'Lobo']);
  confere('CPF inválido é recusado', tenta(ficha({ cpf: '529.982.247-26' })).ok, false);
  confere('sequência repetida não é CPF', tenta(ficha({ cpf: '111.111.111-11' })).ok, false);
  confere('link sem divisão é recusado', tenta(ficha({ cpf: outro, divisao: 'xyz' })).ok, false);
  confere('faltando campo obrigatório é recusado', tenta(ficha({ cpf: outro, nomeCompleto: ' ' })).ok, false);
  confere('escolha fora da lista é recusada', tenta(ficha({ cpf: outro, camisa: 'XXXG' })).ok, false);
  confere('parcelado sem parcelas válidas é recusado (de 2 a 10)',
    ['1', '11'].map(n => tenta(ficha({ cpf: outro, pagamento: 'Parcelado', parcelas: n })).ok), [false, false]);
  confere('tudo o que estava no PDF é obrigatório',
    ['complemento', 'telResidencial', 'coletePagamento'].map(c => tenta(ficha({ cpf: outro, [c]: '' })).ok), [false, false, false]);
  confere('tamanho de camisa não serve pro colete', tenta(ficha({ cpf: outro, colete: 'XG' })).ok, false);
  confere('telefone residencial: só "Não tenho" passa no lugar do número',
    [tenta(ficha({ cpf: outro, telResidencial: 'não tenho' })).ok, linhasP().length], [false, 1]);
  confere('indicado sem quem indicou é recusado', tenta(ficha({ cpf: outro, origem: 'Indicado', quemIndicou: '' })).ok, false);
  confere('nascimento no futuro é recusado', tenta(ficha({ cpf: outro, nascimento: daquiA(3) })).ok, false);
  confere('telefone sem DDD é recusado', tenta(ficha({ cpf: outro, celular: '99999-8888' })).ok, false);
  // A saude (25/11/2026): quem manda um campo dela tem de mandar todos.
  const saude = { tipoSanguineo: 'O+', convenio: 'Sim', convenioQual: 'Unimed', alergia: 'Nao', alergiaQual: 'ignorado', condicao: 'Sim', condicaoQual: 'Diabetes' };
  confere('saúde pela metade é recusada', tenta(ficha({ cpf: outro, tipoSanguineo: 'O+' })).ok, false);
  confere('tipo sanguíneo fora da lista é recusado', tenta(ficha({ cpf: outro, ...saude, tipoSanguineo: 'Z+' })).ok, false);
  confere('convênio Sim sem dizer qual é recusado', tenta(ficha({ cpf: outro, ...saude, convenioQual: '' })).ok, false);
  confere('condição Sim sem dizer qual é recusada', tenta(ficha({ cpf: outro, ...saude, condicaoQual: '' })).ok, false);
  // A CNH (30/11/2026): quem manda o numero tem de mandar a categoria certa.
  confere('CNH com categoria fora da lista é recusada', tenta(ficha({ cpf: outro, cnhNumero: '123', cnhCategoria: 'Z' })).ok, false);
  confere('CNH sem a categoria é recusada', tenta(ficha({ cpf: outro, cnhNumero: '123', cnhCategoria: '' })).ok, false);
  confere('nada recusado foi gravado', linhasP().length, 1);
  confere('parcelado e indicado entram',
    tenta(ficha({ cpf: outro, divisao: 'regional', pagamento: 'Parcelado', parcelas: '4', origem: 'Indicado' })).ok, true);
  confere('com as parcelas e quem indicou', [linhasP()[1][30], linhasP()[1][33]], ['4', 'Fulano']);
  confere('"Não tem" e "Não tenho" das caixinhas', tenta(ficha({ cpf: '123.456.789-09', complemento: 'Não tem', telResidencial: 'Não tenho' })).ok, true);
  confere('vão assim pra planilha', [linhasP()[2][16], linhasP()[2][21]], ['Não tem', 'Não tenho']);
  confere('o campo-isca preenchido finge que recebeu e não grava',
    [tenta(ficha({ cpf: '390.533.447-05', site: 'http://spam' })).ok, linhasP().length], [true, 3]);
  const hojeBR = contexto.agora().slice(0, 10);
  for (let i = 0; i < 37; i++) p.abas.Pretendentes.dados.push(['x' + i, 'barra', 'Novo', hojeBR + ' 10:00', '', 'N', 'N', '-']);
  confere('passou de 40 fichas no dia, recusa', tenta(ficha({ cpf: '390.533.447-05' })).ok, false);
  // A ficha nao pode ter virado acao protegida por engano: o pretendente nao
  // tem PIN, e o link pararia de funcionar pra todo mundo.
  confere('a ficha não está na lista de ações protegidas', contexto.ACOES_PROTEGIDAS.includes('admissaoEnviar'), false);
}

log('');
log('=== ficha no WhatsApp: quem recebe, um por link, e só quem mandou a ficha vê o número ===');
{
  const p = montaPlanilha([], []);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL: '0418', PIN_BARRA: '1801', PIN_OESTE: '1802' });
  const X = (a, x) => { try { return contexto.executarERegistrar(a, x); } catch (e) { return { ok: false, erro: e.message }; } };
  const barra = { escopo: 'barra', pin: '1801', divisao: 'barra' };
  const reg = { escopo: 'regional', pin: '0418' };
  const ficha = (extra) => ({ divisao: 'barra', nomeColete: 'Lobo', nomeCompleto: 'João da Silva', cpf: '529.982.247-25',
    rg: '12.345.678-9', nascimento: '1990-05-21', profissao: 'Mecânico', moto: 'Sim', carro: 'Nao', cep: '22790-000',
    endereco: 'Av. das Américas', numero: '100', complemento: 'Bloco 2', bairro: 'Recreio', cidade: 'Rio de Janeiro', uf: 'RJ',
    celular: '21999998888', telResidencial: '2122223333', email: 'joao@email.com', emergenciaNome: 'Maria',
    emergenciaParentesco: 'Esposa', emergenciaTelefone: '21988887777', camisa: 'G', colete: 'G6',
    coleteMaterial: 'Jeans', pagamento: 'À vista', parcelas: '', coletePagamento: '2026-12-10', origem: 'Evento',
    quemIndicou: '', site: '', ...extra });

  confere('ler sem PIN é recusado (é telefone)', X('fichaWhatsApp', { divisao: 'barra' }).ok, false);
  confere('salvar sem PIN é recusado', X('fichaWhatsAppSalvar', { divisao: 'barra', nome: 'Bull', telefone: '21977776666' }).ok, false);
  confere('nada salvo: a ficha chega sem número', [X('fichaWhatsApp', barra).contatos, X('admissaoEnviar', ficha()).whatsapp], [{}, undefined]);
  confere('a Barra salva o dela', X('fichaWhatsAppSalvar', { ...barra, nome: ' Bull  - ADM ', telefone: '21977776666' }).contato,
    { nome: 'Bull - ADM', telefone: '(21) 97777-6666' });
  confere('a Barra NÃO mexe no do Oeste', X('fichaWhatsAppSalvar', { ...barra, divisao: 'oeste', nome: 'X', telefone: '21911112222' }).ok, false);
  confere('nem lê o do Oeste', X('fichaWhatsApp', { ...barra, divisao: 'oeste' }).ok, false);
  confere('sem nome é recusado', X('fichaWhatsAppSalvar', { ...barra, nome: ' ', telefone: '21977776666' }).ok, false);
  confere('telefone sem DDD é recusado', X('fichaWhatsAppSalvar', { ...barra, nome: 'Bull', telefone: '977776666' }).ok, false);
  confere('o Regional salva o do Oeste e o dele', [
    X('fichaWhatsAppSalvar', { ...reg, divisao: 'oeste', nome: 'Costa', telefone: '(21) 3333-4444' }).ok,
    X('fichaWhatsAppSalvar', { ...reg, divisao: 'regional', nome: 'Tedboy', telefone: '21966665555' }).ok], [true, true]);
  confere('o Regional lê os de todos; a Barra, só o dela', [Object.keys(X('fichaWhatsApp', { ...reg, divisao: 'regional' }).contatos).sort(),
    Object.keys(X('fichaWhatsApp', barra).contatos)], [['barra', 'oeste', 'regional'], ['barra']]);
  confere('salvar de novo troca a linha, não cria outra',
    [X('fichaWhatsAppSalvar', { ...barra, nome: 'Bull', telefone: '21977776666' }).ok, p.abas.FichaWhatsApp.dados.length], [true, 4]);
  confere('a ficha da Barra volta com quem recebe', X('admissaoEnviar', ficha({ cpf: '111.444.777-35' })).whatsapp,
    { nome: 'Bull', telefone: '(21) 97777-6666' });
  confere('ficha recusada não devolve número', X('admissaoEnviar', ficha({ cpf: '111.444.777-35' })).whatsapp, undefined);
  confere('o campo-isca (robô) não leva o número', X('admissaoEnviar', ficha({ cpf: '123.456.789-09', site: 'spam' })).whatsapp, undefined);
  confere('cada link com o seu', X('admissaoEnviar', ficha({ cpf: '390.533.447-05', divisao: 'oeste' })).whatsapp.nome, 'Costa');
  confere('telefone vazio tira o número', [X('fichaWhatsAppSalvar', { ...reg, divisao: 'oeste', nome: '', telefone: '' }).contato,
    X('admissaoEnviar', ficha({ cpf: '853.513.468-93', divisao: 'oeste' })).whatsapp, p.abas.FichaWhatsApp.dados.length], [null, undefined, 3]);
  const anotados = p.abas.Registro.dados.slice(1).filter(l => l[1] === 'WhatsApp da ficha' && l[4] === 'OK').map(l => l[3]);
  confere('no Registro, o nome de quem recebe e nunca o telefone',
    [anotados.includes('Barra - RJ4 · recebe: Bull - ADM'), anotados.includes('Oeste - RJ4 · número tirado'),
      p.abas.Registro.dados.some(l => /97777|3333/.test(l.join(' ')))], [true, true, false]);
}

log('');
log('=== pretendentes: ler e mudar a situação, só com o PIN da divisão do link ===');
{
  const p = montaPlanilha([], []);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL: '0418', PIN_BARRA: '1801', PIN_CURICICA: '2020' });
  const base = { nomeColete: 'Lobo', nomeCompleto: 'João', rg: '1', nascimento: '1990-05-21', profissao: 'X', moto: 'Sim', carro: 'Nao',
    cep: '22790-000', endereco: 'Rua', numero: '1', complemento: 'Não tem', bairro: 'B', cidade: 'Rio', uf: 'RJ', celular: '21999998888',
    telResidencial: 'Não tenho', email: 'a@b.com', emergenciaNome: 'M', emergenciaParentesco: 'Mãe', emergenciaTelefone: '21988887777',
    camisa: 'G', colete: 'G3', coleteMaterial: 'Couro', pagamento: 'À vista', parcelas: '', coletePagamento: '2026-12-01',
    origem: 'Evento', quemIndicou: '', site: '' };
  contexto.executar('admissaoEnviar', { ...base, divisao: 'curicica', cpf: '529.982.247-25' });
  contexto.executar('admissaoEnviar', { ...base, divisao: 'barra', cpf: '111.444.777-35', nomeColete: 'Urso' });
  const tenta = (acao, x) => { try { return contexto.executar(acao, x); } catch (e) { return { ok: false, erro: e.message }; } };
  const cur = { escopo: 'curicica', pin: '2020', divisao: 'curicica' };
  const reg = { escopo: 'regional', pin: '0418', divisao: 'regional' };

  confere('ler sem PIN é recusado', tenta('pretendentes', { divisao: 'curicica' }).ok, false);
  const daCuricica = tenta('pretendentes', cur).pretendentes;
  confere('a Curicica lê só as do link dela', daCuricica.map(x => x.nomeColete), ['Lobo']);
  confere('a ficha volta com os campos da ficha', [daCuricica[0].cpf, daCuricica[0].nascimento, daCuricica[0].colete, daCuricica[0].situacao],
    ['529.982.247-25', '1990-05-21', 'G3', 'Em análise']);
  confere('a Curicica NÃO lê as da Barra', tenta('pretendentes', { ...cur, divisao: 'barra' }).ok, false);
  confere('o Regional lê todas', tenta('pretendentes', reg).pretendentes.map(x => x.nomeColete), ['Lobo', 'Urso']);

  const idUrso = tenta('pretendentes', reg).pretendentes[1].id;
  confere('a Curicica NÃO muda a situação da ficha da Barra', tenta('pretendenteSituacao', { ...cur, id: idUrso, situacao: 'Em análise' }).ok, false);
  confere('situação fora da lista é recusada', tenta('pretendenteSituacao', { ...reg, id: idUrso, situacao: 'Aprovado' }).ok, false);
  confere('o Regional marca Em análise', tenta('pretendenteSituacao', { ...reg, id: idUrso, situacao: 'Em análise' }).ok, true);
  const urso = tenta('pretendentes', reg).pretendentes[1];
  confere('fica gravado, com a hora, e o resto da ficha não muda', [urso.situacao, !!urso.atualizadoEm, urso.cpf, urso.nomeColete],
    ['Em análise', true, '111.444.777-35', 'Urso']);
  // O "Novo" saiu em 25/11/2026: uma ficha antiga (ou um app velho que ainda
  // marca Novo) e lida como Em analise.
  confere('o "Novo" antigo é lido como Em análise', [tenta('pretendenteSituacao', { ...reg, id: idUrso, situacao: 'Novo' }).ok, tenta('pretendentes', reg).pretendentes[1].situacao], [true, 'Em análise']);

  // A contagem dos cards da Mesa: publica, so numeros.
  const cont = tenta('pretendentesContagem', {});
  confere('a contagem da Mesa é pública e só tem números', [cont.ok, cont.contagem.curicica, cont.contagem.barra, cont.contagem.oeste, JSON.stringify(cont).includes('Lobo')],
    [true, 1, 1, 0, false]);
  confere('ficha que não existe é avisada', tenta('pretendenteSituacao', { ...reg, id: 'zz', situacao: 'Novo' }).ok, false);
}

log('');
log('=== pretendentes: ✅ Aprovado cadastra o irmão, ❌ Desistiu apaga a ficha ===');
{
  const p = montaPlanilha([], []);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL: '0418', PIN_BARRA: '1801', PIN_CURICICA: '2020' });
  const base = { nomeCompleto: 'João da Silva', rg: '1', nascimento: '1990-05-21', profissao: 'X', moto: 'Sim', carro: 'Nao',
    cep: '22790-000', endereco: 'Rua', numero: '1', complemento: 'Não tem', bairro: 'B', cidade: 'Rio', uf: 'RJ', celular: '21999998888',
    telResidencial: 'Não tenho', email: 'a@b.com', emergenciaNome: 'Maria', emergenciaParentesco: 'Esposa', emergenciaTelefone: '21988887777',
    camisa: 'G', colete: 'G3', coleteMaterial: 'Couro', pagamento: 'À vista', parcelas: '', coletePagamento: '2026-12-01',
    origem: 'Evento', quemIndicou: '', site: '' };
  contexto.executar('admissaoEnviar', { ...base, divisao: 'curicica', cpf: '529.982.247-25', nomeColete: 'Lobo',
    tipoSanguineo: 'O+', convenio: 'Sim', convenioQual: 'Unimed', alergia: 'Sim', alergiaQual: 'Dipirona', condicao: 'Sim', condicaoQual: 'Diabetes' });
  contexto.executar('admissaoEnviar', { ...base, divisao: 'regional', cpf: '111.444.777-35', nomeColete: 'Urso',
    tipoSanguineo: 'AB-', convenio: 'Nao', alergia: 'Nao', alergiaQual: 'sobrou do Sim', condicao: 'Nao' });
  contexto.executar('admissaoEnviar', { ...base, divisao: 'curicica', cpf: '123.456.789-09', nomeColete: 'Gato' });
  const tenta = (acao, x) => { try { return contexto.executarERegistrar(acao, x); } catch (e) { return { ok: false, erro: e.message }; } };
  const cur = { escopo: 'curicica', pin: '2020', divisao: 'curicica' };
  const bar = { escopo: 'barra', pin: '1801', divisao: 'barra' };
  const reg = { escopo: 'regional', pin: '0418', divisao: 'regional' };
  const fichas = () => tenta('pretendentes', reg).pretendentes;
  const idDe = (nome) => fichas().find(x => x.nomeColete === nome).id;
  const membros = () => (p.abas.Membros ? p.abas.Membros.dados.slice(1) : []);

  confere('aprovar sem PIN é recusado', tenta('pretendenteAprovar', { id: idDe('Lobo') }).ok, false);
  confere('a Barra NÃO aprova a ficha da Curicica', tenta('pretendenteAprovar', { ...bar, id: idDe('Lobo') }).ok, false);
  confere('nada foi cadastrado nas recusas', membros().length, 0);
  const r = tenta('pretendenteAprovar', { ...cur, id: idDe('Lobo'), origem: 'mesa' });
  confere('a Curicica aprova (direto do Novo)', [r.ok, r.divisao], [true, 'curicica']);
  const m = membros()[0];
  const hoje = contexto.agora().slice(0, 10).split('/').reverse().join('-');
  confere('entra em Membros: nome do colete, grau X, a divisão do link, ingresso hoje', [m[0], m[1], m[2], m[3], m[8]],
    [r.membroId, 'Lobo', 'X', 'Curicica - RJ4', hoje]);
  confere('a Entrada vai pro livro', (p.abas.Movimentacoes ? p.abas.Movimentacoes.dados.slice(1) : []).filter(l => String(l[3]) === r.membroId).length, 1);
  const cart = tenta('fichaMembro', { ...cur, membroId: r.membroId }).ficha;
  confere('a carteirinha nasce com nome completo, celular, nascimento e emergência',
    [cart.nomeCompleto, cart.telefone, cart.nascimento, cart.emergenciaNome, cart.emergenciaParentesco, cart.emergenciaTelefone],
    ['João da Silva', '(21) 99999-8888', '1990-05-21', 'Maria', 'Esposa', '(21) 98888-7777']);
  confere('e com a saúde: tipo, convênio, e alergia e condição juntas no campo da carteirinha',
    [cart.tipoSanguineo, cart.planoSaude, cart.saude], ['O+', 'Unimed', 'Alergia: Dipirona · Condição: Diabetes']);
  const lobo = fichas().find(x => x.nomeColete === 'Lobo');
  confere('a ficha NÃO é apagada: vira Aprovado, com o ID do irmão, e o CPF fica', [lobo.situacao, lobo.membroId, lobo.cpf],
    ['Aprovado', r.membroId, '529.982.247-25']);
  confere('aprovar de novo é recusado', tenta('pretendenteAprovar', { ...cur, id: lobo.id }).ok, false);
  confere('o aprovado sai da contagem da Mesa', tenta('pretendentesContagem', {}).contagem.curicica, 1);
  confere('aprovado não volta pra Novo à mão', tenta('pretendenteSituacao', { ...cur, id: lobo.id, situacao: 'Novo' }).ok, false);
  confere('aprovado não sai pelo Desistiu', tenta('pretendenteRemover', { ...cur, id: lobo.id }).ok, false);

  // A ficha de cadastro, na carteirinha: PIN da divisao ATUAL do irmao.
  confere('a carteirinha lê a ficha de cadastro', tenta('fichaCadastro', { ...cur, membroId: r.membroId }).ficha.rg, '1');
  confere('sem PIN, não', tenta('fichaCadastro', { membroId: r.membroId }).ok, false);
  confere('a Barra NÃO lê a ficha de um irmão da Curicica', tenta('fichaCadastro', { ...bar, membroId: r.membroId }).ok, false);

  // O link do Regional: a divisao e escolhida no Aprovado.
  const idUrso = idDe('Urso');
  const urso = fichas().find(x => x.nomeColete === 'Urso');
  confere('a saúde vai pra planilha; o "qual" de quem disse Não fica vazio',
    [urso.tipoSanguineo, urso.convenio, urso.alergia, urso.alergiaQual, urso.condicao], ['AB-', 'Nao', 'Nao', '', 'Nao']);
  confere('do link do Regional, sem divisão, é recusado', tenta('pretendenteAprovar', { ...reg, id: idUrso }).ok, false);
  confere('do link do Regional, pro Regional, é recusado', tenta('pretendenteAprovar', { ...reg, id: idUrso, destino: 'regional' }).ok, false);
  confere('a Curicica NÃO aprova a do link do Regional', tenta('pretendenteAprovar', { ...cur, id: idUrso, destino: 'curicica' }).ok, false);
  const ru = tenta('pretendenteAprovar', { ...reg, id: idUrso, destino: 'barra' });
  confere('o Regional aprova e escolhe a Barra', [ru.ok, ru.divisao, membros().find(l => l[0] === ru.membroId)[3]], [true, 'barra', 'Barra - RJ4']);
  const cartUrso = tenta('fichaMembro', { ...reg, membroId: ru.membroId }).ficha;
  confere('sem convênio e sem nada, dito assim', [cartUrso.tipoSanguineo, cartUrso.planoSaude, cartUrso.saude],
    ['AB-', 'Não tem', 'Nenhuma']);
  confere('"Não sei" não vale mais como tipo sanguíneo',
    tenta('admissaoEnviar', { ...base, divisao: 'barra', cpf: '390.533.447-05', nomeColete: 'Cão', tipoSanguineo: 'Não sei', convenio: 'Nao', alergia: 'Nao', condicao: 'Nao' }).ok, false);
  const cartGatoAntes = fichas().find(x => x.nomeColete === 'Gato');
  confere('a ficha de antes da Saúde vem com os campos em branco', [cartGatoAntes.tipoSanguineo, cartGatoAntes.convenio], ['', '']);
  confere('ficha que não existe é avisada', tenta('pretendenteAprovar', { ...reg, id: 'zz' }).ok, false);

  // Desistiu: a ficha some inteira.
  const idGato = idDe('Gato');
  confere('a Barra NÃO apaga a ficha da Curicica', tenta('pretendenteRemover', { ...bar, id: idGato }).ok, false);
  confere('Desistiu apaga a ficha', [tenta('pretendenteRemover', { ...cur, id: idGato }).ok, fichas().some(x => x.nomeColete === 'Gato')], [true, false]);
  confere('o CPF dele pode mandar a ficha de novo', tenta('admissaoEnviar', { ...base, divisao: 'curicica', cpf: '123.456.789-09', nomeColete: 'Gato' }).ok, true);

  // ✏️ Editar (25/11/2026): o ADM corrige a ficha.
  const gato = fichas().find(x => x.nomeColete === 'Gato');
  const corrigida = { ...base, cpf: '123.456.789-09', nomeColete: 'Gato Preto', celular: '21977776666', tipoSanguineo: 'B+',
    convenio: 'Sim', convenioQual: 'Amil', alergia: 'Nao', condicao: 'Nao', cnhNumero: '01234567890', cnhCategoria: 'AB' };
  confere('editar sem PIN é recusado', tenta('pretendenteEditar', { ...corrigida, id: gato.id }).ok, false);
  confere('a Barra NÃO edita a ficha da Curicica', tenta('pretendenteEditar', { ...bar, ...corrigida, id: gato.id }).ok, false);
  confere('campo inválido é recusado e nada muda', [tenta('pretendenteEditar', { ...cur, ...corrigida, id: gato.id, cpf: '111.111.111-11' }).ok,
    fichas().find(x => x.id === gato.id).nomeColete], [false, 'Gato']);
  confere('o CPF de OUTRA ficha é recusado', tenta('pretendenteEditar', { ...cur, ...corrigida, id: gato.id, cpf: '529.982.247-25' }).ok, false);
  const ed = tenta('pretendenteEditar', { ...cur, ...corrigida, id: gato.id });
  const depois = fichas().find(x => x.id === gato.id);
  confere('a Curicica corrige: nome, celular e saúde novos', [ed.ok, ed.pretendente.nomeColete, depois.nomeColete, depois.celular, depois.tipoSanguineo, depois.convenioQual],
    [true, 'Gato Preto', 'Gato Preto', '(21) 97777-6666', 'B+', 'Amil']);
  confere('o ID, a divisão, a situação e o "Enviado em" ficam como estavam', [depois.id, depois.divisao, depois.situacao, depois.enviadoEm],
    [gato.id, 'curicica', 'Em análise', gato.enviadoEm]);
  confere('a CNH vai pras 2 últimas colunas e volta na leitura', [depois.cnhNumero, depois.cnhCategoria,
    p.abas.Pretendentes.dados[0].slice(-2)], ['01234567890', 'AB', ['CNH Numero', 'CNH Categoria']]);
  const semCnhDoApp = { ...corrigida, nomeColete: 'Gato' };
  delete semCnhDoApp.cnhNumero; delete semCnhDoApp.cnhCategoria;
  confere('o mesmo CPF da própria ficha passa', tenta('pretendenteEditar', { ...cur, ...semCnhDoApp, id: gato.id }).ok, true);
  confere('o app antigo (sem a CNH) editando mantém a CNH que estava',
    [fichas().find(x => x.id === gato.id).cnhNumero, fichas().find(x => x.id === gato.id).cnhCategoria], ['01234567890', 'AB']);
  tenta('pretendenteEditar', { ...cur, ...corrigida, id: gato.id, cnhNumero: 'Não tenho CNH', cnhCategoria: 'AB' });
  confere('"Não tenho CNH": a categoria fica vazia',
    [fichas().find(x => x.id === gato.id).cnhNumero, fichas().find(x => x.id === gato.id).cnhCategoria], ['Não tenho CNH', '']);

  // Remover (aprovou sem querer): a ficha volta pra Em analise.
  tenta('membroRemover', { ...cur, id: r.membroId });
  const devolvida = fichas().find(x => x.nomeColete === 'Lobo');
  confere('Remover o irmão devolve a ficha pra Em análise, sem o ID', [devolvida.situacao, devolvida.membroId, devolvida.cpf],
    ['Em análise', '', '529.982.247-25']);
  // Desligar: o dado pessoal nao fica pra tras.
  tenta('membroMovimentar', { ...bar, membroId: ru.membroId, tipo: 'desligamento' });
  confere('Desligar apaga a ficha de cadastro junto com a carteirinha', fichas().some(x => x.nomeColete === 'Urso'), false);
  // O Registro: o nome do colete, nunca o CPF.
  const limpo = (v) => String(v).replace(/^'/, '');
  const anotados = (p.abas.Registro ? p.abas.Registro.dados.slice(1) : [])
    .filter(l => /Pretendente (aprovado|desistiu)/.test(limpo(l[1])) && limpo(l[4]) === 'OK').map(l => limpo(l[3]));
  confere('o Registro anota aprovado e desistiu', anotados,
    ['Lobo · entrou na Curicica - RJ4 como grau X · pela Mesa', 'Urso · entrou na Barra - RJ4 como grau X', 'Gato · ficha apagada']);
  confere('sem CPF no Registro', (p.abas.Registro ? p.abas.Registro.dados : []).some(l => l.join(' ').includes('529.982')), false);
}

log('');
log('=== o Registro (tudo que grava, com data e hora) ===');
{
  const p = montaPlanilha([ev('e1', daquiA(3), 'ativo')], [pr('e1', 'm1', 'Aguardando')]);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo', 'Situacao', 'Situacao Desde', 'Entrada', 'Grau a Confirmar'],
    ['m1', 'Costa', 'VII', 'Barra - RJ4', '', '', '', '', '2026-01-01', ''], ['m2', 'Amorim', 'VI', 'Barra - RJ4', '', '', '', '', '2026-01-01', '']]);
  const { contexto, cacheFalso } = carregaCodeGs(p, { PIN_REGIONAL:'0418', PIN_BARRA:'1234' });
  const reg = { escopo:'regional', pin:'0418' };
  const X = (a, params) => contexto.executarERegistrar(a, params);
  const ultima = () => { const d = p.abas.Registro.dados; return d[d.length - 1]; };
  const porColuna = (l) => ({ acao: l[1], divisao: l[2], detalhe: l[3], resultado: l[4], erro: l[5] });
  const hojeBR = daquiA(0).split('-').reverse().join('/');

  X('presenca', { eventoId:'e1', membroId:'m1', status:'confirmado' });
  confere('a presença entra com o nome de quem tocou e do evento', porColuna(ultima()),
    { acao:'Presença', divisao:'Sem PIN', detalhe:'Costa → Confirmado · Evento e1', resultado:'OK', erro:'' });
  confere('com data e hora', /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(ultima()[0]), true);
  const linhasAntes = p.abas.Registro.dados.length;
  X('dados', {});
  X('estoqueAdm', reg);
  confere('leitura não entra no Registro', p.abas.Registro.dados.length, linhasAntes);

  X('estoqueAdmMovimentar', { ...reg, tipo:'entrada', materialNome:'1º Colete Amorim', materialTipo:'coletes', quantidade:1, data:daquiA(0) });
  confere('a entrada do estoque', porColuna(ultima()),
    { acao:'Estoque ADM', divisao:'Regional RJ4', detalhe:'Entrada · 1 un · 1º Colete Amorim · ' + hojeBR, resultado:'OK', erro:'' });
  const colete = contexto.executar('estoqueAdm', reg).itens[0].id;
  X('estoqueAdmMovimentar', { ...reg, tipo:'saida', materialId:colete, quantidade:5, data:daquiA(0), destinoTipo:'membro', destinoId:'m2' });
  confere('o caso do Amorim: o erro exato, com o material e pra quem ia', porColuna(ultima()),
    { acao:'Estoque ADM', divisao:'Regional RJ4', detalhe:'Saída · 5 un · 1º Colete Amorim · para Amorim · ' + hojeBR,
      resultado:'Erro', erro:'Quantidade maior que o saldo disponivel' });

  X('eventoRemover', { id:'e1', escopo:'barra', pin:'9999' });
  confere('PIN errado também fica registrado', porColuna(ultima()),
    { acao:'Evento apagado', divisao:'Barra - RJ4', detalhe:'Evento e1', resultado:'Erro', erro:'Sem permissao - entre no modo organizador de novo' });

  X('fichaMembroSalvar', { escopo:'barra', pin:'1234', membroId:'m1', telefone:'21999998888', emergenciaNome:'Maria', saude:'Asma' });
  X('membroMovimentar', { escopo:'barra', pin:'1234', membroId:'m2', tipo:'afastamento', motivo:'Assunto de familia' });
  const tudo = p.abas.Registro.dados.map(l => l.join(' ')).join('\n');
  confere('dado pessoal não entra (PIN, telefone, contato, saúde, motivo)',
    ['0418', '1234', '9999', '21999998888', 'Maria', 'Asma', 'familia'].filter(t => tudo.includes(t)), []);
  confere('a carteirinha diz só de quem é', porColuna(p.abas.Registro.dados[p.abas.Registro.dados.length - 2]).detalhe, 'Costa');
  confere('o afastamento diz quem, sem o motivo', porColuna(ultima()).detalhe.startsWith('Amorim · afastamento'), true);

  const antesDoNaoExiste = p.abas.Registro.dados.length;
  confere('ação que nem existe não quebra nada', X('naoExiste', {}).ok, false);
  confere('e não entra no Registro', p.abas.Registro.dados.length, antesDoNaoExiste);

  // 03/12/2026: leitura que falha entra; o PIN digitado errado, nao.
  const antesLeitura = p.abas.Registro.dados.length;
  X('verificarPin', { escopo:'barra', pin:'0000' });
  confere('o PIN digitado errado não entra', p.abas.Registro.dados.length, antesLeitura);
  X('caixinha', { escopo:'barra', pin:'0000', divisao:'barra' });
  confere('leitura recusada entra como "Erro ao carregar"', ultima().slice(1),
    ['Erro ao carregar', 'Barra - RJ4', 'a caixinha', 'Erro', 'Sem permissao - entre no modo organizador de novo', '']);

  // O que a planilha nunca viu: o celular manda depois, com a hora de verdade.
  X('erroApp', { tipo:'conexao', mensagem:'Falha de conexao', acao:'caixinhaSalvar', tela:'admin · caixinha', escopo:'barra',
    quando:'03/12 às 14:32', atraso:40, vezes:3, aparelho:'Android 14 · Chrome' });
  confere('sem conexão, chegando depois, com a hora e as vezes', ultima().slice(1),
    ['Sem conexão', 'Barra - RJ4', 'tela: admin · caixinha · ao gravar: Caixinha: mês · aconteceu 03/12 às 14:32 · 3 vezes', 'Erro', 'Falha de conexao', 'Android 14 · Chrome']);
  X('erroApp', { tipo:'conexao', mensagem:'A conexao demorou demais', acao:'estoqueAdm', tela:'Mesa', quando:'lixo', atraso:99 });
  confere('leitura que não chegou; hora fora do formato é ignorada', ultima().slice(1, 4),
    ['Sem conexão', 'Sem PIN', 'tela: Mesa · ao carregar o Estoque ADM']);
  X('erroApp', { tipo:'app', mensagem:'A lista foi salva, mas a data não mudou', acao:'insightRodadaAjustar', tela:'admin · insights',
    escopo:'regional', quando:'03/12 às 14:32', atraso:0 });
  confere('o erro que o próprio app achou (na hora: sem "aconteceu")', ultima().slice(1, 4),
    ['Erro no app', 'Regional RJ4', 'tela: admin · insights · ao gravar: Insight: rodada corrigida']);

  // O erro da tela do celular.
  X('erroApp', { mensagem:'Cannot read properties of undefined', tela:'admin · estoque-adm-estoque', aparelho:'Android 14 · Chrome', escopo:'regional' });
  confere('o erro da tela', ultima().slice(1),
    ['Erro na tela', 'Regional RJ4', 'tela: admin · estoque-adm-estoque', 'Erro', 'Cannot read properties of undefined', 'Android 14 · Chrome']);
  const antesDoFreio = p.abas.Registro.dados.length;
  Object.keys(cacheFalso).forEach(k => { cacheFalso[k] = '300'; });
  X('erroApp', { mensagem:'de novo' });
  confere('o freio: passou de 300 no dia, não grava mais', p.abas.Registro.dados.length, antesDoFreio);

  // Ler: so o Regional.
  confere('ler sem PIN é recusado', contexto.executar('registro', {}).ok, false);
  confere('o PIN da Barra não lê o Registro', contexto.executar('registro', { escopo:'barra', pin:'1234' }).ok, false);
  const todos = contexto.executar('registro', reg).linhas;
  confere('o mais recente primeiro', todos[0].acao, 'Erro na tela');
  confere('só erros', contexto.executar('registro', { ...reg, soErros:'1' }).linhas.every(l => !l.ok), true);
  confere('por divisão', contexto.executar('registro', { ...reg, divisao:'Barra - RJ4' }).linhas.map(l => l.acao),
    ['Sem conexão', 'Erro ao carregar', 'Entrada/Saída', 'Carteirinha salva', 'Evento apagado']);
  const pagina = contexto.executar('registro', { ...reg, limite:2 });
  confere('de 2 em 2, com "ver mais"', [pagina.linhas.length, pagina.temMais], [2, true]);

  // A limpeza da madrugada: so o que tem mais de 90 dias.
  const velho = (dias) => { const d = new Date(); d.setDate(d.getDate() - dias); return emISO(d) + ' 10:00:00'; };
  p.abas.Registro.dados.splice(1, 0, [velho(200), 'Presença', 'Sem PIN', 'velha', 'OK', '', ''], [velho(91), 'Presença', 'Sem PIN', 'velha', 'OK', '', ''],
    [velho(89), 'Presença', 'Sem PIN', 'nova', 'OK', '', '']);
  confere('a madrugada apaga o que tem mais de 90 dias', contexto.limparRegistroAntigo(), 2);
  confere('e fica o resto', p.abas.Registro.dados[1][3], 'nova');
}

log('');
log('=== link Atualizar-cadastro: o irmão completa só o que falta, sem ver nada ===');
{
  const p = montaPlanilha([], []);
  p.abas.Membros = novaAba('Membros', [['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo', 'Situacao', 'Situacao Desde', 'Entrada', 'Grau a Confirmar'],
    ['m1', 'Costa', 'VI', 'Barra - RJ4', '', 'Diretor', '', '', '2024-12-05', ''],
    ['m2', 'Bull', 'X', 'Barra - RJ4', '', '', '', '', '', ''],
    ['o9', 'Fabiano', 'IX', 'Oeste - RJ4', '', '', '', '', '', ''],
    ['x1', 'Fora', 'X', 'Outra Regional', '', '', '', '', '', '']]);
  const props = { PIN_REGIONAL: '0418', PIN_BARRA: '1801' };
  const { contexto } = carregaCodeGs(p, props);
  const tenta = (acao, params) => { try { return contexto.executar(acao, params); } catch (e) { return { ok: false, erro: e.message }; } };
  const foto = 'data:image/jpeg;base64,' + 'B'.repeat(50);
  // A carteirinha do Costa ja tem telefone, plano e foto; o Bull nao tem nenhuma.
  contexto.executar('fichaMembroSalvar', { escopo: 'barra', pin: '1801', membroId: 'm1', telefone: '(21) 99999-0000',
    planoSaude: 'Unimed', foto });
  const completo = { membroId: 'm2', nomeCompleto: ' Paulo  Bull ', telefone: '21988887777', nascimento: '1980-02-10',
    entrada: '2020-03-01', emergenciaNome: 'Ana', emergenciaParentesco: 'Esposa', emergenciaTelefone: '2133334444',
    tipoSanguineo: 'A+', convenio: 'Nao', alergia: 'Sim', alergiaQual: 'Dipirona', condicao: 'Nao', site: '' };

  confere('o liga/desliga pede o PIN do Regional', [tenta('cadastroLinkSalvar', { aberto: true }).ok,
    tenta('cadastroLinkSalvar', { escopo: 'barra', pin: '1801', aberto: true }).ok], [false, false]);
  confere('fechado (o começo): a lista não vem', tenta('cadastroLista', {}), { ok: true, aberto: false });
  confere('fechado: nada grava', [tenta('cadastroCompletar', completo).ok, p.abas.MembrosFicha.dados.length - 1], [false, 1]);
  confere('o Regional abre', tenta('cadastroLinkSalvar', { escopo: 'regional', pin: '0418', aberto: true }), { ok: true, aberto: true });

  const lista = tenta('cadastroLista', {});
  confere('aberto: só os irmãos da RJ4 (quem é de fora não aparece)', lista.membros.map(m => m.id), ['m1', 'm2', 'o9']);
  const costa = lista.membros[0];
  confere('o Costa: falta só o que está em branco (telefone, plano e ingresso já tem)', costa.falta,
    ['nomeCompleto', 'nascimento', 'emergenciaNome', 'emergenciaParentesco', 'emergenciaTelefone', 'tipoSanguineo', 'saude']);
  confere('a lista não leva nenhum dado da carteirinha', JSON.stringify(lista).match(/9999|Unimed|base64/), null);
  confere('o Bull: falta tudo', lista.membros[1].falta.length, 10);

  const r = tenta('cadastroCompletar', completo);
  confere('o Bull completa tudo, sem PIN', [r.ok, r.gravados.length, r.falta], [true, 10, []]);
  const l = p.abas.MembrosFicha.dados.find(x => x[0] === 'm2');
  confere('grava no formato da carteirinha', [l[1], l[4], l[5], l[6], l[7], l[10], l[11]],
    ['(21) 98888-7777', '(21) 3333-4444', '1980-02-10', 'A+', 'Alergia: Dipirona', 'Paulo Bull', 'Não tem']);
  confere('a data de ingresso vai pro cadastro', p.abas.Membros.dados.find(x => x[0] === 'm2')[8], '2020-03-01');

  const r2 = tenta('cadastroCompletar', { ...completo, membroId: 'm1', telefone: '21900001111', convenio: 'Sim', convenioQual: 'Amil', entrada: '2019-01-01' });
  const l1 = p.abas.MembrosFicha.dados.find(x => x[0] === 'm1');
  confere('no Costa, o que já tinha fica (telefone, plano, foto e ingresso)', [l1[1], l1[11], l1[8], p.abas.Membros.dados.find(x => x[0] === 'm1')[8]],
    ['(21) 99999-0000', 'Unimed', foto, '2024-12-05']);
  confere('e só o vazio entra', [r2.gravados, l1[6], l1[7]],
    [['nomeCompleto', 'nascimento', 'emergenciaNome', 'emergenciaParentesco', 'emergenciaTelefone', 'tipoSanguineo', 'saude'], 'A+', 'Alergia: Dipirona']);
  confere('mandar de novo não troca nada', [tenta('cadastroCompletar', { ...completo, nomeCompleto: 'Outro Nome' }).gravados, l[10]], [[], 'Paulo Bull']);
  confere('uma linha só por irmão', p.abas.MembrosFicha.dados.length - 1, 2);

  const o = (extra) => tenta('cadastroCompletar', { membroId: 'o9', ...extra });
  confere('telefone sem DDD é recusado', o({ telefone: '99998888' }).ok, false);
  confere('nascimento no futuro é recusado', o({ nascimento: daquiA(5) }).ok, false);
  confere('ingresso no futuro é recusado', o({ entrada: daquiA(5) }).ok, false);
  confere('tipo sanguíneo inventado é recusado', o({ tipoSanguineo: 'Z+' }).ok, false);
  confere('alergia "Sim" sem dizer qual é recusada', o({ alergia: 'Sim', condicao: 'Nao' }).ok, false);
  confere('irmão que não existe é recusado', tenta('cadastroCompletar', { membroId: 'zzz', telefone: '21988887777' }).ok, false);
  confere('irmão de fora da RJ4 é recusado', tenta('cadastroCompletar', { membroId: 'x1', telefone: '21988887777' }).ok, false);
  confere('nada foi gravado pro Fabiano', p.abas.MembrosFicha.dados.some(x => x[0] === 'o9'), false);
  confere('alergia e condição "Não": vira "Nenhuma"', [o({ alergia: 'Nao', condicao: 'Nao' }).ok,
    p.abas.MembrosFicha.dados.find(x => x[0] === 'o9')[7]], [true, 'Nenhuma']);
  confere('o campo-isca finge que recebeu e não grava', [o({ site: 'http://spam', telefone: '21988887777' }).ok,
    p.abas.MembrosFicha.dados.find(x => x[0] === 'o9')[1]], [true, '']);

  // O Registro: quem e quais campos - nunca o valor.
  contexto.executarERegistrar('cadastroCompletar', { membroId: 'o9', telefone: '21977776666' });
  const reg = p.abas.Registro.dados[p.abas.Registro.dados.length - 1];
  confere('o Registro diz o irmão e o campo, sem o número', [reg[1], reg[2], reg[3]], ['Carteirinha pelo link', 'Sem PIN · link Atualizar-cadastro', 'Fabiano · telefone']);

  confere('o Regional fecha', tenta('cadastroLinkSalvar', { escopo: 'regional', pin: '0418', aberto: false }).aberto, false);
  confere('fechado de novo: a lista some e a gravação é recusada', [tenta('cadastroLista', {}).aberto,
    tenta('cadastroCompletar', { membroId: 'o9', nascimento: '1990-01-01' }).ok], [false, false]);
}

log('');
log('=== backup automático: uma cópia por semana, ficam as 8 últimas ===');
{
  const vivos = (pasta) => pasta.arquivos.filter(f => !f.isTrashed()).map(f => f.nome);
  // Só as linhas do backup: a madrugada também anota a busca do formulário.
  const doRegistro = (p) => (p.abas.Registro ? p.abas.Registro.dados.slice(1).filter(l => l[1] === 'Backup da planilha') : []);

  // A primeira madrugada: cria a pasta, copia e anota.
  const props = {};
  const p = montaPlanilha([], []);
  const { contexto, drive } = carregaCodeGs(p, props);
  contexto.encerrarEventosVencidos();
  const pasta = drive.pastas.find(x => x.nome === 'Backups do app');
  confere('cria a pasta "Backups do app"', !!pasta, true);
  confere('copia a planilha com a data no nome', vivos(pasta), [`Backup ${daquiA(0)} - Confirmacao MC`]);
  confere('guarda o dia do último backup', props.BACKUP_ULTIMO, daquiA(0));
  const reg = doRegistro(p);
  confere('anota no Registro como OK', [reg.length, reg[0][1], reg[0][2], reg[0][4]], [1, 'Backup da planilha', 'Automático', 'OK']);

  // As madrugadas seguintes da mesma semana não copiam de novo.
  contexto.encerrarEventosVencidos();
  confere('na mesma semana não copia de novo', [vivos(pasta).length, doRegistro(p).length], [1, 1]);
  props.BACKUP_ULTIMO = daquiA(-6);
  contexto.encerrarEventosVencidos();
  confere('com 6 dias ainda não', vivos(pasta).length, 1);
  props.BACKUP_ULTIMO = daquiA(-7);
  contexto.encerrarEventosVencidos();
  confere('com 7 dias copia de novo', vivos(pasta).length, 2);
  confere('e usa a mesma pasta', drive.pastas.filter(x => x.nome === 'Backups do app').length, 1);
}
{
  // Ficam só as 8 mais novas; o que não é backup fica.
  const props = {};
  const p = montaPlanilha([], []);
  const drive = novoDrive();
  const pasta = drive.novaPasta('Backups do app');
  for (let i = 1; i <= 9; i++) pasta.poe(`Backup velho ${i}`, i * 7);
  pasta.poe('Planilha que o dono guardou aqui', 400);
  const { contexto } = carregaCodeGs(p, props, drive);
  const r = contexto.fazerBackup();
  const vivos = pasta.arquivos.filter(f => !f.isTrashed()).map(f => f.nome);
  confere('acha a pasta que já existia pelo nome', props.BACKUP_PASTA_ID, pasta.id);
  confere('manda pra lixeira os 2 mais velhos', [r.apagados, vivos.includes('Backup velho 9'), vivos.includes('Backup velho 8'), vivos.includes('Backup velho 7')], [2, false, false, true]);
  confere('ficam 8 backups', vivos.filter(n => n.startsWith('Backup ')).length, 8);
  confere('não mexe no que não é backup', vivos.includes('Planilha que o dono guardou aqui'), true);
}
{
  // Falhou: anota o erro, não marca como feito e tenta na madrugada seguinte.
  const props = { BACKUP_ULTIMO: daquiA(-10) };
  const p = montaPlanilha([ev('ontem', daquiA(-1), 'ativo')], []);
  const drive = novoDrive();
  drive.quebrado = true;
  const { contexto } = carregaCodeGs(p, props, drive);
  const r = contexto.encerrarEventosVencidos();
  confere('o encerramento acontece mesmo com o backup falhando', [r.encerrados, coluna(p, 'Eventos', 6)[0]], [1, 'encerrado']);
  const reg = p.abas.Registro.dados.slice(1);
  confere('o erro vai pro Registro (aparece no "Só erros")', [reg[0][1], reg[0][4], reg[0][5]], ['Backup da planilha', 'Erro', 'Sem espaço no Drive']);
  confere('não conta como feito', props.BACKUP_ULTIMO, daquiA(-10));
  drive.quebrado = false;
  contexto.encerrarEventosVencidos();
  confere('na madrugada seguinte tenta de novo e consegue', props.BACKUP_ULTIMO, daquiA(0));
}

log('');
log('=== formulário oficial das Ações Sociais: só RJ4, de 01/12 em diante, sem e-mail ===');
{
  const cab = 'Carimbo de data/hora,Endereço de e-mail,Data da Ação ,Regional,Divisão,Nome do Social Responsável ,Ação  Interna ou Externa ,Tipo da ação :,Descrição da Ação ,Data da Ação,Coluna 9,Coluna 10';
  const linha = (carimbo, data, regional, divisao, social, tipo, desc) =>
    [carimbo, 'alguem@mail.com', data, regional, divisao, social, 'Externa', tipo, desc, '', '', ''].map(v => '"' + String(v).replace(/"/g, '""') + '"').join(',');
  const csv = [cab,
    linha('01/12/2026 12:19:36', '29/11', 'Rio de Janeiro 4', 'Gardenia ', 'Lobo', 'Cestas', 'antes de 01/12: fica de fora'),
    linha('02/12/2026 13:12:19', '02/12', 'Rio de Janeiro 4', 'Gardenia ', 'Lobo', 'Cestas Básicas', 'Uma cesta, com "aspas"\ne duas linhas'),
    linha('02/12/2026 19:46:29', '15/12', 'Rio de Janeiro 4', 'TAQUARA RJ4', 'Tigre', 'Higiene', 'Lar de senhoras'),
    linha('03/12/2026 13:35:27', '03/12', 'Rio de Janeiro 4', 'Divisão Oeste-RJ4', 'Bull', 'Ação Emergencial', 'Cesta'),
    linha('03/12/2026 14:00:00', '03/12', 'Rio de Janeiro 4', 'Ação Regional ', 'Luka', 'Doação de Sangue', 'Hemorio'),
    linha('03/12/2026 15:00:00', '03/12', 'Rio de Janeiro 4', 'Leste', 'X', 'Cestas', 'a Leste saiu da RJ4'),
    linha('03/12/2026 16:00:00', '03/12', 'São Paulo 13', 'Centro', 'Y', 'Cestas', 'outra regional'),
    linha('1/2/2027 10:00:00', '31/12', 'Rio de Janeiro 4', 'Barra da tijuca', 'Costa', 'Natal', 'enviada em janeiro, ação de dezembro'),
    linha('', '22/01', 'Rio de Janeiro 4', 'Oeste RJ 4', 'Alencar', 'Cestas', 'sem carimbo: é janeiro passado, não o que vem'),
  ].join('\r\n');
  const props = { PIN_REGIONAL: '9999' };
  const p = montaPlanilha([], []);
  const web = novaWeb((url) => ({ codigo: 200, texto: url.includes('/gviz/') ? csv : 'inteira' }));
  const { contexto } = carregaCodeGs(p, props, novoDrive(), web);
  const r = contexto.executarERegistrar('formularioSocialBuscar', { escopo: 'regional', pin: '9999' });
  confere('sem o PIN do Regional, recusa', [contexto.executarERegistrar('formularioSocialBuscar', { escopo: 'barra', pin: '1' }).ok, web.pedidos.length], [false, 1]);
  confere('pede ao Google só as linhas da RJ4 (o filtro do gviz)', [web.pedidos.length, /gviz\/tq/.test(web.pedidos[0]), decodeURIComponent(web.pedidos[0]).includes("D = 'Rio de Janeiro 4'")], [1, true, true]);
  // Sem PIN a guarda recusa; aqui a chamada e direta, pra testar a busca.
  const r2 = contexto.buscarFormularioSocial();
  const aba = p.abas.FormularioSocial.dados;
  confere('guarda só as da RJ4 de 01/12 em diante, com a divisão reconhecida', aba.slice(1).map(l => [l[1], l[2], l[5]]), [
    ['2026-12-02', 'gardenia', 'Cestas Básicas'], ['2026-12-03', 'oeste', 'Ação Emergencial'], ['2026-12-03', 'regional', 'Doação de Sangue'],
    ['2026-12-15', 'taquara', 'Higiene'], ['2026-12-31', 'barra', 'Natal']]);
  confere('o e-mail nunca entra na aba', JSON.stringify(aba).includes('@'), false);
  confere('a descrição vem inteira (aspas e quebra de linha)', aba[1][6], 'Uma cesta, com "aspas"\ne duas linhas');
  confere('ação de 31/12 enviada em janeiro fica no ano certo', aba[5][1], '2026-12-31');
  confere('a Leste fica de fora e é contada', r2.semDivisao, 1);
  confere('a primeira busca conta tudo como novo; a segunda, nada', [r.ok, r.total, r.novos, r2.novos], [true, 5, 5, 0]);
  confere('lerFormularioSocial devolve as ações e quando buscou', [contexto.lerFormularioSocial().acoes.length, !!contexto.lerFormularioSocial().buscadoEm], [5, true]);

  // Colunas fora do lugar: o filtro do gviz nao serve, baixa a inteira.
  const cabTrocado = 'Regional,Carimbo de data/hora,Data da Ação ,Divisão,Nome do Social Responsável ,Ação  Interna ou Externa ,Tipo da ação :,Descrição da Ação ';
  const inteira = [cabTrocado, '"Rio de Janeiro 4","04/12/2026 10:00:00","04/12","Recreio","Tigre","Externa","Sopão","Sopa"'].join('\n');
  const web2 = novaWeb((url) => ({ codigo: 200, texto: url.includes('/gviz/') ? cabTrocado : inteira }));
  const p2 = montaPlanilha([], []);
  const r3 = carregaCodeGs(p2, {}, novoDrive(), web2).contexto.buscarFormularioSocial();
  confere('colunas mudaram de lugar: baixa a inteira e acha pelo nome', [web2.pedidos.length, r3.acoes.map(a => [a.divisao, a.tipo])], [2, [['recreio', 'Sopão']]]);

  // Planilha fechada: a madrugada anota o erro e o encerramento segue.
  const p3 = montaPlanilha([], []);
  const web3 = novaWeb(() => ({ codigo: 200, texto: '<!DOCTYPE html><html>login</html>' }));
  const c3 = carregaCodeGs(p3, {}, novoDrive(), web3).contexto;
  const enc = c3.encerrarEventosVencidos();
  const reg = p3.abas.Registro.dados.slice(1).filter(l => l[1] === 'Formulário oficial');
  confere('planilha fechada: o erro vai pro Registro e o encerramento segue', [enc.ok, reg.length, reg[0][2], reg[0][4]], [true, 1, 'Automático', 'Erro']);
  confere('o menu tem "buscar o formulário oficial agora"', carregaCodeGs(montaPlanilha([], [])).contexto.onOpen === undefined, false);
}

log('');
log('=== caderno do Painel Social: só o Regional, e os eventos antigos vêm pra cá ===');
{
  const chamada = (c) => JSON.stringify(c);
  const p = montaPlanilha([
    // O que o ➕ criava ate 07/12/2026: Acao Social (com convocado) e reuniao (com ATA).
    ['ev-acao', 'Sopão', '2026-11-05', '19:00', 'Praça', 'Arrecadar', 'encerrado', '', 'oeste', 'Ação Social', '', chamada({ foraDoRank: true, destino: 'Praça' })],
    ['ev-reun', 'Reunião dos Sociais', '2026-11-20', '', '', 'Natal', 'ativo', '', 'regional', 'Reunião', '', chamada({ foraDoRank: true, reuniaoSociais: true, destino: 'Online', ata: 'Presentes: todos' })],
    // Os da divisao e uma reuniao comum: ficam onde estao.
    ['ev-div', 'Ação da Barra', '2026-11-06', '', '', '', 'ativo', '', 'barra', 'Ação Social', '', ''],
    ['ev-comum', 'Reunião do mês', '2026-11-07', '', '', '', 'ativo', '', 'regional', 'Reunião', '', chamada({ dispensaObrigatoriedade: false })],
  ], [
    ['ev-acao', 'Sopão', 'm1', 'Costa', 'Confirmado', '', '', '', ''],
    ['ev-div', 'Ação da Barra', 'm2', 'Bull', 'Aguardando', '', '', '', ''],
  ]);
  const { contexto } = carregaCodeGs(p, { PIN_REGIONAL: '0418', PIN_BARRA: '1801' });
  const reg = { escopo: 'regional', pin: '0418' };
  const tenta = (acao, x) => { try { return contexto.executarERegistrar(acao, x); } catch (e) { return { ok: false, erro: e.message }; } };

  confere('a Barra não lê nem grava o caderno', [tenta('painelSocial', { escopo: 'barra', pin: '1801' }).ok,
    tenta('painelSocialSalvar', { escopo: 'barra', pin: '1801', oQue: 'acao', divisao: 'barra', nome: 'X', data: '2026-11-05' }).ok], [false, false]);
  confere('a chave-mestra dentro de uma divisão também não', tenta('painelSocial', { escopo: 'barra', pin: '0418' }).ok, false);
  confere('ler antes de existir: vazio, sem criar a aba', [tenta('painelSocial', reg).registros, p.abas.PainelSocial], [[], undefined]);

  const novo = tenta('painelSocialSalvar', { ...reg, oQue: 'acao', divisao: 'barra', nome: '  Cesta  básica ', data: '2026-11-08', detalhes: 'Linha 1\nLinha 2', situacao: 'realizada' });
  confere('registra a Ação Social', novo.ok, true);
  const lido = () => tenta('painelSocial', reg).registros;
  confere('e lê de volta, com as quebras de linha', [lido()[0].nome, lido()[0].detalhes, lido()[0].situacao, lido()[0].divisao], ['Cesta básica', 'Linha 1\nLinha 2', 'realizada', 'barra']);
  confere('não mexe nos eventos', p.abas.Eventos.dados.length - 1, 4);
  confere('recusa sem divisão, sem nome ou com data ruim', [
    tenta('painelSocialSalvar', { ...reg, oQue: 'acao', nome: 'X', data: '2026-11-08' }).ok,
    tenta('painelSocialSalvar', { ...reg, oQue: 'acao', divisao: 'barra', data: '2026-11-08' }).ok,
    tenta('painelSocialSalvar', { ...reg, oQue: 'acao', divisao: 'barra', nome: 'X', data: '08/11/2026' }).ok], [false, false, false]);

  // A reuniao: sempre do Regional; o Salvar do formulario nao apaga a ATA.
  const r = tenta('painelSocialSalvar', { ...reg, oQue: 'reuniao', divisao: 'barra', nome: 'Reunião', data: '2026-11-21', ata: 'Ata 1' });
  const daReuniao = () => lido().find(x => x.id === r.id);
  confere('a reunião é do Regional, com a ATA', [daReuniao().divisao, daReuniao().ata], ['regional', 'Ata 1']);
  tenta('painelSocialSalvar', { ...reg, id: r.id, oQue: 'reuniao', nome: 'Reunião 2', data: '2026-11-21' });
  confere('editar sem mandar a ATA mantém a ATA', [daReuniao().nome, daReuniao().ata], ['Reunião 2', 'Ata 1']);
  tenta('painelSocialSalvar', { ...reg, id: novo.id, oQue: 'acao', divisao: 'oeste', nome: 'Cesta básica', data: '2026-11-08' });
  confere('editar troca a divisão', lido().find(x => x.id === novo.id).divisao, 'oeste');

  const ultima = () => { const d = p.abas.Registro.dados; return d[d.length - 1]; };
  confere('o Registro diz qual foi, sem os detalhes nem a ATA', [ultima()[1], ultima().join(' ').includes('Linha 1'), p.abas.Registro.dados.some(l => l.join(' ').includes('Ata 1'))],
    ['Painel Social: registro', false, false]);

  confere('apagar', [tenta('painelSocialRemover', { ...reg, id: r.id }).ok, lido().some(x => x.id === r.id)], [true, false]);
  confere('o Registro guarda o nome do apagado', ultima()[3].includes('Reunião 2'), true);

  // Os eventos antigos do ➕: viram registros e saem dos eventos, com as respostas.
  const m = tenta('painelSocialMigrar', reg);
  confere('traz os 2 do Painel', [m.ok, m.trazidos, m.apagados], [true, 2, 2]);
  confere('os eventos da divisão e a reunião comum ficam', p.abas.Eventos.dados.slice(1).map(l => l[0]), ['ev-div', 'ev-comum']);
  confere('as respostas do evento trazido saem', p.abas.Presencas.dados.slice(1).map(l => l[0]), ['ev-div']);
  const acao = lido().find(x => x.eventoOrigem === 'ev-acao');
  const reun = lido().find(x => x.eventoOrigem === 'ev-reun');
  confere('a ação vem com divisão, local, detalhes e situação', [acao.oQue, acao.divisao, acao.local, acao.detalhes, acao.situacao, acao.horario],
    ['acao', 'oeste', 'Praça', 'Arrecadar', 'realizada', '19:00']);
  confere('a reunião vem com a ATA e a pauta', [reun.oQue, reun.divisao, reun.ata, reun.detalhes, reun.situacao], ['reuniao', 'regional', 'Presentes: todos', 'Natal', 'marcada']);
  confere('rodar de novo não duplica', [tenta('painelSocialMigrar', reg).trazidos, lido().length], [0, 3]);
}

log('');
log('=== as ações que pedem PIN: a lista do app e a do Code.gs batem ===');
{
  // O app so manda escopo+PIN pras acoes da lista dele (js/nucleo/api.js).
  // Acao protegida no Code.gs que falta la chega sem PIN e e recusada com
  // "Sem permissao" - foi o que aconteceu com o funcaoConfigSalvar.
  const { contexto } = carregaCodeGs(montaPlanilha([], []));
  const fonteApi = fs.readFileSync(path.join(AQUI, '..', 'js', 'nucleo', 'api.js'), 'utf8');
  const bloco = /const ACOES_PROTEGIDAS = \[([\s\S]*?)\];/.exec(fonteApi);
  const doApp = bloco ? [...bloco[1].matchAll(/'([^']+)'/g)].map(m => m[1]) : [];
  confere('toda ação protegida do Code.gs está na lista do app', Array.from(contexto.ACOES_PROTEGIDAS).filter(a => !doApp.includes(a)), []);
  confere('e o app não manda PIN pra ação que o Code.gs não protege', doApp.filter(a => !contexto.ACOES_PROTEGIDAS.includes(a)), []);
}

log('');
log(falhas === 0 ? 'TUDO OK' : `${falhas} FALHA(S) — veja acima`);
fs.writeFileSync(SAIDA, linhas.join('\n'), 'utf8');
process.exit(falhas === 0 ? 0 : 1);
