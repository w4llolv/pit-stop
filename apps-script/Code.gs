/**
 * App do Clio (V3): serviços, lembretes por km/data, abastecimentos e gastos.
 * Cole este arquivo em Extensões > Apps Script da planilha "Clio - Manutenção"
 * (substituindo o Code.gs anterior) e crie também os arquivos HTML
 * "Index", "Styles", "Scripts" e "Icones", e o arquivo de script "Notas"
 * (o antigo "App" pode ser apagado).
 * Abas: Carro, Plano, Pendencias, Servicos, Itens, Abastecimentos, Gastos, Listas.
 *
 * V3 (13/12/2026): interface nova do app web (doGet + include). Abas, colunas, gatilhos
 * e as funções chamadas pelo app continuam iguais. V3.1: leitura das notas de serviço
 * (Notas.gs, aba Notas nova) e três itens novos no menu.
 * V3.2 (21/12/2026): editar e excluir pendências, botão "Contatar mecânico" (WhatsApp),
 * importação do Shell Box sem duplicar (trava durante toda a importação) e limpeza das
 * duplicatas que já existiam (sozinha na primeira abertura e pelo menu).
 * V3.3 (21/12/2026): mensagem do WhatsApp no modelo do Wallace (saudação, carro, itens vencidos
 * com contexto), plano de manutenção preventiva revisado (7 itens novos, coluna texto_mecanico
 * no Plano) e itens "sem registro" aparecem como "Verificar".
 * V3.3.1: as fórmulas das linhas novas do Plano são copiadas da linha 2 (a planilha está em
 * português e não aceitava fórmula escrita com vírgula), conserto automático de linhas com erro
 * e o app não trava mais se alguma célula do Plano tiver erro.
 * V3.4: km opcional ao registrar manutenção ou nota (serviços antigos sem km anotado). Sem km,
 * o plano conta aquele item só pelo tempo (Plano!F pega o km do registro mais recente, não um antigo).
 * V3.4.1: fórmulas gravadas pelo app usam o separador do idioma da planilha (";" em português);
 * antes o total do serviço e do item saíam com #ERROR!. Bateria: troca a cada 3 anos.
 * V4.0 (21/12/2026): login com a conta Google (só quem está na aba Usuarios), vários veículos
 * (uma planilha por veículo, lista na aba Veiculos) e menu no canto superior direito com Perfil,
 * Veículos, Manual, Sobre e atalhos. Arquivo novo: Conta.gs. O app chama tudo por app(nome, args).
 * V4.0.1: quem desmarca permissões na tela do Google vê um botão para autorizar de novo (antes dava erro).
 * Código completo e sempre atualizado: https://github.com/w4llolv/pit-stop (pasta apps-script/).
 */

var VERSAO_APP = '4.0.1';

var SHEET_ID = '1r2lSuqpqIFoYYYtVQjjCM4EwOz0kRs9-X2iPtQxY_bw';
// Recibos do Shell Box: marcador do Gmail (o "/" e espaços viram "-") e remetente
var SHELLBOX_QUERY = 'label:transporte-shell-box from:shell@e.shell.com.br "Litros abastecidos"';
// Pasta (dentro da pasta do Clio) onde você solta os CSV da Nubank
var PASTA_EXTRATOS = 'Clio - Extratos (CSV)';
// Palavras que marcam um gasto do extrato como "do carro" (minúsculas, sem acento)
var PALAVRAS_CARRO = ['posto', 'shell', 'ipiranga', 'petrobras', 'br mania', 'combust', 'raizen',
  'pneu', 'mercadocar', 'piaa', 'sergio motors', 'auto pecas', 'autopecas', 'oficina', 'mecanic',
  'estacion', 'estapar', 'zona azul', 'sem parar', 'conectcar', 'veloe', 'taggy', 'pedagio',
  'detran', 'ipva', 'licenciamento', 'lava rapido', 'lavagem', 'lava-jato', 'lavajato', 'renault'];
// Estes já entram pelos recibos do Shell Box; no extrato ficam marcados para não contar duas vezes
var PALAVRAS_SHELLBOX = ['shell box', 'shellbox', 'shell*box', 'raizen'];

// WhatsApp do mecânico (só números, com 55 e DDD). O botão "Contatar mecânico" abre a conversa.
var MECANICO = { nome: 'Mecânico', whatsapp: '5511947139595' };

var ABAS = {
  carro: 'Carro', plano: 'Plano', pend: 'Pendencias',
  serv: 'Servicos', itens: 'Itens', abast: 'Abastecimentos', listas: 'Listas'
};
// Linhas da aba Carro (coluna B)
var CARRO = { kmInformado: 8, dataKmInformado: 9, kmAtual: 10, dataKmAtual: 11, kmDia: 12,
              antKm: 13, antDias: 14, email: 15 };

function onOpen() {
  SpreadsheetApp.getUi().createMenu('🚗 Clio')
    .addItem('Abrir o app (link)', 'mostrarLinkApp')
    .addItem('Importar recibos e extratos agora', 'importarTudoMenu')
    .addSeparator()
    .addItem('Registrar serviço', 'abrirFormServico')
    .addItem('Registrar abastecimento', 'abrirFormAbastecimento')
    .addItem('Atualizar km do painel', 'atualizarKmPrompt')
    .addSeparator()
    .addItem('Buscar notas de serviço agora', 'buscarNotasMenu')
    .addItem('Ativar leitura automática das notas', 'instalarGatilhoNotas')
    .addItem('Desativar leitura automática das notas', 'desativarGatilhoNotas')
    .addSeparator()
    .addItem('Ver lembretes agora', 'mostrarLembretes')
    .addItem('Recalcular consumo', 'recalcularConsumo')
    .addItem('Remover abastecimentos duplicados', 'limparAbastecimentosMenu')
    .addSeparator()
    .addItem('Ativar automações (importação + e-mail)', 'instalarGatilho')
    .addItem('Desativar automações', 'removerGatilho')
    .addToUi();
}

var SS_CACHE_ = null;
function ss_() {
  if (!SS_CACHE_) SS_CACHE_ = SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SHEET_ID);
  return SS_CACHE_;
}
function aba_(nome) { return ss_().getSheetByName(nome); }
function carro_(linha) { return aba_(ABAS.carro).getRange(linha, 2).getValue(); }

function proximoId_(sheet, prefixo) {
  var n = 0;
  var last = sheet.getLastRow();
  if (last >= 2) {
    sheet.getRange(2, 1, last - 1, 1).getValues().forEach(function (r) {
      var m = String(r[0]).match(/(\d+)$/);
      if (m) n = Math.max(n, Number(m[1]));
    });
  }
  var p = String(n + 1);
  return prefixo + (p.length < 2 ? '0' + p : p);
}

/**
 * Separador de argumentos das fórmulas no idioma da planilha: ";" onde a vírgula é decimal
 * (português, espanhol, francês...), "," no inglês. Uma fórmula com o separador errado dá #ERROR!.
 */
var SEP_CACHE_ = null;
function sep_() {
  if (SEP_CACHE_) return SEP_CACHE_;
  var loc = String(ss_().getSpreadsheetLocale() || 'en_US');
  // idiomas com ponto decimal (usam ","); o resto, como pt_BR, usa ";"
  var pontoDecimal = /^(en|ja|zh|ko|th|he|iw|hi|ms|fil|tl|ga|cy|mt)(_|$)/i.test(loc) || /^es_(MX|US|PR|DO|GT|HN|NI|PA|PE|SV)$/i.test(loc);
  SEP_CACHE_ = pontoDecimal ? ',' : ';';
  return SEP_CACHE_;
}
/** Escreve a fórmula com "," e troca pelo separador da planilha (as fórmulas daqui não têm texto com vírgula). */
function f_(formula) { return sep_() === ',' ? formula : formula.replace(/,/g, sep_()); }

function parseData_(s) {
  // aceita "aaaa-mm-dd" (input date do HTML) ou "dd/mm/aaaa"
  if (s instanceof Date) return s;
  var m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  m = String(s).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  throw new Error('Data inválida: ' + s);
}

function num_(v) {
  if (v === '' || v === null || v === undefined) return '';
  if (typeof v === 'number') return v;
  var s = String(v).trim().replace(/\s/g, '');
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); // 198.890 = 198890
  var n = Number(s);
  if (isNaN(n)) throw new Error('Número inválido: ' + v);
  return n;
}

/* ---------------- Serviços ---------------- */

function abrirFormServico() {
  var cats = aba_(ABAS.listas).getRange('A2:A').getValues()
    .map(function (r) { return r[0]; }).filter(String);
  var t = HtmlService.createTemplate(HTML_SERVICO);
  t.cats = cats;
  SpreadsheetApp.getUi().showModalDialog(t.evaluate().setWidth(820).setHeight(620), 'Registrar serviço');
}

/** Chamado pelo formulário. dados = {data, km, oficina, num_os, pagamento, link, obs, itens:[...]} */
function registrarServico(dados) {
  if (!dados.itens || !dados.itens.length) throw new Error('Inclua pelo menos um item.');
  var lock = LockService.getDocumentLock();
  lock.waitLock(10000);
  try {
    var sv = aba_(ABAS.serv), it = aba_(ABAS.itens);
    var id = proximoId_(sv, 'S');
    var data = parseData_(dados.data), km = num_(dados.km);
    var linhaS = sv.getLastRow() + 1;
    sv.getRange(linhaS, 1, 1, 9).setValues([[id, data, km, dados.oficina || '', dados.num_os || '',
      f_('=SUMIFS(Itens!I:I,Itens!A:A,A' + linhaS + ')'), dados.pagamento || '', dados.link || '', dados.obs || '']]);
    var linhaI = it.getLastRow() + 1;
    var rows = dados.itens.map(function (x, k) {
      var r = linhaI + k;
      return [id, data, km, x.tipo || 'peça', x.descricao, x.categoria || 'outros', num_(x.qtd) || 1,
        num_(x.valor_unit) || 0, f_('=ROUND(G' + r + '*H' + r + ',2)'), num_(x.garantia_meses),
        f_('=IF(J' + r + '="","",EDATE(B' + r + ',J' + r + '))'), x.obs || ''];
    });
    it.getRange(linhaI, 1, rows.length, 12).setValues(rows);
    // mesmo formato (data, R$) das linhas de cima
    if (linhaS > 2) sv.getRange(linhaS - 1, 1, 1, 9).copyFormatToRange(sv, 1, 9, linhaS, linhaS);
    if (linhaI > 2) it.getRange(linhaI - 1, 1, 1, 12).copyFormatToRange(it, 1, 12, linhaI, linhaI + rows.length - 1);
    limparTextoMecanico_(dados.itens.map(function (x) { return x.categoria; }));
    return id;
  } finally {
    lock.releaseLock();
  }
}

/**
 * O texto para o mecânico (Plano, coluna P) traz contexto da situação de agora. Depois que o item
 * é feito, ele fica velho: apaga, e o app volta a montar o texto sozinho (nome + última vez).
 */
function limparTextoMecanico_(categorias) {
  var pl = aba_(ABAS.plano);
  if (!pl || pl.getLastRow() < 2) return;
  var v = pl.getRange(2, 1, pl.getLastRow() - 1, 16).getValues();
  v.forEach(function (r, i) {
    if (r[15] && categorias.indexOf(r[0]) >= 0) pl.getRange(i + 2, 16).setValue('');
  });
}

/* ---------------- Abastecimentos ---------------- */

function abrirFormAbastecimento() {
  var html = HtmlService.createHtmlOutput(HTML_ABAST).setWidth(420).setHeight(470);
  SpreadsheetApp.getUi().showModalDialog(html, 'Registrar abastecimento');
}

/** dados = {data, km, litros, preco_litro, total, posto, tanque_cheio, obs} */
function registrarAbastecimento(dados) {
  var ab = aba_(ABAS.abast);
  var litros = num_(dados.litros), preco = num_(dados.preco_litro), total = num_(dados.total);
  if (total === '' && litros !== '' && preco !== '') total = Math.round(litros * preco * 100) / 100;
  if (preco === '' && litros && total) preco = Math.round(total / litros * 1000) / 1000;
  if (litros === '' && preco && total) litros = Math.round(total / preco * 100) / 100;
  garantirEstrutura();
  var id = proximoId_(ab, 'A');
  ab.appendRow([id, parseData_(dados.data), num_(dados.km), litros, preco, total, dados.posto || '',
    dados.tanque_cheio ? 'S' : 'N', '', '', dados.obs || '', dados.combustivel || 'Gasolina', 'manual', '']);
  recalcularConsumo();
  return id;
}

/**
 * km/L entre duas leituras de km nos abastecimentos: km rodados divididos pelos litros
 * colocados desde a leitura anterior (inclusive ela). Com tanque cheio nas duas pontas
 * o valor é exato; com abastecimentos parciais (Shell Box) é uma aproximação.
 */
function recalcularConsumo() {
  var ab = aba_(ABAS.abast);
  var n = ab.getLastRow() - 1;
  if (n < 1) return;
  var v = ab.getRange(2, 1, n, 11).getValues();
  var idx = v.map(function (r, i) { return i; }).filter(function (i) { return v[i][1] instanceof Date; })
    .sort(function (a, b) { return v[a][1] - v[b][1] || (Number(v[a][2]) || 0) - (Number(v[b][2]) || 0); });
  var saida = v.map(function () { return ['', '']; });
  var ant = null, litros = 0, custo = 0;
  idx.forEach(function (i) {
    var r = v[i], km = Number(r[2]);
    if (r[2] !== '' && km > 0) {
      if (ant !== null) {
        var kmRod = km - ant;
        var kmL = litros > 0 ? kmRod / litros : 0;
        if (kmRod > 0 && kmL >= 4 && kmL <= 25) {
          saida[i] = [Math.round(kmL * 10) / 10, Math.round(custo / kmRod * 100) / 100];
        }
      }
      ant = km; litros = 0; custo = 0;
    }
    litros += Number(r[3]) || 0;
    custo += Number(r[5]) || 0;
  });
  ab.getRange(2, 9, n, 2).setValues(saida);
  ab.getRange(2, 10, n, 1).setNumberFormat('R$ #,##0.00');
}

/* ---------------- km ---------------- */

function atualizarKmPrompt() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Atualizar km', 'Quilometragem atual do painel:', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  try {
    var km = atualizarKm(r.getResponseText());
    ui.alert('km atualizado para ' + fmtKm_(km) + '.');
  } catch (e) {
    ui.alert(e.message);
  }
}

/** Grava a leitura do painel (usado pelo menu e pelo app). */
function atualizarKm(valor) {
  var km = num_(valor);
  var atual = Number(carro_(CARRO.kmAtual)) || 0;
  if (km === '' || km < atual) throw new Error('Valor menor que o km atual registrado (' + fmtKm_(atual) + '). Nada foi alterado.');
  var c = aba_(ABAS.carro);
  c.getRange(CARRO.kmInformado, 2).setValue(km);
  c.getRange(CARRO.dataKmInformado, 2).setValue(hoje_());
  return km;
}

function hoje_() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }

/* ---------------- Lembretes ---------------- */

function fmtData_(d) {
  return d instanceof Date ? Utilities.formatDate(d, ss_().getSpreadsheetTimeZone(), 'dd/MM/yyyy') : String(d);
}
function fmtKm_(n) { return Number(n).toLocaleString('pt-BR'); }

/** Lista o que está vencido ou perto de vencer (Plano + Pendências abertas). */
function coletarLembretes() {
  SpreadsheetApp.flush();
  var kmAtual = Number(carro_(CARRO.kmAtual));
  var antKm = Number(carro_(CARRO.antKm)) || 500;
  var antDias = Number(carro_(CARRO.antDias)) || 30;
  var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  var out = [];

  var pl = aba_(ABAS.plano);
  if (pl.getLastRow() >= 2) {
    pl.getRange(2, 1, pl.getLastRow() - 1, 14).getValues().forEach(function (r) {
      var status = r[13];
      if (status !== 'VENCIDO' && status !== 'EM BREVE') return;
      var partes = [];
      if (r[6] instanceof Date) partes.push('data ' + fmtData_(r[6]));
      if (r[7] !== '') partes.push(fmtKm_(r[7]) + ' km');
      out.push({ status: status, texto: r[1] + ': ' + partes.join(' ou ') +
        ' (última vez em ' + fmtData_(r[4]) + (r[5] !== '' ? ', ' + fmtKm_(r[5]) + ' km' : '') + ')' });
    });
  }

  var pe = aba_(ABAS.pend);
  if (pe.getLastRow() >= 2) {
    pe.getRange(2, 1, pe.getLastRow() - 1, 7).getValues().forEach(function (r) {
      if (!r[1] || String(r[4]).toLowerCase() === 'feita') return;
      var status = null, partes = [];
      if (r[2] instanceof Date) {
        var dias = Math.round((r[2] - hoje) / 86400000);
        if (dias < 0) status = 'VENCIDO'; else if (dias <= antDias) status = 'EM BREVE';
        partes.push('até ' + fmtData_(r[2]));
      }
      if (r[3] !== '') {
        var falta = Number(r[3]) - kmAtual;
        if (falta < 0) status = 'VENCIDO'; else if (falta <= antKm && status !== 'VENCIDO') status = 'EM BREVE';
        partes.push('aos ' + fmtKm_(r[3]) + ' km');
      }
      if (!partes.length) status = 'EM BREVE';
      if (status) out.push({ status: status, texto: 'Pendência: ' + r[1] + (partes.length ? ' (' + partes.join(', ') + ')' : '') });
    });
  }
  out.sort(function (a, b) { return a.status === b.status ? 0 : (a.status === 'VENCIDO' ? -1 : 1); });
  return out;
}

function textoLembretes_(lst) {
  var kmAtual = carro_(CARRO.kmAtual);
  var linhas = ['Clio GCT-2626, km atual: ' + fmtKm_(kmAtual) + ' (' + fmtData_(carro_(CARRO.dataKmAtual)) + ')', ''];
  if (!lst.length) linhas.push('Nada vencido ou perto de vencer.');
  lst.forEach(function (x) { linhas.push((x.status === 'VENCIDO' ? '🔴 VENCIDO  ' : '🟡 EM BREVE ') + x.texto); });
  var url = urlApp_();
  if (url) linhas.push('', 'App: ' + url);
  linhas.push('Planilha: ' + ss_().getUrl());
  return linhas.join('\n');
}

function mostrarLembretes() {
  SpreadsheetApp.getUi().alert('Lembretes', textoLembretes_(coletarLembretes()), SpreadsheetApp.getUi().ButtonSet.OK);
}

/** Rodado pelo gatilho diário. Envia e-mail só se algo mudou ou a cada 7 dias. */
function verificarLembretes() {
  var lst = coletarLembretes();
  if (!lst.length) return;
  var corpo = textoLembretes_(lst);
  var props = PropertiesService.getDocumentProperties();
  var hash = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5,
    lst.map(function (x) { return x.status + x.texto; }).join('|')));
  var ultimo = Number(props.getProperty('ultimoEnvio') || 0);
  if (hash === props.getProperty('ultimoHash') && Date.now() - ultimo < 7 * 86400000) return;
  var email = carro_(CARRO.email) || Session.getEffectiveUser().getEmail();
  var vencidos = lst.filter(function (x) { return x.status === 'VENCIDO'; }).length;
  MailApp.sendEmail(email, 'Clio: ' + (vencidos ? vencidos + ' vencido(s), ' : '') + lst.length + ' lembrete(s)', corpo);
  props.setProperties({ ultimoHash: hash, ultimoEnvio: String(Date.now()) });
}

function instalarGatilho() {
  removerGatilho(true);
  garantirEstrutura();
  ScriptApp.newTrigger('verificarLembretes').timeBased().everyDays(1).atHour(8).create();
  ScriptApp.newTrigger('importarTudo').timeBased().everyHours(1).create();
  var r = importarTudo();
  SpreadsheetApp.getUi().alert('Automações ativadas:\n' +
    '• Recibos do Shell Box e CSV da Nubank são importados de hora em hora.\n' +
    '• E-mail às 8h quando houver manutenção vencida ou perto de vencer.\n\n' +
    'Primeira importação: ' + r.shellbox + ' abastecimento(s) e ' + r.extratos + ' gasto(s) novo(s).');
}

function removerGatilho(silencioso) {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    var f = t.getHandlerFunction();
    if (f === 'verificarLembretes' || f === 'importarTudo') ScriptApp.deleteTrigger(t);
  });
  if (silencioso !== true) SpreadsheetApp.getUi().alert('Automações desativadas.');
}

/* ---------------- HTML dos formulários ---------------- */

var CSS_ = '<style>body{font-family:Arial,sans-serif;font-size:13px}label{display:block;margin-top:6px}' +
  'input,select{font-size:13px;padding:3px}table{border-collapse:collapse;width:100%}td{padding:2px}' +
  '.row{display:flex;gap:8px;flex-wrap:wrap}.row label{flex:1}button{margin-top:10px;padding:6px 14px}' +
  '#msg{color:#b00;margin-top:8px}</style>';

var HTML_SERVICO = CSS_ +
  '<div class="row">' +
  '<label>Data<br><input type="date" id="data"></label>' +
  '<label>km (se souber)<br><input id="km" size="9"></label>' +
  '<label>Oficina<br><input id="oficina" list="ofs"></label>' +
  '<label>Nº OS<br><input id="num_os" size="10"></label></div>' +
  '<datalist id="ofs"><option>PIAA Centro Automotivo<option>Sergio Motors<option>MercadoCar</datalist>' +
  '<div class="row"><label>Pagamento<br><input id="pagamento"></label>' +
  '<label>Link da nota no Drive<br><input id="link" size="40"></label></div>' +
  '<label>Obs<br><input id="obs" style="width:98%"></label>' +
  '<h4 style="margin:12px 0 4px">Itens</h4>' +
  '<table id="t"><tr><th>tipo</th><th>descrição</th><th>categoria</th><th>qtd</th><th>valor unit.</th><th>garantia (meses)</th><th></th></tr></table>' +
  '<button type="button" onclick="add()">+ item</button>' +
  '<div id="msg"></div>' +
  '<button type="button" id="ok" onclick="salvar()">Salvar</button>' +
  '<script>var CATS=<?!= JSON.stringify(cats) ?>;' +
  'var _d=new Date();document.getElementById("data").value=_d.getFullYear()+"-"+("0"+(_d.getMonth()+1)).slice(-2)+"-"+("0"+_d.getDate()).slice(-2);' +
  'function add(){var tr=document.createElement("tr");' +
  'tr.innerHTML=\'<td><select class="tipo"><option>peça<option>serviço</select></td>\'+' +
  '\'<td><input class="descricao" size="28"></td><td><select class="categoria">\'+CATS.map(function(c){return "<option>"+c}).join("")+\'</select></td>\'+' +
  '\'<td><input class="qtd" size="3" value="1"></td><td><input class="valor_unit" size="7"></td>\'+' +
  '\'<td><input class="garantia_meses" size="3"></td><td><button type="button" onclick="this.closest(\\\'tr\\\').remove()">x</button></td>\';' +
  'document.getElementById("t").appendChild(tr);}add();' +
  'function v(id){return document.getElementById(id).value}' +
  'function salvar(){var itens=[];document.querySelectorAll("#t tr").forEach(function(tr,i){if(!i)return;' +
  'var o={};["tipo","descricao","categoria","qtd","valor_unit","garantia_meses"].forEach(function(k){o[k]=tr.querySelector("."+k).value});' +
  'if(o.descricao)itens.push(o)});' +
  'if(!v("data")){document.getElementById("msg").textContent="Preencha a data.";return}' +
  'document.getElementById("ok").disabled=true;' +
  'google.script.run.withSuccessHandler(function(id){google.script.host.close()})' +
  '.withFailureHandler(function(e){document.getElementById("msg").textContent=e.message;document.getElementById("ok").disabled=false})' +
  '.registrarServico({data:v("data"),km:v("km"),oficina:v("oficina"),num_os:v("num_os"),pagamento:v("pagamento"),link:v("link"),obs:v("obs"),itens:itens})}' +
  '</script>';

var HTML_ABAST = CSS_ +
  '<label>Data<br><input type="date" id="data"></label>' +
  '<label>km do painel<br><input id="km"></label>' +
  '<div class="row"><label>Litros<br><input id="litros" size="7"></label>' +
  '<label>R$/litro<br><input id="preco_litro" size="7"></label>' +
  '<label>Total R$<br><input id="total" size="8"></label></div>' +
  '<small>Preencha dois dos três; o terceiro é calculado.</small>' +
  '<label>Posto<br><input id="posto"></label>' +
  '<label><input type="checkbox" id="cheio" checked> Tanque cheio</label>' +
  '<label>Obs<br><input id="obs" size="40"></label>' +
  '<div id="msg"></div><button type="button" id="ok" onclick="salvar()">Salvar</button>' +
  '<script>var _d=new Date();document.getElementById("data").value=_d.getFullYear()+"-"+("0"+(_d.getMonth()+1)).slice(-2)+"-"+("0"+_d.getDate()).slice(-2);' +
  'function v(id){return document.getElementById(id).value}' +
  'function salvar(){if(!v("data")||!v("km")){document.getElementById("msg").textContent="Preencha data e km.";return}' +
  'document.getElementById("ok").disabled=true;' +
  'google.script.run.withSuccessHandler(function(){google.script.host.close()})' +
  '.withFailureHandler(function(e){document.getElementById("msg").textContent=e.message;document.getElementById("ok").disabled=false})' +
  '.registrarAbastecimento({data:v("data"),km:v("km"),litros:v("litros"),preco_litro:v("preco_litro"),total:v("total"),posto:v("posto"),tanque_cheio:document.getElementById("cheio").checked,obs:v("obs")})}' +
  '</script>';

/* =====================================================================
 * V2: estrutura, importação automática, app web
 * ===================================================================== */

var COLS_ABAST = ['id', 'data', 'km', 'litros', 'preco_litro', 'total', 'posto', 'tanque_cheio',
  'km_por_litro', 'custo_por_km', 'obs', 'combustivel', 'origem', 'id_externo'];
var COLS_GASTOS = ['data', 'descricao', 'valor', 'categoria', 'origem', 'id_externo', 'conta', 'obs'];

/** Cria colunas e abas novas da V2 se ainda não existirem. Pode rodar várias vezes. */
function garantirEstrutura() {
  var ab = aba_(ABAS.abast);
  var head = ab.getRange(1, 1, 1, COLS_ABAST.length).getValues()[0];
  for (var c = 0; c < COLS_ABAST.length; c++) {
    if (head[c] !== COLS_ABAST[c]) ab.getRange(1, c + 1).setValue(COLS_ABAST[c])
      .setBackground('#1F3A5F').setFontColor('#FFFFFF').setFontWeight('bold');
  }
  var g = ss_().getSheetByName('Gastos');
  if (!g) {
    g = ss_().insertSheet('Gastos', ss_().getSheets().length - 1);
    g.getRange(1, 1, 1, COLS_GASTOS.length).setValues([COLS_GASTOS])
      .setBackground('#1F3A5F').setFontColor('#FFFFFF').setFontWeight('bold');
    g.setFrozenRows(1);
    g.getRange('A:A').setNumberFormat('dd/mm/yyyy');
    g.getRange('C:C').setNumberFormat('R$ #,##0.00');
    g.setColumnWidth(2, 320); g.setColumnWidth(8, 320);
    g.getRange('G2:G2000').setDataValidation(SpreadsheetApp.newDataValidation()
      .requireValueInList(['S', 'N'], true).build());
  }
  return true;
}

function idsExistentes_(sheet, col) {
  var set = {};
  var last = sheet.getLastRow();
  if (last >= 2) sheet.getRange(2, col, last - 1, 1).getValues().forEach(function (r) { if (r[0]) set[r[0]] = true; });
  return set;
}

function semAcento_(s) {
  return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/* ---------------- Shell Box (Gmail) ---------------- */

/** Extrai os campos de um recibo "Pagamento feito com sucesso" do Shell Box. Devolve null se não for recibo. */
function parseReciboShellBox(html) {
  var ent = { nbsp: ' ', amp: '&', ccedil: 'ç', atilde: 'ã', iacute: 'í', aacute: 'á', eacute: 'é', otilde: 'õ', ecirc: 'ê' };
  var t = String(html)
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(\w+);/g, function (x, n) { return ent[n] !== undefined ? ent[n] : ' '; })
    .replace(/&#(\d+);/g, function (x, n) { return String.fromCharCode(Number(n)); })
    .replace(/[*|]/g, ' ')
    .replace(/\s+/g, ' ');
  function m(re) { var x = t.match(re); return x ? x[1].trim() : ''; }
  var idt = m(/ID da Transa[çc][ãa]o:\s*(\d+)/i);
  var litros = m(/Litros abastecidos:\s*([\d.,]+)/i);
  if (!idt || !litros) return null;
  var dh = t.match(/(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})/);
  var total = m(/Valor total do abastecimento:\s*R\$\s*([\d.,]+)/i);
  var pago = m(/Valor final pago:\s*R\$\s*([\d.,]+)/i) || total;
  return {
    id: idt,
    data: dh ? new Date(+dh[3], +dh[2] - 1, +dh[1], +dh[4], +dh[5]) : null,
    combustivel: m(/Combust[íi]vel:\s*(.+?)\s+Litros abastecidos/i),
    litros: num_(litros),
    total: num_(total),
    pago: num_(pago),
    posto: limparPosto_(m(/Posto:\s*(.+?)\s+CNPJ/i))
  };
}

/** O recibo às vezes tem "Posto:" duas vezes (desconto do posto); fica só o nome depois do último. */
function limparPosto_(posto) {
  var s = String(posto || '');
  var k = s.lastIndexOf('Posto:');
  return (k >= 0 ? s.slice(k + 6) : s).trim();
}

/** Lê os recibos do Shell Box no Gmail e grava os que ainda não estão na aba Abastecimentos. */
function importarShellBox() {
  garantirEstrutura();
  // A trava vale para a importação inteira: duas importações ao mesmo tempo (gatilho + botão)
  // liam a planilha antes de qualquer uma gravar e gravavam os mesmos recibos duas vezes.
  var lock = LockService.getDocumentLock();
  if (!lock.tryLock(30000)) return 0;   // outra importação está rodando; ela grava o que faltar
  try {
    return importarShellBoxTravado_();
  } finally {
    lock.releaseLock();
  }
}

function importarShellBoxTravado_() {
  var ab = aba_(ABAS.abast);
  limparAbastecimentos_();
  var vistos = idsExistentes_(ab, 14);
  var novos = [];
  for (var start = 0; start < 1000; start += 100) {
    var threads = GmailApp.search(SHELLBOX_QUERY, start, 100);
    if (!threads.length) break;
    threads.forEach(function (th) {
      th.getMessages().forEach(function (msg) {
        var r = parseReciboShellBox(msg.getBody());
        if (!r || vistos['shellbox:' + r.id]) return;
        vistos['shellbox:' + r.id] = true;
        r.data = r.data || msg.getDate();
        novos.push(r);
      });
    });
    if (threads.length < 100) break;
  }
  if (!novos.length) return 0;
  novos.sort(function (a, b) { return a.data - b.data; });
  // Aviso de possível cobrança duplicada: mesmo valor e posto em menos de 10 minutos
  for (var i = 1; i < novos.length; i++) {
    var a = novos[i - 1], b = novos[i];
    if (a.pago === b.pago && a.posto === b.posto && (b.data - a.data) < 10 * 60000) {
      b.obsDup = 'Possível cobrança duplicada (mesmo valor ' + Math.round((b.data - a.data) / 60000) + ' min depois). Confira no app do Shell Box.';
    }
  }
  var n = 0, rows = novos.map(function (r) {
    var dia = new Date(r.data.getFullYear(), r.data.getMonth(), r.data.getDate());
    var preco = r.litros ? Math.round(r.total / r.litros * 1000) / 1000 : '';
    var obs = [];
    if (r.pago !== r.total) obs.push('Desconto: pagou R$ ' + r.pago + ' de R$ ' + r.total);
    if (r.obsDup) obs.push(r.obsDup);
    return [null, dia, '', r.litros, preco, r.pago, r.posto, 'N', '', '', obs.join(' '), r.combustivel, 'shellbox', 'shellbox:' + r.id];
  });
  var prox = Number(String(proximoId_(ab, 'A')).slice(1));
  rows.forEach(function (row) { row[0] = 'A' + (prox < 10 ? '0' + prox : prox); prox++; n++; });
  ab.getRange(ab.getLastRow() + 1, 1, rows.length, COLS_ABAST.length).setValues(rows);
  ab.getRange(2, 2, ab.getLastRow() - 1, 1).setNumberFormat('dd/mm/yyyy');
  ab.getRange(2, 5, ab.getLastRow() - 1, 2).setNumberFormat('R$ #,##0.00');
  ab.getRange(2, 1, ab.getLastRow() - 1, COLS_ABAST.length).sort({ column: 2, ascending: true });
  recalcularConsumo();
  return n;
}

/**
 * Remove linhas repetidas da aba Abastecimentos: mesmo id_externo (recibo do Shell Box gravado
 * duas vezes) ou linha idêntica. Fica a primeira de cada. Corrige também o nome do posto que veio
 * com o texto do desconto. Devolve quantas linhas saíram. Chame com a trava já pega.
 */
function limparAbastecimentos_() {
  var ab = aba_(ABAS.abast);
  var n = ab.getLastRow() - 1;
  if (n < 1) return 0;
  var ncol = COLS_ABAST.length;
  var v = ab.getRange(2, 1, n, ncol).getValues();
  var vistos = {}, manter = [], postoMudou = false;
  v.forEach(function (r) {
    var vazia = r.every(function (c) { return c === '' || c === null; });
    if (vazia) return;
    var chave = r[13] ? 'ext:' + r[13] : 'linha:' + JSON.stringify(r.map(function (c) { return c instanceof Date ? c.getTime() : c; }));
    if (vistos[chave]) return;
    vistos[chave] = true;
    var posto = limparPosto_(r[6]);
    if (posto !== r[6]) { r[6] = posto; postoMudou = true; }
    manter.push(r);
  });
  var removidas = n - manter.length;
  if (!removidas && !postoMudou) return 0;
  if (manter.length) ab.getRange(2, 1, manter.length, ncol).setValues(manter);
  if (removidas) ab.getRange(2 + manter.length, 1, removidas, ncol).clearContent();
  recalcularConsumo();
  return removidas;
}

/** Igual a limparAbastecimentos_, pegando a trava (para o app e a abertura). */
function limparAbastecimentos() {
  var lock = LockService.getDocumentLock();
  lock.waitLock(30000);
  try { return limparAbastecimentos_(); } finally { lock.releaseLock(); }
}

function limparAbastecimentosMenu() {
  var n = limparAbastecimentos();
  SpreadsheetApp.getUi().alert(n ? n + ' abastecimento(s) duplicado(s) removido(s).' : 'Nenhum abastecimento duplicado.');
}

/* ---------------- Extratos CSV (Nubank) ---------------- */

function pastaExtratos_() {
  var pai = DriveApp.getFileById(ss_().getId()).getParents().next();
  var it = pai.getFoldersByName(PASTA_EXTRATOS);
  return it.hasNext() ? it.next() : pai.createFolder(PASTA_EXTRATOS);
}

/**
 * Lê um CSV da Nubank e devolve só as linhas de gasto.
 * Fatura do cartão: colunas date,title,amount (valor positivo = compra).
 * Extrato da conta: colunas Data,Valor,Identificador,Descrição (valor negativo = saída).
 */
function parseCsvNubank(texto, nomeArquivo) {
  var linhas = Utilities.parseCsv(String(texto).replace(/^\uFEFF/, ''));
  if (linhas.length < 2) return [];
  var h = linhas[0].map(semAcento_);
  function col(nomes) { for (var i = 0; i < h.length; i++) if (nomes.indexOf(h[i].trim()) >= 0) return i; return -1; }
  var iData = col(['date', 'data']), iValor = col(['amount', 'valor']);
  var iDesc = col(['title', 'descricao', 'description']);
  var iIdent = col(['identificador']);
  var conta = iIdent >= 0;
  if (iData < 0 || iValor < 0 || iDesc < 0) throw new Error('CSV sem colunas reconhecidas: ' + nomeArquivo);
  var out = [], vezes = {};
  linhas.slice(1).forEach(function (r) {
    if (!r[iData]) return;
    var v = num_(r[iValor]);
    if (v === '') return;
    var gasto = conta ? -v : v;
    if (gasto <= 0) return;
    var d = parseData_(String(r[iData]).trim());
    var desc = String(r[iDesc]).trim();
    var chave = Utilities.formatDate(d, 'GMT', 'yyyy-MM-dd') + '|' + gasto.toFixed(2) + '|' + desc;
    vezes[chave] = (vezes[chave] || 0) + 1;
    out.push({ data: d, descricao: desc, valor: Math.round(gasto * 100) / 100,
      id: conta && r[iIdent] ? 'nu:' + String(r[iIdent]).trim() : 'nu:' + chave + '|' + vezes[chave], origem: conta ? 'nubank conta' : 'nubank cartao' });
  });
  return out;
}

function classificarGasto_(desc) {
  var d = semAcento_(desc);
  function tem(lista) { return lista.some(function (p) { return d.indexOf(p) >= 0; }); }
  if (tem(PALAVRAS_SHELLBOX)) return { carro: true, categoria: 'combustivel', conta: 'N', obs: 'Já entra pelos recibos do Shell Box' };
  if (!tem(PALAVRAS_CARRO)) return { carro: false };
  var cat = 'outros';
  if (/posto|combust|ipiranga|petrobras|br mania|shell/.test(d)) cat = 'combustivel';
  else if (/estacion|estapar|zona azul/.test(d)) cat = 'estacionamento';
  else if (/sem parar|conectcar|veloe|taggy|pedagio/.test(d)) cat = 'pedagio';
  else if (/detran|ipva|licenciamento/.test(d)) cat = 'documentos';
  else if (/lava/.test(d)) cat = 'lavagem';
  else cat = 'manutencao';
  var parcela = /parcela\s*\d+\s*\/\s*\d+|\d+\s*\/\s*\d+\s*$/i.test(desc);
  if (cat === 'manutencao' || parcela) {
    return { carro: true, categoria: cat, conta: 'N', obs: 'Confira: se já está em Servicos, deixe conta = N; senão mude para S' };
  }
  return { carro: true, categoria: cat, conta: 'S', obs: '' };
}

// Extratos da conta que a Nubank manda por e-mail (PDF + OFX + CSV) quando você pede no app
var NUBANK_CSV_QUERY = 'from:todomundo@nubank.com.br has:attachment filename:csv';

/**
 * Lê os CSV da Nubank (anexos dos e-mails de extrato e arquivos soltos na pasta de extratos)
 * e grava na aba Gastos só os gastos do carro ainda não registrados.
 */
function importarExtratos() {
  garantirEstrutura();
  var lock = LockService.getDocumentLock();
  if (!lock.tryLock(30000)) return 0;   // outra importação está rodando
  try {
    return importarExtratosTravado_();
  } finally {
    lock.releaseLock();
  }
}

function importarExtratosTravado_() {
  var g = ss_().getSheetByName('Gastos');
  var vistos = idsExistentes_(g, 6);
  var props = PropertiesService.getDocumentProperties();
  var feitos = JSON.parse(props.getProperty('csvProcessados') || '{}');
  var rows = [];
  function processar(texto, nome, marca) {
    if (feitos[marca]) return;
    parseCsvNubank(texto, nome).forEach(function (x) {
      if (vistos[x.id]) return;
      var c = classificarGasto_(x.descricao);
      if (!c.carro) return;
      vistos[x.id] = true;
      rows.push([x.data, x.descricao, x.valor, c.categoria, x.origem, x.id, c.conta, c.obs]);
    });
    feitos[marca] = true;
  }
  GmailApp.search(NUBANK_CSV_QUERY, 0, 100).forEach(function (th) {
    th.getMessages().forEach(function (msg) {
      msg.getAttachments().forEach(function (a, i) {
        if (/\.csv$/i.test(a.getName())) processar(a.getDataAsString('UTF-8'), a.getName(), 'gmail:' + msg.getId() + ':' + i);
      });
    });
  });
  var files = pastaExtratos_().getFiles();
  while (files.hasNext()) {
    var f = files.next();
    if (!/\.csv$/i.test(f.getName()) && f.getMimeType() !== MimeType.CSV) continue;
    processar(f.getBlob().getDataAsString('UTF-8'), f.getName(), f.getId() + ':' + f.getLastUpdated().getTime());
  }
  props.setProperty('csvProcessados', JSON.stringify(feitos));
  if (rows.length) {
    g.getRange(g.getLastRow() + 1, 1, rows.length, COLS_GASTOS.length).setValues(rows);
    g.getRange(2, 1, g.getLastRow() - 1, COLS_GASTOS.length).sort({ column: 1, ascending: true });
  }
  return rows.length;
}

/** Rodado de hora em hora pelo gatilho. */
function importarTudo() {
  var r = { shellbox: 0, extratos: 0, erros: [] };
  try { r.shellbox = importarShellBox(); } catch (e) { r.erros.push('Shell Box: ' + e.message); }
  try { r.extratos = importarExtratos(); } catch (e) { r.erros.push('Extratos: ' + e.message); }
  PropertiesService.getDocumentProperties().setProperty('ultimaImportacao',
    JSON.stringify({ quando: new Date().toISOString(), r: r }));
  return r;
}

function importarTudoMenu() {
  var r = importarTudo();
  SpreadsheetApp.getUi().alert('Importação: ' + r.shellbox + ' abastecimento(s) do Shell Box e ' +
    r.extratos + ' gasto(s) de extratos.' + (r.erros.length ? '\n\nErros:\n' + r.erros.join('\n') : ''));
}

/* ---------------- App web ---------------- */

function urlApp_() { try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; } }

function mostrarLinkApp() {
  var url = urlApp_();
  var ui = SpreadsheetApp.getUi();
  if (!url) {
    ui.alert('O app ainda não foi publicado. No editor do Apps Script: Implantar > Nova implantação > ' +
      'Tipo "App da Web", Executar como "Eu", Quem pode acessar "Somente eu". Depois volte aqui.');
    return;
  }
  ui.showModalDialog(HtmlService.createHtmlOutput('<p style="font-family:Arial">Abra no celular e use ' +
    '"Adicionar à tela inicial":</p><p><a target="_blank" href="' + url + '">' + url + '</a></p>')
    .setWidth(520).setHeight(160), 'App do Clio');
}

/* ---------------- Ícone do app (tela inicial / favicon) ---------------- */

// URL pública de um PNG do ícone (o carro verde), terminando em .png. O Apps Script só aceita
// favicon por URL com extensão de imagem; deixe '' para não usar. Pode também ser definida em
// Configurações do projeto > Propriedades do script, com o nome ICONE_URL.
var ICONE_URL = '';
// true = no Android, "Adicionar à tela inicial" abre o app sem a barra do navegador.
var TELA_CHEIA_ANDROID = true;
// No iPhone, a tela cheia isola o login do Google e costuma pedir para entrar de novo; fica desligada.
var TELA_CHEIA_IOS = false;

function iconeUrl_() {
  try { return PropertiesService.getScriptProperties().getProperty('ICONE_URL') || ICONE_URL; } catch (e) { return ICONE_URL; }
}

/** Insere o conteúdo de outro arquivo HTML do projeto (Styles, Scripts, Icones) no Index. */
function include(nome) {
  return HtmlService.createHtmlOutputFromFile(nome).getContent();
}

function doGet() {
  // V4.0.1: o Google deixa a pessoa desmarcar permissões na tela de consentimento. Sem elas o app
  // não lê a planilha; em vez de dar erro, mostra o botão para autorizar de novo.
  var autorizar = urlAutorizacao_();
  if (autorizar) return paginaAutorizar_(autorizar);
  // V4: cada pessoa entra com a própria conta Google; só quem está na lista (aba Usuarios) passa
  try {
    var u = usuario_();
    if (!u.autorizado) {
      return paginaSemAcesso_(u.email
        ? 'A conta ' + u.email + ' ainda não tem acesso ao Pit Stop. Peça ao Wallace para te adicionar no app (menu > Perfil e acesso).'
        : 'Não foi possível identificar sua conta Google. Abra o link logado na sua conta Google (no app da Web, "Executar como" precisa ser "Usuário que acessa o app da Web").');
    }
  } catch (e) {
    if (/permiss[ãa]o para chamar|auth\/|Required permissions/i.test(e.message)) return paginaAutorizar_(urlAutorizacao_(true));
    return paginaSemAcesso_('Sua conta Google ainda não tem acesso à planilha do Pit Stop. Peça ao Wallace para te adicionar no app (menu > Perfil e acesso). Detalhe: ' + e.message);
  }
  SS_CACHE_ = central_();
  garantirEstrutura();
  limpezaUnica_();
  planoPreventivo33_();
  abaVeiculos_();
  var out = HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle('Pit Stop')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
  if (TELA_CHEIA_ANDROID) out.addMetaTag('mobile-web-app-capable', 'yes');
  if (TELA_CHEIA_IOS) out.addMetaTag('apple-mobile-web-app-capable', 'yes');
  var icone = iconeUrl_();
  if (icone) {
    try { out.setFaviconUrl(icone); } catch (e) { console.warn('ICONE_URL inválida (precisa terminar em .png/.ico): ' + e.message); }
  }
  return out;
}

/** V3.2: na primeira abertura depois da atualização, tira as duplicatas que já estavam na planilha. */
function limpezaUnica_() {
  var props = PropertiesService.getDocumentProperties();
  if (props.getProperty('limpezaAbast32')) return;
  try {
    var n = limparAbastecimentos();
    props.setProperty('limpezaAbast32', JSON.stringify({ quando: new Date().toISOString(), removidas: n }));
  } catch (e) {
    console.warn('Limpeza dos abastecimentos falhou: ' + e.message);
  }
}

/* ---------------- V3.3: plano preventivo revisado ---------------- */

// Itens novos do Plano. intervalo vazio = não conta por km. Fontes: plano do fabricante para o
// Clio 1.6 16v (velas 30 mil km, correia dentada 60 mil km) e boas práticas para carro com 190 mil km+.
var PLANO_NOVOS_33 = [
  ['fluido_direcao', 'Fluido da direção hidráulica', 40000, 24,
    'Boa prática (o manual não fixa prazo): conferir o nível em toda revisão e trocar a cada 2 anos ou 40 mil km. Fluido velho escurece e desgasta a bomba. O registro de 07/06/2023 foi só completar 0,5 L.',
    'Verificar/Trocar fluido da direção hidráulica (não lembro quando foi visto da última vez; o último registro que tenho é de 06/2023, quando completaram 0,5 L)'],
  ['freios', 'Revisão dos freios (pastilhas, discos e tambores)', 10000, 12,
    'Inspeção anual. A troca das peças depende do desgaste que a oficina medir.',
    'Revisão dos freios: pastilhas, discos e tambores (a última foi em 11/2024, quando trocaram tambor e cilindro de roda)'],
  ['velas', 'Velas de ignição', 30000, 36,
    'Fabricante: 30 mil km. Nenhuma troca nas notas desde 2023: pedir para verificar.', ''],
  ['correia_acessorios', 'Correia de acessórios (alternador) e tensor', 60000, 48,
    'Costuma ir junto com o kit da correia dentada. Confirmar se foi trocada em 17/11/2023.', ''],
  ['bateria', 'Bateria (troca)', '', 36, 'Bateria dura em média 2 a 4 anos: aqui conta 3 anos desde a última troca. A partir de 2 anos, peça um teste de carga nas revisões.', ''],
  ['suspensao', 'Revisão da suspensão e da direção (amortecedores, bieletas, pivôs, terminais)', 20000, 12,
    'Carro com mais de 190 mil km: inspeção anual.', ''],
  ['ar_condicionado', 'Ar-condicionado (higienização e filtro de cabine)', 15000, 12,
    'Uma vez por ano. Ligado à pendência "Manutenção do ar-condicionado".', '']
];
var PLANO_TEXTOS_33 = {
  alinhamento: 'Alinhamento dos pneus (troquei os 4 recentemente no MercadoCar, mas só fiz o balanceamento)',
  fluido_freio: 'Troca do fluido de freio + ajustes necessários nessa troca'
};
var PLANO_OBS_33 = {
  correia_dentada: '60 mil km é o intervalo do fabricante para o motor 1.6 16v; os 4 anos são margem pela idade da borracha.',
  oleo_motor: 'Fabricante: 15 mil km ou 1 ano. Aqui fica 10 mil km pela idade e pela quilometragem do motor.'
};

/**
 * Copia as fórmulas (E a N) da linha 2 do Plano para outra linha, com as referências ajustadas.
 * Copiar em vez de escrever o texto da fórmula funciona em qualquer idioma da planilha
 * (em português o separador é ";" e uma fórmula com "," dá erro de análise).
 */
function copiarFormulasPlano_(pl, linha) {
  pl.getRange(2, 5, 1, 10).copyTo(pl.getRange(linha, 5, 1, 10));
}

/** Refaz as fórmulas das linhas do Plano que estão com erro (ex.: as criadas pela 3.3.0). */
function consertarPlano_() {
  var pl = aba_(ABAS.plano);
  if (!pl || pl.getLastRow() < 3) return 0;
  var n = pl.getLastRow() - 1;
  var cat = pl.getRange(2, 1, n, 1).getValues(), disp = pl.getRange(2, 5, n, 10).getDisplayValues();
  var feitos = 0;
  for (var i = 1; i < n; i++) {   // i = 0 é a linha 2, a referência
    if (!cat[i][0]) continue;
    if (disp[i].some(function (v) { return /^#/.test(String(v)); })) { copiarFormulasPlano_(pl, i + 2); feitos++; }
  }
  return feitos;
}

/** Aplica a revisão do plano uma vez só (pode rodar de novo sem duplicar nada). */
function planoPreventivo33_() {
  var props = PropertiesService.getDocumentProperties();
  if (!props.getProperty('plano331')) {
    try {
      var c = consertarPlano_();
      props.setProperty('plano331', JSON.stringify({ quando: new Date().toISOString(), consertadas: c }));
    } catch (e) {
      console.warn('Conserto do plano falhou: ' + e.message);
    }
  }
  if (props.getProperty('plano33')) return;
  var lock = LockService.getDocumentLock();
  if (!lock.tryLock(20000)) return;
  try {
    var r = aplicarPlano33_();
    props.setProperty('plano33', JSON.stringify({ quando: new Date().toISOString(), r: r }));
  } catch (e) {
    console.warn('Revisão do plano falhou: ' + e.message);
  } finally {
    lock.releaseLock();
  }
}

function aplicarPlano33_() {
  var pl = aba_(ABAS.plano), li = aba_(ABAS.listas), it = aba_(ABAS.itens);
  var feito = { categorias: 0, linhas: 0, itens: 0 };
  // 1) categorias novas na aba Listas
  var cats = li.getRange('A2:A').getValues().map(function (r) { return r[0]; }).filter(String);
  PLANO_NOVOS_33.forEach(function (n) {
    if (cats.indexOf(n[0]) < 0) { li.getRange(li.getLastRow() + 1, 1).setValue(n[0]); cats.push(n[0]); feito.categorias++; }
  });
  // 2) o fluido da direção de 07/06/2023 estava como "direcao" (peças); passa para a categoria nova
  if (it.getLastRow() >= 2) {
    var vi = it.getRange(2, 5, it.getLastRow() - 1, 2).getValues();
    vi.forEach(function (r, i) {
      if (r[1] === 'direcao' && /dire[cç][aã]o hidr/i.test(r[0]) && /[oó]leo|fluido/i.test(r[0])) {
        it.getRange(i + 2, 6).setValue('fluido_direcao'); feito.itens++;
      }
    });
  }
  // 3) coluna P (texto para o mecânico) e itens novos no Plano
  pl.getRange(1, 16).setValue('texto_mecanico');
  pl.getRange(1, 15).copyFormatToRange(pl, 16, 16, 1, 1);
  var v = pl.getRange(2, 1, Math.max(pl.getLastRow() - 1, 1), 16).getValues();
  var existe = {};
  v.forEach(function (r, i) { if (r[0]) existe[r[0]] = i + 2; });
  PLANO_NOVOS_33.forEach(function (n) {
    if (existe[n[0]]) return;
    var linha = pl.getLastRow() + 1;
    pl.getRange(linha, 1, 1, 4).setValues([[n[0], n[1], n[2], n[3]]]);
    copiarFormulasPlano_(pl, linha);
    pl.getRange(linha, 15, 1, 2).setValues([[n[4], n[5]]]);
    pl.getRange(2, 1, 1, 4).copyFormatToRange(pl, 1, 4, linha, linha);
    existe[n[0]] = linha; feito.linhas++;
  });
  Object.keys(PLANO_TEXTOS_33).forEach(function (c) {
    if (existe[c] && !pl.getRange(existe[c], 16).getValue()) pl.getRange(existe[c], 16).setValue(PLANO_TEXTOS_33[c]);
  });
  Object.keys(PLANO_OBS_33).forEach(function (c) { if (existe[c]) pl.getRange(existe[c], 15).setValue(PLANO_OBS_33[c]); });
  return feito;
}

/** Lê um número mesmo que a célula esteja formatada como data. */
function numCelula_(v) { return v instanceof Date ? Math.round((v - new Date(1899, 11, 30)) / 864000) / 100 : Number(v); }

function iso_(d) { return d instanceof Date ? Utilities.formatDate(d, ss_().getSpreadsheetTimeZone(), 'yyyy-MM-dd') : ''; }
function linhas_(nome, ncols) {
  var sh = ss_().getSheetByName(nome);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, ncols || sh.getLastColumn()).getValues();
}

/** Tudo que o app precisa para desenhar a tela, já calculado. */
function getDashboard() {
  SpreadsheetApp.flush();
  var hoje = hoje_();
  var kmAtual = Number(carro_(CARRO.kmAtual)) || 0;
  var kmDia = numCelula_(carro_(CARRO.kmDia)) || 0;

  // Manutenções do plano, com % do intervalo já usado
  var alertas = linhas_(ABAS.plano, 16).filter(function (r) { return r[0]; }).map(function (r) {
    // célula com erro (#REF!, #ERROR!...) vira vazia: um erro na planilha não pode travar o app
    r = r.map(function (c) { return typeof c === 'string' && /^#[A-Z\/0!?]+/.test(c) ? '' : c; });
    var semRegistro = !(r[4] instanceof Date) && r[5] === '';
    var pctKm = (r[2] && r[5] !== '') ? (kmAtual - r[5]) / r[2] : null;
    var pctT = (r[3] && r[4] instanceof Date) ? (hoje - r[4]) / (r[3] * 30.4375 * 86400000) : null;
    var pct = Math.max(pctKm === null ? 0 : pctKm, pctT === null ? 0 : pctT);
    var dias = [];
    if (r[6] instanceof Date) dias.push(Math.round((r[6] - hoje) / 86400000));
    if (r[7] !== '' && kmDia > 0) dias.push(Math.round((Number(r[7]) - kmAtual) / kmDia));
    return {
      categoria: r[0], nome: r[1], intervaloKm: r[2], intervaloMeses: r[3],
      ultimaData: iso_(r[4]), ultimoKm: r[5], proximaData: iso_(r[6]), proximoKm: r[7],
      kmRestantes: r[8], dias: dias.length ? Math.min.apply(null, dias) : null, vencePor: r[11],
      dataPrevista: iso_(r[12]), status: semRegistro ? 'SEM REGISTRO' : (r[13] || 'OK'), pct: isFinite(pct) ? Math.round(pct * 100) : 0, obs: r[14],
      semRegistro: semRegistro, textoMecanico: r[15] || ''
    };
  }).sort(function (a, b) {
    // vencidos, depois em breve e sem registro ("Verificar"), depois em dia; dentro de cada grupo, o mais usado antes
    function grupo(x) { return x.status === 'VENCIDO' ? 0 : (x.semRegistro || x.status === 'EM BREVE') ? 1 : 2; }
    return grupo(a) - grupo(b) || b.pct - a.pct;
  });

  var pend = linhas_(ABAS.pend, 7).filter(function (r) { return r[1] && String(r[4]).toLowerCase() !== 'feita'; })
    .map(function (r) {
      return { id: r[0], descricao: r[1], venceData: iso_(r[2]), venceKm: numCelula_(r[3]) || '',
        atrasada: (r[2] instanceof Date && r[2] < hoje) || (r[3] !== '' && Number(r[3]) <= kmAtual), obs: r[6] };
    });

  // Gastos por mês (últimos 12): serviços + combustível + extratos marcados conta = S
  var meses = {}, ordem = [];
  for (var k = 11; k >= 0; k--) {
    var dm = new Date(hoje.getFullYear(), hoje.getMonth() - k, 1);
    var chave = Utilities.formatDate(dm, 'GMT', 'yyyy-MM');
    meses[chave] = { mes: chave, servicos: 0, combustivel: 0, outros: 0 };
    ordem.push(chave);
  }
  function soma(d, campo, v) {
    if (!(d instanceof Date)) return;
    var c = Utilities.formatDate(new Date(d.getFullYear(), d.getMonth(), 1), 'GMT', 'yyyy-MM');
    if (meses[c]) meses[c][campo] += Number(v) || 0;
  }
  linhas_(ABAS.serv, 6).forEach(function (r) { soma(r[1], 'servicos', r[5]); });
  var abast = linhas_(ABAS.abast, 14);
  abast.forEach(function (r) { soma(r[1], 'combustivel', r[5]); });
  linhas_('Gastos', 8).forEach(function (r) { if (String(r[6]).toUpperCase() === 'S') soma(r[0], r[3] === 'combustivel' ? 'combustivel' : 'outros', r[2]); });
  var serie = ordem.map(function (c) {
    var m = meses[c]; m.total = Math.round((m.servicos + m.combustivel + m.outros) * 100) / 100; return m;
  });
  var total12 = serie.reduce(function (s, m) { return s + m.total; }, 0);

  // Consumo médio: leituras de km (serviços, abastecimentos e painel) x litros comprados entre elas
  var leituras = [];
  linhas_(ABAS.serv, 3).forEach(function (r) { if (r[1] instanceof Date && r[2]) leituras.push([r[1], Number(r[2])]); });
  abast.forEach(function (r) { if (r[1] instanceof Date && r[2] !== '' && Number(r[2]) > 0) leituras.push([r[1], Number(r[2])]); });
  var dk = carro_(CARRO.dataKmInformado);
  if (dk instanceof Date) leituras.push([dk, Number(carro_(CARRO.kmInformado))]);
  leituras.sort(function (a, b) { return a[0] - b[0]; });
  var consumo = null;
  if (leituras.length >= 2) {
    var fim = leituras[leituras.length - 1];
    var ini = null;
    for (var j = leituras.length - 2; j >= 0; j--) {
      if (fim[0] - leituras[j][0] >= 60 * 86400000) { ini = leituras[j]; break; }
    }
    if (ini) {
      var l = 0, gasto = 0;
      abast.forEach(function (r) { if (r[1] instanceof Date && r[1] >= ini[0] && r[1] < fim[0]) { l += Number(r[3]) || 0; gasto += Number(r[5]) || 0; } });
      var kmRod = fim[1] - ini[1];
      // fora de 5–20 km/l provavelmente faltam abastecimentos registrados (ex.: pagos no cartão)
      if (l > 0 && kmRod > 0 && kmRod / l >= 5 && kmRod / l <= 20) consumo = { kmL: Math.round(kmRod / l * 10) / 10, custoKm: Math.round(gasto / kmRod * 100) / 100,
        de: iso_(ini[0]), ate: iso_(fim[0]), km: kmRod, litros: Math.round(l * 10) / 10 };
    }
  }

  var ultimos = abast.filter(function (r) { return r[1] instanceof Date; })
    .sort(function (a, b) { return b[1] - a[1]; }).slice(0, 6).map(function (r) {
      return { id: r[0], data: iso_(r[1]), km: r[2], litros: r[3], total: r[5], posto: r[6], origem: r[12], obs: r[10] };
    });
  var conta = CTX_ ? infoConta_() : null;
  // importação do Gmail (Shell Box e Nubank) é só do Clio e só do dono
  var imp = conta && !conta.veiculo.central ? null : JSON.parse(PropertiesService.getDocumentProperties().getProperty('ultimaImportacao') || 'null');

  return {
    carro: { placa: carro_(2), modelo: carro_(3), kmAtual: kmAtual, dataKm: iso_(carro_(CARRO.dataKmAtual)), kmDia: kmDia },
    alertas: alertas, pendencias: pend, gastos: { meses: serie, total12: Math.round(total12 * 100) / 100,
      mediaMes: Math.round(total12 / 12 * 100) / 100, mesAtual: serie[serie.length - 1].total },
    consumo: consumo, abastecimentos: ultimos, ultimaImportacao: imp,
    categorias: aba_(ABAS.listas).getRange('A2:A').getValues().map(function (r) { return r[0]; }).filter(String),
    planilha: ss_().getUrl(),
    mecanico: MECANICO, versao: VERSAO_APP, conta: conta
  };
}

/** "Fiz essa manutenção": cria um serviço com um item da categoria. */
function registrarManutencaoRapida(d) {
  var nome = d.descricao;
  if (!nome) linhas_(ABAS.plano, 2).forEach(function (r) { if (r[0] === d.categoria) nome = r[1]; });
  nome = nome || d.categoria;
  return registrarServico({ data: d.data, km: d.km, oficina: d.oficina, num_os: '', pagamento: d.pagamento || '',
    link: '', obs: 'Registrado pelo app',
    itens: [{ tipo: d.valor_mo ? 'peça' : 'serviço', descricao: nome, categoria: d.categoria, qtd: 1, valor_unit: d.valor || 0 }]
      .concat(d.valor_mo ? [{ tipo: 'serviço', descricao: 'Mão de obra', categoria: 'outros', qtd: 1, valor_unit: d.valor_mo }] : []) });
}

function marcarPendenciaFeita(id) {
  var pe = aba_(ABAS.pend);
  var v = pe.getRange(2, 1, pe.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < v.length; i++) {
    if (v[i][0] === id) {
      pe.getRange(i + 2, 5, 1, 2).setValues([['feita', hoje_()]]);
      return true;
    }
  }
  throw new Error('Pendência não encontrada: ' + id);
}

function adicionarPendencia(d) {
  var pe = aba_(ABAS.pend);
  var id = proximoId_(pe, 'P');
  pe.appendRow([id, d.descricao, d.data ? parseData_(d.data) : '', num_(d.km), 'aberta', '', d.obs || '']);
  return id;
}

/** Linha (na planilha) da pendência com esse id. */
function linhaPendencia_(id) {
  var pe = aba_(ABAS.pend);
  if (pe.getLastRow() < 2) throw new Error('Pendência não encontrada: ' + id);
  var v = pe.getRange(2, 1, pe.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < v.length; i++) if (v[i][0] === id) return i + 2;
  throw new Error('Pendência não encontrada: ' + id);
}

/** Edita uma pendência pelo app. d = {id, descricao, data, km, obs} */
function editarPendencia(d) {
  if (!d || !d.id) throw new Error('Pendência sem id.');
  if (!String(d.descricao || '').trim()) throw new Error('Descreva a pendência.');
  var lock = LockService.getDocumentLock();
  lock.waitLock(10000);
  try {
    var pe = aba_(ABAS.pend), linha = linhaPendencia_(d.id);
    pe.getRange(linha, 2, 1, 3).setValues([[String(d.descricao).trim(), d.data ? parseData_(d.data) : '', num_(d.km)]]);
    pe.getRange(linha, 7).setValue(d.obs || '');
    return d.id;
  } finally {
    lock.releaseLock();
  }
}

/** Exclui a linha da pendência (o app pede para confirmar antes). */
function excluirPendencia(id) {
  var lock = LockService.getDocumentLock();
  lock.waitLock(10000);
  try {
    aba_(ABAS.pend).deleteRow(linhaPendencia_(id));
    return true;
  } finally {
    lock.releaseLock();
  }
}

function salvarKmAbastecimento(id, km) {
  var ab = aba_(ABAS.abast);
  var v = ab.getRange(2, 1, ab.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < v.length; i++) {
    if (v[i][0] === id) {
      ab.getRange(i + 2, 3).setValue(num_(km));
      recalcularConsumo();
      return true;
    }
  }
  throw new Error('Abastecimento não encontrado: ' + id);
}

/** Botão "importar" do app: lê o Gmail do dono, então só roda para o dono e no Clio. */
function importarAgoraApp() {
  if (CTX_ && (CTX_.usuario.papel !== 'dono' || CTX_.veiculo.planilha_id !== SHEET_ID)) return { shellbox: 0, extratos: 0, erros: [], pulou: true };
  return importarTudo();
}
