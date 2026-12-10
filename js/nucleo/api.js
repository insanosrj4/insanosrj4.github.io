// Transporte com o Apps Script: JSONP para ler, POST/beacon para gravar,
// e a credencial do organizador anexada nas acoes que gravam.

import { state } from './estado.js';
import { explicarFalha } from './falhas.js';
import { mostrarErro } from './util.js';

// O balao de erro de uma gravacao que falhou (ver nucleo/falhas.js). O erro
// continua subindo: a tela que chamou segue tratando do jeito dela.
function avisarFalha(action, params, erro) {
  const texto = explicarFalha(action, params, erro);
  if (texto && typeof document !== 'undefined') mostrarErro(texto.titulo, texto.motivo);
}

const API_URL = 'https://script.google.com/macros/s/AKfycbyotQH6FypFdkC6D42WQHszNiuG29wqIBal2jBcwXdoCsT-Om_0gyDxFE02hxfwrZegxw/exec';

// A API do Apps Script leva de 2 a 4s numa conexao boa. No 4G do celular
// passa disso com folga, entao o limite precisa ser generoso.
const READ_TIMEOUT = 20000;
const READ_RETRIES = 2;

// As mesmas acoes que o Code.gs recusa sem PIN (ver ACOES_PROTEGIDAS la).
// A lista esta escrita nos dois lados de proposito, e o backend e quem
// manda: aqui ela so evita gastar uma ida ate o servidor com uma requisicao
// que ja nasceria recusada. Se as duas sairem do ar uma da outra, quem
// perde e o app - a planilha continua protegida.
//
// "presenca" nao entra: a tela de confirmar e publica, sem PIN.
// "responsavel" e leitura, mas entra: devolve telefone, e so o organizador
// precisa dele.
const ACOES_PROTEGIDAS = [
  'eventoSalvar', 'eventoRemover', 'membroSalvar', 'membroRemover',
  'criarEventoDeTexto', 'criarEventosDeCalendario',
  'insightSalvar', 'insightRodadaAjustar', 'insightRodadaRemover',
  'insightMembroRemover', 'insightMembroReincluir',
  'responsavel', 'responsavelSalvar', 'textoChamadaSalvar',
  'doacoes', 'doacoesSalvar', 'caixinha', 'caixinhaSalvar', 'caixinhaRemover',
  'caixinhaLancamentoSalvar', 'caixinhaLancamentoRemover', 'membrosEntradaSalvar',
  'estoqueDoacoesMovimentar', 'estoqueDoacoesAnular',
  'membroMovimentar', 'movimentos', 'membroConfirmarGrau',
  'estoqueAdm', 'estoqueAdmMovimentar', 'estoqueAdmAnular', 'estoqueAdmTipo', 'estoqueAdmExcluir', 'estoqueAdmRemover',
  // As Pendencias do ADM (10/12/2026): so do Regional, como o estoque.
  'pendenciaAdmSalvar', 'pendenciaAdmSituacao', 'pendenciaAdmEntregar', 'pendenciaAdmChegou', 'pendenciaAdmExcluir',
  'pendenciaAdmReceber', 'pendenciaAdmKitSalvar', 'pendenciaAdmSugestaoCriar', 'pendenciaAdmSugestaoIgnorar',
  'acoesSociais', 'acaoSocialIdeiaSalvar', 'acaoSocialIdeiaRemover', 'acaoSocialAgendaSalvar',
  'acaoSocialAgendaRemover', 'acaoSocialTextoSalvar', 'acaoSocialTextoRemover', 'acoesSociaisImportar',
  'fichaMembro', 'fichaMembroSalvar', 'fichasVarias', 'aniversarios',
  'funcoesEspeciais', 'funcaoEventoSalvar', 'funcaoEventoStatus', 'funcaoEventoRemover', 'funcaoPresencasSalvar',
  'funcaoConfigSalvar',
  'pretendentes', 'pretendenteSituacao', 'pretendenteAprovar', 'pretendenteRemover', 'pretendenteEditar', 'fichaCadastro',
  // Quem recebe a ficha no WhatsApp (10/12/2026): telefone, ate pra ler.
  'fichaWhatsApp', 'fichaWhatsAppSalvar',
  // O Registro (17/11/2026): so o Regional le.
  'registro',
  // O liga/desliga do link Atualizar-cadastro (27/11/2026): so o Regional.
  'cadastroLinkSalvar',
  // O formulario oficial das Acoes Sociais (04/12/2026): so o Regional.
  'formularioSocial', 'formularioSocialBuscar',
  // O caderno do Painel Social (07/12/2026): so o Regional, ate pra ler.
  'painelSocial', 'painelSocialSalvar', 'painelSocialRemover', 'painelSocialMigrar',
];

// Anexa escopo+PIN quando a acao exige. Some do caminho nas demais, pra
// leitura publica continuar sendo leitura publica - o PIN nao precisa
// passear pela URL de quem so esta vendo a lista de eventos.
function comCredencial(action, params) {
  if (!ACOES_PROTEGIDAS.includes(action)) return params || {};
  const cred = state.pinAtual;
  return { ...(params || {}), escopo: cred ? cred.escopo : '', pin: cred ? cred.pin : '' };
}

function jsonp(url, timeoutMs) {
  return new Promise((resolve, reject) => {
    const cbName = 'cb_' + Math.random().toString(36).slice(2);
    const script = document.createElement('script');
    let timer = null;
    const cleanup = () => {
      clearTimeout(timer);
      delete window[cbName];
      script.remove();
    };
    window[cbName] = (data) => { cleanup(); resolve(data); };
    script.onerror = () => { cleanup(); reject(new Error('Falha de conexao')); };
    script.src = url + (url.includes('?') ? '&' : '?') + 'callback=' + cbName;
    document.body.appendChild(script);
    timer = setTimeout(() => {
      if (window[cbName]) { cleanup(); reject(new Error('A conexao demorou demais')); }
    }, timeoutMs);
  });
}

// Leitura e gravacao passam pelo mesmo caminho: o backend responde confirmando
// a operacao, entao nao e mais preciso gravar as cegas e reler para conferir.
// Lanca em caso de falha, em vez de devolver vazio - devolver vazio fazia o app
// confundir "nao consegui ler" com "nao tem nada salvo".
export async function api(action, params) {
  params = comCredencial(action, params);
  const query = Object.keys(params || {})
    .map(k => encodeURIComponent(k) + '=' + encodeURIComponent(params[k]))
    .join('&');
  const url = API_URL + '?action=' + encodeURIComponent(action) + (query ? '&' + query : '');

  let ultimoErro;
  let respondeu = false;
  for (let tentativa = 0; tentativa <= READ_RETRIES; tentativa++) {
    let r;
    try {
      r = await jsonp(url, READ_TIMEOUT);
    } catch (e) {
      ultimoErro = e;
      respondeu = false;
      console.error('Falha em', action, 'tentativa', tentativa + 1, e);
      continue;
    }
    if (r && r.ok) return r;
    respondeu = true;
    ultimoErro = new Error((r && r.erro) || 'A planilha recusou a operação');
    console.error('Recusado em', action, ultimoErro.message);
    // A planilha respondeu que NAO: tentar de novo da a mesma resposta, so
    // que 10 segundos depois. So a planilha ocupada (a trava) vale repetir.
    if (!/ocupada/i.test(ultimoErro.message)) break;
  }
  // Marca de erro da planilha: o reporte de erros de tela (fila/erros-de-tela.js) ignora.
  if (ultimoErro) ultimoErro.daPlanilha = true;
  // A planilha nem chegou a ver o pedido (sem internet, demorou demais, o
  // Google fora do ar): ela nao tem como anotar, entao o celular anota.
  // Quando ela respondeu "nao", quem anota e ela (executarERegistrar).
  if (!respondeu) anotarErro('conexao', ultimoErro && ultimoErro.message, action);
  avisarFalha(action, params, ultimoErro);
  throw ultimoErro;
}

// Rede de seguranca para quando a pagina esta sendo fechada: o sendBeacon e
// entregue pelo navegador mesmo depois da aba morrer. Nao da para conferir o
// resultado, mas e melhor que perder a marcacao.
export function apiBeacon(action, params) {
  if (!navigator.sendBeacon) return false;
  const corpo = JSON.stringify(Object.assign({ action: action }, comCredencial(action, params)));
  return navigator.sendBeacon(API_URL, new Blob([corpo], { type: 'text/plain;charset=utf-8' }));
}

// Usado so pela importacao de convocacao colada: o payload (lista de membros
// com status) pode passar do limite pratico de tamanho de uma URL de GET, ja
// que o api() normal manda tudo como query string. O doGet/doPost no Code.gs
// caem na mesma funcao executar(), entao o backend nao muda - so troca o
// transporte para um corpo JSON de verdade.
export async function apiPost(action, params) {
  // Sem header de Content-Type de proposito: o fetch entao manda como
  // "text/plain" (o mesmo que o sendBeacon acima ja usa), que o navegador
  // trata como requisicao simples e nao dispara preflight OPTIONS - o Apps
  // Script nao responde a OPTIONS, entao um POST com Content-Type
  // "application/json" explicito falharia por CORS.
  let respondeu = false;
  try {
    const r = await fetch(API_URL, {
      method: 'POST',
      body: JSON.stringify(Object.assign({ action: action }, comCredencial(action, params)))
    });
    const data = await r.json();
    respondeu = true;
    if (!data || !data.ok) throw new Error((data && data.erro) || 'A planilha recusou a operação');
    return data;
  } catch (e) {
    if (e && typeof e === 'object') e.daPlanilha = true;
    if (!respondeu) anotarErro('conexao', e && e.message, action);
    avisarFalha(action, params, e);
    throw e;
  }
}

// ========================================================================
// OS ERROS QUE A PLANILHA NAO VIU (03/12/2026)
// O Registro anota o que a planilha recusa (executarERegistrar). Mas tem
// erro que ela nunca fica sabendo: a internet que caiu, o pedido que
// demorou demais, o aviso que o proprio app levanta, o defeito de tela.
// Esses o celular anota aqui e manda pro Registro (acao erroApp).
//
// Sem internet nao ha como mandar na hora, entao a lista fica guardada no
// celular (localStorage) e sai quando der: logo em seguida, quando a
// internet volta ('online') ou na proxima vez que o app abre. Cada um vai
// com a hora em que aconteceu.
// ========================================================================
const CHAVE_PENDENTES = 'insanos-erros-para-o-registro';
// O bastante pra uma tarde sem internet; mais que isso fica so o mais novo.
const MAXIMO_PENDENTES = 20;
const ENVIO_TIMEOUT = 20000;

// As paginas de fora do app (ficha, Mesa, Atualizar-cadastro) dizem o nome
// delas; no app, a tela vem do state.
let paginaAtual = '';
export function definirPagina(nome) { paginaAtual = String(nome || ''); }
function telaAtual() {
  if (paginaAtual) return paginaAtual;
  return [state.view, state.view === 'admin' ? state.adminTab : ''].filter(Boolean).join(' · ');
}

// "Android 14 · Chrome", "iPhone iOS 17 · Safari", "Windows · Edge".
export function aparelhoCurto(ua) {
  const t = String(ua || '');
  const android = /Android (\d+)/.exec(t);
  const ios = /(iPhone|iPad).*? OS (\d+)/.exec(t);
  const sistema = android ? 'Android ' + android[1] : ios ? ios[1] + ' iOS ' + ios[2]
    : /Windows/.test(t) ? 'Windows' : /Mac OS/.test(t) ? 'Mac' : /Linux/.test(t) ? 'Linux' : 'Outro';
  const navegador = /SamsungBrowser/.test(t) ? 'Samsung' : /Edg\//.test(t) ? 'Edge' : /OPR\//.test(t) ? 'Opera'
    : /Firefox|FxiOS/.test(t) ? 'Firefox' : /Chrome|CriOS/.test(t) ? 'Chrome' : /Safari/.test(t) ? 'Safari' : 'Outro';
  return sistema + ' · ' + navegador;
}

function lerPendentes() {
  try {
    const l = JSON.parse(localStorage.getItem(CHAVE_PENDENTES) || '[]');
    return Array.isArray(l) ? l : [];
  } catch (e) { return []; }
}
function gravarPendentes(lista) {
  try { localStorage.setItem(CHAVE_PENDENTES, JSON.stringify(lista.slice(-MAXIMO_PENDENTES))); } catch (e) { /* sem espaco: paciencia */ }
}

// "03/12 às 14:32", a hora do celular em que aconteceu.
function quandoFoi(ms) {
  const d = new Date(ms);
  const p = n => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} às ${p(d.getHours())}:${p(d.getMinutes())}`;
}

// tipo: 'conexao' (a planilha nao respondeu), 'app' (o proprio app achou o
// problema) ou 'tela' (defeito de tela). `acao` e a da planilha que se
// tentava, quando houver. O mesmo erro, na mesma tela, so soma "vezes".
export function anotarErro(tipo, mensagem, acao) {
  const msg = String(mensagem || '').trim().slice(0, 300);
  if (!msg || acao === 'erroApp' || typeof localStorage === 'undefined') return;
  const tela = telaAtual();
  const lista = lerPendentes();
  const igual = lista.find(x => x.tipo === tipo && x.mensagem === msg && x.acao === (acao || '') && x.tela === tela);
  if (igual) igual.vezes = (Number(igual.vezes) || 1) + 1;
  else {
    lista.push({ tipo, mensagem: msg, acao: acao || '', tela, escopo: state.adminEscopo || '',
      aparelho: aparelhoCurto(typeof navigator !== 'undefined' ? navigator.userAgent : ''), em: Date.now(), vezes: 1 });
  }
  gravarPendentes(lista);
  enviarErrosPendentes();
}

// Um erro que uma tela pegou (o catch) e mostrou do jeito dela (03/12/2026).
// Se veio da planilha, ela ja anotou; se foi a internet, o api() ja anotou;
// se o app ja anotou, marcou jaAnotado. O que sobra e DEFEITO do app: algo
// que devia funcionar e nao funcionou. `onde` diz o que se fazia, quando a
// tela sozinha nao basta ("Foto da carteirinha").
export function anotarErroPego(e, onde) {
  if (e && (e.daPlanilha || e.jaAnotado)) return;
  const msg = (e && e.message) || (e && e.type ? 'evento ' + e.type : String(e || 'erro sem mensagem'));
  anotarErro('tela', onde ? onde + ': ' + msg : msg);
  try { if (e && typeof e === 'object') e.jaAnotado = true; } catch (x) { /* objeto travado: paciencia */ }
}

async function mandarUm(e) {
  const corpo = { action: 'erroApp', tipo: e.tipo, mensagem: e.mensagem, acao: e.acao, tela: e.tela, escopo: e.escopo,
    aparelho: e.aparelho, quando: quandoFoi(e.em), atraso: Math.max(0, Math.round((Date.now() - e.em) / 60000)), vezes: e.vezes };
  const parar = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = parar ? setTimeout(() => parar.abort(), ENVIO_TIMEOUT) : null;
  try {
    const r = await fetch(API_URL, { method: 'POST', body: JSON.stringify(corpo), signal: parar ? parar.signal : undefined });
    const data = await r.json();
    return !!(data && data.ok);
  } catch (err) {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

// Manda os guardados, um por vez, do mais antigo pro mais novo. Parou num
// que nao foi? Para tudo e tenta de novo na proxima chance. Nunca avisa
// nada na tela: e o bastidor do Registro, nao e coisa de quem esta usando.
let enviandoPendentes = false;
export async function enviarErrosPendentes() {
  if (enviandoPendentes || typeof localStorage === 'undefined') return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  enviandoPendentes = true;
  try {
    for (;;) {
      const primeiro = lerPendentes()[0];
      if (!primeiro) break;
      if (!(await mandarUm(primeiro))) break;
      gravarPendentes(lerPendentes().filter(x => !(x.em === primeiro.em && x.mensagem === primeiro.mensagem)));
    }
  } finally {
    enviandoPendentes = false;
  }
}
