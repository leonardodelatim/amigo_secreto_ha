// WhatsApp como "aparelho conectado". O QR Code aparece no painel do add-on.
const fs = require('fs');
const path = require('path');
const pino = require('pino');
const QRCode = require('qrcode');
const { PASTA_SESSAO_WA, DADOS, log, esperar, aleatorio, formatarNumero, cifrar, decifrar } = require('./util');

// A Baileys 7 é um módulo ES, então é carregada com import() na primeira conexão.
let makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, fetchLatestWaWebVersion, BufferJSON, proto;
async function carregarBaileys() {
  if (makeWASocket) return;
  const b = await import('baileys');
  makeWASocket = b.makeWASocket || b.default;
  ({ useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, fetchLatestWaWebVersion, BufferJSON, proto } = b);
}

// O WhatsApp recusa (erro 405) versões antigas do WhatsApp Web, então busca a versão atual
// direto do web.whatsapp.com e só usa a da Baileys como reserva.
let ultimaVersao;
async function versaoWhatsApp() {
  try {
    if (fetchLatestWaWebVersion) {
      const w = await Promise.race([
        fetchLatestWaWebVersion({}),
        new Promise((_, rej) => setTimeout(() => rej(new Error('tempo esgotado')), 10000)),
      ]);
      if (w && w.version && !w.error) return (ultimaVersao = w.version);
    }
  } catch { /* tenta a da Baileys */ }
  if (ultimaVersao) return ultimaVersao;
  try { return (await fetchLatestBaileysVersion()).version; } catch { return undefined; }
}

// ---- Mensagens enviadas, para atender pedidos de reenvio ("Aguardando mensagem") ----
const ARQ_ENVIADAS = path.join(DADOS, 'mensagens-enviadas.json');
const GUARDAR_DIAS = 3;
let enviadas = {};
try { enviadas = JSON.parse(fs.readFileSync(ARQ_ENVIADAS, 'utf8')); } catch { enviadas = {}; }
let gravarPendente = null;
function guardarEnviada(m) {
  if (!m?.key?.id || !m.message) return;
  enviadas[m.key.id] = { t: Date.now(), c: cifrar(JSON.stringify(m.message, BufferJSON.replacer)) };
  const limite = Date.now() - GUARDAR_DIAS * 86400000;
  for (const [id, v] of Object.entries(enviadas)) if (v.t < limite) delete enviadas[id];
  clearTimeout(gravarPendente);
  gravarPendente = setTimeout(() => {
    try { fs.writeFileSync(ARQ_ENVIADAS, JSON.stringify(enviadas)); } catch { /* ignora */ }
  }, 1000);
}
async function obterEnviada(key) {
  const v = enviadas[key?.id];
  if (!v) return undefined;
  log('  (um celular pediu a mensagem de novo porque não conseguiu abri-la; reenviando automaticamente)');
  try { return proto.Message.fromObject(JSON.parse(v.c ? decifrar(v.c) : v.m, BufferJSON.reviver)); } catch { return undefined; }
}
const contadorReenvio = (() => {
  const m = new Map();
  return { get: (k) => m.get(k), set: (k, v) => { m.set(k, v); }, del: (k) => { m.delete(k); }, flushAll: () => m.clear() };
})();

// Nomes dos contatos que o WhatsApp informa (para sugerir nomes ao importar um grupo).
const nomes = new Map();
function guardarNome(c) {
  const nome = c?.name || c?.notify || c?.verifiedName;
  if (!nome) return;
  for (const id of [c.id, c.jid, c.phoneNumber, c.lid].filter(Boolean)) nomes.set(id.replace(/:\d+@/, '@'), nome);
}

const status = { conectado: false, qrSvg: null, numero: null, erro: null };
// Confirmações do WhatsApp (entregue no celular, lida) das mensagens enviadas.
const STATUS_ENTREGA = { 2: 'enviado', 3: 'entregue', 4: 'lido', 5: 'lido' };
let aoMudarEntrega = () => {};
const quandoMudarEntrega = (fn) => { aoMudarEntrega = fn; };
let sock = null;
let geracao = 0;

async function iniciar() {
  await carregarBaileys();
  const minha = ++geracao;
  const { state, saveCreds } = await useMultiFileAuthState(PASTA_SESSAO_WA);
  const version = await versaoWhatsApp();
  if (version) log(`WhatsApp Web versão ${version.join('.')}.`);
  if (minha !== geracao) return;

  sock = makeWASocket({
    auth: state,
    version,
    logger: pino({ level: 'silent' }),
    browser: ['Amigo Secreto (Home Assistant)', 'Chrome', '120.0'],
    markOnlineOnConnect: false,
    syncFullHistory: false,
    getMessage: obterEnviada,
    msgRetryCounterCache: contadorReenvio,
  });
  const meu = sock;
  meu.ev.on('creds.update', saveCreds);
  meu.ev.on('contacts.upsert', (cs) => cs.forEach(guardarNome));
  meu.ev.on('contacts.update', (cs) => cs.forEach(guardarNome));
  meu.ev.on('messaging-history.set', ({ contacts }) => (contacts || []).forEach(guardarNome));
  meu.ev.on('messages.update', (atualizacoes) => (atualizacoes || []).forEach(({ key, update }) => {
    if (key?.fromMe && STATUS_ENTREGA[update?.status]) aoMudarEntrega(key.id, STATUS_ENTREGA[update.status]);
  }));
  meu.ev.on('messages.upsert', ({ messages }) => (messages || []).forEach((m) => {
    const id = m.key?.participant || m.key?.remoteJid;
    if (m.pushName && id && !m.key.fromMe) guardarNome({ id, notify: m.pushName });
  }));

  meu.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
    if (minha !== geracao) return;
    if (qr) {
      status.qrSvg = await QRCode.toString(qr, { type: 'svg', margin: 1 });
      status.conectado = false;
    }
    if (connection === 'open') {
      Object.assign(status, { conectado: true, qrSvg: null, erro: null, numero: meu.user?.id?.split(':')[0]?.split('@')[0] || null });
      log(`WhatsApp conectado (${formatarNumero(status.numero)}).`);
    }
    if (connection === 'close') {
      status.conectado = false;
      const codigo = lastDisconnect?.error?.output?.statusCode;
      if (codigo === DisconnectReason.loggedOut) {
        log('WhatsApp: aparelho removido no celular. Gerando novo QR Code.');
        status.erro = 'O WhatsApp foi desconectado pelo celular. Leia o QR Code de novo.';
        limparSessao();
        setTimeout(() => iniciar(), 2000);
      } else {
        log(`WhatsApp: conexão caiu (código ${codigo ?? '?'}). Reconectando...`);
        setTimeout(() => { if (minha === geracao) iniciar(); }, 3000);
      }
    }
  });
}

function limparSessao() {
  try { fs.rmSync(PASTA_SESSAO_WA, { recursive: true, force: true }); } catch { /* ignora */ }
}

async function sair() {
  geracao++;
  try { await sock?.logout(); } catch { /* ignora */ }
  try { sock?.end(undefined); } catch { /* ignora */ }
  limparSessao();
  Object.assign(status, { conectado: false, qrSvg: null, numero: null, erro: null });
  setTimeout(() => iniciar(), 1000);
}

async function aguardarConexao(maxSegundos = 60) {
  for (let i = 0; i < maxSegundos && !status.conectado; i++) await esperar(1000);
  if (!status.conectado) throw new Error('WhatsApp não está conectado.');
  return sock;
}

async function listarGrupos() {
  const s = await aguardarConexao(5);
  const grupos = await s.groupFetchAllParticipating();
  return Object.values(grupos)
    .map((g) => ({ nome: g.subject || '(sem nome)', id: g.id, total: (g.participants || []).length }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

// Número de telefone de um participante. Em grupos novos o WhatsApp identifica as pessoas
// por "LID" (um código que não é o telefone); nesse caso pede o telefone à Baileys.
async function telefoneDe(s, p) {
  for (const c of [p.phoneNumber, p.jid, p.id]) {
    if (c && c.endsWith('@s.whatsapp.net')) return c.split('@')[0].split(':')[0];
  }
  const lid = [p.lid, p.id].find((c) => c && c.endsWith('@lid'));
  if (lid) {
    try {
      const pn = await s.signalRepository?.lidMapping?.getPNForLID?.(lid);
      if (pn) return pn.split('@')[0].split(':')[0];
    } catch { /* sem telefone */ }
  }
  return null;
}

async function participantesDoGrupo(grupoId) {
  const s = await aguardarConexao(5);
  const meta = await s.groupMetadata(grupoId);
  const lista = [];
  let semTelefone = 0;
  for (const p of meta.participants || []) {
    const numero = await telefoneDe(s, p);
    if (!numero) { semTelefone++; continue; }
    const nome = nomes.get(`${numero}@s.whatsapp.net`) || (p.lid && nomes.get(p.lid)) || nomes.get(p.id) || p.notify || p.name || '';
    lista.push({ numero, nome });
  }
  return { nome: meta.subject, participantes: lista, semTelefone };
}

// Descobre o endereço real do número no WhatsApp. Números brasileiros antigos às vezes
// estão registrados SEM o 9 depois do DDD, e a mensagem para o endereço errado não chega.
const cacheJid = new Map();
async function resolverJid(s, numero) {
  const d = String(numero).replace(/\D/g, '');
  if (cacheJid.has(d)) return cacheJid.get(d);
  const candidatos = [d];
  if (d.startsWith('55') && d.length === 13 && d[4] === '9') candidatos.push(d.slice(0, 4) + d.slice(5));
  if (d.startsWith('55') && d.length === 12) candidatos.push(`${d.slice(0, 4)}9${d.slice(4)}`);
  for (const c of candidatos) {
    try {
      const [r] = await s.onWhatsApp(c);
      if (r?.exists && r.jid) { cacheJid.set(d, r.jid); return r.jid; }
    } catch { /* tenta o próximo */ }
  }
  throw new Error(`o número ${formatarNumero(d)} não foi encontrado no WhatsApp`);
}

// Envia um texto para um número. Com apagarParaMim, apaga a mensagem só no WhatsApp de quem
// organiza (quem recebe continua com ela), para o organizador não ver o resultado.
// renovarSessao: busca de novo as chaves de criptografia dos aparelhos da pessoa antes de enviar.
// Resolve mensagens que chegam como "Aguardando mensagem" ou nem aparecem quando a sessão
// guardada ficou desatualizada (a pessoa trocou de celular, reinstalou o WhatsApp etc.).
async function enviarTexto(numero, texto, { apagarParaMim = false, renovarSessao = false } = {}) {
  const s = await aguardarConexao(30);
  const jid = await resolverJid(s, numero);
  if (renovarSessao) {
    try { await s.assertSessions([jid], true); } catch (err) { log(`  (não consegui renovar a sessão: ${err.message})`); }
  }
  await s.sendPresenceUpdate('composing', jid).catch(() => {});
  await esperar(aleatorio(1500, 3500));
  const m = await s.sendMessage(jid, { text: texto });
  guardarEnviada(m);
  await s.sendPresenceUpdate('paused', jid).catch(() => {});
  let apagada = false;
  if (apagarParaMim && m?.key) {
    await esperar(aleatorio(400, 900)); // o mais rápido possível, para a mensagem ficar quase nada visível
    apagada = await apagarParaMimAgora(s, m, jid);
    // O celular pode receber o pedido de apagar antes da própria mensagem (sincronização entre
    // aparelhos) e então ignorá-lo. Por isso o pedido é repetido depois de alguns segundos.
    for (const atraso of [8000, 25000]) setTimeout(() => { apagarParaMimAgora(s, m, jid, true); }, atraso);
  }
  return { apagada, id: m?.key?.id || null };
}

// Pede ao WhatsApp para apagar a mensagem só para quem enviou. A conversa pode estar registrada
// no celular pelo número ou pelo identificador novo do WhatsApp (LID); o pedido vai para os dois.
async function apagarParaMimAgora(s, m, jid, silencioso = false) {
  const timestamp = Number(m.messageTimestamp) || Math.floor(Date.now() / 1000);
  const alvos = [jid];
  try {
    const lid = await s.signalRepository?.lidMapping?.getLIDForPN?.(jid);
    if (lid && lid !== jid) alvos.push(lid);
  } catch { /* sem LID conhecido */ }
  let ok = false;
  for (const alvo of alvos) {
    try {
      await s.chatModify({ deleteForMe: { deleteMedia: false, key: { ...m.key, remoteJid: alvo }, timestamp } }, alvo);
      ok = true;
    } catch (err) { if (!silencioso) log(`  (não consegui apagar a mensagem do seu WhatsApp: ${err.message})`); }
  }
  return ok;
}

// Mensagem para um grupo (aviso de sorteio cancelado).
async function enviarParaGrupo(grupoId, texto) {
  const s = await aguardarConexao(30);
  const m = await s.sendMessage(grupoId, { text: texto });
  guardarEnviada(m);
}

function encerrar() {
  geracao++;
  try { sock?.end(undefined); } catch { /* ignora */ }
}

module.exports = { status, iniciar, sair, listarGrupos, participantesDoGrupo, enviarTexto, enviarParaGrupo, quandoMudarEntrega, encerrar };
