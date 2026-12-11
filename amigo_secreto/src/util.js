// Apoio: caminhos, opções do add-on, dados salvos pelo painel, números e textos.
const fs = require('fs');
const path = require('path');

const DADOS = process.env.DADOS_DIR || '/data';
const FUSO = process.env.TZ || 'America/Sao_Paulo';

const ARQ_OPCOES = path.join(DADOS, 'options.json'); // escrito pelo Home Assistant
const ARQ_CONFIG = path.join(DADOS, 'config.json'); // evento e participantes (painel)
const ARQ_SORTEIO = path.join(DADOS, 'sorteio.json'); // resultado: nunca aparece no painel
const PASTA_SESSAO_WA = path.join(DADOS, 'sessao-whatsapp');

try { fs.mkdirSync(DADOS, { recursive: true }); } catch { /* ignora */ }

function partes(data = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  });
  return Object.fromEntries(fmt.formatToParts(data).map((x) => [x.type, x.value]));
}
const agoraBR = (d = new Date()) => { const p = partes(d); return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`; };

function log(...args) {
  const p = partes();
  console.log(`[${p.day}/${p.month} ${p.hour}:${p.minute}:${p.second}]`, ...args);
}

function lerJson(arq, padrao) {
  try { return JSON.parse(fs.readFileSync(arq, 'utf8')); } catch { return padrao; }
}
function gravarJson(arq, obj) {
  const tmp = `${arq}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2));
  fs.renameSync(tmp, arq);
}

function carregarOpcoes() {
  const o = lerJson(ARQ_OPCOES, {});
  const min = Number(o.intervalo_min_segundos ?? 8);
  const max = Math.max(min, Number(o.intervalo_max_segundos ?? 20));
  return {
    intervalo: { min, max },
    apagarDoMeuWhatsApp: o.apagar_do_meu_whatsapp !== false,
    esquecerResultado: o.esquecer_resultado_apos_envio === true,
    maxParticipantes: Number(o.max_participantes ?? 100),
  };
}

const ANO = Number(partes().year);
const EVENTO_PADRAO = {
  nome: `Amigo Secreto ${ANO}`,
  valor: 'R$ 50,00',
  data: '',
  instrucoes: 'Envie no grupo:\nTamanho blusa/camiseta:\nCalça/bermuda:\nCalçado:\nSugestão de presente:',
  modelo: '🎁 *{evento}* 🎄\n\nOlá, {nome}!\n\nVocê tirou: *{amigo}*\n\n💰 Valor do presente: *{valor}*{data_linha}\n\n📝 {instrucoes}\n\n🤫 Guarde segredo! Só você recebeu este resultado.',
  numeroTeste: '',
  // Avisos de descarte. Variáveis: {evento}, {data_sorteio}.
  avisoCancelamento: '⚠️ *{evento}*\n\nO sorteio feito em {data_sorteio} foi *cancelado*. Desconsidere o nome que você recebeu.\n\nSe houver um novo sorteio, você vai receber uma nova mensagem.',
  avisoSubstituicao: '🔄 *Este sorteio substitui o anterior* (feito em {data_sorteio}). Desconsidere o nome que você recebeu antes.',
  avisoGrupoCancelamento: '⚠️ *{evento}*\n\nO sorteio feito em {data_sorteio} foi *cancelado*. Desconsiderem os nomes recebidos.',
  avisoGrupoRefeito: '🔄 *{evento}*\n\nO sorteio feito em {data_sorteio} foi cancelado e um *novo sorteio* acabou de ser feito. Cada um vai receber o novo nome no privado; desconsiderem o anterior.',
};

function carregarConfig() {
  const c = lerJson(ARQ_CONFIG, {});
  return {
    evento: { ...EVENTO_PADRAO, ...(c.evento || {}) },
    participantes: Array.isArray(c.participantes) ? c.participantes : [],
    grupo: c.grupo || null, // { id, nome } de onde os participantes foram importados
  };
}
const salvarConfig = (c) => gravarJson(ARQ_CONFIG, c);

// O sorteio fica num arquivo separado e o painel nunca mostra quem tirou quem.
// ---- Criptografia do resultado ----
// O resultado e as mensagens guardadas para reenvio ficam criptografados (AES-256-GCM).
// A chave fica num arquivo separado, fora dos backups do Home Assistant (backup_exclude),
// e é trocada sempre que um sorteio é descartado. Ler o resultado exige intenção e
// conhecimento técnico; ninguém o vê sem querer abrindo um arquivo ou um backup.
const crypto = require('crypto');
const ARQ_CHAVE = path.join(DADOS, 'chave-sorteio.key');
let chaveCache = null;
function chave() {
  if (chaveCache) return chaveCache;
  try {
    const k = fs.readFileSync(ARQ_CHAVE);
    if (k.length === 32) return (chaveCache = k);
  } catch { /* cria abaixo */ }
  chaveCache = crypto.randomBytes(32);
  fs.writeFileSync(ARQ_CHAVE, chaveCache, { mode: 0o600 });
  return chaveCache;
}
function trocarChave() {
  chaveCache = null;
  try { fs.rmSync(ARQ_CHAVE, { force: true }); } catch { /* ignora */ }
}
function cifrar(texto) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', chave(), iv);
  const dados = Buffer.concat([c.update(String(texto), 'utf8'), c.final()]);
  return `v1:${iv.toString('base64')}:${c.getAuthTag().toString('base64')}:${dados.toString('base64')}`;
}
function decifrar(pacote) {
  const [v, iv, tag, dados] = String(pacote).split(':');
  if (v !== 'v1') throw new Error('formato desconhecido');
  const d = crypto.createDecipheriv('aes-256-gcm', chave(), Buffer.from(iv, 'base64'));
  d.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(dados, 'base64')), d.final()]).toString('utf8');
}

function carregarSorteio() {
  const bruto = lerJson(ARQ_SORTEIO, null);
  if (!bruto) return null;
  if (!bruto.cifrado) { salvarSorteio(bruto); return bruto; } // versão antiga: criptografa agora
  try { return JSON.parse(decifrar(bruto.cifrado)); } catch {
    log('Não consegui abrir o resultado do sorteio (a chave não confere).');
    return null;
  }
}
const salvarSorteio = (s) => gravarJson(ARQ_SORTEIO, { cifrado: cifrar(JSON.stringify(s)) });
function apagarSorteio() {
  try { fs.rmSync(ARQ_SORTEIO, { force: true }); } catch { /* ignora */ }
  trocarChave(); // cópias antigas (inclusive em backups) ficam ilegíveis
}

// Só os dígitos, com o 55 do Brasil quando faltar: "11 98765-4321" → "5511987654321".
function normalizarNumero(numero) {
  let d = String(numero || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.length === 10 || d.length === 11) d = `55${d}`; // DDD + número brasileiro
  return d;
}
const numeroParaJid = (n) => { const d = normalizarNumero(n); return d ? `${d}@s.whatsapp.net` : null; };
// Mesmo número com e sem o 9 extra dos celulares brasileiros.
function mesmoNumero(a, b) {
  const x = normalizarNumero(a); const y = normalizarNumero(b);
  if (!x || !y) return false;
  const sem9 = (d) => (d.startsWith('55') && d.length === 13 && d[4] === '9' ? d.slice(0, 4) + d.slice(5) : d);
  return sem9(x) === sem9(y);
}
function formatarNumero(n) {
  const d = normalizarNumero(n);
  const m = d.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `+55 ${m[1]} ${m[2]}-${m[3]}` : (d ? `+${d}` : '');
}

// Troca {variavel} pelo valor; variáveis desconhecidas ficam como estão.
function aplicarModelo(modelo, vars) {
  return String(modelo || '').replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k] ?? '') : m));
}
function montarMensagem(evento, nome, amigo) {
  return aplicarModelo(evento.modelo, {
    evento: evento.nome,
    nome,
    amigo,
    valor: evento.valor,
    data: evento.data,
    data_linha: evento.data ? `\n📅 Data da troca: *${evento.data}*` : '',
    instrucoes: evento.instrucoes,
  }).trim();
}

// Tempo aproximado do envio, em minutos: pausa média + digitando/apagando (~6 s) por pessoa.
const minutosEstimados = (n, op) => Math.max(1, Math.round((n * ((op.intervalo.min + op.intervalo.max) / 2 + 6)) / 60));
const AVISO_PARTICIPANTES = 50;

// Texto de aviso com as variáveis do evento e do sorteio anterior.
const montarAviso = (modelo, evento, dataSorteio) => aplicarModelo(modelo, { evento: evento.nome, data_sorteio: dataSorteio }).trim();

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const aleatorio = (min, max) => Math.floor(min + Math.random() * (max - min + 1));
const novoId = () => require('crypto').randomBytes(6).toString('hex');

module.exports = {
  DADOS, PASTA_SESSAO_WA, log, agoraBR,
  carregarOpcoes, carregarConfig, salvarConfig, carregarSorteio, salvarSorteio, apagarSorteio, cifrar, decifrar,
  normalizarNumero, numeroParaJid, mesmoNumero, formatarNumero, montarMensagem, montarAviso,
  esperar, aleatorio, novoId, minutosEstimados, AVISO_PARTICIPANTES,
};
