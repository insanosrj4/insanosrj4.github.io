// Painel Social (Regional -> Social, 10/11/2026): o acompanhamento do
// Social Regional. Tres pedacos, todos do mesmo mes escolhido no topo:
//   - o calendario do mes so com as Acoes Sociais (de todas as divisoes e
//     do Regional) e, embaixo, a lista delas;
//   - o quadro das 6 divisoes: quem ja marcou/fez e quem ainda deve, com o
//     📋 Chamado pro grupo;
//   - as 4 Acoes Sociais obrigatorias do Regional no ano (Pascoa, Criancas,
//     Sangue, Natal), com o que falta pra cada uma;
//   - a grade do ano (divisao x mes) - tocar num mes leva pra ele.
// E a aba "Relatorio 10 dias": as Acoes Sociais de cada divisao num periodo
// (1-10, 11-20, 21-fim), com o texto pronto pro WhatsApp. E a aba
// "Planejadores": o planejador de Acoes Sociais de cada divisao, so leitura.
// O ➕ Registrar, embaixo do calendario, anota no caderno do Painel (aba
// PainelSocial, desde 07/12/2026) a Acao Social de qualquer divisao ou a
// Reuniao dos sociais. Nao e evento: so aparece aqui, sem convocado. O que
// esta no caderno ganha ✏️ Editar e 🗑️ Excluir, e a reuniao, a 📝 ATA.
// Le os eventos (state.events, buscados de novo ao entrar) e o caderno
// (state.painelRegistros). As contas moram em dominio/painel-social.js.
// Desde 04/12/2026 junta tambem o formulario oficial das Acoes Sociais
// (state.formSocial): calendario, lista, quadro, grade do ano e Relatorio
// 10 dias usam eventosDoPainel(). As obrigatorias e as reunioes usam os
// eventos do app com o caderno (eventosComCaderno()), sem o formulario; os
// planejadores, so os planejadores.

import { carregarFormularioSocial, carregarPainelSocial, carregarPlanejadoresDivisoes, recarregarEventos, salvarOuAvisar } from '../dados/carregar.js';
import { DIAS_SEMANA_LETRA, MESES_ABREV, NOMES_MESES, corTipoEvento, emojiTipoEvento, escopoPorChave, escoposNaOrdemOficial } from '../nucleo/config.js';
import { state } from '../nucleo/estado.js';
import { render } from '../nucleo/render.js';
import { copiarTexto, dataISOdeBR, diaDaSemana, escapeHtml, formatDataBR, hexParaRgba, hojeISO, mostrarAviso } from '../nucleo/util.js';
import { construirGradeCalendario } from '../dominio/estatisticas.js';
import { valeParaAsDivisoes } from '../dominio/obrigatoriedades.js';
import { quandoEOnde, situacaoPorChave } from '../dominio/acoes-sociais.js';
import { ESTADOS_SOCIAL, TIPO_REUNIAO, TIPO_SOCIAL, ataParaWhatsApp, chaveDoMes, doCaderno, doFormulario, ehDoPainel, ehReuniaoDosSociais, eventoAntigoDoPainel, juntarComCaderno, juntarComFormulario, reunioesSociaisDoMes, cumpriu, foiRealizada, gradeDoAno, gradePlanejadores, obrigatoriasDoAno, periodoDecendial, planejadoresDoMes, periodoVizinho, quadroDoMes, relatorioDecendial, rotuloDoDecendio, textoChamadoSocial, textoPrazoObrigatoria, textoRelatorioDecendial } from '../dominio/painel-social.js';

const COR_SOCIAL = corTipoEvento(TIPO_SOCIAL);
const COR_REUNIAO = corTipoEvento(TIPO_REUNIAO);
const COR_OK = '#4CAF6E';
const COR_ATENCAO = '#E0B24D';
const COR_URGENTE = '#D9573C';

// "Regional", "Barra", "Gardênia" - sem o " - RJ4".
function nomeCurto(categoria) {
  return categoria === 'regional' ? 'Regional' : escopoPorChave(categoria).nome.split(' - ')[0];
}

function mesOlhado() {
  const hoje = new Date();
  return {
    ano: state.painelSocialAno === null ? hoje.getFullYear() : state.painelSocialAno,
    mes: state.painelSocialMes === null ? hoje.getMonth() : state.painelSocialMes,
  };
}

// Os eventos do app + o caderno do Painel, sem repetir (juntarComCaderno).
function eventosComCaderno() { return juntarComCaderno(state.events, state.painelRegistros, hojeISO()); }

// ... + o formulario oficial, sem repetir (juntarComFormulario).
function eventosDoPainel() { return juntarComFormulario(eventosComCaderno(), state.formSocial, hojeISO()); }

function quadro() {
  const { ano, mes } = mesOlhado();
  return quadroDoMes(eventosDoPainel(), chaveDoMes(ano, mes), hojeISO());
}

// "04/12 às 01:02" a partir de '2026-12-04 01:02:33'.
function quandoBuscou(t) {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/.exec(String(t || ''));
  return m ? `${m[3]}/${m[2]} às ${m[4]}:${m[5]}` : '';
}

// O cartao do formulario oficial: quando foi a ultima busca, quantas acoes
// da RJ4 vieram e o 🔄 Buscar agora.
function cardFormulario() {
  const f = state.formSocial;
  const ocupado = state.formSocialCarregando || state.formSocialBuscando;
  const desde = f && f.desde ? formatDataBR(f.desde) : '01/12/2026';
  const linha = state.formSocialBuscando ? '🔄 Buscando no formulário oficial…'
    : state.formSocialCarregando ? '🔄 Lendo o formulário oficial…'
    : f ? `${f.acoes.length} ${f.acoes.length === 1 ? 'ação' : 'ações'} da RJ4 desde ${escapeHtml(desde)}${f.buscadoEm ? ` · buscado em ${escapeHtml(quandoBuscou(f.buscadoEm))}` : ' · ainda não buscado'}`
    : '';
  return `
    <div class="card painel-social-form-oficial no-print">
      <div class="painel-social-form-oficial-linha">
        <div style="min-width:0;">
          <div class="painel-titulo" style="margin:0;">📋 Formulário oficial</div>
          <div class="painel-social-detalhe">${linha}</div>
        </div>
        <button class="btn secondary" data-action="painel-social-formulario-buscar" ${ocupado ? 'disabled' : ''}>🔄 Buscar agora</button>
      </div>
      ${state.formSocialErro ? `<div class="painel-social-detalhe" style="color:${COR_URGENTE}; margin-top:6px;">Não consegui ler o formulário (${escapeHtml(state.formSocialErro)}). O painel mostra só o que está no app.</div>` : ''}
    </div>
  `;
}

// As marcas de cada acao no Painel: de onde ela veio (o seu registro, o
// formulario, os dois) ou o aviso de que ninguem mandou o formulario.
function marcaFormulario(ev) {
  const marcas = [];
  if (doCaderno(ev)) marcas.push('📝 Seu registro');
  else if (ev.registro) marcas.push('📝 Também no seu registro');
  if (doFormulario(ev)) marcas.push(`📋 Do formulário${ev.formulario.social ? ` · ${escapeHtml(ev.formulario.social)}` : ''}`);
  else if (ev.formulario) marcas.push('📋 Também no formulário');
  const aviso = ev.semFormulario ? `<div class="painel-social-detalhe painel-social-marca" style="color:${COR_ATENCAO};">⚠️ Sem formulário enviado</div>` : '';
  return (marcas.length ? `<div class="painel-social-detalhe painel-social-marca">${marcas.join(' · ')}</div>` : '') + aviso;
}

// Tocar abre o evento - menos o que so existe no formulario ou no caderno,
// que nao sao eventos.
function ehEventoDoApp(ev) { return !doFormulario(ev) && !doCaderno(ev); }
function abrirEvento(ev) { return ehEventoDoApp(ev) ? `data-action="open-event" data-id="${escapeHtml(ev.id)}"` : ''; }

// O cartao do caderno: lendo, ou o erro (o Painel segue com o resto).
function avisoDoCaderno() {
  if (state.painelRegistrosCarregando && !state.painelRegistros) return '<div class="painel-social-busca no-print">🔄 Lendo os seus registros…</div>';
  if (state.painelRegistrosErro) {
    return `
      <div class="alert" style="margin-bottom:12px;">
        <div class="alert-msg">Não consegui ler os seus registros do Painel (${escapeHtml(state.painelRegistrosErro)}).</div>
        <button class="btn secondary block" data-action="painel-social-caderno-ler" style="margin-top:8px;">Tentar de novo</button>
      </div>
    `;
  }
  return '';
}

// Os eventos que o ➕ criava ate 07/12/2026 aparecem no app inteiro. Este
// cartao traz todos pro caderno de uma vez e apaga os eventos.
function cardMigrar() {
  const antigos = state.events.filter(eventoAntigoDoPainel);
  if (!antigos.length) return '';
  return `
    <div class="card no-print" style="border-color:${COR_ATENCAO};">
      <div class="painel-titulo" style="margin:0 0 4px;">📦 ${antigos.length} ${antigos.length === 1 ? 'registro antigo' : 'registros antigos'} do Painel</div>
      <div class="painel-social-detalhe">Criados pelo ➕ antes de 07/12, ainda como eventos: aparecem no calendário, na tela inicial e no resto do app. Trazer pro Painel tira eles de lá (e os convocados junto) e deixa só aqui, com os mesmos dados${antigos.some(ehReuniaoDosSociais) ? ' e a ATA' : ''}.</div>
      <button class="btn block" style="margin-top:10px;" data-action="painel-social-migrar" ${state.painelSocialMigrando || !state.painelRegistros ? 'disabled' : ''}>${state.painelSocialMigrando ? 'Trazendo…' : '📦 Trazer pro Painel'}</button>
    </div>
  `;
}

function avisoDaBusca() {
  return `
    ${state.eventosAtualizando ? '<div class="painel-social-busca no-print">🔄 Buscando as ações marcadas pelas divisões…</div>' : ''}
    ${state.eventosErro ? `
      <div class="alert" style="margin-bottom:12px;">
        <div class="alert-msg">Não consegui buscar os eventos mais novos (${escapeHtml(state.eventosErro)}). O painel mostra o que o app já tinha.</div>
        <button class="btn secondary block" data-action="painel-social-atualizar" style="margin-top:8px;">Tentar de novo</button>
      </div>
    ` : ''}
  `;
}

export function renderAdminPainelSocial() {
  if (state.adminTab === 'painel-social-relatorio') return renderRelatorioDecendial();
  if (state.adminTab === 'painel-social-planejadores') return renderPlanejadores();
  const { ano, mes } = mesOlhado();
  const q = quadro();
  const reunioes = reunioesSociaisDoMes(eventosComCaderno(), chaveDoMes(ano, mes));
  return `
    ${avisoDaBusca()}
    ${avisoDoCaderno()}
    ${cardMigrar()}
    ${cardFormulario()}
    <div class="pc-colunas"><div>
    <div class="card calendario-card">
      <div class="calendario-cabecalho">
        <button class="btn ghost" data-action="painel-social-mes" data-value="-1" aria-label="Mês anterior">‹</button>
        <div class="calendario-titulo">${NOMES_MESES[mes]} de ${ano}</div>
        <button class="btn ghost" data-action="painel-social-mes" data-value="1" aria-label="Próximo mês">›</button>
      </div>
      ${calendario(ano, mes, q.acoes.concat(reunioes), obrigatoriasDoAno(eventosComCaderno(), ano, hojeISO()))}
      <div class="painel-social-legenda">🤝 Ações Sociais · 📊 reuniões dos sociais · o nome no dia é de quem marcou · tracejado = obrigatória do Regional ainda sem evento</div>
    </div>
    ${state.painelSocialForm ? formularioRegistrar() : '<button class="btn block no-print" style="margin-bottom:14px;" data-action="painel-social-form-abrir">➕ Registrar</button>'}
    ${listaDoMes(q)}
    ${listaDeReunioes(reunioes, q.nomeMes)}
    </div><div>
    ${cardDivisoes(q)}
    ${cardObrigatorias(ano)}
    </div></div>
    ${cardAno(ano)}
  `;
}

// ---------- o calendario do mes ----------

// O dia de referencia de uma obrigatoria que ainda nao tem evento ganha um
// contorno tracejado com o emoji dela - lembrete de que ali tem que ter.
function calendario(ano, mes, acoes, obrigatorias) {
  const hoje = hojeISO();
  const porDia = {};
  acoes.forEach(ev => { (porDia[ev.data] = porDia[ev.data] || []).push(ev); });
  const lembrete = {};
  obrigatorias.filter(s => !s.evento).forEach(s => { lembrete[s.referencia] = s; });
  const estiloDe = cor => `border-color:${cor}; background:${hexParaRgba(cor, 0.18)}; --cor-dia:${cor};`;
  return `
    <div class="calendario-grade">
      ${DIAS_SEMANA_LETRA.map(l => `<div class="calendario-dia-semana">${l}</div>`).join('')}
      ${construirGradeCalendario(ano, mes).map(dia => {
        if (dia === null) return '<div class="calendario-dia calendario-dia-vazio"></div>';
        const iso = `${chaveDoMes(ano, mes)}-${String(dia).padStart(2, '0')}`;
        const doDia = porDia[iso] || [];
        const soReuniao = doDia.length > 0 && doDia.every(ehReuniaoDosSociais);
        const rotulo = doDia.length > 1 ? `${doDia.length} eventos` : doDia.length ? (soReuniao ? 'Sociais' : nomeCurto(doDia[0].categoria)) : '';
        const emojis = [doDia.some(ev => !ehReuniaoDosSociais(ev)) ? emojiTipoEvento(TIPO_SOCIAL) : '', doDia.some(ehReuniaoDosSociais) ? emojiTipoEvento(TIPO_REUNIAO) : ''].join('');
        const ob = !doDia.length && lembrete[iso];
        if (ob) {
          return `
          <div class="calendario-dia painel-social-dia-obrigatoria${iso === hoje ? ' calendario-dia-hoje' : ''}" title="${escapeHtml(`${ob.ob.nome} - obrigatória do Regional, ainda sem evento`)}">
            <span class="calendario-dia-numero">${dia}</span>
            <span class="calendario-dia-emoji">${ob.ob.emoji}</span><span class="calendario-dia-origem">${escapeHtml(ob.ob.curto)}</span>
          </div>
        `;
        }
        return `
          <div class="calendario-dia${iso === hoje ? ' calendario-dia-hoje' : ''}${doDia.length ? ' tem-evento' : ''}" style="${doDia.length ? estiloDe(soReuniao ? COR_REUNIAO : COR_SOCIAL) : ''}"
               title="${escapeHtml(doDia.map(ev => `${ehReuniaoDosSociais(ev) ? 'Reunião dos sociais' : nomeCurto(ev.categoria)} - ${ev.nome}`).join('\n'))}">
            <span class="calendario-dia-numero">${dia}</span>
            ${doDia.length ? `<span class="calendario-dia-emoji">${emojis}</span><span class="calendario-dia-origem">${escapeHtml(rotulo)}</span>` : ''}
          </div>
        `;
      }).join('')}
    </div>
  `;
}

// A lista das acoes do mes, embaixo do calendario: dia, quem fez e o
// degrau (📅 marcada / 🏁 realizada). "Abrir" leva ao evento e o voltar
// traz de volta pra ca (open-event guarda a aba).
function listaDoMes(q) {
  if (!q.acoes.length) {
    return `<div class="card"><div class="empty" style="padding:8px 0;">Nenhuma Ação Social marcada em ${escapeHtml(q.nomeMes)}.</div></div>`;
  }
  return `
    <div class="rotulo-secao">Ações sociais de ${escapeHtml(q.nomeMes)} · ${q.acoes.length}</div>
    <div class="card" style="padding:4px 16px;">
      ${q.acoes.map(ev => {
        const e = ESTADOS_SOCIAL[foiRealizada(ev) ? 'realizada' : 'marcada'];
        const diaHora = [`${diaDaSemana(ev.data)}, ${formatDataBR(ev.data).slice(0, 5)}`, ev.horario].filter(Boolean).join(' · ');
        return `
          <div class="member-row painel-social-acao">
            <div class="member-head" ${abrirEvento(ev)}>
              <div class="painel-social-acao-corpo">
                <div class="member-name">${escapeHtml(ev.nome)}</div>
                <div class="painel-social-detalhe">${escapeHtml(diaHora)} · <b>${escapeHtml(nomeCurto(ev.categoria))}</b></div>
                ${!ehEventoDoApp(ev) && ev.outros ? `<div class="painel-social-detalhe" style="white-space:pre-wrap;">↳ ${escapeHtml(ev.outros)}</div>` : ''}
                ${marcaFormulario(ev)}
              </div>
              <span class="painel-social-pilula ${foiRealizada(ev) ? 'realizada' : 'marcada'}">${e.emoji} ${e.rotulo}</span>
            </div>
            ${botoesDoPainel(ev)}
          </div>
        `;
      }).join('')}
    </div>
  `;
}

// ✏️ Editar e 🗑️ Excluir, so no que esta no caderno (ehDoPainel) - mesmo
// quando ele se juntou a uma Acao Social do app: os botoes mexem so no seu
// registro, nunca no evento da divisao. Excluir pede o segundo toque.
function botoesDoPainel(ev) {
  if (!ehDoPainel(ev)) return '';
  const r = ev.registro;
  if (state.painelSocialExcluir === r.id) {
    return `
      <div class="alert no-print" style="margin:6px 0 10px;">
        <div class="alert-title">Excluir "${escapeHtml(r.nome)}"?</div>
        <div class="alert-msg">Apaga o seu registro${r.oQue === 'reuniao' && r.ata ? ', junto com a ATA' : ''}${doCaderno(ev) ? '' : '. O evento da divisão continua'}. Não dá para desfazer.</div>
        <div class="row-gap" style="margin-top:10px;">
          <button class="btn danger" data-action="painel-social-excluir" data-id="${escapeHtml(r.id)}">Sim, excluir</button>
          <button class="btn secondary" data-action="painel-social-excluir-cancelar">Cancelar</button>
        </div>
      </div>
    `;
  }
  return `
    <div class="painel-social-botoes no-print">
      ${r.oQue === 'reuniao' ? `<button class="btn ghost" data-action="painel-social-ata-abrir" data-id="${escapeHtml(r.id)}">📝 ATA${r.ata ? ' ✓' : ''}</button>` : ''}
      <button class="btn ghost" data-action="painel-social-editar" data-id="${escapeHtml(r.id)}">✏️ Editar</button>
      <button class="btn ghost" data-action="painel-social-excluir-pedir" data-id="${escapeHtml(r.id)}">🗑️ Excluir</button>
    </div>
    ${state.painelAtaAberta === r.id ? caixaDaAta(r) : ''}
  `;
}

// 📝 A ATA da reuniao (18/11/2026; no Painel desde 07/12/2026): so o
// Social Regional le e escreve, aqui. 📋 copia pro WhatsApp com o nome e a
// data no topo. Digitar nao redesenha (atualizarCampoPainelSocial).
function textoDaAta(r) {
  return state.painelAtaRascunho && state.painelAtaRascunho.id === r.id ? state.painelAtaRascunho.texto : (r.ata || '');
}

function caixaDaAta(r) {
  const texto = textoDaAta(r);
  const mudou = texto.trim() !== (r.ata || '').trim();
  return `
    <div class="no-print" style="margin:6px 0 12px;">
      <textarea id="painel-ata-texto" data-psata="${escapeHtml(r.id)}" rows="10" style="width:100%;"
        placeholder="Presentes, pauta, decisões, próximos passos…">${escapeHtml(texto)}</textarea>
      <div class="row-gap" style="margin-top:8px;">
        <button class="btn" style="flex:1;" data-action="painel-social-ata-salvar" data-id="${escapeHtml(r.id)}" ${state.painelAtaSalvando ? 'disabled' : ''}>${state.painelAtaSalvando ? 'Salvando…' : (mudou || !r.ata ? '💾 Salvar ATA' : '✓ ATA salva')}</button>
        <button class="btn secondary" style="flex:1;" data-action="painel-social-ata-copiar" data-id="${escapeHtml(r.id)}" ${texto.trim() ? '' : 'disabled'}>📋 WhatsApp</button>
      </div>
    </div>
  `;
}

// As reunioes dos sociais do mes, a parte das acoes: nao contam no quadro.
function listaDeReunioes(reunioes, nomeMes) {
  if (!reunioes.length) return '';
  return `
    <div class="rotulo-secao">Reuniões dos sociais de ${escapeHtml(nomeMes)} · ${reunioes.length}</div>
    <div class="card" style="padding:4px 16px;">
      ${reunioes.map(ev => linhaDoRelatorio(ev, ev.endereco || '', true)).join('')}
    </div>
  `;
}

// ---------- o quadro das divisoes no mes ----------

function corDoEstado(estado, q) {
  if (cumpriu(estado)) return COR_OK;
  if (estado === 'nao-fez') return COR_URGENTE;
  if (estado === 'pendente') return q.urgente ? COR_URGENTE : COR_ATENCAO;
  return 'var(--line-strong)';
}

// O que cobre a divisao no mes: as acoes dela e, se ela nao tem nenhuma, a
// do Regional que vale pra todas.
function detalheDivisao(l) {
  const linha = (ev, doRegional) => {
    const e = ESTADOS_SOCIAL[foiRealizada(ev) ? 'realizada' : 'marcada'];
    return `<div class="painel-social-detalhe">${e.emoji} ${doRegional ? 'pelo Regional: ' : ''}${escapeHtml(ev.nome)} · ${escapeHtml(formatDataBR(ev.data).slice(0, 5))}</div>`;
  };
  if (l.proprias.length) return l.proprias.map(ev => linha(ev, false)).join('');
  if (l.regionais.length) return l.regionais.map(ev => linha(ev, true)).join('');
  return `<div class="painel-social-detalhe">${escapeHtml(ESTADOS_SOCIAL[l.estado].rotulo)}</div>`;
}

function cardDivisoes(q) {
  const n = q.faltando.length;
  let topo;
  if (q.atual) {
    const dias = q.diasRestantes <= 0 ? 'último dia do mês' : q.diasRestantes === 1 ? 'falta 1 dia' : `faltam ${q.diasRestantes} dias`;
    topo = `${q.emDia.length} de ${q.divisoes.length} já marcaram · ${dias}`;
  } else if (q.passado) {
    topo = `${q.emDia.length} de ${q.divisoes.length} fizeram`;
  } else {
    topo = `${q.emDia.length} de ${q.divisoes.length} já marcaram`;
  }
  const corTopo = n ? (q.urgente || q.passado ? COR_URGENTE : COR_ATENCAO) : COR_OK;
  return `
    <div class="rotulo-secao">Divisões em ${escapeHtml(q.nomeMes)}</div>
    <div class="card" style="padding:0; overflow:hidden;">
      <div class="painel-social-topo">
        <div style="font-size:12px; font-weight:600; color:${q.emDia.length === q.divisoes.length ? COR_OK : corTopo};">${q.emDia.length === q.divisoes.length ? '✅' : '⚠️'} ${escapeHtml(topo)}</div>
        ${n && (q.atual || q.passado) ? '<button class="aviso-cobrar no-print" data-action="painel-social-chamado" title="Copiar pro WhatsApp">📋 Chamado</button>' : ''}
      </div>
      ${q.divisoes.map(l => {
        const cor = corDoEstado(l.estado, q);
        return `
          <div class="aviso-linha" style="border-left-color:${cor}; height:auto; min-height:52px; padding:8px 12px; cursor:default;">
            <div class="aviso-icone" style="border-color:${cor};">${ESTADOS_SOCIAL[l.estado].emoji}</div>
            <div class="aviso-texto">
              <div class="aviso-nome">${escapeHtml(l.escopo.nome)}</div>
              ${detalheDivisao(l)}
            </div>
          </div>
        `;
      }).join('')}
      <div class="painel-social-rodape">Ação Social do Regional vale para todas as divisões. 📅 marcada no calendário · 🏁 já aconteceu (encerrada).</div>
    </div>
  `;
}

// ---------- as 4 obrigatorias do Regional ----------

function corObrigatoria(s) {
  if (cumpriu(s.estado)) return COR_OK;
  if (s.estado === 'nao-fez' || s.urgente) return COR_URGENTE;
  return COR_ATENCAO;
}

// Uma linha por obrigatoria. Com evento, tocar abre o evento; sem, leva o
// painel pro mes dela.
function linhaObrigatoria(s) {
  const cor = corObrigatoria(s);
  const dataTexto = `${diaDaSemana(s.data)}, ${formatDataBR(s.data).slice(0, 5)}`;
  let detalhe;
  if (s.evento) {
    const e = ESTADOS_SOCIAL[s.estado];
    detalhe = `${e.emoji} ${escapeHtml(s.evento.nome)} · ${escapeHtml(dataTexto)}${s.conferir ? ' · <i>confira se é esta</i>' : ''}`;
  } else {
    detalhe = `${escapeHtml(dataTexto)}${s.ob.dataSugerida ? ' (data sugerida)' : ''} · ainda sem evento`;
  }
  const acao = s.evento && ehEventoDoApp(s.evento)
    ? `data-action="open-event" data-id="${escapeHtml(s.evento.id)}"`
    : `data-action="painel-social-ir-mes" data-value="${Number(s.data.slice(5, 7)) - 1}"`;
  const prazo = textoPrazoObrigatoria(s);
  return `
    <div class="aviso-linha" style="border-left-color:${cor}; height:auto; min-height:58px; padding:8px 12px;" ${acao}>
      <div class="aviso-icone${s.urgente ? ' pulsando' : ''}" style="border-color:${cor};">${s.ob.emoji}</div>
      <div class="aviso-texto">
        <div class="aviso-nome">${escapeHtml(s.ob.nome)}</div>
        <div class="painel-social-detalhe">${detalhe}</div>
        <div class="aviso-contagem" style="color:${s.estado === 'marcada' ? 'var(--text-muted)' : cor};">${escapeHtml(prazo)}</div>
      </div>
      <div class="aviso-seta">›</div>
    </div>
  `;
}

function cardObrigatorias(ano) {
  const lista = obrigatoriasDoAno(eventosComCaderno(), ano, hojeISO());
  const ok = lista.filter(s => cumpriu(s.estado)).length;
  const faltam = lista.filter(s => s.estado === 'pendente' || s.estado === 'nao-fez');
  const cor = !faltam.length ? COR_OK : faltam.some(s => s.estado === 'nao-fez' || s.urgente) ? COR_URGENTE : COR_ATENCAO;
  return `
    <div class="rotulo-secao">Obrigatórias do Regional em ${ano}</div>
    <div class="card" style="padding:0; overflow:hidden;">
      <div class="painel-social-topo">
        <div style="font-size:12px; font-weight:600; color:${cor};">${faltam.length ? '⚠️' : '✅'} ${ok} de ${lista.length} com Ação Social do Regional</div>
      </div>
      ${lista.map(linhaObrigatoria).join('')}
      <div class="painel-social-rodape">Conta a Ação Social do Regional perto da data, do app ou do seu registro (Páscoa: até 30 dias antes; as outras: o mês inteiro). Tocar abre o evento, ou o mês dele.</div>
    </div>
  `;
}

// ---------- a grade do ano ----------

function cardAno(ano) {
  const grade = gradeDoAno(eventosDoPainel(), ano, hojeISO());
  const { mes: mesAberto } = mesOlhado();
  return `
    <div class="rotulo-secao">O ano de ${ano}</div>
    <div class="card painel-social-ano">
      <div class="painel-social-grade" role="table" aria-label="Ação Social de cada divisão, mês a mês">
        <div class="painel-social-linha painel-social-cabeca" role="row">
          <span class="painel-social-nome"></span>
          ${MESES_ABREV.map((m, i) => `<span class="painel-social-celula${i === mesAberto ? ' aberto' : ''}" role="columnheader">${m[0]}</span>`).join('')}
          <span class="painel-social-conta" title="Meses cumpridos, dos que já fecharam">✔</span>
        </div>
        ${grade.map(linha => `
          <div class="painel-social-linha" role="row">
            <span class="painel-social-nome">${escapeHtml(nomeCurto(linha.escopo.chave))}</span>
            ${linha.celulas.map((c, i) => `
              <span class="painel-social-celula estado-${c.estado}${c.peloRegional ? ' pelo-regional' : ''}${i === mesAberto ? ' aberto' : ''}" role="cell"
                    data-action="painel-social-ir-mes" data-value="${i}"
                    title="${escapeHtml(`${NOMES_MESES[i]}: ${ESTADOS_SOCIAL[c.estado].rotulo}${c.peloRegional ? ' (pelo Regional)' : ''}`)}">${c.estado === 'futuro' ? '·' : ESTADOS_SOCIAL[c.estado].emoji}</span>
            `).join('')}
            <span class="painel-social-conta">${linha.fechados ? `${linha.cumpridos}/${linha.fechados}` : '—'}</span>
          </div>
        `).join('')}
      </div>
      <div class="painel-social-rodape" style="padding:10px 0 0;">
        🏁 realizada · 📅 marcada · ⚠️ ainda não marcou · ⭕ não fez · com contorno = pela ação do Regional.<br>
        ✔ = meses cumpridos, dos que já fecharam. Toque num mês para abrir.
      </div>
    </div>
  `;
}

// ---------- o relatorio de 10 em 10 dias ----------

function periodoOlhado() {
  return periodoDecendial(state.relatorioSocialInicio || hojeISO());
}

function relatorio() { return relatorioDecendial(eventosDoPainel(), periodoOlhado(), hojeISO()); }

function linhaDoRelatorio(ev, extra, comBotoes) {
  const feita = foiRealizada(ev);
  const e = ESTADOS_SOCIAL[feita ? 'realizada' : 'marcada'];
  const diaHora = [`${diaDaSemana(ev.data)}, ${formatDataBR(ev.data).slice(0, 5)}`, ev.horario].filter(Boolean).join(' · ');
  return `
    <div class="member-row painel-social-acao">
      <div class="member-head" ${abrirEvento(ev)}>
        <div class="painel-social-acao-corpo">
          <div class="member-name">${escapeHtml(ev.nome)}</div>
          <div class="painel-social-detalhe">${escapeHtml(diaHora)}${extra ? ' · ' + escapeHtml(extra) : ''}</div>
          ${ev.outros ? `<div class="painel-social-detalhe" style="white-space:pre-wrap;">↳ ${escapeHtml(ev.outros)}</div>` : ''}
          ${marcaFormulario(ev)}
        </div>
        <span class="painel-social-pilula ${feita ? 'realizada' : 'marcada'}">${e.emoji} ${e.rotulo}</span>
      </div>
      ${comBotoes ? botoesDoPainel(ev) : ''}
    </div>
  `;
}

function blocoDoRelatorio(nome, acoes, extraDe) {
  return `
    <div class="painel-social-relatorio-divisao">${escapeHtml(nome)}</div>
    ${acoes.length
      ? acoes.map(ev => linhaDoRelatorio(ev, extraDe ? extraDe(ev) : '')).join('')
      : '<div class="painel-social-detalhe painel-social-relatorio-vazio">— nenhuma Ação Social no período</div>'}
  `;
}

function renderRelatorioDecendial() {
  const r = relatorio();
  const p = r.periodo;
  let situacao;
  if (r.futuro) situacao = 'Período que ainda não começou';
  else if (r.emAndamento) situacao = r.diasParaFechar <= 0 ? 'Período em andamento · fecha hoje' : `Período em andamento · fecha em ${r.diasParaFechar} ${r.diasParaFechar === 1 ? 'dia' : 'dias'}`;
  else situacao = 'Período fechado';
  const resumo = [`🏁 ${r.realizadas} ${r.realizadas === 1 ? 'realizada' : 'realizadas'}`, `📅 ${r.marcadas} ${r.marcadas === 1 ? 'marcada' : 'marcadas'}`,
    `${r.semAcao.length} ${r.semAcao.length === 1 ? 'divisão' : 'divisões'} sem ação`].join(' · ');
  return `
    ${avisoDaBusca()}
    ${cardFormulario()}
    <div class="card">
      <div class="calendario-cabecalho">
        <button class="btn ghost" data-action="relatorio-social-periodo" data-value="-1" aria-label="Período anterior">‹</button>
        <div class="calendario-titulo" style="font-size:15px;">${escapeHtml(rotuloDoDecendio(p))}</div>
        <button class="btn ghost" data-action="relatorio-social-periodo" data-value="1" aria-label="Próximo período">›</button>
      </div>
      <div class="painel-social-legenda" style="margin-top:4px;">${p.numero}º período do mês · ${escapeHtml(situacao)}</div>
      <div class="painel-social-legenda" style="margin-top:4px; color:var(--text);">${escapeHtml(resumo)}</div>
    </div>
    <div class="card" style="padding:4px 16px 10px;">
      ${r.regionais.length ? blocoDoRelatorio(escopoPorChave('regional').nome, r.regionais, ev => valeParaAsDivisoes(ev) ? 'vale para todas as divisões' : '') : ''}
      ${r.divisoes.map(l => blocoDoRelatorio(l.escopo.nome, l.acoes)).join('')}
      ${r.reunioes.length ? `
        <div class="painel-social-relatorio-divisao">📊 Reuniões dos sociais</div>
        ${r.reunioes.map(ev => linhaDoRelatorio(ev, '')).join('')}
      ` : ''}
    </div>
    <button class="btn block no-print" data-action="relatorio-social-copiar">📋 Copiar relatório pro WhatsApp</button>
    <div class="painel-social-legenda">🏁 realizada (evento encerrado) · 📅 marcada, ainda não encerrada · tocar abre o evento</div>
  `;
}

// ---------- os planejadores das divisoes (so leitura) ----------

// Mesmo mes do Painel (o ‹ › e o mesmo): o que cada divisao planejou pra ele
// no planejador dela, e embaixo a grade do ano.
function itemPlanejado(a) {
  const sit = situacaoPorChave(a.situacao);
  const evento = a.eventoId ? state.events.find(ev => ev.id === a.eventoId) : null;
  const detalhe = [quandoEOnde(a), evento ? '📌 já virou evento' : ''].filter(Boolean).join(' · ');
  return `
    <div class="painel-social-plano${a.situacao === 'ideia' ? ' ideia' : ''}"${evento ? ` data-action="open-event" data-id="${escapeHtml(evento.id)}"` : ''}>
      <div class="painel-social-plano-nome">${a.emoji ? escapeHtml(a.emoji) + ' ' : ''}${escapeHtml(a.acao)}</div>
      <div class="painel-social-detalhe">${sit.emoji} ${escapeHtml(sit.rotulo)}${detalhe ? ' · ' + escapeHtml(detalhe) : ''}</div>
    </div>
  `;
}

function corDoPlano(l) {
  if (l.erro || !l.melhor) return 'var(--line-strong)';
  if (l.melhor === 'ideia') return COR_ATENCAO;
  return COR_OK;
}

function corpoDoPlano(l) {
  if (!l.carregado) return '<div class="painel-social-detalhe">…</div>';
  if (l.erro) return `<div class="painel-social-detalhe">Não consegui ler o planejador (${escapeHtml(l.erro)})</div>`;
  if (!l.itens.length) return '<div class="painel-social-detalhe painel-social-relatorio-vazio">— nada planejado para este mês</div>';
  return l.itens.map(itemPlanejado).join('');
}

function renderPlanejadores() {
  const { ano, mes } = mesOlhado();
  const dados = state.planejadoresDados;
  const linhas = planejadoresDoMes(dados, chaveDoMes(ano, mes));
  const comAcao = linhas.filter(l => l.escolhidas).length;
  const grade = gradePlanejadores(dados, ano);
  return `
    ${state.planejadoresCarregando ? '<div class="painel-social-busca no-print">🔄 Buscando os planejadores das divisões…</div>' : ''}
    <div class="card">
      <div class="calendario-cabecalho">
        <button class="btn ghost" data-action="painel-social-mes" data-value="-1" aria-label="Mês anterior">‹</button>
        <div class="calendario-titulo">${NOMES_MESES[mes]} de ${ano}</div>
        <button class="btn ghost" data-action="painel-social-mes" data-value="1" aria-label="Próximo mês">›</button>
      </div>
      <div class="painel-social-legenda" style="margin-top:4px;">${dados ? `${comAcao} de ${linhas.length} divisões já escolheram a ação do mês` : 'Ainda não li os planejadores'}</div>
    </div>
    <div class="rotulo-secao">Planejado para ${escapeHtml(NOMES_MESES[mes])}</div>
    <div class="card" style="padding:0; overflow:hidden;">
      ${linhas.map(l => `
        <div class="aviso-linha" style="border-left-color:${corDoPlano(l)}; height:auto; min-height:52px; padding:8px 12px; cursor:default; align-items:flex-start;">
          <div class="aviso-texto">
            <div class="aviso-nome">${escapeHtml(l.escopo.nome)}</div>
            ${corpoDoPlano(l)}
          </div>
        </div>
      `).join('')}
      <div class="painel-social-rodape">Só leitura: quem mexe é o Social de cada divisão, no planejador dela. 💡 ideia (ainda opção) · 📅 planejada · ✅ confirmada · 🏁 realizada.</div>
    </div>
    <div class="rotulo-secao">Planejamento de ${ano}</div>
    <div class="card painel-social-ano">
      <div class="painel-social-grade" role="table" aria-label="O que cada divisão planejou, mês a mês">
        <div class="painel-social-linha painel-social-cabeca" role="row">
          <span class="painel-social-nome"></span>
          ${MESES_ABREV.map((m, i) => `<span class="painel-social-celula${i === mes ? ' aberto' : ''}" role="columnheader">${m[0]}</span>`).join('')}
          <span class="painel-social-conta" title="Meses com ação escolhida">✔</span>
        </div>
        ${grade.map(linha => `
          <div class="painel-social-linha" role="row">
            <span class="painel-social-nome">${escapeHtml(nomeCurto(linha.escopo.chave))}</span>
            ${linha.celulas.map((c, i) => `
              <span class="painel-social-celula${c.melhor ? '' : ' estado-futuro'}${i === mes ? ' aberto' : ''}" role="cell"
                    data-action="painel-social-ir-mes" data-value="${i}"
                    title="${escapeHtml(`${NOMES_MESES[i]}: ${c.melhor ? situacaoPorChave(c.melhor).rotulo : 'nada planejado'}`)}">${c.melhor ? situacaoPorChave(c.melhor).emoji : '·'}</span>
            `).join('')}
            <span class="painel-social-conta">${linha.carregado ? `${linha.mesesComAcao}/12` : '—'}</span>
          </div>
        `).join('')}
      </div>
      <div class="painel-social-rodape" style="padding:10px 0 0;">
        Cada mês mostra o ponto mais adiantado do planejamento. ✔ = meses do ano com uma ação já escolhida. Toque num mês para abrir.
      </div>
    </div>
    <button class="btn secondary block no-print" data-action="planejadores-atualizar"${state.planejadoresCarregando ? ' disabled' : ''}>🔄 Buscar de novo</button>
  `;
}

// ---------- registrar no caderno do Painel ----------

// O Social Regional anota a Acao Social de qualquer divisao (ou do Regional)
// ou a 📊 Reuniao dos sociais, sem entrar em lugar nenhum. Desde 07/12/2026
// e um registro do caderno (aba PainelSocial), nao um evento: fica so aqui,
// sem convocado (decisao do Social Regional - o Painel e o controle dele).
//   - "Detalhes da acao social" / a pauta vao em `detalhes`.
//   - Acao Social: 📅 marcada ou 🏁 ja aconteceu; a data que passou conta
//     como realizada (registroComoEvento).
//   - Reuniao: sempre do Regional; a ATA se escreve na lista do mes.
//   - O ✏️ Editar troca tudo, ate a divisao.

function formVazio() {
  return { oQue: 'acao', categoria: '', nome: '', detalhes: '', data: '', horario: '', local: '', situacao: 'marcada', erro: '' };
}

const NOME_PADRAO_REUNIAO = 'Reunião dos Sociais';

// O ✏️ Editar: o mesmo formulario, preenchido com o registro. `editando` e o id.
function formDoRegistro(r) {
  return { ...formVazio(), editando: r.id, oQue: r.oQue === 'reuniao' ? 'reuniao' : 'acao', categoria: r.divisao || '',
    nome: r.nome || '', detalhes: r.detalhes || '', data: r.data ? formatDataBR(r.data) : '', horario: r.horario || '',
    local: r.local || '', situacao: r.situacao === 'realizada' ? 'realizada' : 'marcada' };
}

function chip(acao, valor, ativo, texto) {
  return `<button class="chip-option ${ativo ? 'active' : ''}" data-action="${acao}" data-value="${escapeHtml(valor)}">${texto}</button>`;
}

function camposAcao(f) {
  const jaFoi = f.situacao === 'realizada';
  return `
    <div class="field">
      <label>De quem é a ação</label>
      <div class="painel-social-chips">
        ${escoposNaOrdemOficial().map(e => chip('painel-social-form-divisao', e.chave, f.categoria === e.chave, escapeHtml(nomeCurto(e.chave)))).join('')}
      </div>
    </div>
    <div class="field"><label>Nome</label><input type="text" maxlength="120" data-psf="nome" value="${escapeHtml(f.nome)}" placeholder="Ex: Ação Social - Arrecadação de alimentos"></div>
    <div class="field"><label>Detalhes da ação social</label><textarea rows="3" maxlength="600" data-psf="detalhes" placeholder="O que foi feito, para quem, quanto arrecadou…">${escapeHtml(f.detalhes)}</textarea></div>
    ${camposQuando(f)}
    <div class="field">
      <label>Situação</label>
      <div class="painel-social-chips">
        ${chip('painel-social-form-situacao', 'marcada', !jaFoi, '📅 Marcada (vai acontecer)')}
        ${chip('painel-social-form-situacao', 'realizada', jaFoi, '🏁 Já aconteceu')}
      </div>
    </div>
  `;
}

function camposQuando(f) {
  return `
    <div class="row-gap">
      <div class="field" style="flex:1; min-width:130px;"><label>Data</label><input type="text" inputmode="numeric" maxlength="10" class="campo-data" data-psf="data" value="${escapeHtml(f.data)}" placeholder="dd/mm/aaaa" autocomplete="off"></div>
      <div class="field" style="flex:1; min-width:100px;"><label>Horário (opcional)</label><input type="time" data-psf="horario" value="${escapeHtml(f.horario)}"></div>
    </div>
    <div class="field"><label>Local (opcional)</label><input type="text" maxlength="200" data-psf="local" value="${escapeHtml(f.local)}" placeholder="${f.oQue === 'reuniao' ? 'Ex: Sede do Regional ou online' : 'Ex: Sede da Barra'}"></div>
  `;
}

function camposReuniao(f) {
  return `
    <div class="painel-social-detalhe" style="margin-bottom:10px;">📊 Do Regional · não vale pela Reunião do mês das divisões · a ATA se escreve na lista do mês</div>
    <div class="field"><label>Nome</label><input type="text" maxlength="120" data-psf="nome" value="${escapeHtml(f.nome)}" placeholder="${NOME_PADRAO_REUNIAO}"></div>
    <div class="field"><label>Pauta</label><textarea rows="3" maxlength="600" data-psf="detalhes" placeholder="O que vai ser tratado na reunião…">${escapeHtml(f.detalhes)}</textarea></div>
    ${camposQuando(f)}
  `;
}

function formularioRegistrar() {
  const f = state.painelSocialForm;
  const reuniao = f.oQue === 'reuniao';
  return `
    <div class="card no-print" id="painel-social-form">
      <div class="painel-titulo">${f.editando ? `✏️ Editar ${reuniao ? 'reunião dos sociais' : 'Ação Social'}` : '➕ Registrar'}</div>
      <div class="painel-social-detalhe" style="margin-bottom:10px;">📝 Fica só aqui no Painel: não vira evento, não convoca ninguém e não aparece no resto do app.</div>
      ${f.editando ? '' : `
        <div class="field">
          <label>O que vai ser</label>
          <div class="painel-social-chips">
            ${chip('painel-social-form-oque', 'acao', !reuniao, '🤝 Ação Social')}
            ${chip('painel-social-form-oque', 'reuniao', reuniao, '📊 Reunião dos sociais')}
          </div>
        </div>
      `}
      ${reuniao ? camposReuniao(f) : camposAcao(f)}
      ${f.erro ? `<div class="alert" style="margin-bottom:10px;"><div class="alert-msg">${escapeHtml(f.erro)}</div></div>` : ''}
      <div class="row-gap">
        <button class="btn" data-action="painel-social-form-salvar" ${state.painelSocialSalvando ? 'disabled' : ''}>${state.painelSocialSalvando ? 'Salvando…' : f.editando ? 'Salvar' : 'Registrar'}</button>
        <button class="btn secondary" data-action="painel-social-form-fechar">Cancelar</button>
      </div>
    </div>
  `;
}

// Os campos de texto so lembram (sem redesenhar), senao o teclado fecharia.
// A caixa da ATA tambem.
export function atualizarCampoPainelSocial(el) {
  if (!el.dataset) return false;
  if (el.dataset.psata) {
    state.painelAtaRascunho = { id: el.dataset.psata, texto: el.value };
    return true;
  }
  const chave = el.dataset.psf;
  if (!chave || !state.painelSocialForm) return false;
  state.painelSocialForm[chave] = el.value;
  return true;
}

// O registro que o formulario grava - ou o erro que impede. `antigo` e o
// registro que o ✏️ Editar esta corrigindo (a ATA dele fica).
export function registroDoFormulario(f, antigo) {
  const data = dataISOdeBR(f.data);
  const reuniao = f.oQue === 'reuniao';
  if (!reuniao && !f.categoria) return { erro: 'Escolha de quem é a ação (a divisão ou o Regional).' };
  if (!reuniao && !f.nome.trim()) return { erro: 'Escreva o nome da ação.' };
  if (!data) return { erro: 'A data precisa estar completa (dd/mm/aaaa).' };
  return {
    registro: {
      id: antigo ? antigo.id : '', oQue: reuniao ? 'reuniao' : 'acao', divisao: reuniao ? 'regional' : f.categoria,
      nome: f.nome.trim() || (reuniao ? NOME_PADRAO_REUNIAO : ''), data, horario: f.horario || '', local: f.local.trim(),
      detalhes: f.detalhes.trim(), situacao: reuniao ? 'marcada' : (f.situacao === 'realizada' ? 'realizada' : 'marcada'),
      ata: antigo ? antigo.ata || '' : '', eventoOrigem: antigo ? antigo.eventoOrigem || '' : '',
    },
  };
}

// O que vai pra planilha: o registro sem a ATA (que tem o proprio Salvar) e
// sem o "Evento de origem" (que so a migracao escreve).
function paramsDoRegistro(r) {
  return { id: r.id, oQue: r.oQue, divisao: r.divisao, nome: r.nome, data: r.data, horario: r.horario,
    local: r.local, detalhes: r.detalhes, situacao: r.situacao };
}

function registroPorId(id) { return (state.painelRegistros || []).find(r => r.id === id) || null; }

// ---------- acoes ----------

export const acoes = {
  'painel-social-mes': async (id, target, action, e) => {
    const { ano, mes } = mesOlhado();
    const d = new Date(ano, mes + Number(target.dataset.value), 1);
    state.painelSocialAno = d.getFullYear();
    state.painelSocialMes = d.getMonth();
    return render();
  },
  'painel-social-ir-mes': async (id, target, action, e) => {
    state.painelSocialAno = mesOlhado().ano;
    state.painelSocialMes = Number(target.dataset.value);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return render();
  },
  'painel-social-chamado': async (id, target, action, e) => copiarTexto(textoChamadoSocial(quadro())),
  'painel-social-atualizar': async (id, target, action, e) => recarregarEventos(),
  'painel-social-caderno-ler': async (id, target, action, e) => carregarPainelSocial(),
  'relatorio-social-periodo': async (id, target, action, e) => {
    state.relatorioSocialInicio = periodoVizinho(periodoOlhado(), Number(target.dataset.value)).inicio;
    return render();
  },
  'painel-social-form-abrir': async (id, target, action, e) => { state.painelSocialForm = formVazio(); return render(); },
  'painel-social-form-fechar': async (id, target, action, e) => { state.painelSocialForm = null; return render(); },
  'painel-social-form-oque': async (id, target, action, e) => {
    const f = state.painelSocialForm;
    if (!f) return;
    state.painelSocialForm = { ...f, oQue: target.dataset.value === 'reuniao' ? 'reuniao' : 'acao', erro: '' };
    return render();
  },
  'painel-social-form-divisao': async (id, target, action, e) => {
    if (state.painelSocialForm) state.painelSocialForm = { ...state.painelSocialForm, categoria: target.dataset.value, erro: '' };
    return render();
  },
  'painel-social-form-situacao': async (id, target, action, e) => {
    if (state.painelSocialForm) state.painelSocialForm = { ...state.painelSocialForm, situacao: target.dataset.value, erro: '' };
    return render();
  },
  'painel-social-editar': async (id, target, action, e) => {
    const r = registroPorId(id);
    if (!r) return;
    state.painelSocialExcluir = null;
    state.painelSocialForm = formDoRegistro(r);
    render();
    const form = document.getElementById('painel-social-form');
    if (form && form.scrollIntoView) form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  },
  'painel-social-excluir-pedir': async (id, target, action, e) => { state.painelSocialExcluir = id; return render(); },
  'painel-social-excluir-cancelar': async (id, target, action, e) => { state.painelSocialExcluir = null; return render(); },
  'painel-social-excluir': async (id, target, action, e) => {
    const r = registroPorId(id);
    if (!r) return;
    state.painelSocialExcluir = null;
    if (state.painelSocialForm && state.painelSocialForm.editando === id) state.painelSocialForm = null;
    if (state.painelAtaAberta === id) state.painelAtaAberta = null;
    state.painelSocialSalvando = true;
    render();
    const ok = await salvarOuAvisar('painelSocialRemover', { id });
    state.painelSocialSalvando = false;
    if (ok) state.painelRegistros = state.painelRegistros.filter(x => x.id !== id);
    render();
    if (ok) mostrarAviso(`🗑️ "${r.nome}" excluído`);
  },
  'painel-social-form-salvar': async (id, target, action, e) => {
    const f = state.painelSocialForm;
    if (!f || state.painelSocialSalvando) return;
    const antigo = f.editando ? registroPorId(f.editando) : null;
    if (f.editando && !antigo) { state.painelSocialForm = null; return render(); }
    const res = registroDoFormulario(f, antigo);
    if (res.erro) { state.painelSocialForm = { ...f, erro: res.erro }; return render(); }
    state.painelSocialSalvando = true;
    render();
    const ok = await salvarOuAvisar('painelSocialSalvar', paramsDoRegistro(res.registro), { post: true });
    state.painelSocialSalvando = false;
    if (!ok) return render();
    const salvo = { ...res.registro, id: ok.id || res.registro.id };
    state.painelRegistros = antigo
      ? state.painelRegistros.map(x => x.id === salvo.id ? salvo : x)
      : [...(state.painelRegistros || []), salvo];
    state.painelSocialForm = null;
    // O calendario vai pro mes do registro, pra ele aparecer na hora.
    state.painelSocialAno = Number(salvo.data.slice(0, 4));
    state.painelSocialMes = Number(salvo.data.slice(5, 7)) - 1;
    render();
    mostrarAviso(antigo ? `✅ "${salvo.nome}" atualizado`
      : salvo.oQue === 'reuniao' ? '✅ Reunião dos sociais registrada' : `✅ Ação Social registrada · ${nomeCurto(salvo.divisao)}`);
  },
  // 📝 A ATA: abre e fecha a caixa, salva (o registro inteiro, com a ATA
  // nova) e copia pro WhatsApp.
  'painel-social-ata-abrir': async (id, target, action, e) => {
    state.painelAtaAberta = state.painelAtaAberta === id ? null : id;
    if (state.painelAtaRascunho && state.painelAtaRascunho.id !== state.painelAtaAberta) state.painelAtaRascunho = null;
    return render();
  },
  'painel-social-ata-salvar': async (id, target, action, e) => {
    const r = registroPorId(id);
    if (!r || state.painelAtaSalvando) return;
    const texto = textoDaAta(r);
    state.painelAtaSalvando = true;
    render();
    const ok = await salvarOuAvisar('painelSocialSalvar', { ...paramsDoRegistro(r), ata: texto }, { post: true });
    state.painelAtaSalvando = false;
    if (ok) {
      state.painelRegistros = state.painelRegistros.map(x => x.id === id ? { ...x, ata: texto.trim() } : x);
      state.painelAtaRascunho = null;
    }
    render();
    if (ok) mostrarAviso('📝 ATA salva');
  },
  'painel-social-ata-copiar': async (id, target, action, e) => {
    const r = registroPorId(id);
    if (!r) return;
    const texto = textoDaAta(r);
    if (texto.trim()) await copiarTexto(ataParaWhatsApp(r, texto));
  },
  // 📦 Os eventos antigos do ➕ viram registros do caderno, e os eventos
  // saem do app (painelSocialMigrar, no Code.gs).
  'painel-social-migrar': async (id, target, action, e) => {
    if (state.painelSocialMigrando) return;
    state.painelSocialMigrando = true;
    render();
    const ok = await salvarOuAvisar('painelSocialMigrar', {});
    state.painelSocialMigrando = false;
    if (ok) state.events = state.events.filter(ev => !eventoAntigoDoPainel(ev));
    render();
    if (!ok) return;
    await carregarPainelSocial();
    mostrarAviso(`📦 ${ok.trazidos} ${ok.trazidos === 1 ? 'registro trazido' : 'registros trazidos'} pro Painel`);
  },
  'planejadores-atualizar': async (id, target, action, e) => carregarPlanejadoresDivisoes(),
  'painel-social-formulario-buscar': async (id, target, action, e) => carregarFormularioSocial(true),
  'relatorio-social-copiar': async (id, target, action, e) => copiarTexto(textoRelatorioDecendial(relatorio())),
};
