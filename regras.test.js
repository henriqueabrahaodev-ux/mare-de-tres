// Rode com: node regras.test.js
const assert = require('node:assert');
const { TERRAS, idTerra, vizinhos, terrasDe, novoJogo, jogar, visao } = require('./regras.js');

// Jogadas inválidas não mudam nada.
{
  const g = novoJogo(), p = g.vez, antes = JSON.stringify(g), meu = terrasDe(g, p)[0], outro = terrasDe(g, (p + 1) % 3)[0];
  for (const [quem, a] of [[(p + 1) % 3, { k: 'por', t: outro, n: 1 }], [p, { k: 'por', t: outro, n: 1 }], [p, { k: 'por', t: meu, n: 999 }],
    [p, { k: 'por', t: meu, n: 1.5 }], [p, { k: 'por', t: '__proto__', n: 1 }], [p, { k: 'fim' }], [p, { k: 'perolas' }], [p, null], [p, { k: 'atacar', de: meu, para: outro }]])
    assert.equal(jogar(g, quem, a), null);
  assert.equal(JSON.stringify(g), antes);
  assert.equal(visao(g, p).missoes.filter(Boolean).length, 1);
}
// A maré abre e fecha rotas.
const liga = (a, b, mare) => vizinhos(idTerra(a), idTerra(b), mare);
assert(liga('Canadá', 'Ilhas Britânicas', 1) && !liga('Canadá', 'Ilhas Britânicas', 2));
assert(liga('Mediterrâneo', 'Nilo', 2) && !liga('Nilo', 'Mediterrâneo', 1));
assert(liga('Brasil', 'Andes', 1) && liga('Andes', 'Brasil', 2) && !liga('Brasil', 'China', 1));
// Todo território alcança todos os outros, em qualquer maré.
for (const mare of [1, 2]) {
  const visto = new Set([0]);
  for (const a of visto) TERRAS.forEach((_, b) => vizinhos(a, b, mare) && visto.add(b));
  assert.equal(visto.size, TERRAS.length);
}

// Partidas simuladas chegam ao fim sem quebrar o tabuleiro.
let rodadas = [];
for (let s = 0; s < 300; s++) {
  const g = novoJogo(); let passos = 0;
  while (g.venceu === null) {
    assert(++passos < 20000, 'partida não termina');
    const p = g.vez, r = v => v[Math.floor(Math.random() * v.length)];
    const ataques = terrasDe(g, p).flatMap(de => TERRAS.flatMap((_, para) =>
      g.dono[para] !== p && vizinhos(de, para, g.mare) && g.tropas[de] > g.tropas[para] + 1 ? [{ k: 'atacar', de, para, tudo: true }] : []));
    const a = g.ocupar ? { k: 'ocupar', n: g.tropas[g.ocupar.de] - 1 }
      : g.fase === 0 ? (g.perolas[p] >= 3 ? { k: 'perolas' } : { k: 'por', t: r(terrasDe(g, p)), n: g.sobra })
      : g.fase === 1 && ataques.length ? r(ataques) : { k: 'fim' };
    assert(jogar(g, p, a), 'jogada válida recusada: ' + JSON.stringify(a));
    assert(g.tropas.every(n => n >= 1));
  }
  rodadas.push(g.rodada);
}
rodadas.sort((a, b) => a - b);
console.log('ok; rodadas por partida: mediana', rodadas[150], 'máx', rodadas[299]);
