// Pendencias do ADM Regional (10/12/2026): o que o Regional tem de entregar
// (colete, patch, camisa...) e as tarefas soltas do ADM. Ver
// PLANO-PENDENCIAS-ADM.md.
//
// (Nao confundir com dominio/pendencias.js, que e o mural de eventos.)
//
// As pendencias chegam junto com o Estoque ADM (a leitura 'estoqueAdm'), e
// o aviso de cada entrega - tem / parte / nao tem - e calculado aqui, a
// partir do saldo de hoje. Nada disso e gravado: muda sozinho quando o
// estoque muda.
//
// Cada pendencia, como vem do Code.gs:
//   { id, tipo: 'entrega' | 'tarefa', situacao: 'aberta' | 'encomendado' | 'resolvida',
//     materialId, material (o nome; na tarefa, o texto), quantidade, entregue,
//     destinoTipo: 'membro' | 'divisao' | '', destinoId, destinoNome,
//     prazo ('aaaa-mm-dd' ou ''), observacao, criadaEm ('aaaa-mm-dd hh:mm:ss'),
//     encomendadoEm, resolvidaEm, como: 'estoque' | 'fora' | 'concluida' | '' }

import { formatDataBR, hojeISO } from '../nucleo/util.js';

export const TAMANHO_MAXIMO_TAREFA = 120;
export const TAMANHO_MAXIMO_OBS_PENDENCIA = 200;
// Faltando ate isto de dias pro prazo, a pendencia ganha o aviso amarelo.
export const DIAS_AVISO_PRAZO = 3;

// "Camisa Oficial G" e "camisa oficial g" sao o mesmo material - a mesma
// regra do chaveDoItem do Code.gs.
export function chaveDoMaterial(nome) {
  return String(nome || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

export function faltaDe(p) {
  return Math.max(0, (Number(p.quantidade) || 0) - (Number(p.entregue) || 0));
}

export const estaAberta = (p) => p.situacao !== 'resolvida';
const ehEntrega = (p) => p.tipo === 'entrega';

// O material do estoque de uma entrega: pelo id gravado ou, se ela foi
// digitada antes de o material existir, pelo nome.
export function materialDaPendencia(p, itens) {
  const lista = itens || [];
  if (p.materialId) {
    const porId = lista.find(x => x.id === p.materialId);
    if (porId) return porId;
  }
  const chave = chaveDoMaterial(p.material);
  return chave ? lista.find(x => chaveDoMaterial(x.nome) === chave) || null : null;
}

// A ordem de quem pega o estoque primeiro: a mais antiga.
function porChegada(a, b) {
  return String(a.criadaEm || '').localeCompare(String(b.criadaEm || '')) || String(a.id).localeCompare(String(b.id));
}

// O aviso de cada entrega aberta, num mapa id -> { material, falta, cobre,
// estado }. estado: 'tem' (o estoque cobre tudo), 'parte', 'nao' ou
// 'sem-material' (digitada, ainda nao existe no estoque). O saldo de cada
// material vai sendo "gasto" na ordem de chegada - duas pendencias de 1
// colete com 1 no estoque: a mais antiga fica ✅ e a outra ❌.
export function coberturaPendencias(pendencias, itens) {
  const sobra = {};
  (itens || []).forEach(x => { sobra[x.id] = Math.max(0, Number(x.quantidade) || 0); });
  const mapa = {};
  (pendencias || []).filter(p => ehEntrega(p) && estaAberta(p)).slice().sort(porChegada).forEach(p => {
    const material = materialDaPendencia(p, itens);
    const falta = faltaDe(p);
    const cobre = material ? Math.min(falta, sobra[material.id] || 0) : 0;
    if (material) sobra[material.id] = (sobra[material.id] || 0) - cobre;
    const estado = !material ? 'sem-material' : cobre >= falta ? 'tem' : cobre > 0 ? 'parte' : 'nao';
    mapa[p.id] = { material, falta, cobre, estado };
  });
  return mapa;
}

// Pro Estoque ADM: quanto de cada material ja esta prometido. reservado =
// o que o saldo cobre; pedido = tudo o que as pendencias abertas pedem.
export function reservasPorMaterial(pendencias, itens) {
  const cobertura = coberturaPendencias(pendencias, itens);
  const r = {};
  Object.values(cobertura).forEach(c => {
    if (!c.material) return;
    const atual = r[c.material.id] || { reservado: 0, pedido: 0 };
    atual.reservado += c.cobre;
    atual.pedido += c.falta;
    r[c.material.id] = atual;
  });
  return r;
}

// "2 reservados" e, quando as pendencias pedem mais que o saldo, "faltam 1".
export function textoReserva(res) {
  if (!res || !res.pedido) return '';
  const partes = [];
  if (res.reservado) partes.push(`${res.reservado} ${res.reservado === 1 ? 'reservado' : 'reservados'}`);
  const falta = res.pedido - res.reservado;
  if (falta > 0) partes.push(`${falta === 1 ? 'falta' : 'faltam'} ${falta}`);
  return partes.join(' · ');
}

// O prazo: 'atrasada' (passou), 'perto' (ate DIAS_AVISO_PRAZO dias) ou ''.
export function situacaoDoPrazo(p, hoje = hojeISO()) {
  if (!estaAberta(p) || !/^\d{4}-\d{2}-\d{2}$/.test(p.prazo || '')) return { estado: '', dias: null };
  const dias = diasEntre(hoje, p.prazo);
  return { estado: dias < 0 ? 'atrasada' : dias <= DIAS_AVISO_PRAZO ? 'perto' : '', dias };
}

function diasEntre(de, ate) {
  const d = (iso) => { const [a, m, dd] = iso.split('-').map(Number); return Date.UTC(a, m - 1, dd); };
  return Math.round((d(ate) - d(de)) / 86400000);
}

export function textoPrazo(p, hoje = hojeISO()) {
  const s = situacaoDoPrazo(p, hoje);
  if (s.dias === null) return '';
  if (s.dias < 0) return `atrasada ${-s.dias} ${s.dias === -1 ? 'dia' : 'dias'}`;
  if (s.dias === 0) return 'vence hoje';
  if (s.dias === 1) return 'vence amanhã';
  return `até ${formatDataBR(p.prazo).slice(0, 5)}`;
}

// A ordem das abertas: atrasadas primeiro (a mais atrasada no topo), depois
// as prontas pra entregar, as de prazo perto, a parte, as sem estoque e as
// encomendadas; as tarefas no meio, pelo prazo. Empate: a mais antiga.
export function ordenarAbertas(pendencias, cobertura, hoje = hojeISO()) {
  const peso = (p) => {
    const prazo = situacaoDoPrazo(p, hoje).estado;
    if (prazo === 'atrasada') return 0;
    const c = cobertura[p.id];
    if (c && c.estado === 'tem') return 1;
    if (prazo === 'perto') return 2;
    if (!ehEntrega(p)) return 3;
    if (c && c.estado === 'parte') return 4;
    return p.situacao === 'encomendado' ? 6 : 5;
  };
  const prazoOuFim = (p) => p.prazo || '9999-99-99';
  return (pendencias || []).filter(p => estaAberta(p) && p.tipo !== 'devolucao').slice()
    .sort((a, b) => peso(a) - peso(b) || prazoOuFim(a).localeCompare(prazoOuFim(b)) || porChegada(a, b));
}

export function resolvidasEmOrdem(pendencias) {
  return (pendencias || []).filter(p => !estaAberta(p)).slice()
    .sort((a, b) => String(b.resolvidaEm || '').localeCompare(String(a.resolvidaEm || '')) || porChegada(b, a));
}

// Os numeros do topo da tela e do card do menu.
// As devolucoes (etapa 2) tem a secao propria, "A receber": a mais
// atrasada primeiro, depois a mais antiga.
export function devolucoesAbertas(pendencias, hoje = hojeISO()) {
  const atraso = (p) => (situacaoDoPrazo(p, hoje).estado === 'atrasada' ? 0 : 1);
  return (pendencias || []).filter(p => p.tipo === 'devolucao' && estaAberta(p)).slice()
    .sort((a, b) => atraso(a) - atraso(b) || porChegada(a, b));
}

export function resumoPendencias(pendencias, itens, hoje = hojeISO()) {
  const abertas = (pendencias || []).filter(estaAberta);
  const cobertura = coberturaPendencias(pendencias, itens);
  return {
    abertas: abertas.length,
    prontas: abertas.filter(p => cobertura[p.id] && cobertura[p.id].cobre > 0).length,
    aReceber: abertas.filter(p => p.tipo === 'devolucao').length,
    atrasadas: abertas.filter(p => situacaoDoPrazo(p, hoje).estado === 'atrasada').length,
  };
}

export function textoResumoPendencias(r) {
  if (!r.abertas) return 'Nada pendente';
  const partes = [`${r.abertas} ${r.abertas === 1 ? 'aberta' : 'abertas'}`];
  if (r.prontas) partes.push(`${r.prontas} pra entregar`);
  if (r.aReceber) partes.push(`${r.aReceber} a receber`);
  if (r.atrasadas) partes.push(`${r.atrasadas} ${r.atrasadas === 1 ? 'atrasada' : 'atrasadas'}`);
  return partes.join(' · ');
}

// ---------- 🛒 O que encomendar ----------
// O que falta comprar, somado por material: das entregas abertas e ainda
// nao encomendadas, o que o estoque nao cobre. `ids` sao as pendencias que
// entram na conta - o "marcar tudo como encomendado" usa elas.
export function listaDeCompras(pendencias, itens) {
  const cobertura = coberturaPendencias(pendencias, itens);
  const grupos = {};
  (pendencias || []).filter(p => ehEntrega(p) && p.situacao === 'aberta').slice().sort(porChegada).forEach(p => {
    const c = cobertura[p.id];
    const falta = c ? c.falta - c.cobre : faltaDe(p);
    if (falta <= 0) return;
    const nome = c && c.material ? c.material.nome : String(p.material || '').trim();
    const chave = chaveDoMaterial(nome);
    const g = grupos[chave] || (grupos[chave] = { nome, quantidade: 0, ids: [] });
    g.quantidade += falta;
    g.ids.push(p.id);
  });
  return Object.values(grupos).sort((a, b) => a.nome.localeCompare(b.nome));
}

export function textoListaDeCompras(lista, hoje = hojeISO()) {
  const total = lista.reduce((s, x) => s + x.quantidade, 0);
  const partes = ['🛒 *O QUE ENCOMENDAR* 🛒', `*REGIONAL* · ${formatDataBR(hoje)}`, ''];
  if (!lista.length) partes.push('Nada a encomendar.');
  lista.forEach(x => partes.push(`• ${x.nome}: ${x.quantidade} un`));
  if (lista.length) partes.push('', `_${lista.length} ${lista.length === 1 ? 'material' : 'materiais'} · ${total} ${total === 1 ? 'unidade' : 'unidades'}_`);
  partes.push('', '💀 I.S.S.I');
  return partes.join('\n');
}

// ---------- Por integrante ----------
// As abertas agrupadas por quem recebe (integrante ou divisao), em ordem
// alfabetica. A tarefa sem "para quem" fica de fora.
export function chaveDestino(p) {
  return p.destinoTipo && p.destinoId ? `${p.destinoTipo}:${p.destinoId}` : '';
}

export function pendenciasPorDestino(pendencias, itens) {
  const cobertura = coberturaPendencias(pendencias, itens);
  const grupos = {};
  (pendencias || []).filter(estaAberta).slice().sort(porChegada).forEach(p => {
    const chave = chaveDestino(p);
    if (!chave) return;
    const g = grupos[chave] || (grupos[chave] = { chave, destinoTipo: p.destinoTipo, nome: p.destinoNome || p.destinoId, pendencias: [], prontas: 0, aReceber: 0 });
    g.pendencias.push(p);
    if (cobertura[p.id] && cobertura[p.id].cobre > 0) g.prontas++;
    if (p.tipo === 'devolucao') g.aReceber++;
  });
  return Object.values(grupos).sort((a, b) => String(a.nome).localeCompare(String(b.nome)));
}

// O que da pra entregar agora, de uma lista de pendencias: cada entrega com
// o que o estoque cobre. E o pedido do "Entregar selecionadas" e do
// "Entregar tudo que tem no estoque".
export function entregasPossiveis(ids, cobertura) {
  return (ids || [])
    .map(id => ({ id, quantidade: cobertura[id] ? cobertura[id].cobre : 0 }))
    .filter(x => x.quantidade > 0);
}

// "Colete ×2" / a tarefa.
export function nomeDaPendencia(p) {
  if (p.tipo === 'tarefa') return String(p.material || '');
  const q = Number(p.quantidade) || 0;
  return `${p.material}${q > 1 ? ` ×${q}` : ''}`;
}

// ---------- Etapa 2: kits e sugestoes ----------
// O que cada acontecimento pede. O mesmo padrao do Code.gs
// (KITS_PADRAO_PENDENCIAS_ADM): sem kit gravado, vale este; kit gravado
// vazio e vazio de proposito. seTiver: na devolucao, o item so vem marcado
// se o Estoque ADM tem saida dele pra pessoa.
export const KITS_PADRAO = {
  entrada: [{ material: 'Camisa oficial', materialId: '', quantidade: 1, seTiver: false }],
  saida: [{ material: 'Colete', materialId: '', quantidade: 1, seTiver: true },
    { material: 'Camisa oficial', materialId: '', quantidade: 1, seTiver: false }],
};

// Os graus com kit: do X ao V, na ordem em que se sobe (decisao do clube,
// 10/12/2026 - do IV pra cima nao tem kit). O Code.gs ainda aceita os
// outros, mas a tela nao oferece, entao nunca ha kit nem sugestao deles.
export const GRAUS_COM_KIT = ['X', 'IX', 'VIII', 'VII', 'VI', 'V'];

export function chavesDosKits() {
  return ['entrada', 'saida'].concat(GRAUS_COM_KIT.map(g => `grau-${g}`));
}

export function kitDe(kits, chave) {
  return kits && Object.prototype.hasOwnProperty.call(kits, chave) ? kits[chave] : (KITS_PADRAO[chave] || []);
}

export function nomeDoKit(chave) {
  if (chave === 'entrada') return '🟢 Entrada no clube';
  if (chave === 'saida') return '🚪 Saída do clube (devolução)';
  return `⬆️ Subiu pro grau ${String(chave).slice(5)}`;
}

// Os itens que a sugestao propoe: quem entrou leva o kit de entrada e o do
// grau dele; quem subiu, o do grau novo; quem saiu, o de saida.
export function itensDaSugestao(s, kits) {
  if (s.motivo === 'entrada') return kitDe(kits, 'entrada').concat(s.grau ? kitDe(kits, `grau-${s.grau}`) : []);
  if (s.motivo === 'grau') return kitDe(kits, `grau-${s.grau}`);
  return kitDe(kits, 'saida');
}

export function textoSugestao(s) {
  if (s.motivo === 'entrada') return 'entrou no clube';
  if (s.motivo === 'grau') return `subiu pro grau ${s.grau}`;
  return 'saiu do clube: devolução';
}

const semAcento = (t) => chaveDoMaterial(t);
const ehColete = (t) => semAcento(t).includes('colete');

// A saida do Estoque ADM que mostra que a pessoa recebeu o item: o mesmo
// material (pelo id ou pelo nome) ou, se o item e um colete, qualquer
// colete (cada colete e de um irmao: "1º Colete Amorim"). A mais recente.
export function saidaPraMembro(membroId, item, movimentos, itens) {
  const doEstoque = (id) => (itens || []).find(x => x.id === id);
  const bate = (m) => {
    if (item.materialId && m.materialId === item.materialId) return true;
    if (semAcento(m.material) === semAcento(item.material)) return true;
    if (!ehColete(item.material)) return false;
    const est = doEstoque(m.materialId);
    return ehColete(m.material) || !!(est && est.tipo === 'coletes');
  };
  return (movimentos || [])
    .filter(m => m.tipo === 'saida' && !m.anulado && m.destinoTipo === 'membro' && m.destinoId === membroId && bate(m))
    .sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')))[0] || null;
}

// O rascunho do [Criar pendencias]: um item por linha do kit, ja com o
// material do estoque escolhido quando da pra saber (o do kit, o colete
// que saiu pra ele, ou o de mesmo nome). `achado` e a saida que provou que
// ele recebeu - na devolucao "se tiver", so ela marca o item.
export function rascunhoDaSugestao(s, kits, movimentos, itens) {
  const lista = itens || [];
  return itensDaSugestao(s, kits).map(k => {
    const achado = s.motivo === 'saida' ? saidaPraMembro(s.membroId, k, movimentos, lista) : null;
    const porId = k.materialId && lista.find(x => x.id === k.materialId);
    const doAchado = achado && lista.find(x => x.id === achado.materialId);
    const porNome = lista.find(x => chaveDoMaterial(x.nome) === chaveDoMaterial(k.material));
    const escolhido = porId || doAchado || porNome;
    return {
      marcado: !(s.motivo === 'saida' && k.seTiver) || !!achado,
      materialId: escolhido ? escolhido.id : 'outro',
      materialNome: escolhido ? '' : String(k.material || ''),
      quantidade: String(Number(k.quantidade) || 1),
      seTiver: s.motivo === 'saida' && !!k.seTiver,
      achado: achado ? { data: achado.data, material: achado.material } : null,
    };
  });
}
