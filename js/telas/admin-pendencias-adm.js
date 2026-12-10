// Pendencias do ADM Regional (10/12/2026): o que o Regional tem de entregar
// e as tarefas soltas do ADM. Tres abas: Abertas, Por integrante e
// Resolvidas. As regras (o aviso de estoque, a ordem, a lista de compras)
// moram em dominio/pendencias-adm.js; os dados vem junto com o Estoque ADM
// (state.estoqueAdmDados, carregado por carregarEstoqueAdm). Ver
// PLANO-PENDENCIAS-ADM.md.

import { anotarErroPego, api } from '../nucleo/api.js';
import { guardarEstoqueAdm } from '../dados/carregar.js';
import { palpiteTipoMaterialAdm, quantidadeEstoqueAdm, tiposMaterialAdm } from '../dominio/estoque-adm.js';
import { TAMANHO_MAXIMO_OBS_PENDENCIA, TAMANHO_MAXIMO_TAREFA, chavesDosKits, coberturaPendencias, devolucoesAbertas, entregasPossiveis, faltaDe, kitDe, listaDeCompras, nomeDaPendencia, nomeDoKit, ordenarAbertas, pendenciasPorDestino, rascunhoDaSugestao, resolvidasEmOrdem, resumoPendencias, situacaoDoPrazo, textoListaDeCompras, textoPrazo, textoResumoPendencias, textoSugestao } from '../dominio/pendencias-adm.js';
import { escoposEmOrdemDeExibicao } from '../nucleo/config.js';
import { genId, state } from '../nucleo/estado.js';
import { render } from '../nucleo/render.js';
import { copiarTexto, dataDoCampoOuAvisar, escapeHtml, formatDataBR, ordenarPorHierarquia } from '../nucleo/util.js';

function dados() { return state.estoqueAdmDados || { itens: [], movimentos: [], pendencias: [] }; }
function pendencias() { return dados().pendencias || []; }
function cobertura() { return coberturaPendencias(pendencias(), dados().itens); }
const porId = (id) => pendencias().find(p => p.id === id);

// Tudo o que fica pela metade quando se sai da secao.
export function fecharPendenciasAdm() {
  state.pendAdmForm = null;
  state.pendAdmMsg = null;
  state.pendAdmAberta = null;
  state.pendAdmConfirmar = null;
  state.pendAdmChegou = null;
  state.pendAdmCompras = false;
  state.pendAdmSelecao = null;
  state.pendAdmGrupoAberto = null;
  state.pendAdmReceber = null;
  state.pendAdmSugAberta = null;
  state.pendAdmSugRascunho = null;
  state.pendAdmKitAberto = null;
  state.pendAdmKitRascunho = null;
}

function aviso() {
  const m = state.pendAdmMsg;
  if (!m) return '';
  return `<div class="alert ${m.ok ? 'ok' : ''}" style="margin-bottom:14px;"><div class="alert-msg">${escapeHtml(m.texto)}</div></div>`;
}

// "Costa · Barra": o nome de quem recebe e, se for integrante, a divisao
// dele hoje (a gravada e so o nome).
function paraQuem(p) {
  if (!p.destinoTipo) return '';
  if (p.destinoTipo === 'membro') {
    const m = state.roster.find(x => x.id === p.destinoId);
    const divisao = m && m.divisao ? m.divisao.replace(/ - RJ4$/, '') : '';
    return [p.destinoNome, divisao].filter(Boolean).join(' · ');
  }
  return p.destinoNome;
}

// ---------- uma linha da lista ----------

// O selo da direita: o aviso de estoque (entrega), 'a receber'
// (devolucao) ou nada (tarefa).
function seloEstoque(p, c) {
  if (p.tipo === 'devolucao') return { icone: '🔄', classe: 'receber', texto: 'a receber' };
  if (p.tipo !== 'entrega' || !c) return { icone: '📝', classe: 'tarefa', texto: '' };
  if (c.cobre >= c.falta) return { icone: '✅', classe: 'tem', texto: 'tem no estoque' };
  if (p.situacao === 'encomendado') {
    return { icone: '🛒', classe: 'encomendado', texto: `encomendado${p.encomendadoEm ? ' ' + formatDataBR(p.encomendadoEm).slice(0, 5) : ''}${c.cobre ? ` · tem ${c.cobre}` : ''}` };
  }
  if (c.estado === 'parte') return { icone: '⚠️', classe: 'parte', texto: `tem ${c.cobre} de ${c.falta}` };
  if (c.estado === 'sem-material') return { icone: '❌', classe: 'nao', texto: 'não está no estoque' };
  return { icone: '❌', classe: 'nao', texto: 'não tem' };
}

function linhaPendencia(p, cob) {
  const c = cob[p.id];
  const selo = seloEstoque(p, c);
  const prazo = situacaoDoPrazo(p);
  const textoDoPrazo = textoPrazo(p);
  const falta = faltaDe(p);
  const selecionando = !!state.pendAdmSelecao;
  const selecionavel = selecionando && c && c.cobre > 0;
  const marcada = selecionando && state.pendAdmSelecao.includes(p.id);
  const aberta = !selecionando && state.pendAdmAberta === p.id;
  const nome = nomeDaPendencia(p) + (p.tipo === 'entrega' && p.entregue ? ` (faltam ${falta})` : '');
  const meta = [paraQuem(p), textoDoPrazo ? `<span class="pend-adm-prazo ${prazo.estado}">${escapeHtml(textoDoPrazo)}</span>` : '']
    .filter(Boolean).map((t, i) => i === 0 ? escapeHtml(t) : t).join(' · ');
  const acao = selecionando ? (selecionavel ? 'pend-adm-marcar' : '') : 'pend-adm-abrir';
  return `
    <button class="pend-adm-linha${aberta ? ' aberta' : ''}${prazo.estado === 'atrasada' ? ' atrasada' : ''}${selecionando && !selecionavel ? ' apagada' : ''}${marcada ? ' marcada' : ''}"
      ${acao ? `data-action="${acao}"` : 'disabled'} data-id="${escapeHtml(p.id)}" aria-expanded="${aberta}">
      <span class="pend-adm-icone">${selecionando ? (marcada ? '☑️' : selecionavel ? '⬜' : selo.icone) : selo.icone}</span>
      <span class="pend-adm-texto">
        <span class="pend-adm-nome">${escapeHtml(nome)}</span>
        ${meta ? `<span class="pend-adm-meta">${meta}</span>` : ''}
      </span>
      ${selo.texto ? `<span class="pend-adm-selo ${selo.classe}">${escapeHtml(selo.texto)}</span>` : ''}
    </button>
    ${aberta ? detalhePendencia(p, c) : ''}
  `;
}

function botao(acao, id, rotulo, classe = 'secondary') {
  return `<button class="btn ${classe} pend-adm-botao" data-action="${acao}" data-id="${escapeHtml(id)}" ${state.pendAdmSalvando ? 'disabled' : ''}>${rotulo}</button>`;
}

// A pergunta de confirmacao, no lugar dos botoes.
function confirmacao(texto, acaoSim, rotuloSim, id, perigo = false) {
  const travado = state.pendAdmSalvando ? 'disabled' : '';
  return `
    <div class="alert" style="margin:8px 0 0;"><div class="alert-msg">${texto}</div>
      <div class="row-gap" style="margin-top:8px;">
        <button class="btn ${perigo ? 'danger' : ''}" data-action="${acaoSim}" data-id="${escapeHtml(id || '')}" ${travado}>${state.pendAdmSalvando ? 'Salvando…' : rotuloSim}</button>
        <button class="btn secondary" data-action="pend-adm-cancelar" ${travado}>Cancelar</button>
      </div>
    </div>`;
}

function detalhePendencia(p, c) {
  const conf = state.pendAdmConfirmar && state.pendAdmConfirmar.id === p.id ? state.pendAdmConfirmar : null;
  const chegou = state.pendAdmChegou && state.pendAdmChegou.id === p.id ? state.pendAdmChegou : null;
  const linhas = [
    p.observacao ? `<div>📝 ${escapeHtml(p.observacao)}</div>` : '',
    p.tipo === 'entrega' && p.entregue ? `<div>📦 Já entregue: ${p.entregue} de ${p.quantidade}</div>` : '',
    p.prazo ? `<div>⏰ Prazo: ${escapeHtml(formatDataBR(p.prazo))}</div>` : '',
    p.encomendadoEm ? `<div>🛒 Encomendado em ${escapeHtml(formatDataBR(p.encomendadoEm))}</div>` : '',
    p.criadaEm ? `<div class="pend-adm-quando">Anotada em ${escapeHtml(formatDataBR(p.criadaEm.slice(0, 10)))}</div>` : '',
  ].join('');
  let acoes;
  const recebendo = state.pendAdmReceber && !state.pendAdmReceber.grupo && state.pendAdmReceber.ids.includes(p.id);
  if (recebendo) {
    acoes = painelReceber();
  } else if (conf) {
    acoes = conf.tipo === 'entregar'
      ? confirmacao(`Entregar <b>${conf.quantidade} ${escapeHtml(c.material.nome)}</b> para <b>${escapeHtml(p.destinoNome)}</b>? Lança a saída no Estoque ADM.`, 'pend-adm-entregar', '📦 Entregar', p.id)
      : conf.tipo === 'fora'
        ? confirmacao('Marcar como entregue <b>sem mexer no estoque</b>? Use quando o item não passou pelo Estoque ADM.', 'pend-adm-fora', 'Marcar entregue', p.id)
        : confirmacao('Excluir esta pendência? Ela some da lista. Fica anotado no 📜 Registros.', 'pend-adm-excluir', 'Excluir', p.id, true);
  } else if (chegou) {
    acoes = `
      <div class="pend-adm-chegou">
        <div class="field" style="margin:0 0 8px;"><label>Quantas chegaram?</label>
          <input type="text" inputmode="numeric" maxlength="6" data-pend-adm-chegou="1" value="${escapeHtml(chegou.quantidade)}"></div>
        <div class="fin-explica" style="margin:0 0 8px;">Lança a entrada no Estoque ADM${c && c.material ? '' : ' (e cadastra o material lá)'}. Pode ser mais que o da pendência — o resto fica no estoque.</div>
        <div class="row-gap">
          <button class="btn" data-action="pend-adm-chegou" data-id="${escapeHtml(p.id)}" ${state.pendAdmSalvando ? 'disabled' : ''}>${state.pendAdmSalvando ? 'Salvando…' : '📥 Confirmar chegada'}</button>
          <button class="btn secondary" data-action="pend-adm-cancelar">Cancelar</button>
        </div>
      </div>`;
  } else if (p.tipo === 'tarefa') {
    acoes = `<div class="pend-adm-acoes">${botao('pend-adm-concluir', p.id, '✅ Concluir', '')}${botao('pend-adm-editar', p.id, '✏️ Editar')}${botao('pend-adm-excluir-pedir', p.id, '🗑️ Excluir')}</div>`;
  } else if (p.tipo === 'devolucao') {
    acoes = `<div class="pend-adm-acoes">${botao('pend-adm-receber-abrir', p.id, '🔄 Recebido', '')}${botao('pend-adm-editar', p.id, '✏️ Editar')}${botao('pend-adm-excluir-pedir', p.id, '🗑️ Excluir')}</div>`;
  } else {
    const falta = c ? c.falta : faltaDe(p);
    const cobre = c ? c.cobre : 0;
    acoes = `<div class="pend-adm-acoes">
      ${cobre > 0 ? botao('pend-adm-entregar-pedir', p.id, `📦 Entregar ${cobre}${cobre < falta ? ` agora (fica ${falta - cobre})` : ''}`, '') : ''}
      ${cobre < falta && p.situacao === 'aberta' ? botao('pend-adm-encomendar', p.id, '🛒 Encomendado') : ''}
      ${cobre < falta ? botao('pend-adm-chegou-abrir', p.id, '📥 Chegou') : ''}
      ${p.situacao === 'encomendado' ? botao('pend-adm-desencomendar', p.id, '↩️ Não foi encomendado') : ''}
      ${botao('pend-adm-fora-pedir', p.id, '✋ Entregue fora do estoque')}
      ${botao('pend-adm-editar', p.id, '✏️ Editar')}
      ${botao('pend-adm-excluir-pedir', p.id, '🗑️ Excluir')}
    </div>`;
  }
  return `<div class="pend-adm-detalhe">${linhas}${acoes}</div>`;
}

// O "Recebido" (uma devolucao ou todas de um integrante): item a item, se
// volta pro estoque. Sim lanca a ENTRADA no Estoque ADM.
function painelReceber() {
  const r = state.pendAdmReceber;
  const travado = state.pendAdmSalvando ? 'disabled' : '';
  const itens = r.ids.map(porId).filter(Boolean);
  return `
    <div class="pend-adm-receber">
      <div class="fin-explica" style="margin:0 0 8px;">Volta pro Estoque ADM? <b>Sim</b> lança a entrada (pode ser usado de novo). <b>Não</b> só marca como recebido (ex.: colete que vai ser guardado à parte).</div>
      ${itens.map(p => `
        <div class="pend-adm-receber-item">
          <span>${escapeHtml(nomeDaPendencia(p))}</span>
          <span class="pend-adm-sim-nao">
            <button class="chip-option ${r.volta[p.id] ? 'active' : ''}" data-action="pend-adm-receber-volta" data-id="${escapeHtml(p.id)}" data-value="sim">Volta</button>
            <button class="chip-option ${r.volta[p.id] ? '' : 'active'}" data-action="pend-adm-receber-volta" data-id="${escapeHtml(p.id)}" data-value="nao">Não volta</button>
          </span>
        </div>`).join('')}
      <div class="row-gap" style="margin-top:10px;">
        <button class="btn" data-action="pend-adm-receber" ${travado}>${state.pendAdmSalvando ? 'Salvando…' : `🔄 Confirmar ${itens.length === 1 ? 'recebido' : `${itens.length} recebidos`}`}</button>
        <button class="btn secondary" data-action="pend-adm-cancelar" ${travado}>Cancelar</button>
      </div>
    </div>`;
}

// ---------- o formulario (nova e editar) ----------

function novoForm(tipo) {
  return {
    id: '', tipo, materialId: '', materialNome: '', quantidade: '1',
    destinoTipo: tipo === 'tarefa' ? '' : 'membro', destinoId: '', prazo: '', observacao: '',
  };
}

function formDaPendencia(p) {
  const comMaterial = p.tipo !== 'tarefa';
  // Quem ja saiu do cadastro (a devolucao, ou a entrega de quem foi
  // desligado depois) fica fixo: o servidor mantem o gravado.
  const sumiu = p.destinoTipo === 'membro' && !state.roster.some(m => m.id === p.destinoId);
  return {
    id: p.id, tipo: p.tipo,
    materialId: comMaterial ? (p.materialId || 'outro') : '',
    materialNome: !comMaterial || !p.materialId ? p.material : '',
    quantidade: String(p.quantidade || 1), destinoTipo: p.destinoTipo || '', destinoId: p.destinoId || '',
    destinoFixo: sumiu ? p.destinoNome : '',
    prazo: p.prazo ? formatDataBR(p.prazo) : '', observacao: p.observacao || '',
  };
}

function opcoesIntegrantes(escolhido) {
  const grupos = {};
  ordenarPorHierarquia(state.roster).forEach(m => {
    const divisao = m.divisao || 'Sem divisão';
    (grupos[divisao] = grupos[divisao] || []).push(m);
  });
  return Object.keys(grupos).sort().map(divisao => `
    <optgroup label="${escapeHtml(divisao)}">
      ${grupos[divisao].map(m => `<option value="${escapeHtml(m.id)}" ${m.id === escolhido ? 'selected' : ''}>${escapeHtml(m.nome)}${m.grau ? ` (${escapeHtml(m.grau)})` : ''}</option>`).join('')}
    </optgroup>
  `).join('');
}

const divisoesDestino = () => escoposEmOrdemDeExibicao().filter(e => e.chave !== 'regional');

// O primeiro da lista vira o escolhido, se o escolhido nao esta nela - senao
// o celular mostra um e o app manda outro.
function acertarDestino(f) {
  if (f.destinoTipo === 'membro' && !state.roster.some(m => m.id === f.destinoId)) {
    f.destinoId = (ordenarPorHierarquia(state.roster)[0] || {}).id || '';
  }
  if (f.destinoTipo === 'divisao' && !divisoesDestino().some(e => e.chave === f.destinoId)) {
    f.destinoId = (divisoesDestino()[0] || {}).chave || '';
  }
  if (!f.destinoTipo) f.destinoId = '';
}

function campoDestino(f) {
  const rotulo = f.tipo === 'devolucao' ? 'Quem devolve' : 'Para quem';
  if (f.destinoFixo) {
    return `
      <label>${rotulo}</label>
      <div class="pend-adm-fixo">👤 ${escapeHtml(f.destinoFixo)} <small>(saiu do cadastro)</small></div>`;
  }
  acertarDestino(f);
  const opcoes = f.tipo === 'tarefa' ? [['', 'Ninguém'], ['membro', 'Integrante'], ['divisao', 'Divisão']] : [['membro', 'Integrante'], ['divisao', 'Divisão']];
  return `
    <label>${rotulo}</label>
    <div class="pend-adm-destinos" style="grid-template-columns:repeat(${opcoes.length}, 1fr);">
      ${opcoes.map(([v, r]) => `<button class="chip-option ${f.destinoTipo === v ? 'active' : ''}" data-action="pend-adm-destino" data-value="${v}">${r}</button>`).join('')}
    </div>
    ${f.destinoTipo ? `
      <div class="field">
        <select data-pend-adm="destinoId" aria-label="${f.destinoTipo === 'divisao' ? 'Qual divisão' : 'Qual integrante'}">
          ${f.destinoTipo === 'divisao'
            ? divisoesDestino().map(e => `<option value="${e.chave}" ${e.chave === f.destinoId ? 'selected' : ''}>${escapeHtml(e.nome)}</option>`).join('')
            : opcoesIntegrantes(f.destinoId)}
        </select>
      </div>` : ''}
  `;
}

function campoMaterial(f) {
  const itens = dados().itens || [];
  if (!itens.length && f.materialId !== 'outro') f.materialId = 'outro';
  if (f.materialId && f.materialId !== 'outro' && !itens.some(x => x.id === f.materialId)) f.materialId = itens.length ? itens[0].id : 'outro';
  if (!f.materialId) f.materialId = itens.length ? itens[0].id : 'outro';
  return `
    <div class="field">
      <label>Material</label>
      <select data-pend-adm="materialId">
        ${itens.map(x => `<option value="${escapeHtml(x.id)}" ${x.id === f.materialId ? 'selected' : ''}>${escapeHtml(x.nome)} — ${Number(x.quantidade) ? `${x.quantidade} no estoque` : 'zerado'}</option>`).join('')}
        <option value="outro" ${f.materialId === 'outro' ? 'selected' : ''}>✏️ Outro (ainda não está no estoque)</option>
      </select>
    </div>
    ${f.materialId === 'outro' ? `<div class="field"><label>Nome do material</label><input type="text" maxlength="60" data-pend-adm="materialNome" value="${escapeHtml(f.materialNome)}" placeholder="Ex.: Camisa oficial G"></div>` : ''}
    <div class="field"><label>Quantidade</label><input type="text" inputmode="numeric" maxlength="6" data-pend-adm="quantidade" value="${escapeHtml(f.quantidade)}" placeholder="1"></div>
  `;
}

function formulario() {
  const f = state.pendAdmForm;
  if (!f) return '';
  return `
    <div class="card pend-adm-form ${f.tipo}">
      <div class="painel-titulo">${f.id ? '✏️ Editar pendência' : '➕ Nova pendência'}</div>
      ${f.id ? '' : `
        <div class="pend-adm-destinos" style="grid-template-columns:repeat(3, 1fr); margin-bottom:12px;">
          <button class="chip-option ${f.tipo === 'entrega' ? 'active' : ''}" data-action="pend-adm-form-tipo" data-value="entrega">📦 Entregar</button>
          <button class="chip-option ${f.tipo === 'devolucao' ? 'active' : ''}" data-action="pend-adm-form-tipo" data-value="devolucao">🔄 Receber</button>
          <button class="chip-option ${f.tipo === 'tarefa' ? 'active' : ''}" data-action="pend-adm-form-tipo" data-value="tarefa">📝 Tarefa</button>
        </div>`}
      ${f.tipo !== 'tarefa' ? campoMaterial(f) : `
        <div class="field"><label>O que fazer</label><input type="text" maxlength="${TAMANHO_MAXIMO_TAREFA}" data-pend-adm="materialNome" value="${escapeHtml(f.materialNome)}" placeholder="Ex.: cobrar o patch do evento"></div>`}
      ${campoDestino(f)}
      <div class="field"><label>Prazo (opcional)</label><input type="text" inputmode="numeric" maxlength="10" class="campo-data" id="pend-adm-prazo" data-pend-adm="prazo" value="${escapeHtml(f.prazo)}" placeholder="dd/mm/aaaa"></div>
      <div class="field"><label>Observação (opcional)</label><textarea rows="2" maxlength="${TAMANHO_MAXIMO_OBS_PENDENCIA}" data-pend-adm="observacao" placeholder="Ex.: tamanho G, prometi pro evento de sábado…">${escapeHtml(f.observacao)}</textarea></div>
      <div class="row-gap">
        <button class="btn" style="flex:1;" data-action="pend-adm-salvar" ${state.pendAdmSalvando ? 'disabled' : ''}>${state.pendAdmSalvando ? 'Salvando…' : 'Salvar'}</button>
        <button class="btn secondary" data-action="pend-adm-form-fechar">Cancelar</button>
      </div>
    </div>
  `;
}

// ---------- 🛒 O que encomendar ----------

function cardCompras() {
  if (!state.pendAdmCompras) return '';
  const lista = listaDeCompras(pendencias(), dados().itens);
  const total = lista.reduce((s, x) => s + x.quantidade, 0);
  return `
    <div class="card pend-adm-compras">
      <div class="painel-titulo">🛒 O que encomendar</div>
      <div class="fin-explica">O que as pendências pedem e o estoque não cobre, somado por material. As já encomendadas ficam de fora.</div>
      ${lista.length ? `
        ${lista.map(x => `<div class="estoque-adm-item pend-adm-compra"><b>${escapeHtml(x.nome)}</b><strong>${x.quantidade} un</strong></div>`).join('')}
        <div class="doacao-total" style="margin-top:8px;">${lista.length} ${lista.length === 1 ? 'material' : 'materiais'} · ${total} ${total === 1 ? 'unidade' : 'unidades'}</div>
        ${state.pendAdmConfirmar && state.pendAdmConfirmar.tipo === 'encomendar-tudo'
          ? confirmacao(`Marcar as ${lista.reduce((s, x) => s + x.ids.length, 0)} pendências desta lista como <b>encomendadas</b> (com a data de hoje)?`, 'pend-adm-encomendar-tudo', '🛒 Marcar', '')
          : `<div class="row-gap" style="margin-top:10px;">
              <button class="btn secondary" style="flex:1;" data-action="pend-adm-compras-copiar">📋 WhatsApp</button>
              <button class="btn" style="flex:1;" data-action="pend-adm-encomendar-tudo-pedir">🛒 Marcar tudo como encomendado</button>
            </div>`}
      ` : '<div class="empty">Nada a encomendar: o estoque cobre tudo, ou já está encomendado.</div>'}
    </div>
  `;
}

// ---------- a selecao (entrega em lote) ----------

function barraSelecao(cob) {
  const itens = entregasPossiveis(state.pendAdmSelecao, cob);
  const total = itens.reduce((s, x) => s + x.quantidade, 0);
  const lote = state.pendAdmConfirmar && state.pendAdmConfirmar.tipo === 'lote';
  return `
    <div class="pend-adm-selecao">
      <div class="fin-explica" style="margin:0 0 8px;">Toque nas pendências que vai entregar agora. Só aparecem as que têm estoque.</div>
      ${lote ? confirmacaoLote(state.pendAdmConfirmar.itens) : `
        <div class="row-gap">
          <button class="btn" style="flex:1;" data-action="pend-adm-lote-pedir" ${itens.length ? '' : 'disabled'}>📦 Entregar ${itens.length ? `${itens.length} (${total} un)` : 'selecionadas'}</button>
          <button class="btn secondary" data-action="pend-adm-selecionar">Cancelar</button>
        </div>`}
    </div>
  `;
}

function confirmacaoLote(itens) {
  const total = itens.reduce((s, x) => s + x.quantidade, 0);
  const lista = itens.map(x => {
    const p = porId(x.id);
    return p ? `<li>${x.quantidade} ${escapeHtml(p.material)} → ${escapeHtml(p.destinoNome)}</li>` : '';
  }).join('');
  return confirmacao(`Entregar <b>${itens.length} ${itens.length === 1 ? 'pendência' : 'pendências'} (${total} un)</b>? Cada uma lança a saída no Estoque ADM, pra quem ela é.<ul class="pend-adm-lote">${lista}</ul>`,
    'pend-adm-lote', '📦 Entregar tudo', '');
}

// ---------- as abas ----------

function avisoServidorAntigo() {
  return `<div class="alert"><div class="alert-msg">A planilha ainda não conhece as Pendências. Falta publicar a nova versão do Apps Script (Implantar › Gerenciar implantações › Nova versão).</div></div>`;
}

function renderAbertas() {
  const cob = cobertura();
  const lista = ordenarAbertas(pendencias(), cob);
  const r = resumoPendencias(pendencias(), dados().itens);
  const selecionando = !!state.pendAdmSelecao;
  return `
    ${aviso()}
    <div class="pc-colunas"><div>
      <div class="card">
        <div class="painel-titulo">📌 Pendências ADM</div>
        <div class="fin-subtitulo">Regional RJ4</div>
        <div class="doacao-total">${escapeHtml(textoResumoPendencias(r))}</div>
        <div class="row-gap no-print" style="margin-top:12px; flex-wrap:wrap;">
          <button class="btn ${state.pendAdmForm && !state.pendAdmForm.id ? '' : 'secondary'}" style="flex:1;" data-action="pend-adm-nova">➕ Nova</button>
          <button class="btn ${state.pendAdmCompras ? '' : 'secondary'}" style="flex:1;" data-action="pend-adm-compras">🛒 O que encomendar</button>
        </div>
        ${r.prontas ? `<button class="btn ${selecionando ? '' : 'secondary'} block" style="margin-top:8px;" data-action="pend-adm-selecionar">☑️ ${selecionando ? 'Selecionando…' : 'Entregar várias de uma vez'}</button>` : ''}
      </div>
      ${formulario()}
      ${cardCompras()}
    </div><div>
      ${cardSugestoes()}
      <div class="card pend-adm-lista">
        <div class="painel-titulo">Abertas</div>
        ${selecionando ? barraSelecao(cob) : ''}
        ${lista.length ? lista.map(p => linhaPendencia(p, cob)).join('') : '<div class="empty">Nada pendente. Toque em ➕ Nova para anotar.</div>'}
      </div>
      ${cardAReceber(cob)}
    </div></div>
  `;
}

// 🔄 A receber: as devolucoes, separadas das entregas. Some quando nao ha.
function cardAReceber(cob) {
  const lista = devolucoesAbertas(pendencias());
  if (!lista.length) return '';
  return `
    <div class="card pend-adm-lista pend-adm-a-receber">
      <div class="painel-titulo">🔄 A receber</div>
      <div class="fin-explica">O que quem saiu do clube tem de devolver.</div>
      ${lista.map(p => linhaPendencia(p, cob)).join('')}
    </div>`;
}

// ---------- 💡 Sugestoes (os kits) ----------
// O que o servidor anotou quando alguem entrou, subiu de grau ou saiu.
// Tocar abre o rascunho: um item por linha do kit, com o material do estoque
// ja escolhido quando da (o tamanho da camisa se troca ali).

const ICONE_SUGESTAO = { entrada: '🟢', grau: '⬆️', saida: '🚪' };

function cardSugestoes() {
  const lista = dados().sugestoes || [];
  if (!lista.length) return '';
  return `
    <div class="card pend-adm-sugestoes">
      <div class="painel-titulo">💡 Sugestões (${lista.length})</div>
      <div class="fin-explica">Do cadastro: quem entrou, subiu de grau ou saiu. Confira os itens e crie as pendências, ou ignore.</div>
      ${lista.map(linhaSugestao).join('')}
    </div>`;
}

function linhaSugestao(s) {
  const aberta = state.pendAdmSugAberta === s.id;
  const divisao = String(s.divisao || '').replace(/ - RJ4$/, '');
  return `
    <button class="pend-adm-linha${aberta ? ' aberta' : ''}" data-action="pend-adm-sug-abrir" data-id="${escapeHtml(s.id)}" aria-expanded="${aberta}">
      <span class="pend-adm-icone">${ICONE_SUGESTAO[s.motivo] || '💡'}</span>
      <span class="pend-adm-texto">
        <span class="pend-adm-nome">${escapeHtml(s.membro)}</span>
        <span class="pend-adm-meta">${escapeHtml([divisao, textoSugestao(s), s.quando ? formatDataBR(s.quando.slice(0, 10)).slice(0, 5) : ''].filter(Boolean).join(' · '))}</span>
      </span>
    </button>
    ${aberta ? rascunhoSugestao(s) : ''}`;
}

function opcoesMaterial(escolhido) {
  const itens = dados().itens || [];
  return `
    ${itens.map(x => `<option value="${escapeHtml(x.id)}" ${x.id === escolhido ? 'selected' : ''}>${escapeHtml(x.nome)} — ${Number(x.quantidade) ? `${x.quantidade} no estoque` : 'zerado'}</option>`).join('')}
    <option value="outro" ${escolhido === 'outro' ? 'selected' : ''}>✏️ Outro (não está no estoque)</option>`;
}

function rascunhoSugestao(s) {
  const itens = state.pendAdmSugRascunho || [];
  const travado = state.pendAdmSalvando ? 'disabled' : '';
  const marcados = itens.filter(x => x.marcado).length;
  const ignorando = state.pendAdmConfirmar && state.pendAdmConfirmar.tipo === 'ignorar' && state.pendAdmConfirmar.id === s.id;
  return `
    <div class="pend-adm-detalhe pend-adm-rascunho">
      ${itens.length ? itens.map((x, i) => `
        <div class="pend-adm-rascunho-item${x.marcado ? '' : ' desmarcado'}">
          <button class="pend-adm-marca" data-action="pend-adm-sug-marcar" data-value="${i}" aria-pressed="${x.marcado}">${x.marcado ? '☑️' : '⬜'}</button>
          <div class="pend-adm-rascunho-campos">
            <select data-pend-adm-sug="materialId" data-indice="${i}" aria-label="Material">${opcoesMaterial(x.materialId)}</select>
            ${x.materialId === 'outro' ? `<input type="text" maxlength="60" data-pend-adm-sug="materialNome" data-indice="${i}" value="${escapeHtml(x.materialNome)}" placeholder="Nome do material">` : ''}
            <input type="text" inputmode="numeric" maxlength="6" class="pend-adm-qtd" data-pend-adm-sug="quantidade" data-indice="${i}" value="${escapeHtml(x.quantidade)}" aria-label="Quantidade">
            ${x.seTiver ? `<small class="pend-adm-achado ${x.achado ? 'sim' : ''}">${x.achado
              ? `✔ saiu ${escapeHtml(x.achado.material)} pra ele em ${escapeHtml(formatDataBR(x.achado.data))}`
              : 'Não achei saída pra ele no Estoque ADM. Marque se ele tiver.'}</small>` : ''}
          </div>
        </div>`).join('') : '<div class="empty">O kit está vazio. Monte o kit na aba Kits, ou ignore.</div>'}
      ${ignorando ? confirmacao(`Ignorar a sugestão de <b>${escapeHtml(s.membro)}</b>? Nenhuma pendência é criada.`, 'pend-adm-sug-ignorar', 'Ignorar', s.id) : `
        <div class="row-gap" style="margin-top:10px;">
          <button class="btn" style="flex:1;" data-action="pend-adm-sug-criar" data-id="${escapeHtml(s.id)}" ${marcados ? '' : 'disabled'} ${travado}>${state.pendAdmSalvando ? 'Salvando…' : `✅ Criar ${marcados} ${marcados === 1 ? 'pendência' : 'pendências'}`}</button>
          <button class="btn secondary" data-action="pend-adm-sug-ignorar-pedir" data-id="${escapeHtml(s.id)}" ${travado}>Ignorar</button>
        </div>`}
    </div>`;
}

// ---------- 🧰 Kits ----------

function renderKits() {
  const kits = dados().kits || {};
  return `
    ${aviso()}
    <div class="card">
      <div class="painel-titulo">🧰 Kits</div>
      <div class="fin-explica">O que cada acontecimento pede. Quando alguém entra, sobe de grau ou sai, o app sugere estes itens nas Pendências. Kit vazio não sugere nada.</div>
      ${chavesDosKits().map(k => grupoKit(k, kitDe(kits, k))).join('')}
    </div>
  `;
}

function grupoKit(chave, itens) {
  const aberto = state.pendAdmKitAberto === chave;
  const n = itens.length;
  const resumo = n ? itens.map(x => `${x.quantidade > 1 ? `${x.quantidade} ` : ''}${x.material}`).join(', ') : 'vazio';
  return `
    <div class="estoque-adm-grupo${aberto ? ' aberto' : ''}">
      <button class="estoque-adm-grupo-titulo pend-adm-kit-titulo" data-action="pend-adm-kit-abrir" data-value="${escapeHtml(chave)}" aria-expanded="${aberto}">
        <span>${escapeHtml(nomeDoKit(chave))}</span>
        <span>${n ? `${n} ${n === 1 ? 'item' : 'itens'}` : 'vazio'} <i>${aberto ? '▾' : '▸'}</i></span>
      </button>
      ${aberto ? editorKit(chave) : `<div class="pend-adm-kit-resumo">${escapeHtml(resumo)}</div>`}
    </div>`;
}

function editorKit(chave) {
  const itens = state.pendAdmKitRascunho || [];
  const travado = state.pendAdmSalvando ? 'disabled' : '';
  return `
    <div class="pend-adm-kit-editor">
      ${itens.map((x, i) => `
        <div class="pend-adm-rascunho-item">
          <div class="pend-adm-rascunho-campos">
            <select data-pend-adm-kit="materialId" data-indice="${i}" aria-label="Material">${opcoesMaterial(x.materialId)}</select>
            ${x.materialId === 'outro' ? `<input type="text" maxlength="60" data-pend-adm-kit="material" data-indice="${i}" value="${escapeHtml(x.material)}" placeholder="Nome do material">` : ''}
            <input type="text" inputmode="numeric" maxlength="6" class="pend-adm-qtd" data-pend-adm-kit="quantidade" data-indice="${i}" value="${escapeHtml(x.quantidade)}" aria-label="Quantidade">
            ${chave === 'saida' ? `<button class="chip-option ${x.seTiver ? 'active' : ''}" data-action="pend-adm-kit-setiver" data-value="${i}">Só se ele tiver</button>` : ''}
          </div>
          <button class="pend-adm-marca" data-action="pend-adm-kit-tirar" data-value="${i}" aria-label="Tirar do kit">🗑️</button>
        </div>`).join('')}
      ${chave === 'saida' ? '<div class="fin-explica" style="margin:6px 0;">"Só se ele tiver": o item vem marcado só se o Estoque ADM tem saída dele pra pessoa (o colete).</div>' : ''}
      <button class="btn secondary block" style="margin:8px 0;" data-action="pend-adm-kit-mais">➕ Adicionar item</button>
      <div class="row-gap">
        <button class="btn" style="flex:1;" data-action="pend-adm-kit-salvar" data-value="${escapeHtml(chave)}" ${travado}>${state.pendAdmSalvando ? 'Salvando…' : 'Salvar kit'}</button>
        <button class="btn secondary" data-action="pend-adm-kit-abrir" data-value="${escapeHtml(chave)}">Cancelar</button>
      </div>
    </div>`;
}

// O kit gravado (ou o padrao) virando rascunho editavel: cada item com o
// material do estoque, quando existe um com o mesmo nome.
function rascunhoDoKit(chave) {
  const itens = dados().itens || [];
  return kitDe(dados().kits || {}, chave).map(x => {
    const doEstoque = (x.materialId && itens.find(i => i.id === x.materialId)) || itens.find(i => i.nome.toLowerCase() === String(x.material).toLowerCase());
    return { materialId: doEstoque ? doEstoque.id : 'outro', material: String(x.material || ''), quantidade: String(x.quantidade || 1), seTiver: !!x.seTiver };
  });
}

function renderPorIntegrante() {
  const cob = cobertura();
  const grupos = pendenciasPorDestino(pendencias(), dados().itens);
  return `
    ${aviso()}
    <div class="card">
      <div class="painel-titulo">👥 Por integrante</div>
      <div class="fin-explica">Tudo o que está aberto para cada integrante ou divisão. Toque para abrir.</div>
      ${grupos.length ? grupos.map(g => grupoDestino(g, cob)).join('') : '<div class="empty">Nenhuma pendência aberta com "para quem".</div>'}
    </div>
  `;
}

function grupoDestino(g, cob) {
  const aberto = state.pendAdmGrupoAberto === g.chave;
  const possiveis = entregasPossiveis(g.pendencias.map(p => p.id), cob);
  const lote = state.pendAdmConfirmar && state.pendAdmConfirmar.tipo === 'lote' && state.pendAdmConfirmar.grupo === g.chave;
  const recebendo = state.pendAdmReceber && state.pendAdmReceber.grupo === g.chave;
  const devolucoes = g.pendencias.filter(p => p.tipo === 'devolucao');
  const n = g.pendencias.length;
  return `
    <div class="estoque-adm-grupo${aberto ? ' aberto' : ''}">
      <button class="estoque-adm-grupo-titulo" data-action="pend-adm-grupo" data-value="${escapeHtml(g.chave)}" aria-expanded="${aberto}">
        <span>${g.destinoTipo === 'divisao' ? '🏴' : '👤'} ${escapeHtml(g.nome)}</span>
        <span>${n} ${n === 1 ? 'pendência' : 'pendências'}${g.prontas ? ` · ${g.prontas} pra entregar` : ''}${g.aReceber ? ` · ${g.aReceber} a receber` : ''} <i>${aberto ? '▾' : '▸'}</i></span>
      </button>
      ${aberto ? `
        ${g.pendencias.map(p => linhaPendencia(p, cob)).join('')}
        ${possiveis.length ? (lote ? confirmacaoLote(state.pendAdmConfirmar.itens) : `
          <button class="btn block" style="margin:10px 0 4px;" data-action="pend-adm-lote-grupo" data-value="${escapeHtml(g.chave)}">📦 Entregar tudo que tem no estoque (${possiveis.reduce((s, x) => s + x.quantidade, 0)} un)</button>`) : ''}
        ${devolucoes.length ? (recebendo ? painelReceber() : `
          <button class="btn block secondary" style="margin:6px 0 4px;" data-action="pend-adm-receber-grupo" data-value="${escapeHtml(g.chave)}">🔄 Receber as devoluções (${devolucoes.length})</button>`) : ''}
      ` : ''}
    </div>
  `;
}

function rotuloComo(p) {
  if (p.tipo === 'devolucao') return p.como === 'estoque' ? 'devolvida, voltou pro estoque' : 'devolvida, guardada à parte';
  if (p.como === 'estoque') return 'saiu do estoque';
  if (p.como === 'fora') return 'entregue fora do estoque';
  if (p.como === 'concluida') return 'concluída';
  return 'resolvida';
}

function renderResolvidas() {
  const lista = resolvidasEmOrdem(pendencias());
  const linha = (p) => {
    const aberta = state.pendAdmAberta === p.id;
    const conf = state.pendAdmConfirmar && state.pendAdmConfirmar.tipo === 'reabrir' && state.pendAdmConfirmar.id === p.id;
    return `
      <button class="pend-adm-linha resolvida${aberta ? ' aberta' : ''}" data-action="pend-adm-abrir" data-id="${escapeHtml(p.id)}" aria-expanded="${aberta}">
        <span class="pend-adm-icone">${p.tipo === 'tarefa' ? '📝' : p.tipo === 'devolucao' ? '🔄' : '✅'}</span>
        <span class="pend-adm-texto">
          <span class="pend-adm-nome">${escapeHtml(nomeDaPendencia(p))}</span>
          <span class="pend-adm-meta">${escapeHtml([paraQuem(p), rotuloComo(p)].filter(Boolean).join(' · '))}</span>
        </span>
        <span class="pend-adm-selo">${escapeHtml(p.resolvidaEm ? formatDataBR(p.resolvidaEm).slice(0, 5) : '')}</span>
      </button>
      ${aberta ? `
        <div class="pend-adm-detalhe">
          ${p.observacao ? `<div>📝 ${escapeHtml(p.observacao)}</div>` : ''}
          ${p.resolvidaEm ? `<div>✅ Resolvida em ${escapeHtml(formatDataBR(p.resolvidaEm))}</div>` : ''}
          ${conf
            ? confirmacao(`Reabrir? Ela volta inteira para as abertas.${p.como === 'estoque' ? ` <b>O que ${p.tipo === 'devolucao' ? 'entrou no' : 'já saiu do'} estoque continua lá</b> — se precisar desfazer, anule o lançamento no Estoque ADM.` : ''}`, 'pend-adm-reabrir', '↩️ Reabrir', p.id)
            : `<div class="pend-adm-acoes">${botao('pend-adm-reabrir-pedir', p.id, '↩️ Reabrir')}</div>`}
        </div>` : ''}
    `;
  };
  return `
    ${aviso()}
    <div class="card pend-adm-lista">
      <div class="painel-titulo">✅ Resolvidas</div>
      <div class="fin-explica">O histórico, da mais recente pra mais antiga. Toque para reabrir uma que foi marcada por engano.</div>
      ${lista.length ? lista.map(linha).join('') : '<div class="empty">Nenhuma pendência resolvida ainda.</div>'}
    </div>
  `;
}

export function renderAdminPendenciasAdm() {
  if (state.estoqueAdmCarregando) return '<div class="loading">Carregando pendências…</div>';
  if (state.estoqueAdmErro) return `<div class="alert"><div class="alert-msg">${escapeHtml(state.estoqueAdmErro)}.</div></div>`;
  if (state.estoqueAdmDados && state.estoqueAdmDados.pendencias === null) return avisoServidorAntigo();
  if (state.adminTab === 'pendencias-adm-integrantes') return renderPorIntegrante();
  if (state.adminTab === 'pendencias-adm-resolvidas') return renderResolvidas();
  if (state.adminTab === 'pendencias-adm-kits') return renderKits();
  return renderAbertas();
}

// Os campos: so lembram, sem redesenhar (o teclado do celular fecharia).
// Os seletores redesenham - o "Outro" abre o campo do nome.
export function atualizarCampoPendenciasAdm(el) {
  if (el.dataset && el.dataset.pendAdmChegou && state.pendAdmChegou) {
    el.value = el.value.replace(/\D/g, '').slice(0, 6);
    state.pendAdmChegou.quantidade = el.value;
    return true;
  }
  // As linhas do rascunho da sugestao e do kit: [indice][campo].
  const lista = el.dataset && el.dataset.pendAdmSug ? state.pendAdmSugRascunho
    : el.dataset && el.dataset.pendAdmKit ? state.pendAdmKitRascunho : null;
  if (lista) {
    const item = lista[Number(el.dataset.indice)];
    if (!item) return true;
    const campo = el.dataset.pendAdmSug || el.dataset.pendAdmKit;
    if (campo === 'quantidade') el.value = el.value.replace(/\D/g, '').slice(0, 6);
    item[campo] = el.value;
    if (el.tagName === 'SELECT') render();
    return true;
  }
  const chave = el.dataset && el.dataset.pendAdm;
  const f = state.pendAdmForm;
  if (!chave || !f) return false;
  if (chave === 'quantidade') el.value = el.value.replace(/\D/g, '').slice(0, 6);
  f[chave] = el.value;
  if (el.tagName === 'SELECT') render();
  return true;
}

// ---------- gravar ----------

async function gravar(acao, params, textoOk, depois) {
  if (state.pendAdmSalvando) return;
  state.pendAdmSalvando = true; state.pendAdmMsg = null; render();
  try {
    const r = await api(acao, params);
    guardarEstoqueAdm(r);
    state.pendAdmConfirmar = null;
    state.pendAdmChegou = null;
    if (depois) depois();
    state.pendAdmMsg = { ok: true, texto: textoOk };
  } catch (e) { anotarErroPego(e); state.pendAdmMsg = { ok: false, texto: e.message }; }
  state.pendAdmSalvando = false; render();
}

const erro = (texto) => { state.pendAdmMsg = { ok: false, texto }; return render(); };

export const acoes = {
  'pend-adm-nova': async (id, target, action, e) => {
    state.pendAdmForm = state.pendAdmForm && !state.pendAdmForm.id ? null : novoForm('entrega');
    state.pendAdmMsg = null;
    return render();
  },
  'pend-adm-form-tipo': async (id, target, action, e) => {
    const f = state.pendAdmForm;
    if (!f || f.tipo === target.dataset.value) return;
    state.pendAdmForm = { ...novoForm(target.dataset.value), prazo: f.prazo, observacao: f.observacao };
    return render();
  },
  'pend-adm-form-fechar': async (id, target, action, e) => { state.pendAdmForm = null; return render(); },
  'pend-adm-destino': async (id, target, action, e) => {
    const f = state.pendAdmForm;
    if (!f) return;
    f.destinoTipo = target.dataset.value;
    f.destinoId = '';
    f.destinoFixo = '';
    return render();
  },
  'pend-adm-editar': async (id, target, action, e) => {
    const p = porId(id);
    if (!p) return;
    state.pendAdmForm = formDaPendencia(p);
    state.pendAdmAberta = null;
    state.pendAdmMsg = null;
    // A edicao abre no formulario, que mora na aba Abertas.
    if (state.adminTab !== 'pendencias-adm') state.adminTab = 'pendencias-adm';
    render();
    if (typeof window !== 'undefined' && window.scrollTo) window.scrollTo({ top: 0, behavior: 'smooth' });
  },
  'pend-adm-salvar': async (id, target, action, e) => {
    const f = state.pendAdmForm;
    if (!f || state.pendAdmSalvando) return;
    const prazo = dataDoCampoOuAvisar('pend-adm-prazo', 'O prazo');
    if (prazo === null) return;
    const params = { tipo: f.tipo, prazo, observacao: String(f.observacao || '').trim(), destinoTipo: f.destinoTipo, destinoId: f.destinoId };
    if (f.id) params.id = f.id;
    if (f.tipo !== 'tarefa') {
      const quantidade = quantidadeEstoqueAdm(f.quantidade);
      if (!quantidade) return erro('Informe uma quantidade maior que zero.');
      const outro = f.materialId === 'outro';
      if (outro && !String(f.materialNome).trim()) return erro('Escreva o nome do material.');
      if (!f.destinoId) return erro(f.tipo === 'devolucao' ? 'Escolha quem devolve.' : 'Escolha para quem é a entrega.');
      Object.assign(params, { quantidade, materialId: outro ? '' : f.materialId, materialNome: outro ? String(f.materialNome).trim() : '' });
    } else {
      if (!String(f.materialNome).trim()) return erro('Escreva a tarefa.');
      if (f.destinoTipo && !f.destinoId) return erro('Escolha para quem é a tarefa.');
      params.materialNome = String(f.materialNome).trim();
    }
    return gravar('pendenciaAdmSalvar', params, f.id ? 'Pendência atualizada.' : 'Pendência anotada.', () => { state.pendAdmForm = null; });
  },
  'pend-adm-abrir': async (id, target, action, e) => {
    state.pendAdmAberta = state.pendAdmAberta === id ? null : id;
    state.pendAdmConfirmar = null;
    state.pendAdmChegou = null;
    state.pendAdmReceber = null;
    return render();
  },
  'pend-adm-cancelar': async (id, target, action, e) => { state.pendAdmConfirmar = null; state.pendAdmChegou = null; state.pendAdmReceber = null; return render(); },
  'pend-adm-entregar-pedir': async (id, target, action, e) => {
    const c = cobertura()[id];
    if (!c || !c.cobre) return;
    state.pendAdmConfirmar = { tipo: 'entregar', id, quantidade: c.cobre, op: genId() };
    return render();
  },
  'pend-adm-entregar': async (id, target, action, e) => {
    const conf = state.pendAdmConfirmar;
    if (!conf || conf.id !== id) return;
    return gravar('pendenciaAdmEntregar', { itens: JSON.stringify([{ id, quantidade: conf.quantidade }]), op: conf.op },
      'Entregue. A saída foi lançada no Estoque ADM.');
  },
  'pend-adm-encomendar': async (id, target, action, e) => gravar('pendenciaAdmSituacao', { acao: 'encomendar', ids: id }, 'Marcada como encomendada.'),
  'pend-adm-desencomendar': async (id, target, action, e) => gravar('pendenciaAdmSituacao', { acao: 'desencomendar', ids: id }, 'Voltou pra "falta encomendar".'),
  'pend-adm-concluir': async (id, target, action, e) => gravar('pendenciaAdmSituacao', { acao: 'concluir', ids: id }, 'Tarefa concluída.', () => { state.pendAdmAberta = null; }),
  'pend-adm-fora-pedir': async (id, target, action, e) => { state.pendAdmConfirmar = { tipo: 'fora', id }; return render(); },
  'pend-adm-fora': async (id, target, action, e) => gravar('pendenciaAdmSituacao', { acao: 'entregueFora', ids: id }, 'Marcada como entregue.', () => { state.pendAdmAberta = null; }),
  'pend-adm-excluir-pedir': async (id, target, action, e) => { state.pendAdmConfirmar = { tipo: 'excluir', id }; return render(); },
  'pend-adm-excluir': async (id, target, action, e) => gravar('pendenciaAdmExcluir', { id }, 'Pendência excluída.', () => { state.pendAdmAberta = null; }),
  'pend-adm-reabrir-pedir': async (id, target, action, e) => { state.pendAdmConfirmar = { tipo: 'reabrir', id }; return render(); },
  'pend-adm-reabrir': async (id, target, action, e) => gravar('pendenciaAdmSituacao', { acao: 'reabrir', ids: id }, 'Reaberta: voltou para as abertas.', () => { state.pendAdmAberta = null; }),
  'pend-adm-chegou-abrir': async (id, target, action, e) => {
    const p = porId(id);
    if (!p) return;
    state.pendAdmChegou = { id, quantidade: String(faltaDe(p) || 1), op: genId() };
    state.pendAdmConfirmar = null;
    return render();
  },
  'pend-adm-chegou': async (id, target, action, e) => {
    const ch = state.pendAdmChegou;
    const p = porId(id);
    if (!ch || ch.id !== id || !p) return;
    const quantidade = quantidadeEstoqueAdm(ch.quantidade);
    if (!quantidade) return erro('Informe quantas chegaram.');
    // Material novo vai pro estoque com o tipo adivinhado pelo nome; o que o
    // app nao entender fica no "Onde colocar?" do Estoque ADM.
    const materialTipo = palpiteTipoMaterialAdm(p.material, tiposMaterialAdm(dados().itens));
    return gravar('pendenciaAdmChegou', { id, quantidade, op: ch.op, materialTipo }, 'Chegou: a entrada foi lançada no Estoque ADM.');
  },
  'pend-adm-compras': async (id, target, action, e) => {
    state.pendAdmCompras = !state.pendAdmCompras;
    state.pendAdmConfirmar = null;
    return render();
  },
  'pend-adm-compras-copiar': async (id, target, action, e) => copiarTexto(textoListaDeCompras(listaDeCompras(pendencias(), dados().itens))),
  'pend-adm-encomendar-tudo-pedir': async (id, target, action, e) => { state.pendAdmConfirmar = { tipo: 'encomendar-tudo' }; return render(); },
  'pend-adm-encomendar-tudo': async (id, target, action, e) => {
    const ids = listaDeCompras(pendencias(), dados().itens).flatMap(x => x.ids);
    if (!ids.length) return;
    return gravar('pendenciaAdmSituacao', { acao: 'encomendar', ids: ids.join(',') },
      `${ids.length} ${ids.length === 1 ? 'pendência marcada' : 'pendências marcadas'} como encomendada${ids.length === 1 ? '' : 's'}.`,
      () => { state.pendAdmCompras = false; });
  },
  'pend-adm-selecionar': async (id, target, action, e) => {
    state.pendAdmSelecao = state.pendAdmSelecao ? null : [];
    state.pendAdmAberta = null;
    state.pendAdmConfirmar = null;
    return render();
  },
  'pend-adm-marcar': async (id, target, action, e) => {
    const sel = state.pendAdmSelecao;
    if (!sel) return;
    state.pendAdmSelecao = sel.includes(id) ? sel.filter(x => x !== id) : sel.concat(id);
    state.pendAdmConfirmar = null;
    return render();
  },
  'pend-adm-lote-pedir': async (id, target, action, e) => {
    const itens = entregasPossiveis(state.pendAdmSelecao, cobertura());
    if (!itens.length) return;
    state.pendAdmConfirmar = { tipo: 'lote', itens, op: genId() };
    return render();
  },
  'pend-adm-lote-grupo': async (id, target, action, e) => {
    const g = pendenciasPorDestino(pendencias(), dados().itens).find(x => x.chave === target.dataset.value);
    if (!g) return;
    const itens = entregasPossiveis(g.pendencias.map(p => p.id), cobertura());
    if (!itens.length) return;
    state.pendAdmConfirmar = { tipo: 'lote', grupo: g.chave, itens, op: genId() };
    return render();
  },
  'pend-adm-lote': async (id, target, action, e) => {
    const conf = state.pendAdmConfirmar;
    if (!conf || conf.tipo !== 'lote') return;
    const total = conf.itens.reduce((s, x) => s + x.quantidade, 0);
    return gravar('pendenciaAdmEntregar', { itens: JSON.stringify(conf.itens), op: conf.op },
      `${conf.itens.length} ${conf.itens.length === 1 ? 'entrega lançada' : 'entregas lançadas'} (${total} un) no Estoque ADM.`,
      () => { state.pendAdmSelecao = null; });
  },
  'pend-adm-grupo': async (id, target, action, e) => {
    const chave = target.dataset.value;
    state.pendAdmGrupoAberto = state.pendAdmGrupoAberto === chave ? null : chave;
    state.pendAdmAberta = null;
    state.pendAdmConfirmar = null;
    state.pendAdmReceber = null;
    return render();
  },

  // ---------- 🔄 Recebido (devolucao) ----------
  'pend-adm-receber-abrir': async (id, target, action, e) => {
    state.pendAdmReceber = { ids: [id], volta: { [id]: true }, op: genId() };
    state.pendAdmConfirmar = null;
    return render();
  },
  'pend-adm-receber-grupo': async (id, target, action, e) => {
    const g = pendenciasPorDestino(pendencias(), dados().itens).find(x => x.chave === target.dataset.value);
    if (!g) return;
    const ids = g.pendencias.filter(p => p.tipo === 'devolucao').map(p => p.id);
    state.pendAdmReceber = { ids, volta: Object.fromEntries(ids.map(x => [x, true])), op: genId(), grupo: g.chave };
    state.pendAdmConfirmar = null;
    return render();
  },
  'pend-adm-receber-volta': async (id, target, action, e) => {
    const r = state.pendAdmReceber;
    if (!r) return;
    r.volta[id] = target.dataset.value === 'sim';
    return render();
  },
  'pend-adm-receber': async (id, target, action, e) => {
    const r = state.pendAdmReceber;
    if (!r || !r.ids.length) return;
    const tipos = tiposMaterialAdm(dados().itens);
    const itens = r.ids.map(x => {
      const p = porId(x);
      return { id: x, volta: !!r.volta[x], materialTipo: p ? palpiteTipoMaterialAdm(p.material, tipos) : '' };
    });
    const voltaram = itens.filter(x => x.volta).length;
    return gravar('pendenciaAdmReceber', { itens: JSON.stringify(itens), op: r.op },
      `${itens.length === 1 ? 'Recebida' : `${itens.length} recebidas`}${voltaram ? `; ${voltaram} ${voltaram === 1 ? 'voltou' : 'voltaram'} pro Estoque ADM` : ''}.`,
      () => { state.pendAdmReceber = null; state.pendAdmAberta = null; });
  },

  // ---------- 💡 Sugestoes ----------
  'pend-adm-sug-abrir': async (id, target, action, e) => {
    if (state.pendAdmSugAberta === id) {
      state.pendAdmSugAberta = null;
      state.pendAdmSugRascunho = null;
    } else {
      const s = (dados().sugestoes || []).find(x => x.id === id);
      if (!s) return;
      state.pendAdmSugAberta = id;
      state.pendAdmSugRascunho = rascunhoDaSugestao(s, dados().kits || {}, dados().movimentos, dados().itens);
    }
    state.pendAdmConfirmar = null;
    return render();
  },
  'pend-adm-sug-marcar': async (id, target, action, e) => {
    const item = (state.pendAdmSugRascunho || [])[Number(target.dataset.value)];
    if (!item) return;
    item.marcado = !item.marcado;
    return render();
  },
  'pend-adm-sug-criar': async (id, target, action, e) => {
    const itens = (state.pendAdmSugRascunho || []).filter(x => x.marcado);
    if (!itens.length) return erro('Marque pelo menos um item, ou toque em Ignorar.');
    const pedido = [];
    for (const x of itens) {
      const quantidade = quantidadeEstoqueAdm(x.quantidade);
      if (!quantidade) return erro('Informe a quantidade de cada item marcado.');
      const outro = x.materialId === 'outro';
      if (outro && !String(x.materialNome).trim()) return erro('Escreva o nome do material de cada item marcado.');
      pedido.push({ materialId: outro ? '' : x.materialId, materialNome: outro ? String(x.materialNome).trim() : '', quantidade });
    }
    return gravar('pendenciaAdmSugestaoCriar', { id, itens: JSON.stringify(pedido) },
      `${pedido.length} ${pedido.length === 1 ? 'pendência criada' : 'pendências criadas'}.`,
      () => { state.pendAdmSugAberta = null; state.pendAdmSugRascunho = null; });
  },
  'pend-adm-sug-ignorar-pedir': async (id, target, action, e) => { state.pendAdmConfirmar = { tipo: 'ignorar', id }; return render(); },
  'pend-adm-sug-ignorar': async (id, target, action, e) => gravar('pendenciaAdmSugestaoIgnorar', { id }, 'Sugestão ignorada.',
    () => { state.pendAdmSugAberta = null; state.pendAdmSugRascunho = null; }),

  // ---------- 🧰 Kits ----------
  'pend-adm-kit-abrir': async (id, target, action, e) => {
    const chave = target.dataset.value;
    if (state.pendAdmKitAberto === chave) {
      state.pendAdmKitAberto = null;
      state.pendAdmKitRascunho = null;
    } else {
      state.pendAdmKitAberto = chave;
      state.pendAdmKitRascunho = rascunhoDoKit(chave);
    }
    state.pendAdmMsg = null;
    return render();
  },
  'pend-adm-kit-mais': async (id, target, action, e) => {
    if (!state.pendAdmKitRascunho) return;
    const primeiro = (dados().itens || [])[0];
    state.pendAdmKitRascunho.push({ materialId: primeiro ? primeiro.id : 'outro', material: '', quantidade: '1', seTiver: false });
    return render();
  },
  'pend-adm-kit-tirar': async (id, target, action, e) => {
    if (!state.pendAdmKitRascunho) return;
    state.pendAdmKitRascunho.splice(Number(target.dataset.value), 1);
    return render();
  },
  'pend-adm-kit-setiver': async (id, target, action, e) => {
    const item = (state.pendAdmKitRascunho || [])[Number(target.dataset.value)];
    if (!item) return;
    item.seTiver = !item.seTiver;
    return render();
  },
  'pend-adm-kit-salvar': async (id, target, action, e) => {
    const chave = target.dataset.value;
    const rascunho = state.pendAdmKitRascunho || [];
    const itens = [];
    for (const x of rascunho) {
      const quantidade = quantidadeEstoqueAdm(x.quantidade);
      if (!quantidade) return erro('Informe a quantidade de cada item do kit.');
      const doEstoque = x.materialId !== 'outro' && (dados().itens || []).find(i => i.id === x.materialId);
      const material = doEstoque ? doEstoque.nome : String(x.material || '').trim();
      if (!material) return erro('Escreva o nome de cada item do kit.');
      itens.push({ material, materialId: doEstoque ? doEstoque.id : '', quantidade, seTiver: chave === 'saida' && !!x.seTiver });
    }
    return gravar('pendenciaAdmKitSalvar', { kit: chave, itens: JSON.stringify(itens) }, `${nomeDoKit(chave).replace(/^\S+\s/, '')}: kit salvo.`,
      () => { state.pendAdmKitAberto = null; state.pendAdmKitRascunho = null; });
  },
};
