/**
 * Confirmacao de Presenca - Insanos MC Regional RJ4
 * Backend do app, publicado como Web App a partir da planilha.
 *
 * A planilha e o banco de dados do app, e so isso (04/12/2026): ninguem
 * mais abre as abas pra ler. Tudo se ve pelo app. Uma linha por registro,
 * em cada aba de dados, e cada membro grava na propria linha, entao duas
 * pessoas confirmando ao mesmo tempo nao se sobrescrevem. Numa planilha
 * nova, cada aba nasce sozinha (com o cabecalho) no primeiro uso - ver aba().
 *
 * Sairam em 04/12/2026: as abas de relatorio geradas (Relatorio, Regional,
 * Insight, Calendario e uma por divisao), o botao "Gerar relatorio na
 * planilha", a aba KV e a migracao dela, e os utilitarios de uma vez so.
 *
 * COMO PUBLICAR (repetir a cada alteracao deste arquivo):
 *   Implantar > Gerenciar implantacoes > editar (lapis)
 *   > Versao: Nova versao > Implantar
 * Manter "Executar como: eu" e "Quem tem acesso: qualquer pessoa".
 * A URL nao muda ao criar nova versao de uma implantacao existente.
 */

// Marcador para conferir o que esta publicado de fato: basta chamar a URL do
// Web App com ?action=versao. Subir sempre junto com as alteracoes.
var VERSAO = '2026-12-10-b-remover-material-adm';

var ABA_MEMBROS = 'Membros';
var ABA_EVENTOS = 'Eventos';
var ABA_PRESENCAS = 'Presencas';
var ABA_INSIGHT_RODADAS = 'InsightRodadas';
var ABA_INSIGHT_PRESENCAS = 'InsightPresencas';
var ABA_INSIGHT_EXCLUIDOS = 'InsightExcluidos';
var ABA_RESPONSAVEIS = 'Responsaveis';
var ABA_TEXTOS_CHAMADA = 'TextosChamada';
var ABA_DOACOES = 'Doacoes';
var ABA_DOACOES_EXTERNAS = 'DoacoesExternas';
var ABA_CAIXINHA = 'Caixinha';
var ABA_CAIXINHA_FINANCEIRO = 'CaixinhaFinanceiro';
var ABA_ESTOQUE_DOACOES_ITENS = 'EstoqueDoacoesItens';
var ABA_ESTOQUE_DOACOES_MOV = 'EstoqueDoacoesMov';
var ABA_MOVIMENTOS = 'Movimentacoes';
var ABA_ESTOQUE_ADM_ITENS = 'EstoqueADMItens';
var ABA_ESTOQUE_ADM_MOV = 'EstoqueADMMovimentacoes';
var ABA_ACOES_SOCIAIS_IDEIAS = 'AcoesSociaisIdeias';
var ABA_ACOES_SOCIAIS_AGENDA = 'AcoesSociaisAgenda';
var ABA_ACOES_SOCIAIS_TEXTOS = 'AcoesSociaisTextos';
var ABA_FICHAS = 'MembrosFicha';
var ABA_FUNCOES_EVENTOS = 'FuncoesEventos';
var ABA_FUNCOES_PRESENCAS = 'FuncoesPresencas';
var ABA_FUNCOES_CONFIG = 'FuncoesConfig';
var ABA_PRETENDENTES = 'Pretendentes';
// Quem recebe a ficha no WhatsApp (10/12/2026): o ADM de cada divisao e o do
// Regional, um por link. Ver a secao FICHA NO WHATSAPP.
var ABA_FICHA_WHATSAPP = 'FichaWhatsApp';

// "Cargo" so faz sentido nos graus VI e V (ver CARGOS no js/nucleo/config.js):
// sao os graus em que varios integrantes dividem o mesmo grau ocupando
// funcoes diferentes, e a ordem entre eles e a ordem do cargo. Nos demais
// graus a coluna fica vazia.
//
// "Situacao" e "Situacao Desde": vazia = ativo; 'Afastado' = afastado desde
// a data ao lado (ver registrarMovimento). Desligado nao tem situacao: sai
// da aba de vez. "Entrada" e a data de entrada no clube, gravada no
// cadastro de um integrante novo - os cadastrados antes dela ficam vazios.
// "Grau a Confirmar" = 'Sim' em quem chegou por transferencia e ainda nao
// teve o grau conferido pela divisao nova (ver transferirMembro e
// confirmarGrau). E so um lembrete: ele participa de tudo enquanto isso.
var CAB_MEMBROS = ['ID', 'Nome', 'Grau', 'Divisao', 'Funcoes', 'Cargo', 'Situacao', 'Situacao Desde', 'Entrada', 'Grau a Confirmar'];
// "Texto Original" (ultima coluna) so existe pra eventos criados via colar
// convocacao (ver criarEventoDeTexto) - eventos criados pelo Modo
// organizador manual ficam com essa coluna vazia, e lerEventos() ja trata
// esse caso (linhas antigas nem tem a coluna preenchida na planilha).
//
// "Chamada" (ultima coluna) guarda, em JSON, os quadros 1 a 3 da chamada do
// WhatsApp que o formulario do evento ja preenche: subtitulo, destino, os
// P.E. com horarios e vias, e o roteiro. Vazia nos eventos antigos e nos
// que vieram de convocacao colada - o app entao deduz do endereco.
var CAB_EVENTOS = ['ID', 'Nome', 'Data', 'Horario', 'Endereco', 'Outros', 'Status', 'Criado em', 'Categoria', 'Tipo', 'Texto Original', 'Chamada'];
var CAB_PRESENCAS = ['ID Evento', 'Evento', 'ID Membro', 'Membro', 'Status',
                     'Direto', 'Destacado', 'Acompanhado', 'Atualizado em'];
// So membros de divisao fazem insight (Regional RJ4 fica de fora - ver
// calcularEstatisticasInsights). "Divisao" aqui e um retrato de quando a
// rodada foi gravada, igual "Membro" em CAB_PRESENCAS - se o membro mudar
// de divisao depois, o historico de rodadas antigas nao muda.
var CAB_INSIGHT_RODADAS = ['ID', 'Data', 'Criado em'];
var CAB_INSIGHT_PRESENCAS = ['ID Rodada', 'ID Membro', 'Membro', 'Divisao', 'Fez'];
// So os que foram removidos aparecem aqui - por padrao todo membro de
// divisao participa, sem precisar de nenhuma linha. Remover = entra aqui;
// voltar a participar = sai daqui.
var CAB_INSIGHT_EXCLUIDOS = ['ID Membro', 'Nome', 'Removido em'];
// Quem assina a chamada do WhatsApp (o "Responsavel" da tela Criar chamada),
// uma linha por divisao/Regional. Escopo e a chave ('barra', 'regional'...),
// igual a Categoria dos eventos.
var CAB_RESPONSAVEIS = ['Escopo', 'Nome', 'Cargo', 'Telefone', 'Atualizado em'];
// Os textos fixos da chamada que o Regional pode personalizar - um texto so
// para a RJ4 inteira, nao um por divisao. Sem linha (ou com o texto vazio),
// o app usa o padrao que esta no codigo dele.
var CAB_TEXTOS_CHAMADA = ['Chave', 'Texto', 'Atualizado em'];
var CHAVES_TEXTO_CHAMADA = ['regras', 'atencao'];
// Doacoes de alimento (regra do clube: 1 kg em todo evento). Uma linha por
// evento x integrante que levou alguma coisa - quem nao levou nao tem
// linha. "Divisao" e a chave ('barra'...) da categoria do evento, e
// "Membro" um retrato do nome, igual em Presencas: o historico sobrevive a
// um integrante que sai do clube.
var CAB_DOACOES = ['ID Evento', 'Evento', 'Divisao', 'ID Membro', 'Membro', 'Kg', 'Atualizado em'];
// As doacoes de fora de um evento (31/10/2026): o que veio de gente de fora
// do clube ou de outro motoclube - agasalho, roupa, comida... Uma linha por
// coisa doada, com a quantidade e a medida (un, par ou kg, a do item do
// estoque). Salvar troca as linhas do evento inteiro, como em Doacoes, e
// cada coisa vai sozinha pro estoque (registrarExternasDoEvento). Nao conta
// no rank nem no cumprimento: nao e de integrante.
var CAB_DOACOES_EXTERNAS = ['ID Evento', 'Evento', 'Divisao', 'Descricao', 'Medida', 'Quantidade', 'Atualizado em'];
// Caixinha mensal: uma linha por divisao x mes x integrante que devia
// pagar naquele mes. A lista de quem devia e congelada quando o mes e
// lancado - quem entra depois nao fica devendo mes antigo. "Mes" e
// 'yyyy-mm', gravado como texto (ver salvarCaixinhaMes).
//
// "Valor" (ultima coluna) e quanto o integrante pagou, em reais. Veio
// depois: os meses lancados antes dela tem so o "Pagou", e um "Sim" sem
// valor e lido como VALOR_CAIXINHA_PADRAO (ver valorDaLinhaCaixinha). O
// "Pagou" continua sendo gravado (Sim quando ha valor), pra nada que ja le
// a aba mudar.
var CAB_CAIXINHA = ['Divisao', 'Mes', 'ID Membro', 'Membro', 'Pagou', 'Atualizado em', 'Valor'];
// O mesmo valor do js/nucleo/config.js - mudou la, muda aqui.
var VALOR_CAIXINHA_PADRAO = 30;
// O controle financeiro da caixinha: o que entra fora das mensalidades e o
// que sai, uma linha por lancamento, e o saldo inicial de cada divisao (uma
// linha so, Tipo 'Saldo inicial'). As mensalidades NAO entram aqui: o app
// soma direto da aba Caixinha, pra cada real ter um lugar so na planilha.
//
// O "Data" do saldo inicial e o DIA em que ele foi definido ('yyyy-mm-dd'):
// o valor e o que havia no caixa naquele dia, com o mes dele ja dentro. Os
// saldos salvos antes disso tem so o mes ('yyyy-mm') e valem do jeito antigo
// - o que havia no COMECO daquele mes. Ver movimentosDoCaixa no app.
var CAB_CAIXINHA_FINANCEIRO = ['ID', 'Divisao', 'Tipo', 'Data', 'Categoria', 'Descricao', 'Valor', 'Atualizado em'];
var TIPOS_LANCAMENTO = { saldoInicial: 'Saldo inicial', entrada: 'Entrada', saida: 'Saida' };
// O estoque das Doacoes (19/10/2026): um LIVRO de entradas e saidas, igual
// ao Estoque ADM - o saldo de cada item nunca e digitado, e a soma do livro.
// (Antes era a aba EstoqueDoacoes, um retrato da quantidade de hoje sem
// historico; ela fica na planilha so como backup e nada a le. O clube
// comecou o livro do zero, sem estoque anterior.)
//
// EstoqueDoacoesItens: o cadastro dos itens de cada divisao, com a medida
// ('un', 'par' ou 'kg' - so o kg aceita uma casa decimal). O item dos
// alimentos dos eventos nao precisa de linha: existe sozinho em toda
// divisao (ITEM_ALIMENTOS, id 'alimentos-<divisao>'), e desde 04/11/2026
// tambem no Regional, que passou a marcar as doacoes dos eventos dele.
//
// EstoqueDoacoesMov: uma linha por movimento, e nada e apagado.
//   Tipo 'entrada' - Origem 'avulsa' (lancada a mao) ou 'evento' (as
//     doacoes salvas em "Por evento" entram sozinhas, ver
//     registrarAlimentosDoEvento);
//   Tipo 'saida' - com o Destino (DESTINOS_SAIDA_ESTOQUE) e a descricao;
//   Tipo 'correcao' - automatica, quando as doacoes de um evento diminuem
//     ou o evento sai: a Quantidade vem com sinal (-2 = tirou 2 kg).
// Corrigir uma entrada avulsa ou uma saida e ANULAR (coluna Anulado em): a
// linha continua no historico e deixa de contar.
var CAB_ESTOQUE_DOACOES_ITENS = ['ID', 'Divisao', 'Item', 'Medida', 'Criado em'];
var CAB_ESTOQUE_DOACOES_MOV = ['ID', 'Divisao', 'Data', 'Tipo', 'ID Item', 'Item', 'Medida', 'Quantidade',
  'Origem', 'Destino', 'Descricao', 'ID Evento', 'Registrado em', 'Anulado em'];
var ITEM_ALIMENTOS = 'Alimentos (dos eventos)';
var DESTINOS_SAIDA_ESTOQUE = ['acao_social', 'familia', 'instituicao', 'outro'];
// O livro de Entrada/Saida de integrantes: uma linha por movimentacao, e
// nada aqui e apagado. "Tipo" e Entrada, Afastamento, Retorno ou
// Desligamento; "Divisao" e a chave ('barra'...) e "Membro"/"Grau" um
// retrato de quando foi registrado - o desligado nao existe mais em Membros,
// e e por aqui que ele continua aparecendo no relatorio.
//
// A transferencia (19/10/2026) vira duas linhas: a saida, na divisao de
// origem, e a entrada, na de destino - cada divisao le o proprio livro sem
// olhar o resto. "De/Para" guarda o outro lado: na saida, pra onde foi
// ('Oeste - RJ4', ou 'RJ2 · Centro' quando sai da RJ4); na entrada, de onde
// veio. Pra outra regional so existe a saida.
var CAB_MOVIMENTOS = ['ID', 'Data', 'Divisao', 'ID Membro', 'Membro', 'Grau', 'Tipo', 'Motivo', 'Registrado em', 'De/Para'];
var TIPOS_MOVIMENTO = {
  entrada: 'Entrada', afastamento: 'Afastamento', retorno: 'Retorno', desligamento: 'Desligamento',
  transferenciaSaida: 'Transferencia (saida)', transferenciaEntrada: 'Transferencia (entrada)',
  // Mudar de grau pro V (ou sair dele) troca o irmao de lugar sem ser
  // transferencia (06/11/2026): o grau V e o Regional. Duas linhas, como na
  // transferencia - uma na divisao, outra no Regional -, com o outro lado
  // no De/Para.
  subidaRegional: 'Subida ao Regional', descidaDivisao: 'Descida para divisao'
};
var SITUACAO_AFASTADO = 'Afastado';
// Estoque de materiais administrativos do Regional. A primeira aba e o
// cadastro dos materiais; a segunda e um livro permanente. O saldo exibido
// nunca e digitado: e a soma das entradas menos as saidas nao anuladas.
// Tipo (17/11/2026): coletes, bandeiras, patches ou honrarias. Vazio = o
// app adivinha pelo nome, ou pergunta. Acrescentada sozinha no fim pela aba().
var CAB_ESTOQUE_ADM_ITENS = ['ID', 'Material', 'Criado em', 'Tipo'];
// As mesmas chaves de TIPOS_MATERIAL_ADM, em js/dominio/estoque-adm.js.
// Alem destes 4, o organizador pode criar outros ("Novo tipo"): o tipo
// criado e o proprio texto gravado na coluna, ate 30 letras.
var TIPOS_MATERIAL_ADM = ['coletes', 'bandeiras', 'patches', 'honrarias'];

// Arruma o tipo que chegou do app. Um dos fixos, escrito de qualquer jeito
// ("Coletes"), vira a chave dele; um criado que ja existe com outra grafia
// ("camisas" e ja ha "Camisas") reaproveita a grafia gravada, pra nao
// nascer tipo repetido. Comeco de formula (= + - @) e tirado.
function tipoMaterialArrumado(texto, cadastro) {
  var t = String(texto || '').replace(/^[\s=+\-@]+/, '').trim().replace(/\s+/g, ' ').slice(0, 30);
  if (!t) return '';
  var chave = chaveDoItem(t);
  if (TIPOS_MATERIAL_ADM.indexOf(chave) !== -1) return chave;
  var igual = (cadastro || []).filter(function (l) { return String(l[3] || '').trim() && chaveDoItem(l[3]) === chave; })[0];
  return igual ? String(igual[3]).trim() : t;
}
var CAB_ESTOQUE_ADM_MOV = ['ID', 'Data', 'Tipo', 'ID Material', 'Material', 'Quantidade',
  'Destino Tipo', 'Destino ID', 'Destino Nome', 'Observacao', 'Registrado em', 'Anulado em'];
// As Pendencias do ADM Regional (10/12/2026, ver PLANO-PENDENCIAS-ADM.md):
// o que o Regional tem de entregar (Tipo 'entrega') e as tarefas soltas
// ('tarefa'). Uma linha por pendencia, e ela nunca some sozinha: resolvida
// fica no historico.
//   Situacao - 'aberta', 'encomendado' (so entrega) ou 'resolvida';
//   ID Material - o material do Estoque ADM. Vazio = digitado antes de o
//     material existir: liga pelo nome quando ele entrar;
//   Material - o nome do material; na tarefa, o texto dela;
//   Quantidade / Entregue - o pedido e quanto ja saiu do estoque pra ela (a
//     entrega pode ser em partes). Falta = Quantidade - Entregue;
//   Destino - como na saida do Estoque ADM: 'membro' ou 'divisao' (na
//     tarefa pode ficar vazio). O nome fica copiado: quem sai do clube
//     continua aparecendo;
//   Prazo - 'aaaa-mm-dd' ou vazio;
//   Criada em - 'aaaa-mm-dd hh:mm:ss': e a ordem de quem pega o estoque
//     primeiro;
//   Como - como foi resolvida: 'estoque' (saiu do estoque), 'fora' (entregue
//     sem passar pelo estoque) ou 'concluida' (tarefa);
//   Operacao - o codigo da ultima entrega/chegada: o mesmo pedido repetido
//     (o celular que reenviou) nao lanca duas vezes.
var ABA_PENDENCIAS_ADM = 'PendenciasADM';
var CAB_PENDENCIAS_ADM = ['ID', 'Tipo', 'Situacao', 'ID Material', 'Material', 'Quantidade', 'Entregue',
  'Destino Tipo', 'Destino ID', 'Destino Nome', 'Prazo', 'Observacao', 'Criada em', 'Encomendado em',
  'Resolvida em', 'Como', 'Operacao'];
// Etapa 2 (10/12/2026): Tipo 'devolucao' - o que quem saiu do clube tem de
// devolver. Destino e quem devolve (o nome fica: ele ja nao esta em
// Membros). Resolvida pelo "Recebido", com Como 'estoque' (voltou pro
// Estoque ADM, com a ENTRADA) ou 'guardado' (recebido, sem voltar).
//
// Os kits: o que cada acontecimento pede. Uma linha por kit - 'entrada'
// (quem entra no clube), 'saida' (o que quem sai devolve) e 'grau-I' a
// 'grau-X' (quem sobe pra aquele grau). Itens em JSON:
// [{ material, materialId, quantidade, seTiver }]. Sem linha vale o padrao
// (KITS_PADRAO_PENDENCIAS_ADM); linha com [] e kit vazio de proposito.
// "seTiver": so na devolucao - o item vem marcado so se o Estoque ADM tem
// saida dele pra essa pessoa (o colete).
var ABA_PENDENCIAS_ADM_KITS = 'PendenciasADMKits';
var CAB_PENDENCIAS_ADM_KITS = ['Kit', 'Itens', 'Atualizado em'];
var KITS_PADRAO_PENDENCIAS_ADM = {
  entrada: [{ material: 'Camisa oficial', materialId: '', quantidade: 1, seTiver: false }],
  saida: [{ material: 'Colete', materialId: '', quantidade: 1, seTiver: true },
    { material: 'Camisa oficial', materialId: '', quantidade: 1, seTiver: false }]
};
// As sugestoes: o servidor anota quando um integrante entra (salvarMembro,
// que tambem e o caminho da ficha aprovada), sobe de grau ou e desligado
// (registrarMovimento). O Regional ve nas Pendencias e cria ou ignora.
// Motivo: 'entrada', 'grau' ou 'saida'. Situacao: 'aberta', 'criada' ou
// 'ignorada'. Divisao e Grau sao um retrato de quando aconteceu.
var ABA_PENDENCIAS_ADM_SUGESTOES = 'PendenciasADMSugestoes';
var CAB_PENDENCIAS_ADM_SUGESTOES = ['ID', 'Quando', 'Motivo', 'ID Membro', 'Membro', 'Divisao', 'Grau', 'Situacao', 'Resolvida em'];
// O planejador de Acoes Sociais (21/10/2026): cada divisao monta o proprio,
// e ele nao mexe em nada do resto do app - so planeja. Tres abas:
//   Ideias - o banco de acoes possiveis da divisao;
//   Agenda - as acoes marcadas em cada mes ('yyyy-mm'; o foco e uma por
//     mes, mas pode ter mais). O nome e o emoji da acao ficam copiados na
//     linha: apagar a ideia nao apaga o que ja foi planejado. "ID Evento"
//     e o evento criado pelo "Criar evento", quando houver;
//   Textos - os textos prontos do Social (arrecadacao, motivacional...).
var CAB_ACOES_SOCIAIS_IDEIAS = ['ID', 'Divisao', 'Emoji', 'Nome', 'Descricao', 'O que precisa', 'Atualizado em'];
var CAB_ACOES_SOCIAIS_AGENDA = ['ID', 'Divisao', 'Mes', 'ID Ideia', 'Emoji', 'Acao', 'Data', 'Horario', 'Local',
  'Observacao', 'Situacao', 'ID Evento', 'Atualizado em'];
var CAB_ACOES_SOCIAIS_TEXTOS = ['ID', 'Divisao', 'Titulo', 'Texto', 'Atualizado em'];
var SITUACOES_ACAO_SOCIAL = ['ideia', 'planejada', 'confirmada', 'realizada'];
// A carteirinha do integrante (21/10/2026): os dados pessoais, numa aba A
// PARTE de Membros - a lista de membros e publica (a confirmacao e sem PIN),
// e telefone, contato de emergencia, saude e foto nao podem ir pra ela. Uma
// linha por integrante, lida e gravada so com o PIN da divisao dele. A foto
// e um JPEG pequeno em base64 (o app reduz antes), dentro do limite de
// 50 mil caracteres de uma celula.
var CAB_FICHAS = ['ID Membro', 'Telefone', 'Emergencia Nome', 'Emergencia Parentesco', 'Emergencia Telefone',
  'Nascimento', 'Tipo Sanguineo', 'Saude', 'Foto', 'Atualizado em',
  // 30/10/2026: o nome de verdade (o do colete e o nome do cadastro) e o
  // plano de saude. No fim, pra aba() criar as colunas sozinha.
  'Nome Completo', 'Plano de Saude'];
var TIPOS_SANGUINEOS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
var FOTO_MAX = 48000;
// As Funcoes especiais (28/10/2026): os eventos so dos Batedores e so dos
// Caveiras, registrados pelo Regional. Ficam em abas PROPRIAS, que nada do
// resto do app le - nem calendario, nem mural, nem %, nem o encerramento
// automatico. E isso que garante que as estatisticas delas nao se misturam
// com as do clube. A presenca e marcada pelo organizador (como no Insight),
// com os mesmos status da confirmacao.
//
// So entra num evento de Batedor quem tem a funcao Batedor no cadastro (e o
// mesmo com Caveira) - conferido aqui, nao so na tela. "Membro", "Grau" e
// "Divisao" sao um retrato de quando entrou, igual em Presencas.
// "Pelo Encerramento" = 'Sim' em quem virou Nao justificada ao encerrar: so
// esses o Reabrir devolve pra Aguardando, porque aqui o organizador tambem
// marca Nao justificada na mao.
var CAB_FUNCOES_EVENTOS = ['ID', 'Funcao', 'Nome', 'Data', 'Horario', 'Endereco', 'Status', 'Criado em'];
var CAB_FUNCOES_PRESENCAS = ['ID Evento', 'ID Membro', 'Membro', 'Grau', 'Divisao', 'Status', 'Pelo Encerramento', 'Atualizado em'];
var FUNCOES_ESPECIAIS = ['batedor', 'caveira'];
// As funcoes do cadastro que entram nos eventos de cada uma. O Caveira
// Suplente e chamado pros de Caveira (o app tem a mesma lista, no `tambem`
// de FUNCOES_ESPECIAIS em dominio/funcoes-especiais.js).
var FUNCOES_QUE_ENTRAM = { batedor: ['batedor'], caveira: ['caveira', 'caveira_suplente'] };
// Os ajustes das Funcoes especiais, uma linha por chave. Hoje so o
// "caveira01": o ID do titular que abre a lista do Relatorio Caveiras (o
// resto segue a hierarquia). Sem linha = ninguem escolhido.
var CAB_FUNCOES_CONFIG = ['Chave', 'Valor', 'Atualizado em'];
var CHAVES_FUNCOES_CONFIG = ['caveira01'];
// A Ficha de Admissao (14/11/2026): o que o pretendente preenche pelo link da
// divisao (ficha.html?divisao=...). Uma linha por pretendente. "Divisao" e a
// chave ('curicica'...), a do link. "Situacao" comeca em 'Novo'. CPF, RG e
// endereco sao o dado mais sensivel da planilha: a aba fica A PARTE de
// Membros, e ler (no card Pretendentes do organizador) vai pedir PIN.
var CAB_FICHA_WHATSAPP = ['Divisao', 'Nome', 'Telefone', 'Atualizado em'];
var CAB_PRETENDENTES = ['ID', 'Divisao', 'Situacao', 'Enviado em', 'Atualizado em',
  'Nome Colete', 'Nome Completo', 'CPF', 'RG', 'Nascimento', 'Profissao', 'Moto', 'Carro',
  'CEP', 'Endereco', 'Numero', 'Complemento', 'Bairro', 'Cidade', 'UF',
  'Celular', 'Tel Residencial', 'Email', 'Emergencia Nome', 'Emergencia Parentesco', 'Emergencia Telefone',
  'Camisa', 'Colete', 'Colete Material', 'Pagamento', 'Parcelas', 'Colete Pagamento',
  'Origem', 'Quem Indicou',
  // 25/11/2026: o ID do irmao que nasceu do Aprovado. Vazio enquanto e
  // pretendente. A ficha fica guardada e aparece na carteirinha dele
  // (Ficha de cadastro), em vez de ser apagada.
  'ID Membro',
  // 25/11/2026: a saude (parte 6 da ficha), pra o Aprovado ja deixar a
  // carteirinha completa. No fim, pra aba() criar as colunas sozinha.
  'Tipo Sanguineo', 'Convenio', 'Convenio Qual', 'Alergia', 'Alergia Qual', 'Condicao', 'Condicao Qual',
  // 30/11/2026: a CNH (na tela, na parte 1. Identificacao). No fim, pelo
  // mesmo motivo da saude: as fichas ja gravadas nao se desalinham.
  'CNH Numero', 'CNH Categoria'];

// Na planilha fica o rotulo legivel; o app continua falando em chaves.
var STATUS_ROTULO = {
  aguardando: 'Aguardando',
  confirmado: 'Confirmado',
  familia: 'Familia',
  trabalho: 'Trabalho',
  // Desde 23/11/2026: mais duas justificativas no seletor do app. Sem o
  // acento, como o 'Familia'. Um status que nao esta aqui vira Aguardando ao
  // gravar - e Aguardando vira falta nao justificada ao encerrar. Por isso
  // este Code.gs tem que ser publicado ANTES do app que manda 'saude'/'viagem'.
  saude: 'Saude',
  viagem: 'Viagem',
  // Usados so pela importacao de convocacao colada (ver criarEventoDeTexto) -
  // o picker manual do evento continua com só os 6 de cima (STATUS_PICKER_KEYS
  // em js/nucleo/config.js). "infracional" cobre tanto quem tem falta sem justificativa
  // quanto quem nao respondeu a convocacao (mesmo tratamento, por decisao do
  // clube).
  infracional: 'Infracional',
  justificada: 'Justificada'
};

function statusParaChave(rotulo) {
  for (var chave in STATUS_ROTULO) {
    if (STATUS_ROTULO[chave] === String(rotulo).trim()) return chave;
  }
  return 'aguardando';
}

function simNao(v) { return v ? 'Sim' : 'Nao'; }
function ehSim(v) { return String(v).trim().toLowerCase() === 'sim'; }

// 0.428 -> 0.4. Para medias que perdem o sentido arredondadas pra inteiro.
function umaCasa(n) { return Math.round(n * 10) / 10; }

// ---------- ENTRADAS ----------

function doGet(e) {
  var p = e.parameter || {};
  var resposta;
  try {
    resposta = executarERegistrar(p.action || 'dados', p);
  } catch (erro) {
    resposta = { ok: false, erro: String(erro && erro.message || erro) };
  }
  return responder(resposta, p.callback);
}

// Usado pelo sendBeacon, quando a pagina do membro esta sendo fechada.
function doPost(e) {
  var dados = {};
  try {
    dados = JSON.parse(e.postData.contents);
  } catch (erro) {
    return responder({ ok: false, erro: 'Corpo invalido' });
  }
  var resposta;
  try {
    resposta = executarERegistrar(dados.action || '', dados);
  } catch (erro) {
    resposta = { ok: false, erro: String(erro && erro.message || erro) };
  }
  return responder(resposta);
}

function responder(obj, callback) {
  var texto = JSON.stringify(obj);
  if (callback) {
    return ContentService
      .createTextOutput(callback + '(' + texto + ')')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(texto)
    .setMimeType(ContentService.MimeType.JSON);
}

// Acoes que gravam e so o organizador pode disparar.
//
// Ate 21/09/2026 o PIN nao protegia NADA aqui: ele decidia qual TELA o
// navegador desenhava, e a planilha obedecia a quem chamasse. Como a URL do
// Web App vive em js/nucleo/api.js - publica por natureza, o app e estatico -
// bastava digita-la no navegador com ?action=eventoRemover&id=... pra apagar
// um evento sem saber PIN nenhum.
//
// "presenca" fica DE FORA de proposito: a tela de confirmar e publica, sem
// PIN, e e por ela que o membro comum grava. Proteger ali quebraria o app
// para todo mundo. As leituras tambem ficam de fora - o app inteiro e
// publico, nao ha o que esconder numa lista de eventos.
var ACOES_PROTEGIDAS = [
  'eventoSalvar', 'eventoRemover', 'membroSalvar', 'membroRemover',
  'criarEventoDeTexto', 'criarEventosDeCalendario',
  'insightSalvar', 'insightRodadaAjustar', 'insightRodadaRemover',
  'insightMembroRemover', 'insightMembroReincluir',
  // Leitura, mas protegida: devolve telefone.
  'responsavel', 'responsavelSalvar', 'textoChamadaSalvar',
  // Doacoes e caixinha: ler tambem e protegido - quem deve a caixinha nao e
  // coisa pra qualquer um com a URL ver.
  'doacoes', 'doacoesSalvar', 'caixinha', 'caixinhaSalvar', 'caixinhaRemover',
  'caixinhaLancamentoSalvar', 'caixinhaLancamentoRemover', 'membrosEntradaSalvar',
  'estoqueDoacoesMovimentar', 'estoqueDoacoesAnular',
  // Entrada/Saida: o motivo de um afastamento pode ser assunto pessoal.
  'membroMovimentar', 'movimentos', 'membroConfirmarGrau',
  // Estoque administrativo: inclusive a leitura e exclusiva do Regional.
  'estoqueAdm', 'estoqueAdmMovimentar', 'estoqueAdmAnular', 'estoqueAdmTipo', 'estoqueAdmExcluir', 'estoqueAdmRemover',
  // As Pendencias do ADM (10/12/2026): so do Regional, como o estoque.
  'pendenciaAdmSalvar', 'pendenciaAdmSituacao', 'pendenciaAdmEntregar', 'pendenciaAdmChegou', 'pendenciaAdmExcluir',
  'pendenciaAdmReceber', 'pendenciaAdmKitSalvar', 'pendenciaAdmSugestaoCriar', 'pendenciaAdmSugestaoIgnorar',
  // O planejador de Acoes Sociais de cada divisao.
  'acoesSociais', 'acaoSocialIdeiaSalvar', 'acaoSocialIdeiaRemover', 'acaoSocialAgendaSalvar',
  'acaoSocialAgendaRemover', 'acaoSocialTextoSalvar', 'acaoSocialTextoRemover', 'acoesSociaisImportar',
  // A carteirinha: dado pessoal, ate pra ler. E os aniversarios do mural.
  'fichaMembro', 'fichaMembroSalvar', 'fichasVarias', 'aniversarios',
  // As Funcoes especiais (Batedores e Caveiras): so do Regional, ate pra ler.
  'funcoesEspeciais', 'funcaoEventoSalvar', 'funcaoEventoStatus', 'funcaoEventoRemover', 'funcaoPresencasSalvar',
  'funcaoConfigSalvar',
  // As fichas de admissao: CPF, RG e endereco. Enviar (admissaoEnviar) e
  // publico; ler e mexer, so com o PIN da divisao do link.
  'pretendentes', 'pretendenteSituacao', 'pretendenteAprovar', 'pretendenteRemover', 'pretendenteEditar',
  // Quem recebe a ficha no WhatsApp (10/12/2026): telefone, ate pra ler.
  'fichaWhatsApp', 'fichaWhatsAppSalvar',
  // A ficha de admissao de quem ja e irmao (na carteirinha): CPF, RG...
  'fichaCadastro',
  // O Registro: so o Regional le.
  'registro',
  // O liga/desliga do link Atualizar-cadastro (27/11/2026): so o Regional.
  'cadastroLinkSalvar',
  // O formulario oficial das Acoes Sociais (04/12/2026): so o Regional.
  'formularioSocial', 'formularioSocialBuscar',
  // O caderno do Painel Social (07/12/2026): so o Regional, ate pra ler.
  'painelSocial', 'painelSocialSalvar', 'painelSocialRemover', 'painelSocialMigrar'
];

function executar(action, p) {
  // A guarda vem ANTES de qualquer despacho: uma acao protegida nao chega
  // a tocar na planilha sem PIN valido para o escopo declarado.
  if (ACOES_PROTEGIDAS.indexOf(action) !== -1) {
    var conferencia = verificarPin(String(p.escopo || ''), String(p.pin || ''));
    if (!conferencia.valido) return { ok: false, erro: 'Sem permissao - entre no modo organizador de novo' };
    var recusa = guardaDaDivisao(action, p);
    if (recusa) return recusa;
  }
  if (action === 'versao') return { ok: true, versao: VERSAO };
  if (action === 'dados') return { ok: true, membros: lerMembros(), eventos: lerEventos() };
  if (action === 'presencas') return { ok: true, presencas: lerPresencas(p.eventoId) };
  if (action === 'presenca') return comTrava(function () { return salvarPresenca(p); });
  if (action === 'membroSalvar') return comTrava(function () { return salvarMembro(p); });
  if (action === 'membroRemover') return comTrava(function () { return removerMembro(p.id); });
  if (action === 'membrosEntradaSalvar') return comTrava(function () { return salvarDatasDeIngresso(p); });
  if (action === 'eventoSalvar') return comTrava(function () { return salvarEvento(p); });
  if (action === 'criarEventoDeTexto') return comTrava(function () { return criarEventoDeTexto(p); });
  if (action === 'criarEventosDeCalendario') return comTrava(function () { return criarEventosDeCalendario(p); });
  if (action === 'eventoRemover') return comTrava(function () { return removerEvento(p.id); });
  if (action === 'estatisticas') return { ok: true, membros: lerEstatisticasMembros(String(p.categoria || '')) };
  if (action === 'verificarPin') return verificarPin(String(p.escopo || ''), String(p.pin || ''));
  if (action === 'rankPresenca') return { ok: true, rank: calcularRankPresenca(String(p.janela || 'sempre')) };
  if (action === 'insightEstatisticas') return calcularEstatisticasInsights();
  // Leitura, como as outras - fica fora de ACOES_PROTEGIDAS. Nao revela nada
  // que "presencas" e "insightRodadas" ja nao entreguem a qualquer um; so
  // junta tudo de um integrante numa chamada so.
  if (action === 'relatorioIndividual') return relatorioIndividual(String(p.membroId || ''));
  // O mesmo, pra varios integrantes de uma vez (o "Exportar varios em PDF").
  if (action === 'relatorioIndividualVarios') return relatorioIndividualVarios(listaDe(p.membroIds));
  // 30 (nao 5) desde a aba "Por rodada" do Rank de Insights publico - antes
  // so precisava das ultimas 5 pro sparkline de tendencia, agora tambem
  // alimenta uma lista navegavel de rodadas passadas.
  if (action === 'insightRodadas') return { ok: true, rodadas: listarInsightRodadas(30) };
  // O app manda tudo por GET (ver api() no index.html) - marcacoes vira uma
  // unica string JSON num parametro so, em vez de um objeto de verdade.
  if (action === 'insightSalvar') return comTrava(function () { return salvarInsightRodada(parseOuVazio(p.marcacoes, {}), String(p.data || '')); });
  if (action === 'insightRodadaAjustar') return comTrava(function () { return ajustarInsightRodada(String(p.id || ''), parseOuVazio(p.marcacoes, {}), listaDe(p.membroIds), String(p.data || '')); });
  if (action === 'insightRodadaRemover') return comTrava(function () { return removerInsightRodada(p.id); });
  if (action === 'insightMembroRemover') return comTrava(function () { return removerMembroDoInsight(String(p.id || '')); });
  if (action === 'insightMembroReincluir') return comTrava(function () { return reincluirMembroNoInsight(String(p.id || '')); });
  // Os textos personalizados vem junto com o responsavel: a tela precisa dos
  // dois ao abrir, e cada ida a planilha custa de 2 a 4 segundos.
  if (action === 'responsavel') return { ok: true, responsavel: lerResponsavel(String(p.categoria || '')), textos: lerTextosChamada() };
  if (action === 'textoChamadaSalvar') return comTrava(function () { return salvarTextoChamada(p); });
  if (action === 'responsavelSalvar') return comTrava(function () { return salvarResponsavel(p); });
  // A divisao dos dados vem em "divisao", e nao em "escopo": o app
  // sobrescreve "escopo" com a divisao em que o organizador entrou (ver
  // comCredencial em js/nucleo/api.js). Cada funcao confere o PIN de novo
  // contra a divisao dos dados - quem entrou pela Barra nao le nem grava a
  // caixinha do Oeste.
  if (action === 'doacoes') return lerDoacoes(String(p.divisao || ''), String(p.pin || ''));
  if (action === 'doacoesSalvar') return comTrava(function () { return salvarDoacoesEvento(p); });
  if (action === 'estoqueDoacoesMovimentar') return comTrava(function () { return movimentarEstoqueDoacoes(p); });
  if (action === 'estoqueDoacoesAnular') return comTrava(function () { return anularEstoqueDoacoes(p); });
  if (action === 'caixinha') return lerCaixinha(String(p.divisao || ''), String(p.pin || ''));
  if (action === 'caixinhaSalvar') return comTrava(function () { return salvarCaixinhaMes(p); });
  if (action === 'caixinhaRemover') return comTrava(function () { return removerCaixinhaMes(p); });
  if (action === 'caixinhaLancamentoSalvar') return comTrava(function () { return salvarLancamentoCaixinha(p); });
  if (action === 'caixinhaLancamentoRemover') return comTrava(function () { return removerLancamentoCaixinha(p); });
  if (action === 'membroMovimentar') return comTrava(function () { return registrarMovimento(p); });
  if (action === 'membroConfirmarGrau') return comTrava(function () { return confirmarGrau(p); });
  if (action === 'movimentos') return lerMovimentos(String(p.divisao || ''), String(p.pin || ''));
  if (action === 'estoqueAdm') return lerEstoqueAdm(p);
  if (action === 'estoqueAdmMovimentar') return comTrava(function () { return movimentarEstoqueAdm(p); });
  if (action === 'estoqueAdmAnular') return comTrava(function () { return anularMovimentoEstoqueAdm(p); });
  if (action === 'estoqueAdmTipo') return comTrava(function () { return tipoMaterialEstoqueAdm(p); });
  if (action === 'estoqueAdmExcluir') return comTrava(function () { return excluirMovimentoEstoqueAdm(p); });
  if (action === 'estoqueAdmRemover') return comTrava(function () { return removerMaterialEstoqueAdm(p); });
  if (action === 'pendenciaAdmSalvar') return comTrava(function () { return salvarPendenciaAdm(p); });
  if (action === 'pendenciaAdmSituacao') return comTrava(function () { return situacaoPendenciaAdm(p); });
  if (action === 'pendenciaAdmEntregar') return comTrava(function () { return entregarPendenciasAdm(p); });
  if (action === 'pendenciaAdmChegou') return comTrava(function () { return chegouPendenciaAdm(p); });
  if (action === 'pendenciaAdmExcluir') return comTrava(function () { return excluirPendenciaAdm(p); });
  if (action === 'pendenciaAdmReceber') return comTrava(function () { return receberDevolucoesAdm(p); });
  if (action === 'pendenciaAdmKitSalvar') return comTrava(function () { return salvarKitPendenciaAdm(p); });
  if (action === 'pendenciaAdmSugestaoCriar') return comTrava(function () { return criarDeSugestaoPendenciaAdm(p); });
  if (action === 'pendenciaAdmSugestaoIgnorar') return comTrava(function () { return ignorarSugestaoPendenciaAdm(p); });
  if (action === 'acoesSociais') return lerAcoesSociais(String(p.divisao || ''), String(p.pin || ''));
  if (action === 'acaoSocialIdeiaSalvar') return comTrava(function () { return salvarIdeiaAcaoSocial(p); });
  if (action === 'acaoSocialIdeiaRemover') return comTrava(function () { return removerLinhaAcaoSocial(ABA_ACOES_SOCIAIS_IDEIAS, CAB_ACOES_SOCIAIS_IDEIAS, p); });
  if (action === 'acaoSocialAgendaSalvar') return comTrava(function () { return salvarAgendaAcaoSocial(p); });
  if (action === 'acaoSocialAgendaRemover') return comTrava(function () { return removerLinhaAcaoSocial(ABA_ACOES_SOCIAIS_AGENDA, CAB_ACOES_SOCIAIS_AGENDA, p); });
  if (action === 'acaoSocialTextoSalvar') return comTrava(function () { return salvarTextoAcaoSocial(p); });
  if (action === 'acoesSociaisImportar') return comTrava(function () { return importarAcoesSociais(p); });
  if (action === 'fichaMembro') return lerFichaMembro(p);
  if (action === 'fichasVarias') return lerFichasVarias(p);
  if (action === 'fichaMembroSalvar') return comTrava(function () { return salvarFichaMembro(p); });
  if (action === 'aniversarios') return lerAniversarios(String(p.divisao || ''), String(p.pin || ''));
  if (action === 'acaoSocialTextoRemover') return comTrava(function () { return removerLinhaAcaoSocial(ABA_ACOES_SOCIAIS_TEXTOS, CAB_ACOES_SOCIAIS_TEXTOS, p); });
  if (action === 'funcoesEspeciais') return lerFuncoesEspeciais(p);
  if (action === 'funcaoEventoSalvar') return comTrava(function () { return salvarEventoFuncao(p); });
  if (action === 'funcaoEventoStatus') return comTrava(function () { return mudarStatusEventoFuncao(p); });
  if (action === 'funcaoEventoRemover') return comTrava(function () { return removerEventoFuncao(p); });
  if (action === 'funcaoPresencasSalvar') return comTrava(function () { return salvarPresencasFuncao(p); });
  if (action === 'funcaoConfigSalvar') return comTrava(function () { return salvarConfigFuncoes(p); });
  // A ficha do pretendente: grava SEM PIN, de proposito - quem preenche e
  // alguem de fora do clube, pelo link da divisao. Por isso fica fora de
  // ACOES_PROTEGIDAS (como a "presenca") e confere tudo aqui dentro.
  if (action === 'registro') return lerRegistro(p);
  // Os erros da tela do celular: publico, como a presenca (ver receberErroDoApp).
  if (action === 'erroApp') return receberErroDoApp(p);
  if (action === 'admissaoEnviar') return comTrava(function () { return receberFichaAdmissao(p); });
  if (action === 'pretendentes') return lerPretendentes(String(p.divisao || ''), String(p.pin || ''));
  // A pagina da Mesa (mesa.html, 25/11/2026) mostra nos cards quantas fichas
  // esperam em cada divisao. Publico, como a lista de eventos: so numeros,
  // nenhum nome nem dado da ficha.
  if (action === 'pretendentesContagem') return contarPretendentes();
  if (action === 'pretendenteSituacao') return comTrava(function () { return mudarSituacaoPretendente(p); });
  if (action === 'pretendenteAprovar') return comTrava(function () { return aprovarPretendente(p); });
  if (action === 'pretendenteRemover') return comTrava(function () { return removerPretendente(p); });
  if (action === 'pretendenteEditar') return comTrava(function () { return editarPretendente(p); });
  if (action === 'fichaCadastro') return lerFichaCadastro(p);
  if (action === 'fichaWhatsApp') return lerFichaWhatsApp(p);
  if (action === 'fichaWhatsAppSalvar') return comTrava(function () { return salvarFichaWhatsApp(p); });
  // O link Atualizar-cadastro (27/11/2026): o irmao completa a propria
  // carteirinha. Ler e gravar sao publicos, como a ficha do pretendente -
  // mas ninguem le dado nenhum (so O QUE falta) e so se grava campo vazio.
  if (action === 'cadastroLista') return lerCadastroLink();
  if (action === 'cadastroCompletar') return comTrava(function () { return completarCadastroPeloLink(p); });
  if (action === 'cadastroLinkSalvar') return comTrava(function () { return salvarCadastroLink(p); });
  if (action === 'formularioSocial') return lerFormularioSocial();
  if (action === 'formularioSocialBuscar') return comTrava(function () { return buscarFormularioSocial(); });
  if (action === 'painelSocial') return lerPainelSocial(p);
  if (action === 'painelSocialSalvar') return comTrava(function () { return salvarPainelSocial(p); });
  if (action === 'painelSocialRemover') return comTrava(function () { return removerPainelSocial(p); });
  if (action === 'painelSocialMigrar') return comTrava(function () { return migrarPainelSocial(p); });
  throw new Error('Acao desconhecida: ' + action);
}

// A guarda geral (logo acima, em executar) so confere se o PIN vale pra
// divisao em que a pessoa ENTROU. Ate 19/10/2026 isso bastava pras acoes de
// membros, eventos e Insight - e quem tinha o PIN da Barra conseguia, montando
// o endereco a mao (fora dos botoes do app), apagar um evento ou um
// integrante do Oeste. Doacoes, caixinha, estoque e Entrada/Saida ja
// conferiam a divisao DOS DADOS (podeNaDivisao); esta guarda leva a mesma
// regra pro resto:
//   - membros: a divisao do integrante (e a do cadastro novo);
//   - eventos: a categoria do evento gravado e a que vem no pedido - um
//     evento da Barra nao vira do Oeste, nem o contrario;
//   - Insight: so o Regional (decisao do
//     clube - o Insight e da RJ4 inteira, registrado pelo Regional);
//   - responsavel: so o da propria divisao (devolve telefone).
// O PIN do Regional continua sendo chave-mestra: passa em todas. Devolve
// null (pode seguir) ou a recusa.
var ACOES_SO_DO_REGIONAL = ['insightSalvar', 'insightRodadaAjustar', 'insightRodadaRemover',
  'insightMembroRemover', 'insightMembroReincluir',
  'funcoesEspeciais', 'funcaoEventoSalvar', 'funcaoEventoStatus', 'funcaoEventoRemover', 'funcaoPresencasSalvar',
  'funcaoConfigSalvar', 'registro', 'cadastroLinkSalvar', 'formularioSocial', 'formularioSocialBuscar',
  'painelSocial', 'painelSocialSalvar', 'painelSocialRemover', 'painelSocialMigrar'];

function guardaDaDivisao(action, p) {
  var pin = String(p.pin || '');
  var pode = function (chave) { return ESCOPOS_VALIDOS.indexOf(chave) !== -1 && verificarPin(chave, pin).valido; };
  if (ACOES_SO_DO_REGIONAL.indexOf(action) !== -1) return pode('regional') ? null : SEM_PERMISSAO_DIVISAO;

  if (action === 'membroSalvar' || action === 'membroRemover') {
    var id = String(p.id || '');
    var achado = id ? acharLinha(aba(ABA_MEMBROS, CAB_MEMBROS), function (l) { return String(l[0]) === id; }) : null;
    if (achado && !pode(CHAVE_POR_NOME_DIVISAO[String(achado.valores[3] || '')])) return SEM_PERMISSAO_DIVISAO;
    if (action === 'membroRemover') return achado ? null : { ok: false, erro: 'Integrante nao encontrado' };
    // Cadastro novo: a divisao que vem no pedido.
    if (!achado && !pode(CHAVE_POR_NOME_DIVISAO[String(p.divisao || '')])) return SEM_PERMISSAO_DIVISAO;
    return null;
  }

  if (action === 'eventoSalvar' || action === 'eventoRemover' || action === 'criarEventoDeTexto') {
    var eid = String(p.id || '');
    var ev = eid ? acharLinha(aba(ABA_EVENTOS, CAB_EVENTOS), function (l) { return String(l[0]) === eid; }) : null;
    if (ev && !pode(categoriaDaLinha(ev.valores))) return SEM_PERMISSAO_DIVISAO;
    if (action !== 'eventoRemover' && !pode(String(p.categoria || 'barra'))) return SEM_PERMISSAO_DIVISAO;
    return null;
  }
  if (action === 'criarEventosDeCalendario') return pode(String(p.categoria || 'barra')) ? null : SEM_PERMISSAO_DIVISAO;
  if (action === 'responsavel') return pode(String(p.categoria || '')) ? null : SEM_PERMISSAO_DIVISAO;
  return null;
}

// Sem a trava, duas gravacoes simultaneas podem escolher a mesma linha vazia.
function comTrava(fn) {
  var trava = LockService.getScriptLock();
  if (!trava.tryLock(20000)) throw new Error('A planilha esta ocupada, tente de novo');
  try {
    return fn();
  } finally {
    trava.releaseLock();
  }
}

// ---------- REGISTRO (o diario de tudo que grava) ----------
// Pedido do clube em 17/11/2026, depois de um erro que so foi achado porque
// um integrante contou: cada gravacao feita pelo app vira uma linha na aba
// Registro - quando, o que, por qual PIN, o detalhe e se deu certo (ou a
// mensagem exata do erro). Mais os erros que acontecem na tela do celular
// (erroApp). Quem le e so o Regional (acao 'registro').
//
// O que NUNCA entra: PIN, CPF, RG, telefone, endereco, foto, motivo de
// afastamento e o texto da carteirinha. O detalhe e montado campo a campo
// (detalheDoRegistro), nunca copiando o pedido inteiro.
//
// O app nao sabe QUEM esta mexendo - so por qual PIN a pessoa entrou. Na
// presenca, o nome e o do integrante que tocou no proprio nome.
//
// Guarda 90 dias: o gatilho da madrugada apaga o mais antigo
// (limparRegistroAntigo).
var ABA_REGISTRO = 'Registro';
var CAB_REGISTRO = ['Quando', 'Acao', 'Divisao', 'Detalhe', 'Resultado', 'Erro', 'Aparelho'];
var DIAS_REGISTRO = 90;
var SEM_PIN_REGISTRO = 'Sem PIN';
// O freio dos erros de tela: um celular com defeito, ou alguem chamando a
// URL a mao, nao enche a aba. Por dia, somando todo mundo.
var ERROS_APP_POR_DIA = 300;

// As acoes que entram no Registro e o nome delas na aba. Leitura nao entra.
var ROTULOS_REGISTRO = {
  presenca: 'Presença', eventoSalvar: 'Evento salvo', eventoRemover: 'Evento apagado',
  membroSalvar: 'Integrante salvo', membroRemover: 'Integrante removido',
  criarEventoDeTexto: 'Convocação colada', criarEventosDeCalendario: 'Eventos do calendário',
  insightSalvar: 'Insight: rodada', insightRodadaAjustar: 'Insight: rodada corrigida', insightRodadaRemover: 'Insight: rodada apagada',
  insightMembroRemover: 'Insight: tirado', insightMembroReincluir: 'Insight: de volta',
  responsavelSalvar: 'Responsável da chamada', textoChamadaSalvar: 'Texto da chamada',
  doacoesSalvar: 'Doações do evento', caixinhaSalvar: 'Caixinha: mês', caixinhaRemover: 'Caixinha: mês apagado',
  caixinhaLancamentoSalvar: 'Caixinha: lançamento', caixinhaLancamentoRemover: 'Caixinha: lançamento apagado',
  membrosEntradaSalvar: 'Datas de entrada',
  estoqueDoacoesMovimentar: 'Estoque Doações', estoqueDoacoesAnular: 'Estoque Doações: anulado',
  membroMovimentar: 'Entrada/Saída', membroConfirmarGrau: 'Grau confirmado',
  estoqueAdmMovimentar: 'Estoque ADM', estoqueAdmAnular: 'Estoque ADM: anulado', estoqueAdmTipo: 'Estoque ADM: tipo', estoqueAdmExcluir: 'Estoque ADM: anulado excluído', estoqueAdmRemover: 'Estoque ADM: material removido',
  pendenciaAdmSalvar: 'Pendências ADM', pendenciaAdmSituacao: 'Pendências ADM: situação', pendenciaAdmEntregar: 'Pendências ADM: entrega',
  pendenciaAdmChegou: 'Pendências ADM: chegou', pendenciaAdmExcluir: 'Pendências ADM: excluída',
  pendenciaAdmReceber: 'Pendências ADM: devolução recebida', pendenciaAdmKitSalvar: 'Pendências ADM: kit',
  pendenciaAdmSugestaoCriar: 'Pendências ADM: sugestão aceita', pendenciaAdmSugestaoIgnorar: 'Pendências ADM: sugestão ignorada',
  acaoSocialIdeiaSalvar: 'Ações Sociais: ideia', acaoSocialIdeiaRemover: 'Ações Sociais: ideia apagada',
  acaoSocialAgendaSalvar: 'Ações Sociais: agenda', acaoSocialAgendaRemover: 'Ações Sociais: tirada da agenda',
  acaoSocialTextoSalvar: 'Ações Sociais: texto', acaoSocialTextoRemover: 'Ações Sociais: texto apagado',
  acoesSociaisImportar: 'Ações Sociais: rascunho',
  fichaMembroSalvar: 'Carteirinha salva',
  funcaoEventoSalvar: 'Funções: evento', funcaoEventoStatus: 'Funções: situação do evento', funcaoEventoRemover: 'Funções: evento apagado',
  funcaoPresencasSalvar: 'Funções: presenças', funcaoConfigSalvar: 'Funções: ajuste',
  pretendenteSituacao: 'Pretendente: situação', admissaoEnviar: 'Ficha de admissão',
  pretendenteAprovar: 'Pretendente aprovado', pretendenteRemover: 'Pretendente desistiu',
  pretendenteEditar: 'Pretendente: ficha corrigida', fichaWhatsAppSalvar: 'WhatsApp da ficha',
  cadastroCompletar: 'Carteirinha pelo link', cadastroLinkSalvar: 'Link Atualizar-cadastro',
  formularioSocialBuscar: 'Formulário oficial',
  painelSocialSalvar: 'Painel Social: registro', painelSocialRemover: 'Painel Social: registro apagado',
  painelSocialMigrar: 'Painel Social: eventos trazidos'
};

// As leituras que, quando falham, entram no Registro como "Erro ao carregar"
// (03/12/2026). Leitura que da certo continua fora. Acao que nao esta aqui
// (o verificarPin, um PIN digitado errado; ou um endereco montado a mao)
// tambem fica fora. O texto completa "ao carregar ...".
var ROTULOS_LEITURA = {
  dados: 'os eventos e os integrantes', presencas: 'as respostas do evento', estatisticas: 'os relatórios',
  rankPresenca: 'o Rank de Presença', insightEstatisticas: 'o Insight', insightRodadas: 'as rodadas de Insight',
  relatorioIndividual: 'o relatório individual', relatorioIndividualVarios: 'os relatórios individuais',
  responsavel: 'o responsável da chamada', doacoes: 'as doações', caixinha: 'a caixinha', movimentos: 'a Entrada/Saída',
  estoqueAdm: 'o Estoque ADM', acoesSociais: 'as Ações Sociais', fichaMembro: 'a carteirinha', fichasVarias: 'as carteirinhas',
  aniversarios: 'os aniversários', funcoesEspeciais: 'as Funções especiais', registro: 'o Registro',
  pretendentes: 'as fichas dos pretendentes', pretendentesContagem: 'a contagem da Mesa', fichaCadastro: 'a ficha de cadastro',
  fichaWhatsApp: 'o WhatsApp da ficha',
  cadastroLista: 'a lista do Atualizar-cadastro', formularioSocial: 'o formulário oficial',
  painelSocial: 'o Painel Social'
};
var ERROS_LEITURA_POR_DIA = 300;

// O freio de cada dia, somando todo mundo: devolve false quando passou.
function dentroDoFreio(nome, maximo) {
  var cache = CacheService.getScriptCache();
  var chave = nome + '-' + Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd');
  var n = Number(cache.get(chave) || 0);
  if (n >= maximo) return false;
  cache.put(chave, String(n + 1), 21600);
  return true;
}

// O que entra no lugar de executar() nas duas portas (doGet e doPost): roda
// a acao e, se ela grava, anota no Registro. Anotar nunca derruba a acao.
// Leitura que falha tambem e anotada (03/12/2026).
function executarERegistrar(action, p) {
  var registra = ROTULOS_REGISTRO.hasOwnProperty(action);
  var antes = null;
  if (registra) { try { antes = contextoAntesDoRegistro(action, p); } catch (e) { antes = null; } }
  var resposta;
  try {
    resposta = executar(action, p);
  } catch (erro) {
    resposta = { ok: false, erro: String(erro && erro.message || erro) };
  }
  if (registra) {
    try { anotarNoRegistro(action, p, resposta, antes); } catch (e) { Logger.log('Registro falhou: ' + e); }
  } else if (resposta && !resposta.ok && ROTULOS_LEITURA.hasOwnProperty(action)) {
    try { anotarErroDeLeitura(action, p, resposta); } catch (e) { Logger.log('Registro falhou: ' + e); }
  }
  return resposta;
}

function anotarErroDeLeitura(action, p, r) {
  if (!dentroDoFreio('erroLeitura', ERROS_LEITURA_POR_DIA)) return;
  gravarNoRegistro([quandoAgoraRegistro(), 'Erro ao carregar', quemNoRegistro(action, p),
    ROTULOS_LEITURA[action], 'Erro', String(r.erro || 'Erro'), '']);
}

function quandoAgoraRegistro() { return Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd HH:mm:ss'); }

// Uma linha no fim da aba. appendRow e seguro com duas gravacoes ao mesmo
// tempo. O apostrofo deixa tudo como texto: a data nao vira Date e um
// detalhe que comece com "=" nao vira formula (o apostrofo nao aparece).
function gravarNoRegistro(valores) {
  var s = aba(ABA_REGISTRO, CAB_REGISTRO);
  s.appendRow(valores.map(function (v) { return "'" + String(v === undefined || v === null ? '' : v).slice(0, 500); }));
}

// Por qual PIN a pessoa entrou. Presenca e ficha nao tem PIN.
function quemNoRegistro(action, p) {
  if (action === 'admissaoEnviar') return SEM_PIN_REGISTRO + ' · link ' + (ESCOPOS_NOME[String(p.divisao || '')] || '?');
  if (action === 'cadastroCompletar') return SEM_PIN_REGISTRO + ' · link Atualizar-cadastro';
  if (ACOES_PROTEGIDAS.indexOf(action) === -1) return SEM_PIN_REGISTRO;
  return ESCOPOS_NOME[String(p.escopo || '')] || SEM_PIN_REGISTRO;
}

function anotarNoRegistro(action, p, r, antes) {
  r = r || {};
  gravarNoRegistro([quandoAgoraRegistro(), ROTULOS_REGISTRO[action], quemNoRegistro(action, p),
    detalheDoRegistro(action, p, r, antes || {}), r.ok ? 'OK' : 'Erro', r.ok ? '' : String(r.erro || 'Erro'), '']);
}

// O que precisa ser lido ANTES da acao, porque depois ela apaga: o nome do
// evento removido, do integrante desligado, do material anulado...
function contextoAntesDoRegistro(action, p) {
  var id = String(p.id || '');
  if (action === 'eventoRemover') return { nome: nomeDe(ABA_EVENTOS, CAB_EVENTOS, id) };
  if (action === 'membroRemover' || action === 'insightMembroRemover' || action === 'insightMembroReincluir') return { nome: nomeDe(ABA_MEMBROS, CAB_MEMBROS, id) };
  if (action === 'membroMovimentar' || action === 'membroConfirmarGrau' || action === 'fichaMembroSalvar' || action === 'cadastroCompletar') {
    return { nome: nomeDe(ABA_MEMBROS, CAB_MEMBROS, String(p.membroId || '')) };
  }
  // O nome no colete do pretendente (nao e dado pessoal: e como o clube o chama).
  if (action === 'pretendenteAprovar' || action === 'pretendenteRemover' || action === 'pretendenteEditar') {
    var pret = planilha().getSheetByName(ABA_PRETENDENTES);
    var linhaPret = pret ? acharLinha(pret, function (l) { return String(l[0]) === id; }) : null;
    return { nome: linhaPret ? String(linhaPret.valores[5] || '') : '' };
  }
  if (action === 'estoqueAdmMovimentar' || action === 'estoqueAdmTipo' || action === 'estoqueAdmRemover') {
    var mid = String(action === 'estoqueAdmTipo' || action === 'estoqueAdmRemover' ? id : (p.materialId || ''));
    var c = mid ? acharLinha(aba(ABA_ESTOQUE_ADM_ITENS, CAB_ESTOQUE_ADM_ITENS), function (l) { return String(l[0]) === mid; }) : null;
    var destino = String(p.destinoTipo) === 'membro' ? nomeDe(ABA_MEMBROS, CAB_MEMBROS, String(p.destinoId || '')) : '';
    return { material: c ? String(c.valores[1] || '') : '', destino: destino };
  }
  if (action === 'estoqueAdmAnular' || action === 'estoqueAdmExcluir') {
    var m = acharLinha(aba(ABA_ESTOQUE_ADM_MOV, CAB_ESTOQUE_ADM_MOV), function (l) { return String(l[0]) === id; });
    return m ? { material: String(m.valores[4] || ''), quantidade: String(m.valores[5] || ''), tipo: String(m.valores[2] || '') } : {};
  }
  if (action === 'pendenciaAdmSalvar') {
    return { destino: String(p.destinoTipo) === 'membro' ? nomeDe(ABA_MEMBROS, CAB_MEMBROS, String(p.destinoId || '')) : '',
      nomes: id ? nomesPendenciasAdm([id]) : '' };
  }
  if (action === 'pendenciaAdmSituacao') return { nomes: nomesPendenciasAdm(listaDe(p.ids)) };
  if (action === 'pendenciaAdmChegou' || action === 'pendenciaAdmExcluir') return { nomes: nomesPendenciasAdm([id]) };
  if (action === 'pendenciaAdmReceber') {
    var recebidos = Array.isArray(p.itens) ? p.itens : parseOuVazio(p.itens, []);
    recebidos = Array.isArray(recebidos) ? recebidos : [];
    return { nomes: nomesPendenciasAdm(recebidos.map(function (x) { return String((x && x.id) || ''); })),
      voltaram: recebidos.filter(function (x) { return x && (x.volta === true || String(x.volta) === 'true'); }).length };
  }
  if (action === 'pendenciaAdmSugestaoCriar' || action === 'pendenciaAdmSugestaoIgnorar') {
    var ss = planilha().getSheetByName(ABA_PENDENCIAS_ADM_SUGESTOES);
    var sl = ss ? acharLinha(ss, function (l) { return String(l[0]) === id; }) : null;
    return sl ? { nome: String(sl.valores[4] || ''), motivo: String(sl.valores[2] || ''), grau: String(sl.valores[6] || '') } : {};
  }
  if (action === 'pendenciaAdmEntregar') {
    var pedido = Array.isArray(p.itens) ? p.itens : parseOuVazio(p.itens, []);
    pedido = Array.isArray(pedido) ? pedido : [];
    return {
      nomes: nomesPendenciasAdm(pedido.map(function (x) { return String((x && x.id) || ''); })),
      total: pedido.reduce(function (s, x) { return s + (Number(x && x.quantidade) || 0); }, 0)
    };
  }
  if (action === 'estoqueDoacoesAnular') {
    var d = acharLinha(aba(ABA_ESTOQUE_DOACOES_MOV, CAB_ESTOQUE_DOACOES_MOV), function (l) { return String(l[0]) === id; });
    return d ? { material: String(d.valores[5] || ''), quantidade: String(d.valores[7] || ''), medida: String(d.valores[6] || ''), divisao: String(d.valores[1] || '') } : {};
  }
  if (action === 'acaoSocialIdeiaRemover') return linhaCurtaDoRegistro(ABA_ACOES_SOCIAIS_IDEIAS, CAB_ACOES_SOCIAIS_IDEIAS, id, 3);
  if (action === 'acaoSocialAgendaRemover') return linhaCurtaDoRegistro(ABA_ACOES_SOCIAIS_AGENDA, CAB_ACOES_SOCIAIS_AGENDA, id, 5);
  if (action === 'acaoSocialTextoRemover') return linhaCurtaDoRegistro(ABA_ACOES_SOCIAIS_TEXTOS, CAB_ACOES_SOCIAIS_TEXTOS, id, 2);
  if (action === 'funcaoEventoStatus' || action === 'funcaoEventoRemover' || action === 'funcaoPresencasSalvar') {
    var eid = String(p.id || p.eventoId || '');
    var f = acharLinha(aba(ABA_FUNCOES_EVENTOS, CAB_FUNCOES_EVENTOS), function (l) { return String(l[0]) === eid; });
    return f ? { nome: String(f.valores[2] || ''), funcao: String(f.valores[1] || '') } : {};
  }
  if (action === 'doacoesSalvar') return { nome: nomeDe(ABA_EVENTOS, CAB_EVENTOS, String(p.eventoId || '')) };
  if (action === 'funcaoConfigSalvar' && p.valor) return { nome: nomeDe(ABA_MEMBROS, CAB_MEMBROS, String(p.valor)) };
  if (action === 'painelSocialRemover') {
    var ps = planilha().getSheetByName(ABA_PAINEL_SOCIAL);
    var pl = ps ? acharLinha(ps, function (l) { return String(l[0]) === id; }) : null;
    return pl ? { nome: String(pl.valores[3] || ''), divisao: String(pl.valores[2] || '') } : {};
  }
  return null;
}

// { nome, divisao } da linha `id` de uma aba das Acoes Sociais.
function linhaCurtaDoRegistro(nomeAba, cab, id, colNome) {
  var a = acharLinha(aba(nomeAba, cab), function (l) { return String(l[0]) === id; });
  return a ? { nome: String(a.valores[colNome] || ''), divisao: String(a.valores[1] || '') } : {};
}

function quantosRegistro(v) {
  if (Array.isArray(v)) return v.length;
  var lista = parseOuVazio(v, null);
  if (Array.isArray(lista)) return lista.length;
  return String(v || '').split(',').filter(function (x) { return x; }).length;
}

// O detalhe legivel de cada acao. So campos escolhidos a dedo - nada de
// dado pessoal (ver o topo desta secao).
function detalheDoRegistro(a, p, r, antes) {
  var div = function (k) { return ESCOPOS_NOME[String(k || '')] || String(k || ''); };
  var dia = function (iso) { return /^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) ? formatarDataBR(iso) : ''; };
  var mes = function (m) { var t = String(m || ''); return /^\d{4}-\d{2}$/.test(t) ? t.slice(5) + '/' + t.slice(0, 4) : t; };
  var st = function (k) { return STATUS_ROTULO[String(k || '')] || String(k || ''); };
  var oQue = function (t) { return String(t) === 'saida' ? 'Saída' : 'Entrada'; };
  var funcao = function (f) { return f === 'batedor' ? 'Batedores' : f === 'caveira' ? 'Caveiras' : String(f || ''); };
  var x;
  switch (a) {
    case 'presenca':
      x = [(r.membro || p.membroId) + ' → ' + st(p.status || 'aguardando'), r.evento || p.eventoId]; break;
    case 'eventoSalvar':
      x = [p.nome, dia(p.data), div(p.categoria), p.id ? '' : 'novo', String(p.status) === 'encerrado' ? 'encerrado' : '',
        p.membroIds !== undefined ? quantosRegistro(p.membroIds) + ' convocados' : '']; break;
    case 'eventoRemover': x = [antes.nome || p.id]; break;
    case 'membroSalvar':
      x = [p.nome, p.grau ? 'grau ' + p.grau : '', p.divisao, p.id ? '' : 'novo',
        r.nivel === 'sobe' ? 'subiu pro Regional' : r.nivel === 'desce' ? 'desceu pra ' + div(r.divisao) : '']; break;
    case 'membroRemover': x = [antes.nome || p.id]; break;
    case 'criarEventoDeTexto': x = [p.nome, dia(p.data), div(p.categoria), quantosRegistro(p.membros) + ' na lista']; break;
    case 'criarEventosDeCalendario': x = [div(p.categoria), quantosRegistro(p.eventos) + ' eventos']; break;
    case 'insightSalvar': x = [dia(p.data) || 'hoje', r.ok ? r.totalSim + ' de ' + r.totalElegiveis + ' fizeram' : '']; break;
    case 'insightRodadaAjustar': x = ['rodada ' + p.id, r.ok ? r.totalSim + ' de ' + r.totalElegiveis + ' fizeram' : '',
      r.ok && r.dataAntes && r.data !== r.dataAntes ? 'data ' + dia(r.dataAntes) + ' → ' + dia(r.data) : '']; break;
    case 'insightRodadaRemover': x = ['rodada ' + p.id]; break;
    case 'insightMembroRemover': case 'insightMembroReincluir': x = [antes.nome || p.id]; break;
    case 'responsavelSalvar': x = [div(p.categoria), p.nome, p.cargo]; break;
    case 'textoChamadaSalvar': x = [p.chave === 'regras' ? 'Regras do clube' : p.chave === 'atencao' ? 'Atenção' : p.chave]; break;
    case 'doacoesSalvar':
      x = [antes.nome || p.eventoId, r.ok ? r.doadores + ' doadores · ' + r.totalKg + ' kg' : '', r.ok && r.externas ? r.externas + ' de fora' : '']; break;
    case 'caixinhaSalvar': x = [div(p.divisao), mes(p.mes), r.ok ? r.pagaram + ' de ' + r.total + ' pagaram' : '']; break;
    case 'caixinhaRemover': x = [div(p.divisao), mes(p.mes)]; break;
    case 'caixinhaLancamentoSalvar':
      x = [div(p.divisao), p.tipo === 'saldoInicial' ? 'Saldo inicial' : oQue(p.tipo), p.valor !== undefined ? 'R$ ' + p.valor : '', p.categoria, dia(p.data), p.id ? 'corrigido' : '']; break;
    case 'caixinhaLancamentoRemover': x = [div(p.divisao), 'lançamento ' + p.id]; break;
    case 'membrosEntradaSalvar': x = [r.ok ? r.salvos + ' datas' : '']; break;
    case 'estoqueDoacoesMovimentar':
      x = [div(p.divisao), oQue(p.tipo), String(p.quantidade || '') + ' ' + String(p.medida || ''), p.itemNome || p.itemId, p.destino]; break;
    case 'estoqueDoacoesAnular': x = [div(antes.divisao || p.divisao), antes.material, antes.quantidade ? antes.quantidade + ' ' + antes.medida : '', 'lançamento ' + p.id]; break;
    case 'membroMovimentar':
      x = [antes.nome || p.membroId, p.tipo,
        p.destino ? 'para ' + div(p.destino) : p.regionalDestino ? 'para ' + p.regionalDestino + ' · ' + p.divisaoDestino : '', dia(p.data)]; break;
    case 'membroConfirmarGrau': x = [antes.nome || p.membroId, 'grau ' + (p.grau || '-')]; break;
    case 'estoqueAdmMovimentar':
      x = [oQue(p.tipo), String(p.quantidade || '') + ' un', p.materialNome || antes.material || p.materialId,
        String(p.tipo) === 'saida' ? 'para ' + (p.destinoTipo === 'divisao' ? div(p.destinoId) : (antes.destino || p.destinoId)) : '', dia(p.data)]; break;
    case 'estoqueAdmAnular': case 'estoqueAdmExcluir': x = [antes.tipo ? oQue(antes.tipo) : '', antes.quantidade ? antes.quantidade + ' un' : '', antes.material || 'lançamento ' + p.id]; break;
    case 'estoqueAdmTipo': x = [antes.material || p.id, '→ ' + p.tipo]; break;
    case 'estoqueAdmRemover': x = [antes.material || p.id]; break;
    case 'pendenciaAdmSalvar':
      x = [String(p.tipo) === 'tarefa' ? 'Tarefa' : 'Entrega', linhaCurta(p.materialNome, 60) || antes.nomes,
        String(p.tipo) === 'tarefa' ? '' : String(p.quantidade || '') + ' un',
        p.destinoTipo ? 'para ' + (p.destinoTipo === 'divisao' ? div(p.destinoId) : (antes.destino || p.destinoId)) : '',
        p.prazo ? 'até ' + dia(p.prazo) : '', p.id ? 'editada' : 'nova']; break;
    case 'pendenciaAdmSituacao':
      x = [({ encomendar: 'Encomendado', desencomendar: 'Voltou pra falta', concluir: 'Concluída', entregueFora: 'Entregue fora do estoque', reabrir: 'Reaberta' })[p.acao] || p.acao,
        antes.nomes]; break;
    case 'pendenciaAdmEntregar': x = [antes.nomes, antes.total ? antes.total + ' un' : '', 'saída no Estoque ADM']; break;
    case 'pendenciaAdmChegou': x = [antes.nomes, String(p.quantidade || '') + ' un', 'entrada no Estoque ADM']; break;
    case 'pendenciaAdmExcluir': x = [antes.nomes || p.id]; break;
    case 'pendenciaAdmReceber': x = [antes.nomes, antes.voltaram ? antes.voltaram + ' de volta ao estoque' : 'nada voltou ao estoque']; break;
    case 'pendenciaAdmKitSalvar':
      x = [p.kit === 'entrada' ? 'Kit de entrada' : p.kit === 'saida' ? 'Kit de saída' : 'Kit do grau ' + String(p.kit || '').slice(5),
        quantosRegistro(p.itens) + ' itens']; break;
    case 'pendenciaAdmSugestaoCriar': case 'pendenciaAdmSugestaoIgnorar':
      x = [antes.nome || p.id, antes.motivo === 'entrada' ? 'entrou' : antes.motivo === 'grau' ? 'subiu pro ' + antes.grau : antes.motivo === 'saida' ? 'saiu' : '',
        a === 'pendenciaAdmSugestaoCriar' ? quantosRegistro(p.itens) + ' pendências' : '']; break;
    case 'acaoSocialIdeiaSalvar': x = [div(p.divisao), p.nome]; break;
    case 'acaoSocialAgendaSalvar': x = [div(p.divisao), mes(p.mes), p.acao || '', p.situacao]; break;
    case 'acaoSocialTextoSalvar': x = [div(p.divisao), p.titulo]; break;
    case 'acaoSocialIdeiaRemover': case 'acaoSocialAgendaRemover': case 'acaoSocialTextoRemover':
      x = [div(antes.divisao || p.divisao), antes.nome || p.id]; break;
    case 'acoesSociaisImportar': x = [div(p.divisao)]; break;
    case 'fichaMembroSalvar': x = [antes.nome || p.membroId]; break;
    case 'funcaoEventoSalvar': x = [funcao(p.funcao), p.nome, dia(p.data), p.id ? '' : 'novo']; break;
    case 'funcaoEventoStatus': x = [funcao(antes.funcao), antes.nome || p.id, p.status === 'encerrado' ? 'encerrado' : 'reaberto']; break;
    case 'funcaoEventoRemover': x = [funcao(antes.funcao), antes.nome || p.id]; break;
    case 'funcaoPresencasSalvar':
      var marc = typeof p.marcacoes === 'object' && p.marcacoes ? p.marcacoes : parseOuVazio(p.marcacoes, {});
      x = [funcao(antes.funcao), antes.nome || p.eventoId, Object.keys(marc || {}).length + ' marcados']; break;
    case 'funcaoConfigSalvar': x = [p.chave === 'caveira01' ? 'Caveira 01' : p.chave, antes.nome || (p.valor ? p.valor : 'ninguém')]; break;
    case 'pretendenteSituacao': x = ['→ ' + p.situacao]; break;
    case 'admissaoEnviar': x = [div(p.divisao)]; break;
    case 'pretendenteAprovar': x = [antes.nome || p.id, r.ok ? 'entrou na ' + div(r.divisao) + ' como grau X' : '', pelaMesa(p)]; break;
    case 'pretendenteRemover': x = [antes.nome || p.id, 'ficha apagada', pelaMesa(p)]; break;
    // So o nome: o que foi corrigido pode ser CPF, endereco... e nao entra.
    case 'pretendenteEditar': x = [antes.nome || p.id, p.nomeColete && p.nomeColete !== antes.nome ? 'agora ' + p.nomeColete : '']; break;
    // So QUAIS campos entraram, nunca o valor (telefone, saude...).
    case 'cadastroCompletar':
      x = [antes.nome || p.membroId, r.ok ? ((r.gravados || []).length ? (r.gravados || []).map(function (k) { return ROTULO_CAMPO_CADASTRO[k] || k; }).join(', ') : 'nada novo') : '']; break;
    // O nome do ADM sim; o telefone nunca.
    case 'fichaWhatsAppSalvar': x = [div(p.divisao), soDigitos(p.telefone) ? 'recebe: ' + linhaCurta(p.nome, 60) : 'número tirado']; break;
    case 'cadastroLinkSalvar': x = [ehVerdadeiro(p.aberto) ? 'aberto' : 'fechado']; break;
    case 'formularioSocialBuscar': x = ['buscado agora', r.ok ? detalheDaBuscaDoFormulario(r) : '']; break;
    // Os detalhes e a ATA ficam fora: so o que diz qual registro foi.
    case 'painelSocialSalvar':
      x = [String(p.oQue) === 'reuniao' ? 'Reunião dos sociais' : 'Ação Social', p.nome, dia(p.data),
        String(p.oQue) === 'reuniao' ? '' : div(p.divisao), p.id ? '' : 'novo', p.ata !== undefined ? 'ATA' : '']; break;
    case 'painelSocialRemover': x = [antes.nome || p.id, div(antes.divisao)]; break;
    case 'painelSocialMigrar': x = [r.ok ? r.trazidos + ' trazidos, ' + r.apagados + ' eventos apagados' : '']; break;
    default: x = [p.id];
  }
  return x.filter(function (v) { return v !== undefined && v !== null && String(v).trim() !== ''; }).join(' · ');
}

// O que foi feito pela pagina da Mesa (mesa.html) leva a marca no Registro:
// o PIN e o mesmo do organizador, e sem ela nao daria pra saber de onde veio.
function pelaMesa(p) { return String(p.origem || '') === 'mesa' ? 'pela Mesa' : ''; }

// Os erros que acontecem na TELA (um botao que quebra, uma tela que nao
// desenha) - o app manda pelo sendBeacon. Publico (o erro pode acontecer
// antes do PIN), entao tudo e cortado e tem o freio por dia.
// Desde 03/12/2026 o celular manda mais que o erro de tela: tambem o que a
// planilha nunca viu (sem conexao, demorou demais) e o que o proprio app
// achou. Pode chegar depois (o celular guarda ate ter internet), entao vem
// com a hora em que aconteceu e quantas vezes repetiu.
var TIPOS_ERRO_APP = { conexao: 'Sem conexão', app: 'Erro no app', tela: 'Erro na tela' };
// Chegou mais de 5 minutos depois? O detalhe diz quando foi de verdade.
var ATRASO_PRA_DIZER_QUANDO = 5;

function receberErroDoApp(p) {
  if (!dentroDoFreio('erroApp', ERROS_APP_POR_DIA)) return { ok: true };
  var tela = linhaCurta(p.tela, 60);
  var mensagem = linhaCurta(p.mensagem, 300);
  if (!mensagem) return { ok: true };
  var escopo = ESCOPOS_NOME[String(p.escopo || '')] || SEM_PIN_REGISTRO;
  var acao = String(p.acao || '');
  var tentava = ROTULOS_REGISTRO.hasOwnProperty(acao) ? 'ao gravar: ' + ROTULOS_REGISTRO[acao]
    : ROTULOS_LEITURA.hasOwnProperty(acao) ? 'ao carregar ' + ROTULOS_LEITURA[acao] : '';
  var quando = /^\d{2}\/\d{2} às \d{2}:\d{2}$/.test(String(p.quando || '')) ? String(p.quando) : '';
  var vezes = Math.floor(Number(p.vezes) || 1);
  var detalhe = [tela ? 'tela: ' + tela : '', tentava,
    quando && Number(p.atraso) >= ATRASO_PRA_DIZER_QUANDO ? 'aconteceu ' + quando : '',
    vezes > 1 ? vezes + ' vezes' : ''].filter(function (x) { return x; }).join(' · ');
  gravarNoRegistro([quandoAgoraRegistro(), TIPOS_ERRO_APP[String(p.tipo || '')] || 'Erro na tela', escopo, detalhe,
    'Erro', mensagem, linhaCurta(p.aparelho, 80)]);
  return { ok: true };
}

// O Registro pro app, do mais recente pro mais antigo. Filtros: soErros,
// divisao (o comeco do texto da coluna Divisao - 'Sem PIN' pega a ficha
// tambem) e antesDe (o 'Quando' da ultima linha ja mostrada, pro "Ver
// mais"). Ate `limite` linhas por vez.
function lerRegistro(p) {
  var s = planilha().getSheetByName(ABA_REGISTRO);
  if (!s) return { ok: true, linhas: [], temMais: false };
  var soErros = ehVerdadeiro(p.soErros);
  var divisao = String(p.divisao || '');
  var antesDe = String(p.antesDe || '');
  var limite = Math.min(Math.max(Number(p.limite) || 150, 1), 500);
  var dados = linhas(s);
  var saida = [];
  var temMais = false;
  for (var i = dados.length - 1; i >= 0; i--) {
    var l = dados[i];
    var quando = String(l[0] || '');
    if (!quando) continue;
    if (antesDe && quando >= antesDe) continue;
    var erro = String(l[4]) === 'Erro';
    if (soErros && !erro) continue;
    if (divisao && String(l[2] || '').indexOf(divisao) !== 0) continue;
    if (saida.length >= limite) { temMais = true; break; }
    saida.push({ quando: quando, acao: String(l[1] || ''), divisao: String(l[2] || ''), detalhe: String(l[3] || ''),
      ok: !erro, erro: String(l[5] || ''), aparelho: String(l[6] || '') });
  }
  return { ok: true, linhas: saida, temMais: temMais };
}

// Chamada pelo gatilho da madrugada. As linhas estao em ordem de tempo
// (sempre no fim), entao as velhas sao um bloco no topo - um deleteRows so.
function limparRegistroAntigo() {
  var s = planilha().getSheetByName(ABA_REGISTRO);
  if (!s || s.getLastRow() < 2) return 0;
  var d = new Date();
  d.setDate(d.getDate() - DIAS_REGISTRO);
  var corte = Utilities.formatDate(d, fuso(), 'yyyy-MM-dd');
  var quandos = s.getRange(2, 1, s.getLastRow() - 1, 1).getValues();
  var velhas = 0;
  while (velhas < quandos.length && String(quandos[velhas][0] || '') < corte) velhas++;
  if (velhas) s.deleteRows(2, velhas);
  return velhas;
}

// ---------- PIN ----------
// Os PINs ficam nas Propriedades do Script (Apps Script > Configuracoes do
// projeto > Propriedades do script) - nunca no codigo que roda no
// navegador, entao nao da pra achar "ver codigo-fonte". Trocar um PIN e so
// editar o valor da propriedade correspondente, sem mexer em codigo.
var ESCOPOS_VALIDOS = ['barra', 'oeste', 'recreio', 'curicica', 'taquara', 'gardenia', 'regional'];
// Espelha a lista ESCOPOS do index.html (chave -> nome). Se uma divisao for
// renomeada la, atualizar aqui tambem.
var ESCOPOS_NOME = {
  barra: 'Barra - RJ4', oeste: 'Oeste - RJ4', recreio: 'Recreio - RJ4',
  curicica: 'Curicica - RJ4', taquara: 'Taquara - RJ4', gardenia: 'Gardênia - RJ4',
  regional: 'Regional RJ4'
};

// O app nunca compara PIN sozinho - manda o que a pessoa digitou pra ca, e
// so recebe de volta se bateu ou nao. Assim o valor certo nunca trafega
// para fora do servidor.
function verificarPin(escopo, pinDigitado) {
  if (ESCOPOS_VALIDOS.indexOf(escopo) === -1 || !pinDigitado) return { ok: true, valido: false };
  var props = PropertiesService.getScriptProperties();
  var pinRegional = props.getProperty('PIN_REGIONAL') || '';
  // O PIN do Regional e chave-mestra: abre qualquer divisao, alem da propria.
  if (pinRegional && pinDigitado === pinRegional) return { ok: true, valido: true };
  var pinEscopo = props.getProperty('PIN_' + escopo.toUpperCase()) || '';
  return { ok: true, valido: !!pinEscopo && pinDigitado === pinEscopo };
}

// Os PINs NAO ficam em codigo, nem mesmo numa funcao de uso unico.
//
// Existiam aqui duas funcoes (configurarPinsIniciais/configurarPinsNovos)
// que gravavam os 7 valores de uma vez. Faziam o servico certo, mas ficaram
// no arquivo depois de usadas - e o arquivo e versionado num repositorio
// PUBLICO, entao os PINs estavam legiveis para qualquer um. Sairam em
// 21/09/2026.
//
// Trocar um PIN e editar a propriedade correspondente em Configuracoes do
// projeto > Propriedades do script. Nunca escrever o valor aqui: o segredo
// que entra num commit esta queimado, porque o git guarda o historico mesmo
// depois de apagado.

// ---------- ABAS ----------

function planilha() { return SpreadsheetApp.getActiveSpreadsheet(); }

function aba(nome, cabecalho) {
  var ss = planilha();
  var s = ss.getSheetByName(nome);
  if (!s) {
    s = ss.insertSheet(nome);
    s.getRange(1, 1, 1, cabecalho.length).setValues([cabecalho]).setFontWeight('bold');
    s.setFrozenRows(1);
    return s;
  }
  // A aba ja existe. Se o codigo ganhou coluna nova depois que ela foi
  // criada (foi o caso de "Cargo" em Membros), escreve so os cabecalhos que
  // faltam, no fim. Nunca mexe nos que ja estao la, entao rodar de novo nao
  // faz nada - e nao precisa de migracao na mao.
  var colunas = s.getLastColumn();
  if (colunas < cabecalho.length) {
    var faltam = cabecalho.slice(colunas);
    s.getRange(1, colunas + 1, 1, faltam.length).setValues([faltam]).setFontWeight('bold');
  }
  return s;
}

function linhas(s) {
  var ultima = s.getLastRow();
  if (ultima < 2) return [];
  return s.getRange(2, 1, ultima - 1, s.getLastColumn()).getValues();
}

function acharLinha(s, teste) {
  var dados = linhas(s);
  for (var i = 0; i < dados.length; i++) {
    if (teste(dados[i])) return { indice: i + 2, valores: dados[i] };
  }
  return null;
}

// ---------- LEITURA ----------

function lerMembros() {
  return linhas(aba(ABA_MEMBROS, CAB_MEMBROS))
    .filter(function (l) { return l[0]; })
    .map(function (l) {
      return {
        id: String(l[0]), nome: String(l[1]), grau: String(l[2] || ''), divisao: String(l[3] || ''),
        // Guardado como texto separado por virgula, igual a lista de
        // participantes de um evento - cresce sem precisar de coluna nova
        // a cada funcao que o app ganhar no futuro.
        funcoes: String(l[4] || '').split(',').map(function (f) { return f.trim(); }).filter(Boolean),
        cargo: String(l[5] || ''),
        // 'afastado' ou '' (ativo). O app tira o afastado das listas novas
        // (eventos, caixinha); o Insight ja vem filtrado daqui do Code.gs.
        situacao: estaAfastado(l) ? 'afastado' : '',
        situacaoDesde: estaAfastado(l) ? formatarData(l[7]) : '',
        entrada: formatarData(l[8]),
        // Chegou por transferencia e a divisao nova ainda nao conferiu o grau.
        grauPendente: ehSim(l[9])
      };
    });
}

function lerEventos() {
  // Os convocados de TODOS os eventos numa leitura so da aba Presencas.
  // Ate 20/10/2026 cada evento relia a aba inteira (membrosDoEvento): com
  // 32 eventos e ~1.000 presencas, abrir o app levava 20 a 28 segundos, e
  // crescia a cada evento novo. Mesma ordem de antes: a da aba.
  var convocados = {};
  linhas(aba(ABA_PRESENCAS, CAB_PRESENCAS)).forEach(function (l) {
    if (!l[0] || !l[2]) return;
    (convocados[String(l[0])] = convocados[String(l[0])] || []).push(String(l[2]));
  });
  return linhas(aba(ABA_EVENTOS, CAB_EVENTOS))
    .filter(function (l) { return l[0]; })
    .map(function (l) {
      return {
        id: String(l[0]),
        nome: String(l[1]),
        data: formatarData(l[2]),
        horario: formatarHorario(l[3]),
        endereco: String(l[4] || ''),
        outros: String(l[5] || ''),
        status: String(l[6] || 'ativo'),
        criadoEm: ehData(l[7]) ? Utilities.formatDate(l[7], fuso(), 'dd/MM/yyyy HH:mm') : String(l[7] || ''),
        // Linhas gravadas antes de existirem varias divisoes tem 'divisao'
        // ou nada - nessa epoca so a Barra existia, entao viram 'barra'.
        // Categorias novas guardam a divisao especifica (recreio, oeste,
        // regional, ...) direto, sem tradução nenhuma.
        categoria: (function () {
          var raw = String(l[8] || '');
          return (raw === '' || raw === 'divisao') ? 'barra' : raw;
        })(),
        tipo: String(l[9] || ''),
        textoOriginal: String(l[10] || ''),
        chamada: parseOuVazio(String(l[11] || ''), null),
        memberIds: convocados[String(l[0])] || []
      };
    });
}

function lerPresencas(eventoId) {
  var mapa = {};
  linhas(aba(ABA_PRESENCAS, CAB_PRESENCAS)).forEach(function (l) {
    if (String(l[0]) !== String(eventoId) || !l[2]) return;
    mapa[String(l[2])] = {
      status: statusParaChave(l[4]),
      direto: ehSim(l[5]),
      destacado: ehSim(l[6]),
      acompanhado: ehSim(l[7])
    };
  });
  return mapa;
}

// Percentual de presenca de cada membro, olhando so para eventos ja
// encerrados: um evento ainda ativo pode ter a confirmacao mudada, entao
// contar ele antes da hora distorceria o numero. Um membro so entra na conta
// de um evento se estava convidado (tem linha em Presencas) - assim quem
// entrou no clube depois de um evento antigo nao e penalizado por ele.
// So os membros daquela divisao entram na conta - sem isso, o organizador
// da Barra veria (e o percentual incluiria) gente de outra divisao.
function lerEstatisticasMembros(categoria) {
  var nomeDivisao = ESCOPOS_NOME[categoria] || '';
  var nomes = {};
  linhas(aba(ABA_MEMBROS, CAB_MEMBROS)).forEach(function (l) {
    if (l[0] && (!nomeDivisao || String(l[3] || '') === nomeDivisao)) nomes[String(l[0])] = String(l[1] || '');
  });

  var encerrados = {};
  linhas(aba(ABA_EVENTOS, CAB_EVENTOS)).forEach(function (l) {
    if (!l[0] || String(l[6]) !== 'encerrado' || eventoForaDoRank(l)) return;
    var cat = String(l[8] || '');
    cat = (cat === '' || cat === 'divisao') ? 'barra' : cat;
    if (!categoria || cat === categoria) encerrados[String(l[0])] = true;
  });

  var contagem = {};
  linhas(aba(ABA_PRESENCAS, CAB_PRESENCAS)).forEach(function (l) {
    if (!l[0] || !l[2] || !encerrados[String(l[0])]) return;
    var mid = String(l[2]);
    if (!contagem[mid]) contagem[mid] = { convites: 0, confirmacoes: 0 };
    contagem[mid].convites++;
    if (statusParaChave(l[4]) === 'confirmado') contagem[mid].confirmacoes++;
  });

  return Object.keys(nomes).map(function (mid) {
    var c = contagem[mid] || { convites: 0, confirmacoes: 0 };
    return {
      id: mid,
      nome: nomes[mid],
      convites: c.convites,
      confirmacoes: c.confirmacoes,
      percentual: c.convites ? Math.round((c.confirmacoes / c.convites) * 100) : null
    };
  });
}

var CHAVE_POR_NOME_DIVISAO = (function () {
  var mapa = {};
  Object.keys(ESCOPOS_NOME).forEach(function (chave) { mapa[ESCOPOS_NOME[chave]] = chave; });
  return mapa;
})();

function pctOuNulo(c) { return c.convites ? Math.round((c.confirmacoes / c.convites) * 100) : null; }

// Motor compartilhado do Rank publico e da aba Regional RJ4 da planilha:
// confirmados/convidados por divisao (nos proprios eventos encerrados) e por
// membro (so dentro dos eventos da propria divisao - um membro convidado
// para um evento regional nao mistura essa presenca na % pessoal dele).
// dataInicio (yyyy-mm-dd) filtra so eventos a partir dali; null = sem
// filtro, desde sempre.
function calcularEstatisticasPorEscopo(dataInicio) {
  var nomePorId = {}, divisaoPorId = {};
  linhas(aba(ABA_MEMBROS, CAB_MEMBROS)).forEach(function (l) {
    if (!l[0]) return;
    nomePorId[String(l[0])] = String(l[1] || '');
    divisaoPorId[String(l[0])] = String(l[3] || '');
  });

  var categoriaPorEvento = {};
  linhas(aba(ABA_EVENTOS, CAB_EVENTOS)).forEach(function (l) {
    if (!l[0] || String(l[6]) !== 'encerrado' || eventoForaDoRank(l)) return;
    if (dataInicio) {
      var dataEv = formatarData(l[2]);
      if (!dataEv || dataEv < dataInicio) return;
    }
    var cat = String(l[8] || '');
    categoriaPorEvento[String(l[0])] = (cat === '' || cat === 'divisao') ? 'barra' : cat;
  });

  var porDivisao = {}, porMembro = {};
  linhas(aba(ABA_PRESENCAS, CAB_PRESENCAS)).forEach(function (l) {
    if (!l[0] || !l[2]) return;
    var cat = categoriaPorEvento[String(l[0])];
    if (!cat) return;
    var mid = String(l[2]);
    var confirmado = statusParaChave(l[4]) === 'confirmado';

    if (!porDivisao[cat]) porDivisao[cat] = { convites: 0, confirmacoes: 0 };
    porDivisao[cat].convites++;
    if (confirmado) porDivisao[cat].confirmacoes++;

    // So conta pra % pessoal se o evento e da mesma categoria da divisao do
    // membro - senao, um membro convidado por um evento regional teria essa
    // presenca misturada na propria % da divisao dele.
    if (CHAVE_POR_NOME_DIVISAO[divisaoPorId[mid]] === cat) {
      if (!porMembro[mid]) porMembro[mid] = { convites: 0, confirmacoes: 0 };
      porMembro[mid].convites++;
      if (confirmado) porMembro[mid].confirmacoes++;
    }
  });

  var divisoes = ESCOPOS_VALIDOS.map(function (chave) {
    var c = porDivisao[chave] || { convites: 0, confirmacoes: 0 };
    return { chave: chave, nome: ESCOPOS_NOME[chave], convites: c.convites, confirmacoes: c.confirmacoes, percentual: pctOuNulo(c) };
  });

  var membros = Object.keys(nomePorId).map(function (mid) {
    var c = porMembro[mid] || { convites: 0, confirmacoes: 0 };
    return {
      id: mid, nome: nomePorId[mid], divisao: divisaoPorId[mid],
      convites: c.convites, confirmacoes: c.confirmacoes, percentual: pctOuNulo(c)
    };
  });

  return { divisoes: divisoes, membros: membros };
}

function dataCorte(mesesAtras) {
  var d = new Date();
  d.setMonth(d.getMonth() - mesesAtras);
  return Utilities.formatDate(d, fuso(), 'yyyy-MM-dd');
}

// Rank publico: 'sempre' (padrao) ou '6meses'.
function calcularRankPresenca(janela) {
  return calcularEstatisticasPorEscopo(janela === '6meses' ? dataCorte(6) : null);
}

// A planilha devolve Date quando a celula esta formatada como data; o app
// espera sempre o texto ISO.
// O instanceof falha aqui: as datas vem do servico de planilhas, de outro
// contexto de execucao, entao a checagem e pelo formato do objeto.
function ehData(v) {
  return v && Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime());
}

function formatarData(v) {
  if (ehData(v)) return Utilities.formatDate(v, fuso(), 'yyyy-MM-dd');
  return String(v || '');
}

function formatarHorario(v) {
  if (ehData(v)) return Utilities.formatDate(v, fuso(), 'HH:mm');
  return String(v || '');
}

// Guardado na primeira vez: e uma ida ao servico de planilhas, e era feita a
// cada data formatada (dezenas por resposta).
var fusoDaPlanilha = '';
function fuso() { return fusoDaPlanilha || (fusoDaPlanilha = planilha().getSpreadsheetTimeZone() || 'America/Sao_Paulo'); }

function agora() {
  return Utilities.formatDate(new Date(), fuso(), 'dd/MM/yyyy HH:mm');
}

// ---------- ESCRITA ----------

function salvarPresenca(p) {
  if (!p.eventoId || !p.membroId) throw new Error('Faltou evento ou membro');
  var s = aba(ABA_PRESENCAS, CAB_PRESENCAS);
  var achado = acharLinha(s, function (l) {
    return String(l[0]) === String(p.eventoId) && String(l[2]) === String(p.membroId);
  });

  var nomeEvento = nomeDe(ABA_EVENTOS, CAB_EVENTOS, p.eventoId);
  var nomeMembro = nomeDe(ABA_MEMBROS, CAB_MEMBROS, p.membroId);
  var linha = [
    p.eventoId, nomeEvento, p.membroId, nomeMembro,
    STATUS_ROTULO[p.status] || STATUS_ROTULO.aguardando,
    simNao(ehVerdadeiro(p.direto)),
    simNao(ehVerdadeiro(p.destacado)),
    simNao(ehVerdadeiro(p.acompanhado)),
    agora()
  ];

  if (achado) s.getRange(achado.indice, 1, 1, linha.length).setValues([linha]);
  else s.appendRow(linha);
  // Os nomes vao junto so pro Registro (o app nao usa).
  return { ok: true, evento: nomeEvento, membro: nomeMembro };
}

// Os parametros chegam como texto quando vem pela URL.
function ehVerdadeiro(v) {
  return v === true || v === 'true' || v === 'Sim' || v === 1 || v === '1';
}

function nomeDe(nomeAba, cabecalho, id) {
  var achado = acharLinha(aba(nomeAba, cabecalho), function (l) { return String(l[0]) === String(id); });
  return achado ? String(achado.valores[1]) : '';
}

function salvarMembro(p) {
  if (!p.nome) throw new Error('Faltou o nome');
  var s = aba(ABA_MEMBROS, CAB_MEMBROS);
  var id = p.id || novoId();
  var linha = [id, p.nome, p.grau || '', p.divisao || '', p.funcoes || '', p.cargo || ''];
  var achado = acharLinha(s, function (l) { return String(l[0]) === String(id); });
  // Editar regrava as 6 primeiras colunas; a situacao (afastado) nao passa
  // pelo formulario e nao pode ser apagada por ele. A data de ingresso
  // passa (desde 19/10/2026), mas so quando vem - um app antigo que nao
  // manda o campo nao apaga a data de ninguem.
  if (achado) {
    // A divisao nao muda pelo Editar (decisao do clube, 19/10/2026): troca de
    // divisao e Transferencia, que fica no livro. Fica a da planilha - assim
    // um celular com a lista velha, editando quem acabou de ser transferido,
    // nao o devolve pra divisao antiga.
    // A excecao e o grau V (06/11/2026), que e o Regional: subir pro V leva
    // o irmao pro Regional, e descer dele leva pra divisao escolhida. Ver
    // mudancaDeNivel.
    var origem = CHAVE_POR_NOME_DIVISAO[String(achado.valores[3] || '')];
    var nivel = mudancaDeNivel(origem, String(achado.valores[2] || ''), String(p.grau || ''));
    var destino = '';
    if (nivel === 'sobe') {
      if (!verificarPin('regional', String(p.pin || '')).valido) {
        return { ok: false, erro: 'Só o Regional sobe um irmão pro grau V. Entre no modo organizador com o PIN do Regional' };
      }
      destino = 'regional';
    } else if (nivel === 'desce') {
      destino = String(p.destino || '');
      if (ESCOPOS_VALIDOS.indexOf(destino) === -1 || destino === 'regional') throw new Error('Escolha a divisão para onde ele vai');
    }
    linha[3] = destino ? ESCOPOS_NOME[destino] : achado.valores[3];
    s.getRange(achado.indice, 1, 1, linha.length).setValues([linha]);
    if (p.entrada !== undefined && p.entrada !== null) gravarDataDeIngresso(s, achado.indice, String(id), validarDataDeIngresso(p.entrada));
    // Subiu de grau: a sugestao do kit do grau novo nas Pendencias do ADM.
    if (subiuDeGrau(achado.valores[2], p.grau)) {
      anotarSugestaoPendenciaAdm('grau', { id: id, nome: p.nome, divisao: linha[3], grau: p.grau });
    }
    if (nivel) {
      renomearEmPresencas(2, id, p.nome);
      return mudarDeNivel(s, achado, nivel, origem, destino, String(id), String(p.nome), String(p.grau || ''));
    }
  } else {
    // Integrante novo: a data de entrada vai pro cadastro e pro livro de
    // Entrada/Saida. Sem data valida, vale hoje.
    var entrada = dataOuHoje(p.entrada);
    var range = s.getRange(s.getLastRow() + 1, 1, 1, CAB_MEMBROS.length);
    range.setNumberFormat('@');
    range.setValues([linha.concat(['', '', entrada, ''])]);
    var chave = CHAVE_POR_NOME_DIVISAO[String(p.divisao || '')];
    if (chave) anotarMovimento(entrada, chave, id, p.nome, p.grau || '', 'entrada', '');
    // Entrou no clube (tambem a ficha aprovada): o kit de entrada.
    anotarSugestaoPendenciaAdm('entrada', { id: id, nome: p.nome, divisao: p.divisao, grau: p.grau || '' });
  }
  renomearEmPresencas(2, id, p.nome);
  return { ok: true, id: id };
}

// O grau V e o Regional (06/11/2026): todos os regionais sao grau V, e o
// Regional fica acima das divisoes. Mudar o grau atravessando o V muda o
// irmao de lugar, com o mesmo ID e todo o historico:
//   'sobe'  - de uma divisao, de outro grau pro V: vai pro Regional;
//   'desce' - do Regional, do V pra VI ou abaixo: vai pra divisao escolhida.
// Os graus I a IV ficam de fora por enquanto (sao outro comando, a criar).
// Quem ja estava no V dentro de uma divisao, de antes da regra, fica onde
// esta ao ser editado sem mudar de grau. '' = nao muda de lugar.
var GRAUS_ABAIXO_DO_V = ['VI', 'VII', 'VIII', 'IX', 'X'];
function mudancaDeNivel(divisao, grauAntes, grauNovo) {
  if (!divisao) return '';
  if (divisao !== 'regional' && grauNovo === 'V' && grauAntes !== 'V') return 'sobe';
  if (divisao === 'regional' && grauAntes === 'V' && GRAUS_ABAIXO_DO_V.indexOf(grauNovo) !== -1) return 'desce';
  return '';
}

// O resto da subida/descida, depois do cadastro ja gravado com a divisao
// nova: o lembrete de grau a confirmar sai (o grau foi decidido agora), os
// eventos abertos e o livro.
//   - sobe: sai dos eventos abertos da divisao e entra como Aguardando nos
//     abertos do Regional, de hoje em diante (os do Regional costumam ja
//     te-lo; quem ja esta fica como esta);
//   - desce: continua nos do Regional (sao de todo mundo, como na
//     transferencia) e entra nos abertos da divisao nova, de hoje em diante.
// Afastado nao entra em evento nenhum.
function mudarDeNivel(s, achado, nivel, origem, destino, mid, nome, grau) {
  s.getRange(achado.indice, 10).setValue('');
  var hoje = Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd');
  var tirados = nivel === 'sobe' ? tirarDosEventosAbertos(mid, origem) : 0;
  var colocados = estaAfastado(achado.valores) ? 0 : colocarNosEventosAbertos(mid, nome, destino, hoje);
  var tipo = nivel === 'sobe' ? 'subidaRegional' : 'descidaDivisao';
  anotarMovimento(hoje, origem, mid, nome, grau, tipo, '', ESCOPOS_NOME[destino]);
  anotarMovimento(hoje, destino, mid, nome, grau, tipo, '', ESCOPOS_NOME[origem]);
  return { ok: true, id: mid, nivel: nivel, divisao: destino, data: hoje, eventosAbertosTirados: tirados, eventosAbertosColocados: colocados };
}

// A data de ingresso no clube: '' (sem data) ou 'yyyy-mm-dd' de verdade,
// nunca no futuro.
function validarDataDeIngresso(v) {
  var t = String(v || '').trim();
  if (!t) return '';
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  var d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  if (!d || d.getFullYear() !== Number(m[1]) || d.getMonth() !== Number(m[2]) - 1 || d.getDate() !== Number(m[3])) {
    throw new Error('Data de ingresso invalida: ' + t);
  }
  if (t > Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd')) throw new Error('A data de ingresso nao pode ser no futuro');
  if (t < '1950-01-01') throw new Error('Data de ingresso invalida: ' + t);
  return t;
}

// Grava a data no cadastro (coluna Entrada). Preencher a data de quem ja
// era do clube NAO conta como entrada no livro de Entrada/Saida - senao o
// relatorio diria que dezenas de pessoas entraram de uma vez. So quem ja
// tem a Entrada no livro (os cadastrados como integrante novo) tem a data
// de la corrigida junto, pros dois nao discordarem.
function gravarDataDeIngresso(s, indice, membroId, data) {
  var celula = s.getRange(indice, 9);
  celula.setNumberFormat('@');
  celula.setValue(data);
  if (!data) return;
  var livro = planilha().getSheetByName(ABA_MOVIMENTOS);
  if (!livro) return;
  var dados = linhas(livro);
  for (var i = 0; i < dados.length; i++) {
    if (String(dados[i][3]) === membroId && String(dados[i][6]) === TIPOS_MOVIMENTO.entrada) {
      var c = livro.getRange(i + 2, 2);
      c.setNumberFormat('@');
      c.setValue(data);
    }
  }
}

// O "Preencher datas" do cadastro: datas = { idMembro: 'yyyy-mm-dd' }, de
// varios integrantes de uma vez. Cada um e conferido contra a divisao DELE
// (podeNaDivisao) - quem entrou pela Barra nao muda a data de ninguem do
// Oeste. Data em branco e ignorada (nao apaga nada).
function salvarDatasDeIngresso(p) {
  var datas = typeof p.datas === 'string' ? parseOuVazio(p.datas, null) : p.datas;
  if (!datas || typeof datas !== 'object') throw new Error('Lista de datas invalida');
  var pin = String(p.pin || '');
  var s = aba(ABA_MEMBROS, CAB_MEMBROS);
  var dados = linhas(s);
  var salvos = 0, recusados = 0;
  // Confere TODAS antes de gravar a primeira: uma data errada no meio nao
  // pode deixar metade gravada e metade nao.
  var validas = {};
  Object.keys(datas).forEach(function (id) { validas[id] = validarDataDeIngresso(datas[id]); });
  Object.keys(validas).forEach(function (id) {
    var data = validas[id];
    if (!data) return;
    for (var i = 0; i < dados.length; i++) {
      if (String(dados[i][0]) !== String(id)) continue;
      var divisao = CHAVE_POR_NOME_DIVISAO[String(dados[i][3] || '')];
      if (!divisao || !podeNaDivisao(divisao, pin)) { recusados++; return; }
      gravarDataDeIngresso(s, i + 2, String(id), data);
      salvos++;
      return;
    }
  });
  return { ok: true, salvos: salvos, recusados: recusados };
}

// ---------- RESPONSAVEL DA CHAMADA ----------

function lerResponsavel(escopo) {
  var achado = acharLinha(aba(ABA_RESPONSAVEIS, CAB_RESPONSAVEIS), function (l) { return String(l[0]) === escopo; });
  if (!achado) return null;
  var l = achado.valores;
  return { nome: String(l[1] || ''), cargo: String(l[2] || ''), telefone: String(l[3] || '') };
}

// A guarda de ACOES_PROTEGIDAS so confere o PIN contra o escopo em que a
// pessoa entrou. Aqui confere de novo contra a divisao que vai ser gravada:
// quem entrou pela Barra nao pode trocar o responsavel do Regional. O PIN do
// Regional, que e chave-mestra, passa nas duas.
function salvarResponsavel(p) {
  var escopo = String(p.categoria || '');
  if (ESCOPOS_VALIDOS.indexOf(escopo) === -1) throw new Error('Divisao desconhecida');
  if (!verificarPin(escopo, String(p.pin || '')).valido) {
    return { ok: false, erro: 'Sem permissao para salvar o responsavel desta divisao' };
  }
  var s = aba(ABA_RESPONSAVEIS, CAB_RESPONSAVEIS);
  var linha = [escopo, String(p.nome || ''), String(p.cargo || ''), String(p.telefone || ''), agora()];
  var achado = acharLinha(s, function (l) { return String(l[0]) === escopo; });
  var indice = achado ? achado.indice : s.getLastRow() + 1;
  // Formato texto antes de gravar: sem isso a planilha transforma
  // "21964506672" em numero, e o telefone volta sem o formato digitado.
  var range = s.getRange(indice, 1, 1, linha.length);
  range.setNumberFormat('@');
  range.setValues([linha]);
  return { ok: true };
}

function lerTextosChamada() {
  var textos = {};
  linhas(aba(ABA_TEXTOS_CHAMADA, CAB_TEXTOS_CHAMADA)).forEach(function (l) {
    var chave = String(l[0]);
    if (CHAVES_TEXTO_CHAMADA.indexOf(chave) !== -1) textos[chave] = String(l[1] || '');
  });
  return textos;
}

// Regras do clube e Atencao valem para a chamada de todas as divisoes, entao
// so o PIN do Regional muda. Gravar vazio volta pro padrao do app.
function salvarTextoChamada(p) {
  var chave = String(p.chave || '');
  if (CHAVES_TEXTO_CHAMADA.indexOf(chave) === -1) throw new Error('Texto desconhecido');
  if (!verificarPin('regional', String(p.pin || '')).valido) {
    return { ok: false, erro: 'So o Regional pode mudar este texto' };
  }
  var s = aba(ABA_TEXTOS_CHAMADA, CAB_TEXTOS_CHAMADA);
  var linha = [chave, String(p.texto || ''), agora()];
  var achado = acharLinha(s, function (l) { return String(l[0]) === chave; });
  var range = s.getRange(achado ? achado.indice : s.getLastRow() + 1, 1, 1, linha.length);
  range.setNumberFormat('@');
  range.setValues([linha]);
  return { ok: true };
}

// Remover e pra cadastro feito errado: o integrante some de TODO lugar,
// como se nunca tivesse existido - presencas, livro de Entrada/Saida,
// doacoes, caixinha e Insight (decisao do clube, 19/10/2026). Quem saiu do
// clube de verdade e Desligamento (registrarMovimento), que guarda tudo.
function removerMembro(id) {
  var mid = String(id);
  apagarLinhas(aba(ABA_MEMBROS, CAB_MEMBROS), function (l) { return String(l[0]) === mid; });
  apagarLinhas(aba(ABA_PRESENCAS, CAB_PRESENCAS), function (l) { return String(l[2]) === mid; });
  // [aba, coluna do ID do membro]. So nas abas que existem - remover nao
  // cria aba nenhuma.
  [[ABA_MOVIMENTOS, 3], [ABA_DOACOES, 3], [ABA_CAIXINHA, 2],
   [ABA_INSIGHT_PRESENCAS, 1], [ABA_INSIGHT_EXCLUIDOS, 0], [ABA_FICHAS, 0], [ABA_FUNCOES_PRESENCAS, 1]].forEach(function (par) {
    var s = planilha().getSheetByName(par[0]);
    if (s) apagarLinhas(s, function (l) { return String(l[par[1]]) === mid; });
  });
  devolverPretendente(mid);
  // Cadastro feito errado: a sugestao de kit que ele gerou sai junto.
  var sugestoes = planilha().getSheetByName(ABA_PENDENCIAS_ADM_SUGESTOES);
  if (sugestoes) apagarLinhas(sugestoes, function (l) { return String(l[3]) === mid && String(l[7]) === 'aberta'; });
  return { ok: true };
}

function salvarEvento(p) {
  if (!p.nome) throw new Error('Faltou o nome do evento');
  var s = aba(ABA_EVENTOS, CAB_EVENTOS);
  var id = p.id || novoId();
  var achado = acharLinha(s, function (l) { return String(l[0]) === String(id); });
  var criadoEm = achado ? achado.valores[7] : agora();
  var categoria = String(p.categoria || 'barra');
  // So criarEventoDeTexto manda textoOriginal - o formulario manual do Modo
  // organizador (eventoSalvar) nao manda esse campo nenhuma vez, entao sem
  // esse fallback pro valor ja gravado, editar um evento por ali (ou so
  // encerrar/reabrir, que tambem passa por aqui) apagaria o texto original
  // guardado numa correcao anterior.
  var textoOriginal = p.textoOriginal !== undefined ? p.textoOriginal : (achado ? achado.valores[10] : '');
  // Mesma ideia: so o formulario do evento e o "Salvar no evento" da chamada
  // mandam a chamada. Encerrar, reabrir, mudar a data no Calendario e a
  // convocacao colada nao mandam - e nao podem apagar a que ja esta la.
  var chamada = p.chamada !== undefined ? chamadaComoTexto(p.chamada) : (achado ? achado.valores[11] : '');
  var linha = [id, p.nome, p.data || '', p.horario || '', p.endereco || '',
               p.outros || '', p.status || 'ativo', criadoEm, categoria, p.tipo || '', textoOriginal || '',
               chamada || ''];
  if (achado) s.getRange(achado.indice, 1, 1, linha.length).setValues([linha]);
  else s.appendRow(linha);
  renomearEmPresencas(0, id, p.nome);
  if (p.membroIds !== undefined) ajustarParticipantes(id, p.nome, listaDe(p.membroIds));
  // Nao responder a convocacao e falta igual a uma falta sem justificativa
  // (decisao do clube) - so faz sentido continuar "Aguardando" enquanto o
  // evento ainda esta aberto, ja que a pessoa ainda pode responder. Ao
  // encerrar (aqui ou nascendo ja encerrado, via criarEventoDeTexto), quem
  // sobrou em "Aguardando" vira "Infracional" de vez na planilha. Rodar de
  // novo com o evento ja encerrado e inofensivo (nao sobra mais ninguem
  // "Aguardando" pra converter).
  if ((p.status || 'ativo') === 'encerrado') converterAguardandoParaInfracionalAoEncerrar(id);
  // O caminho de volta: evento ABERTO feito a mao nao tem "Infracional". O
  // seletor so oferece os 4 status, entao ali ela so pode ter vindo de um
  // encerramento - e reabrir tem que devolver quem nao respondeu pra
  // "Aguardando", senao a falta fica valendo num evento que ainda nem
  // aconteceu. Evento de convocacao colada (com texto original) fica de
  // fora: nele a falta veio do texto e e de verdade.
  else if (!textoOriginal) desfazerInfracionalAoReabrir(id);
  return { ok: true, id: id };
}

function desfazerInfracionalAoReabrir(eventoId) {
  var s = aba(ABA_PRESENCAS, CAB_PRESENCAS);
  var dados = linhas(s);
  for (var i = 0; i < dados.length; i++) {
    if (String(dados[i][0]) === String(eventoId) && String(dados[i][4]) === STATUS_ROTULO.infracional) {
      s.getRange(i + 2, 5).setValue(STATUS_ROTULO.aguardando);
      s.getRange(i + 2, 9).setValue(agora());
    }
  }
}

// A chamada chega como objeto pelo POST (corpo JSON) e como texto pela URL.
// Na planilha fica sempre o texto JSON.
function chamadaComoTexto(v) {
  if (v === null || v === '') return '';
  return typeof v === 'string' ? v : JSON.stringify(v);
}

function converterAguardandoParaInfracionalAoEncerrar(eventoId) {
  var s = aba(ABA_PRESENCAS, CAB_PRESENCAS);
  var dados = linhas(s);
  for (var i = 0; i < dados.length; i++) {
    if (String(dados[i][0]) === String(eventoId) && String(dados[i][4]) === STATUS_ROTULO.aguardando) {
      s.getRange(i + 2, 5).setValue(STATUS_ROTULO.infracional);
      s.getRange(i + 2, 9).setValue(agora());
    }
  }
}

// ---------- ENCERRAMENTO AUTOMATICO ----------

// Encerra sozinho todo evento cuja data ja passou. Quem chama e um gatilho
// de tempo, de madrugada (ver instalarGatilhoDeEncerramento) - nao o app.
//
// Por que aqui, e nao no navegador: a tela inicial e publica, sem PIN, entao
// "encerrar quando alguem abre o app" seria o navegador de qualquer visitante
// gravando na planilha. E o evento so encerraria quando alguem aparecesse -
// passando um fim de semana sem ninguem abrir, ele ficava aberto e quem nao
// respondeu seguia "Aguardando" sem virar falta.
//
// Encerrar aqui e a mesma coisa que apertar "Encerrar" no app: muda o status
// e converte quem sobrou em "Aguardando" para "Infracional" (a regra do
// clube - nao responder a convocacao e falta igual a falta sem
// justificativa). Reusa converterAguardandoParaInfracionalAoEncerrar de
// proposito, em vez de repetir a regra: regra escrita duas vezes vira duas
// regras diferentes no dia em que uma delas mudar.
//
// A virada e no dia SEGUINTE ao do evento: um evento de hoje fica aberto o
// dia inteiro, porque quem esta la ainda pode confirmar pelo celular. E
// exatamente quando o "e hoje" do mural de avisos deixa de ser verdade.
function encerrarEventosVencidos() {
  var r = encerrarVencidosComTrava();
  // Na mesma passada da madrugada: o Registro guarda so 90 dias.
  try { Logger.log('Registro: ' + limparRegistroAntigo() + ' linha(s) antiga(s) apagada(s)'); } catch (e) { Logger.log('Limpar registro falhou: ' + e); }
  // E o backup da semana (04/12/2026). fazerBackup nunca lanca, mas o try
  // fica: o encerramento ja foi feito e nada aqui pode desfaze-lo.
  try {
    var b = backupSePreciso();
    Logger.log(b.feito ? 'Backup: ' + b.nome : (b.ok ? 'Backup: ainda nao (ultimo em ' + b.ultimo + ')' : 'Backup falhou: ' + b.erro));
  } catch (e) { Logger.log('Backup falhou: ' + e); }
  // E o formulario oficial das Acoes Sociais, uma vez por dia (04/12/2026).
  try {
    var f = buscarFormularioSocialAutomatico();
    Logger.log(f.ok ? 'Formulario oficial: ' + detalheDaBuscaDoFormulario(f) : 'Formulario oficial falhou: ' + f.erro);
  } catch (e) { Logger.log('Formulario oficial falhou: ' + e); }
  return r;
}

function encerrarVencidosComTrava() {
  return comTrava(function () {
    var s = aba(ABA_EVENTOS, CAB_EVENTOS);
    var dados = linhas(s);
    var hoje = Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd');
    var encerrados = [];
    for (var i = 0; i < dados.length; i++) {
      var l = dados[i];
      if (!l[0]) continue;
      // Tudo que nao esta escrito "encerrado" conta como aberto - inclusive
      // linha antiga com a coluna Status em branco.
      if (String(l[6]) === 'encerrado') continue;
      // Data vazia fica de fora DE PROPOSITO. Na comparacao de texto '' e
      // anterior a qualquer data, entao sem esta guarda todo evento sem data
      // marcada seria encerrado ja na primeira madrugada - e encerrar
      // converte quem nao respondeu em falta infracional, que e o tipo de
      // estrago que so aparece quando alguem reclama do proprio percentual.
      // A coluna as vezes volta como Date e as vezes como texto, dependendo
      // de quem escreveu; formatarData resolve os dois casos.
      var data = formatarData(l[2]);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) continue;
      if (data >= hoje) continue;

      s.getRange(i + 2, 7).setValue('encerrado');
      converterAguardandoParaInfracionalAoEncerrar(String(l[0]));
      encerrados.push(data + '  ' + String(l[1]) + '  (' + String(l[0]) + ')');
    }
    // Vai pro log de "Execucoes", no painel do Apps Script. E o unico jeito
    // de saber depois o que a madrugada fez, ja que ninguem estava olhando.
    Logger.log(encerrados.length
      ? 'Encerrados ' + encerrados.length + ' evento(s):\n' + encerrados.join('\n')
      : 'Nenhum evento vencido para encerrar (hoje = ' + hoje + ').');
    return { ok: true, encerrados: encerrados.length, eventos: encerrados };
  });
}

// Liga o gatilho. Roda UMA VEZ - pelo menu da planilha ou pelo editor do
// Apps Script. Apaga os gatilhos anteriores da mesma funcao antes de criar,
// entao rodar de novo TROCA o gatilho em vez de acumular um segundo (dois
// gatilhos fariam o trabalho em duplicata e baguncariam o log).
//
// 1h da manha, no fuso da planilha: o dia do evento ja virou, e e a faixa
// mais vazia - nao concorre com ninguem confirmando presenca.
function instalarGatilhoDeEncerramento() {
  var apagados = 0;
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'encerrarEventosVencidos') {
      ScriptApp.deleteTrigger(t);
      apagados++;
    }
  });
  ScriptApp.newTrigger('encerrarEventosVencidos').timeBased().atHour(1).everyDays(1).create();
  return { ok: true, gatilhosApagados: apagados };
}

// As duas acima pelo menu da planilha, pra nao precisar abrir o editor do
// Apps Script so pra ligar o gatilho ou forcar uma passada.
function encerrarEventosVencidosManual() {
  var r = encerrarEventosVencidos();
  SpreadsheetApp.getUi().alert(r.encerrados
    ? 'Encerrados ' + r.encerrados + ' evento(s):\n\n' + r.eventos.join('\n')
    : 'Nenhum evento vencido para encerrar.');
}

function instalarGatilhoDeEncerramentoManual() {
  var r = instalarGatilhoDeEncerramento();
  SpreadsheetApp.getUi().alert('Encerramento automatico ligado.\n\n'
    + 'Roda todo dia, por volta de 1h da manha, e encerra os eventos cuja data ja passou.'
    + (r.gatilhosApagados ? '\n\n(O gatilho anterior foi substituido.)' : ''));
}

function removerEvento(id) {
  var ev = acharLinha(aba(ABA_EVENTOS, CAB_EVENTOS), function (l) { return String(l[0]) === String(id); });
  apagarLinhas(aba(ABA_EVENTOS, CAB_EVENTOS), function (l) { return String(l[0]) === String(id); });
  apagarLinhas(aba(ABA_PRESENCAS, CAB_PRESENCAS), function (l) { return String(l[0]) === String(id); });
  // Sem o evento, a doacao dele nao tem a que se referir: sairia no rank
  // como quilos de um evento que nao existe mais.
  apagarLinhas(aba(ABA_DOACOES, CAB_DOACOES), function (l) { return String(l[0]) === String(id); });
  apagarLinhas(aba(ABA_DOACOES_EXTERNAS, CAB_DOACOES_EXTERNAS), function (l) { return String(l[0]) === String(id); });
  // Os kg (e as doacoes de fora) que o evento tinha posto no estoque saem,
  // em linhas de correcao.
  if (ev) {
    registrarAlimentosDoEvento(categoriaDaLinha(ev.valores), String(id), String(ev.valores[1] || ''), '', true);
    registrarExternasDoEvento(categoriaDaLinha(ev.valores), String(id), String(ev.valores[1] || ''), '', true);
  }
  return { ok: true };
}

function listaDe(v) {
  if (Array.isArray(v)) return v.map(String);
  if (!v) return [];
  return String(v).split(',').filter(function (x) { return x; });
}

// Cada participante ganha uma linha em Presencas assim que entra no evento,
// para o organizador ver a lista completa antes de qualquer confirmacao.
function ajustarParticipantes(eventoId, nomeEvento, membroIds) {
  var s = aba(ABA_PRESENCAS, CAB_PRESENCAS);
  var atuais = {};
  linhas(s).forEach(function (l) {
    if (String(l[0]) === String(eventoId)) atuais[String(l[2])] = true;
  });

  // Uma escrita so para todos os participantes novos, em vez de uma
  // appendRow por pessoa. Com eventos regionais grandes (dezenas de
  // membros), gravar um por um era lento o bastante pra: (1) estourar o
  // tempo limite no navegador, e (2) deixar uma janela longa em que uma
  // leitura concorrente (ex.: apos aquele timeout, o app tenta recarregar
  // sozinho) pegava a planilha no meio da escrita e via uma lista parcial.
  var linhasNovas = [];
  membroIds.forEach(function (mid) {
    if (atuais[mid]) return;
    linhasNovas.push([eventoId, nomeEvento, mid, nomeDe(ABA_MEMBROS, CAB_MEMBROS, mid),
                       STATUS_ROTULO.aguardando, 'Nao', 'Nao', 'Nao', agora()]);
  });
  if (linhasNovas.length) {
    var proximaLinha = s.getLastRow() + 1;
    s.getRange(proximaLinha, 1, linhasNovas.length, linhasNovas[0].length).setValues(linhasNovas);
  }

  var mantidos = {};
  membroIds.forEach(function (m) { mantidos[m] = true; });
  apagarLinhas(s, function (l) {
    return String(l[0]) === String(eventoId) && !mantidos[String(l[2])];
  });
}

// Igual a ajustarParticipantes, mas usada pela importacao de convocacao
// colada (criarEventoDeTexto): cada participante ja entra com o status e as
// flags que o parser leu do texto, em vez de sempre "Aguardando". membros e
// uma lista de { id, status, direto, destacado, acompanhado }.
//
// Tambem e o caminho usado pra CORRIGIR uma convocacao ja enviada (colar de
// novo por cima do mesmo evento, ver acao "corrigir-convocacao" no
// index.html) - por isso, diferente de uma versao anterior desta funcao, um
// membro que ja tem linha aqui tem o status/flags regravados quando o texto
// colado de novo traz algo diferente, em vez de so ser ignorado (que deixaria
// a correcao sem efeito nenhum pra quem ja estava na lista original).
function ajustarParticipantesComStatus(eventoId, nomeEvento, membros) {
  var s = aba(ABA_PRESENCAS, CAB_PRESENCAS);
  var linhaPorMembro = {};
  linhas(s).forEach(function (l, i) {
    if (String(l[0]) === String(eventoId) && l[2]) linhaPorMembro[String(l[2])] = { indice: i + 2, valores: l };
  });

  var linhasNovas = [];
  membros.forEach(function (m) {
    var statusRotulo = STATUS_ROTULO[m.status] || STATUS_ROTULO.aguardando;
    var direto = simNao(ehVerdadeiro(m.direto));
    var destacado = simNao(ehVerdadeiro(m.destacado));
    var acompanhado = simNao(ehVerdadeiro(m.acompanhado));
    var existente = linhaPorMembro[m.id];
    if (!existente) {
      linhasNovas.push([eventoId, nomeEvento, m.id, nomeDe(ABA_MEMBROS, CAB_MEMBROS, m.id),
                         statusRotulo, direto, destacado, acompanhado, agora()]);
      return;
    }
    // So regrava se algo de fato mudou - uma correcao normalmente acerta
    // 1 ou 2 pessoas, nao a lista inteira, entao a maioria cai aqui sem
    // gerar escrita nenhuma.
    var v = existente.valores;
    var mudou = statusRotulo !== v[4] || direto !== v[5] || destacado !== v[6] || acompanhado !== v[7];
    if (mudou) {
      s.getRange(existente.indice, 1, 1, 9).setValues([[
        eventoId, nomeEvento, m.id, nomeDe(ABA_MEMBROS, CAB_MEMBROS, m.id),
        statusRotulo, direto, destacado, acompanhado, agora()
      ]]);
    }
  });
  if (linhasNovas.length) {
    var proximaLinha = s.getLastRow() + 1;
    s.getRange(proximaLinha, 1, linhasNovas.length, linhasNovas[0].length).setValues(linhasNovas);
  }

  var mantidos = {};
  membros.forEach(function (m) { mantidos[m.id] = true; });
  apagarLinhas(s, function (l) {
    return String(l[0]) === String(eventoId) && !mantidos[String(l[2])];
  });
}

// Acao unica usada pela tela "Relatorios" (colar convocacao): cria o evento
// e ja grava todas as presencas com o status lido do texto, numa unica
// trava/round-trip - se isso fosse feito como salvarEvento + N chamadas de
// presenca (uma por membro), uma falha de rede no meio deixaria o evento
// criado com so parte das presencas gravadas, sem meio de tentar de novo so
// o que faltou.
function criarEventoDeTexto(p) {
  if (!p.nome) throw new Error('Faltou o nome do evento');
  // Chega pelo doPost (corpo JSON de verdade, ver apiPost no index.html), nao
  // pela URL como as outras acoes - entao p.membros ja e um array, sem
  // precisar de parseOuVazio (que e para quando o dado vem como string).
  var membros = Array.isArray(p.membros) ? p.membros : parseOuVazio(p.membros, []);
  var eventoResp = salvarEvento({
    id: p.id, nome: p.nome, data: p.data, horario: p.horario,
    endereco: p.endereco, outros: p.outros, status: p.status, categoria: p.categoria, tipo: p.tipo,
    textoOriginal: p.textoOriginal
  });
  ajustarParticipantesComStatus(eventoResp.id, p.nome, membros);
  // salvarEvento ja tenta essa conversao, mas roda ANTES das linhas de
  // presenca existirem (evento novo) - se o evento nasce ja encerrado
  // (convocacao de algo que ja aconteceu) e o texto colado trouxe alguem
  // como "Aguardando" (raro - o parser ja usa Infracional como padrao pra
  // quem nao respondeu, ver statusDoResto), varre de novo agora que as
  // linhas existem.
  if ((p.status || 'ativo') === 'encerrado') converterAguardandoParaInfracionalAoEncerrar(eventoResp.id);
  return { ok: true, id: eventoResp.id };
}

// Cria varios eventos de uma vez, um por dia marcado na tela "Organizar" do
// Calendario (index.html) - chega por apiPost (corpo JSON de verdade),
// entao p.eventos ja e um array de { data, tipo } e p.membroIds ja e um
// array de ids, sem precisar de parseOuVazio. Todos os eventos criados
// aqui usam a mesma categoria e os mesmos convidados (a lista de membros
// elegiveis daquele escopo, calculada no index.html) - nascem sempre
// "ativo" (o calendario e pra marcar coisa futura, nao pra registrar
// presenca retroativa). O nome de cada evento e o proprio tipo (ex: "Pub"),
// ja que o texto colado so traz data+tipo, sem um nome proprio.
function criarEventosDeCalendario(p) {
  var eventos = Array.isArray(p.eventos) ? p.eventos : parseOuVazio(p.eventos, []);
  if (!eventos.length) throw new Error('Nenhum evento para criar');
  var categoria = String(p.categoria || 'barra');
  var membroIds = Array.isArray(p.membroIds) ? p.membroIds.map(String) : listaDe(p.membroIds);

  var criados = eventos.map(function (e) {
    var nome = String(e.tipo || 'Evento');
    var resp = salvarEvento({
      nome: nome, data: String(e.data || ''), categoria: categoria,
      tipo: String(e.tipo || ''), status: 'ativo'
    });
    ajustarParticipantes(resp.id, nome, membroIds);
    return { id: resp.id, data: e.data, tipo: e.tipo };
  });
  return { ok: true, criados: criados };
}

function renomearEmPresencas(coluna, id, nome) {
  var s = aba(ABA_PRESENCAS, CAB_PRESENCAS);
  var dados = linhas(s);
  for (var i = 0; i < dados.length; i++) {
    if (String(dados[i][coluna]) === String(id)) {
      s.getRange(i + 2, coluna + 2).setValue(nome);
    }
  }
}

// De tras para frente: apagar de cima muda o indice das linhas seguintes.
function apagarLinhas(s, teste) {
  var dados = linhas(s);
  for (var i = dados.length - 1; i >= 0; i--) {
    if (teste(dados[i])) s.deleteRow(i + 2);
  }
}

function novoId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ---------- DOACOES E CAIXINHA ----------
// As duas secoes do organizador de cada divisao (por enquanto so a Barra -
// ver DIVISOES_COM_DOACOES_E_CAIXINHA no js/nucleo/config.js). Aqui nao ha
// lista de divisoes liberadas: quem decide o que aparece e o app, e quem
// decide quem pode e o PIN, conferido contra a divisao dos dados.

// A guarda geral (ACOES_PROTEGIDAS) so conferiu o PIN contra a divisao em
// que a pessoa entrou. Esta confere contra a divisao dos dados - mesma ideia
// do salvarResponsavel. O PIN do Regional, chave-mestra, passa sempre.
function podeNaDivisao(divisao, pin) {
  if (ESCOPOS_VALIDOS.indexOf(divisao) === -1) throw new Error('Divisao desconhecida');
  return verificarPin(divisao, pin).valido;
}
var SEM_PERMISSAO_DIVISAO = { ok: false, erro: 'Sem permissao para os dados desta divisao' };

// Evento fora de toda conta de presenca (rank, % da divisao, Insights,
// relatorio individual): hoje so a reuniao do Social Regional com os
// sociais das divisoes (Painel Social, 13/11/2026). A marca fica no JSON da
// coluna Chamada (foraDoRank: true) - sem coluna nova. O resultado do
// proprio evento continua normal; o app faz a mesma conta (contaNoRank).
function eventoForaDoRank(l) {
  var t = String(l[11] || '');
  if (t.indexOf('foraDoRank') < 0) return false;
  try { return JSON.parse(t).foraDoRank === true; } catch (e) { return false; }
}

// A mesma regra de lerEventos: linha antiga, sem categoria, e da Barra.
function categoriaDaLinha(l) {
  var raw = String(l[8] || '');
  return (raw === '' || raw === 'divisao') ? 'barra' : raw;
}

// "2", "1,5" ou 2 -> numero com uma casa. Fora de 0 a 100, ou nao numero,
// vira 0 (= nao levou). 100 kg de uma vez e erro de digitacao, nao doacao.
function kgValido(v) {
  var n = Number(String(v === undefined || v === null ? '' : v).replace(',', '.'));
  if (!isFinite(n) || n <= 0 || n > 100) return 0;
  return Math.round(n * 10) / 10;
}

// Os eventos da divisao, cada um com quem foi convocado, quem confirmou e o
// que cada um levou. Os eventos vem com nome/data/tipo/status pra tela nao
// depender do que ja estava carregado; o rank e o cumprimento sao contados
// no app (js/dominio/doacoes.js), que e quem sabe o periodo escolhido.
// Uma leitura de cada aba - lerEventos() releria Presencas uma vez por evento.
function lerDoacoes(divisao, pin) {
  if (!podeNaDivisao(divisao, pin)) return SEM_PERMISSAO_DIVISAO;
  var eventos = linhas(aba(ABA_EVENTOS, CAB_EVENTOS))
    .filter(function (l) { return l[0] && categoriaDaLinha(l) === divisao; })
    .map(function (l) {
      return {
        id: String(l[0]), nome: String(l[1]), data: formatarData(l[2]),
        tipo: String(l[9] || ''), status: String(l[6] || 'ativo'),
        convocados: [], confirmados: [], doacoes: {}, externas: []
      };
    });
  var porId = {};
  eventos.forEach(function (e) { porId[e.id] = e; });

  linhas(aba(ABA_PRESENCAS, CAB_PRESENCAS)).forEach(function (l) {
    var e = porId[String(l[0])];
    if (!e || !l[2]) return;
    e.convocados.push(String(l[2]));
    if (statusParaChave(l[4]) === 'confirmado') e.confirmados.push(String(l[2]));
  });

  // O nome gravado na doacao, pra quem ja saiu do cadastro continuar com
  // nome no historico.
  var nomes = {};
  linhas(aba(ABA_DOACOES, CAB_DOACOES)).forEach(function (l) {
    var e = porId[String(l[0])];
    var kg = kgValido(l[5]);
    if (!e || !l[3] || !kg) return;
    e.doacoes[String(l[3])] = kg;
    nomes[String(l[3])] = String(l[4] || '');
  });
  linhas(aba(ABA_DOACOES_EXTERNAS, CAB_DOACOES_EXTERNAS)).forEach(function (l) {
    var e = porId[String(l[0])];
    if (!e || !String(l[3] || '').trim()) return;
    e.externas.push({ descricao: String(l[3]).trim(), medida: String(l[4] || 'un'), quantidade: Number(String(l[5]).replace(',', '.')) || 0 });
  });
  // O estoque vem junto: a secao inteira numa ida a planilha so.
  return { ok: true, eventos: eventos, nomes: nomes, estoque: dadosEstoqueDoacoes(divisao) };
}

// Toda divisao, e o Regional (desde 04/11/2026). Fica a funcao, e nao um
// 'true' solto, pra que deixar alguem de fora de novo seja uma linha so.
function temAlimentosDosEventos(divisao) { return !!divisao; }
function idAlimentos(divisao) { return 'alimentos-' + divisao; }

// Os itens da divisao: o dos alimentos primeiro, depois os
// cadastrados, na ordem em que entraram.
function itensEstoqueDoacoes(divisao) {
  var itens = [];
  if (temAlimentosDosEventos(divisao)) itens.push({ id: idAlimentos(divisao), nome: ITEM_ALIMENTOS, medida: 'kg', automatico: true });
  linhas(aba(ABA_ESTOQUE_DOACOES_ITENS, CAB_ESTOQUE_DOACOES_ITENS)).forEach(function (l) {
    if (!l[0] || String(l[1]) !== divisao || !String(l[2] || '').trim()) return;
    var medida = MEDIDAS_ESTOQUE.indexOf(String(l[3])) !== -1 ? String(l[3]) : 'un';
    itens.push({ id: String(l[0]), nome: String(l[2]).trim(), medida: medida });
  });
  return itens;
}

// Quanto uma linha do livro mexe no saldo: entrada soma, saida tira, a
// correcao ja vem com sinal. Anulada nao conta.
function sinalEstoqueDoacoes(l) {
  if (String(l[13] || '')) return 0;
  var q = Number(String(l[7]).replace(',', '.')) || 0;
  return String(l[3]) === 'saida' ? -q : q;
}
function umaCasaEstoque(n) { return Math.round(n * 10) / 10; }

// O estoque da divisao: os itens com o saldo de hoje e o livro inteiro,
// do mais recente pro mais antigo. O relatorio (periodo, graficos) e
// contado no app, que e quem sabe o periodo escolhido.
function dadosEstoqueDoacoes(divisao) {
  var itens = itensEstoqueDoacoes(divisao);
  var porId = {};
  itens.forEach(function (x) { x.saldo = 0; porId[x.id] = x; });
  var movimentos = [];
  linhas(aba(ABA_ESTOQUE_DOACOES_MOV, CAB_ESTOQUE_DOACOES_MOV)).forEach(function (l, i) {
    if (!l[0] || String(l[1]) !== divisao) return;
    var item = porId[String(l[4])];
    if (item) item.saldo = umaCasaEstoque(item.saldo + sinalEstoqueDoacoes(l));
    movimentos.push({
      id: String(l[0]), data: formatarData(l[2]), tipo: String(l[3]),
      itemId: String(l[4]), item: String(l[5] || ''), medida: String(l[6] || 'un'),
      quantidade: Number(String(l[7]).replace(',', '.')) || 0,
      origem: String(l[8] || ''), destino: String(l[9] || ''), descricao: String(l[10] || ''),
      eventoId: String(l[11] || ''), registradoEm: String(l[12] || ''), anulado: !!String(l[13] || ''),
      _ordem: i
    });
  });
  movimentos.sort(function (a, b) { return b.data.localeCompare(a.data) || b._ordem - a._ordem; });
  movimentos.forEach(function (m) { delete m._ordem; });
  return { itens: itens, movimentos: movimentos };
}

function gravarMovEstoqueDoacoes(valores) {
  var s = aba(ABA_ESTOQUE_DOACOES_MOV, CAB_ESTOQUE_DOACOES_MOV);
  var linha = s.getLastRow() + 1;
  // Texto em tudo (a data nao vira Date, descricao com "=" nao vira
  // formula) menos a quantidade, que fica numero pra quem quiser somar.
  s.getRange(linha, 1, 1, CAB_ESTOQUE_DOACOES_MOV.length).setNumberFormat('@');
  s.getRange(linha, 8).setNumberFormat('0.0');
  s.getRange(linha, 1, 1, CAB_ESTOQUE_DOACOES_MOV.length).setValues([valores]);
}

// Os alimentos de um evento no livro. Compara o que o evento tem salvo em
// Doacoes com o que o livro ja recebeu dele, e grava so a DIFERENCA:
// salvar de novo nao soma duas vezes; mais kg vira uma entrada (acrescimo);
// menos kg - ou o evento removido - vira uma linha de correcao, com sinal.
// A primeira entrada leva a data do evento (se ja passou); as seguintes, a
// de hoje, que e quando a correcao aconteceu.
function registrarAlimentosDoEvento(divisao, eventoId, nomeEvento, dataEvento, removido) {
  if (!temAlimentosDosEventos(divisao)) return;
  var registrado = 0;
  linhas(aba(ABA_ESTOQUE_DOACOES_MOV, CAB_ESTOQUE_DOACOES_MOV)).forEach(function (l) {
    if (String(l[1]) === divisao && String(l[11]) === String(eventoId) && String(l[4]) === idAlimentos(divisao)) registrado += sinalEstoqueDoacoes(l);
  });
  registrado = umaCasaEstoque(registrado);
  var atual = removido ? 0 : umaCasaEstoque(kgDoEvento(eventoId));
  var delta = umaCasaEstoque(atual - registrado);
  if (!delta) return;
  var hoje = Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd');
  var dataPrimeira = /^\d{4}-\d{2}-\d{2}$/.test(String(dataEvento || '')) && dataEvento < hoje ? dataEvento : hoje;
  var nome = nomeEvento || 'Evento';
  if (delta > 0) {
    gravarMovEstoqueDoacoes([novoId(), divisao, registrado > 0 ? hoje : dataPrimeira, 'entrada', idAlimentos(divisao), ITEM_ALIMENTOS, 'kg',
      delta, 'evento', '', registrado > 0 ? nome + ' (acréscimo)' : nome, String(eventoId), agora(), '']);
  } else {
    gravarMovEstoqueDoacoes([novoId(), divisao, hoje, 'correcao', idAlimentos(divisao), ITEM_ALIMENTOS, 'kg',
      delta, 'evento', '', (removido ? 'Evento removido · ' : 'Correção · ') + nome, String(eventoId), agora(), '']);
  }
}

// A quantidade valida pra medida, ou 0: un e par inteiros; kg com uma casa.
function quantidadeEstoqueDoacoes(v, medida) {
  var n = Number(String(v === undefined || v === null ? '' : v).replace(',', '.'));
  if (!isFinite(n) || n <= 0 || n > 100000) return 0;
  if (medida === 'kg') { var r = umaCasaEstoque(n); return Math.abs(r - n) > 1e-9 ? 0 : r; }
  return Math.floor(n) === n ? n : 0;
}

// Uma entrada (avulsa) ou uma saida, lancada a mao pela aba Estoque.
// Entrada: um item ja cadastrado (itemId) ou um novo (itemNome + medida -
// um nome que ja existe, sem diferenciar acento e maiuscula, e o mesmo
// item). Saida: um item com saldo, nunca mais do que ele tem, com o destino.
function movimentarEstoqueDoacoes(p) {
  var divisao = String(p.divisao || '');
  if (!podeNaDivisao(divisao, String(p.pin || ''))) return SEM_PERMISSAO_DIVISAO;
  var tipo = String(p.tipo || '');
  if (tipo !== 'entrada' && tipo !== 'saida') throw new Error('Tipo de movimentacao invalido');
  var hoje = Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd');
  var data = p.data ? dataISOValidaEstoqueAdm(p.data) : hoje;
  if (!data) throw new Error('Data invalida');
  if (data > hoje) throw new Error('A data nao pode ser no futuro');

  var itens = itensEstoqueDoacoes(divisao);
  var item = null;
  if (p.itemId) {
    item = itens.filter(function (x) { return x.id === String(p.itemId); })[0];
    if (!item) throw new Error('Item nao encontrado');
  } else if (tipo === 'entrada') {
    var nome = String(p.itemNome || '').trim().replace(/\s+/g, ' ').slice(0, 60);
    if (!nome) throw new Error('Escreva o nome do item');
    item = itemDoEstoquePeloNome(divisao, itens, nome, p.medida);
  } else {
    throw new Error('Escolha o item');
  }

  var q = quantidadeEstoqueDoacoes(p.quantidade, item.medida);
  if (!q) throw new Error(item.medida === 'kg' ? 'Quantidade invalida (kg, com ate uma casa decimal)' : 'Quantidade invalida (numero inteiro)');
  var descricao = String(p.descricao || '').trim().replace(/\s+/g, ' ').slice(0, 200);
  var destino = '';
  if (tipo === 'saida') {
    var saldo = dadosEstoqueDoacoes(divisao).itens.filter(function (x) { return x.id === item.id; })[0];
    if (!saldo || q > saldo.saldo + 1e-9) throw new Error('Quantidade maior que o saldo do item');
    destino = String(p.destino || '');
    if (DESTINOS_SAIDA_ESTOQUE.indexOf(destino) === -1) throw new Error('Escolha o destino da saida');
    if (destino === 'outro' && !descricao) throw new Error('Escreva para onde foi');
  }
  gravarMovEstoqueDoacoes([novoId(), divisao, data, tipo, item.id, item.nome, item.medida, q,
    tipo === 'entrada' ? 'avulsa' : '', destino, descricao, '', agora(), '']);
  return { ok: true, estoque: dadosEstoqueDoacoes(divisao) };
}

// Corrigir = anular: a linha fica no historico, marcada, e sai do saldo.
// O que entrou sozinho pelos eventos nao se anula aqui - corrige-se pelas
// doacoes do evento. Uma entrada que ja sustenta saidas nao pode ser
// anulada se o saldo do item ficaria negativo.
function anularEstoqueDoacoes(p) {
  var s = aba(ABA_ESTOQUE_DOACOES_MOV, CAB_ESTOQUE_DOACOES_MOV);
  var id = String(p.id || '');
  var achado = acharLinha(s, function (l) { return String(l[0]) === id; });
  if (!id || !achado) throw new Error('Lancamento nao encontrado');
  var l = achado.valores;
  var divisao = String(l[1]);
  if (!podeNaDivisao(divisao, String(p.pin || ''))) return SEM_PERMISSAO_DIVISAO;
  if (String(l[13] || '')) throw new Error('Este lancamento ja foi anulado');
  if (String(l[11] || '') || String(l[3]) === 'correcao') throw new Error('Lancamento automatico do evento: corrija pelas doacoes do evento');
  if (String(l[3]) === 'entrada') {
    var item = dadosEstoqueDoacoes(divisao).itens.filter(function (x) { return x.id === String(l[4]); })[0];
    if (item && item.saldo - sinalEstoqueDoacoes(l) < -1e-9) throw new Error('Esta entrada ja foi usada em saidas e nao pode ser anulada');
  }
  s.getRange(achado.indice, 14).setValue(agora());
  return { ok: true, estoque: dadosEstoqueDoacoes(divisao) };
}

// O item do estoque com esse nome (sem diferenciar acento e maiuscula), ou
// um novo, cadastrado agora com a medida dada. O dos alimentos dos eventos
// fica de fora: nele so entram os kg dos integrantes. `itens` e a lista ja
// lida (itensEstoqueDoacoes) - o item novo entra nela.
function itemDoEstoquePeloNome(divisao, itens, nome, medida) {
  var item = itens.filter(function (x) { return !x.automatico && chaveDoItem(x.nome) === chaveDoItem(nome); })[0];
  if (item) return item;
  item = { id: novoId(), nome: nome, medida: MEDIDAS_ESTOQUE.indexOf(String(medida)) !== -1 ? String(medida) : 'un' };
  var si = aba(ABA_ESTOQUE_DOACOES_ITENS, CAB_ESTOQUE_DOACOES_ITENS);
  var li = si.getLastRow() + 1;
  si.getRange(li, 1, 1, CAB_ESTOQUE_DOACOES_ITENS.length).setNumberFormat('@');
  si.getRange(li, 1, 1, CAB_ESTOQUE_DOACOES_ITENS.length).setValues([[item.id, divisao, item.nome, item.medida, agora()]]);
  itens.push(item);
  return item;
}

// As doacoes de fora de um evento no livro, item por item - a mesma regra
// dos alimentos (registrarAlimentosDoEvento): compara o que o evento tem
// salvo em DoacoesExternas com o que o livro ja recebeu dele naquele item e
// grava so a diferenca. Mais vira entrada; menos - ou a coisa tirada da
// lista, ou o evento removido - vira correcao, com sinal.
function registrarExternasDoEvento(divisao, eventoId, nomeEvento, dataEvento, removido) {
  var itens = itensEstoqueDoacoes(divisao);
  var porItem = {};
  var conta = function (item) {
    if (!porItem[item.id]) porItem[item.id] = { item: item, quero: 0, tenho: 0 };
    return porItem[item.id];
  };
  if (!removido) {
    linhas(aba(ABA_DOACOES_EXTERNAS, CAB_DOACOES_EXTERNAS)).forEach(function (l) {
      if (String(l[0]) !== String(eventoId) || !String(l[3] || '').trim()) return;
      var item = itemDoEstoquePeloNome(divisao, itens, String(l[3]).trim(), String(l[4]));
      conta(item).quero += Number(String(l[5]).replace(',', '.')) || 0;
    });
  }
  linhas(aba(ABA_ESTOQUE_DOACOES_MOV, CAB_ESTOQUE_DOACOES_MOV)).forEach(function (l) {
    if (String(l[1]) !== divisao || String(l[11]) !== String(eventoId) || String(l[4]) === idAlimentos(divisao)) return;
    conta({ id: String(l[4]), nome: String(l[5] || ''), medida: String(l[6] || 'un') }).tenho += sinalEstoqueDoacoes(l);
  });
  var hoje = Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd');
  var dataPrimeira = /^\d{4}-\d{2}-\d{2}$/.test(String(dataEvento || '')) && dataEvento < hoje ? dataEvento : hoje;
  var nome = 'De fora · ' + (nomeEvento || 'Evento');
  Object.keys(porItem).forEach(function (id) {
    var c = porItem[id];
    var tenho = umaCasaEstoque(c.tenho);
    var delta = umaCasaEstoque(c.quero - tenho);
    if (!delta) return;
    if (delta > 0) {
      gravarMovEstoqueDoacoes([novoId(), divisao, tenho > 0 ? hoje : dataPrimeira, 'entrada', c.item.id, c.item.nome, c.item.medida,
        delta, 'evento', '', tenho > 0 ? nome + ' (acréscimo)' : nome, String(eventoId), agora(), '']);
    } else {
      gravarMovEstoqueDoacoes([novoId(), divisao, hoje, 'correcao', c.item.id, c.item.nome, c.item.medida,
        delta, 'evento', '', (removido ? 'Evento removido · ' : 'Correção · ') + nome, String(eventoId), agora(), '']);
    }
  });
}

// O total de kg ja gravado pras doacoes de um evento.
function kgDoEvento(eventoId) {
  return linhas(aba(ABA_DOACOES, CAB_DOACOES)).reduce(function (soma, l) {
    return String(l[0]) === String(eventoId) ? soma + kgValido(l[5]) : soma;
  }, 0);
}

var MEDIDAS_ESTOQUE = ['un', 'par', 'kg'];

// "Cobertor" e "cobertôr " sao o mesmo item - a mesma regra do app.
function chaveDoItem(nome) {
  return String(nome).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

// ---------- CARTEIRINHA (os dados pessoais do integrante) ----------
// So o organizador le e grava, com o PIN conferido contra a divisao ATUAL
// do integrante (no cadastro) - a Barra nao ve o telefone de ninguem do
// Oeste. Nada daqui vai pra lista publica de membros.

// O integrante e a divisao dele, ou a recusa.
function integranteDaDivisao(membroId, pin) {
  var achado = acharLinha(aba(ABA_MEMBROS, CAB_MEMBROS), function (l) { return String(l[0]) === String(membroId); });
  if (!achado) throw new Error('Integrante nao encontrado');
  var divisao = CHAVE_POR_NOME_DIVISAO[String(achado.valores[3] || '')];
  if (!divisao || !podeNaDivisao(divisao, pin)) return { recusa: SEM_PERMISSAO_DIVISAO };
  return { linha: achado.valores, divisao: divisao };
}

function fichaDaLinha(l) {
  return {
    telefone: String(l[1] || ''), emergenciaNome: String(l[2] || ''), emergenciaParentesco: String(l[3] || ''),
    emergenciaTelefone: String(l[4] || ''), nascimento: formatarData(l[5]), tipoSanguineo: String(l[6] || ''),
    saude: String(l[7] || ''), foto: String(l[8] || ''),
    nomeCompleto: String(l[10] || ''), planoSaude: String(l[11] || '')
  };
}

function lerFichaMembro(p) {
  var mid = String(p.membroId || '');
  var dono = integranteDaDivisao(mid, String(p.pin || ''));
  if (dono.recusa) return dono.recusa;
  var achado = acharLinha(aba(ABA_FICHAS, CAB_FICHAS), function (l) { return String(l[0]) === mid; });
  return { ok: true, ficha: achado ? fichaDaLinha(achado.valores) : null };
}

// Varias carteirinhas numa chamada so (exportar varias, 30/10/2026): le
// Membros e MembrosFicha uma vez. O PIN tem de valer pra divisao de cada um
// - um so de fora recusa tudo. Quem nao existe mais fica de fora em
// silencio; quem nao tem ficha vem com {}.
function lerFichasVarias(p) {
  var ids = listaDe(p.membroIds);
  if (!ids.length) throw new Error('Nenhum integrante marcado');
  var pin = String(p.pin || '');
  var membros = {}, fichas = {}, saida = {};
  linhas(aba(ABA_MEMBROS, CAB_MEMBROS)).forEach(function (l) { membros[String(l[0])] = l; });
  linhas(aba(ABA_FICHAS, CAB_FICHAS)).forEach(function (l) { fichas[String(l[0])] = l; });
  for (var i = 0; i < ids.length; i++) {
    var l = membros[ids[i]];
    if (!l) continue;
    var divisao = CHAVE_POR_NOME_DIVISAO[String(l[3] || '')];
    if (!divisao || !podeNaDivisao(divisao, pin)) return SEM_PERMISSAO_DIVISAO;
    saida[ids[i]] = fichas[ids[i]] ? fichaDaLinha(fichas[ids[i]]) : {};
  }
  return { ok: true, fichas: saida };
}

// Telefone: so o que se escreve num telefone, sem letra nem formula.
function telefoneLimpo(v) { return String(v || '').replace(/[^0-9+()\- ]/g, '').trim().slice(0, 30); }

// Grava a carteirinha inteira. A foto so muda quando vem no pedido: '' tira,
// e sem o campo fica a que ja estava (editar o telefone nao reenvia a foto).
function salvarFichaMembro(p) {
  var mid = String(p.membroId || '');
  var dono = integranteDaDivisao(mid, String(p.pin || ''));
  if (dono.recusa) return dono.recusa;
  var nascimento = String(p.nascimento || '');
  if (nascimento) {
    if (!dataISOValidaEstoqueAdm(nascimento)) throw new Error('Data de nascimento invalida');
    if (nascimento > Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd') || nascimento < '1920-01-01') throw new Error('Data de nascimento invalida');
  }
  var tipo = String(p.tipoSanguineo || '');
  if (tipo && TIPOS_SANGUINEOS.indexOf(tipo) === -1) throw new Error('Tipo sanguineo invalido');
  var s = aba(ABA_FICHAS, CAB_FICHAS);
  var achado = acharLinha(s, function (l) { return String(l[0]) === mid; });
  var foto = achado ? String(achado.valores[8] || '') : '';
  if (p.foto !== undefined) {
    foto = String(p.foto || '');
    if (foto && (foto.indexOf('data:image/jpeg;base64,') !== 0 || foto.length > FOTO_MAX)) throw new Error('Foto invalida ou grande demais');
  }
  gravarLinhaComoTexto(s, achado ? achado.indice : s.getLastRow() + 1, [mid, telefoneLimpo(p.telefone),
    linhaCurta(p.emergenciaNome, 80), linhaCurta(p.emergenciaParentesco, 40), telefoneLimpo(p.emergenciaTelefone),
    nascimento, tipo, linhaCurta(p.saude, 300), foto, agora(),
    linhaCurta(p.nomeCompleto, 120), linhaCurta(p.planoSaude, 80)]);
  return { ok: true };
}

// Quem saiu (desligamento, transferencia pra fora da RJ4) ou foi removido
// nao deixa dado pessoal pra tras.
function apagarFicha(membroId) {
  var s = planilha().getSheetByName(ABA_FICHAS);
  if (s) apagarLinhas(s, function (l) { return String(l[0]) === String(membroId); });
  // A ficha de admissao guardada desde o Aprovado (25/11/2026) vai junto.
  var pret = planilha().getSheetByName(ABA_PRETENDENTES);
  if (pret) apagarLinhas(pret, function (l) { return String(l[COL_PRETENDENTE_MEMBRO] || '') === String(membroId); });
}

// Os aniversarios do mural: nome, divisao e nascimento dos integrantes da
// divisao (do Regional: de todas) que tem a data na carteirinha. So o
// necessario - nada de telefone nem foto. A janela (quantos dias antes) e
// decidida no app.
function lerAniversarios(divisao, pin) {
  if (!podeNaDivisao(divisao, pin)) return SEM_PERMISSAO_DIVISAO;
  var nascimento = {};
  linhas(aba(ABA_FICHAS, CAB_FICHAS)).forEach(function (l) {
    var d = formatarData(l[5]);
    if (l[0] && /^\d{4}-\d{2}-\d{2}$/.test(d)) nascimento[String(l[0])] = d;
  });
  var nomeDaDivisao = ESCOPOS_NOME[divisao];
  var lista = lerMembros()
    .filter(function (m) { return nascimento[m.id] && (divisao === 'regional' || m.divisao === nomeDaDivisao); })
    .map(function (m) { return { id: m.id, nome: m.nome, grau: m.grau, divisao: m.divisao, nascimento: nascimento[m.id] }; });
  return { ok: true, aniversarios: lista };
}

// ---------- ATUALIZAR CADASTRO (o link do irmao, 27/11/2026) ----------
// insanosrj4.github.io/Atualizar-cadastro: o irmao acha o proprio nome e
// completa a carteirinha dele, em vez do ADM pedir um por um e redigitar.
// Tres regras, porque o link circula e qualquer um toca em qualquer nome:
//   - ninguem LE nada: a lista diz so o nome e QUAIS campos faltam, nunca o
//     valor de um campo ja preenchido;
//   - so se grava campo VAZIO: o que ja esta la fica (corrigir e com o
//     organizador, no ✏️ Editar dados) - ninguem estraga uma carteirinha
//     pronta pelo link;
//   - o link tem liga/desliga (so o Regional, pelo app). Fechado, a lista
//     nao vem e nada grava.
// A data de ingresso mora em Membros (coluna Entrada), nao em MembrosFicha,
// e segue a mesma regra: so pra quem nao tem.
var PROP_CADASTRO_ABERTO = 'CADASTRO_LINK_ABERTO';
// Freio pra link em mao errada, somando todo mundo no dia. A RJ4 inteira
// cabe com folga (cada irmao manda uma vez, talvez duas).
var CADASTRO_POR_DIA = 400;
// Os campos que o link completa, na ordem do formulario, e a coluna de cada
// um em MembrosFicha (CAB_FICHAS). 'entrada' fica fora do mapa: e de Membros.
var CAMPOS_CADASTRO = ['nomeCompleto', 'telefone', 'nascimento', 'entrada', 'emergenciaNome', 'emergenciaParentesco',
  'emergenciaTelefone', 'tipoSanguineo', 'planoSaude', 'saude'];
var COL_FICHA_CADASTRO = { telefone: 1, emergenciaNome: 2, emergenciaParentesco: 3, emergenciaTelefone: 4,
  nascimento: 5, tipoSanguineo: 6, saude: 7, nomeCompleto: 10, planoSaude: 11 };
// O nome de cada campo no Registro (o valor nunca vai).
var ROTULO_CAMPO_CADASTRO = { nomeCompleto: 'nome completo', telefone: 'telefone', nascimento: 'nascimento',
  entrada: 'data de ingresso', emergenciaNome: 'contato de emergência', emergenciaParentesco: 'parentesco',
  emergenciaTelefone: 'tel. de emergência', tipoSanguineo: 'tipo sanguíneo', planoSaude: 'plano de saúde',
  saude: 'alergias e condições' };

function cadastroLinkAberto() {
  return PropertiesService.getScriptProperties().getProperty(PROP_CADASTRO_ABERTO) === 'sim';
}

function salvarCadastroLink(p) {
  var aberto = ehVerdadeiro(p.aberto);
  var props = PropertiesService.getScriptProperties();
  if (aberto) props.setProperty(PROP_CADASTRO_ABERTO, 'sim');
  else props.deleteProperty(PROP_CADASTRO_ABERTO);
  return { ok: true, aberto: aberto };
}

// Os campos vazios de um irmao: `m` e a linha dele em Membros, `f` a de
// MembrosFicha (ou nada, se a carteirinha nunca foi salva).
function faltaNoCadastro(m, f) {
  return CAMPOS_CADASTRO.filter(function (k) {
    if (k === 'entrada') return !formatarData(m[8]).trim();
    return !f || !formatarData(f[COL_FICHA_CADASTRO[k]]).trim();
  });
}

// A lista da pagina: quem e de uma divisao da RJ4, com o nome, grau, cargo,
// divisao e o que falta. Fechado, so diz que esta fechado.
function lerCadastroLink() {
  if (!cadastroLinkAberto()) return { ok: true, aberto: false };
  var fichas = {};
  linhas(aba(ABA_FICHAS, CAB_FICHAS)).forEach(function (l) { if (l[0]) fichas[String(l[0])] = l; });
  var membros = linhas(aba(ABA_MEMBROS, CAB_MEMBROS))
    .filter(function (l) { return l[0] && CHAVE_POR_NOME_DIVISAO[String(l[3] || '')]; })
    .map(function (l) {
      return { id: String(l[0]), nome: String(l[1] || ''), grau: String(l[2] || ''), cargo: String(l[5] || ''),
        divisao: String(l[3] || ''), afastado: estaAfastado(l), falta: faltaNoCadastro(l, fichas[String(l[0])]) };
    });
  return { ok: true, aberto: true, membros: membros };
}

// Confere o que veio do link. Devolve { campo: valor } so com o que veio
// preenchido e valido; um campo que veio errado recusa o envio inteiro (a
// pagina ja confere antes - aqui e pra quem monta o pedido a mao).
function camposDoCadastro(p) {
  var novos = {};
  var texto = function (k, max) { var v = linhaCurta(p[k], max); if (v) novos[k] = v; };
  texto('nomeCompleto', 120);
  texto('emergenciaNome', 80);
  texto('emergenciaParentesco', 40);
  var tel = telefoneDaFicha(p.telefone, 'Telefone', false);
  if (tel) novos.telefone = tel;
  var telEm = telefoneDaFicha(p.emergenciaTelefone, 'Telefone do contato', false);
  if (telEm) novos.emergenciaTelefone = telEm;
  var nascimento = String(p.nascimento || '').trim();
  if (nascimento) {
    if (!dataISOValidaEstoqueAdm(nascimento) || nascimento > Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd') || nascimento < '1920-01-01') {
      throw new Error('Data de nascimento invalida');
    }
    novos.nascimento = nascimento;
  }
  var entrada = validarDataDeIngresso(p.entrada);
  if (entrada) novos.entrada = entrada;
  var tipo = String(p.tipoSanguineo || '');
  if (tipo) {
    if (TIPOS_SANGUINEOS.indexOf(tipo) === -1) throw new Error('Tipo sanguineo invalido');
    novos.tipoSanguineo = tipo;
  }
  // Plano, alergia e condicao vem como na ficha do pretendente (Sim/Nao e o
  // "Qual?" no Sim) e viram os dois campos da carteirinha (saudeDaFicha).
  var simNao = function (k, rotulo) {
    var v = String(p[k] || '');
    if (v && ADMISSAO_SIM_NAO.indexOf(v) === -1) throw new Error('Escolha: ' + rotulo);
    if (v === 'Sim' && !linhaCurta(p[k + 'Qual'], 150)) throw new Error('Preencha: qual ' + rotulo.toLowerCase());
    return v;
  };
  var saude = saudeDaFicha({ convenio: simNao('convenio', 'Plano de saude'), convenioQual: p.convenioQual,
    alergia: simNao('alergia', 'Alergia'), alergiaQual: linhaCurta(p.alergiaQual, 150),
    condicao: simNao('condicao', 'Condicao'), condicaoQual: linhaCurta(p.condicaoQual, 150) });
  if (saude.plano) novos.planoSaude = saude.plano;
  if (saude.condicoes) novos.saude = saude.condicoes;
  return novos;
}

function completarCadastroPeloLink(p) {
  if (!cadastroLinkAberto()) throw new Error('O prazo pra atualizar o cadastro acabou. Fale com o ADM da sua divisao');
  // O campo-isca, como na ficha: robo preenche, gente nao ve. Finge que recebeu.
  if (String(p.site || '')) return { ok: true, gravados: [], falta: [] };
  var mid = String(p.membroId || '');
  var sm = aba(ABA_MEMBROS, CAB_MEMBROS);
  var membro = mid ? acharLinha(sm, function (l) { return String(l[0]) === mid; }) : null;
  if (!membro || !CHAVE_POR_NOME_DIVISAO[String(membro.valores[3] || '')]) {
    throw new Error('Integrante nao encontrado - abra o link de novo e procure seu nome');
  }
  var cache = CacheService.getScriptCache();
  var chave = 'cadastroLink-' + Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd');
  var n = Number(cache.get(chave) || 0);
  if (n >= CADASTRO_POR_DIA) throw new Error('Muitos envios hoje - tente de novo amanha ou fale com o ADM da sua divisao');
  var novos = camposDoCadastro(p);

  // A linha da carteirinha como esta (ou nova), toda em texto. So as
  // colunas vazias recebem o que veio; a foto e o resto ficam.
  var sf = aba(ABA_FICHAS, CAB_FICHAS);
  var achado = acharLinha(sf, function (l) { return String(l[0]) === mid; });
  var linha = [];
  for (var i = 0; i < CAB_FICHAS.length; i++) {
    var v = achado ? achado.valores[i] : '';
    linha.push(i === 5 ? formatarData(v) : String(v === undefined || v === null ? '' : v));
  }
  linha[0] = mid;
  var gravados = [];
  CAMPOS_CADASTRO.forEach(function (k) {
    if (!novos[k]) return;
    if (k === 'entrada') {
      if (formatarData(membro.valores[8]).trim()) return;
      gravarDataDeIngresso(sm, membro.indice, mid, novos.entrada);
      membro.valores[8] = novos.entrada;
      gravados.push(k);
      return;
    }
    var col = COL_FICHA_CADASTRO[k];
    if (String(linha[col]).trim()) return;
    linha[col] = novos[k];
    gravados.push(k);
  });
  if (gravados.some(function (k) { return k !== 'entrada'; })) {
    linha[9] = agora();
    gravarLinhaComoTexto(sf, achado ? achado.indice : sf.getLastRow() + 1, linha);
  }
  cache.put(chave, String(n + 1), 21600);
  return { ok: true, gravados: gravados, falta: faltaNoCadastro(membro.valores, linha) };
}

// ---------- FICHA DE ADMISSAO (o link do pretendente) ----------
// A unica gravacao sem PIN alem da presenca: o link circula, entao tudo e
// conferido aqui de novo, do jeito que o app confere (js/dominio/admissao.js
// - as listas abaixo estao escritas nos dois lados, mudou la, muda aqui).
// O pretendente so ENVIA: nao ha leitura publica da ficha, nem a dele.
var ADMISSAO_SIM_NAO = ['Sim', 'Nao'];
var ADMISSAO_TAMANHOS = ['P', 'M', 'G', 'GG', 'XG', 'XGG'];
var ADMISSAO_MATERIAIS = ['Jeans', 'Couro'];
var ADMISSAO_TAMANHOS_COLETE = ['P', 'M', 'G', 'GG', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8'];
var ADMISSAO_PAGAMENTOS = ['À vista', 'Parcelado'];
var ADMISSAO_PARCELAS_MAX = 10;
// A caixinha "Nao tenho" do telefone residencial (o "Nao tem" do complemento
// passa como texto comum). O mesmo texto de SEM_TELEFONE no app.
var ADMISSAO_SEM_TELEFONE = 'Não tenho';
// A CNH (30/11/2026): as categorias como vem impressas na carteira, e o texto
// da caixinha "Não tenho CNH" (marcada, a categoria fica vazia).
var ADMISSAO_CNH_CATEGORIAS = ['A', 'B', 'AB', 'C', 'D', 'E', 'AC', 'AD', 'AE'];
var ADMISSAO_SEM_CNH = 'Não tenho CNH';
var ADMISSAO_ORIGENS = ['Redes Sociais', 'Ação Social', 'Expansão', 'Evento', 'Indicado'];
var ADMISSAO_UFS = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB',
  'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'];
// Freio pra link que caiu em mao errada: passou disso no mesmo dia (somando
// todas as divisoes), recusa ate amanha. Um dia normal tem 1 ou 2 fichas.
var ADMISSAO_POR_DIA = 40;
// O tipo sanguineo da ficha e um dos da carteirinha (TIPOS_SANGUINEOS), sem
// "Nao sei": o integrante tem de informar (decisao do clube, 25/11/2026).

function soDigitos(v) { return String(v === undefined || v === null ? '' : v).replace(/\D/g, ''); }

// Os dois digitos verificadores. Sequencia repetida passa na conta, mas nao
// existe. A mesma conta de cpfValido em dominio/admissao.js.
function cpfValido(v) {
  var d = soDigitos(v);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  var digito = function (n) {
    var soma = 0;
    for (var i = 0; i < n; i++) soma += Number(d.charAt(i)) * (n + 1 - i);
    var resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return digito(9) === Number(d.charAt(9)) && digito(10) === Number(d.charAt(10));
}

function cpfFormatado(d) { return d.slice(0, 3) + '.' + d.slice(3, 6) + '.' + d.slice(6, 9) + '-' + d.slice(9); }

// O telefone e remontado so com os digitos: (21) 99999-9999. Nada do que a
// pessoa escreveu alem dos numeros chega na planilha.
function telefoneDaFicha(v, rotulo, obrigatorio) {
  var d = soDigitos(v);
  if (!d && !obrigatorio) return '';
  if (d.length !== 10 && d.length !== 11) throw new Error(rotulo + ': coloque o DDD e o numero');
  var corte = d.length === 11 ? 7 : 6;
  return '(' + d.slice(0, 2) + ') ' + d.slice(2, corte) + '-' + d.slice(corte);
}

function receberFichaAdmissao(p) {
  var divisao = String(p.divisao || '');
  if (ESCOPOS_VALIDOS.indexOf(divisao) === -1) throw new Error('Link sem divisao - peca o link certo ao ADM da sua divisao');
  // O campo-isca da pagina: gente nao ve, robo preenche. Finge que recebeu.
  if (String(p.site || '')) return { ok: true };
  var campos = camposDaFicha(p);
  var cpf = campos.cpf;

  var s = aba(ABA_PRETENDENTES, CAB_PRETENDENTES);
  var existentes = linhas(s);
  // O mesmo CPF duas vezes: recusa, em vez de trocar a ficha que ja esta la -
  // senao qualquer um com o link e o CPF de alguem sobrescreveria a ficha
  // dele. Corrigir e com o ADM.
  if (existentes.some(function (l) { return soDigitos(l[7]) === cpf; })) {
    throw new Error('Ja recebemos uma ficha com este CPF. Se precisa corrigir algo, fale com o ADM da sua divisao');
  }
  var diaDeHoje = agora().slice(0, 10);
  if (existentes.filter(function (l) { return String(l[3] || '').slice(0, 10) === diaDeHoje; }).length >= ADMISSAO_POR_DIA) {
    throw new Error('Muitas fichas hoje - tente de novo amanha ou fale com o ADM da sua divisao');
  }
  // Desde 25/11/2026 a ficha ja entra Em analise (o "Novo" saiu): a mesa
  // ja comeca a lancar no sistema do clube assim que ela chega.
  gravarLinhaComoTexto(s, s.getLastRow() + 1, [novoId(), divisao, SITUACAO_PRETENDENTE_ANALISE, agora(), ''].concat(campos.valores, [''], campos.saude, campos.cnh || ['', '']));
  // Quem recebe a ficha no WhatsApp (10/12/2026): so volta pra quem acabou
  // de mandar uma ficha que passou em tudo - quem so abre o link nao ve.
  var whatsapp = contatoFichaWhatsApp(divisao);
  return whatsapp ? { ok: true, whatsapp: whatsapp } : { ok: true };
}

// ---------- FICHA NO WHATSAPP (10/12/2026) ----------
// Pedido do Social Regional: o pretendente termina a ficha e ela ja vai pro
// WhatsApp do ADM da divisao do link, no mesmo texto do 📋 WhatsApp do card
// Pretendentes. Quem manda e o celular do pretendente (wa.me, aberto pela
// pagina da ficha): nenhum servico de fora, nada pago. Aqui so se guarda o
// nome e o telefone de quem recebe, um por divisao e um do Regional, que o
// card Pretendentes cadastra (o Regional mexe em todos; a divisao, no dela).

function contatoFichaWhatsApp(divisao) {
  var s = planilha().getSheetByName(ABA_FICHA_WHATSAPP);
  if (!s) return null;
  var achado = acharLinha(s, function (l) { return String(l[0]) === divisao; });
  if (!achado || soDigitos(achado.valores[2]).length < 10) return null;
  return { nome: String(achado.valores[1] || ''), telefone: String(achado.valores[2] || '') };
}

// O de uma divisao, ou os 7 no Regional: { barra: { nome, telefone }, ... }.
function lerFichaWhatsApp(p) {
  var divisao = String(p.divisao || '');
  if (!podeNaDivisao(divisao, String(p.pin || ''))) return SEM_PERMISSAO_DIVISAO;
  var contatos = {};
  (divisao === 'regional' ? ESCOPOS_VALIDOS : [divisao]).forEach(function (chave) {
    var c = contatoFichaWhatsApp(chave);
    if (c) contatos[chave] = c;
  });
  return { ok: true, contatos: contatos };
}

// Telefone vazio tira o numero (a ficha volta a chegar so no app).
function salvarFichaWhatsApp(p) {
  var divisao = String(p.divisao || '');
  if (!podeNaDivisao(divisao, String(p.pin || ''))) return SEM_PERMISSAO_DIVISAO;
  var s = aba(ABA_FICHA_WHATSAPP, CAB_FICHA_WHATSAPP);
  var achado = acharLinha(s, function (l) { return String(l[0]) === divisao; });
  if (!soDigitos(p.telefone)) {
    if (achado) s.deleteRow(achado.indice);
    return { ok: true, contato: null };
  }
  var nome = linhaCurta(p.nome, 60);
  if (!nome) throw new Error('Preencha: nome de quem recebe');
  var telefone = telefoneDaFicha(p.telefone, 'Telefone', true);
  gravarLinhaComoTexto(s, achado ? achado.indice : s.getLastRow() + 1, [divisao, nome, telefone, agora()]);
  return { ok: true, contato: { nome: nome, telefone: telefone } };
}

// Confere e arruma os campos de uma ficha - a mesma regra pra quem envia
// pelo link (receberFichaAdmissao) e pro ADM que corrige (editarPretendente,
// 25/11/2026). Devolve { cpf (so digitos), valores (as colunas de "Nome
// Colete" a "Quem Indicou"), saude (as 7 depois do ID Membro) }, ou lanca o
// primeiro problema.
function camposDaFicha(p) {
  var texto = function (chave, max, rotulo) {
    var v = linhaCurta(p[chave], max);
    if (rotulo && !v) throw new Error('Preencha: ' + rotulo);
    return v;
  };
  var escolha = function (chave, opcoes, rotulo) {
    var v = String(p[chave] || '');
    if (opcoes.indexOf(v) === -1) throw new Error('Escolha: ' + rotulo);
    return v;
  };
  var hoje = Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd');

  var cpf = soDigitos(p.cpf);
  if (!cpfValido(cpf)) throw new Error('CPF invalido');
  var nascimento = dataISOValidaEstoqueAdm(p.nascimento);
  if (!nascimento || nascimento > hoje || nascimento < '1920-01-01') throw new Error('Data de nascimento invalida');
  var cep = soDigitos(p.cep);
  if (cep.length !== 8) throw new Error('CEP invalido');
  var uf = String(p.uf || '').toUpperCase();
  if (ADMISSAO_UFS.indexOf(uf) === -1) throw new Error('UF invalida');
  var email = linhaCurta(p.email, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Error('E-mail invalido');
  var pagamento = escolha('pagamento', ADMISSAO_PAGAMENTOS, 'Forma de pagamento');
  var parcelas = '';
  if (pagamento === 'Parcelado') {
    var n = Number(p.parcelas);
    if (!(n >= 2 && n <= ADMISSAO_PARCELAS_MAX && Math.floor(n) === n)) throw new Error('Parcelas: de 2 a ' + ADMISSAO_PARCELAS_MAX + ' vezes');
    parcelas = String(n);
  }
  // Tudo o que estava no PDF e obrigatorio (decisao do clube, 14/11/2026).
  var coletePagamento = dataISOValidaEstoqueAdm(p.coletePagamento);
  if (!coletePagamento) throw new Error('Data de pagamento do colete invalida');
  var origem = escolha('origem', ADMISSAO_ORIGENS, 'Origem da admissao');
  var quemIndicou = origem === 'Indicado' ? texto('quemIndicou', 80, 'Quem te indicou (seu futuro padrinho)') : '';

  // Na ordem de CAB_PRETENDENTES, a partir de "Nome Colete".
  var valores = [
    texto('nomeColete', 60, 'Nome no colete'), texto('nomeCompleto', 120, 'Nome completo'),
    cpfFormatado(cpf), texto('rg', 20, 'RG'), nascimento, texto('profissao', 60, 'Profissao'),
    escolha('moto', ADMISSAO_SIM_NAO, 'Possui moto'), escolha('carro', ADMISSAO_SIM_NAO, 'Possui carro'),
    cep.slice(0, 5) + '-' + cep.slice(5), texto('endereco', 120, 'Endereco'), texto('numero', 10, 'Numero'),
    texto('complemento', 60, 'Complemento'), texto('bairro', 60, 'Bairro'), texto('cidade', 60, 'Cidade'), uf,
    telefoneDaFicha(p.celular, 'Celular', true), String(p.telResidencial || '') === ADMISSAO_SEM_TELEFONE ? ADMISSAO_SEM_TELEFONE
      : telefoneDaFicha(p.telResidencial, 'Telefone residencial', true), email,
    texto('emergenciaNome', 80, 'Contato de emergencia'), texto('emergenciaParentesco', 40, 'Grau de parentesco'),
    telefoneDaFicha(p.emergenciaTelefone, 'Telefone do contato de emergencia', true),
    escolha('camisa', ADMISSAO_TAMANHOS, 'Tamanho da camisa'),
    escolha('colete', ADMISSAO_TAMANHOS_COLETE, 'Tamanho do colete'), escolha('coleteMaterial', ADMISSAO_MATERIAIS, 'Material do colete'),
    pagamento, parcelas, coletePagamento, origem, quemIndicou
  ];

  // A saude (25/11/2026), na ordem das colunas depois do ID Membro. A
  // pagina da ficha que ainda nao conhece a parte 6 (aberta antes de o app
  // novo subir) manda sem nenhum desses campos: entra com eles em branco, em
  // vez de recusar a ficha de quem ja preencheu tudo.
  var saude = ['', '', '', '', '', '', ''];
  var temSaude = ADMISSAO_CHAVES_SAUDE.some(function (c) { return p[c] !== undefined && p[c] !== null && String(p[c]) !== ''; });
  if (temSaude) {
    var simNaoQual = function (chave, rotulo, max) {
      var resp = escolha(chave, ADMISSAO_SIM_NAO, rotulo);
      return [resp, resp === 'Sim' ? texto(chave + 'Qual', max, 'Qual ' + rotulo.toLowerCase()) : ''];
    };
    saude = [escolha('tipoSanguineo', TIPOS_SANGUINEOS, 'Tipo sanguineo')]
      .concat(simNaoQual('convenio', 'Convenio', 80), simNaoQual('alergia', 'Alergia', 150), simNaoQual('condicao', 'Condicao de saude', 150));
  }

  // A CNH (30/11/2026): o numero (texto livre) e a categoria, ou "Não tenho
  // CNH" e a categoria vazia. A pagina antiga (sem a CNH) nao manda o
  // numero: cnh fica null, e quem grava decide (ficha nova: em branco; o
  // Editar: mantem a que estava).
  var cnh = null;
  if (p.cnhNumero !== undefined && p.cnhNumero !== null && String(p.cnhNumero) !== '') {
    cnh = String(p.cnhNumero) === ADMISSAO_SEM_CNH ? [ADMISSAO_SEM_CNH, '']
      : [texto('cnhNumero', 20, 'Numero da CNH'), escolha('cnhCategoria', ADMISSAO_CNH_CATEGORIAS, 'Categoria da CNH')];
  }

  return { cpf: cpf, valores: valores, saude: saude, cnh: cnh };
}

// ---------- PRETENDENTES (o card do organizador) ----------
// Ler pede PIN (ACOES_PROTEGIDAS) e o PIN tem de valer pra divisao dos
// dados: cada divisao ve as fichas do link dela, e o Regional ve todas.

// As chaves dos campos da ficha, na ordem das colunas de CAB_PRETENDENTES a
// partir de "Nome Colete" - a mesma ordem de CAMPOS_FICHA no app.
var ADMISSAO_CHAVES = ['nomeColete', 'nomeCompleto', 'cpf', 'rg', 'nascimento', 'profissao', 'moto', 'carro',
  'cep', 'endereco', 'numero', 'complemento', 'bairro', 'cidade', 'uf', 'celular', 'telResidencial', 'email',
  'emergenciaNome', 'emergenciaParentesco', 'emergenciaTelefone', 'camisa', 'colete', 'coleteMaterial',
  'pagamento', 'parcelas', 'coletePagamento', 'origem', 'quemIndicou'];
// O caminho do pretendente: Novo (acabou de enviar) -> Em analise (esperando
// entrar no sistema do clube) -> Aprovado (virou irmao; ver aprovarPretendente).
// O Aprovado (25/11/2026) e o fim do caminho: cadastra o irmao e guarda a
// ficha. Ele nao se marca a mao - so pelo aprovarPretendente.
var SITUACAO_PRETENDENTE_ANALISE = 'Em análise';
var SITUACAO_PRETENDENTE_APROVADO = 'Aprovado';
// Desde 25/11/2026 sao so duas: a ficha ja entra Em analise. O 'Novo' das
// fichas antigas e lido como Em analise (pretendenteDaLinha), e o
// pretendenteSituacao fica so pra um app antigo aberto num celular.
var SITUACOES_PRETENDENTE = ['Em análise', 'Aprovado'];
var SITUACOES_PRETENDENTE_MANUAIS = ['Novo', 'Em análise'];
// A coluna 'ID Membro' (a ultima de CAB_PRETENDENTES), contando do zero.
var COL_PRETENDENTE_MEMBRO = 34;
// A saude (25/11/2026) vem depois do ID Membro, nesta ordem: ADMISSAO_CHAVES
// e as colunas 5 a 33, e estas as 35 a 41. No app, a parte 6 da ficha.
var ADMISSAO_CHAVES_SAUDE = ['tipoSanguineo', 'convenio', 'convenioQual', 'alergia', 'alergiaQual', 'condicao', 'condicaoQual'];
// A CNH (30/11/2026) vem depois da saude: colunas 42 e 43.
var ADMISSAO_CHAVES_CNH = ['cnhNumero', 'cnhCategoria'];
var COL_PRETENDENTE_CNH = COL_PRETENDENTE_MEMBRO + 1 + ADMISSAO_CHAVES_SAUDE.length;

function pretendenteDaLinha(l) {
  // O "Novo" das fichas de antes de 25/11/2026 e lido como Em analise.
  var situacao = String(l[2] || '') === SITUACAO_PRETENDENTE_APROVADO ? SITUACAO_PRETENDENTE_APROVADO : SITUACAO_PRETENDENTE_ANALISE;
  var p = { id: String(l[0]), divisao: String(l[1] || ''), situacao: situacao,
    enviadoEm: String(l[3] || ''), atualizadoEm: String(l[4] || ''), membroId: String(l[COL_PRETENDENTE_MEMBRO] || '') };
  ADMISSAO_CHAVES.forEach(function (chave, i) {
    var v = l[5 + i];
    p[chave] = (chave === 'nascimento' || chave === 'coletePagamento') ? formatarData(v) : String(v === undefined || v === null ? '' : v);
  });
  ADMISSAO_CHAVES_SAUDE.forEach(function (chave, i) {
    var v = l[COL_PRETENDENTE_MEMBRO + 1 + i];
    p[chave] = String(v === undefined || v === null ? '' : v);
  });
  ADMISSAO_CHAVES_CNH.forEach(function (chave, i) {
    var v = l[COL_PRETENDENTE_CNH + i];
    p[chave] = String(v === undefined || v === null ? '' : v);
  });
  return p;
}

function lerPretendentes(divisao, pin) {
  if (!podeNaDivisao(divisao, pin)) return SEM_PERMISSAO_DIVISAO;
  var s = planilha().getSheetByName(ABA_PRETENDENTES);
  var lista = s ? linhas(s).filter(function (l) { return l[0] && (divisao === 'regional' || String(l[1]) === divisao); }).map(pretendenteDaLinha) : [];
  return { ok: true, pretendentes: lista };
}

// Quantas fichas esperam (Em analise) em cada divisao - os cards da Mesa.
// So numeros: { barra: 2, oeste: 0, ... }.
function contarPretendentes() {
  var contagem = {};
  ESCOPOS_VALIDOS.forEach(function (chave) { contagem[chave] = 0; });
  var s = planilha().getSheetByName(ABA_PRETENDENTES);
  if (s) linhas(s).forEach(function (l) {
    var div = String(l[1] || '');
    if (l[0] && contagem.hasOwnProperty(div) && String(l[2]) !== SITUACAO_PRETENDENTE_APROVADO) contagem[div]++;
  });
  return { ok: true, contagem: contagem };
}

// Muda a situacao (Novo <-> Em analise). Vale a divisao da LINHA gravada:
// a Barra nao mexe na ficha de quem mandou pelo link do Oeste.
function mudarSituacaoPretendente(p) {
  var situacao = String(p.situacao || '');
  if (SITUACOES_PRETENDENTE_MANUAIS.indexOf(situacao) === -1) throw new Error('Situacao invalida');
  var s = aba(ABA_PRETENDENTES, CAB_PRETENDENTES);
  var achado = acharLinha(s, function (l) { return String(l[0]) === String(p.id || ''); });
  if (!achado) throw new Error('Ficha nao encontrada - pode ter sido apagada');
  if (!podeNaDivisao(String(achado.valores[1]), String(p.pin || ''))) return SEM_PERMISSAO_DIVISAO;
  if (String(achado.valores[2]) === SITUACAO_PRETENDENTE_APROVADO) throw new Error('Esta ficha ja foi aprovada - o irmao ja esta em Membros');
  gravarLinhaComoTexto(s, achado.indice, [achado.valores[0], achado.valores[1], situacao, String(achado.valores[3] || ''), agora()]);
  return { ok: true };
}

// Aprovado (25/11/2026): o pretendente vira irmao, numa ida so.
//   - Membros: nome = o nome no colete, grau X, a divisao do link, data de
//     ingresso hoje (salvarMembro, que ja anota a Entrada no livro). Ficha
//     vinda pelo link do Regional pede a divisao (p.destino): o Regional e
//     grau V, e o novo entra como X numa divisao.
//   - Carteirinha (MembrosFicha): nome completo, celular, nascimento e o
//     contato de emergencia, tirados da ficha.
//   - A ficha NAO e apagada (decisao do clube, 25/11/2026: o sistema oficial
//     usa esses dados): vira 'Aprovado', com o ID do irmao, e passa a ser
//     lida pela carteirinha dele (lerFichaCadastro).
// O PIN vale pra divisao do LINK (a da linha), como no resto do card.
// Cadastro novo nao entra nos eventos ja abertos - igual ao Cadastro.
function aprovarPretendente(p) {
  var s = aba(ABA_PRETENDENTES, CAB_PRETENDENTES);
  var achado = acharLinha(s, function (l) { return String(l[0]) === String(p.id || ''); });
  if (!achado) throw new Error('Ficha nao encontrada - pode ter sido apagada');
  var doLink = String(achado.valores[1] || '');
  if (!podeNaDivisao(doLink, String(p.pin || ''))) return SEM_PERMISSAO_DIVISAO;
  if (String(achado.valores[2]) === SITUACAO_PRETENDENTE_APROVADO) throw new Error('Esta ficha ja foi aprovada - o irmao ja esta em Membros');
  var destino = doLink;
  if (doLink === 'regional') {
    destino = String(p.destino || '');
    if (ESCOPOS_VALIDOS.indexOf(destino) === -1 || destino === 'regional') throw new Error('Escolha a divisao onde ele entra');
  }
  var f = pretendenteDaLinha(achado.valores);
  var nome = linhaCurta(f.nomeColete, 60);
  if (!nome) throw new Error('A ficha esta sem o nome no colete');
  var hoje = Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd');
  var r = salvarMembro({ nome: nome, grau: 'X', divisao: ESCOPOS_NOME[destino], funcoes: '', cargo: '', entrada: hoje });
  var mid = String(r.id);
  var nascimento = /^\d{4}-\d{2}-\d{2}$/.test(f.nascimento) ? f.nascimento : '';
  var saude = saudeDaFicha(f);
  var fichas = aba(ABA_FICHAS, CAB_FICHAS);
  gravarLinhaComoTexto(fichas, fichas.getLastRow() + 1, [mid, telefoneLimpo(f.celular),
    linhaCurta(f.emergenciaNome, 80), linhaCurta(f.emergenciaParentesco, 40), telefoneLimpo(f.emergenciaTelefone),
    nascimento, saude.tipo, saude.condicoes, '', agora(), linhaCurta(f.nomeCompleto, 120), saude.plano]);
  gravarLinhaComoTexto(s, achado.indice, [achado.valores[0], doLink, SITUACAO_PRETENDENTE_APROVADO, String(achado.valores[3] || ''), agora()]);
  s.getRange(achado.indice, COL_PRETENDENTE_MEMBRO + 1).setNumberFormat('@').setValue(mid);
  return { ok: true, membroId: mid, divisao: destino };
}

// A saude da ficha no formato da carteirinha, que tem um campo so pra
// alergias e condicoes. Ficha de antes da parte 6 (tudo em branco) deixa a
// carteirinha em branco tambem.
function saudeDaFicha(f) {
  var tipo = TIPOS_SANGUINEOS.indexOf(f.tipoSanguineo) !== -1 ? f.tipoSanguineo : '';
  var plano = f.convenio === 'Sim' ? linhaCurta(f.convenioQual, 80) : f.convenio === 'Nao' ? 'Não tem' : '';
  var partes = [];
  if (f.alergia === 'Sim') partes.push('Alergia: ' + f.alergiaQual);
  if (f.condicao === 'Sim') partes.push('Condição: ' + f.condicaoQual);
  var condicoes = partes.length ? partes.join(' · ') : (f.alergia === 'Nao' && f.condicao === 'Nao' ? 'Nenhuma' : '');
  return { tipo: tipo, plano: plano, condicoes: linhaCurta(condicoes, 300) };
}

// ✏️ Editar (25/11/2026): o ADM corrige a ficha quando o pretendente avisa
// que errou algo. Mesma conferencia de quem envia (camposDaFicha), com o PIN
// da divisao do LINK. Ficam como estavam: o ID, a divisao, a situacao, o
// "Enviado em" e o ID Membro. O CPF nao pode ser o de OUTRA ficha. Numa ficha
// ja aprovada, muda so a ficha guardada (o Ficha de cadastro) - o cadastro e
// a carteirinha do irmao se corrigem por la.
function editarPretendente(p) {
  var s = aba(ABA_PRETENDENTES, CAB_PRETENDENTES);
  var achado = acharLinha(s, function (l) { return String(l[0]) === String(p.id || ''); });
  if (!achado) throw new Error('Ficha nao encontrada - pode ter sido apagada');
  var v = achado.valores;
  if (!podeNaDivisao(String(v[1] || ''), String(p.pin || ''))) return SEM_PERMISSAO_DIVISAO;
  var campos = camposDaFicha(p);
  var outra = linhas(s).some(function (l, i) { return i + 2 !== achado.indice && soDigitos(l[7]) === campos.cpf; });
  if (outra) throw new Error('Ja existe outra ficha com este CPF');
  gravarLinhaComoTexto(s, achado.indice, [v[0], v[1], v[2], String(v[3] || ''), agora()]
    .concat(campos.valores, [String(v[COL_PRETENDENTE_MEMBRO] || '')], campos.saude,
      campos.cnh || [String(v[COL_PRETENDENTE_CNH] || ''), String(v[COL_PRETENDENTE_CNH + 1] || '')]));
  var novo = acharLinha(s, function (l) { return String(l[0]) === String(v[0]); });
  return { ok: true, pretendente: pretendenteDaLinha(novo.valores) };
}

// Desistiu: a ficha some inteira (CPF, RG, endereco...). A de quem ja foi
// aprovado nao sai por aqui: ela e do irmao, e sai com ele (apagarFicha).
function removerPretendente(p) {
  var s = aba(ABA_PRETENDENTES, CAB_PRETENDENTES);
  var achado = acharLinha(s, function (l) { return String(l[0]) === String(p.id || ''); });
  if (!achado) throw new Error('Ficha nao encontrada - pode ter sido apagada');
  if (!podeNaDivisao(String(achado.valores[1] || ''), String(p.pin || ''))) return SEM_PERMISSAO_DIVISAO;
  if (String(achado.valores[2]) === SITUACAO_PRETENDENTE_APROVADO) throw new Error('Esta ficha ja e de um irmao aprovado - ela fica na carteirinha dele');
  s.deleteRow(achado.indice);
  return { ok: true };
}

// A ficha de admissao de quem ja e irmao - o "Ficha de cadastro" da
// carteirinha. O PIN vale pra divisao ATUAL dele (como a carteirinha): se
// foi transferido, a divisao nova ve. Quem entrou antes da ficha nao tem.
function lerFichaCadastro(p) {
  var mid = String(p.membroId || '');
  var dono = integranteDaDivisao(mid, String(p.pin || ''));
  if (dono.recusa) return dono.recusa;
  var s = planilha().getSheetByName(ABA_PRETENDENTES);
  var achado = s ? acharLinha(s, function (l) { return mid && String(l[COL_PRETENDENTE_MEMBRO] || '') === mid; }) : null;
  return { ok: true, ficha: achado ? pretendenteDaLinha(achado.valores) : null };
}

// O Remover e pra cadastro feito errado - inclusive um Aprovado tocado sem
// querer. Ai a ficha nao some: volta pra Em analise, pronta pra aprovar de
// novo (ou pro Desistiu).
function devolverPretendente(mid) {
  var s = planilha().getSheetByName(ABA_PRETENDENTES);
  if (!s) return;
  var achado = acharLinha(s, function (l) { return String(l[COL_PRETENDENTE_MEMBRO] || '') === String(mid); });
  if (!achado) return;
  gravarLinhaComoTexto(s, achado.indice, [achado.valores[0], achado.valores[1], SITUACAO_PRETENDENTE_ANALISE, String(achado.valores[3] || ''), agora()]);
  s.getRange(achado.indice, COL_PRETENDENTE_MEMBRO + 1).setValue('');
}

// ---------- ACOES SOCIAIS (o planejador de cada divisao) ----------
// So planeja: nada daqui mexe em evento, presenca ou obrigatoriedade. Toda
// acao confere o PIN contra a divisao dos dados - ao corrigir ou apagar, a
// divisao da LINHA gravada, nao a que vem no pedido: a Barra nao mexe no
// planejamento do Oeste dizendo que ele e dela.

// Uma linha so, sem espaco sobrando, cortada no tamanho maximo.
function linhaCurta(v, max) { return String(v === undefined || v === null ? '' : v).trim().replace(/\s+/g, ' ').slice(0, max); }

// Texto como texto: o mes 'yyyy-mm' nao vira Date, o horario nao vira hora,
// e uma descricao que comece com "=" nao vira formula.
function gravarLinhaComoTexto(s, indice, valores) {
  var range = s.getRange(indice, 1, 1, valores.length);
  range.setNumberFormat('@');
  range.setValues([valores]);
}

// A linha de `id` na aba e a divisao dela - ou a recusa, se o PIN nao vale
// pra divisao gravada (ou se o pedido diz outra divisao).
function linhaDaDivisao(s, id, p) {
  var achado = acharLinha(s, function (l) { return String(l[0]) === String(id); });
  if (!achado) throw new Error('Nao encontrado');
  var divisao = String(achado.valores[1]);
  if ((p.divisao && String(p.divisao) !== divisao) || !podeNaDivisao(divisao, String(p.pin || ''))) return { recusa: SEM_PERMISSAO_DIVISAO };
  return { achado: achado, divisao: divisao };
}

function lerAcoesSociais(divisao, pin) {
  if (!podeNaDivisao(divisao, pin)) return SEM_PERMISSAO_DIVISAO;
  var ideias = linhas(aba(ABA_ACOES_SOCIAIS_IDEIAS, CAB_ACOES_SOCIAIS_IDEIAS))
    .filter(function (l) { return l[0] && String(l[1]) === divisao; })
    .map(function (l) {
      return { id: String(l[0]), emoji: String(l[2] || ''), nome: String(l[3] || ''), descricao: String(l[4] || ''), precisa: String(l[5] || '') };
    })
    .sort(function (a, b) { return a.nome.localeCompare(b.nome); });
  var agenda = linhas(aba(ABA_ACOES_SOCIAIS_AGENDA, CAB_ACOES_SOCIAIS_AGENDA))
    .map(function (l, i) {
      return {
        id: String(l[0]), divisao: String(l[1]), mes: formatarMes(l[2]), ideiaId: String(l[3] || ''),
        emoji: String(l[4] || ''), acao: String(l[5] || ''), data: formatarData(l[6]), horario: formatarHorario(l[7]),
        local: String(l[8] || ''), observacao: String(l[9] || ''),
        situacao: SITUACOES_ACAO_SOCIAL.indexOf(String(l[10])) !== -1 ? String(l[10]) : 'ideia',
        eventoId: String(l[11] || ''), _ordem: i
      };
    })
    .filter(function (a) { return a.id && a.divisao === divisao; })
    // Por mes; dentro do mes, por data (sem data por ultimo) e depois na
    // ordem em que foram marcadas.
    .sort(function (a, b) {
      return a.mes.localeCompare(b.mes) || (a.data || '9999').localeCompare(b.data || '9999') || a._ordem - b._ordem;
    });
  agenda.forEach(function (a) { delete a._ordem; delete a.divisao; });
  var textos = linhas(aba(ABA_ACOES_SOCIAIS_TEXTOS, CAB_ACOES_SOCIAIS_TEXTOS))
    .filter(function (l) { return l[0] && String(l[1]) === divisao; })
    .map(function (l) { return { id: String(l[0]), titulo: String(l[2] || ''), texto: String(l[3] || '') }; });
  return { ok: true, ideias: ideias, agenda: agenda, textos: textos };
}

// Uma ideia do banco: nova (sem id) ou corrigida (com id). Corrigir o nome
// ou o emoji atualiza tambem os meses que ja usam essa ideia.
function salvarIdeiaAcaoSocial(p) {
  var s = aba(ABA_ACOES_SOCIAIS_IDEIAS, CAB_ACOES_SOCIAIS_IDEIAS);
  var nome = linhaCurta(p.nome, 80);
  if (!nome) throw new Error('Escreva o nome da acao');
  var id = String(p.id || ''), divisao, indice;
  if (id) {
    var dona = linhaDaDivisao(s, id, p);
    if (dona.recusa) return dona.recusa;
    divisao = dona.divisao; indice = dona.achado.indice;
  } else {
    divisao = String(p.divisao || '');
    if (!podeNaDivisao(divisao, String(p.pin || ''))) return SEM_PERMISSAO_DIVISAO;
    id = novoId(); indice = s.getLastRow() + 1;
  }
  var emoji = linhaCurta(p.emoji, 16);
  gravarLinhaComoTexto(s, indice, [id, divisao, emoji, nome, linhaCurta(p.descricao, 300), linhaCurta(p.precisa, 300), agora()]);
  var sa = aba(ABA_ACOES_SOCIAIS_AGENDA, CAB_ACOES_SOCIAIS_AGENDA);
  linhas(sa).forEach(function (l, i) {
    if (String(l[3]) === id && String(l[1]) === divisao) sa.getRange(i + 2, 5, 1, 2).setValues([[emoji, nome]]);
  });
  return { ok: true, id: id };
}

// Uma acao na agenda: o mes ('yyyy-mm') e a ideia do banco (ou o nome
// escrito, pra uma acao que nao esta no banco), mais data, horario, local,
// observacao e a situacao. Com id, corrige aquela acao.
function salvarAgendaAcaoSocial(p) {
  var s = aba(ABA_ACOES_SOCIAIS_AGENDA, CAB_ACOES_SOCIAIS_AGENDA);
  var id = String(p.id || ''), divisao, indice, atual = null;
  if (id) {
    var dona = linhaDaDivisao(s, id, p);
    if (dona.recusa) return dona.recusa;
    divisao = dona.divisao; indice = dona.achado.indice; atual = dona.achado.valores;
  } else {
    divisao = String(p.divisao || '');
    if (!podeNaDivisao(divisao, String(p.pin || ''))) return SEM_PERMISSAO_DIVISAO;
    id = novoId(); indice = s.getLastRow() + 1;
  }
  var mes = String(p.mes || '');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) throw new Error('Mes invalido');

  var ideiaId = String(p.ideiaId || ''), emoji, acao;
  if (ideiaId) {
    var ideia = acharLinha(aba(ABA_ACOES_SOCIAIS_IDEIAS, CAB_ACOES_SOCIAIS_IDEIAS),
      function (l) { return String(l[0]) === ideiaId && String(l[1]) === divisao; });
    if (!ideia) throw new Error('Ideia nao encontrada');
    emoji = String(ideia.valores[2] || ''); acao = String(ideia.valores[3] || '');
  } else {
    acao = linhaCurta(p.acao, 80); emoji = linhaCurta(p.emoji, 16);
    if (!acao) throw new Error('Escolha a acao do mes');
  }

  var data = String(p.data || '');
  if (data) {
    if (!dataISOValidaEstoqueAdm(data)) throw new Error('Data invalida');
    if (data.slice(0, 7) !== mes) throw new Error('A data tem que ser no mes escolhido');
  }
  var horario = String(p.horario || '');
  if (horario && !/^([01]\d|2[0-3]):[0-5]\d$/.test(horario)) throw new Error('Horario invalido');
  var situacao = SITUACOES_ACAO_SOCIAL.indexOf(String(p.situacao)) !== -1 ? String(p.situacao) : 'ideia';
  // O evento criado pelo "Criar evento": so muda quando vem no pedido.
  var eventoId = p.eventoId !== undefined ? String(p.eventoId || '') : (atual ? String(atual[11] || '') : '');

  gravarLinhaComoTexto(s, indice, [id, divisao, mes, ideiaId, emoji, acao, data, horario,
    linhaCurta(p.local, 200), linhaCurta(p.observacao, 500), situacao, eventoId, agora()]);
  return { ok: true, id: id };
}

// Um texto pronto do Social. O texto guarda as quebras de linha (e a
// assinatura, que faz parte dele).
function salvarTextoAcaoSocial(p) {
  var s = aba(ABA_ACOES_SOCIAIS_TEXTOS, CAB_ACOES_SOCIAIS_TEXTOS);
  var titulo = linhaCurta(p.titulo, 60);
  var texto = String(p.texto === undefined || p.texto === null ? '' : p.texto).replace(/\r\n/g, '\n').trim().slice(0, 4000);
  if (!titulo) throw new Error('Escreva o titulo do texto');
  if (!texto) throw new Error('O texto esta vazio');
  var id = String(p.id || ''), divisao, indice;
  if (id) {
    var dona = linhaDaDivisao(s, id, p);
    if (dona.recusa) return dona.recusa;
    divisao = dona.divisao; indice = dona.achado.indice;
  } else {
    divisao = String(p.divisao || '');
    if (!podeNaDivisao(divisao, String(p.pin || ''))) return SEM_PERMISSAO_DIVISAO;
    id = novoId(); indice = s.getLastRow() + 1;
  }
  gravarLinhaComoTexto(s, indice, [id, divisao, titulo, texto, agora()]);
  return { ok: true, id: id };
}

// Carrega um planejamento inteiro de uma vez - o "Comecar com o rascunho"
// do app: ideias, a agenda (cada acao aponta pra ideia pelo NOME) e textos.
// So numa divisao com o planejador vazio: carregar duas vezes duplicaria
// tudo, e por cima do que ja existe misturaria os dois. Chega por POST.
function importarAcoesSociais(p) {
  var divisao = String(p.divisao || '');
  if (!podeNaDivisao(divisao, String(p.pin || ''))) return SEM_PERMISSAO_DIVISAO;
  var abas = [[ABA_ACOES_SOCIAIS_IDEIAS, CAB_ACOES_SOCIAIS_IDEIAS], [ABA_ACOES_SOCIAIS_AGENDA, CAB_ACOES_SOCIAIS_AGENDA],
    [ABA_ACOES_SOCIAIS_TEXTOS, CAB_ACOES_SOCIAIS_TEXTOS]];
  var temAlgo = abas.some(function (a) { return linhas(aba(a[0], a[1])).some(function (l) { return l[0] && String(l[1]) === divisao; }); });
  if (temAlgo) throw new Error('O planejador desta divisao ja tem dados - o rascunho so entra num planejador vazio');

  var ideias = Array.isArray(p.ideias) ? p.ideias : parseOuVazio(p.ideias, []);
  var agenda = Array.isArray(p.agenda) ? p.agenda : parseOuVazio(p.agenda, []);
  var textos = Array.isArray(p.textos) ? p.textos : parseOuVazio(p.textos, []);
  var momento = agora();
  var idPorNome = {};
  var linhasIdeias = [];
  ideias.forEach(function (i) {
    var nome = linhaCurta(i.nome, 80);
    if (!nome || idPorNome[nome]) return;
    idPorNome[nome] = novoId();
    linhasIdeias.push([idPorNome[nome], divisao, linhaCurta(i.emoji, 16), nome, linhaCurta(i.descricao, 300), linhaCurta(i.precisa, 300), momento]);
  });
  var emojiPorNome = {};
  linhasIdeias.forEach(function (l) { emojiPorNome[l[3]] = l[2]; });
  var linhasAgenda = [];
  agenda.forEach(function (a) {
    var mes = String(a.mes || '');
    var nome = linhaCurta(a.ideia, 80);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes) || !idPorNome[nome]) throw new Error('Agenda invalida: ' + mes + ' ' + nome);
    linhasAgenda.push([novoId(), divisao, mes, idPorNome[nome], emojiPorNome[nome], nome, '', '', '', '', 'ideia', '', momento]);
  });
  var linhasTextos = [];
  textos.forEach(function (t) {
    var titulo = linhaCurta(t.titulo, 60);
    var texto = String(t.texto || '').replace(/\r\n/g, '\n').trim().slice(0, 4000);
    if (titulo && texto) linhasTextos.push([novoId(), divisao, titulo, texto, momento]);
  });
  [[abas[0], linhasIdeias], [abas[1], linhasAgenda], [abas[2], linhasTextos]].forEach(function (par) {
    if (!par[1].length) return;
    var s = aba(par[0][0], par[0][1]);
    var range = s.getRange(s.getLastRow() + 1, 1, par[1].length, par[1][0].length);
    range.setNumberFormat('@');
    range.setValues(par[1]);
  });
  return lerAcoesSociais(divisao, String(p.pin || ''));
}

// Apagar uma ideia, uma acao da agenda ou um texto. Apagar a ideia nao
// apaga os meses que ja a usam: eles guardam o nome e o emoji.
function removerLinhaAcaoSocial(nomeAba, cabecalho, p) {
  var s = aba(nomeAba, cabecalho);
  var dona = linhaDaDivisao(s, String(p.id || ''), p);
  if (dona.recusa) return dona.recusa;
  s.deleteRow(dona.achado.indice);
  return { ok: true };
}

// ---------- ESTOQUE ADMINISTRATIVO DO REGIONAL ----------

function exigirRegionalEstoqueAdm(p) {
  // A guarda geral aceita o PIN Regional como chave-mestra em qualquer
  // escopo. Aqui o escopo tambem precisa ser Regional: o recurso nao existe
  // dentro das divisoes, mesmo quando quem entrou conhece a chave-mestra.
  if (String((p && p.escopo) || '') !== 'regional') {
    throw new Error('O Estoque ADM e exclusivo do Regional');
  }
}

function quantidadeEstoqueAdmValida(v) {
  var n = Number(v);
  return isFinite(n) && n > 0 && n <= 100000 && Math.floor(n) === n ? n : 0;
}

function dataISOValidaEstoqueAdm(v) {
  var t = String(v || '');
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (!m) return '';
  var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (d.getFullYear() !== Number(m[1]) || d.getMonth() !== Number(m[2]) - 1 || d.getDate() !== Number(m[3])) return '';
  return t;
}

// As pendencias vem junto (10/12/2026): a tela delas precisa do saldo, e o
// Estoque ADM mostra quanto de cada material ja esta reservado - uma ida so
// a planilha pras duas. `semPendencias` e pra conta interna do saldo.
function dadosEstoqueAdm(semPendencias) {
  var itens = linhas(aba(ABA_ESTOQUE_ADM_ITENS, CAB_ESTOQUE_ADM_ITENS))
    .filter(function (l) { return l[0] && String(l[1] || '').trim(); })
    .map(function (l) {
      var tipo = String(l[3] || '');
      return { id: String(l[0]), nome: String(l[1]).trim(), tipo: tipo.trim(), quantidade: 0 };
    });
  var porId = {};
  itens.forEach(function (x) { porId[x.id] = x; });

  var movimentos = linhas(aba(ABA_ESTOQUE_ADM_MOV, CAB_ESTOQUE_ADM_MOV))
    .filter(function (l) { return l[0] && l[3]; })
    .map(function (l, i) {
      var tipo = String(l[2] || '').toLowerCase() === 'saida' ? 'saida' : 'entrada';
      var quantidade = quantidadeEstoqueAdmValida(l[5]);
      var anuladoEm = String(l[11] || '');
      if (!anuladoEm && quantidade && porId[String(l[3])]) {
        porId[String(l[3])].quantidade += tipo === 'entrada' ? quantidade : -quantidade;
      }
      return {
        id: String(l[0]), data: formatarData(l[1]), tipo: tipo,
        materialId: String(l[3]), material: String(l[4] || ''), quantidade: quantidade,
        destinoTipo: String(l[6] || ''), destinoId: String(l[7] || ''),
        destinoNome: String(l[8] || ''), observacao: String(l[9] || ''),
        registradoEm: String(l[10] || ''), anulado: !!anuladoEm, anuladoEm: anuladoEm,
        _ordem: i
      };
    });
  itens.forEach(function (x) { if (x.quantidade < 0) x.quantidade = 0; });
  itens.sort(function (a, b) { return a.nome.localeCompare(b.nome); });
  movimentos.sort(function (a, b) {
    return b.data.localeCompare(a.data) || b._ordem - a._ordem;
  });
  movimentos.forEach(function (m) { delete m._ordem; });
  if (semPendencias) return { ok: true, itens: itens, movimentos: movimentos };
  return { ok: true, itens: itens, movimentos: movimentos, pendencias: lerPendenciasAdm(itens),
    kits: lerKitsPendenciasAdm(), sugestoes: lerSugestoesPendenciasAdm() };
}

function lerEstoqueAdm(p) {
  exigirRegionalEstoqueAdm(p);
  return dadosEstoqueAdm();
}

function materialEstoqueAdm(materialId, materialNome, materialTipo) {
  var s = aba(ABA_ESTOQUE_ADM_ITENS, CAB_ESTOQUE_ADM_ITENS);
  var cadastro = linhas(s);
  var id = String(materialId || '');
  if (id) {
    var existente = cadastro.filter(function (l) { return String(l[0]) === id; })[0];
    if (!existente) throw new Error('Material nao encontrado');
    return { id: id, nome: String(existente[1] || '').trim() };
  }

  var nome = String(materialNome || '').trim().replace(/\s+/g, ' ').slice(0, 60);
  if (!nome) throw new Error('Informe o nome do material');
  var chave = chaveDoItem(nome);
  var repetido = cadastro.filter(function (l) { return chaveDoItem(l[1]) === chave; })[0];
  if (repetido) return { id: String(repetido[0]), nome: String(repetido[1]).trim() };

  var tipo = tipoMaterialArrumado(materialTipo, cadastro);
  var novo = { id: novoId(), nome: nome };
  var linha = s.getLastRow() + 1;
  s.getRange(linha, 1, 1, CAB_ESTOQUE_ADM_ITENS.length).setNumberFormat('@');
  s.getRange(linha, 1, 1, CAB_ESTOQUE_ADM_ITENS.length).setValues([[novo.id, novo.nome, agora(), tipo]]);
  return novo;
}

function destinoEstoqueAdm(tipo, id) {
  tipo = String(tipo || '');
  id = String(id || '');
  if (tipo === 'divisao') {
    if (id === 'regional' || ESCOPOS_VALIDOS.indexOf(id) === -1) throw new Error('Escolha uma divisao valida');
    return { tipo: tipo, id: id, nome: ESCOPOS_NOME[id] };
  }
  if (tipo === 'membro') {
    var membro = lerMembros().filter(function (m) { return m.id === id; })[0];
    if (!membro) throw new Error('Escolha um integrante valido');
    return { tipo: tipo, id: id, nome: membro.nome };
  }
  throw new Error('Escolha o destino da saida');
}

function saldoMaterialEstoqueAdm(materialId) {
  var item = dadosEstoqueAdm(true).itens.filter(function (x) { return x.id === String(materialId); })[0];
  return item ? Number(item.quantidade) : 0;
}

function movimentarEstoqueAdm(p) {
  exigirRegionalEstoqueAdm(p);
  var tipo = String(p.tipo || '').toLowerCase();
  if (tipo !== 'entrada' && tipo !== 'saida') throw new Error('Tipo de movimentacao invalido');
  var quantidade = quantidadeEstoqueAdmValida(p.quantidade);
  if (!quantidade) throw new Error('Informe uma quantidade inteira entre 1 e 100000');
  var data = dataISOValidaEstoqueAdm(p.data);
  if (!data) throw new Error('Data invalida');
  var hoje = Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd');
  if (data > hoje) throw new Error('A data nao pode ser no futuro');

  var material = materialEstoqueAdm(p.materialId, tipo === 'entrada' ? p.materialNome : '', tipo === 'entrada' ? p.materialTipo : '');
  var destino = { tipo: '', id: '', nome: '' };
  if (tipo === 'saida') {
    if (saldoMaterialEstoqueAdm(material.id) < quantidade) throw new Error('Quantidade maior que o saldo disponivel');
    destino = destinoEstoqueAdm(p.destinoTipo, p.destinoId);
  }
  var observacao = String(p.observacao || '').trim().replace(/\s+/g, ' ').slice(0, 200);
  gravarMovimentoEstoqueAdm(data, tipo, material, quantidade, destino, observacao);
  return dadosEstoqueAdm();
}

// Uma linha no livro do Estoque ADM. Usada tambem pelas Pendencias (a
// entrega e a chegada lancam aqui, do mesmo jeito que o Movimentar).
function gravarMovimentoEstoqueAdm(data, tipo, material, quantidade, destino, observacao) {
  var valores = [novoId(), data, tipo, material.id, material.nome, quantidade,
    destino.tipo, destino.id, destino.nome, observacao, agora(), ''];
  var s = aba(ABA_ESTOQUE_ADM_MOV, CAB_ESTOQUE_ADM_MOV);
  var linha = s.getLastRow() + 1;
  s.getRange(linha, 1, 1, CAB_ESTOQUE_ADM_MOV.length).setNumberFormat('@');
  s.getRange(linha, 6).setNumberFormat('0');
  s.getRange(linha, 1, 1, CAB_ESTOQUE_ADM_MOV.length).setValues([valores]);
}

// O tipo de um material ja cadastrado: a resposta do "Onde colocar?", a
// troca feita tocando na linha ou um tipo novo criado ali. So muda a coluna Tipo; o nome e o livro de
// movimentacoes ficam como estao.
function tipoMaterialEstoqueAdm(p) {
  exigirRegionalEstoqueAdm(p);
  var s = aba(ABA_ESTOQUE_ADM_ITENS, CAB_ESTOQUE_ADM_ITENS);
  var tipo = tipoMaterialArrumado(p.tipo, linhas(s));
  if (!tipo) throw new Error('Escolha o tipo do material');
  var id = String(p.id || '');
  var achado = acharLinha(s, function (l) { return String(l[0]) === id; });
  if (!id || !achado) throw new Error('Material nao encontrado');
  s.getRange(achado.indice, 4).setNumberFormat('@').setValue(tipo);
  return dadosEstoqueAdm();
}

// Excluir de vez (17/11/2026, decisao do clube): so um lancamento JA
// anulado, que ja nao conta no saldo - entao o saldo nao muda. Tira a
// poluicao da tela; o Registro guarda que foi excluido e o que era.
function excluirMovimentoEstoqueAdm(p) {
  exigirRegionalEstoqueAdm(p);
  var id = String(p.id || '');
  var s = aba(ABA_ESTOQUE_ADM_MOV, CAB_ESTOQUE_ADM_MOV);
  var achado = acharLinha(s, function (l) { return String(l[0]) === id; });
  if (!id || !achado) throw new Error('Lancamento nao encontrado');
  if (!String(achado.valores[11] || '')) throw new Error('So lancamento anulado pode ser excluido. Anule primeiro');
  s.deleteRow(achado.indice);
  return dadosEstoqueAdm();
}

// Remover um material de vez (10/12/2026, pedido do clube): o X dos zerados,
// como o colete de quem saiu e nao volta. So com saldo zero e sem pendencia
// aberta ligada a ele. Apaga so a linha do cadastro: os lancamentos ficam no
// livro com o nome gravado neles, entao o historico e os relatorios nao mudam.
function removerMaterialEstoqueAdm(p) {
  exigirRegionalEstoqueAdm(p);
  var id = String(p.id || '');
  var s = aba(ABA_ESTOQUE_ADM_ITENS, CAB_ESTOQUE_ADM_ITENS);
  var achado = id ? acharLinha(s, function (l) { return String(l[0]) === id; }) : null;
  if (!achado) throw new Error('Material nao encontrado');
  var dados = dadosEstoqueAdm();
  var item = dados.itens.filter(function (x) { return x.id === id; })[0];
  if (item && Number(item.quantidade) > 0) throw new Error('So material zerado pode ser removido');
  var presa = dados.pendencias.filter(function (x) {
    return x.situacao !== 'resolvida' && x.materialId === id;
  })[0];
  if (presa) throw new Error('Este material tem pendencia aberta. Resolva ou exclua a pendencia antes');
  s.deleteRow(achado.indice);
  return dadosEstoqueAdm();
}

function anularMovimentoEstoqueAdm(p) {
  exigirRegionalEstoqueAdm(p);
  var id = String(p.id || '');
  var s = aba(ABA_ESTOQUE_ADM_MOV, CAB_ESTOQUE_ADM_MOV);
  var achado = acharLinha(s, function (l) { return String(l[0]) === id; });
  if (!id || !achado) throw new Error('Lancamento nao encontrado');
  if (String(achado.valores[11] || '')) throw new Error('Este lancamento ja foi anulado');

  // Uma entrada so pode ser anulada se as saidas posteriores continuarem
  // cobertas pelas demais entradas. Assim o historico nunca produz saldo
  // negativo depois de uma correcao.
  if (String(achado.valores[2]).toLowerCase() === 'entrada') {
    var materialId = String(achado.valores[3]);
    var saldoDepois = saldoMaterialEstoqueAdm(materialId) - quantidadeEstoqueAdmValida(achado.valores[5]);
    if (saldoDepois < 0) throw new Error('Esta entrada ja cobre materiais retirados e nao pode ser anulada');
  }
  s.getRange(achado.indice, 12).setValue(agora());
  return dadosEstoqueAdm();
}

// ---------- PENDENCIAS DO ADM REGIONAL ----------
// Ver CAB_PENDENCIAS_ADM e PLANO-PENDENCIAS-ADM.md. Exclusivas do Regional,
// como o Estoque ADM (a mesma guarda, exigirRegionalEstoqueAdm). Chegam ao
// app junto com o estoque (dadosEstoqueAdm), e toda gravacao devolve os dois.
//
// O aviso de estoque (tem / parte / nao tem) NAO e gravado: o app calcula
// pelo saldo de hoje (js/dominio/pendencias-adm.js). Aqui so as regras que
// protegem a planilha: a entrega nunca passa do saldo nem do que falta, e o
// lote e tudo ou nada.

var SITUACOES_PENDENCIA_ADM = ['aberta', 'encomendado', 'resolvida'];
var ACOES_SITUACAO_PENDENCIA_ADM = ['encomendar', 'desencomendar', 'concluir', 'entregueFora', 'reabrir'];

function hojePendenciasAdm() { return Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd'); }

// Texto livre arrumado: uma linha, cortado, e sem comeco de formula.
function textoPendenciaAdm(v, max) { return linhaCurta(v, max).replace(/^[=+\-@\s]+/, ''); }

var TIPOS_PENDENCIA_ADM = ['entrega', 'devolucao', 'tarefa'];

function pendenciaAdmDaLinha(l) {
  var tipo = TIPOS_PENDENCIA_ADM.indexOf(String(l[1])) !== -1 ? String(l[1]) : 'entrega';
  var situacao = SITUACOES_PENDENCIA_ADM.indexOf(String(l[2])) !== -1 ? String(l[2]) : 'aberta';
  if (tipo !== 'entrega' && situacao === 'encomendado') situacao = 'aberta';
  var entregue = Number(l[6]);
  return {
    id: String(l[0]), tipo: tipo, situacao: situacao,
    materialId: String(l[3] || ''), material: String(l[4] || ''),
    quantidade: tipo !== 'tarefa' ? (quantidadeEstoqueAdmValida(l[5]) || 1) : 0,
    entregue: tipo === 'entrega' && isFinite(entregue) && entregue > 0 ? Math.floor(entregue) : 0,
    destinoTipo: String(l[7] || ''), destinoId: String(l[8] || ''), destinoNome: String(l[9] || ''),
    prazo: dataISOValidaEstoqueAdm(formatarData(l[10])), observacao: String(l[11] || ''),
    criadaEm: String(l[12] || ''), encomendadoEm: formatarData(l[13]), resolvidaEm: formatarData(l[14]),
    como: String(l[15] || '')
  };
}

function linhaDaPendenciaAdm(p, operacao) {
  var entrega = p.tipo === 'entrega';
  return [p.id, p.tipo, p.situacao, p.materialId || '', p.material || '', p.tipo !== 'tarefa' ? String(p.quantidade) : '',
    entrega ? String(p.entregue || 0) : '', p.destinoTipo || '', p.destinoId || '', p.destinoNome || '',
    p.prazo || '', p.observacao || '', p.criadaEm || '', p.encomendadoEm || '', p.resolvidaEm || '',
    p.como || '', operacao || ''];
}

// A entrega digitada antes de o material existir (ID Material vazio) ganha
// o id do material com o mesmo nome, se ele ja estiver no estoque.
function lerPendenciasAdm(itens) {
  var porNome = {};
  (itens || []).forEach(function (x) { porNome[chaveDoItem(x.nome)] = x.id; });
  return linhas(aba(ABA_PENDENCIAS_ADM, CAB_PENDENCIAS_ADM))
    .filter(function (l) { return l[0]; })
    .map(function (l) {
      var p = pendenciaAdmDaLinha(l);
      if (p.tipo !== 'tarefa' && !p.materialId) p.materialId = porNome[chaveDoItem(p.material)] || '';
      return p;
    });
}

function acharPendenciaAdm(s, id) {
  var achado = acharLinha(s, function (l) { return String(l[0]) === String(id); });
  if (!achado) return null;
  return { indice: achado.indice, p: pendenciaAdmDaLinha(achado.valores), operacao: String(achado.valores[16] || '') };
}

function gravarPendenciaAdm(s, indice, p, operacao) {
  gravarLinhaComoTexto(s, indice, linhaDaPendenciaAdm(p, operacao));
}

// "Colete (Costa)": como a pendencia aparece num erro.
function rotuloPendenciaAdm(p) { return p.material + (p.destinoNome ? ' (' + p.destinoNome + ')' : ''); }

// O material escolhido (um do estoque) ou digitado. Digitado com o nome de
// um que ja existe vira ele; senao fica so o nome - o material so nasce no
// estoque quando chega (chegouPendenciaAdm) ou entra pelo Movimentar.
function materialDaPendenciaAdm(materialId, materialNome) {
  var cadastro = linhas(aba(ABA_ESTOQUE_ADM_ITENS, CAB_ESTOQUE_ADM_ITENS));
  var id = String(materialId || '');
  if (id) {
    var existente = cadastro.filter(function (l) { return String(l[0]) === id; })[0];
    if (!existente) throw new Error('Material nao encontrado');
    return { id: id, nome: String(existente[1] || '').trim() };
  }
  var nome = textoPendenciaAdm(materialNome, 60);
  if (!nome) throw new Error('Escolha o material ou escreva o nome');
  var igual = cadastro.filter(function (l) { return String(l[1] || '').trim() && chaveDoItem(l[1]) === chaveDoItem(nome); })[0];
  return igual ? { id: String(igual[0]), nome: String(igual[1]).trim() } : { id: '', nome: nome };
}

// A entrega sempre tem pra quem (como a saida do estoque); a tarefa pode
// nao ter.
function destinoPendenciaAdm(tipo, destinoTipo, destinoId) {
  if (tipo === 'tarefa' && !String(destinoTipo || '')) return { tipo: '', id: '', nome: '' };
  return destinoEstoqueAdm(destinoTipo, destinoId);
}

function salvarPendenciaAdm(p) {
  exigirRegionalEstoqueAdm(p);
  var s = aba(ABA_PENDENCIAS_ADM, CAB_PENDENCIAS_ADM);
  var id = String(p.id || '');
  var achada = id ? acharPendenciaAdm(s, id) : null;
  if (id && !achada) throw new Error('Pendencia nao encontrada');
  if (achada && achada.p.situacao === 'resolvida') throw new Error('Esta pendencia ja foi resolvida. Reabra antes de editar');
  var tipo = achada ? achada.p.tipo : (TIPOS_PENDENCIA_ADM.indexOf(String(p.tipo || '')) !== -1 ? String(p.tipo) : 'entrega');
  var prazo = '';
  if (String(p.prazo || '')) {
    prazo = dataISOValidaEstoqueAdm(p.prazo);
    if (!prazo) throw new Error('Prazo invalido');
  }
  var pend = achada ? achada.p : {
    id: novoId(), tipo: tipo, situacao: 'aberta', entregue: 0,
    criadaEm: Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd HH:mm:ss'),
    encomendadoEm: '', resolvidaEm: '', como: ''
  };
  if (tipo !== 'tarefa') {
    var quantidade = quantidadeEstoqueAdmValida(p.quantidade);
    if (!quantidade) throw new Error('Informe uma quantidade inteira entre 1 e 100000');
    if (quantidade <= (pend.entregue || 0)) throw new Error('Ja foram entregues ' + pend.entregue + '. A quantidade tem de ser maior que isso');
    var material = materialDaPendenciaAdm(p.materialId, p.materialNome);
    pend.materialId = material.id;
    pend.material = material.nome;
    pend.quantidade = quantidade;
  } else {
    var texto = textoPendenciaAdm(p.materialNome, 120);
    if (!texto) throw new Error('Escreva a tarefa');
    pend.materialId = '';
    pend.material = texto;
    pend.quantidade = 0;
  }
  // Editar sem mexer no "pra quem" mantem o gravado: a devolucao e de quem
  // ja saiu do cadastro, e nao passaria na conferencia.
  var mesmoDestino = achada && String(p.destinoTipo || '') === achada.p.destinoTipo && String(p.destinoId || '') === achada.p.destinoId;
  var destino = mesmoDestino
    ? { tipo: achada.p.destinoTipo, id: achada.p.destinoId, nome: achada.p.destinoNome }
    : destinoPendenciaAdm(tipo, p.destinoTipo, p.destinoId);
  pend.destinoTipo = destino.tipo;
  pend.destinoId = destino.id;
  pend.destinoNome = destino.nome;
  pend.prazo = prazo;
  pend.observacao = textoPendenciaAdm(p.observacao, 200);
  gravarPendenciaAdm(s, achada ? achada.indice : s.getLastRow() + 1, pend, achada ? achada.operacao : '');
  return dadosEstoqueAdm();
}

// Encomendar, voltar pra "falta", concluir a tarefa, entregue fora do
// estoque e reabrir - uma ou varias de uma vez (o "marcar tudo como
// encomendado"). Confere todas antes de gravar a primeira: tudo ou nada.
function situacaoPendenciaAdm(p) {
  exigirRegionalEstoqueAdm(p);
  var acao = String(p.acao || '');
  if (ACOES_SITUACAO_PENDENCIA_ADM.indexOf(acao) === -1) throw new Error('Acao invalida');
  var ids = listaDe(p.ids);
  if (!ids.length) throw new Error('Escolha a pendencia');
  var s = aba(ABA_PENDENCIAS_ADM, CAB_PENDENCIAS_ADM);
  var alvos = ids.map(function (id) {
    var a = acharPendenciaAdm(s, id);
    if (!a) throw new Error('Pendencia nao encontrada');
    return a;
  });
  alvos.forEach(function (a) {
    var x = a.p;
    var nome = rotuloPendenciaAdm(x);
    if (acao === 'reabrir') {
      if (x.situacao !== 'resolvida') throw new Error(nome + ' nao esta resolvida');
      return;
    }
    if (x.situacao === 'resolvida') throw new Error(nome + ' ja foi resolvida');
    if (acao === 'concluir' && x.tipo !== 'tarefa') throw new Error(nome + ': isso so vale pra tarefa');
    if ((acao === 'encomendar' || acao === 'desencomendar' || acao === 'entregueFora') && x.tipo !== 'entrega') throw new Error(nome + ': isso so vale pra entrega');
    if (acao === 'desencomendar' && x.situacao !== 'encomendado') throw new Error(nome + ' nao esta encomendada');
  });
  var hoje = hojePendenciasAdm();
  alvos.forEach(function (a) {
    var x = a.p;
    if (acao === 'encomendar') {
      if (x.situacao === 'encomendado') return;
      x.situacao = 'encomendado';
      x.encomendadoEm = hoje;
    } else if (acao === 'desencomendar') {
      x.situacao = 'aberta';
      x.encomendadoEm = '';
    } else if (acao === 'concluir' || acao === 'entregueFora') {
      x.situacao = 'resolvida';
      x.resolvidaEm = hoje;
      x.como = acao === 'concluir' ? 'concluida' : 'fora';
    } else {
      // Reabrir nao desfaz o que saiu do estoque: isso se corrige anulando
      // o lancamento no Estoque ADM (a tela avisa). A pendencia volta inteira.
      x.situacao = 'aberta';
      x.entregue = 0;
      x.encomendadoEm = '';
      x.resolvidaEm = '';
      x.como = '';
    }
    gravarPendenciaAdm(s, a.indice, x, a.operacao);
  });
  return dadosEstoqueAdm();
}

// O pedido de entrega: [{ id, quantidade }] (vem como texto JSON pelo GET).
function pedidoDeEntregaAdm(v) {
  var lista = Array.isArray(v) ? v : parseOuVazio(v, null);
  if (!Array.isArray(lista) || !lista.length) throw new Error('Escolha o que entregar');
  return lista.map(function (x) { return { id: String((x && x.id) || ''), quantidade: x && x.quantidade }; });
}

// Entregar uma ou varias (o lote): cada uma lanca a SAIDA no Estoque ADM
// pra quem ela e, e soma no "Entregue". Completa, fica resolvida. Tudo ou
// nada: se uma nao passar (saldo, quantidade, integrante que saiu), nenhuma
// e gravada e o erro diz qual. `op` e o codigo do pedido: repetido, nao
// lanca de novo.
function entregarPendenciasAdm(p) {
  exigirRegionalEstoqueAdm(p);
  var pedido = pedidoDeEntregaAdm(p.itens);
  var op = linhaCurta(p.op, 40);
  var s = aba(ABA_PENDENCIAS_ADM, CAB_PENDENCIAS_ADM);
  var vistos = {};
  var alvos = pedido.map(function (x) {
    if (vistos[x.id]) throw new Error('Pendencia repetida no pedido');
    vistos[x.id] = true;
    var a = acharPendenciaAdm(s, x.id);
    if (!a) throw new Error('Pendencia nao encontrada');
    return { a: a, quantidade: quantidadeEstoqueAdmValida(x.quantidade) };
  });
  if (op && alvos.every(function (x) { return x.a.operacao === op; })) return dadosEstoqueAdm();

  var itens = dadosEstoqueAdm(true).itens;
  var porId = {};
  var porNome = {};
  itens.forEach(function (x) { porId[x.id] = x; porNome[chaveDoItem(x.nome)] = x; });
  var usado = {};
  alvos.forEach(function (x) {
    var pend = x.a.p;
    var nome = rotuloPendenciaAdm(pend);
    if (pend.tipo !== 'entrega') throw new Error(nome + ': isso so vale pra entrega');
    if (pend.situacao === 'resolvida') throw new Error(nome + ' ja foi resolvida');
    if (!x.quantidade) throw new Error(nome + ': informe uma quantidade inteira');
    var falta = pend.quantidade - pend.entregue;
    if (x.quantidade > falta) throw new Error(nome + ': so falta' + (falta === 1 ? '' : 'm') + ' ' + falta);
    x.material = (pend.materialId && porId[pend.materialId]) || porNome[chaveDoItem(pend.material)];
    if (!x.material) throw new Error(pend.material + ' ainda nao esta no Estoque ADM');
    try {
      x.destino = destinoEstoqueAdm(pend.destinoTipo, pend.destinoId);
    } catch (e) {
      throw new Error(nome + ': ' + (pend.destinoTipo === 'membro' ? 'o integrante nao esta mais no cadastro. Edite a pendencia' : String(e.message || e)));
    }
    usado[x.material.id] = (usado[x.material.id] || 0) + x.quantidade;
  });
  Object.keys(usado).forEach(function (mid) {
    if (usado[mid] > porId[mid].quantidade) {
      throw new Error('Nao tem ' + porId[mid].nome + ' suficiente: pedido ' + usado[mid] + ', saldo ' + porId[mid].quantidade);
    }
  });

  var hoje = hojePendenciasAdm();
  alvos.forEach(function (x) {
    var pend = x.a.p;
    gravarMovimentoEstoqueAdm(hoje, 'saida', { id: x.material.id, nome: x.material.nome }, x.quantidade, x.destino,
      'Entrega de pendência' + (pend.observacao ? ' · ' + pend.observacao : ''));
    pend.entregue += x.quantidade;
    pend.materialId = x.material.id;
    pend.material = x.material.nome;
    if (pend.entregue >= pend.quantidade) {
      pend.situacao = 'resolvida';
      pend.resolvidaEm = hoje;
      pend.como = 'estoque';
    }
    gravarPendenciaAdm(s, x.a.indice, pend, op);
  });
  return dadosEstoqueAdm();
}

// "Chegou": a encomenda chegou. Lanca a ENTRADA no Estoque ADM (criando o
// material, se a pendencia foi digitada) e a pendencia volta a "aberta" -
// agora com estoque, o app mostra ✅. A quantidade pode ser maior que a da
// pendencia (pediu 10 patches pra varios).
function chegouPendenciaAdm(p) {
  exigirRegionalEstoqueAdm(p);
  var s = aba(ABA_PENDENCIAS_ADM, CAB_PENDENCIAS_ADM);
  var a = acharPendenciaAdm(s, String(p.id || ''));
  if (!a) throw new Error('Pendencia nao encontrada');
  var op = linhaCurta(p.op, 40);
  if (op && a.operacao === op) return dadosEstoqueAdm();
  var pend = a.p;
  if (pend.tipo !== 'entrega') throw new Error('So entrega tem chegada');
  if (pend.situacao === 'resolvida') throw new Error('Esta pendencia ja foi resolvida');
  var quantidade = quantidadeEstoqueAdmValida(p.quantidade);
  if (!quantidade) throw new Error('Informe uma quantidade inteira entre 1 e 100000');
  var cadastro = linhas(aba(ABA_ESTOQUE_ADM_ITENS, CAB_ESTOQUE_ADM_ITENS));
  var temId = pend.materialId && cadastro.some(function (l) { return String(l[0]) === pend.materialId; });
  var material = materialEstoqueAdm(temId ? pend.materialId : '', pend.material, p.materialTipo);
  gravarMovimentoEstoqueAdm(hojePendenciasAdm(), 'entrada', material, quantidade, { tipo: '', id: '', nome: '' },
    'Chegou' + (pend.destinoNome ? ' · pendência de ' + pend.destinoNome : ''));
  pend.materialId = material.id;
  pend.material = material.nome;
  if (pend.situacao === 'encomendado') pend.situacao = 'aberta';
  gravarPendenciaAdm(s, a.indice, pend, op);
  return dadosEstoqueAdm();
}

// Excluir de vez: so a que ainda esta aberta. A resolvida e historico
// (reabrir primeiro, se foi engano). O Registro guarda o que era.
function excluirPendenciaAdm(p) {
  exigirRegionalEstoqueAdm(p);
  var s = aba(ABA_PENDENCIAS_ADM, CAB_PENDENCIAS_ADM);
  var a = acharPendenciaAdm(s, String(p.id || ''));
  if (!a) throw new Error('Pendencia nao encontrada');
  if (a.p.situacao === 'resolvida') throw new Error('Pendencia resolvida nao pode ser excluida. Reabra antes, se foi engano');
  s.deleteRow(a.indice);
  return dadosEstoqueAdm();
}

// ---------- Etapa 2: devolucao, kits e sugestoes ----------

// "Recebido": uma ou varias devolucoes (o lote da aba Por integrante). Cada
// item diz se volta pro estoque: sim lanca a ENTRADA no Estoque ADM
// (cadastrando o material, se preciso); nao so fecha. Tudo ou nada, com o
// codigo `op` como na entrega. itens: [{ id, volta, materialTipo }].
function receberDevolucoesAdm(p) {
  exigirRegionalEstoqueAdm(p);
  var lista = Array.isArray(p.itens) ? p.itens : parseOuVazio(p.itens, null);
  if (!Array.isArray(lista) || !lista.length) throw new Error('Escolha o que foi recebido');
  var op = linhaCurta(p.op, 40);
  var s = aba(ABA_PENDENCIAS_ADM, CAB_PENDENCIAS_ADM);
  var vistos = {};
  var alvos = lista.map(function (x) {
    var id = String((x && x.id) || '');
    if (vistos[id]) throw new Error('Pendencia repetida no pedido');
    vistos[id] = true;
    var a = acharPendenciaAdm(s, id);
    if (!a) throw new Error('Pendencia nao encontrada');
    return { a: a, volta: x.volta === true || String(x.volta) === 'true', materialTipo: x.materialTipo };
  });
  if (op && alvos.every(function (x) { return x.a.operacao === op; })) return dadosEstoqueAdm();
  alvos.forEach(function (x) {
    var nome = rotuloPendenciaAdm(x.a.p);
    if (x.a.p.tipo !== 'devolucao') throw new Error(nome + ': isso so vale pra devolucao');
    if (x.a.p.situacao === 'resolvida') throw new Error(nome + ' ja foi recebida');
  });
  var hoje = hojePendenciasAdm();
  var cadastro = linhas(aba(ABA_ESTOQUE_ADM_ITENS, CAB_ESTOQUE_ADM_ITENS));
  alvos.forEach(function (x) {
    var pend = x.a.p;
    if (x.volta) {
      var temId = pend.materialId && cadastro.some(function (l) { return String(l[0]) === pend.materialId; });
      var material = materialEstoqueAdm(temId ? pend.materialId : '', pend.material, x.materialTipo);
      gravarMovimentoEstoqueAdm(hoje, 'entrada', material, pend.quantidade, { tipo: '', id: '', nome: '' },
        'Devolução' + (pend.destinoNome ? ' de ' + pend.destinoNome : ''));
      pend.materialId = material.id;
      pend.material = material.nome;
      // O material novo entra no cadastro: o proximo da lista ja o ve.
      cadastro = linhas(aba(ABA_ESTOQUE_ADM_ITENS, CAB_ESTOQUE_ADM_ITENS));
    }
    pend.situacao = 'resolvida';
    pend.resolvidaEm = hoje;
    pend.como = x.volta ? 'estoque' : 'guardado';
    gravarPendenciaAdm(s, x.a.indice, pend, op);
  });
  return dadosEstoqueAdm();
}

var GRAUS_PENDENCIAS_ADM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
function chaveKitValida(k) {
  k = String(k || '');
  return k === 'entrada' || k === 'saida' || (k.indexOf('grau-') === 0 && GRAUS_PENDENCIAS_ADM.indexOf(k.slice(5)) !== -1);
}

// Os kits gravados: { chave: [itens] }. O que nao tem linha fica de fora
// (vale o padrao - quem le e kitPendenciaAdm, aqui, e kitDe, no app).
function lerKitsPendenciasAdm() {
  var r = {};
  var s = planilha().getSheetByName(ABA_PENDENCIAS_ADM_KITS);
  if (!s) return r;
  linhas(s).forEach(function (l) {
    var k = String(l[0] || '');
    var itens = parseOuVazio(String(l[1] || ''), null);
    if (chaveKitValida(k) && Array.isArray(itens)) r[k] = itens;
  });
  return r;
}

function kitPendenciaAdm(chave, kits) {
  if (kits.hasOwnProperty(chave)) return kits[chave];
  return KITS_PADRAO_PENDENCIAS_ADM[chave] || [];
}

function salvarKitPendenciaAdm(p) {
  exigirRegionalEstoqueAdm(p);
  var chave = String(p.kit || '');
  if (!chaveKitValida(chave)) throw new Error('Kit desconhecido');
  var lista = Array.isArray(p.itens) ? p.itens : parseOuVazio(p.itens, null);
  if (!Array.isArray(lista)) throw new Error('Kit invalido');
  if (lista.length > 20) throw new Error('No maximo 20 itens por kit');
  var cadastro = linhas(aba(ABA_ESTOQUE_ADM_ITENS, CAB_ESTOQUE_ADM_ITENS));
  var itens = lista.map(function (x) {
    var material = textoPendenciaAdm(x && x.material, 60);
    if (!material) throw new Error('Item do kit sem nome');
    var quantidade = quantidadeEstoqueAdmValida(x.quantidade);
    if (!quantidade) throw new Error('Informe uma quantidade inteira entre 1 e 100000');
    var mid = String(x.materialId || '');
    var existe = mid && cadastro.some(function (l) { return String(l[0]) === mid; });
    return { material: material, materialId: existe ? mid : '', quantidade: quantidade,
      seTiver: chave === 'saida' && (x.seTiver === true || String(x.seTiver) === 'true') };
  });
  var s = aba(ABA_PENDENCIAS_ADM_KITS, CAB_PENDENCIAS_ADM_KITS);
  var achado = acharLinha(s, function (l) { return String(l[0]) === chave; });
  gravarLinhaComoTexto(s, achado ? achado.indice : s.getLastRow() + 1, [chave, JSON.stringify(itens), agora()]);
  return dadosEstoqueAdm();
}

// So as abertas: as criadas e ignoradas nao aparecem mais em lugar nenhum.
function lerSugestoesPendenciasAdm() {
  var s = planilha().getSheetByName(ABA_PENDENCIAS_ADM_SUGESTOES);
  if (!s) return [];
  return linhas(s).filter(function (l) { return l[0] && String(l[7]) === 'aberta'; }).map(function (l) {
    return { id: String(l[0]), quando: String(l[1] || ''), motivo: String(l[2] || ''), membroId: String(l[3] || ''),
      membro: String(l[4] || ''), divisao: String(l[5] || ''), grau: String(l[6] || '') };
  });
}

// Quem subiu: o grau novo e mais alto (I e o mais alto, X o mais novo).
function subiuDeGrau(antes, depois) {
  var a = GRAUS_PENDENCIAS_ADM.indexOf(String(antes || ''));
  var d = GRAUS_PENDENCIAS_ADM.indexOf(String(depois || ''));
  return a !== -1 && d !== -1 && d < a;
}

// Anota a sugestao de um acontecimento, se o kit dele tem alguma coisa.
// Chamada de dentro de salvarMembro e registrarMovimento: NUNCA derruba a
// gravacao do integrante - qualquer erro aqui so vai pro log.
function anotarSugestaoPendenciaAdm(motivo, m) {
  try {
    var kits = lerKitsPendenciasAdm();
    var grau = String(m.grau || '');
    var tem = motivo === 'entrada' ? kitPendenciaAdm('entrada', kits).length + (grau ? kitPendenciaAdm('grau-' + grau, kits).length : 0)
      : motivo === 'grau' ? kitPendenciaAdm('grau-' + grau, kits).length
      : kitPendenciaAdm('saida', kits).length;
    if (!tem) return;
    var s = aba(ABA_PENDENCIAS_ADM_SUGESTOES, CAB_PENDENCIAS_ADM_SUGESTOES);
    var repetida = acharLinha(s, function (l) {
      return String(l[3]) === String(m.id) && String(l[2]) === motivo && String(l[6]) === grau && String(l[7]) === 'aberta';
    });
    if (repetida) return;
    gravarLinhaComoTexto(s, s.getLastRow() + 1, [novoId(), Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd HH:mm:ss'),
      motivo, String(m.id), String(m.nome || ''), String(m.divisao || ''), grau, 'aberta', '']);
  } catch (e) {
    Logger.log('Sugestao de pendencia falhou: ' + e);
  }
}

function acharSugestaoPendenciaAdm(id) {
  var s = aba(ABA_PENDENCIAS_ADM_SUGESTOES, CAB_PENDENCIAS_ADM_SUGESTOES);
  var a = acharLinha(s, function (l) { return String(l[0]) === String(id || ''); });
  if (!a) throw new Error('Sugestao nao encontrada');
  return { s: s, indice: a.indice, l: a.valores };
}

function fecharSugestaoPendenciaAdm(sug, situacao) {
  sug.s.getRange(sug.indice, 8, 1, 2).setNumberFormat('@').setValues([[situacao, hojePendenciasAdm()]]);
}

// [Criar pendencias]: os itens marcados viram pendencias - entrega pra
// quem entrou ou subiu, devolucao pra quem saiu - e a sugestao sai da lista.
// itens: [{ materialId, materialNome, quantidade }], ja escolhidos na tela
// (o tamanho da camisa, o colete dele).
function criarDeSugestaoPendenciaAdm(p) {
  exigirRegionalEstoqueAdm(p);
  var sug = acharSugestaoPendenciaAdm(p.id);
  // Ja criada (o celular reenviou): devolve como esta.
  if (String(sug.l[7]) === 'criada') return dadosEstoqueAdm();
  if (String(sug.l[7]) !== 'aberta') throw new Error('Esta sugestao ja foi ignorada');
  var lista = Array.isArray(p.itens) ? p.itens : parseOuVazio(p.itens, null);
  if (!Array.isArray(lista) || !lista.length) throw new Error('Marque pelo menos um item, ou toque em Ignorar');
  var motivo = String(sug.l[2] || '');
  var membroId = String(sug.l[3] || ''), membro = String(sug.l[4] || '');
  var destino;
  if (motivo === 'saida') {
    destino = { tipo: 'membro', id: membroId, nome: membro };
  } else {
    try { destino = destinoEstoqueAdm('membro', membroId); } catch (e) { throw new Error(membro + ' nao esta mais no cadastro. Toque em Ignorar'); }
  }
  var obs = motivo === 'entrada' ? 'Entrou no clube' : motivo === 'grau' ? 'Subiu pro grau ' + String(sug.l[6] || '') : 'Saiu do clube';
  var novas = lista.map(function (x) {
    var quantidade = quantidadeEstoqueAdmValida(x && x.quantidade);
    if (!quantidade) throw new Error('Informe uma quantidade inteira entre 1 e 100000');
    var material = materialDaPendenciaAdm(x.materialId, x.materialNome);
    return {
      id: novoId(), tipo: motivo === 'saida' ? 'devolucao' : 'entrega', situacao: 'aberta',
      materialId: material.id, material: material.nome, quantidade: quantidade, entregue: 0,
      destinoTipo: destino.tipo, destinoId: destino.id, destinoNome: destino.nome, prazo: '', observacao: obs,
      criadaEm: Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd HH:mm:ss'), encomendadoEm: '', resolvidaEm: '', como: ''
    };
  });
  var s = aba(ABA_PENDENCIAS_ADM, CAB_PENDENCIAS_ADM);
  novas.forEach(function (n) { gravarPendenciaAdm(s, s.getLastRow() + 1, n, ''); });
  fecharSugestaoPendenciaAdm(sug, 'criada');
  return dadosEstoqueAdm();
}

function ignorarSugestaoPendenciaAdm(p) {
  exigirRegionalEstoqueAdm(p);
  var sug = acharSugestaoPendenciaAdm(p.id);
  if (String(sug.l[7]) === 'aberta') fecharSugestaoPendenciaAdm(sug, 'ignorada');
  return dadosEstoqueAdm();
}

// "Colete → Costa, Patch X → Barra": o detalhe do Registro.
function nomesPendenciasAdm(ids) {
  var s = planilha().getSheetByName(ABA_PENDENCIAS_ADM);
  if (!s) return '';
  var lista = linhas(s);
  return ids.map(function (id) {
    var l = lista.filter(function (x) { return String(x[0]) === String(id); })[0];
    if (!l) return '';
    return String(l[4] || '') + (l[9] ? ' → ' + String(l[9]) : '');
  }).filter(Boolean).join(', ');
}

// ---------- FUNCOES ESPECIAIS (BATEDORES E CAVEIRAS) ----------

// Como o Estoque ADM: a guarda geral ja exigiu o PIN do Regional (ver
// ACOES_SO_DO_REGIONAL), e aqui o escopo tambem tem que ser o Regional - o
// recurso nao existe dentro das divisoes.
function exigirRegionalFuncoes(p) {
  if (String((p && p.escopo) || '') !== 'regional') throw new Error('As Funcoes especiais sao exclusivas do Regional');
}

function funcaoEspecialValida(v) {
  var f = String(v || '');
  if (FUNCOES_ESPECIAIS.indexOf(f) === -1) throw new Error('Funcao especial desconhecida');
  return f;
}

// Os eventos de uma funcao, cada um com a lista de quem foi chamado e o
// status de cada um. A conta das estatisticas e feita no app
// (js/dominio/funcoes-especiais.js), que e quem sabe o periodo escolhido.
function lerFuncoesEspeciais(p) {
  exigirRegionalFuncoes(p);
  var funcao = funcaoEspecialValida(p.funcao);
  var porEvento = {};
  linhas(aba(ABA_FUNCOES_PRESENCAS, CAB_FUNCOES_PRESENCAS)).forEach(function (l) {
    if (!l[0] || !l[1]) return;
    (porEvento[String(l[0])] = porEvento[String(l[0])] || []).push({
      membroId: String(l[1]), nome: String(l[2] || ''), grau: String(l[3] || ''), divisao: String(l[4] || ''),
      status: statusParaChave(l[5])
    });
  });
  var eventos = linhas(aba(ABA_FUNCOES_EVENTOS, CAB_FUNCOES_EVENTOS))
    .filter(function (l) { return l[0] && String(l[1]) === funcao; })
    .map(function (l) {
      return {
        id: String(l[0]), nome: String(l[2] || ''), data: formatarData(l[3]), horario: formatarHorario(l[4]),
        endereco: String(l[5] || ''), status: String(l[6]) === 'encerrado' ? 'encerrado' : 'ativo',
        presencas: porEvento[String(l[0])] || []
      };
    });
  return { ok: true, funcao: funcao, eventos: eventos, config: lerConfigFuncoes() };
}

// { caveira01: 'idDoMembro' }. So le se a aba existe - ler nao cria aba.
function lerConfigFuncoes() {
  var config = {};
  var s = planilha().getSheetByName(ABA_FUNCOES_CONFIG);
  if (!s) return config;
  linhas(s).forEach(function (l) {
    if (CHAVES_FUNCOES_CONFIG.indexOf(String(l[0])) !== -1) config[String(l[0])] = String(l[1] || '');
  });
  return config;
}

// Grava um ajuste. O caveira01 tem que ser um titular (funcao Caveira) que
// esta no cadastro; vazio tira a escolha.
function salvarConfigFuncoes(p) {
  exigirRegionalFuncoes(p);
  var chave = String(p.chave || '');
  if (CHAVES_FUNCOES_CONFIG.indexOf(chave) === -1) throw new Error('Ajuste desconhecido');
  var valor = String(p.valor || '');
  if (valor) {
    var m = lerMembros().filter(function (x) { return x.id === valor; })[0];
    if (!m || m.funcoes.indexOf('caveira') === -1) throw new Error((m ? m.nome : 'Integrante') + ' nao e Caveira titular');
  }
  var s = aba(ABA_FUNCOES_CONFIG, CAB_FUNCOES_CONFIG);
  var achado = acharLinha(s, function (l) { return String(l[0]) === chave; });
  gravarLinhaComoTexto(s, achado ? achado.indice : s.getLastRow() + 1, [chave, valor, agora()]);
  return { ok: true, config: lerConfigFuncoes() };
}

function eventoDaFuncao(p) {
  var s = aba(ABA_FUNCOES_EVENTOS, CAB_FUNCOES_EVENTOS);
  var id = String(p.id || p.eventoId || '');
  var achado = id ? acharLinha(s, function (l) { return String(l[0]) === id; }) : null;
  if (!achado) throw new Error('Evento nao encontrado');
  return { s: s, achado: achado, id: id, funcao: String(achado.valores[1]), encerrado: String(achado.valores[6]) === 'encerrado' };
}

// Novo (sem id) ou corrigido (com id). A funcao de um evento nao muda.
// membroIds, quando vem, e a lista inteira de quem participa: quem entra
// nasce Aguardando, quem sai perde a linha, e quem fica nao muda.
function salvarEventoFuncao(p) {
  exigirRegionalFuncoes(p);
  var nome = linhaCurta(p.nome, 120);
  if (!nome) throw new Error('Escreva o nome do evento');
  var data = String(p.data || '');
  if (data && !dataISOValidaEstoqueAdm(data)) throw new Error('Data invalida');
  var horario = String(p.horario || '');
  if (horario && !/^([01]\d|2[0-3]):[0-5]\d$/.test(horario)) throw new Error('Horario invalido');
  var endereco = linhaCurta(p.endereco, 200);

  var s = aba(ABA_FUNCOES_EVENTOS, CAB_FUNCOES_EVENTOS);
  var id, funcao, indice, status, criadoEm;
  if (p.id) {
    var ev = eventoDaFuncao(p);
    id = ev.id; funcao = ev.funcao; indice = ev.achado.indice;
    status = ev.encerrado ? 'encerrado' : 'ativo'; criadoEm = String(ev.achado.valores[7] || '');
  } else {
    funcao = funcaoEspecialValida(p.funcao);
    id = novoId(); indice = s.getLastRow() + 1; status = 'ativo'; criadoEm = agora();
  }
  // A lista primeiro: se alguem nao tem a funcao, nada e gravado.
  if (p.membroIds !== undefined) ajustarChamadosDaFuncao(id, funcao, listaDe(p.membroIds), !p.id);
  gravarLinhaComoTexto(s, indice, [id, funcao, nome, data, horario, endereco, status, criadoEm]);
  return { ok: true, id: id };
}

function ajustarChamadosDaFuncao(eventoId, funcao, membroIds, novo) {
  if (novo && !membroIds.length) throw new Error('Nenhum integrante com esta funcao para chamar');
  var sp = aba(ABA_FUNCOES_PRESENCAS, CAB_FUNCOES_PRESENCAS);
  var atuais = {};
  linhas(sp).forEach(function (l) { if (String(l[0]) === eventoId) atuais[String(l[1])] = true; });
  var cadastro = {};
  lerMembros().forEach(function (m) { cadastro[m.id] = m; });
  var querido = {};
  var novas = [];
  membroIds.forEach(function (mid) {
    querido[mid] = true;
    if (atuais[mid]) return;
    var m = cadastro[mid];
    // A regra que o clube pediu: evento de Batedor so tem Batedor, e de
    // Caveira so Caveira (e o Caveira Suplente).
    var aceitas = FUNCOES_QUE_ENTRAM[funcao] || [funcao];
    if (!m || !m.funcoes.some(function (f) { return aceitas.indexOf(f) !== -1; })) {
      throw new Error((m ? m.nome : 'Integrante') + ' nao tem a funcao ' + (funcao === 'batedor' ? 'Batedor' : 'Caveira'));
    }
    novas.push([eventoId, mid, m.nome, m.grau, m.divisao, STATUS_ROTULO.aguardando, '', agora()]);
  });
  apagarLinhas(sp, function (l) { return String(l[0]) === eventoId && !querido[String(l[1])]; });
  if (novas.length) {
    var range = sp.getRange(sp.getLastRow() + 1, 1, novas.length, CAB_FUNCOES_PRESENCAS.length);
    range.setNumberFormat('@');
    range.setValues(novas);
  }
}

// marcacoes = { idMembro: 'confirmado' | 'familia' | ... }. So mexe em quem
// ja esta no evento. Num evento encerrado nao ha mais "Aguardando".
function salvarPresencasFuncao(p) {
  exigirRegionalFuncoes(p);
  var ev = eventoDaFuncao(p);
  var marcacoes = typeof p.marcacoes === 'object' && p.marcacoes ? p.marcacoes : parseOuVazio(p.marcacoes, {});
  Object.keys(marcacoes).forEach(function (mid) {
    var st = String(marcacoes[mid]);
    if (!STATUS_ROTULO.hasOwnProperty(st)) throw new Error('Status invalido');
    if (ev.encerrado && st === 'aguardando') throw new Error('Evento encerrado nao tem Aguardando');
  });
  var sp = aba(ABA_FUNCOES_PRESENCAS, CAB_FUNCOES_PRESENCAS);
  linhas(sp).forEach(function (l, i) {
    var st = marcacoes[String(l[1])];
    if (String(l[0]) !== ev.id || st === undefined) return;
    sp.getRange(i + 2, 6, 1, 3).setValues([[STATUS_ROTULO[String(st)], '', agora()]]);
  });
  return { ok: true };
}

// Encerrar: quem ficou Aguardando vira Nao justificada (a regra do clube),
// marcado como "pelo encerramento". Reabrir devolve so esses.
function mudarStatusEventoFuncao(p) {
  exigirRegionalFuncoes(p);
  var ev = eventoDaFuncao(p);
  var encerrar = String(p.status) === 'encerrado';
  ev.s.getRange(ev.achado.indice, 7).setValue(encerrar ? 'encerrado' : 'ativo');
  var sp = aba(ABA_FUNCOES_PRESENCAS, CAB_FUNCOES_PRESENCAS);
  linhas(sp).forEach(function (l, i) {
    if (String(l[0]) !== ev.id) return;
    if (encerrar && String(l[5]) === STATUS_ROTULO.aguardando) {
      sp.getRange(i + 2, 6, 1, 3).setValues([[STATUS_ROTULO.infracional, 'Sim', agora()]]);
    } else if (!encerrar && ehSim(l[6])) {
      sp.getRange(i + 2, 6, 1, 3).setValues([[STATUS_ROTULO.aguardando, '', agora()]]);
    }
  });
  return { ok: true };
}

function removerEventoFuncao(p) {
  exigirRegionalFuncoes(p);
  var ev = eventoDaFuncao(p);
  ev.s.deleteRow(ev.achado.indice);
  apagarLinhas(aba(ABA_FUNCOES_PRESENCAS, CAB_FUNCOES_PRESENCAS), function (l) { return String(l[0]) === ev.id; });
  return { ok: true };
}

// Grava as doacoes de UM evento de uma vez: kgs = { idMembro: kg }. Quem
// nao esta na lista (ou esta com 0) fica sem linha - e assim que se desmarca.
// Trocar tudo do evento, em vez de linha a linha, deixa o "salvar" do app
// igual ao que esta na tela, sem sobra de uma marcacao antiga.
function salvarDoacoesEvento(p) {
  var eventoId = String(p.eventoId || '');
  if (!eventoId) throw new Error('Faltou o evento');
  var ev = acharLinha(aba(ABA_EVENTOS, CAB_EVENTOS), function (l) { return String(l[0]) === eventoId; });
  if (!ev) throw new Error('Evento nao encontrado');
  var divisao = categoriaDaLinha(ev.valores);
  if (!podeNaDivisao(divisao, String(p.pin || ''))) return SEM_PERMISSAO_DIVISAO;

  var kgs = typeof p.kgs === 'string' ? parseOuVazio(p.kgs, {}) : (p.kgs || {});
  var nomes = {};
  lerMembros().forEach(function (m) { nomes[m.id] = m.nome; });
  var momento = agora();
  var novas = [];
  var totalKg = 0;
  Object.keys(kgs).forEach(function (mid) {
    var kg = kgValido(kgs[mid]);
    if (!kg) return;
    totalKg += kg;
    novas.push([eventoId, String(ev.valores[1] || ''), divisao, mid, nomes[mid] || '', kg, momento]);
  });

  // As de fora: so quando o pedido traz a lista (um app antigo, sem ela,
  // nao apaga as que ja estao salvas). Valida tudo antes de gravar nada.
  var externas = null;
  if (p.externas !== undefined) {
    var lista = typeof p.externas === 'string' ? parseOuVazio(p.externas, []) : (p.externas || []);
    if (!Array.isArray(lista) || lista.length > 50) throw new Error('Lista de doacoes de fora invalida');
    var itens = itensEstoqueDoacoes(divisao);
    externas = [];
    lista.forEach(function (x) {
      var descricao = linhaCurta(x && x.descricao, 60);
      if (!descricao) return;
      var existente = itens.filter(function (i) { return !i.automatico && chaveDoItem(i.nome) === chaveDoItem(descricao); })[0];
      var medida = existente ? existente.medida : (MEDIDAS_ESTOQUE.indexOf(String(x.medida)) !== -1 ? String(x.medida) : 'un');
      var q = quantidadeEstoqueDoacoes(x.quantidade, medida);
      if (!q) throw new Error('Quantidade invalida em "' + descricao + '"' + (medida === 'kg' ? ' (kg, com ate uma casa decimal)' : ' (numero inteiro)'));
      externas.push([eventoId, String(ev.valores[1] || ''), divisao, descricao, medida, q, momento]);
    });
  }

  var s = aba(ABA_DOACOES, CAB_DOACOES);
  apagarLinhas(s, function (l) { return String(l[0]) === eventoId; });
  if (novas.length) s.getRange(s.getLastRow() + 1, 1, novas.length, CAB_DOACOES.length).setValues(novas);
  // Os kg vao pro livro do estoque - so a diferenca do que ele ja tinha.
  registrarAlimentosDoEvento(divisao, eventoId, String(ev.valores[1] || ''), formatarData(ev.valores[2]), false);
  if (externas) {
    var se = aba(ABA_DOACOES_EXTERNAS, CAB_DOACOES_EXTERNAS);
    apagarLinhas(se, function (l) { return String(l[0]) === eventoId; });
    if (externas.length) {
      var le = se.getLastRow() + 1;
      se.getRange(le, 1, externas.length, CAB_DOACOES_EXTERNAS.length).setNumberFormat('@');
      se.getRange(le, 6, externas.length, 1).setNumberFormat('0.0');
      se.getRange(le, 1, externas.length, CAB_DOACOES_EXTERNAS.length).setValues(externas);
    }
    registrarExternasDoEvento(divisao, eventoId, String(ev.valores[1] || ''), formatarData(ev.valores[2]), false);
  }
  return { ok: true, doadores: novas.length, totalKg: Math.round(totalKg * 10) / 10, externas: externas ? externas.length : 0 };
}

// A celula do mes pode voltar como Date se alguem editar a planilha a mao
// (o Sheets converte "2026-10" sozinho). O app sempre fala em 'yyyy-mm'.
function formatarMes(v) {
  if (ehData(v)) return Utilities.formatDate(v, fuso(), 'yyyy-MM');
  return String(v || '');
}

// "30", "30,5" ou 30 -> numero com duas casas. Fora de 0 a `maximo`, ou
// nao numero, vira 0 (= nao pagou / nao vale). R$ 10 mil de uma vez e erro
// de digitacao, nao pagamento - a mesma ideia do kgValido.
function valorValido(v, maximo) {
  var n = Number(String(v === undefined || v === null ? '' : v).replace(',', '.'));
  if (!isFinite(n) || n <= 0 || n > (maximo || 10000)) return 0;
  return Math.round(n * 100) / 100;
}

// O valor de uma linha da aba Caixinha. Linha de antes da coluna Valor:
// "Sim" vale o padrao (decisao do clube, 18/10/2026), "Nao" vale 0.
function valorDaLinhaCaixinha(l) {
  var v = valorValido(l[6]);
  if (v) return v;
  return ehSim(l[4]) ? VALOR_CAIXINHA_PADRAO : 0;
}

// Os meses lancados da divisao, do mais recente pro mais antigo, cada um
// com a lista congelada de quem devia pagar, se pagou e quanto. Junto vem
// o controle financeiro (saldo inicial e lancamentos): a tela precisa dos
// dois ao entrar na secao, e cada ida a planilha custa de 2 a 4 segundos.
function lerCaixinha(divisao, pin) {
  if (!podeNaDivisao(divisao, pin)) return SEM_PERMISSAO_DIVISAO;
  var porMes = {};
  linhas(aba(ABA_CAIXINHA, CAB_CAIXINHA)).forEach(function (l) {
    if (String(l[0]) !== divisao || !l[2]) return;
    var mes = formatarMes(l[1]);
    if (!/^\d{4}-\d{2}$/.test(mes)) return;
    var valor = valorDaLinhaCaixinha(l);
    (porMes[mes] = porMes[mes] || []).push({ id: String(l[2]), nome: String(l[3] || ''), pagou: valor > 0, valor: valor });
  });
  var meses = Object.keys(porMes).sort().reverse().map(function (mes) {
    return { mes: mes, membros: porMes[mes] };
  });
  var financeiro = lerFinanceiroCaixinha(divisao);
  return { ok: true, meses: meses, saldoInicial: financeiro.saldoInicial, lancamentos: financeiro.lancamentos };
}

// O saldo inicial ({ mes, valor }, ou null se ainda nao foi definido) e os
// lancamentos da divisao, do mais recente pro mais antigo.
function lerFinanceiroCaixinha(divisao) {
  var saldoInicial = null;
  var lancamentos = [];
  linhas(aba(ABA_CAIXINHA_FINANCEIRO, CAB_CAIXINHA_FINANCEIRO)).forEach(function (l) {
    if (!l[0] || String(l[1]) !== divisao) return;
    var tipo = String(l[2]);
    if (tipo === TIPOS_LANCAMENTO.saldoInicial) {
      // Dia ('yyyy-mm-dd', o de hoje) ou so o mes (o antigo). Uma celula
      // editada a mao pode voltar como Date - ai vira o dia.
      var bruto = ehData(l[3]) ? formatarData(l[3]) : String(l[3] || '');
      var n = Number(String(l[6]).replace(',', '.'));
      if (!isFinite(n)) return;
      var valor = Math.round(n * 100) / 100;
      if (/^\d{4}-\d{2}-\d{2}$/.test(bruto)) saldoInicial = { mes: bruto.slice(0, 7), data: bruto, valor: valor };
      else if (/^\d{4}-\d{2}$/.test(bruto)) saldoInicial = { mes: bruto, data: '', valor: valor };
      return;
    }
    var chave = tipo === TIPOS_LANCAMENTO.entrada ? 'entrada' : tipo === TIPOS_LANCAMENTO.saida ? 'saida' : '';
    var valor = valorValido(l[6]);
    if (!chave || !valor) return;
    lancamentos.push({
      id: String(l[0]), tipo: chave, data: formatarData(l[3]),
      categoria: String(l[4] || ''), descricao: String(l[5] || ''), valor: valor
    });
  });
  lancamentos.sort(function (a, b) { return (b.data || '').localeCompare(a.data || ''); });
  return { saldoInicial: saldoInicial, lancamentos: lancamentos };
}

// Lanca (ou corrige) um mes: membroIds e a lista de quem devia pagar,
// valores = { idMembro: reais } pra quem pagou. O mes e reescrito inteiro -
// lancar de novo um mes que ja existe corrige, nao duplica.
//
// Sem "valores" (o app de antes desta versao, que so manda marcacoes =
// { idMembro: true }), quem pagou vale o padrao - um app velho aberto num
// celular continua gravando um numero que faz sentido.
function salvarCaixinhaMes(p) {
  var divisao = String(p.divisao || '');
  if (!podeNaDivisao(divisao, String(p.pin || ''))) return SEM_PERMISSAO_DIVISAO;
  var mes = String(p.mes || '');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) throw new Error('Mes invalido');
  var ids = listaDe(p.membroIds);
  // Confere ANTES de apagar: um mes salvo sem ninguem apagaria o que havia.
  if (!ids.length) throw new Error('O mes precisa ter pelo menos 1 integrante');
  // A caixinha do Regional vem das DIVISOES, nao de integrantes (decisao do
  // clube, 19/10/2026): cada "membro" e a chave de uma divisao ('barra'), e
  // o nome gravado e o dela.
  var deDivisoes = divisao === 'regional';
  if (deDivisoes) {
    ids.forEach(function (id) {
      if (id === 'regional' || ESCOPOS_VALIDOS.indexOf(id) === -1) throw new Error('Divisao desconhecida: ' + id);
    });
  }
  var marcacoes = typeof p.marcacoes === 'string' ? parseOuVazio(p.marcacoes, {}) : (p.marcacoes || {});
  var temValores = p.valores !== undefined && p.valores !== null && p.valores !== '';
  var valores = typeof p.valores === 'string' ? parseOuVazio(p.valores, {}) : (p.valores || {});
  var nomes = {};
  if (deDivisoes) nomes = ESCOPOS_NOME;
  else lerMembros().forEach(function (m) { nomes[m.id] = m.nome; });
  var momento = agora();
  var pagaram = 0;
  var totalValor = 0;
  var novas = ids.map(function (mid) {
    var valor = temValores ? valorValido(valores[mid]) : (ehVerdadeiro(marcacoes[mid]) ? VALOR_CAIXINHA_PADRAO : 0);
    if (valor) { pagaram++; totalValor += valor; }
    return [divisao, mes, mid, nomes[mid] || '', simNao(valor > 0), momento, valor || ''];
  });

  var s = aba(ABA_CAIXINHA, CAB_CAIXINHA);
  apagarLinhas(s, function (l) { return String(l[0]) === divisao && formatarMes(l[1]) === mes; });
  // Texto antes de gravar: sem isso o Sheets transforma "2026-10" em data.
  var range = s.getRange(s.getLastRow() + 1, 1, novas.length, CAB_CAIXINHA.length);
  range.setNumberFormat('@');
  range.setValues(novas);
  return { ok: true, mes: mes, pagaram: pagaram, total: novas.length, totalValor: Math.round(totalValor * 100) / 100 };
}

function removerCaixinhaMes(p) {
  var divisao = String(p.divisao || '');
  if (!podeNaDivisao(divisao, String(p.pin || ''))) return SEM_PERMISSAO_DIVISAO;
  var mes = String(p.mes || '');
  apagarLinhas(aba(ABA_CAIXINHA, CAB_CAIXINHA), function (l) {
    return String(l[0]) === divisao && formatarMes(l[1]) === mes;
  });
  return { ok: true };
}

// Grava um lancamento do controle financeiro. tipo:
//   'entrada' | 'saida' - com data ('yyyy-mm-dd', hoje se vier vazia),
//     categoria, descricao e valor. Com `id`, corrige aquele lancamento.
//   'saldoInicial' - quanto havia no caixa HOJE (pode ser zero). E o ponto
//     de partida: definido uma vez, trava. Corrigir o valor depois so com o
//     PIN do Regional, em `pinRegional` - o da divisao nao destrava, nem o do
//     Regional usado pra entrar (quem entra pela Barra com a chave-mestra
//     digita de novo, de proposito). A correcao muda so o valor; o dia fica.
// A divisao conferida e a dos dados: na correcao, a da linha gravada - quem
// entrou pela Barra nao corrige um lancamento do Oeste mandando divisao=barra.
function salvarLancamentoCaixinha(p) {
  var divisao = String(p.divisao || '');
  var pin = String(p.pin || '');
  if (!podeNaDivisao(divisao, pin)) return SEM_PERMISSAO_DIVISAO;
  var tipo = String(p.tipo || '');
  var s = aba(ABA_CAIXINHA_FINANCEIRO, CAB_CAIXINHA_FINANCEIRO);
  var hoje = Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd');

  if (tipo === 'saldoInicial') {
    var bruto = String(p.valor === undefined || p.valor === null ? '' : p.valor).replace(',', '.');
    var saldo = bruto === '' ? NaN : Number(bruto);
    if (!isFinite(saldo) || saldo < 0 || saldo > 1000000) throw new Error('Valor invalido');
    saldo = Math.round(saldo * 100) / 100;
    var existente = acharLinha(s, function (l) { return String(l[1]) === divisao && String(l[2]) === TIPOS_LANCAMENTO.saldoInicial; });
    if (existente) {
      if (!verificarPin('regional', String(p.pinRegional || '')).valido) {
        throw new Error('O saldo inicial ja foi definido e esta travado. So o PIN do Regional corrige');
      }
      s.getRange(existente.indice, 7, 1, 2).setValues([[saldo, agora()]]);
      return { ok: true, corrigido: true };
    }
    gravarLancamento(s, s.getLastRow() + 1, [novoId(), divisao, TIPOS_LANCAMENTO.saldoInicial, hoje, '', '', saldo, agora()]);
    return { ok: true, data: hoje };
  }

  if (tipo !== 'entrada' && tipo !== 'saida') throw new Error('Tipo de lancamento desconhecido');
  var data = dataOuHoje(p.data);
  if (data > hoje) throw new Error('A data nao pode ser no futuro');
  var valor = valorValido(p.valor);
  if (!valor) throw new Error('Valor invalido');
  var categoria = String(p.categoria || '').trim().slice(0, 60);
  if (!categoria) throw new Error('Faltou a categoria');
  var descricao = String(p.descricao || '').trim().slice(0, 200);

  var id = String(p.id || '');
  var linha;
  if (id) {
    var achado = acharLinha(s, function (l) { return String(l[0]) === id; });
    if (!achado || String(achado.valores[2]) === TIPOS_LANCAMENTO.saldoInicial) throw new Error('Lancamento nao encontrado');
    var divisaoDaLinha = String(achado.valores[1]);
    if (divisaoDaLinha !== divisao || !podeNaDivisao(divisaoDaLinha, pin)) return SEM_PERMISSAO_DIVISAO;
    linha = achado.indice;
  } else {
    id = novoId();
    linha = s.getLastRow() + 1;
  }
  gravarLancamento(s, linha, [id, divisao, TIPOS_LANCAMENTO[tipo], data, categoria, descricao, valor, agora()]);
  return { ok: true, id: id };
}

// Texto em tudo menos o valor: a data nao vira Date, e uma descricao que
// comece com "=" nao vira formula. O valor fica numero, pra quem abrir a
// planilha conseguir somar.
function gravarLancamento(s, linha, valores) {
  s.getRange(linha, 1, 1, 6).setNumberFormat('@');
  s.getRange(linha, 1, 1, CAB_CAIXINHA_FINANCEIRO.length).setValues([valores]);
}

function removerLancamentoCaixinha(p) {
  var s = aba(ABA_CAIXINHA_FINANCEIRO, CAB_CAIXINHA_FINANCEIRO);
  var id = String(p.id || '');
  var achado = acharLinha(s, function (l) { return String(l[0]) === id; });
  if (!id || !achado || String(achado.valores[2]) === TIPOS_LANCAMENTO.saldoInicial) throw new Error('Lancamento nao encontrado');
  if (!podeNaDivisao(String(achado.valores[1]), String(p.pin || ''))) return SEM_PERMISSAO_DIVISAO;
  s.deleteRow(achado.indice);
  return { ok: true };
}

// ---------- ENTRADA/SAIDA DE INTEGRANTES ----------
// Afastamento, retorno e desligamento, registrados pelo cadastro de membros
// do organizador; a entrada, pelo cadastro de um integrante novo (ver
// salvarMembro). Tudo vira uma linha no livro (aba Movimentacoes).

function estaAfastado(linhaMembro) {
  return String(linhaMembro[6] || '').trim().toLowerCase() === SITUACAO_AFASTADO.toLowerCase();
}

// 'yyyy-mm-dd' de verdade, ou hoje.
function dataOuHoje(v) {
  var t = String(v || '');
  return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd');
}

function anotarMovimento(data, divisao, membroId, nome, grau, tipo, motivo, dePara) {
  var s = aba(ABA_MOVIMENTOS, CAB_MOVIMENTOS);
  var range = s.getRange(s.getLastRow() + 1, 1, 1, CAB_MOVIMENTOS.length);
  // Texto: a data nao vira Date, e um motivo que comece com "=" nao vira formula.
  range.setNumberFormat('@');
  range.setValues([[novoId(), data, divisao, membroId, nome, grau, TIPOS_MOVIMENTO[tipo], motivo, agora(), dePara || '']]);
}

// Tira o integrante dos eventos que ainda nao encerraram. Sem isso, quem
// se afastou (ou saiu) ficaria "Aguardando" num evento aberto e levaria falta
// nao justificada no encerramento. Os eventos encerrados ficam como estao:
// sao historico, e os % deles nao podem mudar.
// soCategoria: so os eventos daquela divisao (a transferencia tira dos
// eventos da divisao antiga e deixa nos do Regional).
function tirarDosEventosAbertos(membroId, soCategoria) {
  var abertos = {};
  linhas(aba(ABA_EVENTOS, CAB_EVENTOS)).forEach(function (l) {
    if (l[0] && String(l[6]) !== 'encerrado' && (!soCategoria || categoriaDaLinha(l) === soCategoria)) abertos[String(l[0])] = true;
  });
  var tirados = 0;
  apagarLinhas(aba(ABA_PRESENCAS, CAB_PRESENCAS), function (l) {
    var sai = String(l[2]) === String(membroId) && abertos[String(l[0])];
    if (sai) tirados++;
    return sai;
  });
  // Os eventos de Batedor e Caveira sao da RJ4 inteira: so sai deles quem
  // sai de todos (afastamento, desligamento, transferencia pra fora). Nao
  // entram na conta de "tirados", que fala dos eventos do clube.
  if (!soCategoria) tirarDosEventosDeFuncaoAbertos(membroId);
  return tirados;
}

// So nas abas que existem - sair de um evento nao cria aba nenhuma.
function tirarDosEventosDeFuncaoAbertos(membroId) {
  var se = planilha().getSheetByName(ABA_FUNCOES_EVENTOS);
  var sp = planilha().getSheetByName(ABA_FUNCOES_PRESENCAS);
  if (!se || !sp) return;
  var abertos = {};
  linhas(se).forEach(function (l) { if (l[0] && String(l[6]) !== 'encerrado') abertos[String(l[0])] = true; });
  apagarLinhas(sp, function (l) { return String(l[1]) === String(membroId) && abertos[String(l[0])]; });
}

// tipo: 'afastamento' | 'retorno' | 'desligamento'. A divisao e a do
// cadastro do integrante, e o PIN e conferido contra ela: quem entrou pela
// Barra nao afasta nem desliga ninguem do Oeste.
function registrarMovimento(p) {
  var tipo = String(p.tipo || '');
  if (['afastamento', 'retorno', 'desligamento', 'transferencia'].indexOf(tipo) === -1) throw new Error('Movimentacao desconhecida');
  var s = aba(ABA_MEMBROS, CAB_MEMBROS);
  var achado = acharLinha(s, function (l) { return String(l[0]) === String(p.membroId || ''); });
  if (!achado) throw new Error('Integrante nao encontrado');
  var l = achado.valores;
  var divisao = CHAVE_POR_NOME_DIVISAO[String(l[3] || '')];
  if (!divisao) throw new Error('Integrante sem divisao no cadastro');
  if (!podeNaDivisao(divisao, String(p.pin || ''))) return SEM_PERMISSAO_DIVISAO;

  if (tipo === 'transferencia') return transferirMembro(p, s, achado, divisao);

  var afastado = estaAfastado(l);
  if (tipo === 'afastamento' && afastado) throw new Error('Este integrante ja esta afastado');
  if (tipo === 'retorno' && !afastado) throw new Error('Este integrante nao esta afastado');

  var data = dataOuHoje(p.data);
  var motivo = String(p.motivo || '').trim().slice(0, 300);
  var mid = String(l[0]), nome = String(l[1] || ''), grau = String(l[2] || '');
  var tirados = 0;

  if (tipo === 'afastamento') {
    var faixa = s.getRange(achado.indice, 7, 1, 2);
    faixa.setNumberFormat('@');
    faixa.setValues([[SITUACAO_AFASTADO, data]]);
    tirados = tirarDosEventosAbertos(mid);
  } else if (tipo === 'retorno') {
    s.getRange(achado.indice, 7, 1, 2).setValues([['', '']]);
  } else {
    // Desligar sai do cadastro, mas NAO apaga as presencas dos eventos
    // encerrados (o "Remover" apaga - e para cadastro feito errado). Assim os
    // % antigos nao mudam, e o nome dele continua nos relatorios desses eventos.
    tirados = tirarDosEventosAbertos(mid);
    s.deleteRow(achado.indice);
    // O historico fica; o dado pessoal da carteirinha, nao.
    apagarFicha(mid);
  }
  anotarMovimento(data, divisao, mid, nome, grau, tipo, motivo);
  // Desligado: a devolucao (colete, camisa) nas Pendencias do ADM.
  if (tipo === 'desligamento') anotarSugestaoPendenciaAdm('saida', { id: mid, nome: nome, divisao: String(l[3] || ''), grau: grau });
  return { ok: true, tipo: tipo, data: data, eventosAbertosTirados: tirados };
}

// Transferencia de divisao (19/10/2026). Quem transfere e a divisao de
// ORIGEM (ou o Regional, chave-mestra) - o PIN ja foi conferido contra ela.
//
// Dentro da RJ4 (p.destino = a chave da divisao nova): o cadastro muda de
// divisao com o MESMO ID, entao presencas, Insight, doacoes e caixinha
// continuam dele. O cargo e apagado (era da divisao antiga) e o grau fica
// "a confirmar" pela divisao nova. Sai dos eventos abertos da divisao
// antiga e entra como Aguardando nos abertos da nova, do dia da
// transferencia em diante - um evento de ontem ainda nao encerrado daria
// falta num evento de antes de ele chegar.
//
// Pra outra regional (p.regionalDestino e p.divisaoDestino, texto livre):
// sai do cadastro e de todos os eventos abertos, como no desligamento, e o
// historico fica.
function transferirMembro(p, s, achado, origem) {
  var l = achado.valores;
  var mid = String(l[0]), nome = String(l[1] || ''), grau = String(l[2] || '');
  var data = dataOuHoje(p.data);
  if (data > Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd')) throw new Error('A data nao pode ser no futuro');
  var motivo = String(p.motivo || '').trim().slice(0, 300);
  var destino = String(p.destino || '');

  if (destino) {
    if (ESCOPOS_VALIDOS.indexOf(destino) === -1) throw new Error('Divisao desconhecida');
    if (destino === origem) throw new Error('O integrante ja e desta divisao');
    // Divisao (4), funcoes (5, ficam) e cargo (6, sai).
    var faixa = s.getRange(achado.indice, 4, 1, 3);
    faixa.setNumberFormat('@');
    faixa.setValues([[ESCOPOS_NOME[destino], String(l[4] || ''), '']]);
    var pendente = s.getRange(achado.indice, 10);
    pendente.setNumberFormat('@');
    pendente.setValue('Sim');
    // Os eventos do Regional sao de todo mundo: quem sai do Regional pra uma
    // divisao continua neles.
    var tirados = origem === 'regional' ? 0 : tirarDosEventosAbertos(mid, origem);
    // Afastado nao entra em evento novo (a mesma regra de soAtivos no app).
    var colocados = estaAfastado(l) ? 0 : colocarNosEventosAbertos(mid, nome, destino, data);
    anotarMovimento(data, origem, mid, nome, grau, 'transferenciaSaida', motivo, ESCOPOS_NOME[destino]);
    anotarMovimento(data, destino, mid, nome, grau, 'transferenciaEntrada', motivo, ESCOPOS_NOME[origem]);
    return { ok: true, tipo: 'transferencia', data: data, destino: destino, eventosAbertosTirados: tirados, eventosAbertosColocados: colocados };
  }

  var regional = String(p.regionalDestino || '').trim().slice(0, 60);
  var divisaoFora = String(p.divisaoDestino || '').trim().slice(0, 60);
  if (!regional) throw new Error('Faltou a regional de destino');
  if (!divisaoFora) throw new Error('Faltou a divisao de destino');
  if (regional.replace(/\s/g, '').toUpperCase() === 'RJ4') throw new Error('Para a RJ4, escolha a divisao na lista');
  var tiradosFora = tirarDosEventosAbertos(mid);
  s.deleteRow(achado.indice);
  apagarFicha(mid);
  anotarMovimento(data, origem, mid, nome, grau, 'transferenciaSaida', motivo, regional + ' · ' + divisaoFora);
  return { ok: true, tipo: 'transferencia', data: data, destino: '', eventosAbertosTirados: tiradosFora };
}

// Poe o integrante como Aguardando nos eventos ainda abertos de uma
// divisao, com data a partir de `desde` (ou sem data). Quem ja esta num
// deles fica como esta.
function colocarNosEventosAbertos(membroId, nome, categoria, desde) {
  var eventos = [];
  linhas(aba(ABA_EVENTOS, CAB_EVENTOS)).forEach(function (l) {
    if (!l[0] || String(l[6]) === 'encerrado' || categoriaDaLinha(l) !== categoria) return;
    var dataEv = formatarData(l[2]);
    if (dataEv && dataEv < desde) return;
    eventos.push([String(l[0]), String(l[1] || '')]);
  });
  if (!eventos.length) return 0;
  var s = aba(ABA_PRESENCAS, CAB_PRESENCAS);
  var jaEsta = {};
  linhas(s).forEach(function (l) { if (String(l[2]) === String(membroId)) jaEsta[String(l[0])] = true; });
  var novas = eventos.filter(function (ev) { return !jaEsta[ev[0]]; }).map(function (ev) {
    return [ev[0], ev[1], membroId, nome, STATUS_ROTULO.aguardando, 'Nao', 'Nao', 'Nao', agora()];
  });
  if (novas.length) s.getRange(s.getLastRow() + 1, 1, novas.length, CAB_PRESENCAS.length).setValues(novas);
  return novas.length;
}

// O "Confirmar grau" de quem chegou por transferencia: a divisao nova
// confere o grau (e o cargo, nos graus VI e V) e o lembrete sai. O PIN e
// conferido contra a divisao ATUAL do integrante.
function confirmarGrau(p) {
  var s = aba(ABA_MEMBROS, CAB_MEMBROS);
  var achado = acharLinha(s, function (l) { return String(l[0]) === String(p.membroId || ''); });
  if (!achado) throw new Error('Integrante nao encontrado');
  var divisao = CHAVE_POR_NOME_DIVISAO[String(achado.valores[3] || '')];
  if (!divisao) throw new Error('Integrante sem divisao no cadastro');
  if (!podeNaDivisao(divisao, String(p.pin || ''))) return SEM_PERMISSAO_DIVISAO;
  var grau = String(p.grau || '').trim();
  if (grau && ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'].indexOf(grau) === -1) throw new Error('Grau invalido');
  // Cargo so existe nos graus VI e V (ver CARGOS no js/nucleo/config.js).
  var cargo = grau === 'VI' || grau === 'V' ? String(p.cargo || '').trim().slice(0, 60) : '';
  s.getRange(achado.indice, 3).setValue(grau);
  s.getRange(achado.indice, 6).setValue(cargo);
  s.getRange(achado.indice, 10).setValue('');
  return { ok: true, grau: grau, cargo: cargo };
}

// O livro de uma divisao, do mais recente pro mais antigo. Pelo Regional
// (divisao = 'regional') vem o livro inteiro, de todas as divisoes - e o
// quadro comparativo; por isso ali so o PIN do Regional vale.
//
// Quem foi REMOVIDO (cadastro feito errado) nao conta: o Remover ja apaga o
// livro dele, e esta conferencia pega quem foi removido antes disso. Removido
// e quem nao esta mais em Membros e nunca teve desligamento - o desligado
// tambem saiu de Membros, mas tem o Desligamento no livro, e continua.
function lerMovimentos(divisao, pin) {
  if (!podeNaDivisao(divisao, pin)) return SEM_PERMISSAO_DIVISAO;
  var todas = divisao === 'regional';
  var livro = linhas(aba(ABA_MOVIMENTOS, CAB_MOVIMENTOS));
  var existe = {};
  linhas(aba(ABA_MEMBROS, CAB_MEMBROS)).forEach(function (l) { if (l[0]) existe[String(l[0])] = true; });
  // Quem saiu da RJ4 por transferencia tambem nao esta em Membros, e
  // continua - igual ao desligado.
  livro.forEach(function (l) {
    var t = String(l[6]);
    if (t === TIPOS_MOVIMENTO.desligamento || t === TIPOS_MOVIMENTO.transferenciaSaida) existe[String(l[3])] = true;
  });
  var movimentos = livro
    .filter(function (l) { return l[0] && (todas || String(l[2]) === divisao) && existe[String(l[3])]; })
    .map(function (l) {
      var tipo = '';
      Object.keys(TIPOS_MOVIMENTO).forEach(function (k) { if (TIPOS_MOVIMENTO[k] === String(l[6])) tipo = k; });
      return {
        id: String(l[0]), data: formatarData(l[1]), divisao: String(l[2] || ''),
        membroId: String(l[3] || ''), nome: String(l[4] || ''), grau: String(l[5] || ''),
        tipo: tipo, motivo: String(l[7] || ''),
        // Na transferencia: pra onde foi (saida) ou de onde veio (entrada).
        dePara: String(l[9] || '')
      };
    })
    .filter(function (m) { return m.tipo; })
    .sort(function (a, b) { return (b.data || '').localeCompare(a.data || ''); });
  return { ok: true, movimentos: movimentos };
}

// ---------- FORMULARIO OFICIAL DAS ACOES SOCIAIS (04/12/2026) ----------
// O clube registra toda Acao Social num formulario do Google, que cai numa
// planilha de todas as regionais (aberta pelo link). O Social Regional monta
// o relatorio dele com ela; o Painel Social le daqui so as linhas da RJ4,
// pra o relatorio do app bater com o da planilha.
//   - So LE: nada e escrito na planilha deles.
//   - So a Rio de Janeiro 4, so acoes de FORM_SOCIAL_DESDE em diante, e
//     SEM o e-mail de quem enviou.
//   - Guarda na aba FormularioSocial, reescrita inteira a cada busca (a
//     planilha deles manda: linha corrigida ou apagada la, muda aqui).
//   - Busca uma vez por dia, no gatilho da madrugada, e no "Buscar agora"
//     do Painel. Cada busca vira uma linha no Registro.
//   - Nada do app le esta aba alem do Painel Social: nao conta em rank,
//     relatorio nem obrigatoriedade.
// Mexer em endereco de fora pede uma autorizacao a mais: na primeira vez,
// rodar o "Buscar o formulario oficial agora" (menu da planilha) e aceitar.
var FORM_SOCIAL_PLANILHA = '1k3GBsA3E8IHTBNByWZz895RLvM0FgyHrgDIKl0szha4';
var FORM_SOCIAL_GID = '494771071';
var FORM_SOCIAL_REGIONAL = 'Rio de Janeiro 4';
var FORM_SOCIAL_DESDE = '2026-12-01';
var ABA_FORM_SOCIAL = 'FormularioSocial';
var CAB_FORM_SOCIAL = ['ID', 'Data', 'Divisao', 'Social', 'Interna/Externa', 'Tipo', 'Descricao', 'Enviado em', 'Buscado em'];
var PROP_FORM_SOCIAL_BUSCA = 'FORM_SOCIAL_BUSCA';
// As colunas do formulario, achadas pelo nome do cabecalho (o comeco do
// nome, sem acento e minusculo) - a ordem pode mudar la sem quebrar aqui.
// O e-mail nao esta na lista: nunca e lido.
var COLUNAS_FORM_SOCIAL = { enviado: 'carimbo', data: 'data da acao', regional: 'regional', divisao: 'divisao',
  social: 'nome do social', interna: 'acao interna', tipo: 'tipo da acao', descricao: 'descricao da acao' };
// A divisao e digitada a mao ("Oeste RJ 4", "Barra da tijuca", "Acao
// Regional"...): vale o primeiro pedaco que bater. A Leste saiu da RJ4 e
// fica de fora, como qualquer outro texto que nao bata.
var DIVISOES_FORM_SOCIAL = [['oeste', 'oeste'], ['barra', 'barra'], ['recreio', 'recreio'], ['curicica', 'curicica'],
  ['taquara', 'taquara'], ['gardenia', 'gardenia'], ['regional', 'regional'], ['rj4', 'regional'], ['rj 4', 'regional']];

// Um CSV inteiro numa lista de linhas: aspas, aspas dobradas e quebra de
// linha dentro do campo (a descricao tem varias).
function lerCsv(texto) {
  var linhasCsv = [], linha = [], campo = '', aspas = false;
  texto = String(texto || '').replace(/^\uFEFF/, '');
  for (var i = 0; i < texto.length; i++) {
    var c = texto.charAt(i);
    if (aspas) {
      if (c === '"') {
        if (texto.charAt(i + 1) === '"') { campo += '"'; i++; } else aspas = false;
      } else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === ',') { linha.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto.charAt(i + 1) === '\n') i++;
      linha.push(campo); linhasCsv.push(linha); linha = []; campo = '';
    } else campo += c;
  }
  if (campo || linha.length) { linha.push(campo); linhasCsv.push(linha); }
  return linhasCsv;
}

// { enviado: 0, data: 2, ... } a partir do cabecalho, ou null se faltar uma.
function colunasDoFormulario(cabecalho) {
  var nomes = (cabecalho || []).map(function (h) { return chaveDoItem(String(h || '').replace(/[:?]/g, '')); });
  var cols = {};
  for (var k in COLUNAS_FORM_SOCIAL) {
    var i = -1;
    for (var j = 0; j < nomes.length; j++) { if (nomes[j].indexOf(COLUNAS_FORM_SOCIAL[k]) === 0) { i = j; break; } }
    if (i === -1) return null;
    cols[k] = i;
  }
  return cols;
}

function divisaoDoFormulario(texto) {
  var t = chaveDoItem(texto);
  for (var i = 0; i < DIVISOES_FORM_SOCIAL.length; i++) {
    if (t.indexOf(DIVISOES_FORM_SOCIAL[i][0]) !== -1) return DIVISOES_FORM_SOCIAL[i][1];
  }
  return '';
}

function isoValido(a, m, d) {
  var dt = new Date(a, m - 1, d);
  if (dt.getFullYear() !== a || dt.getMonth() !== m - 1 || dt.getDate() !== d) return '';
  return a + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d;
}

// O carimbo vem de dois jeitos: '01/12/2026 12:19:36' (dia/mes, com zero) e
// '1/22/2026 16:05:12' (mes/dia, sem zero). Devolve 'aaaa-mm-dd' ou ''.
function carimboDoFormulario(texto) {
  var m = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(texto || ''));
  if (!m) return '';
  var a = Number(m[1]), b = Number(m[2]), ano = Number(m[3]);
  if (b > 12) return isoValido(ano, a, b);
  return a > 12 || m[1].length === 2 ? isoValido(ano, b, a) : isoValido(ano, a, b);
}

// A data da acao vem sem o ano ('29/11'), as vezes com ('29/11/2026'). Sem
// ano, vale o que deixa a acao mais perto de quando o formulario foi
// enviado (uma acao de 30/12 enviada em janeiro e do ano anterior) - mas
// nunca mais de FORM_SOCIAL_FUTURO dias depois dele: o formulario e de acao
// feita ou quase. Sem carimbo (o gviz apaga os do formato americano), a
// referencia e hoje, e um '22/01' antigo nao vira janeiro do ano que vem.
var FORM_SOCIAL_FUTURO = 31;
function dataDoFormulario(texto, referencia) {
  var m = /(\d{1,2})\s*[\/.\-]\s*(\d{1,2})(?:\s*[\/.\-]\s*(\d{2,4}))?/.exec(String(texto || ''));
  if (!m) return referencia;
  var d = Number(m[1]), mes = Number(m[2]);
  if (m[3]) return isoValido(m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]), mes, d);
  var anoRef = Number(referencia.slice(0, 4));
  var melhor = '', distancia = Infinity;
  [anoRef - 1, anoRef, anoRef + 1].forEach(function (ano) {
    var iso = isoValido(ano, mes, d);
    if (!iso || diasEntreDatas(referencia, iso) > FORM_SOCIAL_FUTURO) return;
    var dist = Math.abs(diasEntreDatas(referencia, iso));
    if (dist < distancia) { melhor = iso; distancia = dist; }
  });
  return melhor;
}

function baixarCsv(url) {
  var resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
  var texto = resp.getContentText('UTF-8');
  if (resp.getResponseCode() !== 200 || /^\s*</.test(texto)) {
    throw new Error('A planilha do formulário não abriu pelo link (código ' + resp.getResponseCode() + ') - pode ter sido fechada');
  }
  return lerCsv(texto);
}

// As linhas da planilha deles. Primeiro pede ao Google so as da RJ4 (uns
// 30 KB, em vez dos 11 MB da planilha inteira); se as colunas mudaram de
// lugar, baixa tudo e filtra aqui.
function linhasDoFormulario() {
  var base = 'https://docs.google.com/spreadsheets/d/' + FORM_SOCIAL_PLANILHA;
  var filtradas = baixarCsv(base + '/gviz/tq?tqx=out:csv&gid=' + FORM_SOCIAL_GID
    + '&tq=' + encodeURIComponent("select * where D = '" + FORM_SOCIAL_REGIONAL + "'"));
  var cols = colunasDoFormulario(filtradas[0]);
  if (cols && cols.regional === 3) return { linhas: filtradas.slice(1), cols: cols };
  var todas = baixarCsv(base + '/export?format=csv&gid=' + FORM_SOCIAL_GID);
  cols = colunasDoFormulario(todas[0]);
  if (!cols) throw new Error('O formulário mudou: não achei as colunas de sempre (data, regional, divisão, tipo, descrição)');
  return { linhas: todas.slice(1), cols: cols };
}

// Busca, filtra e regrava a aba. Lanca se nao der.
function buscarFormularioSocial() {
  var lido = linhasDoFormulario();
  var c = lido.cols;
  var hoje = Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd');
  var quando = quandoAgoraRegistro();
  var regional = chaveDoItem(FORM_SOCIAL_REGIONAL);
  var novas = [], semDivisao = 0, vistos = {};
  lido.linhas.forEach(function (l) {
    if (chaveDoItem(l[c.regional] || '') !== regional) return;
    var enviadoEm = String(l[c.enviado] || '').trim();
    var data = dataDoFormulario(l[c.data], carimboDoFormulario(enviadoEm) || hoje);
    if (!data || data < FORM_SOCIAL_DESDE) return;
    var divisao = divisaoDoFormulario(l[c.divisao]);
    if (!divisao) { semDivisao++; return; }
    var id = [enviadoEm, divisao, data, linhaCurta(l[c.social], 60)].join('|');
    if (vistos[id]) id += '|' + novas.length;
    vistos[id] = true;
    novas.push([id, data, divisao, linhaCurta(l[c.social], 60), linhaCurta(l[c.interna], 40), linhaCurta(l[c.tipo], 120),
      String(l[c.descricao] || '').replace(/\r\n/g, '\n').trim().slice(0, 1500), enviadoEm, quando]);
  });
  novas.sort(function (a, b) { return a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0; });

  var s = aba(ABA_FORM_SOCIAL, CAB_FORM_SOCIAL);
  var antes = {};
  linhas(s).forEach(function (l) { if (l[0]) antes[String(l[0])] = true; });
  var novos = novas.filter(function (l) { return !antes[l[0]]; }).length;
  if (s.getLastRow() > 1) s.getRange(2, 1, s.getLastRow() - 1, CAB_FORM_SOCIAL.length).clearContent();
  if (novas.length) {
    var range = s.getRange(2, 1, novas.length, CAB_FORM_SOCIAL.length);
    range.setNumberFormat('@');
    range.setValues(novas);
  }
  PropertiesService.getScriptProperties().setProperty(PROP_FORM_SOCIAL_BUSCA, quando);
  var r = lerFormularioSocial();
  r.total = novas.length;
  r.novos = novos;
  r.semDivisao = semDivisao;
  return r;
}

function detalheDaBuscaDoFormulario(r) {
  return [r.total + (r.total === 1 ? ' ação' : ' ações') + ' da RJ4 desde ' + formatarDataBR(FORM_SOCIAL_DESDE),
    r.novos ? r.novos + (r.novos === 1 ? ' nova' : ' novas') : 'nada novo',
    r.semDivisao ? r.semDivisao + ' sem divisão da RJ4 (ficaram de fora)' : ''].filter(function (x) { return x; }).join(' · ');
}

// A da madrugada: nunca lanca, e anota no Registro (certo ou errado).
function buscarFormularioSocialAutomatico() {
  var r;
  try { r = comTrava(buscarFormularioSocial); } catch (e) { r = { ok: false, erro: String(e && e.message || e) }; }
  try {
    gravarNoRegistro([quandoAgoraRegistro(), 'Formulário oficial', 'Automático', r.ok ? detalheDaBuscaDoFormulario(r) : 'não foi buscado',
      r.ok ? 'OK' : 'Erro', r.ok ? '' : r.erro, '']);
  } catch (e) { Logger.log('Registro falhou: ' + e); }
  return r;
}

// O que o Painel Social le: as acoes guardadas e quando foi a ultima busca.
function lerFormularioSocial() {
  var s = planilha().getSheetByName(ABA_FORM_SOCIAL);
  var acoes = s ? linhas(s).filter(function (l) { return l[0]; }).map(function (l) {
    return { id: String(l[0]), data: formatarData(l[1]), divisao: String(l[2] || ''), social: String(l[3] || ''),
      interna: String(l[4] || ''), tipo: String(l[5] || ''), descricao: String(l[6] || ''), enviadoEm: String(l[7] || '') };
  }) : [];
  return { ok: true, acoes: acoes, desde: FORM_SOCIAL_DESDE,
    buscadoEm: PropertiesService.getScriptProperties().getProperty(PROP_FORM_SOCIAL_BUSCA) || '' };
}

// Pelo menu da planilha: busca na hora (e, na primeira vez, e o que pede a
// autorizacao pra acessar o endereco de fora).
function buscarFormularioSocialManual() {
  var r = buscarFormularioSocialAutomatico();
  SpreadsheetApp.getUi().alert(r.ok
    ? 'Formulário oficial buscado: ' + detalheDaBuscaDoFormulario(r) + '.'
    : 'O formulário não foi buscado.\n\nMotivo: ' + r.erro);
}

// ---------- O CADERNO DO PAINEL SOCIAL (07/12/2026) ----------
// O que o Social Regional registra no ➕ do Painel Social e so controle dele:
// a Acao Social de uma divisao (pra contar quantas cada uma fez no mes) ou a
// Reuniao dos sociais, com a ATA. Nao e evento: fica nesta aba, que so o
// Painel le. Por isso nao aparece em calendario, tela inicial, mural,
// Doacoes, Eventos, Obrigatoriedades nem em conta nenhuma, e nao tem
// convocado, presenca nem encerramento (decisao do Social Regional).
// Ate 07/12/2026 o ➕ criava um evento de verdade (marca foraDoRank); o
// painelSocialMigrar traz esses eventos pra ca e apaga o evento.
var ABA_PAINEL_SOCIAL = 'PainelSocial';
var CAB_PAINEL_SOCIAL = ['ID', 'O que', 'Divisao', 'Nome', 'Data', 'Horario', 'Local', 'Detalhes', 'Situacao', 'ATA',
  'Criado em', 'Atualizado em', 'Evento de origem'];
var O_QUE_PAINEL_SOCIAL = ['acao', 'reuniao'];
var SITUACOES_PAINEL_SOCIAL = ['marcada', 'realizada'];
var MAX_ATA_PAINEL_SOCIAL = 20000;

function exigirRegionalPainelSocial(p) {
  if (String((p && p.escopo) || '') !== 'regional') throw new Error('O Painel Social e exclusivo do Regional');
}

// Texto que guarda as quebras de linha (detalhes, ATA), sem os espacos das pontas.
function textoComLinhas(v, max) {
  return String(v === undefined || v === null ? '' : v).replace(/\r\n?/g, '\n').trim().slice(0, max);
}

function registroDoPainel(l) {
  return {
    id: String(l[0]), oQue: String(l[1] || 'acao'), divisao: String(l[2] || ''), nome: String(l[3] || ''),
    data: formatarData(l[4]), horario: String(l[5] || ''), local: String(l[6] || ''), detalhes: String(l[7] || ''),
    situacao: String(l[8] || 'marcada'), ata: String(l[9] || ''), eventoOrigem: String(l[12] || '')
  };
}

function lerPainelSocial(p) {
  exigirRegionalPainelSocial(p);
  var s = planilha().getSheetByName(ABA_PAINEL_SOCIAL);
  var registros = s ? linhas(s).filter(function (l) { return l[0]; }).map(registroDoPainel) : [];
  return { ok: true, registros: registros };
}

// Cria ou corrige um registro. A reuniao e sempre do Regional; a ATA so
// muda quando vem no pedido (o Salvar do formulario nao apaga a ATA).
function salvarPainelSocial(p) {
  exigirRegionalPainelSocial(p);
  var oQue = String(p.oQue || '');
  if (O_QUE_PAINEL_SOCIAL.indexOf(oQue) === -1) throw new Error('Diga se e Acao Social ou reuniao');
  var divisao = oQue === 'reuniao' ? 'regional' : String(p.divisao || '');
  if (ESCOPOS_VALIDOS.indexOf(divisao) === -1) throw new Error('Escolha a divisao');
  var nome = linhaCurta(p.nome, 120);
  if (!nome) throw new Error('Escreva o nome');
  var data = dataISOValidaEstoqueAdm(p.data);
  if (!data) throw new Error('A data precisa estar completa');
  var horario = String(p.horario || '');
  if (horario && !/^([01]\d|2[0-3]):[0-5]\d$/.test(horario)) throw new Error('Horario invalido');
  var situacao = SITUACOES_PAINEL_SOCIAL.indexOf(String(p.situacao || '')) !== -1 ? String(p.situacao) : 'marcada';

  var s = aba(ABA_PAINEL_SOCIAL, CAB_PAINEL_SOCIAL);
  var id, indice, ata = '', criadoEm = agora(), origem = '';
  if (p.id) {
    var achado = acharLinha(s, function (l) { return String(l[0]) === String(p.id); });
    if (!achado) throw new Error('Registro nao encontrado');
    id = String(p.id); indice = achado.indice;
    ata = String(achado.valores[9] || ''); criadoEm = String(achado.valores[10] || '') || criadoEm;
    origem = String(achado.valores[12] || '');
  } else {
    id = novoId(); indice = s.getLastRow() + 1;
  }
  if (p.ata !== undefined) ata = textoComLinhas(p.ata, MAX_ATA_PAINEL_SOCIAL);
  gravarLinhaComoTexto(s, indice, [id, oQue, divisao, nome, data, horario, linhaCurta(p.local, 200),
    textoComLinhas(p.detalhes, 600), situacao, oQue === 'reuniao' ? ata : '', criadoEm, agora(), origem]);
  return { ok: true, id: id };
}

function removerPainelSocial(p) {
  exigirRegionalPainelSocial(p);
  var s = aba(ABA_PAINEL_SOCIAL, CAB_PAINEL_SOCIAL);
  if (!acharLinha(s, function (l) { return String(l[0]) === String(p.id || ''); })) throw new Error('Registro nao encontrado');
  apagarLinhas(s, function (l) { return String(l[0]) === String(p.id); });
  return { ok: true };
}

// O evento antigo do ➕ (marca foraDoRank + Acao Social ou reuniao dos sociais).
function chamadaDoEventoDoPainel(l) {
  if (!eventoForaDoRank(l)) return null;
  var c = parseOuVazio(String(l[11] || ''), null);
  if (!c || typeof c !== 'object') return null;
  if (String(l[9]) === 'Ação Social') return c;
  if (String(l[9]) === 'Reunião' && c.reuniaoSociais === true) return c;
  return null;
}

// Traz pro caderno os eventos que o ➕ criou ate 07/12/2026 e apaga cada
// evento (com as respostas), do mesmo jeito do Excluir. Rodar de novo nao
// duplica: o evento ja trazido (coluna "Evento de origem") so e apagado.
function migrarPainelSocial(p) {
  exigirRegionalPainelSocial(p);
  var s = aba(ABA_PAINEL_SOCIAL, CAB_PAINEL_SOCIAL);
  var jaTrazidos = {};
  linhas(s).forEach(function (l) { if (l[12]) jaTrazidos[String(l[12])] = true; });
  var doPainel = linhas(aba(ABA_EVENTOS, CAB_EVENTOS)).filter(function (l) { return l[0] && chamadaDoEventoDoPainel(l); });
  var trazidos = 0;
  doPainel.forEach(function (l) {
    var eid = String(l[0]);
    if (!jaTrazidos[eid]) {
      var c = chamadaDoEventoDoPainel(l);
      var reuniao = String(l[9]) === 'Reunião';
      gravarLinhaComoTexto(s, s.getLastRow() + 1, [novoId(), reuniao ? 'reuniao' : 'acao', reuniao ? 'regional' : categoriaDaLinha(l),
        String(l[1] || ''), formatarData(l[2]), formatarHorario(l[3]), String(c.destino || l[4] || ''),
        String(l[5] || ''), String(l[6]) === 'encerrado' ? 'realizada' : 'marcada', reuniao ? String(c.ata || '') : '',
        agora(), agora(), eid]);
      trazidos++;
    }
    removerEvento(eid);
  });
  return { ok: true, trazidos: trazidos, apagados: doPainel.length };
}

// ---------- BACKUP AUTOMATICO (04/12/2026) ----------
// A planilha e o unico lugar onde estao os dados do clube, e ninguem mais
// olha pra ela: se algo apagar ou estragar dados, pode passar semanas sem
// ninguem perceber. Por isso, uma vez por semana, uma copia inteira vai pra
// pasta "Backups do app" no Drive do dono, e ficam so as 8 ultimas (as mais
// velhas vao pra lixeira do Drive, que ainda segura 30 dias).
//
// Quem chama e o gatilho da madrugada (encerrarEventosVencidos), que roda
// todo dia: so copia quando o ultimo backup que DEU CERTO tem 7 dias ou mais.
// Se falhar, tenta de novo na madrugada seguinte. Certo ou errado, fica uma
// linha no Registro ("Backup da planilha"), entao uma falha aparece no
// "So erros" do app.
//
// Mexer no Drive pede uma autorizacao a mais: na primeira vez, rodar o
// "Fazer backup agora" (menu da planilha) e aceitar.
var BACKUP_PASTA = 'Backups do app';
var BACKUP_PREFIXO = 'Backup ';
var BACKUP_DIAS = 7;
var BACKUP_GUARDAR = 8;
var PROP_BACKUP_ULTIMO = 'BACKUP_ULTIMO';
var PROP_BACKUP_PASTA = 'BACKUP_PASTA_ID';

// Dias inteiros entre duas datas 'aaaa-mm-dd'.
function diasEntreDatas(de, ate) {
  var a = de.split('-'), b = ate.split('-');
  var da = Date.UTC(+a[0], +a[1] - 1, +a[2]), db = Date.UTC(+b[0], +b[1] - 1, +b[2]);
  return Math.round((db - da) / 86400000);
}

// O que a madrugada chama: faz o backup so se ja passou uma semana.
function backupSePreciso() {
  var hoje = Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd');
  var ultimo = PropertiesService.getScriptProperties().getProperty(PROP_BACKUP_ULTIMO) || '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(ultimo) && diasEntreDatas(ultimo, hoje) < BACKUP_DIAS) {
    return { ok: true, feito: false, ultimo: ultimo };
  }
  return fazerBackup();
}

// Faz o backup agora, sem olhar a data. Nunca derruba quem chamou: o erro
// volta na resposta e vai pro Registro.
function fazerBackup() {
  var props = PropertiesService.getScriptProperties();
  var hoje = Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd');
  try {
    var ss = planilha();
    var pasta = pastaDeBackup(props);
    var nome = BACKUP_PREFIXO + hoje + ' - ' + ss.getName();
    DriveApp.getFileById(ss.getId()).makeCopy(nome, pasta);
    props.setProperty(PROP_BACKUP_ULTIMO, hoje);
    var apagados = apagarBackupsAntigos(pasta);
    anotarBackupNoRegistro(nome + (apagados ? ' · ' + apagados + ' antigo(s) pra lixeira' : ''), '');
    return { ok: true, feito: true, nome: nome, apagados: apagados };
  } catch (e) {
    var erro = String(e && e.message || e);
    try { anotarBackupNoRegistro('não foi feito', erro); } catch (e2) { Logger.log('Registro falhou: ' + e2); }
    return { ok: false, feito: false, erro: erro };
  }
}

// A pasta: a que ja foi usada (guardada pelo ID, pra sobreviver a uma troca
// de nome), senao a que tem o nome, senao uma nova.
function pastaDeBackup(props) {
  var id = props.getProperty(PROP_BACKUP_PASTA);
  if (id) {
    try {
      var guardada = DriveApp.getFolderById(id);
      if (!guardada.isTrashed()) return guardada;
    } catch (e) { /* apagada de vez: cai pra baixo */ }
  }
  var achadas = DriveApp.getFoldersByName(BACKUP_PASTA);
  var pasta = achadas.hasNext() ? achadas.next() : DriveApp.createFolder(BACKUP_PASTA);
  props.setProperty(PROP_BACKUP_PASTA, pasta.getId());
  return pasta;
}

// Fica so com as BACKUP_GUARDAR mais novas. So mexe no que o backup criou
// (nome comecando com "Backup "): outro arquivo posto na pasta fica.
function apagarBackupsAntigos(pasta) {
  var copias = [];
  var it = pasta.getFiles();
  while (it.hasNext()) {
    var f = it.next();
    if (String(f.getName()).indexOf(BACKUP_PREFIXO) === 0 && !f.isTrashed()) copias.push(f);
  }
  copias.sort(function (a, b) { return b.getDateCreated().getTime() - a.getDateCreated().getTime(); });
  var velhas = copias.slice(BACKUP_GUARDAR);
  velhas.forEach(function (f) { f.setTrashed(true); });
  return velhas.length;
}

function anotarBackupNoRegistro(detalhe, erro) {
  gravarNoRegistro([quandoAgoraRegistro(), 'Backup da planilha', 'Automático', detalhe,
    erro ? 'Erro' : 'OK', erro, '']);
}

// Pelo menu da planilha: forca um backup na hora (e, na primeira vez, e o
// que pede a autorizacao do Drive).
function fazerBackupManual() {
  var r = fazerBackup();
  SpreadsheetApp.getUi().alert(r.ok
    ? 'Backup feito: "' + r.nome + '", na pasta "' + BACKUP_PASTA + '" do seu Drive.'
      + (r.apagados ? '\n\n' + r.apagados + ' backup(s) antigo(s) foram pra lixeira (ficam só os ' + BACKUP_GUARDAR + ' mais novos).' : '')
    : 'O backup não foi feito.\n\nMotivo: ' + r.erro);
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Confirmacao MC')
    .addItem('Encerrar eventos vencidos agora', 'encerrarEventosVencidosManual')
    .addItem('Ligar o encerramento automatico', 'instalarGatilhoDeEncerramentoManual')
    .addItem('Fazer backup agora', 'fazerBackupManual')
    .addItem('Buscar o formulario oficial agora', 'buscarFormularioSocialManual')
    .addToUi();
}

// Le um JSON gravado numa celula; vazio ou quebrado vira o padrao.
function parseOuVazio(texto, padrao) {
  if (!texto) return padrao;
  try { return JSON.parse(texto); } catch (e) { return padrao; }
}

// 'aaaa-mm-dd' -> 'dd/mm/aaaa' (o detalhe do Registro).
function formatarDataBR(iso) {
  var p = String(iso).split('-');
  return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(iso);
}

// ---------- INSIGHTS ----------
// Rodadas feitas algumas vezes por semana, so com membros de divisao
// (Regional RJ4 fica de fora - quem faz insight e a base, nao a diretoria
// regional). Nem todo mundo participa - quem foi removido entra em
// InsightExcluidos; por padrao (sem linha la) todo membro de divisao
// participa, entao um membro novo ja cai na lista sem passo nenhum.
//
// Regra do clube (07/12/2026): quem chega ao grau VIII nao faz mais
// Insight. So os graus IX e X fazem. Mudou o grau no cadastro, ele sai das
// rodadas NOVAS - as antigas ficam como estao (cada rodada guarda a propria
// lista), entao o historico dele continua. Grau em branco continua
// participando: e cadastro incompleto, nao uma promocao.
var GRAUS_DO_INSIGHT = ['IX', 'X'];
function grauFazInsight(grau) {
  var g = String(grau || '').trim().toUpperCase();
  return !g || GRAUS_DO_INSIGHT.indexOf(g) !== -1;
}

function membrosElegiveisInsight() {
  var excluidos = {};
  linhas(aba(ABA_INSIGHT_EXCLUIDOS, CAB_INSIGHT_EXCLUIDOS)).forEach(function (l) {
    if (l[0]) excluidos[String(l[0])] = true;
  });
  var nomeRegional = ESCOPOS_NOME.regional;
  // Afastado nao entra em rodada nova; volta sozinho no Retorno.
  return lerMembros().filter(function (m) {
    return m.divisao !== nomeRegional && !excluidos[m.id] && m.situacao !== 'afastado' && grauFazInsight(m.grau);
  });
}

// Uma rodada = uma linha em InsightRodadas + uma linha por membro elegivel
// em InsightPresencas, tudo em lote (uma unica escrita por aba) - mesmo
// motivo do ajustarParticipantes: um membro de cada vez, com quase 100
// membros, arrisca timeout e leitura no meio da escrita.
// dataEscolhida (opcional): 'yyyy-mm-dd' pra registrar uma rodada atrasada
// com a data certa, em vez da data de hoje - ver "Registrar com outra data"
// no index.html. Vazio ou formato invalido cai no dia de hoje, igual sempre foi.
function salvarInsightRodada(marcacoes, dataEscolhida) {
  var elegiveis = membrosElegiveisInsight();
  if (!elegiveis.length) throw new Error('Nenhum membro elegivel para o insight');

  var id = novoId();
  var dataValida = /^\d{4}-\d{2}-\d{2}$/.test(String(dataEscolhida || ''));
  var dataIso = dataValida ? dataEscolhida : Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd');
  aba(ABA_INSIGHT_RODADAS, CAB_INSIGHT_RODADAS).appendRow([id, dataIso, agora()]);

  var totalSim = 0;
  var linhasPresenca = elegiveis.map(function (m) {
    var fez = !!(marcacoes && marcacoes[m.id]);
    if (fez) totalSim++;
    return [id, m.id, m.nome, m.divisao, fez ? 'Sim' : 'Nao'];
  });
  var s = aba(ABA_INSIGHT_PRESENCAS, CAB_INSIGHT_PRESENCAS);
  s.getRange(s.getLastRow() + 1, 1, linhasPresenca.length, CAB_INSIGHT_PRESENCAS.length).setValues(linhasPresenca);

  var percentual = Math.round((totalSim / elegiveis.length) * 100);
  return { ok: true, id: id, percentual: percentual, totalSim: totalSim, totalElegiveis: elegiveis.length };
}

function divisaoDoMembro(id) {
  var achado = acharLinha(aba(ABA_MEMBROS, CAB_MEMBROS), function (l) { return String(l[0]) === String(id); });
  return achado ? String(achado.valores[3] || '') : '';
}

// Corrige uma rodada que ja foi registrada - marcacao errada sem querer, um
// integrante que respondeu depois, ou alguem que foi contado por engano
// (ou faltou contar). membroIds e a lista final de quem deve continuar
// nessa rodada - comparada com quem ja tem linha ali, decide quem entra
// (linha nova), quem sai (linha apagada) e quem so tem o "Fez" atualizado.
// Sem isso, "ajustar" so servia pra corrigir Sim/Nao de quem ja estava
// contado, nunca pra corrigir a propria lista de quem participou.
// A data da rodada tambem se corrige aqui (02/12/2026): vazia = fica a que
// estava. Conferida antes de mexer em qualquer linha, como a lista.
function ajustarInsightRodada(id, marcacoes, membroIds, novaData) {
  if (!id) throw new Error('Faltou o ID da rodada');
  if (novaData && !/^\d{4}-\d{2}-\d{2}$/.test(novaData)) throw new Error('Data da rodada invalida');
  if (novaData && novaData > Utilities.formatDate(new Date(), fuso(), 'yyyy-MM-dd')) throw new Error('A data da rodada nao pode ser no futuro');
  var sRodadas = aba(ABA_INSIGHT_RODADAS, CAB_INSIGHT_RODADAS);
  var achada = acharLinha(sRodadas, function (l) { return String(l[0]) === String(id); });
  if (!achada) throw new Error('Rodada nao encontrada');
  // Confere ANTES de apagar linha nenhuma - senao uma tentativa de deixar a
  // rodada vazia (ex: removeu todo mundo sem querer) apagava tudo e so
  // depois avisava do erro, com o estrago ja feito.
  if (!membroIds || !membroIds.length) throw new Error('A rodada precisa ficar com pelo menos 1 integrante');
  var s = aba(ABA_INSIGHT_PRESENCAS, CAB_INSIGHT_PRESENCAS);

  var desejados = {};
  (membroIds || []).forEach(function (mid) { desejados[String(mid)] = true; });

  // Sai da rodada quem nao esta mais na lista desejada - continua contado
  // normalmente em qualquer outra rodada, so sai desta.
  apagarLinhas(s, function (l) {
    return String(l[0]) === String(id) && !desejados[String(l[1])];
  });

  var existentes = {};
  linhas(s).forEach(function (l) {
    if (String(l[0]) === String(id)) existentes[String(l[1])] = true;
  });

  // Entra na rodada quem esta na lista desejada mas ainda nao tinha linha.
  var linhasNovas = [];
  (membroIds || []).forEach(function (mid) {
    if (existentes[String(mid)]) return;
    var fez = !!(marcacoes && marcacoes[mid]);
    linhasNovas.push([id, mid, nomeDe(ABA_MEMBROS, CAB_MEMBROS, mid), divisaoDoMembro(mid), fez ? 'Sim' : 'Nao']);
  });
  if (linhasNovas.length) {
    s.getRange(s.getLastRow() + 1, 1, linhasNovas.length, CAB_INSIGHT_PRESENCAS.length).setValues(linhasNovas);
  }

  // Regrava o "Fez" de quem ja estava e continua - so quem de fato mudou.
  var dados = linhas(s);
  var totalSim = 0, total = 0;
  for (var i = 0; i < dados.length; i++) {
    if (String(dados[i][0]) !== String(id)) continue;
    total++;
    var mid = String(dados[i][1]);
    var fez = !!(marcacoes && marcacoes[mid]);
    if (fez) totalSim++;
    if (ehSim(dados[i][4]) !== fez) s.getRange(i + 2, 5).setValue(fez ? 'Sim' : 'Nao');
  }
  if (!total) throw new Error('A rodada ficaria sem nenhum integrante');
  var dataAntes = formatarData(achada.valores[1]);
  if (novaData && novaData !== dataAntes) sRodadas.getRange(achada.indice, 2).setValue(novaData);
  // "data" na resposta diz ao app que este Code.gs ja sabe trocar a data.
  return { ok: true, id: id, percentual: Math.round((totalSim / total) * 100), totalSim: totalSim, totalElegiveis: total,
    data: novaData || dataAntes, dataAntes: dataAntes };
}

// Ultimas N rodadas, mais recente primeiro, cada uma com o % calculado na
// hora a partir de InsightPresencas.
function listarInsightRodadas(limite) {
  var rodadas = linhas(aba(ABA_INSIGHT_RODADAS, CAB_INSIGHT_RODADAS))
    .filter(function (l) { return l[0]; })
    .map(function (l, i) { return { id: String(l[0]), data: formatarData(l[1]), ordem: i }; })
    // Pela data da rodada, nao pela ordem em que foi registrada: uma rodada
    // registrada com outra data, ou com a data corrigida no Ajustar, entra
    // no lugar certo. Mesma data = a ordem de registro.
    .sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : a.ordem - b.ordem; })
    .map(function (r) { return { id: r.id, data: r.data }; })
    .reverse()
    .slice(0, limite || 5);

  var idsVisiveis = {};
  rodadas.forEach(function (r) { idsVisiveis[r.id] = true; });

  var porRodada = {};
  linhas(aba(ABA_INSIGHT_PRESENCAS, CAB_INSIGHT_PRESENCAS)).forEach(function (l) {
    var rid = String(l[0]);
    if (!porRodada[rid]) porRodada[rid] = { total: 0, sim: 0, membros: [] };
    porRodada[rid].total++;
    var fez = ehSim(l[4]);
    if (fez) porRodada[rid].sim++;
    // So guarda a lista de nomes das rodadas que vao ser devolvidas (dentro
    // do limite) - sem essa checagem, rodadas antigas de fora tambem
    // acumulariam a lista de membros a toa.
    if (idsVisiveis[rid]) porRodada[rid].membros.push({ id: String(l[1] || ''), nome: String(l[2] || ''), divisao: String(l[3] || ''), fez: fez });
  });

  return rodadas.map(function (r) {
    var c = porRodada[r.id] || { total: 0, sim: 0, membros: [] };
    return {
      id: r.id, data: r.data, totalSim: c.sim, totalElegiveis: c.total,
      percentual: c.total ? Math.round((c.sim / c.total) * 100) : null,
      // Usado pelo botao "Copiar relatorio" de cada rodada, no index.html
      // (buildInsightReportText) - lista quem fez/nao fez pra colar no
      // WhatsApp, igual ja existe pra eventos.
      membros: c.membros
    };
  });
}

function removerInsightRodada(id) {
  apagarLinhas(aba(ABA_INSIGHT_PRESENCAS, CAB_INSIGHT_PRESENCAS), function (l) { return String(l[0]) === String(id); });
  apagarLinhas(aba(ABA_INSIGHT_RODADAS, CAB_INSIGHT_RODADAS), function (l) { return String(l[0]) === String(id); });
  return { ok: true };
}

function removerMembroDoInsight(id) {
  var s = aba(ABA_INSIGHT_EXCLUIDOS, CAB_INSIGHT_EXCLUIDOS);
  var ja = acharLinha(s, function (l) { return String(l[0]) === String(id); });
  if (ja) return { ok: true };
  var nome = nomeDe(ABA_MEMBROS, CAB_MEMBROS, id);
  s.appendRow([id, nome, agora()]);
  return { ok: true };
}

function reincluirMembroNoInsight(id) {
  apagarLinhas(aba(ABA_INSIGHT_EXCLUIDOS, CAB_INSIGHT_EXCLUIDOS), function (l) { return String(l[0]) === String(id); });
  return { ok: true };
}

// Publica (sem PIN) - usada tanto na aba Insights do organizador (que
// precisa da % de cada um pra ordenar a lista de marcacao) quanto no Rank
// de Insights publico. So membros de divisao entram - ver
// membrosElegiveisInsight - e cada divisao mostra a media de participantes
// por rodada (nao a % media individual), que e o que foi pedido: quantos,
// em media, marcam presenca a cada rodada.
// As divisoes do Insight, sem o Regional (quem faz insight e a base).
var CHAVES_DIVISOES_DETALHE = ['barra', 'oeste', 'recreio', 'curicica', 'taquara', 'gardenia'];

function calcularEstatisticasInsights() {
  var nomeRegional = ESCOPOS_NOME.regional;
  // Afastado fica fora da lista de marcacao e do rank enquanto durar - a
  // mesma regra de membrosElegiveisInsight. O historico dele nao muda.
  // E o grau VIII pra cima tambem (grauFazInsight): sai da lista e do rank,
  // mas as rodadas antigas dele continuam somando na divisao.
  var todosMembros = lerMembros();
  var membrosAtuais = todosMembros.filter(function (m) { return m.divisao !== nomeRegional && m.situacao !== 'afastado' && grauFazInsight(m.grau); });
  var excluidos = {};
  linhas(aba(ABA_INSIGHT_EXCLUIDOS, CAB_INSIGHT_EXCLUIDOS)).forEach(function (l) {
    if (l[0]) excluidos[String(l[0])] = { nome: String(l[1] || '') };
  });

  var numRodadas = linhas(aba(ABA_INSIGHT_RODADAS, CAB_INSIGHT_RODADAS)).filter(function (l) { return l[0]; }).length;

  var porMembro = {};
  var porDivisaoSnapshot = {}; // chave -> { total: n, sim: n } - soma de todas as linhas, todas as rodadas
  linhas(aba(ABA_INSIGHT_PRESENCAS, CAB_INSIGHT_PRESENCAS)).forEach(function (l) {
    var membroId = String(l[1]);
    var fez = ehSim(l[4]);
    if (!porMembro[membroId]) porMembro[membroId] = { convites: 0, confirmacoes: 0 };
    porMembro[membroId].convites++;
    if (fez) porMembro[membroId].confirmacoes++;

    var chaveDivisao = CHAVE_POR_NOME_DIVISAO[String(l[3])];
    if (chaveDivisao) {
      if (!porDivisaoSnapshot[chaveDivisao]) porDivisaoSnapshot[chaveDivisao] = { total: 0, sim: 0 };
      porDivisaoSnapshot[chaveDivisao].total++;
      if (fez) porDivisaoSnapshot[chaveDivisao].sim++;
    }
  });

  // So quem participa de verdade entra na lista de marcacao/rank - quem foi
  // removido so aparece em excluidosLista, mais abaixo.
  var membrosElegiveis = membrosAtuais.filter(function (m) { return !excluidos[m.id]; });

  var membros = membrosElegiveis.map(function (m) {
    var c = porMembro[m.id] || { convites: 0, confirmacoes: 0 };
    return {
      id: m.id, nome: m.nome, divisao: m.divisao, grau: m.grau, funcoes: m.funcoes,
      rodadas: c.convites, confirmacoes: c.confirmacoes,
      percentual: c.convites ? Math.round((c.confirmacoes / c.convites) * 100) : null
    };
  });

  // fez/marcacoes sao as somas exatas, e e delas que o app desenha o grafico
  // de cada divisao. As medias por rodada ficam com uma casa decimal: antes
  // eram arredondadas pra inteiro, e uma divisao com 3 "Sim" em 7 rodadas
  // (0,43 por rodada) virava 0 - o grafico saia todo vermelho ao lado de um
  // "11%" que estava certo.
  var divisoes = CHAVES_DIVISOES_DETALHE.map(function (chave) {
    var d = porDivisaoSnapshot[chave] || { total: 0, sim: 0 };
    var membrosDaDivisao = membrosElegiveis.filter(function (m) { return m.divisao === ESCOPOS_NOME[chave]; });
    return {
      chave: chave, nome: ESCOPOS_NOME[chave],
      totalMembros: membrosDaDivisao.length,
      fez: d.sim,
      marcacoes: d.total,
      mediaPorRodada: numRodadas ? umaCasa(d.sim / numRodadas) : 0,
      mediaTotalPorRodada: numRodadas ? umaCasa(d.total / numRodadas) : membrosDaDivisao.length,
      percentual: d.total ? Math.round((d.sim / d.total) * 100) : null
    };
  });

  // Quem foi removido a mao e depois subiu pro VIII nao aparece mais em
  // "Fora do Insight": o "Voltar a participar" nao traria ele de volta.
  var subiuDeGrau = {};
  todosMembros.forEach(function (m) { if (!grauFazInsight(m.grau)) subiuDeGrau[m.id] = true; });
  var excluidosLista = Object.keys(excluidos).filter(function (id) { return !subiuDeGrau[id]; }).map(function (id) {
    var m = membrosAtuais.filter(function (x) { return x.id === id; })[0];
    return { id: id, nome: m ? m.nome : excluidos[id].nome, divisao: m ? m.divisao : '' };
  });

  return { ok: true, rodadas: numRodadas, membros: membros, divisoes: divisoes, excluidos: excluidosLista };
}

// Tudo de um integrante numa chamada so, pro "Relatorio individual" do
// Modo organizador. Sem isso o app teria que buscar as presencas evento por
// evento (uma chamada cada), o que com alguns meses de eventos das 7
// divisoes vira centenas de chamadas pra abrir uma tela.
//
// Devolve os dados crus e deixa as contas pro app (js/dominio/
// relatorio-individual.js): e la que o periodo e filtrado, entao trocar as
// datas nao precisa voltar aqui.
//
// - eventos: so os ENCERRADOS em que ele tem linha em Presencas - ou seja,
//   onde foi convocado. Evento aberto ainda pode mudar, e evento em que ele
//   nao estava nao conta contra ele (mesma regra de lerEstatisticasMembros).
//   Quem ficou "Aguardando" num evento encerrado sai como "infracional",
//   igual o statusEfetivo do app faz.
// - insight.elegivel: participa do Insight hoje (e de divisao e nao esta em
//   InsightExcluidos). Mesmo criterio de membrosElegiveisInsight.
//
// O trabalho e repartido em dois: ler as abas (uma vez) e montar um
// integrante a partir do que foi lido. Assim o "Exportar varios em PDF"
// (relatorioIndividualVarios) monta dezenas de integrantes lendo as abas
// uma vez so, com a mesma regra de um.
function tabelasDoRelatorioIndividual() {
  var encerrados = {};
  linhas(aba(ABA_EVENTOS, CAB_EVENTOS)).forEach(function (l) {
    if (!l[0] || String(l[6]) !== 'encerrado' || eventoForaDoRank(l)) return;
    var cat = String(l[8] || '');
    encerrados[String(l[0])] = {
      id: String(l[0]), nome: String(l[1] || ''), data: formatarData(l[2]),
      tipo: String(l[9] || ''),
      categoria: (cat === '' || cat === 'divisao') ? 'barra' : cat
    };
  });

  // As presencas e as rodadas ja separadas por integrante.
  var presencasPorMembro = {};
  linhas(aba(ABA_PRESENCAS, CAB_PRESENCAS)).forEach(function (l) {
    var mid = String(l[2] || '');
    if (!mid) return;
    (presencasPorMembro[mid] = presencasPorMembro[mid] || []).push(l);
  });

  var excluidos = {};
  linhas(aba(ABA_INSIGHT_EXCLUIDOS, CAB_INSIGHT_EXCLUIDOS)).forEach(function (l) {
    if (l[0]) excluidos[String(l[0])] = true;
  });
  var dataRodada = {};
  linhas(aba(ABA_INSIGHT_RODADAS, CAB_INSIGHT_RODADAS)).forEach(function (l) {
    if (l[0]) dataRodada[String(l[0])] = formatarData(l[1]);
  });
  var rodadasPorMembro = {};
  linhas(aba(ABA_INSIGHT_PRESENCAS, CAB_INSIGHT_PRESENCAS)).forEach(function (l) {
    var mid = String(l[1] || '');
    if (!mid || !(String(l[0]) in dataRodada)) return;
    (rodadasPorMembro[mid] = rodadasPorMembro[mid] || []).push(l);
  });

  return {
    membros: lerMembros(), encerrados: encerrados, presencasPorMembro: presencasPorMembro,
    excluidos: excluidos, dataRodada: dataRodada, rodadasPorMembro: rodadasPorMembro
  };
}

function dadosDoRelatorioIndividual(t, membro) {
  var eventos = [];
  (t.presencasPorMembro[membro.id] || []).forEach(function (l) {
    var ev = t.encerrados[String(l[0])];
    if (!ev) return;
    var status = statusParaChave(l[4]);
    eventos.push({
      id: ev.id, nome: ev.nome, data: ev.data, tipo: ev.tipo, categoria: ev.categoria,
      status: status === 'aguardando' ? 'infracional' : status
    });
  });
  eventos.sort(function (a, b) { return (a.data || '').localeCompare(b.data || ''); });

  var rodadas = (t.rodadasPorMembro[membro.id] || []).map(function (l) {
    return { id: String(l[0]), data: t.dataRodada[String(l[0])], fez: ehSim(l[4]) };
  });
  rodadas.sort(function (a, b) { return (a.data || '').localeCompare(b.data || ''); });

  return {
    membro: membro,
    eventos: eventos,
    // saiuPeloGrau: chegou ao VIII e nao faz mais Insight, mas o app ainda
    // mostra as rodadas de antes (o historico dele fica).
    insight: {
      elegivel: membro.divisao !== ESCOPOS_NOME.regional && !t.excluidos[membro.id] && grauFazInsight(membro.grau),
      saiuPeloGrau: membro.divisao !== ESCOPOS_NOME.regional && !grauFazInsight(membro.grau),
      rodadas: rodadas
    }
  };
}

function relatorioIndividual(membroId) {
  if (!membroId) throw new Error('Faltou o integrante');
  var t = tabelasDoRelatorioIndividual();
  var membro = t.membros.filter(function (m) { return m.id === membroId; })[0];
  if (!membro) return { ok: false, erro: 'Integrante nao encontrado' };
  var d = dadosDoRelatorioIndividual(t, membro);
  return { ok: true, membro: d.membro, eventos: d.eventos, insight: d.insight };
}

// Varios integrantes numa chamada so, na ordem pedida (a ordem do PDF). Quem
// nao existe mais no cadastro (removido enquanto a tela estava aberta) fica
// de fora em silencio - o app avisa pela contagem.
function relatorioIndividualVarios(membroIds) {
  if (!membroIds.length) throw new Error('Nenhum integrante marcado');
  var t = tabelasDoRelatorioIndividual();
  var porId = {};
  t.membros.forEach(function (m) { porId[m.id] = m; });
  var relatorios = [];
  membroIds.forEach(function (id) {
    if (porId[id]) relatorios.push(dadosDoRelatorioIndividual(t, porId[id]));
  });
  return { ok: true, relatorios: relatorios };
}
