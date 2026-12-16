// Regras do Maré de Três, sem interface: rodam no navegador de quem criou a sala e nos testes.
const mapa = typeof MAPA !== 'undefined' ? MAPA : require('./mapa.js');
const TERRAS = mapa.terras; // [nome, continente, x, y]
const CONTINENTES = [
  { nome: 'América do Norte', bonus: 4 }, { nome: 'América do Sul', bonus: 3 }, { nome: 'Europa', bonus: 4 },
  { nome: 'África', bonus: 5 }, { nome: 'Ásia', bonus: 8 }, { nome: 'Oceania', bonus: 2 },
];
const idTerra = nome => {
  const i = TERRAS.findIndex(t => t[0] === nome);
  if (i < 0) throw new Error('Território inexistente: ' + nome);
  return i;
};
// [de, para, maré]: 0 = sempre aberta, 1 = só na maré alta, 2 = só na maré baixa
const ROTAS = [
  ['Groenlândia', 'Canadá', 0], ['Groenlândia', 'Nórdicos', 0], ['Ilhas Britânicas', 'Europa Ocidental', 0], ['Ilhas Britânicas', 'Nórdicos', 0],
  ['Europa Ocidental', 'Magrebe', 0], ['Brasil', 'África Ocidental', 0], ['Arábia', 'Chifre da África', 0], ['Austrália', 'Insulíndia', 0],
  ['Austrália', 'Pacífico Sul', 0], ['Rússia', 'Estados Unidos', 0],
  ['Canadá', 'Ilhas Britânicas', 1], ['Cone Sul', 'África Austral', 1], ['Índia', 'Chifre da África', 1], ['Extremo Oriente', 'Pacífico Sul', 1],
  ['Caribe', 'Magrebe', 2], ['Mediterrâneo', 'Nilo', 2], ['África Austral', 'Austrália', 2], ['Extremo Oriente', 'Estados Unidos', 2],
].map(([a, b, m]) => [idTerra(a), idTerra(b), m]);
const MISSOES = [
  { nome: 'Rota da Seda', lista: ['China', 'Mongólia', 'Ásia Central', 'Pérsia', 'Anatólia', 'Arábia', 'Mediterrâneo'] },
  { nome: 'Rota das Especiarias', lista: ['Insulíndia', 'Sudeste Asiático', 'Índia', 'Arábia', 'Nilo', 'Chifre da África', 'África Austral'] },
  { nome: 'Volta do Atlântico', lista: ['Caribe', 'Orinoco', 'Brasil', 'África Ocidental', 'Magrebe', 'Europa Ocidental', 'Ilhas Britânicas'] },
  { nome: 'Anel do Pacífico', lista: ['Canadá', 'Estados Unidos', 'México', 'Andes', 'Pacífico Sul', 'Austrália', 'Extremo Oriente'] },
  { nome: 'Passagem do Norte', lista: ['Groenlândia', 'Canadá', 'Ilhas Britânicas', 'Nórdicos', 'Leste Europeu', 'Rússia', 'Mongólia'] },
  { nome: 'Senhor dos Mares', rotas: 7 }, { nome: 'Embaixadas', porContinente: 2 },
].map(m => m.lista ? { nome: m.nome, lista: m.lista.map(idTerra) } : m);
const META_GERAL = 21, PEROLAS = 3, TROPAS_PEROLAS = 6;

const textoMissao = m => m.lista ? `${m.nome}: domine ${m.lista.slice(0, -1).map(t => TERRAS[t][0]).join(', ')} e ${TERRAS[m.lista.at(-1)][0]}`
  : m.rotas ? `${m.nome}: domine as duas pontas de ${m.rotas} rotas do mar, abertas ou fechadas`
  : `${m.nome}: tenha ${m.porContinente} territórios com 2 tropas ou mais em cada continente`;

const par = (p, q, a, b) => p === a && q === b || p === b && q === a;
const vizinhos = (a, b, mare) => mapa.fronteiras.some(([p, q]) => par(p, q, a, b)) ||
  ROTAS.some(([p, q, m]) => (m === 0 || m === mare) && par(p, q, a, b));
const terrasDe = (g, p) => g.dono.flatMap((d, t) => d === p ? [t] : []);
const temContinente = (g, p, i) => TERRAS.every((t, k) => t[1] !== i || g.dono[k] === p);
const reforco = (g, p) => Math.max(3, Math.floor(terrasDe(g, p).length / 2)) +
  CONTINENTES.reduce((s, c, i) => s + (temContinente(g, p, i) ? c.bonus : 0), 0);

function embaralhar(v, rnd) {
  for (let i = v.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [v[i], v[j]] = [v[j], v[i]]; }
  return v;
}

function novoJogo(rnd = Math.random) {
  const g = {
    dono: embaralhar(TERRAS.map((_, i) => i % 3), rnd), tropas: TERRAS.map(() => 2),
    missoes: embaralhar([...MISSOES], rnd).slice(0, 3), perolas: [0, 0, 0],
    vez: Math.floor(rnd() * 3), fase: 0, mare: 1, rodada: 1, sobra: 0, conquistou: false, ocupar: null, venceu: null,
  };
  g.sobra = reforco(g, g.vez);
  return g;
}

function cumpriu(g, p) {
  const t = terrasDe(g, p), m = g.missoes[p];
  return t.length >= META_GERAL || (m.lista ? m.lista.every(k => g.dono[k] === p)
    : m.rotas ? ROTAS.filter(([a, b]) => g.dono[a] === p && g.dono[b] === p).length >= m.rotas
    : CONTINENTES.every((_, c) => t.filter(k => TERRAS[k][1] === c && g.tropas[k] > 1).length >= m.porContinente));
}

function passarVez(g) {
  const ev = [], p = g.vez;
  if (g.conquistou) g.perolas[p]++;
  let n = p;
  do n = (n + 1) % 3; while (!terrasDe(g, n).length);
  if (n <= p) { g.rodada++; g.mare = 3 - g.mare; ev.push({ k: 'mare', mare: g.mare }); }
  Object.assign(g, { vez: n, fase: 0, conquistou: false, ocupar: null, sobra: reforco(g, n) });
  ev.push({ k: 'vez', p: n });
  return ev;
}

// Aplica a jogada `a` do jogador `p`. Devolve os eventos para animar, ou null se a jogada não vale.
function jogar(g, p, a, rnd = Math.random) {
  if (g.venceu !== null || p !== g.vez || !a || (g.ocupar && a.k !== 'ocupar')) return null;
  const meu = t => Number.isInteger(t) && g.dono[t] === p;
  const qtd = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  const ev = [];
  if (a.k === 'por') {
    if (g.fase !== 0 || !meu(a.t) || !qtd(a.n, 1, g.sobra)) return null;
    g.tropas[a.t] += a.n; g.sobra -= a.n;
    if (!g.sobra) g.fase = 1;
    ev.push({ k: 'por', p, t: a.t, n: a.n });
  } else if (a.k === 'perolas') {
    if (g.fase !== 0 || g.perolas[p] < PEROLAS) return null;
    g.perolas[p] -= PEROLAS; g.sobra += TROPAS_PEROLAS;
    ev.push({ k: 'perolas', p });
  } else if (a.k === 'atacar') {
    const { de, para } = a;
    if (g.fase !== 1 || !meu(de) || !Number.isInteger(para) || !TERRAS[para] || meu(para) || !vizinhos(de, para, g.mare) || g.tropas[de] < 2) return null;
    const rola = n => Array.from({ length: n }, () => 1 + Math.floor(rnd() * 6)).sort((x, y) => y - x);
    const e = { k: 'batalha', p, alvo: g.dono[para], de, para, pa: 0, pd: 0, venceu: false };
    do {
      e.a = rola(Math.min(3, g.tropas[de] - 1)); e.d = rola(Math.min(2, g.tropas[para]));
      for (let i = 0; i < Math.min(e.a.length, e.d.length); i++)
        if (e.a[i] > e.d[i]) { g.tropas[para]--; e.pd++; } else { g.tropas[de]--; e.pa++; }
    } while (a.tudo === true && g.tropas[para] && g.tropas[de] > 1);
    if (!g.tropas[para]) {
      const alvo = g.dono[para];
      e.venceu = true; g.dono[para] = p; g.tropas[para] = 1; g.tropas[de]--; g.conquistou = true;
      if (g.tropas[de] > 1) g.ocupar = { de, para };
      if (!terrasDe(g, alvo).length) { g.perolas[p] += g.perolas[alvo]; g.perolas[alvo] = 0; }
    }
    ev.push(e);
  } else if (a.k === 'ocupar') {
    if (!g.ocupar || !qtd(a.n, 0, g.tropas[g.ocupar.de] - 1)) return null;
    const { de, para } = g.ocupar;
    g.tropas[de] -= a.n; g.tropas[para] += a.n; g.ocupar = null;
    if (a.n) ev.push({ k: 'mover', p, de, para, n: a.n });
  } else if (a.k === 'fase') {
    if (g.fase !== 1) return null;
    g.fase = 2;
  } else if (a.k === 'mover') {
    if (g.fase !== 2 || !meu(a.de) || !meu(a.para) || !vizinhos(a.de, a.para, g.mare) || !qtd(a.n, 1, g.tropas[a.de] - 1)) return null;
    g.tropas[a.de] -= a.n; g.tropas[a.para] += a.n;
    ev.push({ k: 'mover', p, de: a.de, para: a.para, n: a.n });
  } else if (a.k === 'fim') {
    if (g.fase === 0) return null;
  } else return null;

  if (cumpriu(g, p)) { g.venceu = p; g.ocupar = null; ev.push({ k: 'vitoria', p }); }
  else if (a.k === 'mover' || a.k === 'fim') ev.push(...passarVez(g));
  return ev;
}

// O que o jogador p pode ver: missões alheias só aparecem no fim.
const visao = (g, p) => ({ ...g, missoes: g.missoes.map((m, i) => i === p || g.venceu !== null ? m : null) });

if (typeof module !== 'undefined') module.exports = { TERRAS, idTerra, vizinhos, terrasDe, novoJogo, jogar, passarVez, visao };
