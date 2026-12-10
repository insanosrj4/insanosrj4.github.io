// O card 📝 Pretendentes (14/11/2026), na area ADM das 7 divisoes: as fichas
// de admissao que chegaram pelo link de cada divisao (ficha.html). Cada
// divisao ve as do link dela; o Regional ve todas, em blocos por divisao.
//
// Aqui ficam o link pra mandar (e o da pagina da Mesa, mesa.html), a lista
// e a ficha de cada um, com o WhatsApp/PDF, que levam a ficha inteira pra
// passar pro sistema. Toda ficha ja chega 🔎 Em analise (o "Novo" e o botao
// de marcar sairam em 25/11/2026). Desde 25/11/2026, o
// ✅ Aprovado (cadastra o irmao em Membros, com a carteirinha preenchida, e
// guarda a ficha na carteirinha dele) e o ❌ Desistiu (apaga a ficha), os
// dois com confirmacao na propria ficha. As regras e o texto moram em
// dominio/admissao.js.

import { anotarErroPego, api } from '../nucleo/api.js';
import { escoposNaOrdemOficial } from '../nucleo/config.js';
import { state } from '../nucleo/estado.js';
import { render } from '../nucleo/render.js';
import { copiarTexto, dataISOdeBR, escapeHtml, formatDataBR, hojeISO, imprimirTexto, mostrarAviso } from '../nucleo/util.js';
import { recarregarEventos } from '../dados/carregar.js';
import { CAMPOS_FICHA, PARTES_FICHA, campoVisivel, conferirFicha, ehAprovado, fichaParaEnvio, irmaosComMesmoNome,
  linkDaFicha, linkDaMesa, mascaraCep, mascaraCpf, mascaraTelefone, nomeDivisaoAdmissao, ordenarPretendentes,
  partesDoPretendente, situacaoDe, telefoneValido, textoFichaAdmissao } from '../dominio/admissao.js';
import { botaoGerarRelatorio } from '../ui/comuns.js';

const lista = () => state.pretendentesDados || [];
const doId = (id) => lista().find(p => p.id === id) || null;
const link = (chave) => linkDaFicha(document.baseURI, chave);
function seloSituacao(p) {
  const s = situacaoDe(p);
  return `<span class="pret-situacao ${ehAprovado(p) ? 'aprovado' : 'analise'}">${s.emoji} ${escapeHtml(s.rotulo)}</span>`;
}

// ---------- o link pra mandar ----------

// Quem recebe a ficha no WhatsApp (10/12/2026): embaixo de cada link, o
// nome e o telefone cadastrados, ou o aviso de que ninguem recebe. O
// formulario abre na propria linha; digitar so lembra (atualizarCampoPretendente).
const contatoDe = (chave) => (state.fichaWhatsApp || {})[chave] || null;

function linhaWhatsApp(chave) {
  const ed = state.fichaWhatsAppEditando;
  const c = contatoDe(chave);
  if (ed && ed.divisao === chave) {
    const salvando = state.fichaWhatsAppSalvando;
    return `
      <div class="pret-whats-form">
        <div class="pret-whats-rotulo">📲 Quem recebe a ficha no WhatsApp</div>
        <div class="pret-whats-campos">
          <input type="text" maxlength="60" placeholder="Nome (ex.: Bull - ADM)" value="${escapeHtml(ed.nome)}" data-ficha-whats="nome" autocomplete="off">
          <input type="tel" maxlength="15" placeholder="(21) 99999-9999" value="${escapeHtml(ed.telefone)}" data-ficha-whats="telefone" autocomplete="off">
        </div>
        ${ed.erro ? `<div class="pret-whats-erro">${escapeHtml(ed.erro)}</div>` : ''}
        <div class="row-gap">
          <button class="btn" style="flex:1;" data-action="ficha-whats-salvar" data-value="${chave}"${salvando ? ' disabled' : ''}>${salvando ? 'Salvando…' : '💾 Salvar'}</button>
          <button class="btn secondary" data-action="ficha-whats-cancelar"${salvando ? ' disabled' : ''}>Cancelar</button>
        </div>
        ${c ? `<button class="btn secondary block pret-whats-tirar" data-action="ficha-whats-tirar" data-value="${chave}"${salvando ? ' disabled' : ''}>🗑️ Tirar o número (a ficha chega só aqui no app)</button>` : ''}
      </div>`;
  }
  if (state.fichaWhatsAppErro) return '';
  if (!state.fichaWhatsApp) return '<div class="pret-whats-linha"><span class="pret-whats-texto">📲 Buscando quem recebe…</span></div>';
  return `
    <div class="pret-whats-linha${c ? '' : ' sem'}">
      <span class="pret-whats-texto">${c
        ? `📲 Recebe no WhatsApp: <strong>${escapeHtml(c.nome)}</strong> · ${escapeHtml(c.telefone)}`
        : '⚠️ Ninguém recebe no WhatsApp: a ficha chega só aqui no app.'}</span>
      <button class="btn secondary pret-whats-botao" data-action="ficha-whats-editar" data-value="${chave}">${c ? '✏️ Trocar' : '➕ Cadastrar'}</button>
    </div>`;
}

function cardLink() {
  const regional = state.adminEscopo === 'regional';
  const linhaLink = (chave, rotulo) => `
    <div class="pret-link-bloco">
      <div class="pret-link-linha">
        <div class="pret-link-texto">
          ${rotulo ? `<div class="pret-link-nome">${escapeHtml(rotulo)}</div>` : ''}
          <div class="pret-link-url">${escapeHtml(link(chave))}</div>
        </div>
        <button class="btn secondary pret-link-copiar" data-action="pretendente-copiar-link" data-value="${chave}">📋 Copiar</button>
      </div>
      ${linhaWhatsApp(chave)}
    </div>`;
  return `
    <div class="card pret-links">
      <div class="painel-titulo">🔗 Link da ficha</div>
      <div class="pret-explica">${regional
        ? 'Cada divisão tem o seu link: a ficha preenchida cai direto na lista dela, e aparece aqui pro Regional.'
        : 'Mande este link pra quem quer entrar. A ficha preenchida aparece aqui embaixo.'}
        Quando o pretendente envia, o WhatsApp dele abre com a ficha pronta pra quem estiver no 📲.</div>
      ${state.fichaWhatsAppErro ? `<div class="pret-whats-erro">⚠️ Não deu pra ver quem recebe a ficha no WhatsApp: ${escapeHtml(state.fichaWhatsAppErro)}.</div>` : ''}
      ${regional
        ? escoposNaOrdemOficial().map(e => linhaLink(e.chave, nomeDivisaoAdmissao(e.chave))).join('')
        : linhaLink(state.adminEscopo, '')}
    </div>
    <div class="card pret-links">
      <div class="painel-titulo">🗂️ Link da Mesa</div>
      <div class="pret-explica">Pros integrantes de mesa verem as fichas e lançarem no sistema do clube, sem entrar no app. Cada divisão abre com o PIN dela (o mesmo do Modo organizador).</div>
      <div class="pret-link-linha">
        <div class="pret-link-texto"><div class="pret-link-url">${escapeHtml(linkDaMesa(document.baseURI))}</div></div>
        <button class="btn secondary pret-link-copiar" data-action="pretendente-copiar-link" data-value="mesa">📋 Copiar</button>
      </div>
    </div>`;
}

// ---------- a lista ----------

function linhaPretendente(p, comDivisao) {
  return `
    <div class="card event-card pret-linha" data-action="abrir-pretendente" data-id="${escapeHtml(p.id)}">
      <div class="pret-linha-texto">
        <div class="name">${escapeHtml(p.nomeColete || '(sem nome)')}</div>
        <div class="meta">${escapeHtml(p.nomeCompleto || '')}${p.enviadoEm ? ` · ${escapeHtml(p.enviadoEm.slice(0, 10))}` : ''}${comDivisao ? ` · ${escapeHtml(nomeDivisaoAdmissao(p.divisao))}` : ''}</div>
      </div>
      ${seloSituacao(p)}
    </div>`;
}

function resumo(l) {
  const aprovados = l.filter(ehAprovado).length;
  const analise = l.length - aprovados;
  return `${l.length} ${l.length === 1 ? 'ficha' : 'fichas'} · 🔎 ${analise} em análise`
    + (aprovados ? ` · ✅ ${aprovados} ${aprovados === 1 ? 'aprovado' : 'aprovados'}` : '');
}

// Os aprovados ja viraram irmaos: ficam dobrados no fim, pra nao misturar
// com quem ainda pede acao. Abertos, um embaixo do outro, com a divisao.
function blocoAprovados(aprovados, comDivisao) {
  if (!aprovados.length) return '';
  const aberto = state.pretendentesAprovadosAbertos;
  return `
    <div class="pret-aprovados">
      <button class="pret-aprovados-titulo" data-action="pretendentes-aprovados">✅ ${aprovados.length} ${aprovados.length === 1 ? 'aprovado' : 'aprovados'} ${aberto ? '▾' : '▸'}</button>
      ${aberto ? `
        <div class="pret-explica">Já estão em Membros. A ficha de cada um fica guardada na carteirinha dele (📝 Ficha de cadastro).</div>
        ${aprovados.map(p => linhaPretendente(p, comDivisao)).join('')}` : ''}
    </div>`;
}

// No Regional, um bloco por divisao, com as fichas que esperam.
function blocoDivisao(chave, daqui) {
  return `
    <div class="pret-bloco">
      <div class="pret-bloco-titulo">${escapeHtml(nomeDivisaoAdmissao(chave))}${daqui.length ? ` <span>(${daqui.length})</span>` : ''}</div>
      ${daqui.length ? daqui.map(p => linhaPretendente(p)).join('') : '<div class="pret-vazio">— nenhuma ficha</div>'}
    </div>`;
}

function renderLista() {
  const todas = ordenarPretendentes(lista());
  const esperando = todas.filter(p => !ehAprovado(p));
  const aprovados = todas.filter(ehAprovado);
  if (state.adminEscopo !== 'regional') {
    if (!todas.length) {
      return `
        <div class="painel-titulo" style="margin-top:6px;">Fichas recebidas</div>
        <div class="empty">Nenhuma ficha ainda. Mande o link acima pra quem quer entrar.</div>`;
    }
    const linhas = esperando.length ? esperando.map(p => linhaPretendente(p)).join('') : '<div class="pret-vazio">— nenhuma ficha esperando</div>';
    return `
      <div class="painel-titulo" style="margin-top:6px;">Fichas recebidas</div>
      <div class="pret-resumo">${resumo(todas)}</div>
      ${linhas}
      ${blocoAprovados(aprovados, false)}`;
  }
  const blocos = escoposNaOrdemOficial().map(e => blocoDivisao(e.chave, esperando.filter(p => p.divisao === e.chave))).join('');
  return `
    <div class="painel-titulo" style="margin-top:6px;">Fichas recebidas</div>
    <div class="pret-resumo">${resumo(todas)}</div>
    ${blocos}
    ${blocoAprovados(aprovados, true)}`;
}

// ---------- a ficha de um ----------

function soDigitos(v) { return String(v || '').replace(/\D/g, ''); }

// A ficha de quem ja foi aprovado: so o aviso de onde ele esta agora.
function caixaAprovado(p) {
  const irmao = (state.roster || []).find(m => m.id === p.membroId);
  return `
    <div class="pret-situacao-acao">
      <div class="pret-aprovado-ok">✅ Aprovado${p.atualizadoEm ? ` em ${escapeHtml(p.atualizadoEm)}` : ''}</div>
      <div class="pret-explica">${irmao
        ? `Já está em Membros: <b>${escapeHtml(irmao.nome)}</b> · grau ${escapeHtml(irmao.grau || '-')} · ${escapeHtml(irmao.divisao || '')}.`
        : 'Já está em Membros.'}
        Esta ficha fica guardada na carteirinha dele, no 📝 Ficha de cadastro (Membros › Carteirinhas).</div>
    </div>`;
}

// Os botoes da ficha que ainda nao foi aprovada: a situacao (Novo <-> Em
// analise) e, embaixo, o Aprovado e o Desistiu.
function acoesDaFicha(p) {
  const salvando = state.pretendenteSalvando ? 'disabled' : '';
  const conf = state.pretendenteConfirmar;
  return `
    <div class="pret-situacao-acao no-print">
      <div class="pret-explica">🔎 Em análise: a mesa lança os dados no sistema do clube. Quando ele entrar, toque em ✅ Aprovado.</div>
      ${conf ? painelConfirmar(p, conf) : `
        <div class="row-gap pret-decisao">
          <button class="btn" style="flex:1;" data-action="pretendente-confirmar" data-id="${escapeHtml(p.id)}" data-value="aprovar" ${salvando}>✅ Aprovado</button>
          <button class="btn danger" style="flex:1;" data-action="pretendente-confirmar" data-id="${escapeHtml(p.id)}" data-value="desistiu" ${salvando}>❌ Desistiu</button>
        </div>`}
    </div>`;
}

// A confirmacao, na propria ficha, dizendo o que vai acontecer antes.
function painelConfirmar(p, conf) {
  const salvando = state.pretendenteSalvando;
  const nome = escapeHtml(p.nomeColete || '(sem nome)');
  if (conf.tipo === 'desistiu') {
    return `
      <div class="pret-confirmar perigo">
        <div class="pret-confirmar-titulo">❌ ${nome} desistiu?</div>
        <div class="pret-explica">A ficha inteira é apagada, com CPF, RG e endereço. Não dá pra desfazer: se ele voltar, preenche o link de novo.</div>
        <div class="row-gap">
          <button class="btn danger" style="flex:1;" data-action="pretendente-desistiu" data-id="${escapeHtml(p.id)}" ${salvando ? 'disabled' : ''}>${salvando ? 'Apagando…' : '❌ Apagar a ficha'}</button>
          <button class="btn secondary" style="flex:1;" data-action="pretendente-cancelar" ${salvando ? 'disabled' : ''}>Cancelar</button>
        </div>
      </div>`;
  }
  const doRegional = p.divisao === 'regional';
  const destino = doRegional ? conf.destino : p.divisao;
  const iguais = irmaosComMesmoNome(state.roster, p.nomeColete);
  return `
    <div class="pret-confirmar">
      <div class="pret-confirmar-titulo">✅ Aprovar ${nome}?</div>
      ${doRegional ? `
        <div class="field">
          <label>A ficha veio pelo link do Regional. Em qual divisão ele entra?</label>
          <div class="acao-escolha">
            ${escoposNaOrdemOficial().filter(e => e.chave !== 'regional').map(e => `
              <button class="acao-escolha-opcao ${conf.destino === e.chave ? 'ativo' : ''}" data-action="pretendente-destino" data-value="${e.chave}">${escapeHtml(nomeDivisaoAdmissao(e.chave).replace('Divisão ', ''))}</button>`).join('')}
          </div>
        </div>` : ''}
      <ul class="pret-confirmar-lista">
        <li>Entra em <b>Membros${destino ? ` da ${escapeHtml(nomeDivisaoAdmissao(destino))}` : ''}</b> como <b>${nome}</b>, grau <b>X</b>, com data de ingresso <b>hoje (${formatDataBR(hojeISO())})</b>.</li>
        <li>A carteirinha já nasce com nome completo, celular, nascimento e contato de emergência.</li>
        <li>A ficha inteira fica guardada na carteirinha dele, no 📝 Ficha de cadastro.</li>
        <li>Eventos já abertos não recebem ele: inclua pelo Editar do evento, se quiser.</li>
      </ul>
      ${iguais.length ? `
        <div class="alert" style="margin:8px 0;"><div class="alert-msg">⚠️ Já existe ${iguais.length === 1 ? 'um irmão' : 'irmãos'} com esse nome: ${iguais.map(m => `<b>${escapeHtml(m.nome)}</b> (${escapeHtml(m.divisao || '')})`).join(', ')}. Se for outra pessoa, aprove e troque o nome depois no Cadastro.</div></div>` : ''}
      <div class="row-gap">
        <button class="btn" style="flex:1;" data-action="pretendente-aprovar" data-id="${escapeHtml(p.id)}" ${salvando || !destino ? 'disabled' : ''}>${salvando ? 'Cadastrando…' : '✅ Confirmar aprovação'}</button>
        <button class="btn secondary" style="flex:1;" data-action="pretendente-cancelar" ${salvando ? 'disabled' : ''}>Cancelar</button>
      </div>
    </div>`;
}

// ---------- ✏️ Editar (25/11/2026) ----------
// O ADM corrige o que o pretendente avisou que errou. Os mesmos campos e a
// mesma conferencia da ficha do link (dominio/admissao.js); a planilha confere
// de novo (editarPretendente). Digitar NAO redesenha a tela - senao o teclado
// do celular fecharia a cada letra: atualizarCampoPretendente so lembra o
// valor (e poe a mascara). Os botoes de escolha redesenham, e e ai que
// aparecem ou somem o "Em quantas vezes?" e os "Qual?".

const ROTULO_OPCAO = { Nao: 'Não' };
const MASCARAS = { cpf: mascaraCpf, cep: mascaraCep, telefone: mascaraTelefone };

// A ficha gravada vira o rascunho: as datas em dd/mm/aaaa, como se digita.
function rascunhoDe(p) {
  const valores = {};
  CAMPOS_FICHA.forEach(c => {
    const v = String(p[c.chave] == null ? '' : p[c.chave]);
    valores[c.chave] = c.tipo === 'data' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? formatDataBR(v) : v;
  });
  return valores;
}

// O rascunho como a conferencia espera: as datas em ISO (a que nao virou
// data fica como foi escrita, pra conferencia acusar).
function valoresDoRascunho(valores) {
  const saida = { ...valores };
  CAMPOS_FICHA.filter(c => c.tipo === 'data').forEach(c => {
    const t = String(saida[c.chave] || '').trim();
    saida[c.chave] = t ? (dataISOdeBR(t) || t) : '';
  });
  return saida;
}

function campoEditavel(campo, valores, erros) {
  const v = valores[campo.chave] == null ? '' : String(valores[campo.chave]);
  const erro = erros.find(e => e.chave === campo.chave);
  const marcadoSem = campo.sem && v === campo.sem;
  let entrada;
  if (campo.tipo === 'escolha') {
    entrada = `<div class="acao-escolha">${campo.opcoes.map(op => `
      <button class="acao-escolha-opcao ${v === op ? 'ativo' : ''}" data-action="pretendente-editar-escolha" data-campo="${campo.chave}" data-value="${escapeHtml(op)}">${escapeHtml(ROTULO_OPCAO[op] || op)}</button>`).join('')}</div>`;
  } else {
    const tipo = campo.tipo === 'email' ? 'email' : campo.tipo === 'telefone' ? 'tel' : 'text';
    const teclado = ['cpf', 'cep', 'data', 'numero'].includes(campo.tipo) ? ' inputmode="numeric"' : '';
    const max = campo.tipo === 'cpf' ? 14 : campo.tipo === 'cep' ? 9 : campo.tipo === 'telefone' ? 15 : campo.tipo === 'data' ? 10 : campo.tipo === 'uf' ? 2 : (campo.max || 120);
    entrada = `<input type="${tipo}"${teclado} maxlength="${max}" autocomplete="off" data-pretendente-campo="${campo.chave}"
      ${campo.tipo === 'data' ? 'class="campo-data" placeholder="dd/mm/aaaa"' : ''} value="${marcadoSem ? '' : escapeHtml(v)}" ${marcadoSem ? `disabled placeholder="${escapeHtml(campo.sem)}"` : ''}>`;
    if (campo.sem) {
      entrada += `<button class="acao-escolha-opcao pret-editar-sem ${marcadoSem ? 'ativo' : ''}" data-action="pretendente-editar-sem" data-campo="${campo.chave}">${escapeHtml(campo.sem)}</button>`;
    }
  }
  return `
    <div class="field pret-editar-campo${erro ? ' com-erro' : ''}">
      <label>${escapeHtml(campo.rotulo)}</label>
      ${entrada}
      ${erro ? `<div class="pret-editar-erro">${escapeHtml(erro.msg)}</div>` : ''}
    </div>`;
}

function formularioEdicao(p) {
  const ed = state.pretendenteEditando;
  const salvando = state.pretendenteSalvando;
  return `
    <div class="card pret-editar no-print">
      <div class="painel-titulo">✏️ Corrigir a ficha</div>
      <div class="pret-explica">${ehAprovado(p)
        ? 'Esta ficha já foi aprovada: aqui muda só a ficha guardada. O cadastro e a carteirinha do irmão se corrigem em Membros.'
        : 'Corrija o que o pretendente avisou e toque em Salvar.'}</div>
      ${ed.erros.length ? `<div class="alert" style="margin-bottom:10px;"><div class="alert-msg">${ed.erros.length === 1 ? 'Falta 1 coisa - está marcada' : `Faltam ${ed.erros.length} coisas - estão marcadas`} em vermelho.</div></div>` : ''}
      ${PARTES_FICHA.map(parte => `
        <div class="ficha-parte-titulo pret-editar-parte">${escapeHtml(parte.titulo)}</div>
        ${parte.campos.filter(c => campoVisivel(c, ed.valores)).map(c => campoEditavel(c, ed.valores, ed.erros)).join('')}`).join('')}
      <div class="row-gap" style="margin-top:12px;">
        <button class="btn" style="flex:1;" data-action="pretendente-editar-salvar" data-id="${escapeHtml(p.id)}" ${salvando ? 'disabled' : ''}>${salvando ? 'Salvando…' : '💾 Salvar correção'}</button>
        <button class="btn secondary" style="flex:1;" data-action="pretendente-editar-cancelar" ${salvando ? 'disabled' : ''}>Cancelar</button>
      </div>
    </div>`;
}

// O que se digita no formulario: so lembra (e poe a mascara), sem
// redesenhar. Devolve true se o campo era daqui.
export function atualizarCampoPretendente(el) {
  // O 📲 de quem recebe a ficha no WhatsApp.
  const whats = el && el.dataset && el.dataset.fichaWhats;
  if (whats && state.fichaWhatsAppEditando) {
    if (whats === 'telefone') el.value = mascaraTelefone(el.value);
    state.fichaWhatsAppEditando[whats] = el.value;
    return true;
  }
  const ed = state.pretendenteEditando;
  const chave = el && el.dataset && el.dataset.pretendenteCampo;
  if (!ed || !chave) return false;
  const campo = CAMPOS_FICHA.find(c => c.chave === chave);
  if (campo && MASCARAS[campo.tipo]) el.value = MASCARAS[campo.tipo](el.value);
  if (campo && campo.tipo === 'uf') el.value = el.value.toUpperCase().replace(/[^A-Z]/g, '');
  if (chave === 'parcelas') el.value = el.value.replace(/\D/g, '');
  ed.valores[chave] = el.value;
  return true;
}

function renderFicha(p) {
  const celular = soDigitos(p.celular);
  const editando = state.pretendenteEditando && state.pretendenteEditando.id === p.id;
  return `
    <div class="back-link on-photo no-print" data-action="fechar-pretendente">‹ Voltar à lista</div>
    <div class="pc-fluxo">
    <div class="card pret-cabeca">
      <div class="pret-cabeca-topo">
        <div>
          <div class="pret-nome">${escapeHtml(p.nomeColete || '(sem nome)')}</div>
          <div class="pret-nome-completo">${escapeHtml(p.nomeCompleto || '')}</div>
        </div>
        ${seloSituacao(p)}
      </div>
      <div class="pret-meta">${escapeHtml(nomeDivisaoAdmissao(p.divisao))}${p.enviadoEm ? ` · enviada em ${escapeHtml(p.enviadoEm)}` : ''}</div>
      ${celular ? `
        <div class="row-gap no-print" style="margin-top:12px;">
          <a class="btn secondary" style="flex:1;" href="tel:${celular}">📞 Ligar</a>
          <a class="btn secondary" style="flex:1;" href="https://wa.me/55${celular}" target="_blank" rel="noopener">💬 WhatsApp</a>
        </div>` : ''}
      ${editando ? '' : `
        ${ehAprovado(p) ? caixaAprovado(p) : acoesDaFicha(p)}
        <button class="btn secondary block no-print pret-editar-botao" data-action="pretendente-editar" data-id="${escapeHtml(p.id)}">✏️ Editar ficha</button>
        ${botaoGerarRelatorio(`pretendente-${p.id}`, [
          { acao: 'pretendente-whatsapp', rotulo: '📋 WhatsApp', id: p.id },
          { acao: 'pretendente-pdf', rotulo: '📄 PDF', id: p.id },
        ])}`}
    </div>
    ${editando ? formularioEdicao(p) : partesDoPretendente(p).map(parte => `
      <div class="card pret-parte">
        <div class="ficha-parte-titulo">${escapeHtml(parte.titulo)}</div>
        ${parte.linhas.map(l => `
          <div class="pret-dado">
            <div class="pret-dado-rotulo">${escapeHtml(l.rotulo)}</div>
            <div class="pret-dado-valor">${escapeHtml(l.valor || '-')}</div>
          </div>`).join('')}
      </div>`).join('')}
    </div>`;
}

// ---------- a aba ----------

export function renderAdminPretendentes() {
  if (state.pretendentesCarregando && !state.pretendentesDados) return '<div class="loading">Buscando as fichas…</div>';
  if (state.pretendentesErro) return `${cardLink()}<div class="alert"><div class="alert-msg">Não deu pra buscar as fichas: ${escapeHtml(state.pretendentesErro)}.</div></div>`;
  const aberto = state.pretendenteAberto && doId(state.pretendenteAberto);
  if (aberto) return renderFicha(aberto);
  // No PC (layout largo): os links de um lado, as fichas do outro.
  return `<div class="pc-colunas"><div>${cardLink()}</div><div>${renderLista()}</div></div>`;
}

async function salvarWhatsApp(divisao, nome, telefone) {
  state.fichaWhatsAppSalvando = true;
  render();
  try {
    const r = await api('fichaWhatsAppSalvar', { divisao, nome, telefone });
    const contatos = { ...(state.fichaWhatsApp || {}) };
    if (r.contato) contatos[divisao] = r.contato;
    else delete contatos[divisao];
    state.fichaWhatsApp = contatos;
    state.fichaWhatsAppEditando = null;
    mostrarAviso(r.contato ? `📲 ${nomeDivisaoAdmissao(divisao)}: a ficha vai pro WhatsApp de ${r.contato.nome}` : `📲 ${nomeDivisaoAdmissao(divisao)}: a ficha chega só no app`);
  } catch (err) {
    anotarErroPego(err);
    // O balao do api() ja explica o erro.
  }
  state.fichaWhatsAppSalvando = false;
  render();
}

const agoraBR = () => new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', '');

export const acoes = {
  'pretendente-copiar-link': async (id, target, action, e) => {
    const valor = target.dataset.value;
    await copiarTexto(valor === 'mesa' ? linkDaMesa(document.baseURI) : link(valor));
  },
  'abrir-pretendente': async (id, target, action, e) => {
    state.pretendenteAberto = id;
    state.pretendenteConfirmar = null;
    state.pretendenteEditando = null;
    state.gerarRelatorioAberto = null;
    render();
    window.scrollTo(0, 0);
  },
  'fechar-pretendente': async (id, target, action, e) => {
    state.pretendenteAberto = null;
    state.pretendenteConfirmar = null;
    state.pretendenteEditando = null;
    return render();
  },
  'pretendentes-aprovados': async (id, target, action, e) => {
    state.pretendentesAprovadosAbertos = !state.pretendentesAprovadosAbertos;
    return render();
  },
  // Abre a confirmacao do Aprovado ou do Desistiu; tocar de novo fecha.
  'pretendente-confirmar': async (id, target, action, e) => {
    const tipo = target.dataset.value;
    state.pretendenteConfirmar = state.pretendenteConfirmar && state.pretendenteConfirmar.tipo === tipo ? null : { tipo, destino: null };
    return render();
  },
  'pretendente-cancelar': async (id, target, action, e) => {
    state.pretendenteConfirmar = null;
    return render();
  },
  'pretendente-destino': async (id, target, action, e) => {
    if (state.pretendenteConfirmar) state.pretendenteConfirmar.destino = target.dataset.value;
    return render();
  },
  'pretendente-aprovar': async (id, target, action, e) => {
    const p = doId(id);
    const conf = state.pretendenteConfirmar;
    if (!p || !conf || state.pretendenteSalvando) return;
    const destino = p.divisao === 'regional' ? conf.destino : p.divisao;
    if (!destino) return;
    state.pretendenteSalvando = true;
    render();
    try {
      const r = await api('pretendenteAprovar', { id, destino });
      p.situacao = 'Aprovado';
      p.membroId = r.membroId;
      p.atualizadoEm = agoraBR();
      state.pretendenteConfirmar = null;
      // O livro de Entrada/Saida ganhou a entrada dele: le de novo quando abrir.
      state.movimentosDados = null;
      mostrarAviso(`✅ ${p.nomeColete} entrou na ${nomeDivisaoAdmissao(r.divisao || destino)}`);
      // O cadastro novo aparece em Membros sem tirar a tela do lugar.
      recarregarEventos();
    } catch (err) {
      anotarErroPego(err);
      // O balao do api() ja explica o erro.
    }
    state.pretendenteSalvando = false;
    render();
  },
  'pretendente-desistiu': async (id, target, action, e) => {
    const p = doId(id);
    if (!p || state.pretendenteSalvando) return;
    state.pretendenteSalvando = true;
    render();
    try {
      await api('pretendenteRemover', { id });
      state.pretendentesDados = lista().filter(x => x.id !== id);
      state.pretendenteAberto = null;
      state.pretendenteConfirmar = null;
      mostrarAviso(`❌ Ficha de ${p.nomeColete || 'pretendente'} apagada`);
    } catch (err) {
      anotarErroPego(err);
      // O balao do api() ja explica o erro.
    }
    state.pretendenteSalvando = false;
    render();
  },
  // ✏️ Editar: abre o formulario com a ficha gravada.
  'pretendente-editar': async (id, target, action, e) => {
    const p = doId(id);
    if (!p) return;
    state.pretendenteConfirmar = null;
    state.gerarRelatorioAberto = null;
    state.pretendenteEditando = { id, valores: rascunhoDe(p), erros: [] };
    return render();
  },
  'pretendente-editar-cancelar': async (id, target, action, e) => {
    state.pretendenteEditando = null;
    return render();
  },
  'pretendente-editar-escolha': async (id, target, action, e) => {
    const ed = state.pretendenteEditando;
    if (!ed) return;
    ed.valores[target.dataset.campo] = target.dataset.value;
    ed.erros = ed.erros.filter(x => x.chave !== target.dataset.campo);
    return render();
  },
  // O "Não tem"/"Não tenho" do complemento e do telefone residencial: liga e desliga.
  'pretendente-editar-sem': async (id, target, action, e) => {
    const ed = state.pretendenteEditando;
    const campo = CAMPOS_FICHA.find(c => c.chave === target.dataset.campo);
    if (!ed || !campo) return;
    ed.valores[campo.chave] = ed.valores[campo.chave] === campo.sem ? '' : campo.sem;
    return render();
  },
  'pretendente-editar-salvar': async (id, target, action, e) => {
    const ed = state.pretendenteEditando;
    const p = doId(id);
    if (!ed || !p || state.pretendenteSalvando) return;
    const valores = valoresDoRascunho(ed.valores);
    ed.erros = conferirFicha(valores, hojeISO());
    if (ed.erros.length) return render();
    state.pretendenteSalvando = true;
    render();
    try {
      const r = await api('pretendenteEditar', { id, ...fichaParaEnvio(valores) });
      state.pretendentesDados = lista().map(x => (x.id === id ? r.pretendente : x));
      state.pretendenteEditando = null;
      mostrarAviso('✏️ Ficha corrigida');
      window.scrollTo(0, 0);
    } catch (err) {
      anotarErroPego(err);
      // O balao do api() ja explica o erro.
    }
    state.pretendenteSalvando = false;
    render();
  },
  // O 📲 de quem recebe a ficha no WhatsApp: abre, fecha, salva e tira.
  'ficha-whats-editar': async (id, target, action, e) => {
    const chave = target.dataset.value;
    const c = contatoDe(chave);
    state.fichaWhatsAppEditando = { divisao: chave, nome: c ? c.nome : '', telefone: c ? c.telefone : '', erro: '' };
    return render();
  },
  'ficha-whats-cancelar': async (id, target, action, e) => {
    state.fichaWhatsAppEditando = null;
    return render();
  },
  'ficha-whats-salvar': async (id, target, action, e) => {
    const ed = state.fichaWhatsAppEditando;
    if (!ed || state.fichaWhatsAppSalvando) return;
    ed.nome = String(ed.nome || '').trim();
    if (!ed.nome) { ed.erro = 'Escreva o nome de quem recebe.'; return render(); }
    if (!telefoneValido(ed.telefone)) { ed.erro = 'Telefone: coloque o DDD e o número.'; return render(); }
    await salvarWhatsApp(ed.divisao, ed.nome, ed.telefone);
  },
  'ficha-whats-tirar': async (id, target, action, e) => {
    const ed = state.fichaWhatsAppEditando;
    if (ed && !state.fichaWhatsAppSalvando) await salvarWhatsApp(ed.divisao, '', '');
  },
  'pretendente-whatsapp': async (id, target, action, e) => {
    const p = doId(id);
    if (p) await copiarTexto(textoFichaAdmissao(p));
  },
  'pretendente-pdf': async (id, target, action, e) => {
    const p = doId(id);
    if (p) imprimirTexto(textoFichaAdmissao(p));
  },
};
