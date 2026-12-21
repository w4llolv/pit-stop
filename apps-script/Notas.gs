/**
 * Notas.gs — leitura automática das notas de serviço (V3.1).
 *
 * Como funciona:
 *  1. Você continua subindo a nota (PDF ou foto) na pasta "Manutenção - Ordens de Serviço"
 *     do Drive, como já faz, ou envia pelo botão "Nota de serviço" do app.
 *  2. O script acha os arquivos novos, lê o texto (OCR do próprio Google Drive) e sugere
 *     data, km, oficina, nº da OS, total e categorias.
 *  3. A nota aparece no app em "Notas para revisar". Você confere e toca em Salvar:
 *     ela vira um serviço na aba Servicos (com o link do arquivo) e atualiza o Plano.
 *
 * Nada é gravado em Servicos/Itens sem a sua confirmação. Controle dos arquivos já vistos:
 * aba "Notas" (criada sozinha). Arquivos já ligados a um serviço (coluna link_drive)
 * entram como "registrada" e não aparecem para revisão.
 */

var PASTA_NOTAS = 'Manutenção - Ordens de Serviço';
var COLS_NOTAS = ['arquivo_id', 'nome', 'link', 'status', 'data', 'km', 'oficina', 'num_os', 'total',
  'categorias', 'servico_id', 'lido_em', 'texto'];
var MAX_OCR_POR_EXECUCAO = 8;   // cada OCR leva alguns segundos; o resto fica para a próxima rodada

// Palavras (sem acento, minúsculas) que sugerem cada categoria da aba Listas
var PALAVRAS_CATEGORIA = [
  ['oleo_motor', /oleo (do |de )?motor|troca de oleo|\b(0|5|10|15|20)w ?-?\d0\b|lubrificante|oleo sintetico|oleo semi/],
  ['filtro_oleo', /filtro (do |de )?oleo/],
  ['filtro_ar', /filtro (do |de )?ar\b(?! cond)/],
  ['filtro_combustivel', /filtro (do |de )?combust|filtro de gasolina/],
  ['correia_dentada', /correia dentada|kit correia|kit de correia|tensor/],
  ['fluido_freio', /fluido (de |do )?freio|oleo (de |do )?freio|\bdot ?[345]\b/],
  ['freios', /pastilha|disco de freio|lona de freio|sapata|cilindro de roda|regulagem de freio/],
  ['arrefecimento', /arrefec|radiador|radiex|aditivo|agua desmi|agua d.?eminera|reservat|valvula term|mangueira|bomba d.?agua|tubo d.?agua/],
  ['alinhamento', /alinhamento|cambagem|caster/],
  ['balanceamento', /balanceamento/],
  ['pneus', /\bpneu|rodizio|mont\.? pneu|montagem/],
  ['rodas', /\broda\b|calota|parafuso de roda/],
  ['oleo_cambio', /oleo (de |do )?cambio/],
  ['transmissao', /embreagem|cambio|homocinetica|coifa|semi.?eixo/],
  ['suspensao', /amortecedor|bucha|pivo|bandeja|batente|coxim|bieleta|mola/],
  ['fluido_direcao', /(fluido|oleo) (da |de |do )?direcao/],
  ['direcao', /direcao|terminal de direcao|caixa de direcao|barra axial/],
  ['velas', /\bvelas?\b|cabos? de vela/],
  ['correia_acessorios', /correia (do |de |dos )?(alternador|acessorios)|correia poli.?v|correia poly/],
  ['bateria', /bateria/],
  ['ar_condicionado', /ar.?condicionado|higieniza|filtro (de |da )?cabine|filtro (de )?polen|gas do ar/],
  ['eletrica', /bateria|alternador|motor de arranque|lampada|farol|fusivel|rele|chicote/],
  ['injecao', /injecao|bico|limpeza de bicos|tbi|corpo de borboleta|sonda|sensor/],
  ['motor', /junta|retifica|cabecote|bobina|coxim do motor/]
];

/* ---------------- Estrutura ---------------- */

function abaNotas_() {
  var sh = ss_().getSheetByName('Notas');
  if (!sh) {
    sh = ss_().insertSheet('Notas', ss_().getSheets().length);
    sh.getRange(1, 1, 1, COLS_NOTAS.length).setValues([COLS_NOTAS])
      .setBackground('#1F3A5F').setFontColor('#FFFFFF').setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('E:E').setNumberFormat('dd/mm/yyyy');
    sh.getRange('I:I').setNumberFormat('R$ #,##0.00');
    sh.getRange('L:L').setNumberFormat('dd/mm/yyyy hh:mm');
    sh.setColumnWidth(2, 240); sh.setColumnWidth(13, 300);
  }
  return sh;
}

function pastaNotas_() {
  var pai = DriveApp.getFileById(ss_().getId()).getParents().next();
  var it = pai.getFoldersByName(PASTA_NOTAS);
  return it.hasNext() ? it.next() : pai.createFolder(PASTA_NOTAS);
}

/** PDFs e imagens da pasta de notas (inclui subpastas). */
function arquivosNotas_(pasta, out) {
  out = out || [];
  var fs = pasta.getFiles();
  while (fs.hasNext()) {
    var f = fs.next(), mt = f.getMimeType();
    if (mt === MimeType.PDF || mt.indexOf('image/') === 0) out.push(f);
  }
  var sub = pasta.getFolders();
  while (sub.hasNext()) arquivosNotas_(sub.next(), out);
  return out;
}

function idDoLink_(link) { var m = String(link || '').match(/[-\w]{25,}/); return m ? m[0] : ''; }

/* ---------------- OCR ---------------- */

/**
 * Lê o texto de um PDF/imagem: faz uma cópia temporária convertida em Google Docs
 * (o Drive aplica OCR em português), exporta como texto e manda a cópia para a lixeira.
 * Usa a API REST do Drive com o token do próprio script (não precisa ativar serviço avançado).
 */
function lerTextoArquivo_(arquivoId) {
  var token = ScriptApp.getOAuthToken();
  var base = 'https://www.googleapis.com/drive/v3/files/';
  var r = UrlFetchApp.fetch(base + arquivoId + '/copy?ocrLanguage=pt&fields=id&supportsAllDrives=true', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify({ name: 'tmp-ocr-clio', mimeType: MimeType.GOOGLE_DOCS })
  });
  if (r.getResponseCode() !== 200) throw new Error('OCR falhou (' + r.getResponseCode() + '): ' + r.getContentText().slice(0, 200));
  var docId = JSON.parse(r.getContentText()).id;
  try {
    var t = UrlFetchApp.fetch(base + docId + '/export?mimeType=text/plain', {
      headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true
    });
    return t.getResponseCode() === 200 ? t.getContentText('UTF-8') : '';
  } finally {
    try { DriveApp.getFileById(docId).setTrashed(true); } catch (e) { /* segue */ }
  }
}

/* ---------------- Interpretação do texto ---------------- */

/** Número no formato brasileiro ("1.570,00", "189.875") ou '' se não for número. */
function numNota_(s) { try { var n = num_(s); return typeof n === 'number' ? n : ''; } catch (e) { return ''; } }

/**
 * Sugere os campos a partir do nome do arquivo ("AAAA.MM.DD - OS nnn") e do texto lido.
 * Tudo aqui é sugestão: o app mostra para você conferir antes de gravar.
 */
function interpretarNota_(texto, nome, criadoEm) {
  var t = String(texto || '');
  var s = semAcento_(t);
  var out = { data: null, km: '', oficina: '', num_os: '', total: '', categorias: [] };

  // Data: nome do arquivo > "São Paulo, 30/04/2024" no texto > data de criação do arquivo
  var m = String(nome).match(/(\d{4})[.\-_ ](\d{2})[.\-_ ](\d{2})/);
  if (m) out.data = new Date(+m[1], +m[2] - 1, +m[3]);
  if (!out.data) {
    var hoje = new Date(), re = /(\d{2})\/(\d{2})\/(\d{4})/g, d;
    while ((d = re.exec(t))) {
      var dt = new Date(+d[3], +d[2] - 1, +d[1]);
      if (dt.getFullYear() >= 2015 && dt <= hoje) { out.data = dt; break; }
    }
  }
  if (!out.data) out.data = criadoEm ? new Date(criadoEm.getFullYear(), criadoEm.getMonth(), criadoEm.getDate()) : hoje_();

  // Nº da OS: nome do arquivo > texto
  m = String(nome).match(/\bO\.?S\.?\s*([\w\-]+)/i);
  if (m) out.num_os = m[1];
  if (!out.num_os) {
    m = t.match(/(?:O\.\s?S\.?|Nota de servi[çc]o(?:\s*n\.?)?|Ordem de servi[çc]o)\s*[:nº°.]*\s*(\d[\d\-]{1,12})/i);
    if (m) out.num_os = m[1];
  }

  // km: "Km: 189.875", "Quilometragem 180994"
  var kmAtual = Number(carro_(CARRO.kmAtual)) || 0;
  var reKm = /(?:\bkm|quilometragem|hod[oô]metro)\s*[:.\-]?\s*(\d{1,3}(?:[.\s]\d{3})+|\d{4,6})/gi, k;
  while ((k = reKm.exec(t))) {
    var v = Number(String(k[1]).replace(/[.\s]/g, ''));
    if (v >= 1000 && v <= Math.max(kmAtual, 0) + 50000) { out.km = v; break; }
  }

  // Total: último "Total ... R$ 1.570,00" / "TOTAL GERAL 1.230,00" / "Valor total"
  var reTot = /(?:total(?:\s+geral)?|valor\s+total|total\s+a\s+pagar)\s*:?\s*(?:R\$)?\s*(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})/gi, tt;
  while ((tt = reTot.exec(t))) { var n = numNota_(tt[1]); if (n !== '' && n > 0) out.total = n; }

  // Oficina: alguma já usada em Servicos que apareça no texto
  var oficinas = {};
  linhas_(ABAS.serv, 4).forEach(function (r) { if (r[3]) oficinas[r[3]] = true; });
  ['MercadoCar', 'PIAA Centro Automotivo', 'Sergio Motors'].forEach(function (o) { oficinas[o] = true; });
  Object.keys(oficinas).some(function (o) {
    var chave = semAcento_(o).replace(/[^a-z0-9 ]/g, '').split(' ').filter(function (w) { return w.length >= 4; })[0];
    if (chave && s.replace(/[^a-z0-9 ]/g, '').indexOf(chave) >= 0) { out.oficina = o; return true; }
    return false;
  });

  // Categorias sugeridas (só as que existem na aba Listas)
  var validas = {};
  aba_(ABAS.listas).getRange('A2:A').getValues().forEach(function (r) { if (r[0]) validas[r[0]] = true; });
  PALAVRAS_CATEGORIA.forEach(function (p) {
    if (validas[p[0]] && p[1].test(s) && out.categorias.indexOf(p[0]) < 0) out.categorias.push(p[0]);
  });
  // "fluido de freio" não deve marcar "freios" sozinho
  if (out.categorias.indexOf('fluido_freio') >= 0 && !/pastilha|disco|lona|sapata|cilindro|regulagem/.test(s)) {
    out.categorias = out.categorias.filter(function (c) { return c !== 'freios'; });
  }
  // V3.3: categorias mais específicas ganham das genéricas
  function tira(geral, especifica, exceto) {
    if (out.categorias.indexOf(especifica) >= 0 && !(exceto && exceto.test(s))) {
      out.categorias = out.categorias.filter(function (c) { return c !== geral; });
    }
  }
  tira('direcao', 'fluido_direcao', /terminal|caixa de direcao|barra axial/);
  tira('eletrica', 'bateria', /alternador|motor de arranque|lampada|farol|fusivel|rele|chicote/);
  return out;
}

/* ---------------- Busca de notas novas ---------------- */

/** Procura arquivos novos na pasta de notas, lê e deixa para revisão. Rodado pelo app, pelo menu e pelo gatilho. */
function buscarNotasNovas() {
  var lock = LockService.getDocumentLock();
  if (!lock.tryLock(5000)) return { novas: 0, pendentes: contarNotasPendentes_(), ocupado: true };
  try {
    var sh = abaNotas_();
    var vistos = idsExistentes_(sh, 1);
    var ligados = {};
    linhas_(ABAS.serv, 8).forEach(function (r) { var id = idDoLink_(r[7]); if (id) ligados[id] = r[0]; });

    var novas = 0, ocr = 0, erros = [];
    var arquivos = arquivosNotas_(pastaNotas_());
    arquivos.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });   // mais recentes primeiro
    arquivos.forEach(function (f) {
      var id = f.getId();
      if (vistos[id]) return;
      if (ligados[id]) {
        sh.appendRow([id, f.getName(), f.getUrl(), 'registrada', '', '', '', '', '', '', ligados[id], new Date(), '']);
        vistos[id] = true;
        return;
      }
      if (ocr >= MAX_OCR_POR_EXECUCAO) return;
      ocr++;
      var texto = '', erro = '';
      try { texto = lerTextoArquivo_(id); } catch (e) { erro = e.message; erros.push(f.getName() + ': ' + e.message); }
      var p = interpretarNota_(texto, f.getName(), f.getDateCreated());
      sh.appendRow([id, f.getName(), f.getUrl(), 'nova', p.data, p.km, p.oficina, p.num_os, p.total,
        p.categorias.join(','), '', new Date(), (erro ? '[sem texto: ' + erro + '] ' : '') + String(texto).slice(0, 4000)]);
      vistos[id] = true;
      novas++;
    });
    PropertiesService.getDocumentProperties().setProperty(chaveBuscaNotas_(), String(Date.now()));
    return { novas: novas, pendentes: contarNotasPendentes_(), erros: erros };
  } finally {
    lock.releaseLock();
  }
}

/** Hora da última busca, separada por veículo (o Clio mantém a chave antiga). */
function chaveBuscaNotas_() {
  var id = ss_().getId();
  return id === SHEET_ID ? 'ultimaBuscaNotas' : 'ultimaBuscaNotas_' + id;
}

/** Chamado pelo app ao abrir: só busca de novo se a última busca tiver mais de 10 minutos. */
function buscarNotasSeVelho() {
  var ult = Number(PropertiesService.getDocumentProperties().getProperty(chaveBuscaNotas_()) || 0);
  if (Date.now() - ult < 10 * 60000) return { novas: 0, pendentes: contarNotasPendentes_(), pulou: true };
  return buscarNotasNovas();
}

function contarNotasPendentes_() {
  var sh = ss_().getSheetByName('Notas');
  if (!sh || sh.getLastRow() < 2) return 0;
  return sh.getRange(2, 4, sh.getLastRow() - 1, 1).getValues().filter(function (r) { return r[0] === 'nova'; }).length;
}

/* ---------------- App: listar, confirmar, ignorar, enviar ---------------- */

/** Notas aguardando revisão, já com sugestões e possível serviço existente para anexar. */
function getNotasPendentes() {
  var sh = ss_().getSheetByName('Notas');
  if (!sh || sh.getLastRow() < 2) return [];
  var servs = linhas_(ABAS.serv, 9);
  return sh.getRange(2, 1, sh.getLastRow() - 1, COLS_NOTAS.length).getValues()
    .filter(function (r) { return r[3] === 'nova'; })
    .map(function (r) { return notaObj_(r, servs); });
}

function notaObj_(r, servs) {
  var data = r[4] instanceof Date ? r[4] : null;
  // Serviço já lançado sem nota (ex.: S10 dos pneus): mesma data ou mesmo nº de OS, sem link
  var cand = null;
  (servs || []).forEach(function (s) {
    if (cand || s[7]) return;
    var mesmaData = data && s[1] instanceof Date && Math.abs(s[1] - data) < 86400000 * 2;
    var mesmaOs = r[7] && s[4] && String(s[4]).replace(/^0+/, '') === String(r[7]).replace(/^0+/, '');
    if (mesmaData || mesmaOs) cand = { id: s[0], data: iso_(s[1]), oficina: s[3], km: s[2] };
  });
  return {
    arquivoId: r[0], nome: r[1], link: r[2], data: iso_(data), km: r[5], oficina: r[6], numOs: String(r[7] || ''),
    total: r[8], categorias: String(r[9] || '').split(',').filter(String), texto: String(r[12] || '').slice(0, 1500),
    anexarEm: cand
  };
}

function linhaNota_(arquivoId) {
  var sh = abaNotas_();
  var v = sh.getLastRow() >= 2 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues() : [];
  for (var i = 0; i < v.length; i++) if (v[i][0] === arquivoId) return i + 2;
  throw new Error('Nota não encontrada na aba Notas.');
}

/**
 * Confirma uma nota revisada no app.
 * d = {arquivoId, modo:'novo'|'anexar', servicoId, data, km, oficina, num_os, pagamento, total, obs,
 *      itens:[{categoria, descricao, valor}]}
 */
function confirmarNota(d) {
  var sh = abaNotas_();
  var linha = linhaNota_(d.arquivoId);
  var link = sh.getRange(linha, 3).getValue();
  var servId;

  if (d.modo === 'anexar') {
    var sv = aba_(ABAS.serv), ids = sv.getRange(2, 1, Math.max(sv.getLastRow() - 1, 1), 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (ids[i][0] === d.servicoId) {
        sv.getRange(i + 2, 8).setValue(link);
        if (d.num_os && !sv.getRange(i + 2, 5).getValue()) sv.getRange(i + 2, 5).setValue(d.num_os);
        servId = d.servicoId;
        break;
      }
    }
    if (!servId) throw new Error('Serviço ' + d.servicoId + ' não encontrado.');
  } else {
    var itens = (d.itens || []).filter(function (x) { return x.categoria; }).map(function (x) {
      return { tipo: 'serviço', descricao: x.descricao || nomeCategoria_(x.categoria), categoria: x.categoria, qtd: 1,
        valor_unit: numNota_(x.valor) || 0 };
    });
    var total = numNota_(d.total) || 0;
    var soma = itens.reduce(function (s, x) { return s + (Number(x.valor_unit) || 0); }, 0);
    if (total > soma + 0.004) itens.push({ tipo: 'serviço', descricao: itens.length ? 'Demais itens da nota' : 'Serviço (nota)',
      categoria: 'outros', qtd: 1, valor_unit: Math.round((total - soma) * 100) / 100 });
    if (!itens.length) throw new Error('Escolha pelo menos uma categoria ou informe o total.');
    servId = registrarServico({ data: d.data, km: d.km, oficina: d.oficina, num_os: d.num_os, pagamento: d.pagamento,
      link: link, obs: d.obs || 'Lançado pela leitura automática da nota', itens: itens });
  }
  sh.getRange(linha, 4).setValue('registrada');
  sh.getRange(linha, 11).setValue(servId);
  return servId;
}

function nomeCategoria_(cat) {
  var nome = '';
  linhas_(ABAS.plano, 2).forEach(function (r) { if (r[0] === cat) nome = r[1]; });
  return nome || String(cat).replace(/_/g, ' ').replace(/^./, function (c) { return c.toUpperCase(); });
}

function ignorarNota(arquivoId) {
  abaNotas_().getRange(linhaNota_(arquivoId), 4).setValue('ignorada');
  return true;
}

/**
 * Recebe um arquivo enviado pelo app (foto ou PDF em base64), salva na pasta de notas
 * com o nome no padrão "AAAA.MM.DD - OS ..." e já devolve a leitura para revisão.
 */
function enviarNota(arq) {
  if (!arq || !arq.base64) throw new Error('Arquivo vazio.');
  var tipo = String(arq.mime || 'application/octet-stream');
  if (tipo !== MimeType.PDF && tipo.indexOf('image/') !== 0) throw new Error('Envie uma foto ou um PDF.');
  var ext = tipo === MimeType.PDF ? 'pdf' : (tipo.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
  var hoje = Utilities.formatDate(new Date(), ss_().getSpreadsheetTimeZone(), 'yyyy.MM.dd');
  var nome = hoje + ' - OS ' + (arq.numOs ? String(arq.numOs).replace(/[^\w\-]/g, '') : 'nova') + '.' + ext;
  var blob = Utilities.newBlob(Utilities.base64Decode(arq.base64), tipo, nome);
  var f = pastaNotas_().createFile(blob);

  var texto = '', erro = '';
  try { texto = lerTextoArquivo_(f.getId()); } catch (e) { erro = e.message; }
  var p = interpretarNota_(texto, '', new Date());
  // nome do arquivo usa a data lida na nota, se houver
  if (p.data) {
    var dataNota = Utilities.formatDate(p.data, ss_().getSpreadsheetTimeZone(), 'yyyy.MM.dd');
    f.setName(dataNota + ' - OS ' + (p.num_os || 'nova') + '.' + ext);
  }
  var sh = abaNotas_();
  var row = [f.getId(), f.getName(), f.getUrl(), 'nova', p.data, p.km, p.oficina, p.num_os, p.total,
    p.categorias.join(','), '', new Date(), (erro ? '[sem texto: ' + erro + '] ' : '') + String(texto).slice(0, 4000)];
  sh.appendRow(row);
  return notaObj_(row, linhas_(ABAS.serv, 9));
}

/* ---------------- Menu e gatilho ---------------- */

function buscarNotasMenu() {
  var r = buscarNotasNovas();
  SpreadsheetApp.getUi().alert('Notas de serviço: ' + r.novas + ' nova(s) lida(s). ' + r.pendentes +
    ' aguardando revisão no app.' + (r.erros && r.erros.length ? '\n\nErros:\n' + r.erros.join('\n') : ''));
}

function instalarGatilhoNotas() {
  removerGatilhoNotas_();
  ScriptApp.newTrigger('buscarNotasNovas').timeBased().everyHours(1).create();
  var r = buscarNotasNovas();
  SpreadsheetApp.getUi().alert('Leitura automática ativada: a pasta "' + PASTA_NOTAS + '" é verificada de hora em hora.\n\n' +
    'Primeira leitura: ' + r.novas + ' nota(s) nova(s), ' + r.pendentes + ' aguardando revisão no app.');
}

function desativarGatilhoNotas() {
  removerGatilhoNotas_();
  SpreadsheetApp.getUi().alert('Leitura automática das notas desativada.');
}

function removerGatilhoNotas_() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'buscarNotasNovas') ScriptApp.deleteTrigger(t);
  });
}
