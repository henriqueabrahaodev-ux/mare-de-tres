// Regras do Maré de Três, sem interface: rodam no navegador de quem criou a sala e nos testes.
const mapa = typeof MAPA !== 'undefined' ? MAPA : require('./mapa.js');
const TERRAS = mapa.terras; // [nome, continente, x, y]
const CONTINENTES = [
  { nome: 'América do Norte', bonus: 5 }, { nome: 'América do Sul', bonus: 2 }, { nome: 'Europa', bonus: 5 },
  { nome: 'África', bonus: 3 }, { nome: 'Ásia', bonus: 7 }, { nome: 'Oceania', bonus: 2 },
];
const idTerra = nome => {
  const i = TERRAS.findIndex(t => t[0] === nome);
  if (i < 0) throw new Error('Território inexistente: ' + nome);
  return i;
};
// [de, para, maré]: 0 = sempre aberta, 1 = só na maré alta, 2 = só na maré baixa
const ROTAS = [
  ['Alasca', 'Vladivostok', 0], ['Groenlândia', 'Labrador', 0], ['Groenlândia', 'Mackenzie', 0], ['Groenlândia', 'Islândia', 0], ['Islândia', 'Inglaterra', 0],
  ['Inglaterra', 'Suécia', 0], ['Inglaterra', 'Espanha/Portugal/França/Itália', 0], ['Suécia', 'Alemanha', 0],
  ['Espanha/Portugal/França/Itália', 'Argélia/Nigéria', 0], ['Brasil', 'Argélia/Nigéria', 0], ['Sudão', 'Oriente Médio', 0],
  ['Sudão', 'Madagascar', 0], ['África do Sul', 'Madagascar', 0], ['Japão', 'Vladivostok', 0], ['Japão', 'China', 0],
  ['Índia', 'Sumatra', 0], ['Vietnã', 'Bornéu', 0], ['Sumatra', 'Bornéu', 0], ['Bornéu', 'Nova Guiné', 0], ['Sumatra', 'Austrália', 0], ['Nova Guiné', 'Austrália', 0],
  ['Inglaterra', 'Alemanha', 1], ['Argentina/Uruguai', 'África do Sul', 1], ['Japão', 'Nova Guiné', 1],
  ['Espanha/Portugal/França/Itália', 'Egito', 2], ['Madagascar', 'Índia', 2], ['Japão', 'Califórnia', 2],
].map(([a, b, m]) => [idTerra(a), idTerra(b), m]);
// Continentes: 0 América do Norte, 1 América do Sul, 2 Europa, 3 África, 4 Ásia, 5 Oceania.
const MISSOES = [
  { continentes: [2, 5], mais1: true }, { continentes: [4, 1] }, { continentes: [2, 1], mais1: true },
  { continentes: [4, 3] }, { continentes: [0, 3] }, { continentes: [0, 5] },
];
const NOMES_CORES = ['vermelho', 'amarelo', 'azul', 'verde', 'preto', 'branco'];
// Territórios a dominar, e quantos no objetivo que pede 2 tropas em cada. No duelo cada um já começa com 21.
const dominio = n => n === 2 ? [28, 26] : [24, 18];
// As cartas de eliminação são só das cores em jogo; no duelo ficam de fora, pois seria tomar o mapa inteiro.
const baralhoMissoes = n => [...MISSOES, { territorios: dominio(n)[0] }, { territorios: dominio(n)[1], tropas: 2 },
  ...n > 2 ? Array.from({ length: n }, (_, rival) => ({ rival })) : []];
const MIN_JOGADORES = 2, MAX_JOGADORES = 6;
// No duelo, quem joga depois recebe tropas a mais na primeira vez, para compensar.
const COMPENSA_DUELO = 8;
const MAX_CARTAS = 5, BONUS_CARTA = 2;

// Cartas: 0 a 41 são territórios, cada um com um símbolo; as duas últimas são curingas.
const SIMBOLOS = ['Âncora', 'Engrenagem', 'Raio'], CURINGAS = 2;
const simbolo = c => c < TERRAS.length ? c % 3 : null;
const valorTroca = (g, depois = 0) => 4 + 2 * (g.trocas + depois);
function trioValido(cs) {
  const s = cs.map(simbolo).filter(x => x !== null), tipos = new Set(s).size;
  return cs.length === 3 && (s.length < 3 || tipos === 1 || tipos === 3);
}

const juntar = v => v.length > 1 ? v.slice(0, -1).join(', ') + ' e ' + v.at(-1) : v[0];
const textoMissao = (m, nomes) => m.rival !== undefined ? `Eliminar o exército ${NOMES_CORES[m.rival]} (${nomes[m.rival]})`
  : m.continentes ? `Conquistar ${juntar([...m.continentes.map(c => 'a ' + CONTINENTES[c].nome), ...m.mais1 ? ['mais um continente à sua escolha'] : []])}`
  : `Dominar ${m.territorios} territórios${m.tropas ? ` com pelo menos ${m.tropas} tropas em cada um` : ''}`;

const par = (p, q, a, b) => p === a && q === b || p === b && q === a;
const vizinhos = (a, b, mare) => mapa.fronteiras.some(([p, q]) => par(p, q, a, b)) ||
  ROTAS.some(([p, q, m]) => (m === 0 || m === mare) && par(p, q, a, b));
const terrasDe = (g, p) => g.dono.flatMap((d, t) => d === p ? [t] : []);
const temContinente = (g, p, i) => TERRAS.every((t, k) => t[1] !== i || g.dono[k] === p);
const detalheReforco = (g, p) => {
  const terras = terrasDe(g, p).length;
  return { terras, base: Math.max(3, Math.floor(terras / 2)), continentes: CONTINENTES.filter((_, i) => temContinente(g, p, i)) };
};
// O bônus de um continente fica separado, porque só pode ser usado nele.
const reforco = (g, p) => ({ sobra: detalheReforco(g, p).base, sobraCont: CONTINENTES.map((c, i) => temContinente(g, p, i) ? c.bonus : 0) });
// O bônus sai primeiro, um continente por vez; só depois entram as tropas livres. Devolve -1 se não há bônus a colocar.
const contDaVez = g => g.sobraCont.findIndex(n => n > 0);
const podePor = (g, t) => { const c = contDaVez(g); return c < 0 ? g.sobra : TERRAS[t][1] === c ? g.sobraCont[c] : 0; };
const aPor = g => g.sobra + g.sobraCont.reduce((s, n) => s + n, 0);
const registrar = (g, ev) => { g.hist = [...g.hist, ...ev].slice(-80); };

function embaralhar(v, rnd) {
  for (let i = v.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [v[i], v[j]] = [v[j], v[i]]; }
  return v;
}

function sortearMissoes(n, rnd) {
  const monte = embaralhar(baralhoMissoes(n), rnd);
  return Array.from({ length: n }, (_, p) => monte.splice(monte.findIndex(m => m.rival !== p), 1)[0]); // ninguém recebe a si mesmo
}

function novoJogo(n = 3, rnd = Math.random) {
  const inicio = Math.floor(rnd() * n), cada = f => Array.from({ length: n }, f);
  const g = {
    // Quando a divisão não é exata, o território a mais fica com quem joga por último.
    dono: embaralhar(TERRAS.map((_, i) => (inicio + n - 1 - i % n) % n), rnd), tropas: TERRAS.map(() => 1),
    missoes: sortearMissoes(n, rnd),
    hist: [], est: cada(() => ({ conquistas: 0, causadas: 0, sofridas: 0 })),
    cartas: cada(() => []), descarte: [], trocas: 0, chegaram: TERRAS.map(() => 0),
    baralho: embaralhar(Array.from({ length: TERRAS.length + CURINGAS }, (_, i) => i), rnd),
    vez: inicio, inicio, fase: 0, mare: 1, rodada: 1, sobra: 0, conquistou: false, ocupar: null, venceu: null,
  };
  Object.assign(g, reforco(g, g.vez));
  return g;
}

// O que falta para o objetivo: [{ nome, tem, precisa }].
function progresso(g, p) {
  const m = g.missoes[p], meus = terrasDe(g, p);
  const cont = i => ({ nome: CONTINENTES[i].nome, tem: meus.filter(t => TERRAS[t][1] === i).length, precisa: TERRAS.filter(t => t[1] === i).length });
  if (m.rival !== undefined) return [{ nome: 'Rival eliminado', tem: terrasDe(g, m.rival).length ? 0 : 1, precisa: 1 }];
  if (m.territorios) return [{ nome: m.tropas ? `Territórios com ${m.tropas} tropas ou mais` : 'Territórios', tem: meus.filter(t => g.tropas[t] >= (m.tropas ?? 1)).length, precisa: m.territorios }];
  const outros = CONTINENTES.map((_, i) => i).filter(i => !m.continentes.includes(i)).map(cont).sort((a, b) => b.tem / b.precisa - a.tem / a.precisa);
  return [...m.continentes.map(cont), ...m.mais1 ? [{ ...outros[0], nome: `Mais um: ${outros[0].nome}` }] : []];
}
const cumpriu = (g, p) => progresso(g, p).every(x => x.tem >= x.precisa);

// No deslocamento, cada tropa anda uma vez só: quem acabou de chegar não sai de novo.
const podeSair = (g, t) => g.tropas[t] - Math.max(1, g.chegaram[t]);

function passarVez(g, rnd = Math.random) {
  const ev = [], p = g.vez, total = g.missoes.length;
  if (g.conquistou) {
    if (!g.baralho.length) { g.baralho = embaralhar(g.descarte, rnd); g.descarte = []; }
    if (g.baralho.length) { g.cartas[p].push(g.baralho.pop()); ev.push({ k: 'carta', p }); }
  }
  let n = p;
  do n = (n + 1) % total; while (!terrasDe(g, n).length);
  const ordem = j => (j - g.inicio + total) % total; // a rodada fecha quando a vez volta a quem começou
  if (ordem(n) <= ordem(p)) { g.rodada++; g.mare = 3 - g.mare; ev.push({ k: 'mare', mare: g.mare }); }
  Object.assign(g, { vez: n, fase: 0, conquistou: false, ocupar: null, ...reforco(g, n), chegaram: TERRAS.map(() => 0) });
  if (total === 2 && g.rodada === 1) g.sobra += COMPENSA_DUELO;
  ev.push({ k: 'vez', p: n });
  return ev;
}

// O tempo da vez acabou: o reforço que não foi colocado se perde.
function esgotarTempo(g, rnd = Math.random) {
  const ev = [{ k: 'tempo', p: g.vez }, ...passarVez(g, rnd)];
  registrar(g, ev);
  return ev;
}

// Aplica a jogada `a` do jogador `p`. Devolve os eventos para animar, ou null se a jogada não vale.
function jogar(g, p, a, rnd = Math.random) {
  if (g.venceu !== null || p !== g.vez || !a || (g.ocupar && a.k !== 'ocupar')) return null;
  const meu = t => Number.isInteger(t) && g.dono[t] === p;
  const qtd = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  const ev = [];
  if (a.k === 'por') {
    // Com a mão cheia, a troca vem antes do reforço.
    if (g.fase !== 0 || g.cartas[p].length >= MAX_CARTAS || !meu(a.t) || !qtd(a.n, 1, podePor(g, a.t))) return null;
    const c = TERRAS[a.t][1], doBonus = Math.min(a.n, g.sobraCont[c]);
    g.tropas[a.t] += a.n; g.sobraCont[c] -= doBonus; g.sobra -= a.n - doBonus;
    if (!aPor(g)) g.fase = 1;
    ev.push({ k: 'por', p, t: a.t, n: a.n });
  } else if (a.k === 'trocar') {
    const cs = a.cartas;
    if (g.fase !== 0 || !Array.isArray(cs) || new Set(cs).size !== 3 || !cs.every(c => g.cartas[p].includes(c)) || !trioValido(cs)) return null;
    const n = valorTroca(g), bonus = cs.filter(meu);
    g.cartas[p] = g.cartas[p].filter(c => !cs.includes(c)); g.descarte.push(...cs);
    g.trocas++; g.sobra += n;
    for (const t of bonus) g.tropas[t] += BONUS_CARTA;
    ev.push({ k: 'troca', p, n, bonus });
  } else if (a.k === 'atacar') {
    const { de, para } = a;
    if (g.fase !== 1 || !meu(de) || !Number.isInteger(para) || !TERRAS[para] || meu(para) || !vizinhos(de, para, g.mare) || g.tropas[de] < 2) return null;
    if (a.n !== undefined && !qtd(a.n, 1, Math.min(3, g.tropas[de] - 1))) return null;
    const rola = n => Array.from({ length: n }, () => 1 + Math.floor(rnd() * 6)).sort((x, y) => y - x);
    const e = { k: 'batalha', p, alvo: g.dono[para], de, para, pa: 0, pd: 0, rolagens: 0, venceu: false };
    do {
      e.rolagens++;
      e.a = rola(Math.min(a.n ?? 3, g.tropas[de] - 1)); e.d = rola(Math.min(3, g.tropas[para]));
      for (let i = 0; i < Math.min(e.a.length, e.d.length); i++)
        if (e.a[i] > e.d[i]) { g.tropas[para]--; e.pd++; } else { g.tropas[de]--; e.pa++; }
    } while (a.tudo === true && g.tropas[para] && g.tropas[de] > 1);
    ev.push(e);
    g.est[p].causadas += e.pd; g.est[p].sofridas += e.pa;
    g.est[e.alvo].causadas += e.pa; g.est[e.alvo].sofridas += e.pd;
    if (!g.tropas[para]) {
      g.est[p].conquistas++;
      const alvo = g.dono[para];
      e.venceu = true; g.dono[para] = p; g.tropas[para] = 1; g.tropas[de]--; g.conquistou = true;
      // Ocupam o território, no máximo, as tropas que atacaram na última rolagem; a primeira já entrou.
      const extra = Math.min(e.a.length - 1, g.tropas[de] - 1);
      if (extra > 0) g.ocupar = { de, para, extra };
      if (!terrasDe(g, alvo).length) {
        const ganhas = embaralhar(g.cartas[alvo], rnd);
        g.cartas[p].push(...ganhas.splice(0, Math.max(0, MAX_CARTAS - g.cartas[p].length)));
        g.descarte.push(...ganhas); g.cartas[alvo] = [];
        // Quem perdeu o rival para outra pessoa passa a ter um objetivo de territórios.
        g.missoes = g.missoes.map((m, i) => i !== p && m.rival === alvo ? { territorios: dominio(g.missoes.length)[0], era: alvo } : m);
        ev.push({ k: 'eliminado', p, alvo });
      }
    }
  } else if (a.k === 'ocupar') {
    if (!g.ocupar || !qtd(a.n, 0, g.ocupar.extra)) return null;
    const { de, para } = g.ocupar;
    g.tropas[de] -= a.n; g.tropas[para] += a.n; g.ocupar = null;
    if (a.n) ev.push({ k: 'mover', p, de, para, n: a.n });
  } else if (a.k === 'fase') {
    if (g.fase !== 1) return null;
    g.fase = 2;
  } else if (a.k === 'mover') {
    if (g.fase !== 2 || !meu(a.de) || !meu(a.para) || !vizinhos(a.de, a.para, g.mare) || !qtd(a.n, 1, podeSair(g, a.de))) return null;
    g.chegaram[a.para] += a.n;
    g.tropas[a.de] -= a.n; g.tropas[a.para] += a.n;
    ev.push({ k: 'mover', p, de: a.de, para: a.para, n: a.n });
  } else if (a.k === 'fim') {
    if (g.fase === 0) return null;
  } else return null;

  // Ninguém vence antes de todos terem jogado uma vez.
  if (g.rodada > 1 && cumpriu(g, p)) { g.venceu = p; g.ocupar = null; ev.push({ k: 'vitoria', p }); }
  else if (a.k === 'fim' || (a.k === 'por' && g.rodada === 1 && g.fase === 1)) ev.push(...passarVez(g, rnd));
  registrar(g, ev);
  return ev;
}

// O que o jogador p pode ver: missões alheias só aparecem no fim; das cartas alheias, só a quantidade.
const visao = (g, p) => ({ ...g, baralho: null, descarte: null, cartas: g.cartas.map((c, i) => i === p ? c : c.map(() => null)), missoes: g.missoes.map((m, i) => i === p || g.venceu !== null ? m : null) });

if (typeof module !== 'undefined') module.exports = { TERRAS, idTerra, vizinhos, terrasDe, novoJogo, jogar, esgotarTempo, passarVez, visao, MISSOES, CONTINENTES, detalheReforco, textoMissao, ROTAS, trioValido, valorTroca, podeSair, podePor, contDaVez, aPor, progresso, baralhoMissoes };
