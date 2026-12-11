// Orquestra tudo: painel, WhatsApp, participantes, sorteio e envio dos resultados.
const util = require('./util');
const wa = require('./whatsapp');
const web = require('./web');
const { sortear, valido } = require('./sorteio');

const { log } = util;
const opcoes = util.carregarOpcoes();
let enviando = false;
let progresso = { feitos: 0, total: 0 };

// Quem está conectado no WhatsApp do add-on é o organizador: envia os resultados e pode participar.
const ehOrganizador = (numero) => Boolean(wa.status.numero) && util.mesmoNumero(numero, wa.status.numero);

function participantesValidos(cfg = util.carregarConfig()) {
  return cfg.participantes;
}

// Confirmações de entrega: atualiza no sorteio o estado da mensagem de cada pessoa.
const ORDEM_ENTREGA = { enviado: 1, entregue: 2, lido: 3 };
wa.quandoMudarEntrega((msgId, estado) => {
  const s = util.carregarSorteio();
  if (!s) return;
  const id = Object.keys(s.envios).find((k) => s.envios[k].msgId === msgId);
  if (!id) return;
  const atual = s.envios[id].entrega;
  if ((ORDEM_ENTREGA[estado] || 0) <= (ORDEM_ENTREGA[atual] || 0)) return;
  s.envios[id].entrega = estado;
  s.envios[id].entregaQuando = util.agoraBR();
  util.salvarSorteio(s);
});

async function enviarResultados(ids, { renovarSessao = false } = {}) {
  const s = util.carregarSorteio();
  if (!s) throw new Error('Ainda não há sorteio.');
  const cfg = util.carregarConfig();
  const fila = ids.filter((id) => s.pares[id]);
  enviando = true;
  progresso = { feitos: 0, total: fila.length };
  log(`Enviando ${fila.length} resultado(s)...`);
  try {
    for (let i = 0; i < fila.length; i++) {
      const id = fila[i];
      const quem = s.pessoas[id];
      const amigo = s.pessoas[s.pares[id]];
      if (!amigo) continue;
      let texto = util.montarMensagem(cfg.evento, quem.nome, amigo.nome);
      // Quem tinha recebido um resultado no sorteio descartado ganha o aviso no topo da mesma mensagem.
      if (s.substitui?.dataAnterior && s.substitui.ids?.includes(id)) {
        texto = `${util.montarAviso(cfg.evento.avisoSubstituicao, cfg.evento, s.substitui.dataAnterior)}\n\n${texto}`;
      }
      let erro = null;
      for (let tentativa = 1; tentativa <= 2; tentativa++) {
        try {
          // O resultado do próprio organizador chega na conversa dele consigo mesmo e não é apagado.
          const r = await wa.enviarTexto(quem.numero, texto, {
            apagarParaMim: opcoes.apagarDoMeuWhatsApp && !ehOrganizador(quem.numero),
            renovarSessao: renovarSessao || tentativa > 1,
          });
          s.envios[id] = { estado: 'ok', quando: util.agoraBR(), apagada: r.apagada, msgId: r.id, entrega: 'enviado', enviadoEm: Date.now() };
          // Opção de privacidade: depois que a pessoa recebeu, o add-on esquece quem ela tirou.
          if (opcoes.esquecerResultado) delete s.pares[id];
          erro = null;
          break;
        } catch (err) {
          erro = err;
          if (tentativa === 1) await util.esperar(util.aleatorio(8000, 15000));
        }
      }
      if (erro) s.envios[id] = { estado: 'falha', quando: util.agoraBR(), erro: erro.message };
      log(`  ${erro ? '✘' : '✔'} ${quem.nome}${erro ? `: ${erro.message}` : ''}`);
      // Guarda as confirmações que chegaram enquanto esta mensagem era enviada.
      const atual = util.carregarSorteio();
      for (const k of Object.keys(atual?.envios || {})) {
        if (k !== id && atual.envios[k].entrega && s.envios[k]?.msgId === atual.envios[k].msgId) s.envios[k] = atual.envios[k];
      }
      util.salvarSorteio(s);
      progresso.feitos = i + 1;
      if (i < fila.length - 1) await util.esperar(util.aleatorio(opcoes.intervalo.min, opcoes.intervalo.max) * 1000);
    }
  } finally {
    enviando = false;
  }
  const falhas = Object.values(s.envios).filter((e) => e.estado === 'falha').length;
  log(`Envio concluído${falhas ? ` com ${falhas} falha(s)` : ''}.`);
}

// Aviso de cancelamento, um por vez, com as mesmas pausas do envio (não é apagado do seu WhatsApp).
async function enviarAvisos(pessoas, texto) {
  enviando = true;
  progresso = { feitos: 0, total: pessoas.length };
  try {
    for (let i = 0; i < pessoas.length; i++) {
      try { await wa.enviarTexto(pessoas[i].numero, texto); log(`  ✔ aviso para ${pessoas[i].nome}`); } catch (err) { log(`  ✘ aviso para ${pessoas[i].nome}: ${err.message}`); }
      progresso.feitos = i + 1;
      if (i < pessoas.length - 1) await util.esperar(util.aleatorio(opcoes.intervalo.min, opcoes.intervalo.max) * 1000);
    }
  } finally { enviando = false; }
}

function emSegundoPlano(promessa) {
  promessa.catch((err) => { enviando = false; log('Erro no envio:', err.message); });
}

const app = {
  wa,
  opcoes,
  get enviando() { return enviando; },
  get progresso() { return progresso; },
  config: () => util.carregarConfig(),
  sorteio: () => util.carregarSorteio(),
  ehOrganizador,
  participantesValidos: () => participantesValidos(),

  salvarEvento(campos) {
    const cfg = util.carregarConfig();
    cfg.evento = { ...cfg.evento, ...campos };
    util.salvarConfig(cfg);
  },

  adicionarParticipante(nome, numero) {
    const n = util.normalizarNumero(numero);
    if (!nome.trim() || n.length < 12) throw new Error('Preencha o nome e o número com DDD.');
    const cfg = util.carregarConfig();
    if (cfg.participantes.some((p) => util.mesmoNumero(p.numero, n))) throw new Error('Esse número já está na lista.');
    cfg.participantes.push({ id: util.novoId(), nome: nome.trim(), numero: n });
    util.salvarConfig(cfg);
  },
  renomearParticipantes(nomesPorId) {
    const cfg = util.carregarConfig();
    for (const p of cfg.participantes) if (nomesPorId[p.id]?.trim()) p.nome = nomesPorId[p.id].trim();
    util.salvarConfig(cfg);
  },
  removerParticipante(id) {
    const cfg = util.carregarConfig();
    cfg.participantes = cfg.participantes.filter((p) => p.id !== id);
    util.salvarConfig(cfg);
  },
  limparParticipantes() {
    const cfg = util.carregarConfig();
    cfg.participantes = [];
    util.salvarConfig(cfg);
  },

  // Junta à lista as pessoas do grupo que ainda não estão nela (o organizador entra também).
  async importarGrupo(grupoId) {
    const g = await wa.participantesDoGrupo(grupoId);
    const cfg = util.carregarConfig();
    let novos = 0; let jaEstavam = 0; const organizador = 0;
    for (const p of g.participantes) {
      if (cfg.participantes.some((x) => util.mesmoNumero(x.numero, p.numero))) { jaEstavam++; continue; }
      cfg.participantes.push({ id: util.novoId(), nome: p.nome || (ehOrganizador(p.numero) ? 'Eu (organizador)' : util.formatarNumero(p.numero)), numero: util.normalizarNumero(p.numero) });
      novos++;
    }
    cfg.grupo = { id: grupoId, nome: g.nome };
    util.salvarConfig(cfg);
    return { grupo: g.nome, novos, jaEstavam, organizador, semTelefone: g.semTelefone };
  },

  async teste(numero) {
    if (!wa.status.conectado) throw new Error('Conecte o WhatsApp primeiro.');
    const n = util.normalizarNumero(numero);
    if (n.length < 12) throw new Error('Informe o número para o teste, com DDD.');
    const cfg = util.carregarConfig();
    if (cfg.evento.numeroTeste !== n) app.salvarEvento({ numeroTeste: n });
    const texto = `🧪 *TESTE* (nenhum sorteio foi feito)\n\n${util.montarMensagem(cfg.evento, 'Fulano', '(o nome sorteado aparece aqui)')}`;
    await wa.enviarTexto(n, texto);
    log(`Teste enviado para ${util.formatarNumero(n)}.`);
  },

  // Sorteia e envia. O resultado fica só no arquivo do sorteio e nas mensagens de cada pessoa.
  async sortearEEnviar(substitui = null) {
    if (enviando) throw new Error('Já há um envio em andamento.');
    if (!wa.status.conectado) throw new Error('Conecte o WhatsApp primeiro.');
    const pessoas = participantesValidos();
    if (pessoas.length > opcoes.maxParticipantes) {
      throw new Error(`São ${pessoas.length} participantes e o limite configurado é ${opcoes.maxParticipantes}. Veja a documentação antes de aumentar: muitas mensagens seguidas podem levar o WhatsApp a bloquear o número.`);
    }
    const pares = sortear(pessoas.map((p) => p.id));
    if (!valido(pessoas.map((p) => p.id), pares)) throw new Error('Falha na conferência do sorteio. Tente de novo.');
    const s = {
      id: util.novoId(),
      quando: util.agoraBR(),
      pessoas: Object.fromEntries(pessoas.map((p) => [p.id, { nome: p.nome, numero: p.numero }])),
      pares,
      envios: Object.fromEntries(pessoas.map((p) => [p.id, { estado: 'pendente' }])),
      // Sorteio refeito: quem tinha recebido o anterior (pelo número) ganha o aviso de substituição.
      substitui: substitui
        ? { dataAnterior: substitui.data, ids: pessoas.filter((p) => substitui.numeros.some((n) => util.mesmoNumero(n, p.numero))).map((p) => p.id) }
        : null,
    };
    util.salvarSorteio(s);
    log(`Sorteio feito com ${pessoas.length} pessoas (conferido: ninguém tirou a si mesmo).`);
    emSegundoPlano(enviarResultados(Object.keys(pares)));
    return pessoas.length;
  },

  reenviarFalhas() {
    const s = util.carregarSorteio();
    if (!s) throw new Error('Ainda não há sorteio.');
    if (enviando) throw new Error('Já há um envio em andamento.');
    const ids = Object.keys(s.envios).filter((id) => s.envios[id].estado !== 'ok' && s.pares[id]);
    if (!ids.length) throw new Error('Todos já receberam.');
    emSegundoPlano(enviarResultados(ids, { renovarSessao: true }));
    return ids.length;
  },
  reenviarPara(id) {
    const s = util.carregarSorteio();
    if (!s?.pares[id]) throw new Error('O resultado dessa pessoa não está mais guardado (opção "esquecer o resultado após o envio").');
    if (enviando) throw new Error('Já há um envio em andamento.');
    emSegundoPlano(enviarResultados([id], { renovarSessao: true }));
    return s.pessoas[id].nome;
  },
  // modo: 'avisar' (cancela e avisa quem recebeu) | 'refazer' (cancela e sorteia de novo,
  // com o aviso no topo da nova mensagem) | 'silencioso' (só apaga). avisarGrupo: também manda
  // um aviso único no grupo de onde os participantes foram importados.
  async descartarSorteio({ modo = 'avisar', avisarGrupo = false } = {}) {
    if (enviando) throw new Error('Espere o envio terminar.');
    const s = util.carregarSorteio();
    if (!s) throw new Error('Não há sorteio para descartar.');
    const cfg = util.carregarConfig();
    const receberam = Object.keys(s.envios).filter((id) => s.envios[id].estado === 'ok').map((id) => s.pessoas[id]).filter(Boolean);
    const dataAnterior = s.quando.split(' ')[0];
    if (modo !== 'silencioso' && !wa.status.conectado) throw new Error('Conecte o WhatsApp para avisar os participantes.');
    if (modo === 'refazer' && participantesValidos().length < 3) throw new Error('São necessárias pelo menos 3 pessoas para sortear de novo.');
    util.apagarSorteio();
    log(`Sorteio de ${s.quando} descartado pelo organizador (modo: ${modo}${avisarGrupo ? ', com aviso no grupo' : ''}).`);

    const grupo = avisarGrupo && cfg.grupo?.id ? cfg.grupo : null;
    if (grupo) {
      const modelo = modo === 'refazer' ? cfg.evento.avisoGrupoRefeito : cfg.evento.avisoGrupoCancelamento;
      try { await wa.enviarParaGrupo(grupo.id, util.montarAviso(modelo, cfg.evento, dataAnterior)); log(`  ✔ aviso no grupo ${grupo.nome}`); } catch (err) { log(`  ✘ aviso no grupo: ${err.message}`); }
    }
    if (modo === 'refazer') {
      const total = await app.sortearEEnviar({ data: dataAnterior, numeros: receberam.map((p) => p.numero) });
      return `Sorteio descartado e refeito entre ${total} pessoas. Quem recebeu o anterior vai ver o aviso de substituição no topo da nova mensagem.`;
    }
    if (modo === 'avisar') {
      emSegundoPlano(enviarAvisos(receberam, util.montarAviso(cfg.evento.avisoCancelamento, cfg.evento, dataAnterior)));
      return `Sorteio descartado. Avisando ${receberam.length} pessoa(s) que receberam o resultado${grupo ? ' (e o grupo)' : ''}...`;
    }
    return 'Sorteio descartado sem aviso.';
  },
};

web.iniciar(app);
wa.iniciar().catch((err) => log('Erro ao iniciar o WhatsApp:', err.message));
log('Amigo Secreto iniciado.');

for (const sinal of ['SIGTERM', 'SIGINT']) {
  process.on(sinal, () => { wa.encerrar(); process.exit(0); });
}
