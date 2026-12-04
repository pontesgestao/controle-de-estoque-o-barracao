/**
 * Painel DRE / CMV O Barracão.
 *
 * Projeto Apps Script SEPARADO do app de contagem. Ele lê as contagens da
 * planilha "Estoque O Barracão", guarda compras, custos e faturamento em abas
 * próprias e mostra o painel. Publique como App da Web com
 * "Executar como: Eu" e "Quem pode acessar: Somente eu" (veja o README).
 */

const ABA_CONTAGENS = 'Contagens';
const ABA_COMPRAS = 'Compras';
const ABA_CUSTOS = 'Custos';
const ABA_FATURAMENTO = 'Faturamento';
const ABA_IGNORADAS = 'Contagens ignoradas';
const ABA_PRODUTOS = 'Produtos novos';

const CAB_COMPRAS = ['ID compra', 'Data da compra', 'Loja', 'Fornecedor', 'Nº documento', 'Descrição na nota',
  'Categoria', 'Produto', 'Situação', 'Embalagens', 'Unid. por embalagem', 'Total (unidades)',
  'Valor total (R$)', 'Custo por unidade (R$)', 'Fotos', 'Lançado em'];
const CAB_CUSTOS = ['Categoria', 'Produto', 'Custo por unidade (R$)', 'Vigente desde', 'Origem', 'ID compra', 'Registrado em'];
const CAB_FATURAMENTO = ['Loja', 'Contagem inicial (ID)', 'Contagem final (ID)', 'Início', 'Fim', 'Faturamento (R$)', 'Atualizado em',
  'Salão (R$)', 'iFood (R$)'];
const CAB_IGNORADAS = ['ID contagem', 'Loja', 'Data', 'Ignorada em'];
const CAB_PRODUTOS = ['Categoria', 'Produto', 'Criado em'];
const ABA_DESPESAS = 'Despesas';
const CAB_DESPESAS = ['ID', 'Data', 'Loja', 'Fornecedor', 'Nº documento', 'Categoria', 'Descrição', 'Valor (R$)',
  'Arquivo', 'Lançado em', 'Lançado por'];
const ABA_CARDAPIO = 'Cardápio';
const CAB_CARDAPIO = ['Loja', 'Produto', 'Categoria', 'Ordem', 'Preço (R$)', 'Preço de (R$)', 'Status', 'CMV (R$)',
  'Fonte do custo', 'Obs', 'Foto', 'Atualizado em', 'Atualizado por', 'Embalagem (R$)',
  'Desconto da loja (R$)', 'Sem entrega grátis'];
const ABA_CARDAPIO_HIST = 'Cardápio histórico';
const CAB_CARDAPIO_HIST = ['Quando', 'Quem', 'Loja', 'Produto', 'Campo', 'Antes', 'Depois'];
const ABA_INSUMOS = 'Insumos';
const CAB_INSUMOS = ['ID', 'Insumo', 'Unidade', 'Preço por unidade (R$)', 'Fonte', 'Atualizado em', 'Atualizado por'];
const ABA_FICHAS = 'Fichas técnicas';
const CAB_FICHAS = ['Loja', 'Produto', 'Insumo ID', 'Insumo', 'Quantidade', 'Atualizado em', 'Atualizado por'];
const ABA_EQUIPE = 'Equipe';
const CAB_EQUIPE = ['Tipo', 'ID', 'Nome', 'Dados', 'Atualizado em'];
const ABA_CONTAS = 'Contas a pagar';
const CAB_CONTAS = ['ID', 'Vencimento', 'Beneficiário', 'Descrição', 'Valor (R$)', 'Linha digitável', 'Situação',
  'Pago em', 'Arquivo', 'Lançado em'];

const MODELO_IA = 'claude-opus-5-5';
const PASTA_FOTOS = 'O Barracão - Notas fiscais';

// Versão desta parte do código (a que fica colada no Google). A tela avisa
// quando precisa de uma versão mais nova.
const VERSAO_SERVIDOR = 13;

// A tela do painel vem do GitHub a cada abertura, assim as melhorias chegam
// sem precisar colar nada. Sem conexão com o GitHub, usa a cópia local "Painel".
const URL_TELA = 'https://raw.githubusercontent.com/pontesgestao/controle-de-estoque-o-barracao/painel-dre/painel-dre/Painel.html';

const URL_PAINEL_GITHUB = 'https://pontesgestao.github.io/controle-de-estoque-o-barracao/painel.html';

function doGet() {
  // Implantação "Executar como: Eu / Qualquer pessoa": quem não é o dono não
  // tem conta Google reconhecida aqui e entra pela tela com usuário e senha.
  if (!papelGoogle_()) {
    return HtmlService.createHtmlOutput('<meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<p style="font:16px system-ui;padding:24px">Entre pelo painel com usuário e senha: <a href="' + URL_PAINEL_GITHUB + '" target="_top">abrir o Painel DRE</a>.</p>')
      .setTitle('Painel DRE · O Barracão');
  }
  let saida;
  try {
    const r = UrlFetchApp.fetch(URL_TELA, { muteHttpExceptions: true, headers: { 'Cache-Control': 'no-cache' } });
    if (r.getResponseCode() !== 200) throw new Error('HTTP ' + r.getResponseCode());
    saida = HtmlService.createHtmlOutput(r.getContentText('UTF-8'));
  } catch (e) {
    saida = HtmlService.createHtmlOutputFromFile('Painel');
  }
  return saida.setTitle('Painel DRE · O Barracão').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// ---------- Configuração ----------

function props_() { return PropertiesService.getScriptProperties(); }

function planilha_() {
  const id = props_().getProperty('PLANILHA_ID');
  if (!id) throw new Error('CONFIGURAR');
  try {
    return SpreadsheetApp.openById(id);
  } catch (e) {
    throw new Error('SEM_ACESSO: a conta ' + ((CTX && CTX.nome) || 'Google usada neste aparelho') +
      ' não tem acesso à planilha "Estoque O Barracão". Peça ao responsável para compartilhar a planilha com ela como Editor.');
  }
}

// Só quem tem o papel "admin" (dono e sócio) muda as configurações
// (planilha, chave da API, Telegram, usuários). O papel vem do login do
// painel ou, no link antigo do Google, da conta Google (veja api()).
function podeConfigurar_() { return !!(CTX && CTX.papel === 'admin'); }
function exigirConfigurador_() {
  if (!podeConfigurar_()) throw new Error('Só o responsável pelo painel pode mudar as configurações.');
}

function obterConfig_() {
  const p = props_();
  let nome = '';
  if (p.getProperty('PLANILHA_ID')) {
    try { nome = planilha_().getName(); } catch (e) { nome = ''; }
  }
  return { planilha: nome, temPlanilha: !!nome, temChave: !!p.getProperty('ANTHROPIC_API_KEY'), telegram: estadoTelegram_(),
    podeConfigurar: podeConfigurar_(), papel: CTX ? CTX.papel : '', conta: CTX ? CTX.nome : '',
    modo: CTX ? CTX.modo : '', usuarios: podeConfigurar_() ? listarUsuarios_() : null };
}

function salvarConfig_(cfg) {
  exigirConfigurador_();
  const p = props_();
  if (cfg.planilha) {
    const m = String(cfg.planilha).match(/\/d\/([a-zA-Z0-9-_]+)/);
    const id = m ? m[1] : String(cfg.planilha).trim();
    SpreadsheetApp.openById(id); // falha aqui se o link estiver errado
    p.setProperty('PLANILHA_ID', id);
  }
  if (cfg.chave) p.setProperty('ANTHROPIC_API_KEY', String(cfg.chave).trim());
  return obterConfig_();
}

// ---------- Acesso: login do painel e chamadas da tela ----------
//
// A tela chama tudo por api(fn, args): pelo Google (google.script.run, no
// link do Apps Script) ou pela internet (doPost, na tela hospedada no GitHub,
// com o token do login). Nenhuma outra função fica exposta.

let CTX = null; // { papel: 'admin' | 'compras', nome, usuario, modo: 'google' | 'senha' }

// O que cada papel pode chamar. "compras" (funcionária): Compras, Despesas e Contas a pagar.
const FUNCOES = {
  obterConfig: 'compras', carregarDados: 'compras', criarProduto: 'compras',
  lerNota: 'compras', salvarCompra: 'compras', excluirCompra: 'compras',
  lerDespesa: 'compras', salvarDespesa: 'compras', excluirDespesa: 'compras',
  lerBoleto: 'compras', salvarContas: 'compras', marcarContaPaga: 'compras', excluirConta: 'compras',
  salvarConfig: 'admin', salvarFaturamento: 'admin', salvarCusto: 'admin', alternarContagemIgnorada: 'admin',
  conectarTelegram: 'admin', adicionarChatTelegram: 'admin', desconectarTelegram: 'admin', ativarAvisoDiario: 'admin',
  testarTelegram: 'admin', salvarUsuario: 'admin', removerUsuario: 'admin',
  carregarEquipe: 'admin', salvarItemEquipe: 'admin', excluirItemEquipe: 'admin',
  carregarCardapio: 'admin', salvarItemCardapio: 'admin', excluirItemCardapio: 'admin', salvarConfigCardapio: 'admin',
  historicoCardapio: 'admin', salvarInsumo: 'admin', excluirInsumo: 'admin', salvarFicha: 'admin',
};
const IMPLEMENTACAO = {
  obterConfig: function () { return obterConfig_(); }, carregarDados: function () { return carregarDados_(); },
  criarProduto: criarProduto_, lerNota: lerNota_, salvarCompra: salvarCompra_, excluirCompra: excluirCompra_,
  lerDespesa: lerDespesa_, salvarDespesa: salvarDespesa_, excluirDespesa: excluirDespesa_,
  salvarConfig: salvarConfig_, salvarFaturamento: salvarFaturamento_, salvarCusto: salvarCusto_,
  alternarContagemIgnorada: alternarContagemIgnorada_, lerBoleto: lerBoleto_, salvarContas: salvarContas_,
  marcarContaPaga: marcarContaPaga_, excluirConta: excluirConta_, conectarTelegram: conectarTelegram_,
  adicionarChatTelegram: adicionarChatTelegram_, desconectarTelegram: function () { return desconectarTelegram_(); },
  ativarAvisoDiario: ativarAvisoDiario_, testarTelegram: function () { return testarTelegram_(); },
  salvarUsuario: salvarUsuario_, removerUsuario: removerUsuario_,
  carregarEquipe: function () { return carregarEquipe_(); }, salvarItemEquipe: salvarItemEquipe_, excluirItemEquipe: excluirItemEquipe_,
  carregarCardapio: function () { return carregarCardapio_(); }, salvarItemCardapio: salvarItemCardapio_,
  excluirItemCardapio: excluirItemCardapio_, salvarConfigCardapio: salvarConfigCardapio_, historicoCardapio: historicoCardapio_,
  salvarInsumo: salvarInsumo_, excluirInsumo: excluirInsumo_, salvarFicha: salvarFicha_,
};

/** Chamada pela tela aberta no link do Google (google.script.run). */
function api(fn, args) {
  const papel = papelGoogle_();
  if (!papel) throw new Error('SEM_ACESSO: entre pelo painel com usuário e senha (' + URL_PAINEL_GITHUB + ').');
  CTX = { papel: papel, nome: Session.getActiveUser().getEmail(), usuario: '', modo: 'google' };
  return executar_(fn, args);
}

/** Chamada pela tela do GitHub: { acao: 'login', usuario, senha } ou { fn, args, token }. */
function doPost(e) {
  let resposta;
  try {
    const pedido = JSON.parse(e && e.postData ? e.postData.contents : '{}');
    if (pedido.acao === 'login') {
      resposta = { ok: true, resultado: entrar_(pedido.usuario, pedido.senha) };
    } else {
      const u = conferirToken_(pedido.token);
      CTX = { papel: u.papel, nome: u.nome, usuario: u.usuario, modo: 'senha' };
      resposta = { ok: true, resultado: executar_(pedido.fn, pedido.args) };
    }
  } catch (err) {
    resposta = { ok: false, erro: String(err && err.message || err).replace(/^Exception:\s*/, '') };
  }
  return ContentService.createTextOutput(JSON.stringify(resposta)).setMimeType(ContentService.MimeType.JSON);
}

function executar_(fn, args) {
  const minimo = FUNCOES[fn];
  if (!minimo || !IMPLEMENTACAO[fn]) throw new Error('Função desconhecida: ' + fn);
  if (minimo === 'admin' && CTX.papel !== 'admin') throw new Error('Seu usuário não tem acesso a esta parte do painel.');
  const r = IMPLEMENTACAO[fn].apply(null, Array.isArray(args) ? args : []);
  // A funcionária não vê o faturamento.
  if (fn === 'carregarDados' && CTX.papel !== 'admin') r.faturamento = [];
  return r;
}

// Papel de quem abriu o link do Google com a conta logada: dono ou editor
// do projeto = admin; quem tem a planilha compartilhada = compras.
function papelGoogle_() {
  const eu = Session.getActiveUser().getEmail();
  if (!eu) return null;
  const tem = function (arquivo) {
    return arquivo.getOwner().getEmail() === eu || arquivo.getEditors().some(function (u) { return u.getEmail() === eu; });
  };
  try { if (tem(DriveApp.getFileById(ScriptApp.getScriptId()))) return 'admin'; } catch (e) { /* sem acesso ao projeto */ }
  try {
    const id = props_().getProperty('PLANILHA_ID');
    if (id && tem(DriveApp.getFileById(id))) return 'compras';
  } catch (e) { /* sem acesso à planilha */ }
  return null;
}

// ----- Usuários (guardados nas propriedades do script, senhas com hash) -----

function usuarios_() { try { return JSON.parse(props_().getProperty('USUARIOS') || '[]'); } catch (e) { return []; } }
function guardarUsuarios_(lista) { props_().setProperty('USUARIOS', JSON.stringify(lista)); }
function listarUsuarios_() {
  return usuarios_().map(function (u) { return { usuario: u.usuario, nome: u.nome, papel: u.papel }; });
}
function normalizarUsuario_(t) {
  return String(t || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9._-]/g, '');
}
function hex_(bytes) { return bytes.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); }
function hashSenha_(senha, sal) {
  let h = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, sal + ':' + senha, Utilities.Charset.UTF_8);
  for (let i = 0; i < 300; i++) h = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, hex_(h) + sal);
  return hex_(h);
}
function segredo_() {
  const p = props_();
  let s = p.getProperty('SEGREDO_LOGIN');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); p.setProperty('SEGREDO_LOGIN', s); }
  return s;
}
function assinar_(texto) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(texto, segredo_())).replace(/=+$/, '');
}

/** Cria ou altera um usuário. Senha vazia mantém a atual. */
function salvarUsuario_(d) {
  const usuario = normalizarUsuario_(d.usuario);
  if (usuario.length < 3) throw new Error('O usuário precisa de pelo menos 3 letras ou números.');
  const papel = d.papel === 'admin' ? 'admin' : 'compras';
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const lista = usuarios_();
    let u = lista.filter(function (x) { return x.usuario === usuario; })[0];
    if (!u) {
      if (!d.senha) throw new Error('Defina uma senha para o usuário novo.');
      u = { usuario: usuario, versao: 0 };
      lista.push(u);
    }
    if (d.senha) {
      if (String(d.senha).length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.');
      u.sal = Utilities.getUuid();
      u.hash = hashSenha_(String(d.senha), u.sal);
      u.versao = (u.versao || 0) + 1; // derruba os logins antigos
    }
    if (u.papel && u.papel !== papel) u.versao = (u.versao || 0) + 1;
    u.nome = String(d.nome || usuario).trim().slice(0, 60);
    u.papel = papel;
    if (CTX && CTX.modo === 'senha' && CTX.usuario === usuario && papel !== 'admin') throw new Error('Você não pode tirar o seu próprio acesso total.');
    guardarUsuarios_(lista);
  } finally {
    lock.releaseLock();
  }
  return listarUsuarios_();
}

function removerUsuario_(usuario) {
  usuario = normalizarUsuario_(usuario);
  if (CTX && CTX.modo === 'senha' && CTX.usuario === usuario) throw new Error('Você não pode remover o seu próprio usuário.');
  guardarUsuarios_(usuarios_().filter(function (u) { return u.usuario !== usuario; }));
  return listarUsuarios_();
}

function entrar_(usuario, senha) {
  usuario = normalizarUsuario_(usuario);
  const cache = CacheService.getScriptCache();
  const chaveTent = 'login-falhas-' + usuario;
  const falhas = Number(cache.get(chaveTent) || 0);
  if (falhas >= 5) throw new Error('Muitas tentativas erradas. Espere 15 minutos e tente de novo.');
  const u = usuarios_().filter(function (x) { return x.usuario === usuario; })[0];
  if (!u || hashSenha_(String(senha || ''), u.sal) !== u.hash) {
    cache.put(chaveTent, String(falhas + 1), 15 * 60);
    throw new Error('Usuário ou senha incorretos.');
  }
  cache.remove(chaveTent);
  const corpo = Utilities.base64EncodeWebSafe(JSON.stringify({ u: u.usuario, v: u.versao, exp: Date.now() + 30 * 24 * 3600 * 1000 }), Utilities.Charset.UTF_8).replace(/=+$/, '');
  return { token: corpo + '.' + assinar_(corpo), nome: u.nome, papel: u.papel };
}

function conferirToken_(token) {
  const partes = String(token || '').split('.');
  if (partes.length !== 2 || assinar_(partes[0]) !== partes[1]) throw new Error('LOGIN: entre de novo.');
  let dados;
  try { dados = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(partes[0] + '==='.slice((partes[0].length + 3) % 4))).getDataAsString('UTF-8')); }
  catch (e) { throw new Error('LOGIN: entre de novo.'); }
  if (!dados || dados.exp < Date.now()) throw new Error('LOGIN: o acesso expirou, entre de novo.');
  const u = usuarios_().filter(function (x) { return x.usuario === dados.u; })[0];
  if (!u || u.versao !== dados.v) throw new Error('LOGIN: entre de novo.');
  return u;
}

// ---------- Leitura de tudo que o painel precisa ----------

function carregarDados_() {
  const ss = planilha_();
  const tz = ss.getSpreadsheetTimeZone();
  const fmt = function (d, padrao) {
    return d instanceof Date ? Utilities.formatDate(d, tz, padrao || "yyyy-MM-dd'T'HH:mm") : String(d || '');
  };

  // Contagens: lê a aba "Contagens" e as abas "Contagens (formato antigo …)".
  const contagens = {};
  ss.getSheets().forEach(function (aba) {
    const nome = aba.getName();
    if ((nome !== ABA_CONTAGENS && nome.indexOf(ABA_CONTAGENS + ' (formato antigo') !== 0) || aba.getLastRow() < 2) return;
    lerContagens_(aba.getDataRange().getValues(), fmt).forEach(function (c) {
      if (!contagens[c.id]) contagens[c.id] = c;
    });
  });

  const ignoradas = linhas_(ss, ABA_IGNORADAS, CAB_IGNORADAS).map(function (r) { return String(r[0]); });
  const produtosNovos = linhas_(ss, ABA_PRODUTOS, CAB_PRODUTOS).map(function (r) { return { categoria: String(r[0]), produto: String(r[1]) }; });

  const compras = linhas_(ss, ABA_COMPRAS, CAB_COMPRAS).map(function (r) {
    return { id: String(r[0]), dia: fmt(r[1], 'yyyy-MM-dd'), loja: String(r[2]), fornecedor: String(r[3]), documento: String(r[4]),
      descricao: String(r[5]), categoria: String(r[6]), produto: String(r[7]), situacao: String(r[8]),
      embalagens: num_(r[9]), porEmbalagem: num_(r[10]), unidades: num_(r[11]), valor: num_(r[12]), fotos: String(r[14]) };
  });

  const custos = linhas_(ss, ABA_CUSTOS, CAB_CUSTOS).map(function (r) {
    return { categoria: String(r[0]), produto: String(r[1]), custo: num_(r[2]), desde: fmt(r[3], 'yyyy-MM-dd'),
      origem: String(r[4]), compra: String(r[5]) };
  });

  const faturamento = linhas_(ss, ABA_FATURAMENTO, CAB_FATURAMENTO).map(function (r) {
    return { loja: String(r[0]), inicial: String(r[1]), final: String(r[2]), valor: num_(r[5]), salao: num_(r[7]), ifood: num_(r[8]) };
  });

  const contas = linhas_(ss, ABA_CONTAS, CAB_CONTAS).map(function (r) {
    return { id: String(r[0]), vencimento: fmt(r[1], 'yyyy-MM-dd'), beneficiario: String(r[2]), descricao: String(r[3]),
      valor: num_(r[4]), linha: String(r[5]), situacao: String(r[6]), pagoEm: fmt(r[7], 'yyyy-MM-dd'), arquivo: String(r[8]) };
  });

  const despesas = linhas_(ss, ABA_DESPESAS, CAB_DESPESAS).map(function (r) {
    return { id: String(r[0]), dia: fmt(r[1], 'yyyy-MM-dd'), loja: String(r[2]), fornecedor: String(r[3]), documento: String(r[4]),
      categoria: String(r[5]), descricao: String(r[6]), valor: num_(r[7]), arquivo: String(r[8]), por: String(r[10]) };
  });

  return {
    contas: contas,
    despesas: despesas,
    telegram: estadoTelegram_(),
    contagens: Object.keys(contagens).map(function (k) { return contagens[k]; }),
    ignoradas: ignoradas, produtosNovos: produtosNovos, compras: compras, custos: custos, faturamento: faturamento,
    temChave: !!props_().getProperty('ANTHROPIC_API_KEY'),
    versaoServidor: VERSAO_SERVIDOR,
  };
}

/**
 * Converte as linhas de uma aba de contagens em contagens agrupadas por ID.
 * Formato atual: tem as colunas "Situação" e "Total (unidades)".
 * Formato anterior: tem "Quantidade" e "Medida". Só são aproveitadas as
 * contagens em que tudo veio em unidades ("un"), ou seja, as enviadas pelo
 * app novo antes de o script da planilha ser atualizado.
 */
function lerContagens_(valores, fmt) {
  const cab = valores[0];
  const col = function (nome) { return cab.indexOf(nome); };
  const c = { data: col('Data/hora'), loja: col('Unidade'), resp: col('Responsável'), cat: col('Categoria'), prod: col('Produto'),
    sit: col('Situação'), total: col('Total (unidades)'), qtd: col('Quantidade'), medida: col('Medida'), id: col('ID') };
  const novo = c.sit >= 0 && c.total >= 0;
  const antigo = !novo && c.qtd >= 0 && c.medida >= 0;
  if (c.id < 0 || (!novo && !antigo)) return [];

  const grupos = {};
  const soUnidades = {};
  for (let i = 1; i < valores.length; i++) {
    const v = valores[i];
    const id = String(v[c.id]);
    if (!id) continue;
    if (!grupos[id]) {
      grupos[id] = { id: id, loja: String(v[c.loja]), data: fmt(v[c.data]), responsavel: String(v[c.resp]), itens: [] };
      soUnidades[id] = true;
    }
    if (novo) {
      grupos[id].itens.push([String(v[c.cat]), String(v[c.prod]), String(v[c.sit]), v[c.total] === '' ? null : Number(v[c.total])]);
    } else {
      if (String(v[c.medida]) !== 'un') soUnidades[id] = false;
      grupos[id].itens.push([String(v[c.cat]), String(v[c.prod]), 'Contada', v[c.qtd] === '' ? 0 : Number(v[c.qtd])]);
    }
  }
  return Object.keys(grupos).filter(function (id) { return novo || soUnidades[id]; }).map(function (id) { return grupos[id]; });
}

// ---------- Gravações ----------

// Faturamento do período: salão + iFood. A coluna "Faturamento (R$)" guarda o
// total (é ela que entra no CMV %); as duas últimas, cada parte.
function salvarFaturamento_(f) {
  const ss = planilha_();
  const aba = aba_(ss, ABA_FATURAMENTO, CAB_FATURAMENTO);
  // Aba criada antes das colunas Salão/iFood: completa o cabeçalho.
  if (aba.getLastColumn() < CAB_FATURAMENTO.length) {
    aba.getRange(1, 1, 1, CAB_FATURAMENTO.length).setValues([CAB_FATURAMENTO])
      .setFontWeight('bold').setBackground('#1C1C1C').setFontColor('#FFFFFF').setWrap(true);
  }
  const valores = aba.getDataRange().getValues();
  const parte = function (v) { return v === '' || v == null || !isFinite(Number(v)) ? '' : Number(v); };
  const salao = parte(f.salao), ifood = parte(f.ifood);
  const total = salao === '' && ifood === '' ? parte(f.valor) : (Number(salao) || 0) + (Number(ifood) || 0);
  const linha = [texto_(f.loja), texto_(f.inicial), texto_(f.final), texto_(f.inicio), texto_(f.fim),
    total, new Date(), salao, ifood];
  for (let i = 1; i < valores.length; i++) {
    if (String(valores[i][1]) === f.inicial && String(valores[i][2]) === f.final) {
      aba.getRange(i + 1, 1, 1, linha.length).setValues([linha]);
      return true;
    }
  }
  aba.appendRow(linha);
  return true;
}

function salvarCusto_(c) {
  const aba = aba_(planilha_(), ABA_CUSTOS, CAB_CUSTOS);
  aba.appendRow([texto_(c.categoria), texto_(c.produto), Number(c.custo), c.desde ? new Date(c.desde + 'T12:00:00') : new Date(),
    'Manual', '', new Date()]);
  return true;
}

// Cadastra um produto que ainda não existe na contagem (vindo de uma nota).
function criarProduto_(p) {
  const categoria = String(p.categoria || '').trim();
  const produto = String(p.produto || '').trim();
  if (!categoria || !produto) throw new Error('Informe a categoria e o nome do produto.');
  const aba = aba_(planilha_(), ABA_PRODUTOS, CAB_PRODUTOS);
  const existe = linhas_(planilha_(), ABA_PRODUTOS, CAB_PRODUTOS).some(function (r) {
    return String(r[0]).toLowerCase() === categoria.toLowerCase() && String(r[1]).toLowerCase() === produto.toLowerCase();
  });
  if (!existe) aba.appendRow([texto_(categoria), texto_(produto), new Date()]);
  return { categoria: categoria, produto: produto };
}

function alternarContagemIgnorada_(c) {
  const aba = aba_(planilha_(), ABA_IGNORADAS, CAB_IGNORADAS);
  const valores = aba.getDataRange().getValues();
  for (let i = valores.length - 1; i >= 1; i--) {
    if (String(valores[i][0]) === c.id) { aba.deleteRow(i + 1); return false; }
  }
  aba.appendRow([texto_(c.id), texto_(c.loja), texto_(c.data), new Date()]);
  return true;
}

/**
 * Grava uma compra: uma linha por item, as fotos/PDFs no Google Drive e, para
 * cada item de estoque, o novo custo por unidade (última compra).
 */
function salvarCompra_(compra) {
  const ss = planilha_();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const id = Utilities.getUuid().slice(0, 8);
    const dia = new Date(compra.dia + 'T12:00:00');
    const agora = new Date();

    // A foto é só um comprovante: se o Google Drive recusar (armazenamento
    // cheio, limite do dia), a compra é salva mesmo assim, com um aviso.
    let fotos = '';
    let avisoFotos = '';
    if (compra.fotos && compra.fotos.length) {
      try {
        const pasta = pastaFotos_();
        fotos = compra.fotos.map(function (arq, i) {
          const pdf = arq.tipo === 'application/pdf';
          const blob = Utilities.newBlob(Utilities.base64Decode(arq.dados), pdf ? 'application/pdf' : 'image/jpeg',
            compra.dia + ' ' + compra.loja + ' ' + (compra.fornecedor || 'nota') + ' ' + (i + 1) + (pdf ? '.pdf' : '.jpg'));
          return guardarArquivo_(pasta, blob, ss);
        }).join(' ');
      } catch (e) {
        fotos = '';
        avisoFotos = 'o Google Drive recusou a foto (' + String(e && e.message || e) + ').';
      }
    }

    const linhas = compra.itens.map(function (it) {
      const unidades = it.situacao === 'Estoque' ? Number(it.embalagens) * Number(it.porEmbalagem) : '';
      const custo = unidades ? Number(it.valor) / unidades : '';
      return [id, dia, texto_(compra.loja), texto_(compra.fornecedor), texto_(compra.documento), texto_(it.descricao),
        texto_(it.categoria), texto_(it.produto), it.situacao, Number(it.embalagens) || '', Number(it.porEmbalagem) || '',
        unidades, Number(it.valor) || 0, custo, fotos, agora];
    });
    const abaCompras = aba_(ss, ABA_COMPRAS, CAB_COMPRAS);
    abaCompras.getRange(abaCompras.getLastRow() + 1, 1, linhas.length, CAB_COMPRAS.length).setValues(linhas);

    const custos = linhas.filter(function (l) { return l[8] === 'Estoque' && l[13] > 0; }).map(function (l) {
      return [l[6], l[7], l[13], dia, 'Nota ' + (compra.fornecedor || '') + (compra.documento ? ' nº ' + compra.documento : ''), id, agora];
    });
    if (custos.length) {
      const abaCustos = aba_(ss, ABA_CUSTOS, CAB_CUSTOS);
      abaCustos.getRange(abaCustos.getLastRow() + 1, 1, custos.length, CAB_CUSTOS.length).setValues(custos);
    }
    return { id: id, avisoFotos: avisoFotos };
  } finally {
    lock.releaseLock();
  }
}

function excluirCompra_(id) {
  const ss = planilha_();
  [[ABA_COMPRAS, CAB_COMPRAS, 0], [ABA_CUSTOS, CAB_CUSTOS, 5]].forEach(function (a) {
    const aba = aba_(ss, a[0], a[1]);
    const valores = aba.getDataRange().getValues();
    for (let i = valores.length - 1; i >= 1; i--) {
      if (String(valores[i][a[2]]) === id) aba.deleteRow(i + 1);
    }
  });
  return true;
}

// ---------- Despesas (não entram no CMV) ----------
// Notas de gás, depósito, material de construção, manutenção etc. Ficam na
// aba "Despesas" da planilha, uma linha por nota, e não mexem em estoque,
// custos nem CMV.

/** Lê a nota de uma despesa: fornecedor, data, total e um resumo dos itens. */
function lerDespesa_(fotos, categorias) {
  const instrucoes =
    'Você lê fotos e PDFs de notas fiscais, cupons fiscais e recibos brasileiros de DESPESAS de um restaurante ' +
    '(O Barracão): gás, depósito, material de construção, manutenção, utensílios e outras compras que não são ' +
    'insumo de cozinha.\n\n' +
    'Informe:\n' +
    '- fornecedor: o nome do emitente, curto, sem CNPJ.\n' +
    '- documento: o número da nota, cupom ou recibo.\n' +
    '- data: a data de emissão no formato AAAA-MM-DD.\n' +
    '- valorTotal: o valor total pago na nota, em reais (com descontos, frete e impostos já somados).\n' +
    '- descricao: um resumo curto do que foi comprado, em português (ex.: "2 botijões de gás P13", ' +
    '"Cimento 50 kg (3), areia, tubos PVC").\n' +
    '- categoria: a categoria mais adequada desta lista: ' + categorias.join(', ') + '. Se nenhuma servir, sugira um nome curto.\n' +
    '- itens: cada item da nota com descricao (como está na nota) e valorTotal (valor total do item).\n' +
    'Deixe vazio (ou 0) o que não estiver legível; não invente valores.\n' +
    'Em "aviso", escreva em português, numa frase curta, o que a pessoa precisa saber (ex.: nota com mais de uma ' +
    'folha e alguma faltando, valor ilegível, não parece uma nota). Deixe vazio quando não houver nada.';
  const conteudo = anexos_(fotos);
  conteudo.push({ type: 'text', text: 'Extraia os dados desta nota de despesa.' });
  const esquema = {
    type: 'object',
    additionalProperties: false,
    required: ['fornecedor', 'documento', 'data', 'valorTotal', 'descricao', 'categoria', 'aviso', 'itens'],
    properties: {
      fornecedor: { type: 'string' },
      documento: { type: 'string' },
      data: { type: 'string' },
      valorTotal: { type: 'number' },
      descricao: { type: 'string' },
      categoria: { type: 'string' },
      aviso: { type: 'string' },
      itens: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['descricao', 'valorTotal'],
          properties: { descricao: { type: 'string' }, valorTotal: { type: 'number' } },
        },
      },
    },
  };
  return chamarIA_(instrucoes, conteudo, esquema, 'a nota');
}

function salvarDespesa_(d) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d.dia))) throw new Error('Informe a data da despesa.');
  const valor = Number(d.valor);
  if (!isFinite(valor) || valor <= 0) throw new Error('Informe o valor da despesa.');
  if (!String(d.categoria || '').trim()) throw new Error('Escolha a categoria da despesa.');
  const ss = planilha_();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const id = Utilities.getUuid().slice(0, 8);
    let arquivo = '';
    let avisoFotos = '';
    if (d.fotos && d.fotos.length) {
      try {
        const pasta = pastaFotos_();
        arquivo = d.fotos.map(function (arq, i) {
          const pdf = arq.tipo === 'application/pdf';
          const blob = Utilities.newBlob(Utilities.base64Decode(arq.dados), pdf ? 'application/pdf' : 'image/jpeg',
            d.dia + ' Despesa ' + (d.fornecedor || 'nota') + ' ' + (i + 1) + (pdf ? '.pdf' : '.jpg'));
          return guardarArquivo_(pasta, blob, ss);
        }).join(' ');
      } catch (e) {
        arquivo = '';
        avisoFotos = 'o Google Drive recusou a foto (' + String(e && e.message || e) + ').';
      }
    }
    const aba = aba_(ss, ABA_DESPESAS, CAB_DESPESAS);
    aba.appendRow([id, new Date(d.dia + 'T12:00:00'), texto_(d.loja), texto_(d.fornecedor), texto_(d.documento),
      texto_(d.categoria), texto_(d.descricao), valor, arquivo, new Date(), CTX ? CTX.nome : '']);
    return { id: id, avisoFotos: avisoFotos };
  } finally {
    lock.releaseLock();
  }
}

function excluirDespesa_(id) {
  const aba = aba_(planilha_(), ABA_DESPESAS, CAB_DESPESAS);
  const valores = aba.getDataRange().getValues();
  for (let i = valores.length - 1; i >= 1; i--) {
    if (String(valores[i][0]) === String(id)) aba.deleteRow(i + 1);
  }
  return true;
}

// ---------- Cardápio: preço, CMV, lucro e margem por produto ----------
// Uma linha por produto (Loja + Produto) na aba "Cardápio". Toda alteração
// também vai para a aba "Cardápio histórico", que só recebe linhas novas:
// nenhum valor antigo se perde. As taxas do iFood ficam nas propriedades do
// script (e as mudanças delas também vão para o histórico).

const CAMPOS_CARDAPIO = { categoria: 2, ordem: 3, preco: 4, precoDe: 5, status: 6, cmv: 7, fonte: 8, obs: 9, foto: 10, embalagem: 13, desconto: 14, semEntrega: 15 };

function numOuVazio_(v) {
  if (v === '' || v == null) return '';
  const n = Number(String(v).replace(',', '.'));
  return isFinite(n) ? Math.round(n * 10000) / 10000 : '';
}

// Taxas do contrato do Barracão com o iFood (informadas pelo dono em dez/2026).
// Valem até alguém salvar outras na tela "Taxas do iFood".
const CARDAPIO_CONFIG_PADRAO = { cartao: 3.49, antecipacao: 1.99, pedidoMinimo: 0, embalagem: 1,
  atual: { comissao: 23, entrega: 5, flex: 0 }, novo: { ativo: false, comissao: 0, entrega: 0, flex: 0 },
  semPorPedido: ['Bebidas', 'Sobremesas', 'Adicionais'] };
function configCardapio_() {
  let c = null;
  try { c = JSON.parse(props_().getProperty('CARDAPIO_CONFIG') || 'null'); } catch (e) { c = null; }
  return c || CARDAPIO_CONFIG_PADRAO;
}

function carregarCardapio_() {
  const ss = planilha_();
  const tz = ss.getSpreadsheetTimeZone();
  const itens = linhas_(ss, ABA_CARDAPIO, CAB_CARDAPIO).filter(function (r) { return r[0] && r[1]; }).map(function (r) {
    return { loja: String(r[0]), produto: String(r[1]), categoria: String(r[2]), ordem: num_(r[3]), preco: num_(r[4]),
      precoDe: num_(r[5]), status: String(r[6] || 'Ativo'), cmv: num_(r[7]), fonte: String(r[8]), obs: String(r[9]),
      foto: String(r[10]), em: r[11] instanceof Date ? Utilities.formatDate(r[11], tz, 'dd/MM/yyyy HH:mm') : String(r[11] || ''),
      por: String(r[12] || ''), embalagem: num_(r[13]), desconto: num_(r[14]), semEntrega: String(r[15]) === 'Sim' };
  });
  const insumos = linhas_(ss, ABA_INSUMOS, CAB_INSUMOS).filter(function (r) { return r[0]; }).map(function (r) {
    return { id: String(r[0]), nome: String(r[1]), unidade: String(r[2]), preco: num_(r[3]), fonte: String(r[4]) };
  });
  const fichas = linhas_(ss, ABA_FICHAS, CAB_FICHAS).filter(function (r) { return r[0] && r[2]; }).map(function (r) {
    return { loja: String(r[0]), produto: String(r[1]), insumo: String(r[2]), qtd: num_(r[4]) };
  });
  return { itens: itens, config: configCardapio_(), insumos: insumos, fichas: fichas };
}

function registrarHistorico_(ss, linhas) {
  if (!linhas.length) return;
  const aba = aba_(ss, ABA_CARDAPIO_HIST, CAB_CARDAPIO_HIST);
  aba.getRange(aba.getLastRow() + 1, 1, linhas.length, CAB_CARDAPIO_HIST.length).setValues(linhas);
}

/** Cria ou altera um produto. campos: só o que mudou ({ cmv: 12.5, fonte: '...' }). */
function salvarItemCardapio_(loja, produto, campos, novo) {
  loja = String(loja || '').trim(); produto = String(produto || '').trim();
  if (!loja || !produto) throw new Error('Informe a loja e o nome do produto.');
  const ss = planilha_();
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const aba = aba_(ss, ABA_CARDAPIO, CAB_CARDAPIO);
    const valores = aba.getDataRange().getValues();
    let i = -1;
    for (let k = 1; k < valores.length; k++) {
      if (String(valores[k][0]) === loja && String(valores[k][1]) === produto) { i = k; break; }
    }
    if (novo && i >= 0) throw new Error('Já existe um produto com este nome nesta loja.');
    if (!novo && i < 0) throw new Error('Produto não encontrado. Recarregue a página.');
    const linha = i >= 0 ? valores[i].slice(0, CAB_CARDAPIO.length) : [loja, produto, '', '', '', '', 'Ativo', '', '', '', '', '', ''];
    while (linha.length < CAB_CARDAPIO.length) linha.push('');
    const agora = new Date();
    const quem = CTX ? CTX.nome : '';
    const hist = [];
    Object.keys(campos || {}).forEach(function (campo) {
      const col = CAMPOS_CARDAPIO[campo];
      if (col == null) return;
      let v = campos[campo];
      v = ['preco', 'precoDe', 'cmv', 'ordem', 'embalagem', 'desconto'].indexOf(campo) >= 0 ? numOuVazio_(v) : texto_(v);
      if (campo === 'semEntrega') v = v === 'Sim' ? 'Sim' : '';
      if (campo === 'status') v = v === 'Pausado' ? 'Pausado' : 'Ativo';
      const antes = linha[col];
      if (String(antes) === String(v)) return;
      linha[col] = v;
      hist.push([agora, quem, loja, produto, CAB_CARDAPIO[col], antes === '' ? '(vazio)' : antes, v === '' ? '(vazio)' : v]);
    });
    if (i < 0) hist.unshift([agora, quem, loja, produto, 'Produto', '(novo)', produto]);
    if (!hist.length) return { mudou: false };
    linha[11] = agora; linha[12] = quem;
    if (i >= 0) aba.getRange(i + 1, 1, 1, CAB_CARDAPIO.length).setValues([linha]);
    else aba.appendRow(linha);
    registrarHistorico_(ss, hist);
    return { mudou: true };
  } finally {
    lock.releaseLock();
  }
}

function excluirItemCardapio_(loja, produto) {
  const ss = planilha_();
  const aba = aba_(ss, ABA_CARDAPIO, CAB_CARDAPIO);
  const valores = aba.getDataRange().getValues();
  for (let k = valores.length - 1; k >= 1; k--) {
    if (String(valores[k][0]) === String(loja) && String(valores[k][1]) === String(produto)) {
      // Guarda a linha inteira no histórico antes de apagar.
      registrarHistorico_(ss, [[new Date(), CTX ? CTX.nome : '', loja, produto, 'Produto excluído',
        JSON.stringify(valores[k].slice(2, 11)), '(excluído)']]);
      aba.deleteRow(k + 1);
    }
  }
  return true;
}

function salvarConfigCardapio_(cfg) {
  const antes = configCardapio_();
  const limpo = JSON.parse(JSON.stringify(cfg || {}));
  props_().setProperty('CARDAPIO_CONFIG', JSON.stringify(limpo));
  registrarHistorico_(planilha_(), [[new Date(), CTX ? CTX.nome : '', '(todas)', '(taxas do iFood)', 'Configuração',
    antes ? JSON.stringify(antes) : '(vazio)', JSON.stringify(limpo)]]);
  return limpo;
}

// ----- Insumos e fichas técnicas -----
// CMV de um produto com ficha = soma de (quantidade × preço por unidade do
// insumo). O servidor grava esse CMV na aba Cardápio sempre que a ficha ou o
// preço de um insumo muda, com registro no histórico.

function mapaInsumos_(ss) {
  const m = {};
  linhas_(ss, ABA_INSUMOS, CAB_INSUMOS).forEach(function (r) { if (r[0]) m[String(r[0])] = { nome: String(r[1]), unidade: String(r[2]), preco: num_(r[3]) }; });
  return m;
}

// Recalcula e grava o CMV dos produtos com ficha (todos, ou só os que usam um insumo).
function recalcularCmvFichas_(ss, soInsumo, motivo) {
  const ins = mapaInsumos_(ss);
  const fichas = {};
  linhas_(ss, ABA_FICHAS, CAB_FICHAS).forEach(function (r) {
    if (!r[0] || !r[2]) return;
    const k = String(r[0]) + '\u0001' + String(r[1]);
    (fichas[k] = fichas[k] || []).push({ insumo: String(r[2]), qtd: Number(r[4]) || 0 });
  });
  const aba = aba_(ss, ABA_CARDAPIO, CAB_CARDAPIO);
  const valores = aba.getDataRange().getValues();
  const agora = new Date(), quem = CTX ? CTX.nome : '';
  const hist = [];
  for (let i = 1; i < valores.length; i++) {
    const k = String(valores[i][0]) + '\u0001' + String(valores[i][1]);
    const f = fichas[k];
    if (!f || !f.length) continue;
    if (soInsumo && !f.some(function (l) { return l.insumo === soInsumo; })) continue;
    let total = 0;
    f.forEach(function (l) { const x = ins[l.insumo]; total += l.qtd * (x && x.preco ? x.preco : 0); });
    total = Math.round(total * 10000) / 10000;
    if (String(valores[i][7]) === String(total) && String(valores[i][8]) === 'Ficha técnica') continue;
    hist.push([agora, quem, valores[i][0], valores[i][1], CAB_CARDAPIO[7], valores[i][7] === '' ? '(vazio)' : valores[i][7], total + ' (' + motivo + ')']);
    valores[i][7] = total; valores[i][8] = 'Ficha técnica'; valores[i][11] = agora; valores[i][12] = quem;
    aba.getRange(i + 1, 1, 1, CAB_CARDAPIO.length).setValues([valores[i].slice(0, CAB_CARDAPIO.length)]);
  }
  registrarHistorico_(ss, hist);
  return hist.length;
}

/** Cria (id vazio) ou altera um insumo: { nome, unidade, preco, fonte }. */
function salvarInsumo_(id, d) {
  const nome = String(d && d.nome || '').trim();
  if (!nome) throw new Error('Digite o nome do insumo.');
  const preco = numOuVazio_(d.preco);
  if (preco === '' || preco < 0) throw new Error('Digite o preço cheio do insumo (por kg, unidade ou litro).');
  const unidade = String(d.unidade || 'UN').toUpperCase().slice(0, 5);
  const ss = planilha_();
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const aba = aba_(ss, ABA_INSUMOS, CAB_INSUMOS);
    const valores = aba.getDataRange().getValues();
    let i = -1;
    for (let k = 1; k < valores.length; k++) {
      if (id && String(valores[k][0]) === String(id)) i = k;
      else if (String(valores[k][1]).toLowerCase() === nome.toLowerCase()) throw new Error('Já existe um insumo com este nome.');
    }
    if (id && i < 0) throw new Error('Insumo não encontrado. Recarregue a página.');
    const agora = new Date(), quem = CTX ? CTX.nome : '';
    const antes = i >= 0 ? valores[i] : null;
    const novoId = id || 'i' + Utilities.getUuid().slice(0, 8);
    const linha = [novoId, texto_(nome), unidade, preco, texto_(d.fonte || (antes ? antes[4] : '')), agora, quem];
    const hist = [];
    if (!antes) hist.push([agora, quem, '(insumos)', nome, 'Insumo', '(novo)', unidade + ' a R$ ' + preco]);
    else {
      [[1, 'Insumo'], [2, 'Unidade'], [3, 'Preço por unidade (R$)']].forEach(function (c) {
        if (String(antes[c[0]]) !== String(linha[c[0]])) hist.push([agora, quem, '(insumos)', nome, c[1], antes[c[0]], linha[c[0]]]);
      });
    }
    if (!hist.length) return { id: novoId, recalculados: 0 };
    if (i >= 0) aba.getRange(i + 1, 1, 1, CAB_INSUMOS.length).setValues([linha]);
    else aba.appendRow(linha);
    registrarHistorico_(ss, hist);
    const precoMudou = antes && String(antes[3]) !== String(preco);
    return { id: novoId, recalculados: precoMudou ? recalcularCmvFichas_(ss, novoId, 'preço de ' + nome + ' mudou') : 0 };
  } finally {
    lock.releaseLock();
  }
}

function excluirInsumo_(id) {
  const ss = planilha_();
  const usos = linhas_(ss, ABA_FICHAS, CAB_FICHAS).filter(function (r) { return String(r[2]) === String(id); });
  if (usos.length) throw new Error('Este insumo está em ' + usos.length + ' ficha(s) técnica(s). Tire das fichas antes de excluir.');
  const aba = aba_(ss, ABA_INSUMOS, CAB_INSUMOS);
  const valores = aba.getDataRange().getValues();
  for (let k = valores.length - 1; k >= 1; k--) {
    if (String(valores[k][0]) === String(id)) {
      registrarHistorico_(ss, [[new Date(), CTX ? CTX.nome : '', '(insumos)', valores[k][1], 'Insumo excluído',
        valores[k][2] + ' a R$ ' + valores[k][3], '(excluído)']]);
      aba.deleteRow(k + 1);
    }
  }
  return true;
}

/** Troca a ficha técnica inteira de um produto: linhas = [{ insumo: id, qtd }]. Lista vazia apaga a ficha. */
function salvarFicha_(loja, produto, linhas) {
  loja = String(loja || ''); produto = String(produto || '');
  const ss = planilha_();
  const ins = mapaInsumos_(ss);
  const novas = (linhas || []).map(function (l) {
    const q = Number(String(l.qtd).replace(',', '.'));
    if (!ins[l.insumo]) throw new Error('Insumo não encontrado. Recarregue a página.');
    if (!isFinite(q) || q <= 0) throw new Error('Informe a quantidade de ' + ins[l.insumo].nome + '.');
    return { insumo: String(l.insumo), qtd: Math.round(q * 100000) / 100000 };
  });
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const aba = aba_(ss, ABA_FICHAS, CAB_FICHAS);
    const valores = aba.getDataRange().getValues();
    const antes = [];
    for (let k = valores.length - 1; k >= 1; k--) {
      if (String(valores[k][0]) === loja && String(valores[k][1]) === produto) {
        antes.unshift((ins[valores[k][2]] ? ins[valores[k][2]].nome : valores[k][3]) + ' × ' + valores[k][4]);
        aba.deleteRow(k + 1);
      }
    }
    const agora = new Date(), quem = CTX ? CTX.nome : '';
    if (novas.length) {
      const ultima = aba.getLastRow();
      aba.getRange(ultima + 1, 1, novas.length, CAB_FICHAS.length).setValues(novas.map(function (l) {
        return [loja, produto, l.insumo, ins[l.insumo].nome, l.qtd, agora, quem];
      }));
    }
    const depois = novas.map(function (l) { return ins[l.insumo].nome + ' × ' + l.qtd; });
    if (antes.join(' | ') !== depois.join(' | ')) {
      registrarHistorico_(ss, [[agora, quem, loja, produto, 'Ficha técnica', antes.length ? antes.join(' | ') : '(sem ficha)', depois.length ? depois.join(' | ') : '(ficha apagada)']]);
    }
  } finally {
    lock.releaseLock();
  }
  if (novas.length) recalcularCmvFichas_(ss, null, 'ficha técnica');
  return carregarCardapio_();
}

function historicoCardapio_(loja, produto) {
  const ss = planilha_();
  const tz = ss.getSpreadsheetTimeZone();
  return linhas_(ss, ABA_CARDAPIO_HIST, CAB_CARDAPIO_HIST)
    .filter(function (r) { return String(r[2]) === String(loja) && String(r[3]) === String(produto); })
    .slice(-30).reverse().map(function (r) {
      return { quando: r[0] instanceof Date ? Utilities.formatDate(r[0], tz, 'dd/MM/yyyy HH:mm') : String(r[0]), quem: String(r[1]),
        campo: String(r[4]), antes: String(r[5]), depois: String(r[6]) };
    });
}

// ---------- Organograma (equipe, cargas horárias e salários) ----------
// Fica na aba "Equipe" da planilha, uma linha por item. Só "admin" acessa.
const TIPOS_EQUIPE = { funcionario: true, carga: true, salario: true };

function carregarEquipe_() {
  const r = { funcionario: [], carga: [], salario: [] };
  linhas_(planilha_(), ABA_EQUIPE, CAB_EQUIPE).forEach(function (l) {
    const tipo = String(l[0]);
    if (!TIPOS_EQUIPE[tipo] || !l[1]) return;
    let dados = {};
    try { dados = JSON.parse(String(l[3] || '{}')); } catch (e) { dados = {}; }
    dados.id = String(l[1]);
    r[tipo].push(dados);
  });
  return r;
}

function salvarItemEquipe_(tipo, id, dados) {
  if (!TIPOS_EQUIPE[tipo]) throw new Error('Tipo inválido.');
  const limpo = {};
  Object.keys(dados || {}).forEach(function (k) {
    if (k === 'id') return;
    const v = dados[k];
    limpo[k] = typeof v === 'string' ? v.slice(0, 200) : (typeof v === 'number' || v === null || typeof v === 'boolean') ? v : String(v);
  });
  id = String(id || Utilities.getUuid().slice(0, 12));
  const linha = [tipo, id, texto_(limpo.nome || ''), JSON.stringify(limpo), new Date()];
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const aba = aba_(planilha_(), ABA_EQUIPE, CAB_EQUIPE);
    const valores = aba.getDataRange().getValues();
    for (let i = 1; i < valores.length; i++) {
      if (String(valores[i][0]) === tipo && String(valores[i][1]) === id) {
        aba.getRange(i + 1, 1, 1, CAB_EQUIPE.length).setValues([linha]);
        return id;
      }
    }
    aba.appendRow(linha);
    return id;
  } finally {
    lock.releaseLock();
  }
}

function excluirItemEquipe_(tipo, id) {
  const aba = aba_(planilha_(), ABA_EQUIPE, CAB_EQUIPE);
  const valores = aba.getDataRange().getValues();
  for (let i = valores.length - 1; i >= 1; i--) {
    if (String(valores[i][0]) === tipo && String(valores[i][1]) === String(id)) aba.deleteRow(i + 1);
  }
  return true;
}

// ---------- Contas a pagar (boletos) ----------

/** Lê boletos (foto ou PDF; um PDF pode ter vários, como um carnê). */
function lerBoleto_(fotos) {
  const instrucoes =
    'Você lê fotos e PDFs de boletos bancários brasileiros recebidos por um restaurante (O Barracão) ' +
    'e extrai os dados para a lista de contas a pagar. Um arquivo pode ter mais de um boleto (carnê, parcelas): ' +
    'devolva um item por boleto.\n\n' +
    'Para cada boleto, informe:\n' +
    '- beneficiario: quem recebe (campo "Beneficiário" ou "Cedente"), nome curto, sem CNPJ.\n' +
    '- descricao: o que é, em poucas palavras, se der para saber (ex.: "Nota 384070", "Parcela 2/3"); senão vazio.\n' +
    '- valor: o valor do documento em reais (use o "Valor cobrado" se houver desconto ou juros já calculados).\n' +
    '- vencimento: a data de vencimento no formato AAAA-MM-DD.\n' +
    '- linhaDigitavel: a linha digitável completa, só os números (47 dígitos para boleto bancário, 48 para ' +
    'contas de consumo/convênio). Confira dígito a dígito; deixe vazio se não estiver legível.\n' +
    '- confianca: "alta", "media" ou "baixa".\n\n' +
    'Em "aviso", escreva em português, numa frase curta, o que a pessoa precisa saber (ex.: linha ilegível, ' +
    'não parece um boleto). Deixe vazio quando não houver nada. Não invente valores.';
  const conteudo = anexos_(fotos);
  conteudo.push({ type: 'text', text: 'Extraia os dados deste(s) boleto(s).' });
  const esquema = {
    type: 'object',
    additionalProperties: false,
    required: ['aviso', 'boletos'],
    properties: {
      aviso: { type: 'string' },
      boletos: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['beneficiario', 'descricao', 'valor', 'vencimento', 'linhaDigitavel', 'confianca'],
          properties: {
            beneficiario: { type: 'string' },
            descricao: { type: 'string' },
            valor: { type: 'number' },
            vencimento: { type: 'string' },
            linhaDigitavel: { type: 'string' },
            confianca: { type: 'string', enum: ['alta', 'media', 'baixa'] },
          },
        },
      },
    },
  };
  const r = chamarIA_(instrucoes, conteudo, esquema, 'o boleto');
  (r.boletos || []).forEach(function (b) { b.linhaDigitavel = String(b.linhaDigitavel || '').replace(/\D/g, ''); });
  return r;
}

/** Grava uma ou mais contas. lote: { contas: [...], fotos: [...] }. */
function salvarContas_(lote) {
  const ss = planilha_();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const agora = new Date();
    let arquivo = '';
    let avisoFotos = '';
    if (lote.fotos && lote.fotos.length) {
      try {
        const pasta = pastaFotos_();
        arquivo = lote.fotos.map(function (arq, i) {
          const pdf = arq.tipo === 'application/pdf';
          const blob = Utilities.newBlob(Utilities.base64Decode(arq.dados), pdf ? 'application/pdf' : 'image/jpeg',
            'Boleto ' + (lote.contas[0] ? lote.contas[0].beneficiario : '') + ' ' + (i + 1) + (pdf ? '.pdf' : '.jpg'));
          return guardarArquivo_(pasta, blob, ss);
        }).join(' ');
      } catch (e) {
        arquivo = '';
        avisoFotos = 'o Google Drive recusou o arquivo (' + String(e && e.message || e) + ').';
      }
    }
    const linhas = (lote.contas || []).map(function (c) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(c.vencimento))) throw new Error('Informe o vencimento de todas as contas.');
      const valor = Number(c.valor);
      if (!isFinite(valor) || valor <= 0) throw new Error('Informe o valor de todas as contas.');
      return [Utilities.getUuid().slice(0, 8), new Date(c.vencimento + 'T12:00:00'), texto_(c.beneficiario), texto_(c.descricao),
        valor, "'" + String(c.linha || '').replace(/\D/g, ''), 'A pagar', '', arquivo, agora];
    });
    if (!linhas.length) throw new Error('Nenhuma conta para salvar.');
    const aba = aba_(ss, ABA_CONTAS, CAB_CONTAS);
    aba.getRange(aba.getLastRow() + 1, 1, linhas.length, CAB_CONTAS.length).setValues(linhas);
    aba.getRange(2, 2, aba.getLastRow() - 1, 1).setNumberFormat('dd/MM/yyyy');
    return { gravadas: linhas.length, avisoFotos: avisoFotos };
  } finally {
    lock.releaseLock();
  }
}

/** Marca (ou desmarca) uma conta como paga. */
function marcarContaPaga_(id, paga) {
  const aba = aba_(planilha_(), ABA_CONTAS, CAB_CONTAS);
  const valores = aba.getDataRange().getValues();
  for (let i = 1; i < valores.length; i++) {
    if (String(valores[i][0]) === String(id)) {
      aba.getRange(i + 1, 7, 1, 2).setValues([[paga ? 'Paga' : 'A pagar', paga ? new Date() : '']]);
      if (paga) aba.getRange(i + 1, 8).setNumberFormat('dd/MM/yyyy');
      return true;
    }
  }
  throw new Error('Conta não encontrada. Recarregue o painel.');
}

function excluirConta_(id) {
  const aba = aba_(planilha_(), ABA_CONTAS, CAB_CONTAS);
  const valores = aba.getDataRange().getValues();
  for (let i = valores.length - 1; i >= 1; i--) {
    if (String(valores[i][0]) === String(id)) aba.deleteRow(i + 1);
  }
  return true;
}

// ---------- Aviso de vencimentos pelo Telegram ----------

function estadoTelegram_() {
  const p = props_();
  const chats = JSON.parse(p.getProperty('TELEGRAM_CHATS') || '[]');
  const hora = p.getProperty('AVISO_HORA');
  const ativo = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'avisarVencimentos'; });
  return { temToken: !!p.getProperty('TELEGRAM_TOKEN'), robo: p.getProperty('TELEGRAM_ROBO') || '',
    chats: chats.map(function (c) { return c.nome; }), ativo: ativo, hora: hora ? Number(hora) : null };
}

function telegram_(metodo, dados) {
  const token = props_().getProperty('TELEGRAM_TOKEN');
  if (!token) throw new Error('Cadastre o token do robô do Telegram.');
  const r = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/' + metodo, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify(dados || {}), muteHttpExceptions: true,
  });
  const json = JSON.parse(r.getContentText() || '{}');
  if (!json.ok) {
    if (r.getResponseCode() === 401 || r.getResponseCode() === 404) throw new Error('Token do Telegram inválido. Confira com o @BotFather.');
    throw new Error('Telegram: ' + (json.description || 'HTTP ' + r.getResponseCode()));
  }
  return json.result;
}

/**
 * Guarda o token (se vier) e cadastra quem mandou mensagem para o robô.
 * Cada pessoa que vai receber o aviso manda /start para o robô antes.
 */
function conectarTelegram_(token) {
  exigirConfigurador_();
  const p = props_();
  if (token) {
    // Guarda o token e o nome do robô dono dele, para o painel mostrar o
    // link do robô certo (getMe falha se o token estiver errado).
    const limpo = String(token).replace(/\s+/g, '');
    p.setProperty('TELEGRAM_TOKEN', limpo);
    p.deleteProperty('TELEGRAM_CHATS');
    p.setProperty('TELEGRAM_ROBO', telegram_('getMe').username || '');
  }
  // Um webhook ligado no robô impede a leitura das mensagens; desligar não
  // apaga nada (as mensagens pendentes continuam guardadas).
  try { telegram_('deleteWebhook', { drop_pending_updates: false }); } catch (e) { /* segue */ }
  const atualizacoes = telegram_('getUpdates', { allowed_updates: ['message'] }) || [];
  const chats = JSON.parse(p.getProperty('TELEGRAM_CHATS') || '[]');
  atualizacoes.forEach(function (u) {
    const chat = u.message && u.message.chat;
    if (!chat || chat.type !== 'private') return;
    if (chats.some(function (c) { return c.id === chat.id; })) return;
    chats.push({ id: chat.id, nome: [chat.first_name, chat.last_name].filter(Boolean).join(' ') || chat.username || 'Contato' });
  });
  p.setProperty('TELEGRAM_CHATS', JSON.stringify(chats));
  if (!chats.length) {
    const robo = p.getProperty('TELEGRAM_ROBO') ? '@' + p.getProperty('TELEGRAM_ROBO') : 'deste token';
    throw new Error('O token salvo é do robô ' + robo + ', e ninguém mandou mensagem para ele ainda. ' +
      'Toque em "Abrir no Telegram", aperte Iniciar e depois toque em Conectar de novo.');
  }
  chats.forEach(function (c) {
    telegram_('sendMessage', { chat_id: c.id, text: '✅ Avisos de contas a pagar do O Barracão conectados.' });
  });
  return estadoTelegram_();
}

/**
 * Conecta uma pessoa pelo número de usuário do Telegram (o @userinfobot
 * mostra), sem depender das mensagens guardadas no robô. A pessoa precisa
 * ter apertado Iniciar no robô antes.
 */
function adicionarChatTelegram_(id) {
  exigirConfigurador_();
  const chatId = Number(String(id || '').replace(/[^\d-]/g, ''));
  if (!chatId) throw new Error('Digite o número (Id) que o @userinfobot mostrou.');
  let nome = 'Contato';
  try {
    const chat = telegram_('getChat', { chat_id: chatId });
    nome = [chat.first_name, chat.last_name].filter(Boolean).join(' ') || chat.username || nome;
  } catch (e) {
    throw new Error('O robô não consegue falar com esse número. Abra o robô no Telegram, aperte Iniciar e confira o Id no @userinfobot.');
  }
  telegram_('sendMessage', { chat_id: chatId, text: '✅ Avisos de contas a pagar do O Barracão conectados.' });
  const p = props_();
  const chats = JSON.parse(p.getProperty('TELEGRAM_CHATS') || '[]');
  if (!chats.some(function (c) { return c.id === chatId; })) chats.push({ id: chatId, nome: nome });
  p.setProperty('TELEGRAM_CHATS', JSON.stringify(chats));
  return estadoTelegram_();
}

function desconectarTelegram_() {
  exigirConfigurador_();
  const p = props_();
  p.deleteProperty('TELEGRAM_CHATS');
  ativarAvisoDiario_(-1);
  return estadoTelegram_();
}

/** Liga o aviso diário na hora pedida (fuso da planilha), ou desliga com -1. */
function ativarAvisoDiario_(hora) {
  exigirConfigurador_();
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'avisarVencimentos') ScriptApp.deleteTrigger(t);
  });
  const h = Number(hora);
  if (h >= 0 && h <= 23) {
    ScriptApp.newTrigger('avisarVencimentos').timeBased().atHour(h).nearMinute(0).everyDays(1)
      .inTimezone(planilha_().getSpreadsheetTimeZone()).create();
    props_().setProperty('AVISO_HORA', String(h));
  } else {
    props_().deleteProperty('AVISO_HORA');
  }
  return estadoTelegram_();
}

/** Roda todo dia pelo acionador. teste = true manda mesmo sem contas. */
function avisarVencimentos(teste) {
  const ss = planilha_();
  const tz = ss.getSpreadsheetTimeZone();
  const dia = function (d) { return Utilities.formatDate(d, tz, 'yyyy-MM-dd'); };
  const agora = new Date();
  const hoje = dia(agora);
  const amanha = dia(new Date(agora.getTime() + 24 * 3600 * 1000));
  const contas = linhas_(ss, ABA_CONTAS, CAB_CONTAS)
    .filter(function (r) { return String(r[6]) !== 'Paga' && r[1] instanceof Date; })
    .map(function (r) { return { venc: dia(r[1]), benef: String(r[2]), desc: String(r[3]), valor: Number(r[4]) || 0, linha: String(r[5]) }; })
    .sort(function (a, b) { return a.venc < b.venc ? -1 : a.venc > b.venc ? 1 : 0; });
  const grupos = [
    ['🔴 VENCIDAS', contas.filter(function (c) { return c.venc < hoje; }), false],
    ['🟠 VENCEM HOJE', contas.filter(function (c) { return c.venc === hoje; }), true],
    ['🟡 VENCEM AMANHÃ', contas.filter(function (c) { return c.venc === amanha; }), true],
  ].filter(function (g) { return g[1].length; });
  const chats = JSON.parse(props_().getProperty('TELEGRAM_CHATS') || '[]');
  if (!chats.length) throw new Error('Conecte o Telegram primeiro.');
  if (!grupos.length && !teste) return 0;

  const brl = function (v) { return 'R$ ' + v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  const html = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  const ddmm = function (d) { return d.slice(8, 10) + '/' + d.slice(5, 7); };
  let texto = '<b>📅 O Barracão · contas a pagar · ' + ddmm(hoje) + '</b>\n';
  if (!grupos.length) texto += '\nNenhuma conta vencida, para hoje ou para amanhã. Este é um teste do aviso. ✅';
  let total = 0;
  grupos.forEach(function (g) {
    const soma = g[1].reduce(function (s, c) { return s + c.valor; }, 0);
    total += soma;
    texto += '\n<b>' + g[0] + ' (' + g[1].length + ') · ' + brl(soma) + '</b>\n';
    g[1].forEach(function (c) {
      texto += '• ' + ddmm(c.venc) + ' ' + html(c.benef) + (c.desc ? ' (' + html(c.desc) + ')' : '') + ' · ' + brl(c.valor) + '\n';
      if (g[2] && c.linha) texto += '<code>' + html(c.linha) + '</code>\n';
    });
  });
  if (grupos.length) texto += '\n<b>Total: ' + brl(total) + '</b>\nToque na linha digitável para copiar.';
  chats.forEach(function (c) {
    telegram_('sendMessage', { chat_id: c.id, text: texto.slice(0, 4000), parse_mode: 'HTML', disable_web_page_preview: true });
  });
  return grupos.length;
}

function testarTelegram_() { avisarVencimentos(true); return true; }

// ---------- Leitura da nota com IA ----------

/**
 * Envia as fotos e/ou PDFs da nota para o Claude e devolve os itens lidos, já
 * associados aos produtos do catálogo da contagem.
 * catalogo: lista de "Categoria | Produto" (o índice é usado na resposta).
 */
function lerNota_(fotos, catalogo) {
  const chave = props_().getProperty('ANTHROPIC_API_KEY');
  if (!chave) throw new Error('Cadastre a chave da API na aba Configurações.');

  const listaProdutos = catalogo.map(function (p, i) { return i + ' | ' + p; }).join('\n');
  const instrucoes =
    'Você lê fotos e PDFs de notas fiscais (DANFE) e cupons fiscais brasileiros de compras de um restaurante e hamburgueria com marmitas mineiras (O Barracão) ' +
    'e extrai os itens comprados para dar entrada no estoque.\n\n' +
    'Para cada item da nota, informe:\n' +
    '- descricao: o texto do item como está na nota.\n' +
    '- quantidade: a quantidade comprada, na unidade da nota.\n' +
    '- unidadeNota: a unidade da nota (UN, CX, FD, PCT, KG, L etc.).\n' +
    '- unidadesPorEmbalagem: quantas unidades CONTÁVEIS (frascos, latas, potes, galões, pacotinhos) vêm em cada ' +
    'embalagem comprada, quando a descrição deixar claro (ex.: "PK C/6" = 6, "CX C/12" = 12, "FD 6X2L" = 6). ' +
    'Peso e volume NÃO são unidades: "7,0 KG", "1,3 KG", "2 L" descrevem o tamanho de uma unidade. ' +
    'Use 1 quando a unidade da nota já é a própria unidade contada (UN, GL/galão, BD/balde, LT/lata, FR/frasco). ' +
    'Use 0 quando não der para saber.\n' +
    'EXCEÇÃO — produtos por peso: os produtos do catálogo com "(kg)" no fim do nome são controlados em QUILOS. ' +
    'Para eles, unidadesPorEmbalagem é quantos kg vêm em cada embalagem da nota: use 1 quando a nota já vende em KG ' +
    '(ex.: "ALCATRA KG", 3,250 KG → quantidade 3,25 e unidadesPorEmbalagem 1); quando a nota vende em pacotes, caixas ' +
    'ou fardos, informe os kg de cada um (ex.: "ARROZ 5KG", 4 UN → unidadesPorEmbalagem 5; "FD 6X5KG", 2 FD → 30).\n' +
    '- valorTotal: o valor total do item na nota (coluna de valor total do produto, com descontos do item), em reais, sem impostos destacados.\n' +
    '- ipi: o valor de IPI do item, se estiver na linha do item; senão 0.\n' +
    '- icmsSt: o valor de ICMS-ST (substituição tributária) do item, se estiver na linha ou na descrição do item ' +
    '(ex.: "VLR ST (R$: 81,63)"); senão 0.\n' +
    '- produto: o número do produto do catálogo abaixo que corresponde ao item, ou -1 quando nenhum corresponde ' +
    '(por exemplo, itens que não são controlados no estoque).\n' +
    '- confianca: "alta", "media" ou "baixa" para a associação com o produto.\n\n' +
    'Informe também o fornecedor (nome do emitente), o número do documento, a data de emissão (AAAA-MM-DD), o ' +
    'valor total dos produtos e o valor total da nota. Deixe vazio (ou 0) o que não estiver legível; não invente valores.\n' +
    'Em "aviso", escreva em português, numa frase curta, qualquer coisa que a pessoa precise saber: por exemplo, ' +
    'se a nota tem mais de uma folha (ex.: "Folha 1/2") e alguma folha não foi enviada, se há frete, seguro ou ' +
    'outras despesas, ou se algum item ficou ilegível. Deixe vazio quando não houver nada.\n\n' +
    'Catálogo de produtos do estoque (número | categoria | produto):\n' + listaProdutos;

  const conteudo = anexos_(fotos);
  conteudo.push({ type: 'text', text: 'Extraia os itens desta nota/cupom fiscal.' });

  const esquema = {
    type: 'object',
    additionalProperties: false,
    required: ['fornecedor', 'documento', 'data', 'valorProdutos', 'valorNota', 'aviso', 'itens'],
    properties: {
      fornecedor: { type: 'string' },
      documento: { type: 'string' },
      data: { type: 'string' },
      valorProdutos: { type: 'number' },
      valorNota: { type: 'number' },
      aviso: { type: 'string' },
      itens: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['descricao', 'quantidade', 'unidadeNota', 'unidadesPorEmbalagem', 'valorTotal', 'ipi', 'icmsSt', 'produto', 'confianca'],
          properties: {
            descricao: { type: 'string' },
            quantidade: { type: 'number' },
            unidadeNota: { type: 'string' },
            unidadesPorEmbalagem: { type: 'number' },
            valorTotal: { type: 'number' },
            ipi: { type: 'number' },
            icmsSt: { type: 'number' },
            produto: { type: 'integer' },
            confianca: { type: 'string', enum: ['alta', 'media', 'baixa'] },
          },
        },
      },
    },
  };

  return chamarIA_(instrucoes, conteudo, esquema, 'a nota');
}

// Chama o Claude com as instruções, os arquivos e o formato de resposta
// esperado (JSON). oQue entra nas mensagens de erro ("a nota", "o boleto").
function chamarIA_(instrucoes, conteudo, esquema, oQue) {
  const chave = props_().getProperty('ANTHROPIC_API_KEY');
  if (!chave) throw new Error('Cadastre a chave da API na aba Configurações.');
  const corpo = {
    model: MODELO_IA,
    max_tokens: 16000,
    // Leitura de nota é uma extração direta: esforço baixo responde mais
    // rápido e cabe no tempo limite do Apps Script.
    output_config: { effort: 'low', format: { type: 'json_schema', schema: esquema } },
    // Se o modelo recusar a solicitação, a própria API tenta outro modelo.
    fallbacks: 'default',
    system: instrucoes,
    messages: [{ role: 'user', content: conteudo }],
  };

  const resposta = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
    method: 'post',
    contentType: 'application/json',
    headers: {
      'x-api-key': chave,
      'anthropic-version': '2026-10-21',
      'anthropic-beta': 'server-side-fallback-2026-07-01',
    },
    payload: JSON.stringify(corpo),
    muteHttpExceptions: true,
  });

  const status = resposta.getResponseCode();
  const json = JSON.parse(resposta.getContentText() || '{}');
  if (status !== 200) {
    const msg = json.error && json.error.message ? json.error.message : 'HTTP ' + status;
    if (status === 401) throw new Error('Chave da API inválida. Confira em Configurações.');
    if (status === 429 || status === 529) throw new Error('Serviço da IA ocupado no momento. Tente de novo em instantes.');
    throw new Error('Erro ao ler ' + oQue + ': ' + msg);
  }
  if (json.stop_reason === 'refusal') throw new Error('A IA não conseguiu processar esta imagem. Lance manualmente.');
  if (json.stop_reason === 'max_tokens') throw new Error('O arquivo é longo demais para uma leitura só. Envie em partes (menos arquivos por vez).');

  const texto = (json.content || []).filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('');
  return JSON.parse(texto);
}

// Fotos e PDFs no formato que a API do Claude recebe.
function anexos_(fotos) {
  return fotos.map(function (arq) {
    if (arq.tipo === 'application/pdf') {
      return { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: arq.dados } };
    }
    return { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: arq.dados } };
  });
}

// ---------- Utilidades ----------

function aba_(ss, nome, cabecalho) {
  let aba = ss.getSheetByName(nome);
  if (!aba) {
    aba = ss.insertSheet(nome);
    aba.getRange(1, 1, 1, cabecalho.length).setValues([cabecalho])
      .setFontWeight('bold').setBackground('#1C1C1C').setFontColor('#FFFFFF').setWrap(true);
    aba.setFrozenRows(1);
  }
  return aba;
}

function linhas_(ss, nome, cabecalho) {
  const aba = aba_(ss, nome, cabecalho);
  if (aba.getLastRow() < 2) return [];
  return aba.getRange(2, 1, aba.getLastRow() - 1, cabecalho.length).getValues();
}

// O painel roda com a conta de quem está usando, então cada foto fica no
// Drive de quem lançou. Pasta comum: a primeira criada (guardada no script).
// Quem não tem acesso a ela usa uma pasta própria, sem trocar a de todos.
function pastaFotos_() {
  const p = props_();
  const id = p.getProperty('PASTA_FOTOS_ID');
  if (id) {
    try { const f = DriveApp.getFolderById(id); f.getName(); return f; } catch (e) { /* sem acesso ou apagada */ }
  }
  const u = PropertiesService.getUserProperties();
  const meu = u.getProperty('PASTA_FOTOS_ID');
  if (meu) {
    try { const f = DriveApp.getFolderById(meu); f.getName(); return f; } catch (e) { /* apagada: cria outra */ }
  }
  const pasta = DriveApp.createFolder(PASTA_FOTOS);
  (id ? u : p).setProperty('PASTA_FOTOS_ID', pasta.getId());
  return pasta;
}

// Grava a foto e deixa o dono e os editores da planilha verem, para o link
// abrir para todos (e não só para quem lançou).
function guardarArquivo_(pasta, blob, ss) {
  const arq = pasta.createFile(blob);
  try {
    const eu = Session.getEffectiveUser().getEmail();
    const plan = DriveApp.getFileById(ss.getId());
    const pessoas = [plan.getOwner()].concat(plan.getEditors()).map(function (x) { return x && x.getEmail(); })
      .filter(function (e, i, a) { return e && e !== eu && a.indexOf(e) === i; });
    if (pessoas.length) arq.addViewers(pessoas);
  } catch (e) { /* sem permissão para compartilhar: a foto fica só com quem lançou */ }
  return arq.getUrl();
}

function num_(v) {
  if (v === '' || v == null) return null;
  const n = Number(v);
  return isFinite(n) ? n : null;
}

// Evita que um texto vire fórmula na planilha.
function texto_(v) {
  const s = String(v == null ? '' : v).slice(0, 500);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
