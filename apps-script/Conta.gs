/**
 * Conta.gs — quem acessa o app e quais veículos existem (V4.0).
 *
 * Acesso: o app roda como "Usuário que acessa o app da Web". Cada pessoa entra com a própria
 * conta Google. Só entra quem é dono da planilha ou está na aba "Usuarios" da planilha central
 * (a do Clio, SHEET_ID). Quem é adicionado pelo app ganha acesso de edição à planilha e às
 * pastas dos veículos (sem isso o Google não deixa a pessoa ler os dados).
 *
 * Veículos: cada veículo tem a própria planilha (mesmas abas do Clio), registrada na aba
 * "Veiculos" da planilha central. O Clio é a própria planilha central. O veículo escolhido fica
 * guardado por pessoa (propriedades do usuário), então cada um pode estar num carro diferente.
 *
 * O app chama tudo por app(nome, args): ele confere o acesso, abre a planilha do veículo
 * escolhido e só então chama a função. Menus da planilha e gatilhos não passam por aqui e
 * continuam trabalhando na planilha em que estão.
 */

var ABA_USUARIOS = 'Usuarios';
var ABA_VEICULOS = 'Veiculos';
var COLS_USUARIOS = ['email', 'nome', 'papel', 'adicionado_em', 'adicionado_por'];
var COLS_VEICULOS = ['id', 'nome', 'modelo', 'placa', 'ano', 'planilha_id', 'pasta_id', 'manual_url', 'criado_em', 'criado_por'];
var REPO_URL = 'https://github.com/w4llolv/pit-stop';
var PAGINA_URL = 'https://w4llolv.github.io/pit-stop/';

var CENTRAL_CACHE_ = null;
/** Planilha central (Clio): tem as abas Usuarios e Veiculos. */
function central_() {
  if (!CENTRAL_CACHE_) CENTRAL_CACHE_ = SpreadsheetApp.openById(SHEET_ID);
  return CENTRAL_CACHE_;
}

function cabecalho_(sh, cols) {
  sh.getRange(1, 1, 1, cols.length).setValues([cols])
    .setBackground('#1F3A5F').setFontColor('#FFFFFF').setFontWeight('bold');
  sh.setFrozenRows(1);
}

function emailOk_(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || '').trim()); }
function emailNorm_(e) { return String(e || '').trim().toLowerCase(); }

/* ---------------- Pessoas ---------------- */

/** Aba Usuarios (cria com o dono da planilha na primeira vez). */
function abaUsuarios_() {
  var c = central_();
  var sh = c.getSheetByName(ABA_USUARIOS);
  if (!sh) {
    sh = c.insertSheet(ABA_USUARIOS, c.getSheets().length);
    cabecalho_(sh, COLS_USUARIOS);
    var dono = '';
    try { dono = c.getOwner().getEmail(); } catch (e) { dono = ''; }
    if (dono) sh.appendRow([dono, '', 'dono', new Date(), 'criado pelo app']);
    sh.setColumnWidth(1, 240);
  }
  return sh;
}

function pessoas_() {
  var sh = abaUsuarios_();
  if (sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, COLS_USUARIOS.length).getValues()
    .filter(function (r) { return emailOk_(r[0]); })
    .map(function (r, i) { return { email: emailNorm_(r[0]), nome: String(r[1] || ''), papel: String(r[2] || 'membro'), linha: i + 2 }; });
}

/** Quem está usando o app agora. email vazio = o Google não informou a conta. */
function usuario_() {
  var email = '';
  try { email = emailNorm_(Session.getActiveUser().getEmail()); } catch (e) { email = ''; }
  if (!email) return { email: '', autorizado: false };
  var lista = pessoas_();
  var eu = lista.filter(function (p) { return p.email === email; })[0];
  var dono = '';
  try { dono = emailNorm_(central_().getOwner().getEmail()); } catch (e) { dono = ''; }
  if (!eu && email === dono) eu = { email: email, nome: '', papel: 'dono' };
  if (!eu) return { email: email, autorizado: false };
  return { email: email, nome: eu.nome, papel: eu.papel === 'dono' || email === dono ? 'dono' : 'membro', autorizado: true };
}

function exigirDono_(ctx) {
  if (ctx.usuario.papel !== 'dono') throw new Error('Só o dono do app pode fazer isso.');
}

/** Dá (ou tira) acesso de edição à planilha central e às pastas/planilhas de todos os veículos. */
function compartilhar_(email, dar) {
  var feitos = [], falhas = [];
  function tenta(nome, fn) { try { fn(); feitos.push(nome); } catch (e) { falhas.push(nome + ': ' + e.message); } }
  var c = central_();
  tenta('planilha central', function () { dar ? c.addEditor(email) : c.removeEditor(email); });
  veiculos_().forEach(function (v) {
    if (v.pasta_id) tenta('pasta ' + v.nome, function () {
      var p = DriveApp.getFolderById(v.pasta_id); dar ? p.addEditor(email) : p.removeEditor(email);
    });
    if (v.planilha_id && v.planilha_id !== c.getId()) tenta('planilha ' + v.nome, function () {
      var s = SpreadsheetApp.openById(v.planilha_id); dar ? s.addEditor(email) : s.removeEditor(email);
    });
  });
  return { feitos: feitos, falhas: falhas };
}

/** Tela Perfil. */
function getPerfil() {
  var ctx = ctx_();
  return {
    eu: { email: ctx.usuario.email, nome: ctx.usuario.nome, papel: ctx.usuario.papel },
    pessoas: pessoas_().map(function (p) { return { email: p.email, nome: p.nome, papel: p.papel }; })
  };
}

function salvarMeuNome(nome) {
  var ctx = ctx_();
  nome = String(nome || '').trim().slice(0, 60);
  var sh = abaUsuarios_();
  var p = pessoas_().filter(function (x) { return x.email === ctx.usuario.email; })[0];
  if (p) sh.getRange(p.linha, 2).setValue(nome);
  else sh.appendRow([ctx.usuario.email, nome, ctx.usuario.papel, new Date(), ctx.usuario.email]);
  return nome;
}

/** Dono adiciona alguém: entra na lista e ganha acesso às planilhas e pastas (o Google avisa por e-mail). */
function adicionarPessoa(d) {
  var ctx = ctx_();
  exigirDono_(ctx);
  var email = emailNorm_(d && d.email);
  if (!emailOk_(email)) throw new Error('E-mail inválido.');
  if (pessoas_().some(function (p) { return p.email === email; })) throw new Error('Essa pessoa já tem acesso.');
  var lock = LockService.getDocumentLock();
  lock.waitLock(20000);
  try {
    abaUsuarios_().appendRow([email, String(d.nome || '').trim().slice(0, 60), 'membro', new Date(), ctx.usuario.email]);
  } finally {
    lock.releaseLock();
  }
  return compartilhar_(email, true);
}

function removerPessoa(email) {
  var ctx = ctx_();
  exigirDono_(ctx);
  email = emailNorm_(email);
  var p = pessoas_().filter(function (x) { return x.email === email; })[0];
  if (!p) throw new Error('Pessoa não encontrada.');
  if (p.papel === 'dono' || email === ctx.usuario.email) throw new Error('O dono não pode ser removido.');
  var r = compartilhar_(email, false);
  abaUsuarios_().deleteRow(p.linha);
  return r;
}

/* ---------------- Veículos ---------------- */

/** Aba Veiculos (cria com o Clio, que é a própria planilha central, na primeira vez). */
function abaVeiculos_() {
  var c = central_();
  var sh = c.getSheetByName(ABA_VEICULOS);
  if (!sh) {
    sh = c.insertSheet(ABA_VEICULOS, c.getSheets().length);
    cabecalho_(sh, COLS_VEICULOS);
    var carro = c.getSheetByName(ABAS.carro);
    var placa = carro ? carro.getRange(2, 2).getValue() : '';
    var modelo = carro ? carro.getRange(3, 2).getValue() : '';
    var ano = carro ? carro.getRange(4, 2).getValue() : '';
    var pasta = '';
    try { pasta = DriveApp.getFileById(c.getId()).getParents().next().getId(); } catch (e) { pasta = ''; }
    sh.appendRow(['V01', 'Clio', modelo, placa, String(ano), c.getId(), pasta, '', new Date(), 'criado pelo app']);
    sh.getRange('E:E').setNumberFormat('@');
  }
  return sh;
}

function veiculos_() {
  var sh = abaVeiculos_();
  if (sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, COLS_VEICULOS.length).getValues()
    .filter(function (r) { return r[0] && r[5]; })
    .map(function (r, i) {
      return { id: String(r[0]), nome: String(r[1]), modelo: String(r[2]), placa: String(r[3]), ano: String(r[4]),
        planilha_id: String(r[5]), pasta_id: String(r[6]), manual_url: String(r[7]), linha: i + 2 };
    });
}

/** Procura o manual (PDF com "manual" no nome) na pasta do veículo e guarda o link. */
function acharManual_(v) {
  if (v.manual_url || !v.pasta_id) return v.manual_url;
  try {
    var it = DriveApp.getFolderById(v.pasta_id).searchFiles("title contains 'manual' and mimeType = 'application/pdf' and trashed = false");
    if (it.hasNext()) {
      v.manual_url = it.next().getUrl();
      abaVeiculos_().getRange(v.linha, 8).setValue(v.manual_url);
    }
  } catch (e) { /* sem acesso à pasta: segue sem manual */ }
  return v.manual_url;
}

function veiculoPublico_(v) {
  return { id: v.id, nome: v.nome, modelo: v.modelo, placa: v.placa, ano: v.ano, manual: v.manual_url || '',
    pasta: v.pasta_id ? 'https://drive.google.com/drive/folders/' + v.pasta_id : '',
    central: v.planilha_id === SHEET_ID };
}

/* ---------------- Contexto de cada chamada do app ---------------- */

var CTX_ = null;
/**
 * Confere o acesso e abre a planilha do veículo escolhido por esta pessoa.
 * Depois disso, ss_() devolve a planilha do veículo.
 */
function ctx_() {
  if (CTX_) return CTX_;
  var u = usuario_();
  if (!u.autorizado) {
    throw new Error(u.email ? 'A conta ' + u.email + ' não tem acesso ao Pit Stop. Peça ao dono para te adicionar.'
      : 'Não consegui identificar sua conta Google. A implantação precisa estar como "Executar como: usuário que acessa o app".');
  }
  var vs = veiculos_();
  var escolhido = '';
  try { escolhido = PropertiesService.getUserProperties().getProperty('veiculo') || ''; } catch (e) { escolhido = ''; }
  var v = vs.filter(function (x) { return x.id === escolhido; })[0] || vs[0];
  if (!v) throw new Error('Nenhum veículo cadastrado.');
  SS_CACHE_ = v.planilha_id === SHEET_ID ? central_() : SpreadsheetApp.openById(v.planilha_id);
  CTX_ = { usuario: u, veiculo: v, veiculos: vs };
  return CTX_;
}

/** Porta única do app: google.script.run.app('getDashboard', []) etc. */
function app(nome, args) {
  var funcoes = {
    getDashboard: getDashboard, atualizarKm: atualizarKm, registrarManutencaoRapida: registrarManutencaoRapida,
    registrarAbastecimento: registrarAbastecimento, adicionarPendencia: adicionarPendencia, editarPendencia: editarPendencia,
    excluirPendencia: excluirPendencia, marcarPendenciaFeita: marcarPendenciaFeita, salvarKmAbastecimento: salvarKmAbastecimento,
    importarAgoraApp: importarAgoraApp, getNotasPendentes: getNotasPendentes, buscarNotasSeVelho: buscarNotasSeVelho,
    buscarNotasNovas: buscarNotasNovas, enviarNota: enviarNota, confirmarNota: confirmarNota, ignorarNota: ignorarNota,
    trocarVeiculo: trocarVeiculo, adicionarVeiculo: adicionarVeiculo, editarVeiculo: editarVeiculo,
    getPerfil: getPerfil, salvarMeuNome: salvarMeuNome, adicionarPessoa: adicionarPessoa, removerPessoa: removerPessoa
  };
  var f = funcoes[nome];
  if (!f) throw new Error('Função desconhecida: ' + nome);
  ctx_();
  return f.apply(null, args || []);
}

/** Troca o veículo desta pessoa. */
function trocarVeiculo(id) {
  var ctx = ctx_();
  if (!ctx.veiculos.some(function (v) { return v.id === id; })) throw new Error('Veículo não encontrado.');
  PropertiesService.getUserProperties().setProperty('veiculo', id);
  return id;
}

/** Muda o nome curto ou o link do manual. d = {id, nome, manual} */
function editarVeiculo(d) {
  var ctx = ctx_();
  var v = ctx.veiculos.filter(function (x) { return x.id === d.id; })[0];
  if (!v) throw new Error('Veículo não encontrado.');
  var sh = abaVeiculos_();
  if (d.nome !== undefined && String(d.nome).trim()) sh.getRange(v.linha, 2).setValue(String(d.nome).trim().slice(0, 40));
  if (d.manual !== undefined) sh.getRange(v.linha, 8).setValue(String(d.manual).trim());
  return true;
}

// Abas que guardam dados do carro (limpas na cópia) e abas só da planilha central (apagadas na cópia)
var ABAS_DADOS = ['Servicos', 'Itens', 'Abastecimentos', 'Gastos', 'Pendencias', 'Notas'];

/**
 * Cria um veículo novo: pasta própria, cópia da planilha central sem os dados do Clio,
 * registro na aba Veiculos e acesso para todas as pessoas da lista.
 * d = {nome, modelo, placa, ano, km}
 */
function adicionarVeiculo(d) {
  var ctx = ctx_();
  var nome = String(d && d.nome || '').trim().slice(0, 40);
  var modelo = String(d && d.modelo || '').trim().slice(0, 80);
  if (!nome) throw new Error('Dê um nome curto ao veículo (ex.: Uno).');
  if (!modelo) throw new Error('Informe o modelo.');
  var placa = String(d.placa || '').trim().toUpperCase().slice(0, 10);
  var ano = String(d.ano || '').trim().slice(0, 9);
  var km = d.km === '' || d.km === undefined ? '' : num_(d.km);

  var lock = LockService.getDocumentLock();
  lock.waitLock(30000);
  try {
    var c = central_();
    var arqCentral = DriveApp.getFileById(c.getId());
    // a pasta nova fica ao lado da pasta do Clio
    var titulo = modelo + (ano ? ' ' + ano : '') + (placa ? ' (' + placa + ')' : '');
    var pasta = null;
    try {
      var pc = arqCentral.getParents().next();
      if (pc.getParents().hasNext()) pasta = pc.getParents().next().createFolder(titulo);
    } catch (e) { pasta = null; }   // sem permissão na pasta de cima: cria no Meu Drive
    if (!pasta) pasta = DriveApp.createFolder(titulo);
    var copia = arqCentral.makeCopy(nome + ' - Pit Stop', pasta);
    var s = SpreadsheetApp.openById(copia.getId());

    [ABA_USUARIOS, ABA_VEICULOS].forEach(function (n) { var sh = s.getSheetByName(n); if (sh) s.deleteSheet(sh); });
    ABAS_DADOS.forEach(function (n) {
      var sh = s.getSheetByName(n);
      if (sh && sh.getLastRow() >= 2) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getMaxColumns()).clearContent();
    });
    var pl = s.getSheetByName(ABAS.plano);
    if (pl && pl.getLastRow() >= 2) pl.getRange(2, 15, pl.getLastRow() - 1, 2).clearContent();   // obs e texto do mecânico do Clio
    var carro = s.getSheetByName(ABAS.carro);
    carro.getRange(2, 2, 6, 1).setValues([[placa], [modelo], [ano], [''], [''], ['']]);
    carro.getRange(5, 3, 3, 1).clearContent();
    carro.getRange(CARRO.kmInformado, 2, 2, 1).setValues([[km], [km === '' ? '' : hoje_()]]);
    carro.getRange(CARRO.email, 2).setValue('');

    var sv = abaVeiculos_();
    var id = proximoId_(sv, 'V');
    sv.appendRow([id, nome, modelo, placa, ano, s.getId(), pasta.getId(), '', new Date(), ctx.usuario.email]);

    pessoas_().forEach(function (p) {
      if (p.email === ctx.usuario.email) return;
      try { pasta.addEditor(p.email); } catch (e) { console.warn('Não compartilhou com ' + p.email + ': ' + e.message); }
    });
    PropertiesService.getUserProperties().setProperty('veiculo', id);
    return { id: id, pasta: pasta.getUrl(), planilha: s.getUrl() };
  } finally {
    lock.releaseLock();
  }
}

/** Dados de conta, veículos e app para o getDashboard. */
function infoConta_() {
  var ctx = ctx_();
  acharManual_(ctx.veiculo);
  return {
    usuario: { email: ctx.usuario.email, nome: ctx.usuario.nome, papel: ctx.usuario.papel },
    veiculo: veiculoPublico_(ctx.veiculo),
    veiculos: ctx.veiculos.map(veiculoPublico_),
    app: { versao: VERSAO_APP, repo: REPO_URL, novidades: REPO_URL + '/blob/main/CHANGELOG.md', pagina: PAGINA_URL }
  };
}

/**
 * Rode uma vez pelo editor (Executar > prepararV4) depois de colar a V4: autoriza o acesso ao
 * e-mail da conta, cria as abas Usuarios e Veiculos e procura o manual na pasta do Clio.
 */
function prepararV4() {
  var u = usuario_();
  var vs = veiculos_();
  vs.forEach(acharManual_);
  var msg = 'Pit Stop ' + VERSAO_APP + ' pronto. Conta: ' + (u.email || '(não identificada)') + ' · ' + (u.papel || 'sem acesso') +
    '. Pessoas: ' + pessoas_().length + '. Veículos: ' + vs.map(function (v) { return v.nome + (v.manual_url ? ' (com manual)' : ' (sem manual)'); }).join(', ') + '.';
  console.log(msg);
  return msg;
}

/**
 * Link do Google para conceder as permissões que faltam ('' se está tudo autorizado).
 * Confere todas as permissões que o projeto pede: com o consentimento por item do Google, a pessoa
 * pode ter deixado alguma desmarcada (ex.: Planilhas) e aí nada funciona.
 * forcar = true devolve um link mesmo se o Google disser que está tudo certo (usado depois de um erro de permissão).
 */
function urlAutorizacao_(forcar) {
  try {
    var info = ScriptApp.getAuthorizationInfo(ScriptApp.AuthMode.FULL);
    var falta = info.getAuthorizationStatus() === ScriptApp.AuthorizationStatus.REQUIRED;
    if (falta || forcar) return info.getAuthorizationUrl() || 'sem-link';
  } catch (e) {
    console.warn('Não consegui conferir as permissões: ' + e.message);
    if (forcar) return 'sem-link';
  }
  return '';
}

/** Página com o botão "Autorizar" (abre a tela de permissões do Google fora do quadro do Apps Script). */
function paginaAutorizar_(url) {
  var botao = url && url !== 'sem-link'
    ? '<a class="btn" href="' + url.replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '" target="_top">Autorizar o Pit Stop</a>'
    : '';
  var html = '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Pit Stop</title>' +
    '<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#070b14;color:#e9eef7;' +
    'font:16px/1.5 -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Arial,sans-serif;padding:24px;box-sizing:border-box}' +
    'main{max-width:360px}h1{font-size:22px;margin:0 0 8px;text-align:center}p,li{color:#8b98ae}ol{padding-left:20px}b{color:#e9eef7}' +
    '.btn{display:block;text-align:center;margin:18px 0;padding:14px;border-radius:14px;background:#22c55e;color:#04210e;font-weight:700;text-decoration:none}' +
    '</style></head><body><main><h1>Pit Stop</h1>' +
    '<p>Falta liberar uma permissão para o app ler a planilha do carro.</p>' + botao +
    '<ol><li>' + (botao ? 'Toque em <b>Autorizar o Pit Stop</b> e escolha sua conta.' : 'Feche e abra o app de novo.') + '</li>' +
    '<li>Se aparecer "O Google não verificou este app": <b>Avançado</b> &gt; <b>Acessar Pit Stop (não seguro)</b>.</li>' +
    '<li>Na lista de permissões, marque <b>Selecionar tudo</b> (ou todas as caixas) e toque em <b>Continuar</b>.</li>' +
    '<li>Abra o app de novo.</li></ol>' +
    '<p>Se continuar assim: em <b>myaccount.google.com/connections</b>, abra "Pit Stop", remova o acesso e abra o app de novo, marcando tudo.</p>' +
    '<p style="font-size:13px">O app só usa as planilhas e as pastas dos veículos. O Gmail só é lido na conta do dono, para importar recibos.</p>' +
    '</main></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle('Pit Stop').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Página para quem não tem acesso (o doGet mostra esta no lugar do app). */
function paginaSemAcesso_(msg) {
  var html = '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Pit Stop</title>' +
    '<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#070b14;color:#e9eef7;' +
    'font:16px/1.5 -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Arial,sans-serif;text-align:center;padding:24px;box-sizing:border-box}' +
    'h1{font-size:22px;margin:0 0 8px}p{color:#8b98ae;max-width:340px;margin:0 auto}</style></head><body><main>' +
    '<h1>Pit Stop</h1><p>' + String(msg).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }) + '</p></main></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle('Pit Stop').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
