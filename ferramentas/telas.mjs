// Desenha TODAS as telas e abas do app com dados falsos e avisa se alguma
// estoura ou sai vazia. Nao toca na planilha nem na internet.
//
//     node ferramentas/telas.mjs
//
// (se nao tiver Node instalado, ver ferramentas/README.md - da pra usar o
//  Node que vem embutido no VS Code)
//
// O resultado sai na tela e tambem em ferramentas/ultimo-teste.txt.
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const JS = path.join(AQUI, '..', 'js');
// "--html arquivo" grava o HTML de todas as telas nesse arquivo. Serve pra
// comparar antes/depois de uma mexida: captura, mexe, captura de novo e
// roda um diff. Diferenca que aparecer ali e mudanca de verdade na tela.
const iHtml = process.argv.indexOf('--html');
const HTML = iHtml > -1 ? process.argv[iHtml + 1] : null;
const args = process.argv.slice(2).filter((a, i, l) => a !== '--html' && l[i - 1] !== '--html');
const SAIDA = args[0] || path.join(AQUI, 'ultimo-teste.txt');
const linhas = [];
const log = (s) => { linhas.push(s); try { console.log(s); } catch (e) {} };
const url = (rel) => pathToFileURL(path.join(JS, rel)).href;

// ---------- um navegador de mentira, so o que o app usa ------------------
const escapa = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const elementos = new Map();
function novoEl(id) {
  const el = {
    id: id || '', innerHTML: '', value: '', dataset: {}, style: {}, checked: false,
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {}, removeEventListener() {}, focus() {}, blur() {}, remove() {},
    appendChild() {}, removeChild() {}, insertBefore() {}, setAttribute() {},
    getAttribute() { return null; }, removeAttribute() {}, closest() { return null; },
    querySelector() { return null; }, querySelectorAll() { return []; },
    scrollIntoView() {}, click() {}, select() {},
  };
  Object.defineProperty(el, 'textContent', {
    get() { return el._t || ''; },
    set(v) { el._t = String(v == null ? '' : v); el.innerHTML = escapa(el._t); },
  });
  return el;
}
globalThis.document = {
  getElementById(id) {
    if (!elementos.has(id)) elementos.set(id, novoEl(id));
    return elementos.get(id);
  },
  createElement() { return novoEl(); },
  querySelectorAll() { return []; },
  execCommand() { return true; },
  body: novoEl('body'),
  addEventListener() {},
};
globalThis.window = { addEventListener() {}, print() {}, location: { href: '' } };
// o Node ja tem um navigator nativo e so-leitura; precisa sobrescrever assim
Object.defineProperty(globalThis, 'navigator', {
  value: { sendBeacon() { return true; }, clipboard: { writeText: async () => {} } },
  configurable: true, writable: true,
});
globalThis.alert = () => {};
globalThis.confirm = () => true;
globalThis.fetch = () => new Promise(() => {});

// Relogio parado, so pro carimbo "Gerado em" do cabecalho de impressao (as
// duas unicas chamadas a toLocaleString no app: admin-insights.js e
// relatorios.js). Sem isso a saida muda de um segundo pro outro, e a
// comparacao antes/depois - que e o que esta ferramenta existe pra servir -
// acusa diferenca em telas que ninguem tocou. Mesmo motivo do calendario
// apontar pra um mes fixo do passado.
Date.prototype.toLocaleString = function () { return '01/01/2026, 00:00:00'; };

// ---------- 1. todo modulo carrega? --------------------------------------
function listar(dir, base = '') {
  const out = [];
  for (const nome of fs.readdirSync(path.join(dir, base))) {
    const rel = base ? base + '/' + nome : nome;
    if (fs.statSync(path.join(dir, rel)).isDirectory()) out.push(...listar(dir, rel));
    else if (nome.endsWith('.js')) out.push(rel);
  }
  return out;
}
log('=== 1. carregar cada modulo ===');
const ENTRADAS = ['app.js', 'ficha.js', 'mesa.js', 'cadastro.js'];
let falhasCarga = 0;
for (const m of listar(JS).sort()) {
  // As duas entradas desenham a pagina ao carregar: o app.js dispara a
  // primeira carga de rede, e a ficha.js (a Ficha de Admissao) le o endereco.
  if (ENTRADAS.includes(m)) continue;
  try {
    await import(url(m));
  } catch (e) {
    falhasCarga++;
    log(`   FALHOU ${m}: ${e.message}`);
  }
}
log(`   ${listar(JS).length - ENTRADAS.length} modulos, ${falhasCarga} falha(s)`);

// ---------- 2. dados de mentira ------------------------------------------
const { state } = await import(url('nucleo/estado.js'));
const membros = [
  { id:'m1', nome:'Costa',   grau:'X',    divisao:'Barra - RJ4',    funcoes:['sargento_armas'] },
  { id:'m2', nome:'Bull',    grau:'VIII', divisao:'Barra - RJ4',    funcoes:['caveira','batedor'] },
  { id:'m3', nome:'Almeida', grau:'V',    divisao:'Barra - RJ4',    funcoes:[] },
  { id:'m4', nome:'Tigre',   grau:'III',  divisao:'Recreio - RJ4',  funcoes:['combate_insanos'] },
  { id:'m5', nome:'Falcao',  grau:'I',    divisao:'Gardênia - RJ4', funcoes:[] },
  { id:'m6', nome:'Chefe',   grau:'X',    divisao:'Regional RJ4',   funcoes:[] },
];
const eventos = [
  { id:'e1', nome:'Pub do mes', data:'2026-09-05', horario:'20:00', endereco:'Rua X, 100',
    outros:'Levar capacete https://exemplo.com', status:'encerrado', criadoEm:'01/09/2026 10:00',
    categoria:'barra', tipo:'Pub', textoOriginal:'CONVOCACAO\n1. Costa (X)', memberIds:['m1','m2','m3'] },
  { id:'e2', nome:'Bate e Volta Serra', data:'2026-09-12', horario:'07:00', endereco:'Posto Y',
    outros:'', status:'ativo', criadoEm:'02/09/2026 10:00',
    categoria:'barra', tipo:'Bate e Volta', textoOriginal:'', memberIds:['m1','m2','m3'] },
  { id:'e3', nome:'Reuniao Regional', data:'2026-08-20', horario:'19:00', endereco:'Sede',
    outros:'', status:'encerrado', criadoEm:'01/08/2026 10:00',
    categoria:'regional', tipo:'Reunião', textoOriginal:'', memberIds:['m1','m4','m5','m6'] },
  { id:'e4', nome:'Acao Social', data:'2026-07-10', horario:'09:00', endereco:'Hospital Z',
    outros:'', status:'encerrado', criadoEm:'01/07/2026 10:00',
    categoria:'barra', tipo:'Ação Social', textoOriginal:'', memberIds:['m1','m2'] },
];
const st = (s, extra = {}) => Object.assign({ status:s, direto:false, destacado:false, acompanhado:false }, extra);
const presencas = {
  e1: { m1: st('confirmado', { direto:true }), m2: st('familia'), m3: st('infracional') },
  e2: { m1: st('aguardando'), m2: st('confirmado', { destacado:true, acompanhado:true }), m3: st('trabalho') },
  e3: { m1: st('confirmado'), m4: st('justificada'), m5: st('confirmado'), m6: st('infracional') },
  e4: { m1: st('confirmado'), m2: st('confirmado') },
};
const daBase = membros.filter(m => m.divisao !== 'Regional RJ4');
const rodadas = [1,2,3,4,5].map(i => ({
  id:'r'+i, data:`2026-09-0${i}`, totalSim:3+(i%3), totalElegiveis:5,
  percentual: Math.round(((3+(i%3))/5)*100),
  membros: daBase.map((m,k) => ({ id:m.id, nome:m.nome, divisao:m.divisao, fez:(k+i)%2===0 })),
}));
const insight = {
  rodadas: 5,
  membros: daBase.map((m,i) => ({ id:m.id, nome:m.nome, divisao:m.divisao, grau:m.grau,
    funcoes:m.funcoes, rodadas:5, confirmacoes:5-i, percentual:Math.round(((5-i)/5)*100) })),
  divisoes: [
    // Barra no formato do Code.gs atual (com as somas); Recreio no antigo,
    // sem elas - o app tem que desenhar os dois (ver numerosInsightDivisao).
    { chave:'barra', nome:'Barra - RJ4', totalMembros:3, fez:11, marcacoes:15, mediaPorRodada:2.2, mediaTotalPorRodada:3, percentual:73 },
    { chave:'recreio', nome:'Recreio - RJ4', totalMembros:1, mediaPorRodada:1, mediaTotalPorRodada:1, percentual:60 },
  ],
  excluidos: [{ id:'m5', nome:'Falcao', divisao:'Gardênia - RJ4' }],
};
Object.assign(state, {
  loading:false, loadError:null, roster:membros, events:eventos, reportData:presencas,
  currentEventId:'e2', currentStatus:presencas.e2, statusLoaded:true,
  estatisticas: membros.map((m,i) => ({ id:m.id, nome:m.nome, convites:4, confirmacoes:4-i,
    percentual: Math.round(((4-i)/4)*100) })),
  rankData: {
    divisoes: [
      { chave:'regional', nome:'Regional RJ4', convites:4, confirmacoes:2, percentual:50 },
      { chave:'barra',    nome:'Barra - RJ4',  convites:8, confirmacoes:6, percentual:75 },
    ],
    membros: membros.map((m,i) => ({ id:m.id, nome:m.nome, divisao:m.divisao,
      convites:4, confirmacoes:4-i, percentual:Math.round(((4-i)/4)*100) })),
  },
  insightRankData: insight, insightStats: insight, insightRodadasHistorico: rodadas,
});

// ---------- 3. desenha tudo ----------------------------------------------
const T = {};
for (const m of ['home','evento','rank','rank-insights','calendario','pin','relatorios','admin','convocacao','menu-organizador','relatorio-individual','registro']) {
  Object.assign(T, await import(url('telas/' + m + '.js')));
}
const casos = [];
const add = (nome, patch, fn) => casos.push({ nome, patch, fn });

// O card de "proximo evento" olha a data de hoje, entao estes dois casos
// fixam a lista de eventos - senao o teste mudaria de resultado conforme os
// dias passassem, e a comparacao antes/depois acusaria diferenca que nao e
// mudanca de codigo.
add('home (raiz, sem evento futuro)', { homeEventosAberto:false, events:[] }, T.renderHome);
add('home (raiz, com proximo evento)', { homeEventosAberto:false, events:[
  { id:'f1', nome:'Bate e Volta Serra', data:'2099-12-31', horario:'07:00', endereco:'Posto Y',
    outros:'', status:'ativo', criadoEm:'01/01/2099', categoria:'barra', tipo:'Bate e Volta',
    textoOriginal:'', memberIds:['m1','m2'] },
] }, T.renderHome);
add('home (escolha divisao)',         { homeEventosAberto:true }, T.renderHome);
add('home (escolha tipo)',            { homeEventosAberto:true, homeEscopo:'barra' }, T.renderHome);
add('home (lista de eventos)',        { homeEventosAberto:true, homeEscopo:'barra', homeTipo:'todos' }, T.renderHome);
add('home (eventos regional)',        { homeEventosAberto:true, homeEscopo:'regional', homeTipo:'todos' }, T.renderHome);
add('evento',                         { currentEventId:'e2' }, T.renderEvent);
// Evento com a chamada salva: o membro ve o resumo enxuto (destino e P.E.).
add('evento (com chamada salva)',     { currentEventId:'e2', events: eventos.map(ev => ev.id === 'e2'
  ? { ...ev, chamada:{ subtitulo:'', destino:'Bandas Bar', destinoEndereco:'Av. Mal. Castelo Branco, 395',
      destinoMaps:'https://maps.app.goo.gl/x', roteiro:'',
      pes:[{ nome:'Posto Ipiranga - Cebolão', endereco:'', maps:'https://maps.app.goo.gl/y',
        concentracao:'06:00', briefing:'06:30', saida:'07:00', vias:'Av. Ayrton Senna' }] } }
  : ev) }, T.renderEvent);
add('evento (regional, agrupado)',    { currentEventId:'e3' }, T.renderEvent);
add('confirmados',                    { currentEventId:'e2' }, T.renderConfirmados);
add('rank de presenca',               { rankJanela:'sempre' }, T.renderRank);
add('rank de presenca (6 meses)',     { rankJanela:'6meses' }, T.renderRank);
add('rank insights (total)',          { insightRankTab:'total' }, T.renderRankInsights);
add('rank insights (por rodada)',     { insightRankTab:'porRodada' }, T.renderRankInsights);
add('rank insights (rodada aberta)',  { insightRankTab:'porRodada', insightRankRodadaSelecionada:'r1' }, T.renderRankInsights);
add('escolha divisao (organizador)',  {}, T.renderDivisoes);
add('pin (organizador)',              {}, T.renderPin);
add('pin (com erro)',                 { pinErro:'PIN incorreto.' }, T.renderPin);
add('pin (verificando)',              { pinVerificando:true }, T.renderPin);
add('calendario (escolha)',           {}, T.renderCalendarioDivisoes);
// Julho/2026 de proposito, nao o mes atual: o calendario marca o dia de
// hoje, entao usar o mes corrente faria o HTML mudar todo dia e sujar a
// comparacao antes/depois. Julho tem um evento nos dados falsos (a Acao
// Social do dia 10), entao a grade sai com conteudo mesmo assim.
const cal = { calendarioEscopo:'barra', calendarioAno:2026, calendarioMes:6 };
add('calendario (grade)',             { ...cal }, T.renderCalendario);
add('calendario / com dias vazios marcado', { ...cal, calendarioDiasVazios:true }, T.renderCalendario);
add('calendario (organizar: pin)',    { ...cal, calendarioOrganizarEtapa:'pin' }, T.renderCalendario);
add('calendario (pin com erro)',      { ...cal, calendarioOrganizarEtapa:'pin', calendarioPinErro:'PIN incorreto.' }, T.renderCalendario);
add('calendario (org: adicionar)',    { ...cal, calendarioOrganizarEtapa:'texto', calendarioOrganizarSubTab:'adicionar' }, T.renderCalendario);
add('calendario (org: editar)',       { ...cal, calendarioOrganizarEtapa:'texto', calendarioOrganizarSubTab:'editar' }, T.renderCalendario);
// A Acao Social dos dados falsos e 10/07/2026 - com ela selecionada, o campo
// de data da edicao aparece preenchido, que e o que prova a ida e volta
// (ISO no state -> dd/mm/aaaa na tela).
add('calendario (org: editar, com data)', { ...cal, calendarioOrganizarEtapa:'texto',
  calendarioOrganizarSubTab:'editar', calendarioEditandoData:'2026-07-10',
  calendarioAjustandoData:true }, T.renderCalendario);
// Aviso de evento proximo. Ao contrario do resto do arquivo, estes casos
// NAO podem ter data fixa: o aviso so existe pra evento entre hoje e 2 dias
// a frente, entao a data tem que andar junto com o relogio. Isso faz o HTML
// deles mudar de um dia pro outro (a data e o "e amanha" aparecem no texto)
// - e esperado, e nao atrapalha a comparacao antes/depois, que sempre roda
// nas duas pontas no mesmo dia.
const daquiA = (n) => { const d = new Date(); d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const evProximo = { id:'ep1', nome:'Bate e Volta Serra', data:daquiA(1), horario:'07:00',
  endereco:'Posto Y', outros:'', status:'ativo', criadoEm:'01/09/2026',
  categoria:'barra', tipo:'Bate e Volta', textoOriginal:'', memberIds:['m1','m2','m3'] };

add('organizador / menu (evento amanhã, 2 faltando)', { isAdmin:true, adminEscopo:'barra',
  events:[evProximo], reportData:{ ep1:{ m1:{ status:'confirmado' } } } }, T.renderMenuOrganizador);
add('organizador / menu (evento amanhã, todos responderam)', { isAdmin:true, adminEscopo:'barra',
  events:[evProximo], reportData:{ ep1:{ m1:{ status:'confirmado' }, m2:{ status:'familia' },
  m3:{ status:'trabalho' } } } }, T.renderMenuOrganizador);
add('organizador / menu (presenças ainda carregando)', { isAdmin:true, adminEscopo:'barra',
  events:[evProximo], reportData:{} }, T.renderMenuOrganizador);
// Mais avisos do que cabem: o mural tem altura de 2 linhas, entao com 3
// eventos na janela ele tem que rolar por dentro em vez de crescer e
// empurrar as secoes pra fora da tela. Um de cada dia da janela - hoje,
// amanha e depois - que e o pior caso real.
const evHoje = { ...evProximo, id:'ep2', nome:'Reunião de Diretoria', data:daquiA(0),
  horario:'20:00', tipo:'Reunião' };
const evDepois = { ...evProximo, id:'ep3', nome:'Entrega de Alimentos na Fundação Angélica Goulart',
  data:daquiA(2), horario:'09:00', tipo:'Ação Social' };
add('organizador / menu (mural transbordando)', { isAdmin:true, adminEscopo:'barra',
  events:[evHoje, evProximo, evDepois],
  reportData:{ ep1:{ m1:{ status:'confirmado' } }, ep2:{}, ep3:{ m1:{ status:'confirmado' },
    m2:{ status:'familia' }, m3:{ status:'trabalho' } } } }, T.renderMenuOrganizador);
const entradaParaHonraria = dias => {
  const d = new Date(); d.setDate(d.getDate() + dias); d.setFullYear(d.getFullYear() - 3);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
};
add('organizador / menu (medalha em 42 dias)', { isAdmin:true, adminEscopo:'barra', events:[],
  roster:membros.map(m => m.id === 'm1' ? { ...m, entrada:entradaParaHonraria(42) } : m) }, T.renderMenuOrganizador);
add('organizador / menu (grau a confirmar)', { isAdmin:true, adminEscopo:'barra', events:[],
  roster:membros.map(m => m.id === 'm1' || m.id === 'm3' ? { ...m, grauPendente:true } : m) }, T.renderMenuOrganizador);
add('organizador / menu (medalha hoje)', { isAdmin:true, adminEscopo:'barra', events:[],
  roster:membros.map(m => m.id === 'm2' ? { ...m, entrada:entradaParaHonraria(0), situacao:'afastado' } : m) }, T.renderMenuOrganizador);
add('organizador / menu (regional vê medalhas da RJ4)', { isAdmin:true, adminEscopo:'regional', events:[],
  roster:membros.map((m, i) => i < 2 ? { ...m, entrada:entradaParaHonraria(10 + i) } : m) }, T.renderMenuOrganizador);
add('organizador / menu (evento urgente antes da medalha)', { isAdmin:true, adminEscopo:'barra', events:[evProximo],
  roster:membros.map(m => m.id === 'm1' ? { ...m, entrada:entradaParaHonraria(5) } : m), reportData:{ ep1:{} } }, T.renderMenuOrganizador);
// O mural vazio ("Nenhum aviso no momento") ja e desenhado pelos tres casos
// logo abaixo: os eventos dos dados falsos tem data fixa e nenhum cai na
// janela, entao o menu de qualquer divisao nasce com o mural vazio.
add('organizador / menu (regional)', { isAdmin:true, adminEscopo:'regional' }, T.renderMenuOrganizador);
// Obrigatoriedades do mes (so no Regional): o card olha o mes de HOJE, entao
// os eventos daqui tambem andam com o relogio, como os do mural acima.
const evMes = (categoria, tipo) => ({ ...evProximo, id:'ob-' + categoria + tipo, nome:tipo + ' ' + categoria, categoria, tipo, data:daquiA(0) });
add('organizador / obrigatoriedades (com pendências)', { isAdmin:true, adminEscopo:'regional',
  events:[evMes('barra', 'Pub'), evMes('barra', 'Reunião'), evMes('regional', 'Bate e Volta')] }, T.renderMenuOrganizador);
add('organizador / obrigatoriedades (divisão aberta)', { isAdmin:true, adminEscopo:'regional', obrigatoriedadeAberta:'barra',
  events:[evMes('barra', 'Pub'), evMes('barra', 'Reunião'), evMes('regional', 'Bate e Volta')] }, T.renderMenuOrganizador);
add('organizador / obrigatoriedades (tudo em dia)', { isAdmin:true, adminEscopo:'regional',
  events:['barra', 'oeste', 'recreio', 'curicica', 'taquara', 'gardenia'].flatMap(c =>
    ['Reunião', 'Pub', 'Bate e Volta', 'Ação Social'].map(t => evMes(c, t))) }, T.renderMenuOrganizador);
add('organizador / menu (barra)',    { isAdmin:true, adminEscopo:'barra' }, T.renderMenuOrganizador);
// 📜 Registros: o botao so no Regional, e a tela da lista.
add('organizador / menu (regional) tem o 📜', { isAdmin:true, adminEscopo:'regional' }, (app) => {
  T.renderMenuOrganizador(app);
  if (!app.innerHTML.includes('abrir-registro')) throw new Error('faltou o botao Registros');
});
add('organizador / menu (barra) sem o 📜', { isAdmin:true, adminEscopo:'barra' }, (app) => {
  T.renderMenuOrganizador(app);
  if (app.innerHTML.includes('abrir-registro')) throw new Error('o botao Registros apareceu fora do Regional');
});
const hojeReg = new Date();
const diaReg = (n) => { const d = new Date(hojeReg); d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const linhasReg = [
  { quando:diaReg(0) + ' 14:32:05', acao:'Estoque ADM', divisao:'Regional RJ4', detalhe:'Saída · 5 un · 1º Colete Amorim · para Amorim', ok:false, erro:'Quantidade maior que o saldo disponivel', aparelho:'' },
  { quando:diaReg(0) + ' 14:30:00', acao:'Presença', divisao:'Sem PIN', detalhe:'Costa → Confirmado · Pub', ok:true, erro:'', aparelho:'' },
  { quando:diaReg(1) + ' 09:00:00', acao:'Erro na tela', divisao:'Barra - RJ4', detalhe:'tela: admin · membros', ok:false, erro:'Cannot read properties of undefined', aparelho:'Android 14 · Chrome' },
  { quando:diaReg(9) + ' 20:10:00', acao:'Evento salvo', divisao:'Barra - RJ4', detalhe:'Pub · 20/11/2026 · Barra - RJ4 · novo', ok:true, erro:'', aparelho:'' },
];
const rgb = { isAdmin:true, adminEscopo:'regional', view:'registro' };
add('registros / carregando', { ...rgb, registroCarregando:true }, T.renderRegistro);
add('registros / lista', { ...rgb, registroLinhas:linhasReg, registroTemMais:true }, (app) => {
  T.renderRegistro(app);
  for (const t of ['Hoje · ', 'Ontem · ', 'A quantidade é maior que o saldo do material.', 'Android 14', 'Ver mais antigos']) {
    if (!app.innerHTML.includes(t)) throw new Error('faltou na lista: ' + t);
  }
});
add('registros / só erros (Barra)', { ...rgb, registroLinhas:linhasReg.filter(l => !l.ok), registroSoErros:true, registroDivisao:'Barra - RJ4' }, T.renderRegistro);
add('registros / vazio', { ...rgb, registroLinhas:[] }, T.renderRegistro);
add('registros / vazio com filtro', { ...rgb, registroLinhas:[], registroSoErros:true }, T.renderRegistro);
add('registros / erro ao ler', { ...rgb, registroErro:'Sem permissao - entre no modo organizador de novo' }, T.renderRegistro);
add('registros / carregando mais', { ...rgb, registroLinhas:linhasReg, registroTemMais:true, registroMais:true }, T.renderRegistro);

add('organizador / menu (oeste)',    { isAdmin:true, adminEscopo:'oeste' }, T.renderMenuOrganizador);
add('organizador / área ADM (regional)', { isAdmin:true, adminEscopo:'regional', organizadorArea:'adm' }, T.renderMenuOrganizador);
add('organizador / área Operacional (regional)', { isAdmin:true, adminEscopo:'regional', organizadorArea:'operacional' }, T.renderMenuOrganizador);
add('organizador / área Social (regional)', { isAdmin:true, adminEscopo:'regional', organizadorArea:'social' }, T.renderMenuOrganizador);
add('organizador / área Social (oeste, sem Painel Social)', { isAdmin:true, adminEscopo:'oeste', organizadorArea:'social' }, T.renderMenuOrganizador);
// Painel Social (10/11/2026): olha o mes de hoje, entao os eventos andam
// com o relogio, como os das Obrigatoriedades.
const evSocial = (categoria, dias, status, extra = {}) => ({ ...evProximo, id:'ps-' + categoria + dias, nome:'Ação ' + categoria,
  categoria, tipo:'Ação Social', data:daquiA(dias), status, ...extra });
const ps = { isAdmin:true, adminEscopo:'regional', adminTab:'painel-social', painelSocialAno:null, painelSocialMes:null };
add('painel social / com ações', { ...ps, events:[evSocial('barra', 0, 'encerrado'), evSocial('oeste', 0, 'ativo'),
  evSocial('regional', 0, 'ativo', { nome:'Doação de sangue' }), { ...evMes('taquara', 'Pub') }] }, T.renderAdmin);
add('painel social / regional desmarcado', { ...ps, events:[evSocial('regional', 0, 'ativo', { chamada:{ dispensaObrigatoriedade:false } })] }, T.renderAdmin);
add('painel social / nada no mês', { ...ps, events:[] }, T.renderAdmin);
add('painel social / outro ano', { ...ps, events:[evSocial('barra', 0, 'encerrado')], painelSocialAno:2025, painelSocialMes:0 }, T.renderAdmin);
add('painel social / buscando', { ...ps, events:[], eventosAtualizando:true }, T.renderAdmin);
add('painel social / erro ao buscar', { ...ps, events:[], eventosErro:'A conexao demorou demais' }, T.renderAdmin);
// As 4 obrigatorias do Regional: o card no painel e o aviso no mural. Os
// eventos andam com o relogio; o mural so mostra se alguma estiver a ate
// 45 dias, entao aqui o teste so garante que nada quebra em qualquer data.
add('painel social / obrigatória marcada no mês', { ...ps, events:[evSocial('regional', 0, 'ativo', { nome:'Natal solidário' })] }, T.renderAdmin);
add('painel social / obrigatórias de 2025 (todas passaram)', { ...ps, events:[], painelSocialAno:2025, painelSocialMes:11 }, T.renderAdmin);
add('organizador / menu regional com obrigatórias', { isAdmin:true, adminEscopo:'regional', events:[] }, T.renderMenuOrganizador);
add('relatório 10 dias / com ações', { ...ps, adminTab:'painel-social-relatorio', relatorioSocialInicio:null, events:[evSocial('barra', 0, 'encerrado'),
  evSocial('oeste', 0, 'ativo'), evSocial('regional', 0, 'ativo', { nome:'Doação de sangue' })] }, T.renderAdmin);
add('relatório 10 dias / período vazio', { ...ps, adminTab:'painel-social-relatorio', relatorioSocialInicio:'2025-01-21', events:[] }, T.renderAdmin);
add('relatório 10 dias / buscando', { ...ps, adminTab:'painel-social-relatorio', relatorioSocialInicio:null, events:[], eventosAtualizando:true }, T.renderAdmin);
const planos = { barra:{ agenda:[{ id:'p1', mes:daquiA(0).slice(0, 7), acao:'Agasalho', emoji:'🧥', situacao:'confirmada', data:daquiA(0), horario:'09:00', local:'Sede', eventoId:'ps-barra0' },
  { id:'p2', mes:daquiA(0).slice(0, 7), acao:'Sopão', emoji:'🍲', situacao:'ideia' }] }, oeste:{ agenda:[] }, recreio:{ erro:'A conexao demorou demais' } };
add('planejadores / com planos', { ...ps, adminTab:'painel-social-planejadores', planejadoresDados:planos, events:[evSocial('barra', 0, 'ativo')] }, T.renderAdmin);
add('planejadores / buscando', { ...ps, adminTab:'painel-social-planejadores', planejadoresDados:null, planejadoresCarregando:true, events:[] }, T.renderAdmin);
// ➕ Registrar no caderno do Painel (07/12/2026): o formulario aberto, vazio e preenchido.
const psForm = (extra) => ({ oQue:'acao', categoria:'', nome:'', detalhes:'', data:'', horario:'', local:'', situacao:'marcada', erro:'', ...extra });
const rosterSociais = [
  { id:'s0', nome:'Almeida', grau:'V',  cargo:'Social Regional', divisao:'Regional RJ4' },
  { id:'s1', nome:'Costa',   grau:'VI', cargo:'Social',          divisao:'Barra - RJ4' },
];
// Os registros do caderno: uma reuniao com ATA, uma Acao Social so do
// caderno e uma que repete a Acao Social da Barra no app (mesmo dia).
const regReuniao = { id:'r-reuniao', oQue:'reuniao', divisao:'regional', nome:'Reunião dos Sociais', data:daquiA(2), horario:'19:00',
  local:'Online', detalhes:'Planejar o Natal', situacao:'marcada', ata:'Presentes: todos. Natal dia 20/12.', eventoOrigem:'' };
const regOeste = { id:'r-oeste', oQue:'acao', divisao:'oeste', nome:'Sopão do Painel', data:daquiA(1), horario:'', local:'Sede',
  detalhes:'Arrecadar', situacao:'marcada', ata:'', eventoOrigem:'' };
const regBarra = { ...regOeste, id:'r-barra', divisao:'barra', nome:'Ação barra (meu registro)', data:daquiA(1) };
const htmlDe = () => [...elementos.values()].map(el => el.innerHTML || '').join('');
add('painel social / registrar reunião', { ...ps, events:[], painelRegistros:[], painelSocialForm:psForm({ oQue:'reuniao', data:'20/11/2026' }) }, (app) => {
  T.renderAdmin(app);
  if (htmlDe().includes('convocado')) throw new Error('a reunião não convoca mais ninguém');
});
add('painel social / registrar (vazio)', { ...ps, events:[], painelRegistros:[], painelSocialForm:psForm() }, T.renderAdmin);
add('painel social / registrar (barra, marcada)', { ...ps, events:[], painelRegistros:[], painelSocialForm:psForm({ categoria:'barra', nome:'Sopão', data:'20/11/2026' }) }, T.renderAdmin);
add('painel social / registrar (já aconteceu, com erro)', { ...ps, events:[], painelRegistros:[], painelSocialForm:psForm({ categoria:'regional', situacao:'realizada', erro:'A data precisa estar completa (dd/mm/aaaa).' }) }, T.renderAdmin);
add('painel social / registrar (salvando)', { ...ps, events:[], painelRegistros:[], painelSocialSalvando:true, painelSocialForm:psForm({ categoria:'oeste' }) }, T.renderAdmin);
add('painel social / calendário com reunião e registros', { ...ps, roster:rosterSociais, painelRegistros:[regReuniao, regOeste, regBarra],
  events:[evSocial('barra', 1, 'ativo')] }, (app) => {
  T.renderAdmin(app);
  const html = htmlDe();
  if (!html.includes('📝 Seu registro')) throw new Error('o registro só do caderno não ganhou a marca');
  if (!html.includes('📝 Também no seu registro')) throw new Error('o registro que repete a ação da divisão não se juntou a ela');
  if (html.includes('Ação barra (meu registro)')) throw new Error('a ação repetida apareceu duas vezes');
  if ((html.match(/data-action="painel-social-editar"/g) || []).length !== 3) throw new Error('esperava Editar nos 3 registros (e só neles)');
  if (/open-event" data-id="caderno-/.test(html)) throw new Error('registro do caderno não abre evento');
});
add('painel social / ATA aberta', { ...ps, painelRegistros:[regReuniao], events:[], painelAtaAberta:'r-reuniao' }, (app) => {
  T.renderAdmin(app);
  const html = htmlDe();
  if (!html.includes('id="painel-ata-texto"')) throw new Error('faltou a caixa da ATA');
  if (!html.includes('Natal dia 20/12')) throw new Error('a ATA salva não veio na caixa');
});
add('painel social / excluir pedindo confirmação', { ...ps, painelRegistros:[regOeste], events:[], painelSocialExcluir:'r-oeste' }, (app) => {
  T.renderAdmin(app);
  if (!htmlDe().includes('data-action="painel-social-excluir"')) throw new Error('faltou o Sim, excluir');
});
add('painel social / editar registro troca a divisão', { ...ps, painelRegistros:[regOeste], events:[],
  painelSocialForm:psForm({ editando:'r-oeste', categoria:'oeste', nome:'Sopão do Painel', data:'20/12/2026', situacao:'realizada' }) }, (app) => {
  T.renderAdmin(app);
  const html = htmlDe();
  if (!html.includes('data-action="painel-social-form-divisao"')) throw new Error('no caderno a divisão muda no Editar');
  if (html.includes('data-action="painel-social-form-oque"')) throw new Error('o tipo não muda no Editar');
});
add('painel social / eventos antigos pra trazer', { ...ps, painelRegistros:[], events:[
  evSocial('oeste', 1, 'ativo', { id:'ev-antigo', chamada:{ foraDoRank:true, destino:'Sede', pes:[] } }), evSocial('barra', 1, 'ativo')] }, (app) => {
  T.renderAdmin(app);
  const html = htmlDe();
  if (!html.includes('data-action="painel-social-migrar"')) throw new Error('faltou o 📦 Trazer pro Painel');
  if (!html.includes('1 registro antigo')) throw new Error('contou errado os eventos antigos');
});
add('painel social / caderno com erro', { ...ps, events:[], painelRegistros:null, painelRegistrosErro:'A conexao demorou demais' }, T.renderAdmin);
// O Salvar: o registro sai do formulario; a ATA do antigo fica.
add('painel social / salvar registro', { ...ps }, async (app) => {
  const { registroDoFormulario } = await import(url('telas/admin-painel-social.js'));
  const r = registroDoFormulario(psForm({ oQue:'reuniao', nome:'', detalhes:'pauta', data:'12/12/2026', horario:'19:00', local:'Online' }), regReuniao).registro;
  if (r.ata !== regReuniao.ata || r.divisao !== 'regional' || r.nome !== 'Reunião dos Sociais' || r.data !== '2026-12-12' || r.id !== 'r-reuniao') throw new Error('reunião: ATA/divisão/nome/data errados');
  const a = registroDoFormulario(psForm({ categoria:'barra', nome:'Sopão 2', data:'11/12/2026', situacao:'realizada' }), regOeste).registro;
  if (a.divisao !== 'barra' || a.situacao !== 'realizada') throw new Error('ação: a divisão ou a situação não mudou');
  if (!registroDoFormulario(psForm({ nome:'X', data:'11/12/2026' })).erro) throw new Error('ação sem divisão passou');
  app.innerHTML = 'ok '.repeat(30);
});
// 📋 O formulario oficial (04/12/2026): junta com o app sem repetir.
const formReg = (id, divisao, dias, tipo) => ({ id, data:daquiA(dias), divisao, social:'Lobo', interna:'Externa', tipo, descricao:'Cesta básica', enviadoEm:'' });
const formSocial = { desde:daquiA(-20), buscadoEm:'2026-12-05 01:02:03', acoes:[
  formReg('f1', 'barra', -1, 'Cestas Básicas'),       // junta com a do app (barra, ontem)
  formReg('f2', 'oeste', -1, 'Ação Emergencial'),     // só no formulário
] };
const evApp = (cat, dias) => evSocial(cat, dias, 'encerrado', { id:'app-' + cat });
add('painel social / com o formulário oficial', { ...ps, roster:rosterSociais, formSocial,
  events:[evApp('barra', -1), evApp('recreio', -1)] }, (app) => {
  T.renderAdmin(app);
  const html = [...elementos.values()].map(el => el.innerHTML || '').join('');
  if (!html.includes('📋 Também no formulário')) throw new Error('a do app que está no formulário não ganhou a marca');
  if (!html.includes('📋 Do formulário')) throw new Error('a que só está no formulário não apareceu');
  if (!html.includes('⚠️ Sem formulário enviado')) throw new Error('a do app sem formulário não ganhou o aviso');
  if ((html.match(/Cestas Básicas/g) || []).length) throw new Error('a repetida apareceu duas vezes');
  if (!html.includes('data-action="painel-social-formulario-buscar"')) throw new Error('faltou o Buscar agora');
});
add('painel social / formulário buscando', { ...ps, events:[], formSocial, formSocialBuscando:true }, T.renderAdmin);
add('painel social / formulário com erro', { ...ps, events:[], formSocial:null, formSocialErro:'A planilha do formulário não abriu pelo link' }, T.renderAdmin);
add('painel social / formulário nunca buscado', { ...ps, events:[], formSocial:{ desde:'2026-12-01', buscadoEm:'', acoes:[] } }, T.renderAdmin);
add('relatório 10 dias / com o formulário', { ...ps, adminTab:'painel-social-relatorio', relatorioSocialInicio:null, formSocial,
  events:[evApp('barra', -1)] }, T.renderAdmin);
add('painel social / juntar com o formulário (as contas)', { ...ps }, async (app) => {
  const D = await import(url('dominio/painel-social.js'));
  const hoje = daquiA(0);
  const j = D.juntarComFormulario([evApp('barra', -1), evApp('recreio', -1), evSocial('taquara', 3, 'ativo', { id:'futura' })], formSocial, hoje);
  const ids = j.map(e => e.id).sort().join();
  if (ids !== 'app-barra,app-recreio,form-f2,futura') throw new Error('lista errada: ' + ids);
  if (!j.find(e => e.id === 'app-barra').formulario) throw new Error('não juntou a da barra');
  if (!j.find(e => e.id === 'app-recreio').semFormulario) throw new Error('recreio devia avisar sem formulário');
  if (j.find(e => e.id === 'futura').semFormulario) throw new Error('ação futura não pode avisar');
  const extra = j.find(e => e.id === 'form-f2');
  if (extra.status !== 'encerrado' || extra.categoria !== 'oeste' || extra.chamada.dispensaObrigatoriedade !== false) throw new Error('a do formulário veio errada');
  if (D.juntarComFormulario([evApp('barra', -1)], null, hoje).length !== 1) throw new Error('sem formulário, a lista é a do app');
  const q = D.quadroDoMes(j, daquiA(-1).slice(0, 7), hoje);
  if (q.divisoes.find(l => l.escopo.chave === 'oeste').estado !== 'realizada') throw new Error('a do formulário não contou no quadro');
  app.innerHTML = 'ok '.repeat(30);
});
add('painel social / dentro de uma divisão (não existe)', { ...ps, adminEscopo:'barra', events:[] }, T.renderAdmin);
add('organizador / área ADM (oeste)', { isAdmin:true, adminEscopo:'oeste', organizadorArea:'adm' }, T.renderMenuOrganizador);
// O card Pretendentes (fichas de admissao, 14/11/2026).
{
  const pret = (id, divisao, situacao, extra) => ({ id, divisao, situacao, enviadoEm: '14/11/2026 10:0' + id.length, atualizadoEm: '',
    nomeColete: 'Lobo ' + id, nomeCompleto: 'João da Silva', cpf: '529.982.247-25', rg: '123', nascimento: '1990-05-21', profissao: 'Mecânico',
    moto: 'Sim', carro: 'Nao', cep: '22790-000', endereco: 'Av. das Américas', numero: '100', complemento: 'Não tem', bairro: 'Recreio',
    cidade: 'Rio de Janeiro', uf: 'RJ', celular: '(21) 99999-8888', telResidencial: 'Não tenho', email: 'joao@email.com',
    emergenciaNome: 'Maria', emergenciaParentesco: 'Esposa', emergenciaTelefone: '(21) 98888-7777', camisa: 'G',
    colete: 'G5', coleteMaterial: 'Couro', pagamento: 'Parcelado', parcelas: '4', coletePagamento: '2026-12-10', origem: 'Indicado',
    quemIndicou: 'Fulano', tipoSanguineo: 'O+', convenio: 'Sim', convenioQual: 'Unimed', alergia: 'Nao', alergiaQual: '', condicao: 'Sim', condicaoQual: 'Diabetes', ...extra });
  const fichas = [pret('a', 'curicica', 'Novo'), pret('bb', 'curicica', 'Em análise', { atualizadoEm: '14/11/2026 11:00' }), pret('ccc', 'barra', 'Novo')];
  const pr = { isAdmin:true, adminTab:'pretendentes' };
  add('pretendentes / divisão com fichas', { ...pr, adminEscopo:'curicica', pretendentesDados: fichas.filter(f => f.divisao === 'curicica') }, T.renderAdmin);
  add('pretendentes / divisão sem fichas', { ...pr, adminEscopo:'oeste', pretendentesDados: [] }, T.renderAdmin);
  add('pretendentes / regional, em blocos', { ...pr, adminEscopo:'regional', pretendentesDados: fichas }, T.renderAdmin);
  add('pretendentes / ficha aberta (novo)', { ...pr, adminEscopo:'curicica', pretendentesDados: fichas, pretendenteAberto:'a' }, T.renderAdmin);
  add('pretendentes / ficha aberta (em análise)', { ...pr, adminEscopo:'regional', pretendentesDados: fichas, pretendenteAberto:'bb' }, T.renderAdmin);
  // Quem recebe a ficha no WhatsApp (10/12/2026).
  const whats = { barra: { nome: 'Bull - ADM', telefone: '(21) 97777-6666' }, regional: { nome: 'Tedboy', telefone: '(21) 96666-5555' } };
  add('pretendentes / whatsapp: divisão com número', { ...pr, adminEscopo:'barra', pretendentesDados: [], fichaWhatsApp: whats }, T.renderAdmin);
  add('pretendentes / whatsapp: divisão sem número', { ...pr, adminEscopo:'oeste', pretendentesDados: [], fichaWhatsApp: {} }, T.renderAdmin);
  add('pretendentes / whatsapp: regional, uns com e outros sem', { ...pr, adminEscopo:'regional', pretendentesDados: fichas, fichaWhatsApp: whats }, T.renderAdmin);
  add('pretendentes / whatsapp: cadastrando', { ...pr, adminEscopo:'regional', pretendentesDados: fichas, fichaWhatsApp: whats,
    fichaWhatsAppEditando:{ divisao:'oeste', nome:'', telefone:'(21', erro:'Telefone: coloque o DDD e o número.' } }, T.renderAdmin);
  add('pretendentes / whatsapp: trocando (salvando)', { ...pr, adminEscopo:'barra', pretendentesDados: [], fichaWhatsApp: whats,
    fichaWhatsAppEditando:{ divisao:'barra', nome:'Bull - ADM', telefone:'(21) 97777-6666', erro:'' }, fichaWhatsAppSalvando:true }, T.renderAdmin);
  add('pretendentes / whatsapp: planilha antiga', { ...pr, adminEscopo:'barra', pretendentesDados: [], fichaWhatsAppErro:'Acao desconhecida: fichaWhatsApp' }, T.renderAdmin);
  add('pretendentes / buscando', { ...pr, adminEscopo:'barra', pretendentesDados:null, pretendentesCarregando:true }, T.renderAdmin);
  add('pretendentes / erro', { ...pr, adminEscopo:'barra', pretendentesDados:null, pretendentesCarregando:false, pretendentesErro:'Falha de conexao' }, T.renderAdmin);
  // O Aprovado e o Desistiu (25/11/2026).
  const comAprovado = fichas.concat([pret('dddd', 'curicica', 'Aprovado', { membroId: 'm1', atualizadoEm: '20/11/2026 15:00' }),
    pret('eeeee', 'regional', 'Novo')]);
  add('pretendentes / divisão com aprovados dobrados', { ...pr, adminEscopo:'curicica', pretendentesDados: comAprovado.filter(f => f.divisao === 'curicica') }, T.renderAdmin);
  add('pretendentes / divisão com aprovados abertos', { ...pr, adminEscopo:'curicica', pretendentesDados: comAprovado.filter(f => f.divisao === 'curicica'), pretendentesAprovadosAbertos:true }, T.renderAdmin);
  add('pretendentes / regional com aprovados abertos', { ...pr, adminEscopo:'regional', pretendentesDados: comAprovado, pretendentesAprovadosAbertos:true }, T.renderAdmin);
  add('pretendentes / confirmar aprovado', { ...pr, adminEscopo:'curicica', pretendentesDados: comAprovado, pretendenteAberto:'a', pretendenteConfirmar:{ tipo:'aprovar', destino:null } }, T.renderAdmin);
  add('pretendentes / confirmar aprovado (link do Regional, sem divisão)', { ...pr, adminEscopo:'regional', pretendentesDados: comAprovado, pretendenteAberto:'eeeee', pretendenteConfirmar:{ tipo:'aprovar', destino:null } }, T.renderAdmin);
  add('pretendentes / confirmar aprovado (link do Regional, Barra)', { ...pr, adminEscopo:'regional', pretendentesDados: comAprovado, pretendenteAberto:'eeeee', pretendenteConfirmar:{ tipo:'aprovar', destino:'barra' } }, T.renderAdmin);
  add('pretendentes / confirmar aprovado (cadastrando)', { ...pr, adminEscopo:'curicica', pretendentesDados: comAprovado, pretendenteAberto:'bb', pretendenteConfirmar:{ tipo:'aprovar', destino:null }, pretendenteSalvando:true }, T.renderAdmin);
  add('pretendentes / confirmar desistiu', { ...pr, adminEscopo:'curicica', pretendentesDados: comAprovado, pretendenteAberto:'a', pretendenteConfirmar:{ tipo:'desistiu', destino:null } }, T.renderAdmin);
  add('pretendentes / ficha aprovada', { ...pr, adminEscopo:'curicica', pretendentesDados: comAprovado, pretendenteAberto:'dddd' }, T.renderAdmin);
  // O ✏️ Editar ficha (25/11/2026).
  const rascunho = (f, extra) => ({ ...Object.fromEntries(Object.entries(f).filter(([k]) => !['id','divisao','situacao','enviadoEm','atualizadoEm','membroId'].includes(k))),
    nascimento:'21/05/1990', coletePagamento:'10/12/2026', ...extra });
  add('pretendentes / editando', { ...pr, adminEscopo:'curicica', pretendentesDados: comAprovado, pretendenteAberto:'a',
    pretendenteEditando:{ id:'a', valores: rascunho(fichas[0]), erros:[] } }, T.renderAdmin);
  add('pretendentes / editando com erros', { ...pr, adminEscopo:'curicica', pretendentesDados: comAprovado, pretendenteAberto:'a',
    pretendenteEditando:{ id:'a', valores: rascunho(fichas[0], { cpf:'111', complemento:'Não tem', pagamento:'À vista' }),
      erros:[{ chave:'cpf', msg:'CPF inválido - confira os números.' }, { chave:'tipoSanguineo', msg:'Escolha: Tipo sanguíneo' }] } }, T.renderAdmin);
  add('pretendentes / editando (salvando)', { ...pr, adminEscopo:'curicica', pretendentesDados: comAprovado, pretendenteAberto:'a',
    pretendenteEditando:{ id:'a', valores: rascunho(fichas[0]), erros:[] }, pretendenteSalvando:true }, T.renderAdmin);
  add('pretendentes / editando ficha aprovada', { ...pr, adminEscopo:'curicica', pretendentesDados: comAprovado, pretendenteAberto:'dddd',
    pretendenteEditando:{ id:'dddd', valores: rascunho(comAprovado.find(f => f.id === 'dddd')), erros:[] } }, T.renderAdmin);
  // A pagina da Mesa (mesa.html, 25/11/2026): o desenho mora em telas/mesa.js
  // e recebe o estado da propria pagina, nao o do app.
  const M = await import(url('telas/mesa.js'));
  const mesa = (estado) => (app) => { app.innerHTML = M.htmlMesa({ tela:'cards', escopo:null, contagem:null, contagemErro:false,
    pinVerificando:false, pinErro:null, dados:null, carregando:false, erro:null, aberto:null, confirmar:null, salvando:false,
    roster:null, ...estado }); };
  const daMesa = comAprovado.map(f => f.situacao === 'Aprovado' ? f : { ...f, situacao:'Em análise' });
  const cont = { regional:1, oeste:0, recreio:0, barra:1, curicica:2, taquara:0, gardenia:0 };
  add('mesa / cards (contando)', {}, mesa({}));
  add('mesa / cards (com a contagem)', {}, mesa({ contagem: cont }));
  add('mesa / cards (contagem falhou)', {}, mesa({ contagemErro:true }));
  add('mesa / PIN', {}, mesa({ tela:'pin', escopo:'curicica' }));
  add('mesa / PIN errado', {}, mesa({ tela:'pin', escopo:'curicica', pinErro:'PIN incorreto.' }));
  add('mesa / PIN verificando', {}, mesa({ tela:'pin', escopo:'barra', pinVerificando:true }));
  add('mesa / lista buscando', {}, mesa({ tela:'lista', escopo:'curicica', carregando:true }));
  add('mesa / lista com erro', {}, mesa({ tela:'lista', escopo:'curicica', erro:'Falha de conexao' }));
  add('mesa / lista da divisão (sem os aprovados)', {}, mesa({ tela:'lista', escopo:'curicica', dados: daMesa.filter(f => f.divisao === 'curicica') }));
  add('mesa / lista vazia', {}, mesa({ tela:'lista', escopo:'oeste', dados: [] }));
  add('mesa / lista do Regional (as 7)', {}, mesa({ tela:'lista', escopo:'regional', dados: daMesa }));
  add('mesa / ficha', {}, mesa({ tela:'ficha', escopo:'curicica', dados: daMesa, aberto:'a' }));
  add('mesa / ficha: confirmar aprovar', {}, mesa({ tela:'ficha', escopo:'curicica', dados: daMesa, aberto:'a',
    confirmar:{ tipo:'aprovar', destino:null }, roster:[{ nome:'Lobo a', divisao:'Barra - RJ4' }] }));
  add('mesa / ficha: aprovar do link do Regional (Barra)', {}, mesa({ tela:'ficha', escopo:'regional', dados: daMesa, aberto:'eeeee',
    confirmar:{ tipo:'aprovar', destino:'barra' } }));
  add('mesa / ficha: confirmar desistiu', {}, mesa({ tela:'ficha', escopo:'curicica', dados: daMesa, aberto:'a',
    confirmar:{ tipo:'desistiu', destino:null }, salvando:true }));
}
add('organizador / área Operacional (oeste)', { isAdmin:true, adminEscopo:'oeste', organizadorArea:'operacional' }, T.renderMenuOrganizador);
for (const aba of ['eventos','membros','encerrados','presencas','insights','insights-rodadas','insights-relatorio']) {
  add(`organizador / ${aba}`, { isAdmin:true, adminEscopo:'regional', adminTab:aba }, T.renderAdmin);
}
// As rodadas de mentira sao 01 a 05/09/2026 (ver "rodadas" la em cima).
add('organizador / insights-relatorio (periodo)', { isAdmin:true, adminEscopo:'regional',
  adminTab:'insights-relatorio', insightFiltroDataInicio:'2026-09-02', insightFiltroDataFim:'2026-09-04' }, T.renderAdmin);
add('organizador / insights-relatorio (periodo vazio)', { isAdmin:true, adminEscopo:'regional',
  adminTab:'insights-relatorio', insightFiltroDataInicio:'2026-01-01', insightFiltroDataFim:'2026-01-31' }, T.renderAdmin);
// Campo de data da rodada de Insight - so existe com "Registrar com outra
// data" aberto, por isso nao aparecia em teste nenhum.
add('organizador / insights (outra data)', { isAdmin:true, adminEscopo:'regional',
  adminTab:'insights', insightMostrarDataCustom:true, insightDataEscolhida:'2026-09-21' }, T.renderAdmin);
// Evento sendo editado: o formulario nasce com o que o evento tem (ver
// abrirFormulario em telas/admin-eventos.js), inclusive os quadros da chamada.
const chamadaFalsa = { subtitulo:'', destino:'Bandas Bar - Paraíba do Sul', destinoEndereco:'Av. Mal. Castelo Branco, 395',
  destinoMaps:'https://maps.app.goo.gl/x', roteiro:'',
  pes:[{ nome:'Posto Ipiranga - Cebolão', endereco:'', maps:'https://maps.app.goo.gl/y',
    concentracao:'06:00', briefing:'06:30', saida:'07:00', vias:'Av. Ayrton Senna' },
    { nome:'Casa do Alemão', endereco:'BR-040, km 111', maps:'', concentracao:'08:00', briefing:'', saida:'09:00', vias:'' }] };
add('organizador / editar evento',    { isAdmin:true, adminEscopo:'barra', adminTab:'eventos',
  editingEventId:'e1', newEventSelected:new Set(['m1']), newEventTipo:'Pub',
  newEventForm:{ nome:'Pub do mes', data:'05/09/2026', horario:'20:00', outros:'' },
  newEventChamada:{ ...chamadaFalsa, tipo:'Pub', horario:'20:00h' } }, T.renderAdmin);
// Com uma rodada em ajuste, a aba "Nova rodada" tem que continuar sendo a de
// CRIAR - antes ela era sequestrada pelo painel de ajuste.
add('organizador / nova rodada (com ajuste aberto)', { isAdmin:true, adminEscopo:'regional',
  adminTab:'insights', insightEditandoRodadaId:'r3',
  insightAjusteMembroIds:['m1','m2'],
  insightAjusteInfo:{ m1:{nome:'Costa',divisao:'Barra - RJ4'}, m2:{nome:'Bull',divisao:'Barra - RJ4'} } }, T.renderAdmin);
// Depois de ajustar, a confirmacao tem que aparecer na aba das rodadas - e
// NAO na de criar, que e onde ela era desenhada antes.
add('organizador / rodadas (ajuste salvo)', { isAdmin:true, adminEscopo:'regional',
  adminTab:'insights-rodadas', insightResultado:{ ajuste:true, percentual:80, totalSim:4, totalElegiveis:5 } }, T.renderAdmin);
add('organizador / nova rodada (criada)', { isAdmin:true, adminEscopo:'regional',
  adminTab:'insights', insightResultado:{ ajuste:false, percentual:60, totalSim:3, totalElegiveis:5 } }, T.renderAdmin);
// O evento e1 dos dados falsos tem textoOriginal (nasceu de convocacao
// colada), entao e nele que "Corrigir" e "Ver texto original" aparecem.
add('organizador / encerrados (texto original)', { isAdmin:true, adminEscopo:'barra',
  adminTab:'encerrados', relatorioTextoOriginalExpandido:new Set(['e1']) }, T.renderAdmin);
// Divisao sem Relatorios (Oeste): "Ver texto original" fica, "Corrigir" nao -
// ele leva pra tela de Relatorios, que essa divisao nao acessa. Precisa de um
// evento encerrado proprio, com textoOriginal, que os dados falsos nao tem.
add('organizador / encerrados (sem corrigir)', { isAdmin:true, adminEscopo:'oeste',
  adminTab:'encerrados', relatorioTextoOriginalExpandido:new Set(['eo1']),
  events:[{ id:'eo1', nome:'Pub do Oeste', data:'2026-09-05', horario:'20:00',
    endereco:'Bar X', outros:'', status:'encerrado', criadoEm:'01/09/2026',
    categoria:'oeste', tipo:'Pub', textoOriginal:'CONVOCACAO\n1. Fulano (X)',
    memberIds:['m1'] }] }, T.renderAdmin);
add('organizador / membros (grau VI)', { isAdmin:true, adminEscopo:'barra', adminTab:'membros',
  newMemberGrau:'VI' }, T.renderAdmin);
add('organizador / eventos (barra)',  { isAdmin:true, adminEscopo:'barra', adminTab:'eventos' }, T.renderAdmin);
const peFalso = (nome, extra) => ({ nome, endereco:'', maps:'https://maps.app.goo.gl/x',
  concentracao:'06:00', briefing:'06:30', saida:'07:00', ...extra });
add('criar chamada (divisão, preenchida)', { convocacaoEventoId:'e1',
  convocacaoCampos:{ tipo:'Pub', subtitulo:'Aniversariantes do mês', destino:'Bar do Zé',
    horario:'19:30', pes:[peFalso('Posto Ipiranga - Cebolão')],
    destinoEndereco:'Barra da Tijuca', destinoMaps:'https://maps.app.goo.gl/x', roteiro:'' },
  convocacaoResponsavel:{ nome:'Tedboy', cargo:'Subdiretor Divisão Barra', telefone:'21 90000-0000' } },
  T.renderConvocacao);
add('criar chamada (campos vazios)',  { convocacaoEventoId:'e2', convocacaoCampos:{} }, T.renderConvocacao);
add('criar chamada (regional, 2 P.E.)', { convocacaoEventoId:'e3',
  convocacaoCampos:{ tipo:'Bate e Volta', subtitulo:'Inauguração Divisão Paraíba do Sul',
    destino:'Bandas Bar - Paraíba do Sul', horario:'07:00',
    pes:[peFalso('Posto Ipiranga - Cebolão'),
      peFalso('Integração com Bonde RJ3\nCasa do Alemão', { endereco:'Rodovia Washington Luiz, Km 111' })],
    destinoEndereco:'Av. Mal. Castelo Branco, 395', destinoMaps:'', roteiro:'Seguir pela BR-040.' },
  convocacaoResponsavel:{ nome:'Bull', cargo:'Operacional RJ4', telefone:'21 90000-0000' } },
  T.renderConvocacao);
// O Regional ve o botao de personalizar regras e atencao; aqui, com as regras
// abertas para edicao e a atencao ja personalizada.
add('criar chamada (regional editando regras)', { adminEscopo:'regional', convocacaoEventoId:'e3',
  convocacaoCampos:{ pes:[peFalso('Posto Ipiranga', { vias:'Av. Ayrton Senna' })] },
  convocacaoTextos:{ atencao:'⚠️ ATENÇÃO ⚠️\n\nTexto novo' },
  convocacaoTextoEditando:'regras', convocacaoTextoRascunho:'Prazo: 2 dias antes.' }, T.renderConvocacao);
add('criar chamada (texto salvo)', { adminEscopo:'regional', convocacaoEventoId:'e3', convocacaoCampos:{ pes:[] },
  convocacaoTextoMsg:{ chave:'regras', texto:'✅ Salvo para a RJ4 inteira.' } }, T.renderConvocacao);
add('criar chamada (regional, Lista com nomes)', { adminEscopo:'regional', convocacaoEventoId:'e3',
  convocacaoCampos:{ tipo:'Bate e Volta', pes:[], listaComNomes:true } }, T.renderConvocacao);
add('criar chamada (buscando responsável)', { convocacaoEventoId:'e3', convocacaoCampos:{ pes:[] },
  convocacaoRespEstado:'carregando' }, T.renderConvocacao);
add('criar chamada (responsável não carregou)', { convocacaoEventoId:'e2', convocacaoCampos:{ pes:[] },
  convocacaoRespEstado:'erro', convocacaoRespMsg:'Não consegui salvar: Falha de conexao.' }, T.renderConvocacao);
add('organizador / novo evento',      { isAdmin:true, adminEscopo:'barra', adminTab:'eventos',
  newEventSelected:new Set(['m1']), newEventTipo:'Pub',
  newEventForm:{ nome:'', data:'', horario:'', outros:'' },
  newEventChamada:{ subtitulo:'', destino:'', destinoEndereco:'', destinoMaps:'', roteiro:'',
    pes:[{ nome:'', endereco:'', maps:'', concentracao:'', briefing:'', saida:'', vias:'' }] } }, T.renderAdmin);
// Sem o formulario aberto pelo botao (estado antigo, ou vindo de outra aba):
// desenha vazio em vez de quebrar.
add('organizador / novo evento (sem estado do formulário)', { isAdmin:true, adminEscopo:'regional', adminTab:'eventos',
  newEventSelected:new Set(), newEventTipo:null }, T.renderAdmin);
// Regional criando evento de outra divisao: a escolha "Onde vai ser o evento".
add('organizador / novo evento (regional, destino barra)', { isAdmin:true, adminEscopo:'regional', adminTab:'eventos',
  newEventSelected:new Set(['m1']), newEventTipo:'Pub',
  newEventForm:{ nome:'Pub', data:'', horario:'', outros:'', categoria:'barra' },
  newEventChamada:{ subtitulo:'', destino:'', destinoEndereco:'', destinoMaps:'', roteiro:'', pes:[] } }, T.renderAdmin);
add('organizador / novo evento (regional, destino regional)', { isAdmin:true, adminEscopo:'regional', adminTab:'eventos',
  newEventSelected:new Set(), newEventTipo:null,
  newEventForm:{ nome:'', data:'', horario:'', outros:'', categoria:'regional' },
  newEventChamada:{ subtitulo:'', destino:'', destinoEndereco:'', destinoMaps:'', roteiro:'', pes:[] } }, T.renderAdmin);
add('organizador / novo evento (regional, Evento de Comando)', { isAdmin:true, adminEscopo:'regional', adminTab:'eventos',
  newEventSelected:new Set(), newEventTipo:'Bate e Volta',
  newEventForm:{ nome:'Encontro do Comando', data:'', horario:'', outros:'', categoria:'regional', eventoComando:true },
  newEventChamada:{ subtitulo:'', destino:'', destinoEndereco:'', destinoMaps:'', roteiro:'', pes:[], eventoComando:true } }, T.renderAdmin);
add('organizador / ajustar rodada',   { isAdmin:true, adminEscopo:'regional', adminTab:'insights-rodadas',
  insightEditandoRodadaId:'r1', insightAjusteMembroIds:['m1','m2'],
  insightAjusteInfo:{ m1:{nome:'Costa',divisao:'Barra - RJ4'}, m2:{nome:'Bull',divisao:'Barra - RJ4'} } }, T.renderAdmin);
// A aba "Adicionar" do painel de ajuste: m3 (Almeida) esta elegivel e nao
// esta nesta rodada, entao tem que aparecer como candidato.
add('organizador / ajustar rodada (aba adicionar)', { isAdmin:true, adminEscopo:'regional',
  adminTab:'insights-rodadas', insightEditandoRodadaId:'r3', insightAjusteMostrarAdicionar:true,
  insightAjusteMembroIds:['m1','m2'], insightMarcacoes:{ m1:true, m2:false },
  insightAjusteInfo:{ m1:{nome:'Costa',divisao:'Barra - RJ4'}, m2:{nome:'Bull',divisao:'Barra - RJ4'} } }, T.renderAdmin);
// Ninguem sobrando pra adicionar: os CINCO elegiveis (as tres da Barra mais
// Tigre e Falcao - o Regional nao faz insight) ja estao na rodada.
add('organizador / ajustar rodada (nada a adicionar)', { isAdmin:true, adminEscopo:'regional',
  adminTab:'insights-rodadas', insightEditandoRodadaId:'r3', insightAjusteMostrarAdicionar:true,
  insightAjusteMembroIds:['m1','m2','m3','m4','m5'],
  insightMarcacoes:{ m1:true, m2:false, m3:false, m4:true, m5:false },
  insightAjusteInfo:{ m1:{nome:'Costa',divisao:'Barra - RJ4'}, m2:{nome:'Bull',divisao:'Barra - RJ4'},
    m3:{nome:'Almeida',divisao:'Barra - RJ4'}, m4:{nome:'Tigre',divisao:'Recreio - RJ4'},
    m5:{nome:'Falcao',divisao:'Gardênia - RJ4'} } }, T.renderAdmin);
for (const aba of ['resumo','enviar','Pub','Bate e Volta','Reunião','Ação Social']) {
  add(`relatorios / ${aba}`, { isAdmin:true, adminEscopo:'regional',
    relatorioCategoriaAlvo:'regional', relatorioTab:aba, relatorioFiltroDivisao:'todas' }, T.renderRelatorioShell);
}
// O card "Gerar relatorio" do Resumo manda na pagina inteira (23/11/2026):
// com as datas de julho, os graficos, as listas e o PDF mostram julho.
add('relatorios / resumo com datas no card', { isAdmin:true, adminEscopo:'regional',
  relatorioCategoriaAlvo:'regional', relatorioTab:'resumo', relatorioFiltroDivisao:'todas',
  relatorioGerarInicio:'2026-07-01', relatorioGerarFim:'2026-07-31' }, T.renderRelatorioShell);
add('relatorios / card em 6 meses', { isAdmin:true, adminEscopo:'regional',
  relatorioCategoriaAlvo:'regional', relatorioTab:'resumo', relatorioFiltroDivisao:'todas', relatorioGerarMeses:6 }, T.renderRelatorioShell);
add('relatorios / resumo (so barra)', { isAdmin:true, adminEscopo:'barra',
  relatorioCategoriaAlvo:'barra', relatorioTab:'resumo' }, T.renderRelatorioShell);
// "Ver eventos" do Presença total: no Regional com todas as divisões sai
// agrupado por divisão; numa divisão só, a lista de sempre, sem títulos.
// O período de 12 meses é fixo para o resultado não mudar com o calendário.
add('relatorios / presença total (por divisão)', { isAdmin:true, adminEscopo:'regional',
  relatorioCategoriaAlvo:'regional', relatorioTab:'resumo', relatorioFiltroDivisao:'todas',
  relatorioTipoDetalhe:'total', relatorioGerarMeses:12 }, T.renderRelatorioShell);
add('relatorios / presença total (so barra)', { isAdmin:true, adminEscopo:'barra',
  relatorioCategoriaAlvo:'barra', relatorioTab:'resumo',
  relatorioTipoDetalhe:'total', relatorioGerarMeses:12 }, T.renderRelatorioShell);
// Revisao da convocacao colada - tem o campo de data do evento.
add('relatorios / revisão do colado', { isAdmin:true, adminEscopo:'barra',
  relatorioTab:'enviar', relatorioColarStep:'revisao', relatorioCategoriaAlvo:'barra',
  relatorioParsed:{ avisos:[], evento:{ nome:'Pub de teste', data:'2026-09-21', tipo:'Pub' },
    membrosParsed:[{ nome:'Costa', membroId:'m1', status:'confirmado', sugestoes:[], ignorado:false }] } },
  T.renderRelatorioShell);
// O card 🥫 Doacoes do Resumo (04/11/2026): carregando, com dados (o
// periodo de 12 meses e fixo, pro resultado nao mudar com o calendario), o
// "Ver eventos" e o erro. Numa divisao sem Doacoes o card nao aparece.
const doacoesDoRelatorio = { escopo:'regional', eventos:[
  { id:'b1', nome:'Pub do mes', categoria:'barra', data:'2026-11-05', status:'encerrado', confirmados:['m1','m2','m3'], doacoes:{ m1:1, m2:2 } },
  { id:'r1', nome:'Bonde Regional', categoria:'regional', data:'2026-11-06', status:'encerrado', confirmados:['m1','m6'], doacoes:{ m6:1 } },
  { id:'r2', nome:'Reuniao Regional', categoria:'regional', data:'2026-11-07', status:'encerrado', confirmados:['m6'], doacoes:{} },
] };
const rel = { isAdmin:true, adminEscopo:'regional', relatorioCategoriaAlvo:'regional', relatorioTab:'resumo', relatorioFiltroDivisao:'todas' };
add('relatorios / doações carregando', { ...rel, relatorioDoacoes:null }, T.renderRelatorioShell);
add('relatorios / doações (12 meses)', { ...rel, relatorioDoacoes:doacoesDoRelatorio,
  relatorioGerarMeses:12 }, T.renderRelatorioShell);
add('relatorios / doações ver eventos', { ...rel, relatorioDoacoes:doacoesDoRelatorio, relatorioTipoDetalhe:'doacoes',
  relatorioGerarMeses:12 }, T.renderRelatorioShell);
add('relatorios / doações ver eventos (só barra)', { ...rel, relatorioFiltroDivisao:'barra', relatorioDoacoes:doacoesDoRelatorio,
  relatorioTipoDetalhe:'doacoes', relatorioGerarMeses:12 }, T.renderRelatorioShell);
add('relatorios / doações erro', { ...rel, relatorioDoacoesErro:'A conexao demorou demais' }, T.renderRelatorioShell);
add('relatorios / sem doações (oeste)', { ...rel, relatorioFiltroDivisao:'oeste', relatorioDoacoes:doacoesDoRelatorio }, T.renderRelatorioShell);
add('relatorios / ficha do membro',   { isAdmin:true, adminEscopo:'regional',
  relatorioTab:'resumo', relatorioMembroFichaId:'m1' }, T.renderRelatorioShell);
add('relatorios / detalhe por tipo',  { isAdmin:true, adminEscopo:'regional',
  relatorioTab:'resumo', relatorioTipoDetalhe:'Pub' }, T.renderRelatorioShell);
// Relatorio individual. Os dados imitam a resposta do Code.gs
// (relatorioIndividual): Costa foi convocado pra Pub e Reuniao da Barra e
// pra um evento do Regional, nunca pra Bate e Volta - esse bloco nao pode
// aparecer.
const relInd = {
  ok: true,
  membro: { id:'m1', nome:'Costa', grau:'VI', cargo:'Diretor', divisao:'Barra - RJ4', funcoes:['sargento_armas'] },
  eventos: [
    { id:'e1', nome:'Pub do mes', data:'2026-07-05', tipo:'Pub', categoria:'barra', status:'confirmado' },
    { id:'e4', nome:'Acao Social', data:'2026-07-10', tipo:'Ação Social', categoria:'barra', status:'familia' },
    { id:'e7', nome:'Pub de agosto', data:'2026-08-05', tipo:'Pub', categoria:'barra', status:'infracional' },
    { id:'e3', nome:'Reuniao Regional', data:'2026-08-20', tipo:'Reunião', categoria:'regional', status:'confirmado' },
  ],
  insight: { elegivel:true, rodadas:[
    { id:'r1', data:'2026-07-02', fez:true }, { id:'r2', data:'2026-07-09', fez:false },
    { id:'r3', data:'2026-08-02', fez:true },
  ] },
};
const org = { isAdmin:true, view:'relatorio-individual' };
add('relatório individual / lista (barra)',     { ...org, adminEscopo:'barra' }, T.renderRelatorioIndividual);
add('relatório individual / lista (regional)',  { ...org, adminEscopo:'regional',
  relIndDivisoesAbertas:new Set(['barra']) }, T.renderRelatorioIndividual);
add('relatório individual / divisão sem ninguém', { ...org, adminEscopo:'taquara' }, T.renderRelatorioIndividual);
add('relatório individual / carregando',        { ...org, adminEscopo:'barra', relIndMembroId:'m1',
  relIndCarregando:true }, T.renderRelatorioIndividual);
add('relatório individual / erro',              { ...org, adminEscopo:'barra', relIndMembroId:'m1',
  relIndErro:'A conexao demorou demais' }, T.renderRelatorioIndividual);
add('relatório individual / completo',          { ...org, adminEscopo:'barra', relIndMembroId:'m1',
  relIndDados:relInd }, T.renderRelatorioIndividual);
// Com a data de ingresso: a carteirinha mostra desde quando e o tempo de
// clube (que anda com o relogio - muda de um mes pro outro, e esta certo).
add('relatório individual / com ingresso',      { ...org, adminEscopo:'barra', relIndMembroId:'m1',
  relIndDados:{ ...relInd, membro:{ ...relInd.membro, entrada:'2019-03-12' } } }, T.renderRelatorioIndividual);
add('relatório individual / só agosto',         { ...org, adminEscopo:'barra', relIndMembroId:'m1',
  relIndDados:relInd, relIndFiltroInicio:'2026-08-01', relIndFiltroFim:'2026-08-31' }, T.renderRelatorioIndividual);
add('relatório individual / nada no período',   { ...org, adminEscopo:'barra', relIndMembroId:'m1',
  relIndDados:{ ...relInd, insight:{ elegivel:false, rodadas:[] } },
  relIndFiltroInicio:'2026-01-01', relIndFiltroFim:'2026-01-31' }, T.renderRelatorioIndividual);
add('relatório individual / do Regional',       { ...org, adminEscopo:'regional', relIndMembroId:'m6',
  relIndDados:{ ok:true, membro:{ id:'m6', nome:'Chefe', grau:'X', divisao:'Regional RJ4', funcoes:[] },
    eventos:[relInd.eventos[3]], insight:{ elegivel:false, rodadas:[] } } }, T.renderRelatorioIndividual);
add('relatório individual / copiado',           { ...org, adminEscopo:'barra', relIndMembroId:'m1',
  relIndDados:relInd, relIndCopiado:true }, T.renderRelatorioIndividual);
// Exportar varios em PDF.
add('relatório individual / seleção (barra)',   { ...org, adminEscopo:'barra', relIndSelecionando:true,
  relIndMarcados:new Set(['m1']) }, T.renderRelatorioIndividual);
add('relatório individual / seleção (regional)', { ...org, adminEscopo:'regional', relIndSelecionando:true,
  relIndDivisoesAbertas:new Set(['barra']), relIndMarcados:new Set(['m1', 'm6']) }, T.renderRelatorioIndividual);
add('relatório individual / seleção vazia',     { ...org, adminEscopo:'barra', relIndSelecionando:true }, T.renderRelatorioIndividual);
add('relatório individual / montando vários',   { ...org, adminEscopo:'barra', relIndSelecionando:true,
  relIndMarcados:new Set(['m1']), relIndVariosCarregando:true }, T.renderRelatorioIndividual);
add('relatório individual / erro em vários',    { ...org, adminEscopo:'barra', relIndSelecionando:true,
  relIndMarcados:new Set(['m1']), relIndVariosErro:'Acao desconhecida: relatorioIndividualVarios' }, T.renderRelatorioIndividual);
add('relatório individual / folha de vários',   { ...org, adminEscopo:'regional', relIndSelecionando:true,
  relIndMarcados:new Set(['m1', 'm6', 'sumiu']),
  relIndVarios:[relInd, { ok:true, membro:{ id:'m6', nome:'Chefe', grau:'X', divisao:'Regional RJ4', funcoes:[] },
    eventos:[relInd.eventos[3]], insight:{ elegivel:false, rodadas:[] } }] }, T.renderRelatorioIndividual);
add('relatório individual / folha vazia',       { ...org, adminEscopo:'barra', relIndSelecionando:true,
  relIndMarcados:new Set(['sumiu']), relIndVarios:[] }, T.renderRelatorioIndividual);

// Doacoes e Caixinha (so na Barra). Os dados imitam o que o Code.gs devolve
// (lerDoacoes / lerCaixinha). Periodo "desde sempre" (0) nos ranks, pra
// saida nao depender do dia em que o teste roda.
const doacoesFalsas = { eventos: [
  { id:'e1', nome:'Pub do mes', data:'2026-09-05', tipo:'Pub', status:'encerrado',
    convocados:['m1','m2','m3'], confirmados:['m1','m3'], doacoes:{ m1:1, m3:2 } },
  { id:'e2', nome:'Bate e Volta Serra', data:'2026-09-12', tipo:'Bate e Volta', status:'ativo',
    convocados:['m1','m2','m3'], confirmados:['m2'], doacoes:{} },
  { id:'e4', nome:'Acao Social', data:'2026-07-10', tipo:'Ação Social', status:'encerrado',
    convocados:['m1','m2'], confirmados:['m1','m2'], doacoes:{ m1:1 } },
], nomes:{ m1:'Costa', m3:'Almeida' },
  estoque:{
    itens:[{ id:'alimentos-barra', nome:'Alimentos (dos eventos)', medida:'kg', automatico:true, saldo:23.5 },
      { id:'it1', nome:'Cobertor', medida:'un', saldo:12 }, { id:'it2', nome:'Sapato', medida:'par', saldo:6 }, { id:'it3', nome:'Blusa', medida:'un', saldo:0 }],
    movimentos:[
      { id:'v6', data:'2026-10-05', tipo:'saida', itemId:'alimentos-barra', item:'Alimentos (dos eventos)', medida:'kg', quantidade:1.5, origem:'', destino:'familia', descricao:'', eventoId:'', anulado:false },
      { id:'v5', data:'2026-10-04', tipo:'saida', itemId:'it1', item:'Cobertor', medida:'un', quantidade:3, origem:'', destino:'instituicao', descricao:'Abrigo São José', eventoId:'', anulado:true },
      { id:'v4', data:'2026-10-02', tipo:'correcao', itemId:'alimentos-barra', item:'Alimentos (dos eventos)', medida:'kg', quantidade:-1, origem:'evento', destino:'', descricao:'Correção · Pub', eventoId:'e1', anulado:false },
      { id:'v3', data:'2026-09-20', tipo:'entrada', itemId:'alimentos-barra', item:'Alimentos (dos eventos)', medida:'kg', quantidade:6, origem:'avulsa', destino:'', descricao:'família do Costa', eventoId:'', anulado:false },
      { id:'v2', data:'2026-09-12', tipo:'entrada', itemId:'alimentos-barra', item:'Alimentos (dos eventos)', medida:'kg', quantidade:20, origem:'evento', destino:'', descricao:'Pub', eventoId:'e1', anulado:false },
      { id:'v1', data:'2026-09-01', tipo:'entrada', itemId:'it1', item:'Cobertor', medida:'un', quantidade:12, origem:'avulsa', destino:'', descricao:'', eventoId:'', anulado:false },
      { id:'v0', data:'2026-09-01', tipo:'entrada', itemId:'it2', item:'Sapato', medida:'par', quantidade:6, origem:'avulsa', destino:'', descricao:'', eventoId:'', anulado:false },
    ] } };
const caixinhaFalsa = { meses: [
  { mes:'2026-10', membros:[{ id:'m1', nome:'Costa', pagou:true, valor:30 }, { id:'m2', nome:'Bull', pagou:false, valor:0 }, { id:'m3', nome:'Almeida', pagou:true, valor:35.5 }] },
  // m9 saiu do clube: aparece pelo nome gravado no mes.
  { mes:'2026-09', membros:[{ id:'m1', nome:'Costa', pagou:true, valor:30 }, { id:'m2', nome:'Bull', pagou:false, valor:0 }, { id:'m9', nome:'Antigo', pagou:false, valor:0 }] },
  // Antes do saldo inicial: fica de fora da conta do caixa.
  { mes:'2026-07', membros:[{ id:'m1', nome:'Costa', pagou:true, valor:30 }] },
],
  saldoInicial:{ mes:'2026-08', valor:175 },
  lancamentos:[
    { id:'l1', tipo:'saida', data:'2026-10-05', categoria:'Kit Churrasco / lanches', descricao:'Carne do pub', valor:120.5 },
    { id:'l2', tipo:'entrada', data:'2026-09-15', categoria:'Outras entradas', descricao:'Rifa', valor:50 },
    { id:'l3', tipo:'saida', data:'2026-09-10', categoria:'Material gráfico', descricao:'', valor:20 },
  ] };
const caixaVazio = { meses:[], saldoInicial:null, lancamentos:[] };
const dc = { isAdmin:true, adminEscopo:'barra', doacoesDados:doacoesFalsas, doacoesDadosEscopo:'barra',
  caixinhaDados:caixinhaFalsa, caixinhaDadosEscopo:'barra', doacoesPeriodo:0, caixinhaPeriodo:0 };
add('doações / por evento',            { ...dc, adminTab:'doacoes' }, T.renderAdmin);
add('doações / por evento (salvo)',    { ...dc, adminTab:'doacoes', doacoesMsg:{ ok:true, texto:'✅ Pub do mes: 2 integrantes levaram 3 kg.' } }, T.renderAdmin);
add('doações / marcando um evento',    { ...dc, adminTab:'doacoes', doacoesEventoId:'e1', doacoesMarcacoes:{ m1:1, m3:2 } }, T.renderAdmin);
add('doações / marcando com doações de fora', { ...dc, adminTab:'doacoes', doacoesEventoId:'e1', doacoesMarcacoes:{ m1:1 },
  doacoesExternas:[{ descricao:'Agasalho', quantidade:'10', medida:'' }, { descricao:'Arroz', quantidade:'5,5', medida:'' }, { descricao:'', quantidade:'', medida:'' }] }, T.renderAdmin);
add('doações / marcando sem doações de fora', { ...dc, adminTab:'doacoes', doacoesEventoId:'e1', doacoesMarcacoes:{},
  doacoesExternas:[{ descricao:'', quantidade:'', medida:'' }] }, T.renderAdmin);
add('doações / marcando (erro ao salvar)', { ...dc, adminTab:'doacoes', doacoesEventoId:'e2', doacoesMarcacoes:{},
  doacoesMsg:{ ok:false, texto:'Não consegui salvar: Falha de conexao.' } }, T.renderAdmin);
add('doações / rank',                  { ...dc, adminTab:'doacoes-rank' }, T.renderAdmin);
add('doações / rank sem nada',         { ...dc, adminTab:'doacoes-rank', doacoesDados:{ eventos:[], nomes:{} } }, T.renderAdmin);
add('doações / sem eventos',           { ...dc, adminTab:'doacoes', doacoesDados:{ eventos:[], nomes:{} } }, T.renderAdmin);
add('doações / carregando',            { ...dc, adminTab:'doacoes', doacoesDados:null }, T.renderAdmin);
// Dados de outra divisao na memoria: nao podem aparecer dentro da Barra.
add('doações / dados de outra divisão', { ...dc, adminTab:'doacoes', doacoesDadosEscopo:'oeste' }, T.renderAdmin);
add('doações / erro',                  { ...dc, adminTab:'doacoes', doacoesErro:'A conexao demorou demais' }, T.renderAdmin);
// O Regional (desde 04/11/2026): os eventos dele, e a lista em blocos por divisao.
const doacoesRegional = { eventos: [
  { id:'r1', nome:'Bonde Regional', data:'2026-11-08', tipo:'Bate e Volta', status:'ativo',
    convocados:['m1','m2','m4','m5','m6'], confirmados:['m2','m6'], doacoes:{ m2:1 }, externas:[] },
], nomes:{ m2:'Bull' }, estoque:{ itens:[{ id:'alimentos-regional', nome:'Alimentos (dos eventos)', medida:'kg', automatico:true, saldo:1 }], movimentos:[] } };
// Encerrado, e um sem nenhuma marcacao (fica de fora da conta).
const doacoesRegionalEncerrado = { ...doacoesRegional, eventos: [
  { ...doacoesRegional.eventos[0], status:'encerrado', confirmados:['m1','m2','m6'] },
  { id:'r2', nome:'Reuniao Regional', data:'2026-11-06', tipo:'Reunião', status:'encerrado', convocados:['m1','m6'], confirmados:['m1'], doacoes:{}, externas:[] },
] };
const dr = { ...dc, adminEscopo:'regional', doacoesDados:doacoesRegional, doacoesDadosEscopo:'regional' };
add('doações regional / por evento',      { ...dr, adminTab:'doacoes' }, T.renderAdmin);
add('doações regional / marcando (blocos)', { ...dr, adminTab:'doacoes', doacoesEventoId:'r1', doacoesMarcacoes:{ m2:1, m4:2 } }, T.renderAdmin);
add('doações regional / marcando (Barra aberta)', { ...dr, adminTab:'doacoes', doacoesEventoId:'r1', doacoesMarcacoes:{ m2:1 }, expandedDivisoes:new Set(['Barra - RJ4']) }, T.renderAdmin);
// A lista colada de quem doou: o texto na caixa, a conferencia (m3 e da
// Barra mas nao foi convocado; um nome nao bateu) e, depois de marcar, o
// bloco "Fora da convocacao" - no Regional e numa divisao.
add('doações regional / lista colada (texto)', { ...dr, adminTab:'doacoes', doacoesEventoId:'r1', doacoesMarcacoes:{},
  doacoesListaTexto:'Barra\nCosta ✅\nAlmeida ✅' }, T.renderAdmin);
add('doações regional / lista colada (conferir)', { ...dr, adminTab:'doacoes', doacoesEventoId:'r1', doacoesMarcacoes:{},
  doacoesListaLida:{ achados:['m1','m3'], naoAchados:[{ texto:'Bul ✅', divisao:'Barra - RJ4', sugestoes:['m2'] }, { texto:'Zebedeu', divisao:null, sugestoes:[] }] } }, T.renderAdmin);
add('doações regional / fora da convocação', { ...dr, adminTab:'doacoes', doacoesEventoId:'r1', doacoesMarcacoes:{ m1:1, m3:1 } }, T.renderAdmin);
add('doações / fora da convocação (barra)', { ...dc, adminTab:'doacoes', doacoesEventoId:'e4', doacoesMarcacoes:{ m1:1, m3:1 } }, T.renderAdmin);
add('doações regional / sem eventos',     { ...dr, adminTab:'doacoes', doacoesDados:{ ...doacoesRegional, eventos:[] } }, T.renderAdmin);
add('doações regional / rank (por divisão)', { ...dr, adminTab:'doacoes-rank', doacoesDados:doacoesRegionalEncerrado }, T.renderAdmin);
add('doações regional / rank (divisão aberta)', { ...dr, adminTab:'doacoes-rank', doacoesDados:doacoesRegionalEncerrado, doacoesDivisaoAberta:'Barra - RJ4' }, T.renderAdmin);
add('doações regional / rank sem nada',   { ...dr, adminTab:'doacoes-rank', doacoesDados:{ ...doacoesRegional, eventos:[] } }, T.renderAdmin);
add('doações regional / estoque',         { ...dr, adminTab:'doacoes-estoque' }, T.renderAdmin);
add('estoque / painel (alimentos)',      { ...dc, adminTab:'doacoes-estoque' }, T.renderAdmin);
add('estoque / painel de outro item',    { ...dc, adminTab:'doacoes-estoque', estoqueItemId:'it1' }, T.renderAdmin);
add('estoque / confirmando anular',      { ...dc, adminTab:'doacoes-estoque', estoqueItemId:'it1', estoqueAnularId:'v1' }, T.renderAdmin);
add('estoque / alimentos em 0 kg',       { ...dc, adminTab:'doacoes-estoque',
  doacoesDados:{ eventos:[], nomes:{}, estoque:{ itens:[{ id:'alimentos-barra', nome:'Alimentos (dos eventos)', medida:'kg', automatico:true, saldo:0 }], movimentos:[] } } }, T.renderAdmin);
add('estoque / lançando entrada',        { ...dc, adminTab:'doacoes-estoque', estoqueForm:{ tipo:'entrada', itemId:'it1', itemNome:'', medida:'un',
  medidaManual:false, quantidade:'4', data:'18/10/2026', destino:'', descricao:'' } }, T.renderAdmin);
add('estoque / entrada de item novo',    { ...dc, adminTab:'doacoes-estoque', estoqueForm:{ tipo:'entrada', itemId:'novo', itemNome:'Arroz', medida:'kg',
  medidaManual:false, quantidade:'2,5', data:'', destino:'', descricao:'' } }, T.renderAdmin);
add('estoque / lançando saída',          { ...dc, adminTab:'doacoes-estoque', estoqueForm:{ tipo:'saida', itemId:'alimentos-barra', itemNome:'', medida:'un',
  medidaManual:false, quantidade:'3', data:'18/10/2026', destino:'outro', descricao:'' }, estoqueMsg:{ ok:false, texto:'Escreva pra onde foi.' } }, T.renderAdmin);
add('estoque / relatório (tudo)',        { ...dc, adminTab:'doacoes-estoque', estoqueRelatorio:true, estoquePeriodo:0 }, T.renderAdmin);
add('estoque / relatório de um mês',     { ...dc, adminTab:'doacoes-estoque', estoqueRelatorio:true, estoquePeriodo:'2026-10' }, T.renderAdmin);
add('estoque / relatório de mês a mês',  { ...dc, adminTab:'doacoes-estoque', estoqueRelatorio:true, estoquePeriodo:{ de:'2026-09', ate:'2026-10' }, estoqueItemId:'it1' }, T.renderAdmin);
// O Regional: das Doacoes so o estoque (sem as abas Por evento e Rank, e a
// aba "doacoes" tambem cai no estoque); a Caixinha vem das divisoes.
const rg = { isAdmin:true, adminEscopo:'regional', doacoesDadosEscopo:'regional', caixinhaDadosEscopo:'regional',
  doacoesDados:{ eventos:[], nomes:{}, estoque:{ itens:[{ id:'r1', nome:'Arroz', medida:'kg', saldo:40 }, { id:'r2', nome:'Cobertor', medida:'un', saldo:12 }],
    movimentos:[{ id:'rv1', data:'2026-10-01', tipo:'entrada', itemId:'r1', item:'Arroz', medida:'kg', quantidade:40, origem:'avulsa', destino:'', descricao:'', eventoId:'', anulado:false },
      { id:'rv2', data:'2026-10-01', tipo:'entrada', itemId:'r2', item:'Cobertor', medida:'un', quantidade:12, origem:'avulsa', destino:'', descricao:'', eventoId:'', anulado:false }] } },
  caixinhaDados:{ meses:[{ mes:'2026-10', membros:[
    { id:'oeste', nome:'Oeste - RJ4', pagou:true, valor:90 }, { id:'barra', nome:'Barra - RJ4', pagou:true, valor:70 },
    { id:'recreio', nome:'Recreio - RJ4', pagou:false, valor:0 }] }],
    saldoInicial:{ mes:'2026-09', data:'2026-09-30', valor:500 }, lancamentos:[] }, caixinhaPeriodo:0 };
add('regional / doações (só estoque)',   { ...rg, adminTab:'doacoes-estoque' }, T.renderAdmin);
add('regional / doações pela aba antiga', { ...rg, adminTab:'doacoes' }, T.renderAdmin);
add('regional / caixinha mês a mês',     { ...rg, adminTab:'caixinha' }, T.renderAdmin);
add('regional / caixinha mês das divisões', { ...rg, adminTab:'caixinha', caixinhaMes:'2026-10',
  caixinhaMembroIds:['oeste','barra','recreio'], caixinhaValores:{ oeste:90, barra:70 } }, T.renderAdmin);
add('regional / caixinha mês novo',      { ...rg, adminTab:'caixinha', caixinhaMes:'2026-11',
  caixinhaMembroIds:['oeste','recreio','barra','curicica','taquara','gardenia'] }, T.renderAdmin);
add('regional / caixinha rank',          { ...rg, adminTab:'caixinha-rank' }, T.renderAdmin);
add('regional / caixinha controle',      { ...rg, adminTab:'caixinha-financeiro' }, T.renderAdmin);
add('regional / caixinha relatório',     { ...rg, adminTab:'caixinha-financeiro', caixinhaFinRelatorio:true, caixinhaFinPeriodo:'2026-10' }, T.renderAdmin);
add('estoque / vazio (regional sem nada)', { ...dc, adminEscopo:'regional', doacoesDadosEscopo:'regional', adminTab:'doacoes-estoque',
  doacoesDados:{ eventos:[], nomes:{}, estoque:{ itens:[], movimentos:[] } } }, T.renderAdmin);
add('estoque / saída sem item com saldo', { ...dc, adminTab:'doacoes-estoque', estoqueForm:{ tipo:'saida', itemId:'', itemNome:'', medida:'un',
  medidaManual:false, quantidade:'', data:'', destino:'', descricao:'' },
  doacoesDados:{ eventos:[], nomes:{}, estoque:{ itens:[{ id:'alimentos-barra', nome:'Alimentos (dos eventos)', medida:'kg', automatico:true, saldo:0 }], movimentos:[] } } }, T.renderAdmin);
add('estoque / lançando (salvando)',     { ...dc, adminTab:'doacoes-estoque', estoqueSalvando:true, estoqueForm:{ tipo:'entrada', itemId:'it1', itemNome:'', medida:'un',
  medidaManual:false, quantidade:'1', data:'', destino:'', descricao:'' } }, T.renderAdmin);
add('estoque / sem estoque na resposta', { ...dc, adminTab:'doacoes-estoque', doacoesDados:{ eventos:[], nomes:{} } }, T.renderAdmin);
add('caixinha / mês a mês',            { ...dc, adminTab:'caixinha' }, T.renderAdmin);
add('caixinha / corrigindo mês lançado', { ...dc, adminTab:'caixinha', caixinhaMes:'2026-09',
  caixinhaMembroIds:['m1','m2','m9'], caixinhaValores:{ m1:30 }, caixinhaInfo:{ m9:{ nome:'Antigo' } } }, T.renderAdmin);
add('caixinha / valor diferente e valor errado', { ...dc, adminTab:'caixinha', caixinhaMes:'2026-10',
  caixinhaMembroIds:['m1','m2','m3'], caixinhaValores:{ m1:30, m2:35.5, m3:null }, caixinhaValoresTexto:{ m2:'35,5', m3:'3o' },
  caixinhaMsg:{ ok:false, texto:'O valor de Almeida não está certo. Escreva só o número, como 30 ou 35,50.' } }, T.renderAdmin);
add('caixinha / mês novo',             { ...dc, adminTab:'caixinha', caixinhaMes:'2026-11', caixinhaMembroIds:['m1','m2','m3'] }, T.renderAdmin);
add('caixinha / adicionar ao mês',     { ...dc, adminTab:'caixinha', caixinhaMes:'2026-09', caixinhaMostrarAdicionar:true,
  caixinhaMembroIds:['m1','m2'], caixinhaValores:{ m1:30 } }, T.renderAdmin);
add('caixinha / confirmar exclusão',   { ...dc, adminTab:'caixinha', caixinhaMes:'2026-10', caixinhaConfirmarRemover:true,
  caixinhaMembroIds:['m1','m2','m3'], caixinhaValores:{ m1:30, m3:35.5 } }, T.renderAdmin);
add('caixinha / mês sem ninguém',      { ...dc, adminTab:'caixinha', caixinhaMes:'2026-11', caixinhaMembroIds:[],
  caixinhaMsg:{ ok:false, texto:'O mês precisa ter pelo menos 1 integrante na lista.' } }, T.renderAdmin);
add('caixinha / rank',                 { ...dc, adminTab:'caixinha-rank' }, T.renderAdmin);
add('caixinha / rank sem meses',       { ...dc, adminTab:'caixinha-rank', caixinhaDados:{ meses:[] } }, T.renderAdmin);
add('caixinha / sem meses lançados',   { ...dc, adminTab:'caixinha', caixinhaDados:{ meses:[] } }, T.renderAdmin);
add('caixinha / erro',                 { ...dc, adminTab:'caixinha', caixinhaErro:'Sem permissao para os dados desta divisao' }, T.renderAdmin);
const fin = { ...dc, adminTab:'caixinha-financeiro' };
add('caixinha / controle financeiro',         fin, T.renderAdmin);
add('caixinha / controle vazio, sem saldo inicial', { ...fin, caixinhaDados:caixaVazio }, T.renderAdmin);
add('caixinha / controle no vermelho',        { ...fin, caixinhaDados:{ ...caixaVazio,
  lancamentos:[{ id:'x', tipo:'saida', data:'2026-10-01', categoria:'Outros', descricao:'', valor:80 }] } }, T.renderAdmin);
add('caixinha / controle carregando',         { ...fin, caixinhaDados:null }, T.renderAdmin);
add('caixinha / lançar saída',                { ...fin, caixinhaFinForm:{ tipo:'saida', data:'', categoria:'Material gráfico', descricao:'Adesivo novo', valor:'45' } }, T.renderAdmin);
add('caixinha / lançar entrada',              { ...fin, caixinhaFinForm:{ tipo:'entrada', data:'15/10/2026', categoria:'', descricao:'', valor:'' } }, T.renderAdmin);
add('caixinha / corrigir saída (excluir)',    { ...fin, caixinhaFinForm:{ tipo:'saida', id:'l1', data:'05/10/2026',
  categoria:'Kit Churrasco / lanches', descricao:'Carne do pub', valor:'120,5' }, caixinhaFinConfirmarRemover:'l1' }, T.renderAdmin);
add('caixinha / lançamento com erro',         { ...fin, caixinhaFinForm:{ tipo:'saida', data:'', categoria:'', descricao:'', valor:'10' },
  caixinhaFinMsg:{ ok:false, texto:'Escolha a categoria da saída.' } }, T.renderAdmin);
add('caixinha / corrigir saldo inicial',      { ...fin, caixinhaFinForm:{ tipo:'saldoInicial', valor:'175', pinRegional:'' } }, T.renderAdmin);
add('caixinha / corrigir saldo (PIN errado)',  { ...fin, caixinhaFinForm:{ tipo:'saldoInicial', valor:'175', pinRegional:'1234' },
  caixinhaFinMsg:{ ok:false, texto:'Não consegui salvar: O saldo inicial ja foi definido e esta travado. So o PIN do Regional corrige.' } }, T.renderAdmin);
add('caixinha / definindo o saldo inicial',   { ...fin, caixinhaDados:caixaVazio, caixinhaFinSaldoTexto:'175,5' }, T.renderAdmin);
add('caixinha / confirmando o saldo inicial', { ...fin, caixinhaDados:caixaVazio, caixinhaFinSaldoTexto:'175,5', caixinhaFinConfirmarSaldo:true }, T.renderAdmin);
add('caixinha / saldo inicial em branco',     { ...fin, caixinhaDados:caixaVazio, caixinhaFinMsg:{ ok:false, texto:'Escreva quanto tem na caixinha (pode ser 0).' } }, T.renderAdmin);
add('caixinha / saldo travado (com o dia)',   { ...fin, caixinhaDados:{ ...caixinhaFalsa, saldoInicial:{ mes:'2026-09', data:'2026-09-15', valor:175 } } }, T.renderAdmin);
add('caixinha / relatório de controle (tudo)', { ...fin, caixinhaFinRelatorio:true, caixinhaFinPeriodo:0 }, T.renderAdmin);
add('caixinha / relatório de um mês',         { ...fin, caixinhaFinRelatorio:true, caixinhaFinPeriodo:'2026-10' }, T.renderAdmin);
add('caixinha / relatório antes do saldo inicial', { ...fin, caixinhaFinRelatorio:true, caixinhaFinPeriodo:'2026-07' }, T.renderAdmin);
add('caixinha / relatório de um mês a outro', { ...fin, caixinhaFinRelatorio:true, caixinhaFinPeriodo:{ de:'2026-08', ate:'2026-10' } }, T.renderAdmin);
add('caixinha / relatório de mês a mês invertido', { ...fin, caixinhaFinRelatorio:true, caixinhaFinPeriodo:{ de:'2026-10', ate:'2026-09' } }, T.renderAdmin);
add('caixinha / relatório de caixa vazio',    { ...fin, caixinhaDados:caixaVazio, caixinhaFinRelatorio:true, caixinhaFinPeriodo:6 }, T.renderAdmin);

// Entrada/Saida. No cadastro, Bull (m2) esta afastado; o painel de
// movimentacao abre na linha do Costa (m1). Os movimentos tem data fixa e o
// periodo e "desde sempre" (0), pra saida nao mudar com o calendario.
const rosterComAfastado = membros.map(m => m.id === 'm2' ? { ...m, situacao:'afastado', situacaoDesde:'2026-09-01' } : m);
const movimentosFalsos = [
  { id:'v1', data:'2026-10-01', divisao:'barra', membroId:'m3', nome:'Almeida', grau:'V', tipo:'entrada', motivo:'' },
  { id:'v2', data:'2026-09-01', divisao:'barra', membroId:'m2', nome:'Bull', grau:'VIII', tipo:'afastamento', motivo:'Trabalho fora do estado' },
  { id:'v3', data:'2026-08-15', divisao:'barra', membroId:'mx', nome:'Antigo', grau:'X', tipo:'desligamento', motivo:'' },
  { id:'v4', data:'2026-08-10', divisao:'recreio', membroId:'m4', nome:'Tigre', grau:'III', tipo:'entrada', motivo:'' },
];
add('membros / cadastro com afastado',   { isAdmin:true, adminEscopo:'barra', adminTab:'membros', roster:rosterComAfastado }, T.renderAdmin);
add('membros / afastando (painel)',      { isAdmin:true, adminEscopo:'barra', adminTab:'membros', movMembroId:'m1', movTipo:'afastamento' }, T.renderAdmin);
add('membros / retorno (painel)',        { isAdmin:true, adminEscopo:'barra', adminTab:'membros', roster:rosterComAfastado,
  movMembroId:'m2', movTipo:'retorno', movData:'18/10/2026' }, T.renderAdmin);
add('membros / com datas de ingresso',   { isAdmin:true, adminEscopo:'barra', adminTab:'membros',
  roster:membros.map((m, i) => i % 2 ? m : { ...m, entrada:'2019-03-12' }) }, T.renderAdmin);
add('membros / preenchendo datas',       { isAdmin:true, adminEscopo:'barra', adminTab:'membros',
  preencherEntradasIds:['m1', 'm3'], entradasRascunho:{ m1:'12/03/2019' } }, T.renderAdmin);
add('membros / datas com erro',          { isAdmin:true, adminEscopo:'barra', adminTab:'membros', preencherEntradasIds:['m1'],
  entradasRascunho:{ m1:'31/02/2019' }, entradasMsg:{ ok:false, texto:'A data de Costa ("31/02/2019") não é uma data válida - escreva como 12/03/2019.' } }, T.renderAdmin);
add('membros / editando com ingresso',   { isAdmin:true, adminEscopo:'barra', adminTab:'membros', editingMemberId:'m1',
  newMemberNome:'Costa', newMemberEntrada:'12/03/2019' }, T.renderAdmin);
// O grau V e o Regional (06/11/2026): o Editar avisa antes de mudar de lugar.
add('membros / subindo pro grau V',      { isAdmin:true, adminEscopo:'barra', adminTab:'membros', editingMemberId:'m1',
  newMemberNome:'Costa', newMemberGrau:'V', newMemberCargo:'Social Regional' }, T.renderAdmin);
add('membros / subir pro V recusado',    { isAdmin:true, adminEscopo:'barra', adminTab:'membros', editingMemberId:'m1',
  newMemberNome:'Costa', newMemberGrau:'V', nivelErro:'Não consegui salvar: Só o Regional sobe um irmão pro grau V.' }, T.renderAdmin);
add('membros / saindo do grau V',        { isAdmin:true, adminEscopo:'regional', adminTab:'membros', editingMemberId:'m6',
  roster:membros.map(m => m.id === 'm6' ? { ...m, grau:'V' } : m), newMemberNome:'Chefe', newMemberGrau:'VI', newMemberDestino:'oeste' }, T.renderAdmin);
add('membros / novo grau V numa divisão', { isAdmin:true, adminEscopo:'barra', adminTab:'membros', newMemberGrau:'V' }, T.renderAdmin);
add('membros / confirmando remover',     { isAdmin:true, adminEscopo:'barra', adminTab:'membros', removerMembroId:'m1' }, T.renderAdmin);
add('membros / desligando (com erro)',   { isAdmin:true, adminEscopo:'barra', adminTab:'membros', movMembroId:'m3', movTipo:'desligamento',
  movMotivo:'Pediu pra sair', movErro:'Não consegui registrar: Falha de conexao.' }, T.renderAdmin);
add('membros / transferindo na RJ4',    { isAdmin:true, adminEscopo:'barra', adminTab:'membros', movMembroId:'m1', movTipo:'transferencia',
  movDestino:'oeste', movMotivo:'Mudou de bairro' }, T.renderAdmin);
add('membros / transferindo pra fora',   { isAdmin:true, adminEscopo:'barra', adminTab:'membros', movMembroId:'m1', movTipo:'transferencia',
  movForaDaRJ4:true, movRegionalDestino:'RJ2', movDivisaoDestino:'', movErro:'Escreva a divisão de destino.' }, T.renderAdmin);
add('membros / grau a confirmar',        { isAdmin:true, adminEscopo:'barra', adminTab:'membros',
  roster:membros.map(m => m.id === 'm1' ? { ...m, cargo:'', grauPendente:true } : m) }, T.renderAdmin);
add('membros / confirmando grau',        { isAdmin:true, adminEscopo:'barra', adminTab:'membros',
  roster:membros.map(m => m.id === 'm1' ? { ...m, cargo:'', grauPendente:true } : m), grauMembroId:'m1', grauEscolhido:'VI', cargoEscolhido:'Social' }, T.renderAdmin);
const comTransferencias = movimentosFalsos.concat([
  { id:'t1', data:'2026-10-05', divisao:'barra', membroId:'m5', nome:'Lobo', grau:'X', tipo:'transferenciaSaida', motivo:'Mudou de bairro', dePara:'Oeste - RJ4' },
  { id:'t2', data:'2026-10-05', divisao:'oeste', membroId:'m5', nome:'Lobo', grau:'X', tipo:'transferenciaEntrada', motivo:'Mudou de bairro', dePara:'Barra - RJ4' },
  { id:'t3', data:'2026-10-06', divisao:'barra', membroId:'m6', nome:'Puma', grau:'IX', tipo:'transferenciaSaida', motivo:'', dePara:'RJ2 · Centro' },
]);
const comGrauV = movimentosFalsos.concat([
  { id:'v1', data:'2026-10-07', divisao:'barra', membroId:'m1', nome:'Costa', grau:'V', tipo:'subidaRegional', motivo:'', dePara:'Regional RJ4' },
  { id:'v2', data:'2026-10-07', divisao:'regional', membroId:'m1', nome:'Costa', grau:'V', tipo:'subidaRegional', motivo:'', dePara:'Barra - RJ4' },
  { id:'v3', data:'2026-10-08', divisao:'regional', membroId:'m6', nome:'Chefe', grau:'VI', tipo:'descidaDivisao', motivo:'', dePara:'Oeste - RJ4' },
  { id:'v4', data:'2026-10-08', divisao:'oeste', membroId:'m6', nome:'Chefe', grau:'VI', tipo:'descidaDivisao', motivo:'', dePara:'Regional RJ4' },
]);
const mvs = { isAdmin:true, adminTab:'movimentos', roster:rosterComAfastado, movimentosDados:movimentosFalsos, movimentosPeriodo:0 };
add('entrada/saída / com transferências', { ...mvs, adminEscopo:'barra', movimentosDadosEscopo:'barra', movimentosDados:comTransferencias }, T.renderAdmin);
add('entrada/saída / barra com grau V',  { ...mvs, adminEscopo:'barra', movimentosDadosEscopo:'barra', movimentosDados:comGrauV }, T.renderAdmin);
add('entrada/saída / regional com grau V', { ...mvs, adminEscopo:'regional', movimentosDadosEscopo:'regional', movimentosDivisaoAberta:'regional', movimentosDados:comGrauV }, T.renderAdmin);
// O Relatorio 10 dias do ADM Regional: com movimentos (01 a 10/10/2026), vazio e numa divisao (a aba nao existe la).
add('entrada/saída / relatório 10 dias', { ...mvs, adminTab:'movimentos-relatorio', adminEscopo:'regional', movimentosDadosEscopo:'regional',
  movimentosDados:comTransferencias.concat([{ id:'r1', data:'2026-10-03', divisao:'barra', membroId:'m2', nome:'Bull', grau:'VIII', tipo:'retorno', motivo:'' }]),
  movimentosRelatorioInicio:'2026-10-01' }, T.renderAdmin);
add('entrada/saída / relatório 10 dias vazio', { ...mvs, adminTab:'movimentos-relatorio', adminEscopo:'regional', movimentosDadosEscopo:'regional',
  movimentosDados:[], movimentosRelatorioInicio:null }, T.renderAdmin);
add('entrada/saída / relatório 10 dias (carregando)', { ...mvs, adminTab:'movimentos-relatorio', adminEscopo:'regional', movimentosDadosEscopo:null }, T.renderAdmin);
add('entrada/saída / quadro com transferências', { ...mvs, adminEscopo:'regional', movimentosDadosEscopo:'regional', movimentosDados:comTransferencias }, T.renderAdmin);
add('entrada/saída / divisão',           { ...mvs, adminEscopo:'barra', movimentosDadosEscopo:'barra' }, T.renderAdmin);
add('entrada/saída / divisão vazia',     { ...mvs, adminEscopo:'oeste', movimentosDadosEscopo:'oeste', movimentosDados:[] }, T.renderAdmin);
add('entrada/saída / quadro regional',   { ...mvs, adminEscopo:'regional', movimentosDadosEscopo:'regional' }, T.renderAdmin);
add('entrada/saída / 1 mês',            { ...mvs, adminEscopo:'barra', movimentosDadosEscopo:'barra', movimentosPeriodo:1 }, T.renderAdmin);
add('entrada/saída / por período',       { ...mvs, adminEscopo:'barra', movimentosDadosEscopo:'barra', movimentosPeriodo:{ de:'2026-08-01', ate:'2026-09-30' } }, T.renderAdmin);
add('entrada/saída / regional abriu barra', { ...mvs, adminEscopo:'regional', movimentosDadosEscopo:'regional', movimentosDivisaoAberta:'barra' }, T.renderAdmin);
add('entrada/saída / carregando',        { ...mvs, adminEscopo:'barra', movimentosDados:null }, T.renderAdmin);
add('entrada/saída / erro',              { ...mvs, adminEscopo:'barra', movimentosErro:'Sem permissao para os dados desta divisao' }, T.renderAdmin);
const estoqueAdmDados = {
  itens:[{ id:'mat1', nome:'Cones', quantidade:7 }, { id:'mat2', nome:'Rádios', quantidade:0 },
    { id:'mat3', nome:'1º Colete Amorim', tipo:'', quantidade:1 }, { id:'mat4', nome:'1º Colete Zeca', tipo:'coletes', quantidade:0 },
    { id:'mat5', nome:'Patch Grau V', tipo:'patches', quantidade:4 }, { id:'mat6', nome:'Camisa oficial - Brasão', tipo:'Camisas', quantidade:2 },
    { id:'mat7', nome:'Camisa oficial - M2', tipo:'', quantidade:3 }],
  movimentos:[
    { id:'ea3', data:'2026-10-18', tipo:'saida', materialId:'mat1', material:'Cones', quantidade:3,
      destinoTipo:'membro', destinoId:'m1', destinoNome:'Costa', observacao:'Evento', anulado:false },
    { id:'ea2', data:'2026-10-17', tipo:'saida', materialId:'mat1', material:'Cones', quantidade:2,
      destinoTipo:'divisao', destinoId:'barra', destinoNome:'Barra - RJ4', observacao:'', anulado:true, anuladoEm:'18/10/2026 10:00' },
    { id:'ea1', data:'2026-10-16', tipo:'entrada', materialId:'mat1', material:'Cones', quantidade:10,
      destinoTipo:'', destinoId:'', destinoNome:'', observacao:'Compra', anulado:false },
  ],
};
const eadm = { isAdmin:true, adminEscopo:'regional', estoqueAdmDados, estoqueAdmCarregando:false, estoqueAdmErro:null };
add('estoque ADM / movimentar',           { ...eadm, adminTab:'estoque-adm-movimentar', estoqueAdmForm:null }, T.renderAdmin);
add('estoque ADM / movimentar com painel', { ...eadm, adminTab:'estoque-adm-movimentar', estoqueAdmForm:null,
  estoqueAdmDados:{ ...estoqueAdmDados, movimentos: estoqueAdmDados.movimentos.map(m => ({ ...m, data: diaReg(0) })) } }, (app) => {
  T.renderAdmin(app);
  const h = [...elementos.values()].map(el => el.innerHTML || '').join('');
  for (const t of ['Saldo atual', 'Entrou', 'Saiu', 'Lançar saída', 'Lançar entrada', 'Mês a mês']) if (!h.includes(t)) throw new Error('faltou no painel: ' + t);
});
add('estoque ADM / movimentar vazio', { ...eadm, adminTab:'estoque-adm-movimentar', estoqueAdmForm:null, estoqueAdmDados:{ itens:[], movimentos:[] } }, T.renderAdmin);
add('estoque ADM / formulario entrada',   { ...eadm, adminTab:'estoque-adm-movimentar', estoqueAdmForm:{
  tipo:'entrada', materialId:'novo', materialNome:'Colete', quantidade:'5', data:'19/10/2026', destinoTipo:'divisao', destinoId:'barra', observacao:'Doação' } }, T.renderAdmin);
add('estoque ADM / formulario saída',     { ...eadm, adminTab:'estoque-adm-movimentar', estoqueAdmForm:{
  tipo:'saida', materialId:'mat1', materialNome:'', quantidade:'2', data:'19/10/2026', destinoTipo:'membro', destinoId:'m1', observacao:'' } }, T.renderAdmin);
// O relato do colete do Amorim (17/11/2026): a saida nascia com um material
// zerado escolhido (o 1º da lista inteira), que a lista nem mostra - o
// celular exibia outro, e a planilha recusava por falta de saldo.
add('estoque ADM / saída com zerado escolhido', { ...eadm, adminTab:'estoque-adm-movimentar', estoqueAdmForm:{
  tipo:'saida', materialId:'mat2', materialNome:'', quantidade:'1', data:'19/10/2026', destinoTipo:'divisao', destinoId:'barra', observacao:'' } }, (app) => {
  T.renderAdmin(app);
  if (state.estoqueAdmForm.materialId !== 'mat1') throw new Error('a saida ficou com o zerado ' + state.estoqueAdmForm.materialId);
});
add('estoque ADM / estoque atual',        { ...eadm, adminTab:'estoque-adm-estoque' }, T.renderAdmin);
add('estoque ADM / estoque com Coletes aberto', { ...eadm, adminTab:'estoque-adm-estoque', estoqueAdmGrupoAberto:'coletes' }, T.renderAdmin);
add('estoque ADM / estoque com tipo aberto', { ...eadm, adminTab:'estoque-adm-estoque', estoqueAdmGrupoAberto:'coletes', estoqueAdmTipoAberto:'mat4' }, T.renderAdmin);
// O X de remover (10/12/2026): so no zerado, e some se uma pendencia aberta segura o material.
add('estoque ADM / X nos zerados', { ...eadm, adminTab:'estoque-adm-estoque', estoqueAdmGrupoAberto:'coletes' }, (app) => {
  T.renderAdmin(app);
  if (!htmlDe().includes('data-action="estoque-adm-remover-pedir" data-id="mat4"')) throw new Error('o zerado ficou sem o X');
});
add('estoque ADM / X pedindo confirmação', { ...eadm, adminTab:'estoque-adm-estoque', estoqueAdmGrupoAberto:'coletes', estoqueAdmRemoverId:'mat4' }, (app) => {
  T.renderAdmin(app);
  if (!htmlDe().includes('estoque-adm-remover-confirmar')) throw new Error('a confirmacao nao apareceu');
});
add('estoque ADM / pendência segura o zerado', { ...eadm, adminTab:'estoque-adm-estoque', estoqueAdmGrupoAberto:'coletes',
  estoqueAdmDados:{ ...estoqueAdmDados, pendencias:[{ id:'p1', tipo:'entrega', situacao:'aberta', materialId:'mat4', material:'1º Colete Zeca', quantidade:1, entregue:0, criadaEm:'2026-12-01' }] } }, (app) => {
  T.renderAdmin(app);
  if (htmlDe().includes('data-action="estoque-adm-remover-pedir" data-id="mat4"')) throw new Error('o X apareceu com pendencia aberta');
});
add('estoque ADM / estoque (gerar aberto)', { ...eadm, adminTab:'estoque-adm-estoque', gerarRelatorioAberto:'estoque-adm-atual' }, T.renderAdmin);
add('estoque ADM / estoque todo com tipo', { ...eadm, adminTab:'estoque-adm-estoque', estoqueAdmDados:{ itens:[
  { id:'b1', nome:'Bandeira RJ4', tipo:'', quantidade:2 }, { id:'h1', nome:'Medalha 3 anos', tipo:'', quantidade:0 }], movimentos:[] } }, T.renderAdmin);
add('estoque ADM / novo tipo (perguntando)', { ...eadm, adminTab:'estoque-adm-estoque', estoqueAdmTipoCriar:{ id:'mat1', nome:'Bonés' } }, T.renderAdmin);
add('estoque ADM / novo tipo (linha aberta)', { ...eadm, adminTab:'estoque-adm-estoque', estoqueAdmGrupoAberto:'Camisas', estoqueAdmTipoAberto:'mat6', estoqueAdmTipoCriar:{ id:'mat6', nome:'' } }, T.renderAdmin);
add('estoque ADM / novo tipo no cadastro', { ...eadm, adminTab:'estoque-adm-movimentar', estoqueAdmTipoCriar:{ id:'material-novo', nome:'Adesivos' }, estoqueAdmForm:{
  tipo:'entrada', materialId:'novo', materialNome:'Adesivo RJ4', materialTipo:'', quantidade:'1', data:'19/10/2026', destinoTipo:'divisao', destinoId:'barra', observacao:'' } }, T.renderAdmin);
add('estoque ADM / cadastro com tipo criado escolhido', { ...eadm, adminTab:'estoque-adm-movimentar', estoqueAdmForm:{
  tipo:'entrada', materialId:'novo', materialNome:'Adesivo RJ4', materialTipo:'Adesivos', quantidade:'1', data:'19/10/2026', destinoTipo:'divisao', destinoId:'barra', observacao:'' } }, T.renderAdmin);
add('estoque ADM / estoque vazio',        { ...eadm, adminTab:'estoque-adm-estoque', estoqueAdmDados:{ itens:[], movimentos:[] } }, T.renderAdmin);
add('estoque ADM / material novo sem palpite', { ...eadm, adminTab:'estoque-adm-movimentar', estoqueAdmForm:{
  tipo:'entrada', materialId:'novo', materialNome:'Rádio', materialTipo:'', quantidade:'1', data:'19/10/2026', destinoTipo:'divisao', destinoId:'barra', observacao:'' } }, T.renderAdmin);
add('estoque ADM / relatório em duas colunas', { ...eadm, adminTab:'estoque-adm-relatorio' }, (app) => {
  T.renderAdmin(app);
  const h = [...elementos.values()].map(el => el.innerHTML || '').join('');
  if (!h.includes('estoque-adm-coluna entrada') || !h.includes('estoque-adm-coluna saida')) throw new Error('faltou uma das colunas');
  if (!h.includes('1 anulado')) throw new Error('faltou o dobrado dos anulados');
  if (h.includes('ea2')) throw new Error('o anulado apareceu sem abrir');
});
add('estoque ADM / relatório (gerar aberto)', { ...eadm, adminTab:'estoque-adm-relatorio', gerarRelatorioAberto:'estoque-adm-relatorio' }, T.renderAdmin);
add('estoque ADM / relatório linha aberta', { ...eadm, adminTab:'estoque-adm-relatorio', estoqueAdmMovAberto:'ea3' }, T.renderAdmin);
add('estoque ADM / relatório anulando', { ...eadm, adminTab:'estoque-adm-relatorio', estoqueAdmMovAberto:'ea1', estoqueAdmAnularId:'ea1' }, T.renderAdmin);
add('estoque ADM / relatório anulados abertos', { ...eadm, adminTab:'estoque-adm-relatorio', estoqueAdmAnuladosAbertos:'saida', estoqueAdmMovAberto:'ea2' }, (app) => {
  T.renderAdmin(app);
  if (![...elementos.values()].some(el => (el.innerHTML || '').includes('estoque-adm-excluir-pedir'))) throw new Error('faltou o Excluir de vez');
});
add('estoque ADM / relatório excluindo', { ...eadm, adminTab:'estoque-adm-relatorio', estoqueAdmAnuladosAbertos:'saida', estoqueAdmMovAberto:'ea2', estoqueAdmExcluirId:'ea2' }, T.renderAdmin);
add('estoque ADM / relatório vazio',      { ...eadm, adminTab:'estoque-adm-relatorio', estoqueAdmDados:{ itens:[], movimentos:[] } }, T.renderAdmin);
add('estoque ADM / confirmar anulação',   { ...eadm, adminTab:'estoque-adm-relatorio', estoqueAdmAnularId:'ea3' }, T.renderAdmin);
add('estoque ADM / carregando',           { ...eadm, adminTab:'estoque-adm-movimentar', estoqueAdmCarregando:true }, T.renderAdmin);
add('estoque ADM / erro',                 { ...eadm, adminTab:'estoque-adm-movimentar', estoqueAdmErro:'Falha de conexão' }, T.renderAdmin);

// As Pendencias do ADM (10/12/2026): vem junto com o Estoque ADM.
const hojePend = diaReg(0);
const pendenciasAdm = [
  { id:'pa1', tipo:'entrega', situacao:'aberta', materialId:'mat1', material:'Cones', quantidade:2, entregue:0, destinoTipo:'membro', destinoId:'m1', destinoNome:'Costa',
    prazo:diaReg(-2), observacao:'Pro evento', criadaEm:'2026-10-01 10:00:00', encomendadoEm:'', resolvidaEm:'', como:'' },
  { id:'pa2', tipo:'entrega', situacao:'aberta', materialId:'mat5', material:'Patch Grau V', quantidade:6, entregue:1, destinoTipo:'divisao', destinoId:'barra', destinoNome:'Barra - RJ4',
    prazo:diaReg(2), observacao:'', criadaEm:'2026-10-02 10:00:00', encomendadoEm:'', resolvidaEm:'', como:'' },
  { id:'pa3', tipo:'entrega', situacao:'encomendado', materialId:'', material:'Bandeira nova', quantidade:1, entregue:0, destinoTipo:'membro', destinoId:'m2', destinoNome:'Amorim',
    prazo:'', observacao:'', criadaEm:'2026-10-03 10:00:00', encomendadoEm:hojePend, resolvidaEm:'', como:'' },
  { id:'pa4', tipo:'entrega', situacao:'aberta', materialId:'mat2', material:'Rádios', quantidade:1, entregue:0, destinoTipo:'membro', destinoId:'m1', destinoNome:'Costa',
    prazo:'', observacao:'', criadaEm:'2026-10-04 10:00:00', encomendadoEm:'', resolvidaEm:'', como:'' },
  { id:'pa5', tipo:'tarefa', situacao:'aberta', materialId:'', material:'Cobrar o patch do evento', quantidade:0, entregue:0, destinoTipo:'', destinoId:'', destinoNome:'',
    prazo:'', observacao:'', criadaEm:'2026-10-05 10:00:00', encomendadoEm:'', resolvidaEm:'', como:'' },
  { id:'pa6', tipo:'entrega', situacao:'resolvida', materialId:'mat3', material:'1º Colete Amorim', quantidade:1, entregue:1, destinoTipo:'membro', destinoId:'m2', destinoNome:'Amorim',
    prazo:'', observacao:'', criadaEm:'2026-09-01 10:00:00', encomendadoEm:'', resolvidaEm:diaReg(-1), como:'estoque' },
];
const padm = { ...eadm, estoqueAdmDados:{ ...estoqueAdmDados, pendencias:pendenciasAdm } };
const htmlDaTela = () => [...elementos.values()].map(el => el.innerHTML || '').join('');
add('pendências ADM / abertas', { ...padm, adminTab:'pendencias-adm' }, (app) => {
  T.renderAdmin(app);
  const h = htmlDaTela();
  for (const t of ['tem no estoque', 'tem 4 de 5', 'encomendado', 'não tem', 'atrasada 2 dias', 'Cobrar o patch do evento']) if (!h.includes(t)) throw new Error('faltou: ' + t);
  if (h.includes('1º Colete Amorim')) throw new Error('a resolvida apareceu nas abertas');
});
add('pendências ADM / entrega aberta', { ...padm, adminTab:'pendencias-adm', pendAdmAberta:'pa2' }, (app) => {
  T.renderAdmin(app);
  const h = htmlDaTela();
  for (const t of ['Entregar 4 agora (fica 1)', 'Encomendado', 'Chegou', 'Entregue fora do estoque', 'Já entregue: 1 de 6']) if (!h.includes(t)) throw new Error('faltou: ' + t);
});
add('pendências ADM / encomendada aberta', { ...padm, adminTab:'pendencias-adm', pendAdmAberta:'pa3' }, (app) => {
  T.renderAdmin(app);
  if (!htmlDaTela().includes('Não foi encomendado')) throw new Error('faltou o voltar pra falta');
});
add('pendências ADM / tarefa aberta', { ...padm, adminTab:'pendencias-adm', pendAdmAberta:'pa5' }, T.renderAdmin);
add('pendências ADM / confirmar entrega', { ...padm, adminTab:'pendencias-adm', pendAdmAberta:'pa1', pendAdmConfirmar:{ tipo:'entregar', id:'pa1', quantidade:2, op:'x' } }, T.renderAdmin);
add('pendências ADM / confirmar fora', { ...padm, adminTab:'pendencias-adm', pendAdmAberta:'pa1', pendAdmConfirmar:{ tipo:'fora', id:'pa1' } }, T.renderAdmin);
add('pendências ADM / confirmar excluir', { ...padm, adminTab:'pendencias-adm', pendAdmAberta:'pa5', pendAdmConfirmar:{ tipo:'excluir', id:'pa5' } }, T.renderAdmin);
add('pendências ADM / chegou', { ...padm, adminTab:'pendencias-adm', pendAdmAberta:'pa3', pendAdmChegou:{ id:'pa3', quantidade:'1', op:'x' } }, T.renderAdmin);
add('pendências ADM / nova entrega', { ...padm, adminTab:'pendencias-adm', pendAdmForm:{ id:'', tipo:'entrega', materialId:'', materialNome:'', quantidade:'1',
  destinoTipo:'membro', destinoId:'', prazo:'', observacao:'' } }, (app) => {
  T.renderAdmin(app);
  if (!state.pendAdmForm.materialId || !state.pendAdmForm.destinoId) throw new Error('o formulario nasceu sem material ou sem pra quem escolhido');
});
add('pendências ADM / nova com material digitado', { ...padm, adminTab:'pendencias-adm', pendAdmForm:{ id:'', tipo:'entrega', materialId:'outro', materialNome:'Camisa G', quantidade:'2',
  destinoTipo:'divisao', destinoId:'oeste', prazo:'20/12/2026', observacao:'' } }, T.renderAdmin);
add('pendências ADM / nova tarefa', { ...padm, adminTab:'pendencias-adm', pendAdmForm:{ id:'', tipo:'tarefa', materialId:'', materialNome:'Ligar pro fornecedor', quantidade:'1',
  destinoTipo:'', destinoId:'', prazo:'', observacao:'' } }, T.renderAdmin);
add('pendências ADM / editar', { ...padm, adminTab:'pendencias-adm', pendAdmForm:{ id:'pa2', tipo:'entrega', materialId:'mat5', materialNome:'', quantidade:'6',
  destinoTipo:'divisao', destinoId:'barra', prazo:'', observacao:'' } }, T.renderAdmin);
add('pendências ADM / o que encomendar', { ...padm, adminTab:'pendencias-adm', pendAdmCompras:true }, (app) => {
  T.renderAdmin(app);
  const h = htmlDaTela();
  if (!h.includes('Rádios') || h.includes('Bandeira nova</b>')) throw new Error('a lista de compras saiu errada');
});
add('pendências ADM / marcar tudo encomendado', { ...padm, adminTab:'pendencias-adm', pendAdmCompras:true, pendAdmConfirmar:{ tipo:'encomendar-tudo' } }, T.renderAdmin);
add('pendências ADM / selecionando', { ...padm, adminTab:'pendencias-adm', pendAdmSelecao:['pa1'] }, T.renderAdmin);
add('pendências ADM / confirmar lote', { ...padm, adminTab:'pendencias-adm', pendAdmSelecao:['pa1', 'pa2'],
  pendAdmConfirmar:{ tipo:'lote', itens:[{ id:'pa1', quantidade:2 }, { id:'pa2', quantidade:4 }], op:'x' } }, T.renderAdmin);
add('pendências ADM / por integrante', { ...padm, adminTab:'pendencias-adm-integrantes' }, T.renderAdmin);
add('pendências ADM / por integrante aberto', { ...padm, adminTab:'pendencias-adm-integrantes', pendAdmGrupoAberto:'membro:m1' }, (app) => {
  T.renderAdmin(app);
  if (!htmlDaTela().includes('Entregar tudo que tem no estoque (2 un)')) throw new Error('faltou o entregar tudo');
});
add('pendências ADM / resolvidas', { ...padm, adminTab:'pendencias-adm-resolvidas' }, T.renderAdmin);
add('pendências ADM / reabrindo', { ...padm, adminTab:'pendencias-adm-resolvidas', pendAdmAberta:'pa6', pendAdmConfirmar:{ tipo:'reabrir', id:'pa6' } }, T.renderAdmin);
add('pendências ADM / vazia', { ...padm, adminTab:'pendencias-adm', estoqueAdmDados:{ itens:[], movimentos:[], pendencias:[] } }, T.renderAdmin);
add('pendências ADM / planilha antiga', { ...padm, adminTab:'pendencias-adm', estoqueAdmDados:{ ...estoqueAdmDados, pendencias:null } }, (app) => {
  T.renderAdmin(app);
  if (!htmlDaTela().includes('Nova versão')) throw new Error('faltou o aviso de publicar o Apps Script');
});
add('pendências ADM / carregando', { ...padm, adminTab:'pendencias-adm', estoqueAdmCarregando:true }, T.renderAdmin);
// Etapa 2: devolucao, sugestoes e kits.
const devolucaoAdm = { id:'pd1', tipo:'devolucao', situacao:'aberta', materialId:'mat3', material:'1º Colete Amorim', quantidade:1, entregue:0,
  destinoTipo:'membro', destinoId:'saiu1', destinoNome:'Fulano que saiu', prazo:'', observacao:'Saiu do clube', criadaEm:'2026-10-06 10:00:00',
  encomendadoEm:'', resolvidaEm:'', como:'' };
const sugestoesAdm = [
  { id:'s1', quando:'2026-12-10 09:00:00', motivo:'entrada', membroId:'m1', membro:'Costa', divisao:'Barra - RJ4', grau:'X' },
  { id:'s2', quando:'2026-12-10 09:30:00', motivo:'saida', membroId:'saiu1', membro:'Fulano que saiu', divisao:'Oeste - RJ4', grau:'IX' },
];
const padm2 = { ...padm, estoqueAdmDados:{ ...padm.estoqueAdmDados, pendencias:[...pendenciasAdm, devolucaoAdm], sugestoes:sugestoesAdm,
  kits:{ 'grau-X':[{ material:'Patch X', materialId:'', quantidade:1, seTiver:false }] } } };
add('pendências ADM / sugestões e a receber', { ...padm2, adminTab:'pendencias-adm' }, (app) => {
  T.renderAdmin(app);
  const h = htmlDaTela();
  for (const t of ['Sugestões (2)', 'entrou no clube', 'saiu do clube: devolução', 'A receber', 'a receber']) if (!h.includes(t)) throw new Error('faltou: ' + t);
});
add('pendências ADM / sugestão aberta', { ...padm2, adminTab:'pendencias-adm', pendAdmSugAberta:'s2',
  pendAdmSugRascunho:[{ marcado:false, materialId:'outro', materialNome:'Colete', quantidade:'1', seTiver:true, achado:null },
    { marcado:true, materialId:'mat6', materialNome:'', quantidade:'1', seTiver:false, achado:null }] }, (app) => {
  T.renderAdmin(app);
  const h = htmlDaTela();
  if (!h.includes('Marque se ele tiver') || !h.includes('Criar 1 pendência')) throw new Error('o rascunho da devolução saiu errado');
});
add('pendências ADM / sugestão ignorando', { ...padm2, adminTab:'pendencias-adm', pendAdmSugAberta:'s1', pendAdmSugRascunho:[],
  pendAdmConfirmar:{ tipo:'ignorar', id:'s1' } }, T.renderAdmin);
add('pendências ADM / devolução aberta', { ...padm2, adminTab:'pendencias-adm', pendAdmAberta:'pd1' }, (app) => {
  T.renderAdmin(app);
  if (!htmlDaTela().includes('Recebido')) throw new Error('faltou o Recebido');
});
add('pendências ADM / recebendo', { ...padm2, adminTab:'pendencias-adm', pendAdmAberta:'pd1', pendAdmReceber:{ ids:['pd1'], volta:{ pd1:false }, op:'x' } }, (app) => {
  T.renderAdmin(app);
  if (!htmlDaTela().includes('Confirmar recebido')) throw new Error('faltou o painel do recebido');
});
add('pendências ADM / por integrante com devolução', { ...padm2, adminTab:'pendencias-adm-integrantes', pendAdmGrupoAberto:'membro:saiu1' }, (app) => {
  T.renderAdmin(app);
  if (!htmlDaTela().includes('Receber as devoluções (1)')) throw new Error('faltou o receber do grupo');
});
add('pendências ADM / recebendo o grupo', { ...padm2, adminTab:'pendencias-adm-integrantes', pendAdmGrupoAberto:'membro:saiu1',
  pendAdmReceber:{ ids:['pd1'], volta:{ pd1:true }, op:'x', grupo:'membro:saiu1' } }, T.renderAdmin);
add('pendências ADM / editar devolução de quem saiu', { ...padm2, adminTab:'pendencias-adm', pendAdmForm:{ id:'pd1', tipo:'devolucao', materialId:'mat3',
  materialNome:'', quantidade:'1', destinoTipo:'membro', destinoId:'saiu1', destinoFixo:'Fulano que saiu', prazo:'', observacao:'' } }, (app) => {
  T.renderAdmin(app);
  if (!htmlDaTela().includes('saiu do cadastro') || state.pendAdmForm.destinoId !== 'saiu1') throw new Error('trocou quem devolve');
});
add('pendências ADM / nova devolução', { ...padm2, adminTab:'pendencias-adm', pendAdmForm:{ id:'', tipo:'devolucao', materialId:'', materialNome:'', quantidade:'1',
  destinoTipo:'membro', destinoId:'', prazo:'', observacao:'' } }, T.renderAdmin);
add('pendências ADM / kits', { ...padm2, adminTab:'pendencias-adm-kits' }, (app) => {
  T.renderAdmin(app);
  const h = htmlDaTela();
  for (const t of ['Entrada no clube', 'Camisa oficial', 'Saída do clube', 'Subiu pro grau X', 'Patch X']) if (!h.includes(t)) throw new Error('faltou: ' + t);
});
add('pendências ADM / kit de saída aberto', { ...padm2, adminTab:'pendencias-adm-kits', pendAdmKitAberto:'saida',
  pendAdmKitRascunho:[{ materialId:'outro', material:'Colete', quantidade:'1', seTiver:true }, { materialId:'mat6', material:'', quantidade:'1', seTiver:false }] }, (app) => {
  T.renderAdmin(app);
  if (!htmlDaTela().includes('Só se ele tiver')) throw new Error('faltou o "só se ele tiver"');
});
add('pendências ADM / resolvidas com devolução', { ...padm2, adminTab:'pendencias-adm-resolvidas', estoqueAdmDados:{ ...padm2.estoqueAdmDados,
  pendencias:[{ ...devolucaoAdm, situacao:'resolvida', resolvidaEm:diaReg(0), como:'guardado' }] } }, (app) => {
  T.renderAdmin(app);
  if (!htmlDaTela().includes('guardada à parte')) throw new Error('faltou como a devolução foi resolvida');
});
add('estoque ADM / estoque com reservas', { ...padm, adminTab:'estoque-adm-estoque', estoqueAdmGrupoAberto:'patches' }, (app) => {
  T.renderAdmin(app);
  if (!htmlDaTela().includes('4 reservados · falta 1')) throw new Error('faltou a reserva no material');
});

const acoesSociaisDados = {
  ideias: [
    { id: 'i1', emoji: '🧥', nome: 'Doação de agasalhos', descricao: 'Roupas e cobertores no frio', precisa: 'Ponto de coleta' },
    { id: 'i2', emoji: '🩸', nome: 'Doação de sangue', descricao: '', precisa: '' },
  ],
  agenda: [{ id: 'a1', mes: '2027-07', ideiaId: 'i1', emoji: '🧥', acao: 'Doação de agasalhos', data: '', horario: '', local: '', observacao: '', situacao: 'ideia', eventoId: '' }],
  textos: [],
};
const asoc = { isAdmin:true, adminEscopo:'barra', acoesSociaisDados, acoesSociaisDadosEscopo:'barra', adminTab:'acoes-sociais-ideias' };
const agendaCheia = { ...acoesSociaisDados,
  agenda: [ ...acoesSociaisDados.agenda,
    { id: 'a2', mes: '2027-07', ideiaId: '', emoji: '🎱', acao: 'Bingo no asilo', data: '2027-07-03', horario: '15:00', local: 'Asilo São José', observacao: 'Levar prêmios', situacao: 'confirmada', eventoId: '' },
    { id: 'a3', mes: '2027-10', ideiaId: 'i2', emoji: '🩸', acao: 'Doação de sangue', data: '2027-10-09', horario: '08:00', local: 'Hemorio', observacao: '', situacao: 'realizada', eventoId: 'ev1' } ],
  textos: [{ id: 't1', titulo: 'Motivacional', texto: 'Nunca se esqueçam senhores.\nI.S.S.I\n\nAlmeida. VI' }] };
const agen = { ...asoc, adminTab:'acoes-sociais', acoesSociaisDados: agendaCheia, acoesSociaisAno: 2027 };
add('ações sociais / banco de ideias',      { ...asoc }, T.renderAdmin);
add('ações sociais / nova ideia',           { ...asoc, acaoSocialIdeiaForm:{ id:'', emoji:'🤝', nome:'', descricao:'', precisa:'' } }, T.renderAdmin);
add('ações sociais / editar ideia',         { ...asoc, acaoSocialIdeiaForm:{ ...acoesSociaisDados.ideias[0] } }, T.renderAdmin);
add('ações sociais / confirmar apagar',     { ...asoc, acaoSocialIdeiaForm:{ ...acoesSociaisDados.ideias[0] }, acaoSocialApagarId:'i1' }, T.renderAdmin);
add('ações sociais / banco vazio',          { ...asoc, acoesSociaisDados:{ ideias:[], agenda:[], textos:[] } }, T.renderAdmin);
add('ações sociais / carregando',           { ...asoc, acoesSociaisDadosEscopo:null, acoesSociaisCarregando:true }, T.renderAdmin);
add('ações sociais / agenda do ano',       { ...agen }, T.renderAdmin);
add('ações sociais / agenda com legenda',   { ...agen, acoesSociaisLegenda:true }, T.renderAdmin);
add('ações sociais / mês aberto',           { ...agen, acaoSocialMesAberto:'2027-07' }, T.renderAdmin);
add('ações sociais / escolher a ação',      { ...agen, acaoSocialMesAberto:'2027-02', acaoSocialAgendaForm:{ id:'', mes:'2027-02', ideiaId:'', emoji:'🤝', acao:'', dataTexto:'', horario:'', local:'', observacao:'', situacao:'ideia', escrevendo:false } }, T.renderAdmin);
add('ações sociais / editar ação escrita',  { ...agen, acaoSocialMesAberto:'2027-07', acaoSocialAgendaForm:{ ...agendaCheia.agenda[1], dataTexto:'03/07/2027', escrevendo:true } }, T.renderAdmin);
add('ações sociais / tirar do mês',         { ...agen, acaoSocialMesAberto:'2027-07', acaoSocialAgendaForm:{ ...agendaCheia.agenda[1], dataTexto:'03/07/2027', escrevendo:true }, acaoSocialApagarId:'a2' }, T.renderAdmin);
add('ações sociais / criar evento',         { ...agen, acaoSocialMesAberto:'2027-07', acaoSocialCriarEventoId:'a2' }, T.renderAdmin);
add('ações sociais / criar evento sem data',{ ...agen, acaoSocialMesAberto:'2027-07', acaoSocialCriarEventoId:'a1' }, T.renderAdmin);
add('ações sociais / agenda ano vazio',     { ...agen, acoesSociaisAno: 2030 }, T.renderAdmin);
add('ações sociais / textos',               { ...agen, adminTab:'acoes-sociais-textos' }, T.renderAdmin);
add('ações sociais / novo texto',           { ...agen, adminTab:'acoes-sociais-textos', acaoSocialTextoForm:{ id:'', titulo:'', texto:'' } }, T.renderAdmin);
add('ações sociais / editar texto',         { ...agen, adminTab:'acoes-sociais-textos', acaoSocialTextoForm:{ ...agendaCheia.textos[0] }, acaoSocialApagarId:'t1' }, T.renderAdmin);
add('ações sociais / textos vazio',         { ...asoc, adminTab:'acoes-sociais-textos' }, T.renderAdmin);
add('ações sociais / rascunho (Barra vazia)', { ...asoc, adminTab:'acoes-sociais', acoesSociaisDados:{ ideias:[], agenda:[], textos:[] } }, T.renderAdmin);
add('ações sociais / rascunho confirmar',   { ...asoc, adminTab:'acoes-sociais', acoesSociaisDados:{ ideias:[], agenda:[], textos:[] }, acaoSocialRascunhoConfirmar:true }, T.renderAdmin);
const cart = { isAdmin:true, adminEscopo:'barra', adminTab:'carteirinhas', carteirinhaMembroId: membros[0].id, carteirinhaPct: 67 };
const fichaCheia = { telefone:'(21) 99999-0000', emergenciaNome:'Maria Costa', emergenciaParentesco:'Esposa', emergenciaTelefone:'21 98888-1111',
  nascimento:'1985-03-12', tipoSanguineo:'O+', saude:'Alérgico a dipirona', foto:'', nomeCompleto:'João Carlos da Costa', planoSaude:'Unimed' };
add('carteirinhas / lista',                { ...cart, carteirinhaMembroId: null }, T.renderAdmin);
const cartSel = { ...cart, carteirinhaMembroId: null, carteirinhasExportar: 'imagem', carteirinhasMarcados: new Set([membros[0].id]) };
add('carteirinhas / selecionando',          cartSel, T.renderAdmin);
add('carteirinhas / selecionando (erro)',   { ...cartSel, carteirinhasErro: 'Sem permissao para os dados desta divisao' }, T.renderAdmin);
add('carteirinhas / buscando',              { ...cartSel, carteirinhasCarregando: true }, T.renderAdmin);
add('carteirinhas / prontas (pdf)',         { ...cartSel, carteirinhasExportar: 'pdf', carteirinhasProntas: [{ membro: membros[0], ficha: fichaCheia, pct: 67 }, { membro: membros[1], ficha: {}, pct: null }] }, T.renderAdmin);
add('carteirinhas / prontas (whatsapp)',    { ...cartSel, carteirinhasExportar: 'whatsapp', carteirinhasProntas: [{ membro: membros[0], ficha: fichaCheia, pct: 67 }] }, T.renderAdmin);
add('carteirinhas / regional fechado',      { ...cart, adminEscopo:'regional', carteirinhaMembroId: null }, T.renderAdmin);
add('carteirinhas / regional com a Barra aberta', { ...cart, adminEscopo:'regional', carteirinhaMembroId: null, carteirinhasDivisoesAbertas: new Set(['barra']) }, T.renderAdmin);
add('carteirinhas / regional selecionando', { ...cartSel, adminEscopo:'regional', carteirinhasDivisoesAbertas: new Set(['barra']) }, T.renderAdmin);
add('carteirinhas / whatsapp simplificado', { ...cartSel, carteirinhasExportar: 'whatsapp', carteirinhasSimplificado: true }, T.renderAdmin);
add('carteirinhas / prontas (nenhuma)',     { ...cartSel, carteirinhasProntas: [] }, T.renderAdmin);
// O card do link Atualizar-cadastro (27/11/2026), so no topo do Regional.
const cartReg = { ...cart, adminEscopo:'regional', carteirinhaMembroId: null };
add('carteirinhas / regional: link vendo',   cartReg, T.renderAdmin);
add('carteirinhas / regional: link fechado', { ...cartReg, cadastroLink: { aberto:false, total:0, completos:0 } }, T.renderAdmin);
add('carteirinhas / regional: link aberto',  { ...cartReg, cadastroLink: { aberto:true, total:84, completos:12 } }, T.renderAdmin);
add('carteirinhas / regional: link salvando', { ...cartReg, cadastroLink: { aberto:true, total:84, completos:12 }, cadastroLinkSalvando: true }, T.renderAdmin);
add('carteirinhas / regional: link com erro', { ...cartReg, cadastroLinkErro: 'Falha de conexao' }, T.renderAdmin);
// A pagina Atualizar-cadastro (cadastro.html): o desenho mora em
// telas/cadastro.js e recebe o estado da propria pagina, nao o do app.
{
  const K = await import(url('telas/cadastro.js'));
  const pag = (estado) => (app) => { app.innerHTML = K.htmlCadastro({ tela:'carregando', membros:null, erro:null, escopo:null, membroId:null, ...estado }); };
  const tudo = ['nomeCompleto','telefone','nascimento','entrada','emergenciaNome','emergenciaParentesco','emergenciaTelefone','tipoSanguineo','planoSaude','saude'];
  const irmaos = [
    { id:'m1', nome:'Costa', grau:'VI', cargo:'Diretor', divisao:'Barra - RJ4', afastado:false, falta:['tipoSanguineo','saude'] },
    { id:'m2', nome:'Bull', grau:'VIII', cargo:'', divisao:'Barra - RJ4', afastado:false, falta: tudo },
    { id:'m3', nome:'Almeida Junior', grau:'X', cargo:'', divisao:'Barra - RJ4', afastado:true, falta:[] },
    { id:'m6', nome:'Chefe', grau:'V', cargo:'Diretor Regional', divisao:'Regional RJ4', afastado:false, falta:[] },
  ];
  add('cadastro / carregando', {}, pag({}));
  add('cadastro / erro', {}, pag({ tela:'erro', erro:'Sem conexão com a planilha. Confira a internet e tente de novo.' }));
  add('cadastro / fechado', {}, pag({ tela:'fechado' }));
  add('cadastro / cards', {}, pag({ tela:'cards', membros: irmaos }));
  add('cadastro / lista da Barra', {}, pag({ tela:'lista', membros: irmaos, escopo:'barra' }));
  add('cadastro / lista vazia (Taquara)', {}, pag({ tela:'lista', membros: irmaos, escopo:'taquara' }));
  add('cadastro / form (falta pouco)', {}, pag({ tela:'form', membros: irmaos, escopo:'barra', membroId:'m1' }));
  add('cadastro / form (falta tudo)', {}, pag({ tela:'form', membros: irmaos, escopo:'barra', membroId:'m2' }));
  add('cadastro / form (já completo)', {}, pag({ tela:'form', membros: irmaos, escopo:'barra', membroId:'m3' }));
  add('cadastro / form (irmão sumiu)', {}, pag({ tela:'form', membros: irmaos, escopo:'barra', membroId:'zz' }));
  add('cadastro / enviado', {}, pag({ tela:'enviado', membros: irmaos, escopo:'barra', membroId:'m3' }));
  add('cadastro / enviado (ainda falta)', {}, pag({ tela:'enviado', membros: irmaos, escopo:'barra', membroId:'m1' }));
}
add('carteirinha / com os dados',           { ...cart, carteirinhaFicha: fichaCheia }, T.renderAdmin);
add('carteirinha / vazia',                  { ...cart, carteirinhaFicha: {} }, T.renderAdmin);
add('carteirinha / editando',               { ...cart, carteirinhaFicha: fichaCheia, carteirinhaForm: { ...fichaCheia, nascimentoTexto:'12/03/1985' } }, T.renderAdmin);
add('carteirinha / carregando',             { ...cart, carteirinhaCarregando: true }, T.renderAdmin);
add('carteirinha / erro',                   { ...cart, carteirinhaErro: 'Sem permissao para os dados desta divisao' }, T.renderAdmin);
// O 📝 Ficha de cadastro (25/11/2026).
const fichaDeCadastro = { id:'f1', divisao:'barra', situacao:'Aprovado', enviadoEm:'14/11/2026 10:00', membroId: membros[0].id,
  nomeColete:'Lobo', nomeCompleto:'João da Silva', cpf:'529.982.247-25', rg:'123', nascimento:'1990-05-21', profissao:'Mecânico',
  moto:'Sim', carro:'Nao', cep:'22790-000', endereco:'Av. das Américas', numero:'100', complemento:'Não tem', bairro:'Recreio',
  cidade:'Rio de Janeiro', uf:'RJ', celular:'(21) 99999-8888', telResidencial:'Não tenho', email:'joao@email.com',
  emergenciaNome:'Maria', emergenciaParentesco:'Esposa', emergenciaTelefone:'(21) 98888-7777', camisa:'G', colete:'G5',
  coleteMaterial:'Couro', pagamento:'À vista', parcelas:'', coletePagamento:'2026-12-10', origem:'Evento', quemIndicou:'',
  tipoSanguineo:'A-', convenio:'Nao', convenioQual:'', alergia:'Sim', alergiaQual:'Dipirona', condicao:'Nao', condicaoQual:'' };
add('carteirinha / ficha de cadastro aberta', { ...cart, carteirinhaFicha: fichaCheia, carteirinhaCadastro: { carregando:false, erro:null, ficha: fichaDeCadastro } }, T.renderAdmin);
add('carteirinha / ficha de cadastro (não tem)', { ...cart, carteirinhaFicha: fichaCheia, carteirinhaCadastro: { carregando:false, erro:null, ficha:null } }, T.renderAdmin);
add('carteirinha / ficha de cadastro (buscando)', { ...cart, carteirinhaFicha: fichaCheia, carteirinhaCadastro: { carregando:true, erro:null, ficha:null } }, T.renderAdmin);
add('carteirinha / ficha de cadastro (erro)', { ...cart, carteirinhaFicha: fichaCheia, carteirinhaCadastro: { carregando:false, erro:'Falha de conexao', ficha:null } }, T.renderAdmin);
add('ações sociais / erro',                 { ...asoc, acoesSociaisErro:'Falha de conexão' }, T.renderAdmin);

// Funcoes especiais (Batedores e Caveiras), so no Regional.
const pf = (membroId, nome, grau, divisao, status) => ({ membroId, nome, grau, divisao, status });
const funcoesEventos = [
  { id:'fe1', nome:'Escolta Bonde Serra', data:'2026-09-20', horario:'07:00', endereco:'Posto BR', status:'encerrado',
    presencas:[pf('m2','Bull','VIII','Barra - RJ4','confirmado'), pf('m7','Lobo','IX','Oeste - RJ4','familia'), pf('m8','Urso','X','Recreio - RJ4','infracional')] },
  { id:'fe2', nome:'Treino de comboio', data:'2026-10-11', horario:'', endereco:'', status:'encerrado',
    presencas:[pf('m2','Bull','VIII','Barra - RJ4','confirmado'), pf('m7','Lobo','IX','Oeste - RJ4','confirmado')] },
  { id:'fe3', nome:'Escolta Pub Regional', data:'2026-11-07', horario:'20:00', endereco:'Bandas Bar', status:'ativo',
    presencas:[pf('m2','Bull','VIII','Barra - RJ4','aguardando'), pf('m7','Lobo','IX','Oeste - RJ4','confirmado')] },
];
const func = { isAdmin:true, adminEscopo:'regional', funcaoEspecial:'batedor', funcoesDados:{ funcao:'batedor', eventos:funcoesEventos } };
add('funções especiais / entrada',               { ...func, adminTab:'funcoes-especiais' }, T.renderAdmin);
add('funções especiais / eventos',               { ...func, adminTab:'funcoes-eventos' }, T.renderAdmin);
add('funções especiais / marcando',              { ...func, adminTab:'funcoes-eventos', funcoesAberto:'fe3', funcoesRascunho:{ m2:'trabalho' } }, T.renderAdmin);
add('funções especiais / novo evento',           { ...func, adminTab:'funcoes-eventos',
  funcoesForm:{ id:'', nome:'', data:'', horario:'', endereco:'', membroIds:new Set(['m2']) } }, T.renderAdmin);
add('funções especiais / editar evento',         { ...func, adminTab:'funcoes-eventos',
  funcoesForm:{ id:'fe3', nome:'Escolta Pub Regional', data:'07/11/2026', horario:'20:00', endereco:'Bandas Bar', membroIds:new Set(['m2','m7']) } }, T.renderAdmin);
add('funções especiais / encerrados',            { ...func, adminTab:'funcoes-encerrados' }, T.renderAdmin);
add('funções especiais / relatório do evento',   { ...func, adminTab:'funcoes-encerrados', funcoesAberto:'fe1', gerarRelatorioAberto:'funcao:fe1' }, T.renderAdmin);
add('funções especiais / corrigir encerrado',    { ...func, adminTab:'funcoes-encerrados', funcoesAberto:'fe1', funcoesCorrigindo:true }, T.renderAdmin);
add('funções especiais / excluir',               { ...func, adminTab:'funcoes-encerrados', funcoesApagarId:'fe2' }, T.renderAdmin);
add('funções especiais / estatísticas',          { ...func, adminTab:'funcoes-estatisticas' }, T.renderAdmin);
add('funções especiais / estatísticas período',  { ...func, adminTab:'funcoes-estatisticas', funcoesPeriodo:{ de:'2026-10-01', ate:'' } }, T.renderAdmin);
add('funções especiais / estatísticas: relatório de um evento', { ...func, adminTab:'funcoes-estatisticas', gerarRelatorioAberto:'funcao:fe2' }, T.renderAdmin);
add('funções especiais / individuais',           { ...func, adminTab:'funcoes-individuais' }, T.renderAdmin);
add('funções especiais / individuais: relatório', { ...func, adminTab:'funcoes-individuais', gerarRelatorioAberto:'funcoes-individuais' }, T.renderAdmin);
const cav = { ...func, funcaoEspecial:'caveira', funcoesDados:{ funcao:'caveira', eventos:funcoesEventos, config:{ caveira01:'m2' } }, adminTab:'funcoes-relatorio-caveiras' };
add('funções especiais / relatório caveiras',          cav, T.renderAdmin);
add('funções especiais / relatório caveiras: escolher 01', { ...cav, funcoesCaveira01Aberto:true, funcoesPatchs:'11', funcoesObservacao:'Treino extra' }, T.renderAdmin);
add('funções especiais / caveiras marcando',      { ...cav, adminTab:'funcoes-eventos', funcoesAberto:'fe3', funcoesRascunho:{ m2:'infracional' } }, T.renderAdmin);
add('funções especiais / caveiras encerrados',    { ...cav, adminTab:'funcoes-encerrados', funcoesAberto:'fe1' }, T.renderAdmin);
add('funções especiais / caveiras estatísticas',  { ...cav, adminTab:'funcoes-estatisticas' }, T.renderAdmin);
add('funções especiais / caveiras individuais',   { ...cav, adminTab:'funcoes-individuais' }, T.renderAdmin);
add('funções especiais / relatório caveiras vazio',    { ...cav, funcoesDados:{ funcao:'caveira', eventos:[], config:{} } }, T.renderAdmin);
add('funções especiais / relatório nos batedores cai em eventos', { ...func, adminTab:'funcoes-relatorio-caveiras' }, T.renderAdmin);
add('funções especiais / individuais vazio',     { ...func, funcaoEspecial:'caveira', funcoesDados:{ funcao:'caveira', eventos:[] }, adminTab:'funcoes-individuais' }, T.renderAdmin);
add('funções especiais / caveiras vazio',        { ...func, funcaoEspecial:'caveira', funcoesDados:{ funcao:'caveira', eventos:[] }, adminTab:'funcoes-eventos' }, T.renderAdmin);
add('funções especiais / estatísticas vazio',    { ...func, funcaoEspecial:'caveira', funcoesDados:{ funcao:'caveira', eventos:[] }, adminTab:'funcoes-estatisticas' }, T.renderAdmin);
add('funções especiais / carregando',            { ...func, funcoesDados:null, funcoesCarregando:true, adminTab:'funcoes-eventos' }, T.renderAdmin);
add('funções especiais / erro',                  { ...func, funcoesErro:'Falha de conexão', adminTab:'funcoes-eventos' }, T.renderAdmin);

const LIMPO = {
  // A lista de eventos volta ao padrao entre um caso e outro: o card de
  // "proximo evento" depende dela, e um caso que a troca nao pode vazar
  // pro seguinte.
  events: eventos,
  convocacaoEventoId:null, convocacaoCampos:{}, convocacaoCopiado:false,
  convocacaoResponsavel:{}, convocacaoRespEstado:'pronto', convocacaoRespSalvando:false, convocacaoRespMsg:null,
  convocacaoEventoSalvando:false, convocacaoEventoMsg:null,
  newEventForm:null, newEventChamada:null, newEventTipo:null,
  convocacaoTextos:{}, convocacaoTextoEditando:null, convocacaoTextoRascunho:'', convocacaoTextoSalvando:false, convocacaoTextoMsg:null,
  newMemberGrau:null, newMemberCargo:null, editingMemberId:null, newMemberDestino:null, nivelSalvando:false, nivelErro:null,
  pinErro:null, pinVerificando:false,
  calendarioPinErro:null, calendarioPinVerificando:false,
  homeEventosAberto:false, homeEscopo:null, homeTipo:null, relatorioMembroFichaId:null,
  relatorioTipoDetalhe:null, insightEditandoRodadaId:null, calendarioOrganizarEtapa:null,
  insightResultado:null, insightAjusteMostrarAdicionar:false,
  insightAjusteDivisoesExpandidas:new Set(),
  relatorioFiltroDivisao:'todas',
  insightFiltroDataInicio:'', insightFiltroDataFim:'',
  calendarioEditandoData:null, insightMostrarDataCustom:false, insightDataEscolhida:'',
  calendarioAjustandoData:false, calendarioConfirmandoExclusao:false,
  relatorioParsed:null, relatorioColarStep:'texto', editingEventId:null,
  relatorioTextoOriginalExpandido:new Set(),
  reportData:presencas,
  newEventSelected:null, insightRankRodadaSelecionada:null,
  relIndMembroId:null, relIndDados:null, relIndCarregando:false, relIndErro:null,
  relIndFiltroInicio:'', relIndFiltroFim:'', relIndDivisoesAbertas:new Set(),
  relIndCopiado:false, relIndSelecionando:false, relIndMarcados:new Set(), relIndVarios:null,
  relIndVariosCarregando:false, relIndVariosErro:null, obrigatoriedadeAberta:null, calendarioDiasVazios:false,
  doacoesDados:null, doacoesDadosEscopo:null, doacoesErro:null, doacoesEventoId:null, doacoesMarcacoes:{}, doacoesExternas:[],
  doacoesMsg:null, doacoesSalvando:false, doacoesPeriodo:0,
  estoqueItemId:null, estoqueForm:null, estoqueSalvando:false, estoqueMsg:null, estoqueRelatorio:false, estoquePeriodo:0,
  estoqueAnularId:null, estoqueQtdExtrato:15,
  caixinhaDados:null, caixinhaDadosEscopo:null, caixinhaErro:null, caixinhaMes:null, caixinhaMembroIds:[],
  caixinhaValores:{}, caixinhaValoresTexto:{}, caixinhaInfo:{}, caixinhaMostrarAdicionar:false, caixinhaConfirmarRemover:false,
  caixinhaSalvando:false, caixinhaMsg:null, caixinhaPeriodo:0,
  caixinhaFinForm:null, caixinhaFinSalvando:false, caixinhaFinMsg:null, caixinhaFinConfirmarRemover:null,
  caixinhaFinSaldoTexto:'', caixinhaFinConfirmarSaldo:false,
  caixinhaFinQtdExtrato:15, caixinhaFinRelatorio:false, caixinhaFinPeriodo:0,
  roster:membros, newMemberEntrada:'', movMembroId:null, movTipo:null, movData:'', movMotivo:'', movSalvando:false, movErro:null, removerMembroId:null,
  movDestino:null, movForaDaRJ4:false, movRegionalDestino:'', movDivisaoDestino:'',
  grauMembroId:null, grauEscolhido:null, cargoEscolhido:null, grauSalvando:false, grauErro:null, preencherEntradasIds:null, entradasRascunho:{}, entradasSalvando:false, entradasMsg:null,
  movimentosDados:null, movimentosDadosEscopo:null, movimentosErro:null, movimentosPeriodo:0, movimentosDivisaoAberta:null,
  estoqueAdmDados:null, estoqueAdmCarregando:false, estoqueAdmErro:null, estoqueAdmForm:null,
  estoqueAdmSalvando:false, estoqueAdmMsg:null, estoqueAdmAnularId:null, estoqueAdmMovAberto:null, estoqueAdmAnuladosAbertos:null, estoqueAdmExcluirId:null, estoqueAdmRemoverId:null, estoqueAdmTipoAberto:null, estoqueAdmTipoCriar:null, estoqueAdmGrupoAberto:null,
  pendAdmForm:null, pendAdmMsg:null, pendAdmSalvando:false, pendAdmAberta:null, pendAdmConfirmar:null, pendAdmChegou:null,
  pendAdmCompras:false, pendAdmSelecao:null, pendAdmGrupoAberto:null,
  pendAdmReceber:null, pendAdmSugAberta:null, pendAdmSugRascunho:null, pendAdmKitAberto:null, pendAdmKitRascunho:null,
  registroLinhas:null, registroCarregando:false, registroErro:null, registroSoErros:false, registroDivisao:'', registroTemMais:false, registroMais:false,
  acoesSociaisDados:null, acoesSociaisDadosEscopo:null, acoesSociaisCarregando:false, acoesSociaisErro:null,
  acoesSociaisSalvando:false, acoesSociaisMsg:null, acaoSocialIdeiaForm:null, acaoSocialApagarId:null,
  acoesSociaisAno:null, acaoSocialMesAberto:null, acaoSocialAgendaForm:null, acaoSocialCriarEventoId:null, acoesSociaisLegenda:false, acaoSocialTextoForm:null, acaoSocialRascunhoConfirmar:false,
  relatorioGerarInicio:'', relatorioGerarFim:'', relatorioGerarMeses:1,
  carteirinhasExportar:null, carteirinhasMarcados:new Set(), carteirinhasCarregando:false, carteirinhasErro:null, carteirinhasProntas:null, carteirinhasCopiado:false, carteirinhasSimplificado:false, carteirinhasDivisoesAbertas:new Set(),
  carteirinhaMembroId:null, carteirinhaFicha:null, carteirinhaPct:null, carteirinhaCarregando:false, carteirinhaErro:null,
  carteirinhaForm:null, carteirinhaSalvando:false, carteirinhaMsg:null, carteirinhaFotoProcessando:false, aniversarios:null, aniversariosEscopo:null,
  funcaoEspecial:null, funcoesDados:null, funcoesCarregando:false, funcoesErro:null, funcoesSalvando:false, funcoesMsg:null,
  funcoesForm:null, funcoesAberto:null, funcoesRascunho:{}, funcoesCorrigindo:false, funcoesApagarId:null, funcoesPeriodo:0,
  gerarRelatorioAberto:null,
  pretendentesDados:null, pretendentesCarregando:false, pretendentesErro:null, pretendenteAberto:null, pretendenteSalvando:false,
  pretendenteConfirmar:null, pretendentesAprovadosAbertos:false, carteirinhaCadastro:null, pretendenteEditando:null,
  fichaWhatsApp:null, fichaWhatsAppErro:null, fichaWhatsAppEditando:null, fichaWhatsAppSalvando:false,
};
log('');
log('=== 2. desenhar cada tela e aba ===');
let falhas = 0, vazias = 0;
const paginas = [];
for (const c of casos) {
  Object.assign(state, LIMPO, c.patch);
  const app = novoEl('app');
  elementos.clear();
  elementos.set('app', app);
  try {
    await c.fn(app);
    let total = 0;
    for (const el of elementos.values()) total += (el.innerHTML || '').length;
    if (HTML) {
      const partes = [...elementos.entries()]
        .filter(([, el]) => el.innerHTML)
        .map(([id, el]) => `--- #${id} ---\n${el.innerHTML}`);
      paginas.push(`===== ${c.nome} =====\n${partes.join('\n')}`);
    }
    if (total < 50) { vazias++; log(`   VAZIA  ${c.nome} (${total} chars)`); }
    else log(`   ok     ${c.nome}  (${total} chars)`);
  } catch (e) {
    falhas++;
    log(`   ERRO   ${c.nome}: ${e.message}`);
    if (e.stack) log('          ' + (e.stack.split('\n')[1] || '').trim());
  }
}
log('');
log(`   ${casos.length} telas/abas | ${falhas} erro(s) | ${vazias} vazia(s)`);
log('');
log(falhasCarga + falhas + vazias === 0 ? 'TUDO OK' : 'HA PROBLEMAS - veja acima');

fs.writeFileSync(SAIDA, linhas.join('\n'), 'utf8');
if (HTML) fs.writeFileSync(HTML, paginas.join('\n\n'), 'utf8');
process.exit(falhasCarga + falhas + vazias === 0 ? 0 : 1);
