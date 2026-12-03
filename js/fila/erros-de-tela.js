// Os erros que acontecem na TELA do celular (17/11/2026): um botao que
// quebra, uma tela que nao desenha. Vao pro Registro (acao erroApp no
// Code.gs), com a tela em que a pessoa estava e o aparelho - assim da pra
// achar o que aconteceu mesmo quando ninguem sabe explicar.
//
// Desde 03/12/2026 vao pela fila do api.js (anotarErro), a mesma dos erros
// de conexao: sem internet, ficam guardados no celular e saem depois. Antes
// iam por sendBeacon, que sem internet se perdia.
//
// Os erros da planilha (a gravacao recusada, a internet que caiu) NAO vem
// por aqui: o api() ja cuida deles e marca com `daPlanilha`. O erro que o
// app ja anotou por conta propria vem com `jaAnotado`.
//
// Ligado nas quatro paginas: o app, a ficha, a Mesa e o Atualizar-cadastro.

import { anotarErro, enviarErrosPendentes } from '../nucleo/api.js';

// No maximo 5 por vez que a pagina e aberta, e o mesmo erro uma vez so.
const MAXIMO = 5;
const enviados = new Set();

// Ruido de navegador que nao diz nada: erro de script de outro site (o
// navegador esconde o texto) e o aviso do ResizeObserver.
function eRuido(msg) { return !msg || /^Script error\.?$/i.test(msg) || /ResizeObserver loop/i.test(msg); }

function mandar(mensagem) {
  const msg = String(mensagem || '').trim();
  if (eRuido(msg) || enviados.has(msg) || enviados.size >= MAXIMO) return;
  enviados.add(msg);
  try {
    anotarErro('tela', msg);
  } catch (e) { /* sem como avisar - e nao pode virar outro erro */ }
}

// Ligado uma vez, na partida da pagina. Tambem e a hora de mandar o que
// ficou guardado de outra vez, e de mandar de novo quando a internet volta.
export function ligarErrosDeTela() {
  window.addEventListener('error', (e) => {
    const onde = e.filename ? ' (' + String(e.filename).split('/').pop() + ':' + e.lineno + ')' : '';
    mandar((e.message || (e.error && e.error.message) || '') + onde);
  });
  window.addEventListener('unhandledrejection', (e) => {
    const r = e.reason;
    if (r && (r.daPlanilha || r.jaAnotado)) return;
    mandar(r && r.message ? r.message : String(r || ''));
  });
  window.addEventListener('online', () => { enviarErrosPendentes(); });
  enviarErrosPendentes();
}
