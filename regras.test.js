// Rode com: node regras.test.js
const assert = require('node:assert');
const { TERRAS, idTerra, vizinhos, terrasDe, novoJogo, jogar, passarVez, esgotarTempo, visao, MISSOES, CONTINENTES, detalheReforco, ROTAS, trioValido, valorTroca, podeSair, podePor, contDaVez, progresso, baralhoMissoes, textoMissao } = require('./regras.js');
const { fronteiras: FRONTEIRAS } = require('./mapa.js');

// Jogadas inválidas não mudam nada.
{
  const g = novoJogo(), p = g.vez, antes = JSON.stringify(g), meu = terrasDe(g, p)[0], outro = terrasDe(g, (p + 1) % 3)[0];
  for (const [quem, a] of [[(p + 1) % 3, { k: 'por', t: outro, n: 1 }], [p, { k: 'por', t: outro, n: 1 }], [p, { k: 'por', t: meu, n: 999 }],
    [p, { k: 'por', t: meu, n: 1.5 }], [p, { k: 'por', t: '__proto__', n: 1 }], [p, { k: 'fim' }], [p, { k: 'trocar', cartas: [0, 1, 2] }], [p, { k: 'trocar' }], [p, null], [p, { k: 'atacar', de: meu, para: outro }]])
    assert.equal(jogar(g, quem, a), null);
  assert.equal(JSON.stringify(g), antes);
  assert.equal(visao(g, p).missoes.filter(Boolean).length, 1);
}
// As ligações são as do tabuleiro: por terra e, depois da barra dupla, pelo mar. Cada par aparece uma vez.
const LIGACOES = `
Alasca: Mackenzie, Vancouver || Vladivostok
Mackenzie: Vancouver, Ottawa || Groenlândia
Vancouver: Ottawa, Califórnia
Ottawa: Labrador, Nova York, Califórnia
Labrador: Nova York || Groenlândia
Nova York: Califórnia, México
México: Califórnia, Colômbia/Venezuela
Groenlândia: || Islândia
Brasil: Argentina/Uruguai, Colômbia/Venezuela, Peru/Bolívia/Chile || Argélia/Nigéria
Peru/Bolívia/Chile: Argentina/Uruguai, Colômbia/Venezuela
Inglaterra: || Islândia, Suécia, Alemanha, Espanha/Portugal/França/Itália
Moscou: Suécia, Polônia/Iugoslávia, Oriente Médio, Aral, Omsk
Alemanha: Espanha/Portugal/França/Itália, Polônia/Iugoslávia
Espanha/Portugal/França/Itália: Polônia/Iugoslávia || Argélia/Nigéria, Egito
Egito: Argélia/Nigéria, Sudão, Oriente Médio || Polônia/Iugoslávia
Sudão: Argélia/Nigéria, Congo, África do Sul || Madagascar
Congo: Argélia/Nigéria, África do Sul
Madagascar: || África do Sul
Aral: Oriente Médio, Omsk, China, Índia
Omsk: Dudinka, Mongólia, China
Tchita: Dudinka, Sibéria, Mongólia, Vladivostok, China
Dudinka: Sibéria, Mongólia
Vladivostok: Sibéria, China || Japão
China: Mongólia, Índia, Vietnã || Japão
Índia: Oriente Médio, Vietnã || Sumatra
Bornéu: || Vietnã, Nova Guiné, Austrália
Austrália: || Sumatra, Nova Guiné`.trim().split('\n').flatMap(l => {
  const [de, para] = l.split(': ');
  return para.split('|| ').flatMap((v, mar) => v.split(', ').map(s => s.trim()).filter(Boolean).map(b => [idTerra(de), idTerra(b)].sort((x, y) => x - y).join() + (mar ? ' mar' : '')));
}).sort();
const doMapa = (v, fim) => v.map(([a, b]) => [a, b].sort((x, y) => x - y).join() + fim);
assert.deepEqual([...doMapa(FRONTEIRAS, ''), ...doMapa(ROTAS, ' mar')].sort(), LIGACOES);
assert(vizinhos(idTerra('Brasil'), idTerra('Argélia/Nigéria')) && !vizinhos(idTerra('Brasil'), idTerra('China')));
assert.deepEqual(CONTINENTES.map((_, c) => TERRAS.filter(x => x[1] === c).length), [9, 4, 7, 6, 12, 4]);
assert.deepEqual([...baralhoMissoes(6)].length, 14);
// Todo território alcança todos os outros.
{
  const visto = new Set([0]);
  for (const a of visto) TERRAS.forEach((_, b) => vizinhos(a, b) && visto.add(b));
  assert.equal(visto.size, TERRAS.length);
}

// Ninguém vence na primeira rodada, e a segunda só começa depois que os três jogam.
for (let s = 0; s < 30; s++) {
  const g = novoJogo(), p = g.vez;
  g.missoes[p] = { territorios: 24 }; g.missoes[(p + 1) % 3] = g.missoes[(p + 2) % 3] = { territorios: 42 };
  g.dono.fill(p, 0, 40); g.dono[40] = (p + 1) % 3; g.dono[41] = (p + 2) % 3;
  assert(g.tropas.every(n => n === 1));
  for (let i = 0; i < 3; i++) {
    const q = g.vez; assert.equal(g.rodada, 1); Object.assign(g, { sobra: 1, sobraCont: [0, 0, 0, 0, 0, 0] });
    assert(jogar(g, q, { k: 'por', t: terrasDe(g, q)[0], n: 1 })); // na primeira rodada, reforçar encerra a vez
    assert.equal(g.venceu, null);
  }
  assert.deepEqual([g.vez, g.rodada], [p, 2]);
  jogar(g, p, { k: 'por', t: 0, n: 1 });
  assert.equal(g.venceu, p);
}

// De 2 a 6 jogadores: divisão justa, missões diferentes, rival válido, ordem das vezes e eliminado pulado.
for (const n of [2, 3, 4, 5, 6]) for (let s = 0; s < 60; s++) {
  const g = novoJogo(n), qts = g.missoes.map((_, p) => terrasDe(g, p).length), ultimo = (g.inicio + n - 1) % n;
  assert(g.missoes.length === n && new Set(g.missoes.map(m => JSON.stringify(m))).size === n && g.cartas.length === n && g.est.length === n);
  assert(Math.max(...qts) - Math.min(...qts) <= 1 && qts[ultimo] === Math.max(...qts));
  g.missoes.forEach((m, p) => {
    assert(m.rival === undefined || (n > 2 && m.rival !== p && m.rival < n));
    assert(progresso(g, p).some(x => x.tem < x.precisa), 'ninguém começa com o objetivo cumprido');
  });
  for (let i = 0; i < n; i++) { assert.deepEqual([g.vez, g.rodada], [(g.inicio + i) % n, 1]); passarVez(g); }
  assert.deepEqual([g.vez, g.rodada], [g.inicio, 2]);
  if (n > 2) { // quem abria a rodada foi eliminado: a rodada ainda vira uma única vez por volta
    const fora = g.inicio; g.dono = g.dono.map(d => d === fora ? (fora + 1) % n : d); passarVez(g);
    const r = g.rodada; for (let i = 0; i < n - 1; i++) { assert.notEqual(g.vez, fora); passarVez(g); }
    assert.equal(g.rodada, r + 1);
  }
  assert.equal(visao(g, 0).missoes.filter(Boolean).length, 1);
}
// Tempo esgotado: vale em qualquer fase, até com a ocupação pendente, e quem conquistou recebe a carta.
for (const fase of [0, 1, 2]) {
  const g = novoJogo(), p = g.vez, q = (p + 1) % 3, total = g.tropas.reduce((a, b) => a + b);
  Object.assign(g, { fase, conquistou: fase > 0, ocupar: fase === 1 ? { de: 0, para: 1, extra: 2 } : null });
  assert.deepEqual(esgotarTempo(g).map(e => e.k), fase ? ['tempo', 'carta', 'vez'] : ['tempo', 'vez']);
  assert.deepEqual([g.vez, g.fase, g.ocupar, g.cartas[p].length, g.tropas.reduce((a, b) => a + b), g.hist[0].k], [q, 0, null, fase ? 1 : 0, total, 'tempo']);
  assert(g.sobra >= 3);
}
// Batalha: todas as combinações de dados, para cada número de dados.
const combina = n => n ? combina(n - 1).flatMap(v => [1, 2, 3, 4, 5, 6].map(d => [...v, d])) : [[]];
const de = idTerra('Brasil'), para = idTerra('Peru/Bolívia/Chile');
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

// Cada objetivo: só vale quando cumprido.
const doCont = c => TERRAS.flatMap((t, i) => t[1] === c ? [i] : []);
const cenario = (m, minhas, tropas = 2) => {
  const g = novoJogo(), p = g.vez, q = (p + 1) % 3;
  Object.assign(g, { rodada: 2, sobra: 1, sobraCont: [0, 0, 0, 0, 0, 0] }); g.missoes[p] = m;
  g.dono = TERRAS.map((_, t) => minhas.includes(t) ? p : q); g.tropas.fill(tropas);
  assert(jogar(g, p, { k: 'por', t: minhas[0], n: 1 }));
  return g.venceu === p;
};
for (const n of [2, 3, 4, 5, 6]) for (const m of baralhoMissoes(n)) {
  assert(textoMissao(m, ['a', 'b', 'c', 'd', 'e', 'f']).length > 8);
  if (m.territorios) {
    const ts = TERRAS.map((_, i) => i).slice(0, m.territorios);
    assert(cenario(m, ts) && !cenario(m, ts.slice(1)));
    assert.equal(cenario(m, ts, 1), !m.tropas);
  } else if (m.continentes) {
    const base = m.continentes.flatMap(doCont), livre = [0, 1, 2, 3, 4, 5].filter(c => !m.continentes.includes(c));
    if (!m.mais1) assert(cenario(m, base) && !cenario(m, base.slice(1)));
    else { assert(!cenario(m, base)); for (const c of livre) assert(cenario(m, [...base, ...doCont(c)]) && !cenario(m, [...base, ...doCont(c).slice(1)])); }
  }
}
// Eliminar o rival: vence quem dá o golpe final; se for outra pessoa, o objetivo vira territórios.
for (const meuGolpe of [true, false]) {
  const g = novoJogo(), p = g.vez, q = (p + 1) % 3, r = (p + 2) % 3;
  g.dono = TERRAS.map((_, t) => t % 2 ? p : r); g.dono[de] = p; g.dono[para] = q; g.tropas[de] = 9; g.tropas[para] = 1;
  Object.assign(g, { rodada: 2, fase: 1 }); g.missoes[p] = { territorios: 42 }; g.missoes[meuGolpe ? p : r] = { rival: q };
  let i = 0; assert(jogar(g, p, { k: 'atacar', de, para, n: 1 }, () => [.99, 0][i++] ?? .5));
  assert.equal(g.venceu, meuGolpe ? p : null);
  if (!meuGolpe) assert.deepEqual(g.missoes[r], { territorios: 24, era: q });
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
const todas = Array.from({ length: 44 }, (_, i) => i).join();
assert(trioValido([0, 3, 6]) && trioValido([0, 1, 2]) && trioValido([0, 1, 42]) && trioValido([0, 42, 43]) && !trioValido([0, 3, 1]) && !trioValido([0, 1]));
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
// Bônus de continente: entra primeiro, um continente por vez, e só no próprio continente.
{
  const g = novoJogo(), p = g.vez, oc = idTerra('Austrália');
  Object.assign(g, { rodada: 2, sobra: 1, sobraCont: [0, 2, 0, 0, 0, 2] }); g.dono[oc] = p; g.dono[de] = p;
  assert.deepEqual([contDaVez(g), podePor(g, oc), podePor(g, de)], [1, 0, 2]); assert.equal(jogar(g, p, { k: 'por', t: oc, n: 1 }), null); assert.equal(jogar(g, p, { k: 'por', t: de, n: 3 }), null);
  assert(jogar(g, p, { k: 'por', t: de, n: 2 }));
  assert.deepEqual([contDaVez(g), podePor(g, oc), podePor(g, de)], [5, 2, 0]); assert.equal(jogar(g, p, { k: 'por', t: de, n: 1 }), null);
  assert(jogar(g, p, { k: 'por', t: oc, n: 2 })); assert.deepEqual([g.sobra, contDaVez(g), g.fase, podePor(g, oc), podePor(g, de)], [1, -1, 0, 1, 1]);
  assert(jogar(g, p, { k: 'por', t: de, n: 1 })); assert.equal(g.fase, 1);
}
// Deslocamento: vários por vez, mas a tropa que chegou não anda de novo.
{
  const g = novoJogo(), p = g.vez, sul = idTerra('Argentina/Uruguai'); for (const t of [de, para, sul]) { g.dono[t] = p; g.tropas[t] = 2; }
  g.fase = 2; g.rodada = 2;
  assert(jogar(g, p, { k: 'mover', de, para, n: 1 })); assert.equal(g.vez, p);
  assert.equal(podeSair(g, para), 2); assert.equal(jogar(g, p, { k: 'mover', de: para, para: sul, n: 3 }), null);
  assert(jogar(g, p, { k: 'mover', de: para, para: sul, n: 2 })); assert.equal(podeSair(g, para), 0);
  assert(jogar(g, p, { k: 'fim' })); assert.notEqual(g.vez, p);
}

// Partidas simuladas chegam ao fim sem quebrar o tabuleiro.
const ehAlvo = (g, p, t) => { const m = g.missoes[p]; return m.rival === g.dono[t] || !!m.continentes?.includes(TERRAS[t][1]); };
// Concentra o reforço na maior tropa que faz fronteira com o objetivo.
const por = (g, fronteira) => {
  const p = g.vez, pode = v => v.filter(t => podePor(g, t));
  const perto = fronteira.filter(a => TERRAS.some((_, b) => g.dono[b] !== p && ehAlvo(g, p, b) && vizinhos(a, b)));
  const ts = [perto, fronteira, terrasDe(g, p)].map(pode).find(v => v.length);
  const t = ts.reduce((x, y) => g.tropas[y] > g.tropas[x] ? y : x);
  return { k: 'por', t, n: podePor(g, t) };
};
let rodadas = [], semFim = 0;
for (let s = 0; s < 150; s++) {
  const n = 2 + s % 5, g = novoJogo(n); let passos = 0;
  while (g.venceu === null) {
    if (++passos > 3000) { semFim++; break; } // os robôs não se defendem e às vezes ficam num vaivém
    const p = g.vez, r = v => v[Math.floor(Math.random() * v.length)];
    // Reforça só onde há inimigo ao lado: com a ocupação limitada, tropa no interior fica parada.
    const fronteira = terrasDe(g, p).filter(a => TERRAS.some((_, b) => g.dono[b] !== p && vizinhos(a, b)));
    const ataques = terrasDe(g, p).flatMap(de => TERRAS.flatMap((_, para) =>
      g.dono[para] !== p && vizinhos(de, para) && g.tropas[de] > g.tropas[para] + 1 ? [{ k: 'atacar', de, para, tudo: true }] : []));
    // Persegue o objetivo: ataca primeiro o continente pedido ou o rival.
    const mira = ataques.filter(x => ehAlvo(g, p, x.para));
    const a = g.ocupar ? { k: 'ocupar', n: g.ocupar.extra }
      : g.fase === 0 ? (trio(g.cartas[p]) ? { k: 'trocar', cartas: trio(g.cartas[p]) } : por(g, fronteira))
      : g.fase === 1 && ataques.length ? r(mira.length ? mira : ataques) : { k: 'fim' };
    assert(jogar(g, p, a), 'jogada válida recusada: ' + JSON.stringify(a));
    assert(g.tropas.every(n => Number.isInteger(n) && n >= 1) && g.dono.every(d => d >= 0 && d < n));
    assert(g.sobra >= 0 && [...g.baralho, ...g.descarte, ...g.cartas.flat()].sort((x, y) => x - y).join() === todas && g.hist.length <= 80 && (g.venceu !== null || terrasDe(g, g.vez).length));
  }
  rodadas.push(g.rodada);
}
assert(semFim < 100, `${semFim} partidas sem fim`);
rodadas.sort((a, b) => a - b);
console.log('ok; rodadas por partida: mediana', rodadas[75], 'máx', rodadas[149], 'sem fim', semFim);
