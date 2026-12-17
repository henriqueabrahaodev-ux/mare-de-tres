// Rode com: node regras.test.js
const assert = require('node:assert');
const { TERRAS, idTerra, vizinhos, terrasDe, novoJogo, jogar, passarVez, visao, MISSOES, CONTINENTES, detalheReforco, ROTAS, trioValido, valorTroca, podeSair, podePor, metaGeral } = require('./regras.js');

// Jogadas inválidas não mudam nada.
{
  const g = novoJogo(), p = g.vez, antes = JSON.stringify(g), meu = terrasDe(g, p)[0], outro = terrasDe(g, (p + 1) % 3)[0];
  for (const [quem, a] of [[(p + 1) % 3, { k: 'por', t: outro, n: 1 }], [p, { k: 'por', t: outro, n: 1 }], [p, { k: 'por', t: meu, n: 999 }],
    [p, { k: 'por', t: meu, n: 1.5 }], [p, { k: 'por', t: '__proto__', n: 1 }], [p, { k: 'fim' }], [p, { k: 'trocar', cartas: [0, 1, 2] }], [p, { k: 'trocar' }], [p, null], [p, { k: 'atacar', de: meu, para: outro }]])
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

// Ninguém vence na primeira rodada, e a maré só vira depois que os três jogam.
for (let s = 0; s < 30; s++) {
  const g = novoJogo(), p = g.vez;
  g.dono.fill(p, 0, 31); g.dono[31] = (p + 1) % 3; g.dono[32] = (p + 2) % 3;
  assert(g.tropas.every(n => n === 1));
  for (let i = 0; i < 3; i++) {
    const q = g.vez; assert.equal(g.mare, 1); Object.assign(g, { sobra: 1, sobraCont: [0, 0, 0, 0, 0, 0] });
    assert(jogar(g, q, { k: 'por', t: terrasDe(g, q)[0], n: 1 })); // na primeira rodada, reforçar encerra a vez
    assert.equal(g.venceu, null);
  }
  assert.deepEqual([g.vez, g.rodada, g.mare], [p, 2, 2]);
  jogar(g, p, { k: 'por', t: 0, n: 1 });
  assert.equal(g.venceu, p);
}

// De 2 a 6 jogadores: divisão justa, missões diferentes, rival válido, ordem das vezes e eliminado pulado.
for (const n of [2, 3, 4, 5, 6]) for (let s = 0; s < 60; s++) {
  const g = novoJogo(n), qts = g.missoes.map((_, p) => terrasDe(g, p).length), ultimo = (g.inicio + n - 1) % n;
  assert(g.missoes.length === n && new Set(g.missoes.map(m => m.nome)).size === n && g.cartas.length === n && g.est.length === n);
  assert(Math.max(...qts) - Math.min(...qts) <= 1 && qts[ultimo] === Math.max(...qts));
  g.missoes.forEach((m, p) => m.limite && assert((n === 3 || n === 4) && m.rival !== p && m.rival >= 0 && m.rival < n && m.limite < Math.min(...qts)));
  for (let i = 0; i < n; i++) { assert.deepEqual([g.vez, g.rodada], [(g.inicio + i) % n, 1]); passarVez(g); }
  assert.deepEqual([g.vez, g.rodada, g.mare], [g.inicio, 2, 2]);
  if (n > 2) { // quem abria a rodada foi eliminado: a rodada ainda vira uma única vez por volta
    const fora = g.inicio; g.dono = g.dono.map(d => d === fora ? (fora + 1) % n : d); passarVez(g);
    const r = g.rodada; for (let i = 0; i < n - 1; i++) { assert.notEqual(g.vez, fora); passarVez(g); }
    assert.equal(g.rodada, r + 1);
  }
  assert.equal(visao(g, 0).missoes.filter(Boolean).length, 1);
}
for (const n of [2, 4]) { // vitória geral exatamente na meta
  const g = novoJogo(n), p = g.vez, m = metaGeral(n); g.rodada = 2; g.missoes[p] = { nome: 'x', rotas: 99 };
  for (const [k, v] of [[m - 1, null], [m, p]]) { Object.assign(g, { fase: 0, sobra: 1 }); g.dono = TERRAS.map((_, t) => t < k ? p : (p + 1) % n); assert(jogar(g, p, { k: 'por', t: 0, n: 1 })); assert.equal(g.venceu, v); }
}

// Batalha: todas as combinações de dados, para cada número de dados.
const combina = n => n ? combina(n - 1).flatMap(v => [1, 2, 3, 4, 5, 6].map(d => [...v, d])) : [[]];
const de = idTerra('Brasil'), para = idTerra('Andes');
for (const na of [1, 2, 3]) for (const nd of [1, 2, 3]) for (const dados of combina(na + nd)) {
  const g = novoJogo(), p = g.vez, q = (p + 1) % 3; let i = 0;
  Object.assign(g, { fase: 1 }); g.dono[de] = p; g.dono[para] = q; g.tropas[de] = 9; g.tropas[para] = nd;
  const [e] = jogar(g, p, { k: 'atacar', de, para, n: na }, () => (dados[i++] - .5) / 6);
  const a = dados.slice(0, na).sort().reverse(), d = dados.slice(na).sort().reverse();
  let pd = 0; const pares = Math.min(na, nd);
  for (let k = 0; k < pares; k++) if (a[k] > d[k]) pd++; // empate é da defesa
  assert.deepEqual([e.a, e.d, e.pd, e.pa, e.venceu], [a, d, pd, pares - pd, pd === nd]);
  assert.equal(g.dono[para], pd === nd ? p : q);
}

// Cada missão: só vale quando cumprida.
const cenario = (m, minhas) => {
  const g = novoJogo(), p = g.vez, q = (p + 1) % 3;
  g.missoes[p] = m.limite ? { ...m, rival: q } : m; g.rodada = 2; g.sobra = 1;
  g.dono = TERRAS.map((_, t) => minhas.includes(t) ? p : q); g.tropas.fill(2);
  jogar(g, p, { k: 'por', t: minhas[0], n: 1 });
  return g.venceu === p;
};
const primeiras = c => TERRAS.flatMap((t, i) => t[1] === c ? [i] : []).slice(0, 2);
for (const m of MISSOES) {
  const alvo = m.lista ?? (m.porContinente ? CONTINENTES.flatMap((_, c) => primeiras(c)) : null);
  if (alvo) { assert(cenario(m, alvo), m.nome); assert(!cenario(m, alvo.slice(1)), m.nome); }
}
{
  const m = MISSOES.find(x => x.rotas), usadas = []; let i = 0;
  while (ROTAS.filter(([a, b]) => usadas.includes(a) && usadas.includes(b)).length < m.rotas) { for (const t of ROTAS[i++].slice(0, 2)) if (!usadas.includes(t)) usadas.push(t); }
  assert(usadas.length < 21 && cenario(m, usadas)); assert(!cenario(m, [ROTAS[0][0]]));
}
{
  const g = novoJogo(), p = g.vez, q = (p + 1) % 3, r = (p + 2) % 3, m = MISSOES.find(x => x.limite);
  const monta = n => { Object.assign(g, { rodada: 2, fase: 0, sobra: 1, venceu: null }); g.missoes[p] = { ...m, rival: q }; g.dono = TERRAS.map((_, t) => t < n ? q : t < 20 ? p : r); jogar(g, p, { k: 'por', t: 15, n: 1 }); return g.venceu; };
  assert.equal(monta(m.limite + 1), null); assert.equal(monta(m.limite), p);
}

// Reforço, eliminação com transferência de cartas e dados além do permitido.
{
  const g = novoJogo(), p = g.vez, q = (p + 1) % 3;
  CONTINENTES.forEach((c, i) => {
    g.dono = TERRAS.map(t => t[1] === i ? p : q);
    const n = TERRAS.filter(t => t[1] === i).length, d = detalheReforco(g, p);
    assert.deepEqual([d.base, d.continentes], [Math.max(3, Math.floor(n / 2)), [c]]);
  });
  g.dono.fill(p); g.dono[para] = q; g.dono[0] = (p + 2) % 3; g.cartas[q] = [4, 5]; g.cartas[p] = [10, 11, 12, 13]; g.tropas[de] = 3; g.tropas[para] = 1; g.fase = 1;
  assert.equal(jogar(g, p, { k: 'atacar', de, para, n: 3 }), null);
  let i = 0; const ev = jogar(g, p, { k: 'atacar', de, para, n: 2 }, () => [.99, .99, 0][i++]);
  assert(ev.some(e => e.k === 'eliminado' && e.alvo === q)); assert.deepEqual([g.cartas[p].length, g.cartas[q], g.descarte.length], [5, [], 1]);
  if (g.ocupar) assert.equal(jogar(g, p, { k: 'fim' }), null);
}

// Cartas: trios, valor crescente, bônus de território, mão cheia, sigilo e baralho.
const trio = m => m.flatMap((a, i) => m.slice(i + 1).flatMap((b, j) => m.slice(i + j + 2).map(c => [a, b, c]))).find(trioValido);
const todas = Array.from({ length: 35 }, (_, i) => i).join();
assert(trioValido([0, 3, 6]) && trioValido([0, 1, 2]) && trioValido([0, 1, 33]) && trioValido([0, 33, 34]) && !trioValido([0, 3, 1]) && !trioValido([0, 1]));
for (const a of [0, 1, 2]) for (const b of [3, 4, 5]) for (const c of [6, 7, 8]) for (const d of [9, 10, 11]) for (const e of [12, 13, 14]) assert(trio([a, b, c, d, e]), 'cinco cartas sempre têm um trio');
{
  const g = novoJogo(), p = g.vez, q = (p + 1) % 3, s = g.sobra;
  g.cartas[p] = [0, 1, 2, 3, 4]; g.dono[0] = p; g.dono[1] = q; g.dono[2] = p; g.tropas.fill(2);
  assert.equal(jogar(g, p, { k: 'por', t: 0, n: 1 }), null); // mão cheia
  for (const ruim of [[0, 0, 0], [0, 1, 5], [0, 1, 3], [0, 1], 'abc']) assert.equal(jogar(g, p, { k: 'trocar', cartas: ruim }), null);
  assert(jogar(g, p, { k: 'trocar', cartas: [0, 1, 2] }));
  assert.deepEqual([g.sobra, valorTroca(g), g.tropas[0], g.tropas[1], g.tropas[2], g.cartas[p]], [s + 4, 6, 4, 2, 4, [3, 4]]);
  const v = visao(g, q); assert.deepEqual([v.cartas[p], v.baralho, v.descarte], [[null, null], null, null]);
  g.conquistou = true; g.baralho = []; g.descarte = [7]; passarVez(g); assert.deepEqual([g.cartas[p], g.descarte], [[3, 4, 7], []]);
}
// Ocupação: no máximo 3 tropas no território conquistado, contando a primeira.
{
  const g = novoJogo(), p = g.vez; g.dono[de] = p; g.dono[para] = (p + 1) % 3; g.tropas[de] = 10; g.tropas[para] = 1; g.fase = 1; g.rodada = 2;
  let i = 0; jogar(g, p, { k: 'atacar', de, para }, () => [.99, .99, .99, 0][i++]);
  assert.equal(jogar(g, p, { k: 'ocupar', n: 3 }), null);
  assert(jogar(g, p, { k: 'ocupar', n: 2 })); assert.equal(g.tropas[para], 3);
  // Com 2 dados, entram no máximo 2; com 1, só a primeira.
  for (const n of [1, 2]) {
    g.dono[para] = (p + 1) % 3; g.tropas[de] = 10; g.tropas[para] = 1; i = 0;
    assert(jogar(g, p, { k: 'atacar', de, para, n }, () => [...Array(n).fill(.99), 0][i++]));
    assert.equal(g.ocupar?.extra ?? 0, n - 1); if (g.ocupar) jogar(g, p, { k: 'ocupar', n: 0 });
  }
}
// Bônus de continente só entra no próprio continente.
{
  const g = novoJogo(), p = g.vez, oc = idTerra('Austrália');
  Object.assign(g, { rodada: 2, sobra: 1, sobraCont: [0, 0, 0, 0, 0, 2] }); g.dono[oc] = p; g.dono[de] = p;
  assert.deepEqual([podePor(g, oc), podePor(g, de)], [3, 1]); assert.equal(jogar(g, p, { k: 'por', t: de, n: 2 }), null);
  assert(jogar(g, p, { k: 'por', t: oc, n: 2 })); assert.deepEqual([g.sobra, g.sobraCont[5], g.fase], [1, 0, 0]);
  assert(jogar(g, p, { k: 'por', t: de, n: 1 })); assert.equal(g.fase, 1);
}
// Deslocamento: vários por vez, mas a tropa que chegou não anda de novo.
{
  const g = novoJogo(), p = g.vez, sul = idTerra('Cone Sul'); for (const t of [de, para, sul]) { g.dono[t] = p; g.tropas[t] = 2; }
  g.fase = 2; g.rodada = 2;
  assert(jogar(g, p, { k: 'mover', de, para, n: 1 })); assert.equal(g.vez, p);
  assert.equal(podeSair(g, para), 2); assert.equal(jogar(g, p, { k: 'mover', de: para, para: sul, n: 3 }), null);
  assert(jogar(g, p, { k: 'mover', de: para, para: sul, n: 2 })); assert.equal(podeSair(g, para), 0);
  assert(jogar(g, p, { k: 'fim' })); assert.notEqual(g.vez, p);
}

// Partidas simuladas chegam ao fim sem quebrar o tabuleiro.
const por = (g, fronteira) => {
  const p = g.vez, pode = v => v.filter(t => podePor(g, t)), ts = pode(fronteira).length ? pode(fronteira) : pode(terrasDe(g, p));
  const t = ts[Math.floor(Math.random() * ts.length)];
  return { k: 'por', t, n: podePor(g, t) };
};
let rodadas = [], semFim = 0;
for (let s = 0; s < 300; s++) {
  const n = 2 + s % 5, g = novoJogo(n); let passos = 0;
  while (g.venceu === null) {
    if (++passos > 3000) { semFim++; break; } // robôs ao acaso às vezes ficam num vaivém
    const p = g.vez, r = v => v[Math.floor(Math.random() * v.length)];
    // Reforça só onde há inimigo ao lado: com a ocupação limitada, tropa no interior fica parada.
    const fronteira = terrasDe(g, p).filter(a => TERRAS.some((_, b) => g.dono[b] !== p && vizinhos(a, b, g.mare)));
    const ataques = terrasDe(g, p).flatMap(de => TERRAS.flatMap((_, para) =>
      g.dono[para] !== p && vizinhos(de, para, g.mare) && g.tropas[de] > g.tropas[para] + 1 ? [{ k: 'atacar', de, para, tudo: true }] : []));
    const a = g.ocupar ? { k: 'ocupar', n: g.ocupar.extra }
      : g.fase === 0 ? (trio(g.cartas[p]) ? { k: 'trocar', cartas: trio(g.cartas[p]) } : por(g, fronteira))
      : g.fase === 1 && ataques.length ? r(ataques) : { k: 'fim' };
    assert(jogar(g, p, a), 'jogada válida recusada: ' + JSON.stringify(a));
    assert(g.tropas.every(n => Number.isInteger(n) && n >= 1) && g.dono.every(d => d >= 0 && d < n));
    assert(g.sobra >= 0 && [...g.baralho, ...g.descarte, ...g.cartas.flat()].sort((x, y) => x - y).join() === todas && g.hist.length <= 80 && (g.venceu !== null || terrasDe(g, g.vez).length));
  }
  rodadas.push(g.rodada);
}
assert(semFim < 30, `${semFim} partidas sem fim`);
rodadas.sort((a, b) => a - b);
console.log('ok; rodadas por partida: mediana', rodadas[150], 'máx', rodadas[299]);
