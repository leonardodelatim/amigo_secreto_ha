// Painel do add-on (menu lateral do Home Assistant via Ingress).
// Nenhuma página nem rota mostra quem tirou quem.
const http = require('http');
const util = require('./util');

const PORTA = Number(process.env.PORTA || 8099);
let app = null;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function redeInterna(req) {
  const ip = (req.socket.remoteAddress || '').replace(/^::ffff:/, '');
  return ip === '127.0.0.1' || ip === '::1' || /^172\.30\.3[23]\./.test(ip);
}
function lerCorpo(req) {
  return new Promise((resolve) => {
    let dados = '';
    req.on('data', (c) => { dados += c; if (dados.length > 2e5) req.destroy(); });
    req.on('end', () => resolve(new URLSearchParams(dados)));
  });
}
const base = (req) => (req.headers['x-ingress-path'] || '').replace(/\/$/, '');
function voltar(req, res, msg, pagina = '') {
  res.writeHead(303, { Location: `${base(req)}/${pagina}${msg ? `?msg=${encodeURIComponent(msg)}` : ''}` });
  res.end();
}
function enviar(res, codigo, tipo, corpo) {
  res.writeHead(codigo, { 'Content-Type': tipo, 'Cache-Control': 'no-store' });
  res.end(corpo);
}
const html = (res, corpo) => enviar(res, 200, 'text/html; charset=utf-8', corpo);
const json = (res, obj, codigo = 200) => enviar(res, codigo, 'application/json; charset=utf-8', JSON.stringify(obj));

const CSS = `
:root{--bg:#f5f6f8;--card:#fff;--txt:#1c1f24;--sub:#5f6672;--borda:#e1e4e8;--pri:#c53030;--ok:#2f855a;--aviso:#b7791f;--erro:#c53030}
@media (prefers-color-scheme:dark){:root{--bg:#111418;--card:#1c2026;--txt:#e7e9ec;--sub:#9aa3ad;--borda:#2c323a;--pri:#f07373;--ok:#5cc28c;--aviso:#e0b252;--erro:#f07373}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--txt);font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
main{max-width:720px;margin:0 auto;padding:16px}h1{font-size:22px;margin:4px 0 16px}h2{font-size:16px;margin:0 0 10px}
.card{background:var(--card);border:1px solid var(--borda);border-radius:12px;padding:16px;margin-bottom:14px}
.linha{display:flex;justify-content:space-between;gap:12px;align-items:center;padding:6px 0;border-bottom:1px solid var(--borda)}.linha:last-child{border:0}
.sub{color:var(--sub);font-size:13px}.ok{color:var(--ok)}.aviso{color:var(--aviso)}.erro{color:var(--erro)}.selo{font-size:13px;font-weight:600}
input[type=text],input[type=tel],textarea,select{width:100%;padding:10px;border:1px solid var(--borda);border-radius:8px;background:var(--bg);color:var(--txt);font:inherit;margin:4px 0 10px}
textarea{min-height:110px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px}
button,.btn{display:inline-block;border:0;border-radius:8px;padding:10px 14px;font-size:14px;font-weight:600;cursor:pointer;background:var(--pri);color:#fff;text-decoration:none}
button[disabled]{opacity:.45;cursor:not-allowed}
.sec{background:transparent;color:var(--pri);border:1px solid var(--borda)}.perigo{background:transparent;color:var(--erro);border:1px solid var(--borda)}
.acoes{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}form.inline{display:inline}
.msg{background:var(--card);border-left:4px solid var(--pri);padding:10px 14px;border-radius:8px;margin-bottom:14px}
.qr{background:#fff;padding:12px;border-radius:12px;width:260px;max-width:100%;margin:8px auto;display:block}
.previa{white-space:pre-wrap;background:var(--bg);border:1px solid var(--borda);border-radius:8px;padding:10px;font-size:14px}
ol{padding-left:20px;margin:6px 0}.nome input{margin:0}
label.item{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--borda);cursor:pointer}label.item:last-of-type{border-bottom:0}
label.item input{margin-top:4px;flex:none}label.item>span{flex:1}
details form button{margin-top:10px}
`;

function pagina(req, titulo, corpo, { atualizar = false } = {}) {
  const msg = new URL(req.url, 'http://x').searchParams.get('msg');
  const script = atualizar ? `<script>
let a=null;setInterval(async()=>{try{const s=await (await fetch('api/status')).json();
const b=[s.whatsapp.conectado,s.enviando,s.sorteio&&s.sorteio.ok,s.sorteio&&s.sorteio.falhas].join('|');
if(a===null)a=b;else if(a!==b&&!document.querySelector('input:focus,textarea:focus'))location.reload();
const q=document.getElementById('qr');if(q)q.src='qr.svg?t='+Date.now();}catch(e){}},4000);</script>` : '';
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<base href="${esc(base(req))}/"><title>${esc(titulo)}</title><style>${CSS}</style></head>
<body><main>${msg ? `<div class="msg">${esc(msg)}</div>` : ''}${corpo}</main>${script}</body></html>`;
}
const selo = (ok, txtOk, txtNao, classe = 'aviso') => `<span class="selo ${ok ? 'ok' : classe}">● ${ok ? txtOk : txtNao}</span>`;

// ---------- seções ----------
function secaoWhatsApp() {
  const s = app.wa.status;
  if (s.conectado) {
    return `<div class="card"><h2>1. WhatsApp ${selo(true, 'conectado', '')}</h2>
<div class="linha"><span>Número que envia</span><span>${esc(util.formatarNumero(s.numero))}</span></div>
<p class="sub">Este número é o do organizador: ele envia os resultados. Se estiver na lista de participantes, também entra no sorteio e recebe o próprio resultado na conversa consigo mesmo.${app.opcoes.apagarDoMeuWhatsApp ? ' Os resultados dos outros são apagados só do seu WhatsApp depois de enviados, para você também não saber quem tirou quem.' : ''}</p></div>`;
  }
  const qr = s.qrSvg
    ? `<img id="qr" class="qr" src="qr.svg" alt="QR Code do WhatsApp">
<ol><li>No celular de quem organiza, abra o <b>WhatsApp</b>.</li><li>Toque em <b>⋮ ▸ Aparelhos conectados ▸ Conectar um aparelho</b>.</li><li>Aponte a câmera para este QR Code.</li></ol>`
    : '<p class="sub">Gerando QR Code...</p>';
  return `<div class="card"><h2>1. WhatsApp ${selo(false, '', 'conectar')}</h2>${s.erro ? `<p class="erro">${esc(s.erro)}</p>` : ''}${qr}</div>`;
}

function secaoParticipantes() {
  const cfg = app.config();
  const validos = app.participantesValidos();
  const lista = validos.map((p) => `<div class="linha"><span>${esc(p.nome)}</span><span class="sub">${esc(util.formatarNumero(p.numero))}${app.ehOrganizador(p.numero) ? ' · organizador' : ''}</span></div>`).join('');
  return `<div class="card"><h2>2. Participantes ${selo(validos.length >= 3, `${validos.length} pessoas`, validos.length ? `${validos.length} — mínimo de 3` : 'nenhum ainda')}</h2>
${cfg.grupo ? `<p class="sub">Importados do grupo <b>${esc(cfg.grupo.nome)}</b>.</p>` : ''}${lista}
${app.wa.status.conectado && !cfg.participantes.some((p) => app.ehOrganizador(p.numero)) ? `<form method="post" action="participantes/organizador" style="margin-top:10px"><label>Você também vai participar? Seu nome:</label>
<input type="text" name="nome" placeholder="Seu nome" required><button class="sec">Incluir meu número (${esc(util.formatarNumero(app.wa.status.numero))})</button></form>` : ''}
<div class="acoes"><a class="btn sec" href="participantes">Gerenciar participantes</a></div></div>`;
}

function secaoEvento() {
  const e = app.config().evento;
  const previa = util.montarMensagem(e, 'Maria', 'João');
  return `<div class="card"><h2>3. Mensagem</h2>
<form method="post" action="evento">
<label>Nome do amigo secreto</label><input type="text" name="nome" value="${esc(e.nome)}" required>
<label>Valor do presente</label><input type="text" name="valor" value="${esc(e.valor)}">
<label>Data da troca <span class="sub">(opcional)</span></label><input type="text" name="data" value="${esc(e.data)}" placeholder="24/12 às 20h">
<label>Instruções para os participantes</label><textarea name="instrucoes">${esc(e.instrucoes)}</textarea>
<details><summary>Modelo da mensagem (avançado)</summary>
<p class="sub">Variáveis: {nome} quem recebe · {amigo} quem foi tirado · {evento} · {valor} · {data} · {data_linha} · {instrucoes}</p>
<textarea name="modelo" style="min-height:170px">${esc(e.modelo)}</textarea>
<p class="sub" style="margin-top:12px">Avisos usados ao descartar um sorteio. Variáveis: {evento} · {data_sorteio}</p>
<label>Aviso de cancelamento (para cada pessoa)</label><textarea name="avisoCancelamento">${esc(e.avisoCancelamento)}</textarea>
<label>Aviso no topo da nova mensagem (sorteio refeito)</label><textarea name="avisoSubstituicao" style="min-height:70px">${esc(e.avisoSubstituicao)}</textarea>
<label>Aviso no grupo: sorteio cancelado</label><textarea name="avisoGrupoCancelamento" style="min-height:70px">${esc(e.avisoGrupoCancelamento)}</textarea>
<label>Aviso no grupo: sorteio refeito</label><textarea name="avisoGrupoRefeito" style="min-height:70px">${esc(e.avisoGrupoRefeito)}</textarea></details>
<div class="acoes"><button>Salvar mensagem</button></div></form>
<h2 style="margin-top:16px">Prévia</h2><div class="previa">${esc(previa)}</div></div>`;
}

function secaoTeste() {
  const e = app.config().evento;
  const pode = app.wa.status.conectado && !app.enviando;
  return `<div class="card"><h2>4. Teste</h2><p class="sub">Manda a mensagem para um número, sem sortear nada.</p>
<form method="post" action="acao/teste"><label>Número para o teste, com DDD</label>
<input type="tel" name="numero" value="${esc(e.numeroTeste ? util.formatarNumero(e.numeroTeste) : '')}" placeholder="11 98765-4321" required>
<button ${pode ? '' : 'disabled'}>Enviar teste</button></form></div>`;
}

function secaoSorteio() {
  const s = app.sorteio();
  const validos = app.participantesValidos();
  const pronto = app.wa.status.conectado && validos.length >= 3 && !app.enviando;
  if (!s) {
    const op = app.opcoes;
    const acimaDoLimite = validos.length > op.maxParticipantes;
    const min = util.minutosEstimados(validos.length, op);
    const aviso = acimaDoLimite
      ? `<p class="erro">São ${validos.length} participantes e o limite configurado é ${op.maxParticipantes}. Muitas mensagens seguidas podem levar o WhatsApp a bloquear o número; veja a documentação antes de aumentar o limite.</p>`
      : validos.length >= util.AVISO_PARTICIPANTES
        ? `<p class="aviso">Com ${validos.length} pessoas, prefira pausas maiores entre os envios (aba Configuração) para o WhatsApp não tratar como envio em massa.</p>` : '';
    return `<div class="card"><h2>5. Sorteio</h2>
<p>Cada pessoa recebe no WhatsApp <b>só quem ela tirou</b>. Ninguém tira a si mesmo, e o resultado <b>não aparece neste painel</b>.</p>${aviso}
<form method="post" action="acao/sortear" onsubmit="return confirm('Sortear entre ${validos.length} pessoas e enviar o resultado para cada uma agora? O envio leva cerca de ${min} min.')">
<button ${pronto && !acimaDoLimite ? '' : 'disabled'}>🎲 Sortear e enviar</button></form>
${validos.length >= 3 ? `<p class="sub">Envio estimado: cerca de ${min} min para ${validos.length} pessoas, uma de cada vez.</p>` : ''}
${!pronto && !app.enviando ? '<p class="sub">Conecte o WhatsApp e cadastre pelo menos 3 participantes.</p>' : ''}</div>`;
  }
  const cfgGrupo = app.config().grupo;
  const ids = Object.keys(s.envios);
  const ok = ids.filter((id) => s.envios[id].estado === 'ok').length;
  const falhas = ids.filter((id) => s.envios[id].estado === 'falha');
  const linhas = ids.map((id) => {
    const e = s.envios[id];
    const semEntrega = e.estado === 'ok' && e.entrega === 'enviado' && e.enviadoEm && Date.now() - e.enviadoEm > 3 * 60000;
    const estado = e.estado === 'ok'
      ? (e.entrega === 'lido' ? `<span class="ok" title="${esc(e.entregaQuando || '')}">✔✔ lido</span>`
        : e.entrega === 'entregue' ? `<span class="ok" title="${esc(e.entregaQuando || '')}">✔✔ entregue</span>`
          : semEntrega ? `<span class="aviso" title="O WhatsApp aceitou a mensagem, mas o celular da pessoa ainda não confirmou o recebimento">✔ enviado, ainda não chegou</span>`
            : `<span class="ok">✔ enviado ${esc(e.quando)}</span>`)
      : e.estado === 'falha' ? `<span class="erro">✘ ${esc(e.erro || 'falhou')}</span>` : '<span class="sub">⏳ aguardando</span>';
    return `<div class="linha"><span>${esc(s.pessoas[id].nome)}</span><span>${estado}
${s.pares[id] ? `<form class="inline" method="post" action="acao/reenviar-para" onsubmit="return confirm('Reenviar o resultado de ${esc(s.pessoas[id].nome)} para ela mesma?')"><input type="hidden" name="id" value="${esc(id)}"><button class="sec" style="padding:4px 8px;margin-left:6px" ${app.enviando ? 'disabled' : ''}>Reenviar</button></form>` : ''}</span></div>`;
  }).join('');
  const andamento = app.enviando ? `<p class="aviso selo">● enviando... ${app.progresso.feitos} de ${app.progresso.total}</p>` : '';
  return `<div class="card"><h2>5. Sorteio ${selo(ok === ids.length, 'todos receberam', `${ok} de ${ids.length} enviados`, falhas.length ? 'erro' : 'aviso')}</h2>
${ids.some((i) => s.envios[i].entrega === 'enviado' && s.envios[i].enviadoEm && Date.now() - s.envios[i].enviadoEm > 3 * 60000) ? '<p class="aviso">Há mensagens que o WhatsApp aceitou, mas que ainda não chegaram no celular da pessoa (celular desligado, sem internet ou com a sessão de criptografia desatualizada). Peça para a pessoa abrir o WhatsApp; se não chegar, use <b>Reenviar</b>, que renova a sessão antes de enviar.</p>' : ''}
${app.opcoes.apagarDoMeuWhatsApp && ok > 0 ? '<p class="sub">Os resultados enviados foram apagados do seu WhatsApp (o pedido é repetido depois de alguns segundos). Se alguma conversa ainda mostrar um resultado, apague a mensagem à mão, sem abrir.</p>' : ''}
<p class="sub">Sorteio feito em ${esc(s.quando)}. ${app.opcoes.esquecerResultado ? 'Depois que cada pessoa recebe, o add-on esquece quem ela tirou (não é possível reenviar).' : 'O resultado fica guardado só para reenvios e não é mostrado aqui.'}</p>${andamento}${linhas}
<div class="acoes">
${falhas.length ? `<form class="inline" method="post" action="acao/reenviar-falhas"><button ${app.enviando ? 'disabled' : ''}>Reenviar para quem falhou (${falhas.length})</button></form>` : ''}
</div>
<details style="margin-top:12px"><summary class="erro" style="cursor:pointer">Descartar este sorteio</summary>
<form method="post" action="acao/descartar" onsubmit="return confirm('Descartar este sorteio? Isso não pode ser desfeito.')" style="margin-top:8px">
<label class="item"><input type="radio" name="modo" value="avisar" checked><span><b>Descartar e avisar</b><br><span class="sub">Cada pessoa que recebeu o resultado ganha uma mensagem dizendo que o sorteio foi cancelado. Use quando ainda não vai sortear de novo (por exemplo, para corrigir a lista com calma).</span></span></label>
<label class="item"><input type="radio" name="modo" value="refazer"><span><b>Descartar e sortear de novo</b><br><span class="sub">Faz um novo sorteio com a lista atual. Cada pessoa recebe <b>uma só mensagem</b>: o novo nome, com o aviso de que substitui o anterior no topo. Quem entrou agora recebe a mensagem normal.</span></span></label>
<label class="item"><input type="radio" name="modo" value="silencioso"><span><b>Descartar sem avisar</b><br><span class="sub">Só apaga o resultado. Você avisa as pessoas por conta própria.</span></span></label>
${cfgGrupo ? `<label class="item"><input type="checkbox" name="avisar_grupo" value="1"><span>Também avisar no grupo <b>${esc(cfgGrupo.nome)}</b> (uma mensagem só, no grupo)</span></label>` : ''}
<button class="perigo" ${app.enviando ? 'disabled' : ''}>Descartar</button></form></details>
</div>`;
}

function painel(req) {
  return pagina(req, 'Amigo Secreto', `<h1>🎁 Amigo Secreto</h1>${secaoWhatsApp()}${secaoParticipantes()}${secaoEvento()}${secaoTeste()}${secaoSorteio()}
${app.wa.status.conectado ? `<div class="card"><h2>Conta</h2><form method="post" action="whatsapp/sair" onsubmit="return confirm('Desconectar o WhatsApp deste add-on?')"><button class="perigo">Desconectar WhatsApp</button></form></div>` : ''}`, { atualizar: true });
}

async function paginaParticipantes(req) {
  const cfg = app.config();
  let grupos = '<p class="aviso">Conecte o WhatsApp para importar de um grupo.</p>';
  if (app.wa.status.conectado) {
    try {
      const lista = await app.wa.listarGrupos();
      grupos = lista.length ? `<form method="post" action="participantes/importar"><select name="grupo" required>
${lista.map((g) => `<option value="${esc(g.id)}" ${cfg.grupo?.id === g.id ? 'selected' : ''}>${esc(g.nome)} (${g.total})</option>`).join('')}</select>
<button>Importar participantes</button><p class="sub">Entram só pessoas que ainda não estão na lista. Se o organizador não for participar, remova-o da lista depois.</p></form>`
        : '<p class="sub">Este WhatsApp não está em nenhum grupo.</p>';
    } catch (err) { grupos = `<p class="erro">Não consegui listar os grupos: ${esc(err.message)}</p>`; }
  }
  const linhas = cfg.participantes.map((p) => `<div class="linha"><span class="nome" style="flex:1"><input type="text" name="nome_${esc(p.id)}" value="${esc(p.nome)}" form="nomes"></span>
<span class="sub">${esc(util.formatarNumero(p.numero))}${app.ehOrganizador(p.numero) ? ' · organizador' : ''}</span>
<form class="inline" method="post" action="participantes/remover"><input type="hidden" name="id" value="${esc(p.id)}"><button class="perigo" style="padding:4px 8px">✕</button></form></div>`).join('');
  return pagina(req, 'Participantes', `<h1>Participantes</h1>
<div class="card"><h2>Importar de um grupo do WhatsApp</h2>${grupos}</div>
<div class="card"><h2>Lista (${cfg.participantes.length})</h2>
${linhas || '<p class="sub">Ninguém ainda.</p>'}
${linhas ? `<form id="nomes" method="post" action="participantes/nomes"></form><div class="acoes"><button form="nomes">Salvar nomes</button>
<form class="inline" method="post" action="participantes/limpar" onsubmit="return confirm('Tirar todos da lista?')"><button class="perigo">Limpar lista</button></form></div>` : ''}</div>
<div class="card"><h2>Adicionar pessoa</h2><form method="post" action="participantes/adicionar">
<label>Nome</label><input type="text" name="nome" required><label>Número com DDD</label><input type="tel" name="numero" placeholder="11 98765-4321" required>
<button>Adicionar</button></form></div>
<a class="btn sec" href="./">Voltar</a>`);
}

// ---------- rotas ----------
async function rotear(req, res) {
  const { pathname } = new URL(req.url, 'http://x');
  const rota = `${req.method} ${pathname.replace(/\/+$/, '') || '/'}`;
  const corpo = req.method === 'POST' ? await lerCorpo(req) : null;
  const tentar = async (fn, pagina = '') => {
    try { return voltar(req, res, await fn(), pagina); } catch (err) { return voltar(req, res, err.message, pagina); }
  };

  switch (rota) {
    case 'GET /': return html(res, painel(req));
    case 'GET /participantes': return html(res, await paginaParticipantes(req));
    case 'GET /qr.svg': return app.wa.status.qrSvg ? enviar(res, 200, 'image/svg+xml', app.wa.status.qrSvg) : enviar(res, 404, 'text/plain', '');
    case 'GET /api/status': {
      const s = app.sorteio();
      const env = s ? Object.values(s.envios) : [];
      return json(res, {
        whatsapp: { conectado: app.wa.status.conectado, numero: app.wa.status.numero },
        participantes: app.participantesValidos().length,
        enviando: app.enviando,
        sorteio: s ? { quando: s.quando, total: env.length, ok: env.filter((e) => e.estado === 'ok').length, falhas: env.filter((e) => e.estado === 'falha').length } : null,
      });
    }

    case 'POST /whatsapp/sair':
      await app.wa.sair();
      return voltar(req, res, 'WhatsApp desconectado. Um novo QR Code vai aparecer.');
    case 'POST /evento':
      app.salvarEvento({
        nome: (corpo.get('nome') || '').trim(), valor: (corpo.get('valor') || '').trim(), data: (corpo.get('data') || '').trim(),
        instrucoes: (corpo.get('instrucoes') || '').replace(/\r/g, '').trim(),
        ...Object.fromEntries(['modelo', 'avisoCancelamento', 'avisoSubstituicao', 'avisoGrupoCancelamento', 'avisoGrupoRefeito']
          .filter((k) => corpo.has(k) && corpo.get(k).trim()).map((k) => [k, corpo.get(k).replace(/\r/g, '').trim()])),
      });
      return voltar(req, res, 'Mensagem salva.');

    case 'POST /participantes/importar':
      return tentar(async () => {
        const r = await app.importarGrupo(corpo.get('grupo'));
        return `Grupo ${r.grupo}: ${r.novos} pessoa(s) adicionada(s)${r.jaEstavam ? `, ${r.jaEstavam} já estavam na lista` : ''}${r.semTelefone ? `, ${r.semTelefone} sem telefone visível (adicione à mão)` : ''}. Confira os nomes.`;
      }, 'participantes');
    case 'POST /participantes/adicionar':
      return tentar(() => { app.adicionarParticipante(corpo.get('nome') || '', corpo.get('numero') || ''); return 'Pessoa adicionada.'; }, 'participantes');
    case 'POST /participantes/organizador':
      return tentar(() => { app.adicionarParticipante(corpo.get('nome') || '', app.wa.status.numero || ''); return 'Você foi incluído no sorteio.'; });
    case 'POST /participantes/nomes': {
      const nomes = {};
      for (const [k, v] of corpo.entries()) if (k.startsWith('nome_')) nomes[k.slice(5)] = v;
      app.renomearParticipantes(nomes);
      return voltar(req, res, 'Nomes salvos.', 'participantes');
    }
    case 'POST /participantes/remover':
      app.removerParticipante(corpo.get('id'));
      return voltar(req, res, 'Removido.', 'participantes');
    case 'POST /participantes/limpar':
      app.limparParticipantes();
      return voltar(req, res, 'Lista limpa.', 'participantes');

    case 'POST /acao/teste':
      return tentar(async () => { await app.teste(corpo.get('numero') || ''); return 'Teste enviado. Confira o WhatsApp do número informado.'; });
    case 'POST /acao/sortear':
      return tentar(async () => `Sorteio feito entre ${await app.sortearEEnviar()} pessoas. Enviando os resultados, um por vez...`);
    case 'POST /acao/reenviar-falhas':
      return tentar(() => `Reenviando para ${app.reenviarFalhas()} pessoa(s)...`);
    case 'POST /acao/reenviar-para':
      return tentar(() => `Reenviando o resultado de ${app.reenviarPara(corpo.get('id'))}...`);
    case 'POST /acao/descartar':
      return tentar(() => app.descartarSorteio({ modo: corpo.get('modo') || 'avisar', avisarGrupo: corpo.get('avisar_grupo') === '1' }));

    default:
      return enviar(res, 404, 'text/plain; charset=utf-8', 'Página não encontrada');
  }
}

function iniciar(aplicacao) {
  app = aplicacao;
  http.createServer(async (req, res) => {
    if (!redeInterna(req)) return enviar(res, 403, 'text/plain', 'Acesso negado');
    try { await rotear(req, res); } catch (err) {
      util.log('Erro no painel:', err.message);
      if (!res.headersSent) enviar(res, 500, 'text/plain; charset=utf-8', `Erro: ${err.message}`);
    }
  }).listen(PORTA, '0.0.0.0', () => util.log(`Painel pronto na porta ${PORTA}.`));
}

module.exports = { iniciar };
