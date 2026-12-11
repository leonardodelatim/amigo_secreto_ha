// O sorteio em si: cada pessoa tira outra, ninguém tira a si mesmo.
const crypto = require('crypto');

// Embaralhamento de Fisher-Yates com números aleatórios criptográficos.
function embaralhar(lista) {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ids: lista de participantes. proibido(a, b): true se "a" não pode tirar "b" (além de si mesmo).
// Devolve { [quemTira]: quemFoiTirado }. Sorteia até achar uma combinação válida
// (sem restrições extras, cerca de 37% das tentativas já servem).
function sortear(ids, proibido = () => false) {
  if (ids.length < 3) throw new Error('São necessárias pelo menos 3 pessoas para o sorteio.');
  if (new Set(ids).size !== ids.length) throw new Error('Há participantes repetidos.');
  for (let tentativa = 0; tentativa < 20000; tentativa++) {
    const tirados = embaralhar(ids);
    if (ids.every((quem, i) => tirados[i] !== quem && !proibido(quem, tirados[i]))) {
      return Object.fromEntries(ids.map((quem, i) => [quem, tirados[i]]));
    }
  }
  throw new Error('Não encontrei um sorteio que respeite todas as regras. Revise as restrições.');
}

// Confere um resultado: todo mundo tira alguém, todo mundo é tirado uma vez, ninguém tira a si mesmo.
function valido(ids, pares, proibido = () => false) {
  const tirados = ids.map((i) => pares[i]);
  return ids.length === Object.keys(pares).length
    && new Set(tirados).size === ids.length
    && tirados.every((t) => ids.includes(t))
    && ids.every((i) => pares[i] !== i && !proibido(i, pares[i]));
}

module.exports = { sortear, valido };
