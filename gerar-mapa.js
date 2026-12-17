// Gera mapa.js a partir do Natural Earth (domínio público). Só é preciso rodar para mudar a divisão do mapa:
//   npm i --no-save world-atlas@2 topojson-client@3 polygon-clipping@0.15 && node gerar-mapa.js
const fs = require('node:fs'), path = require('node:path');
const { feature } = require('topojson-client');
const pc = require('polygon-clipping');
const mundo = require('world-atlas/countries-110m.json');

// [nome, continente, longitude e latitude da ficha, países]. "País#Nome" é a parte do país cortada em CORTES.
const DIVISAO = [
  ['Alasca', 0, -153, 65, 'United States of America#Alasca'],
  ['Groenlândia', 0, -42, 73, 'Greenland'],
  ['Mackenzie', 0, -115, 65, 'Canada#Mackenzie'],
  ['Vancouver', 0, -115, 54.5, 'Canada#Vancouver'],
  ['Labrador', 0, -70, 53.5, 'Canada#Labrador'],
  ['Ottawa', 0, -90, 52, 'Canada#Ottawa'],
  ['Nova York', 0, -87, 38, 'United States of America#Nova York'],
  ['Califórnia', 0, -112, 41, 'United States of America#Califórnia'],
  ['México', 0, -102, 23.5, 'Mexico,Guatemala,Belize,Honduras,El Salvador,Nicaragua,Costa Rica,Panama,Cuba,Haiti,Dominican Rep.,Jamaica,Puerto Rico,Bahamas,Trinidad and Tobago'],
  ['Brasil', 1, -50, -10, 'Brazil'],
  ['Argentina/Uruguai', 1, -64, -33, 'Argentina,Uruguay,Paraguay,Falkland Is.'],
  ['Colômbia/Venezuela', 1, -68, 5.5, 'Colombia,Venezuela,Guyana,Suriname,Guiana Francesa'],
  ['Peru/Bolívia/Chile', 1, -71, -13, 'Peru,Bolivia,Chile,Ecuador'],
  ['Islândia', 2, -18.5, 65, 'Iceland'],
  ['Inglaterra', 2, -3, 54, 'United Kingdom,Ireland'],
  ['Suécia', 2, 16, 63, 'Norway,Sweden,Finland'],
  ['Alemanha', 2, 10.5, 51.5, 'Germany,Netherlands,Belgium,Luxembourg,Switzerland,Austria,Czechia,Denmark'],
  ['Espanha/Portugal/França/Itália', 2, -3.5, 41.5, 'Spain,Portugal,France,Italy'],
  ['Polônia/Iugoslávia', 2, 22, 45.5, 'Poland,Slovakia,Hungary,Slovenia,Croatia,Bosnia and Herz.,Serbia,Montenegro,Kosovo,Albania,Macedonia,Greece,Bulgaria,Romania'],
  ['Moscou', 2, 42, 57, 'Russia#Moscou,Estonia,Latvia,Lithuania,Belarus,Ukraine,Moldova'],
  ['Argélia/Nigéria', 3, 1, 22, "Morocco,W. Sahara,Algeria,Tunisia,Mauritania,Mali,Niger,Nigeria,Senegal,Gambia,Guinea-Bissau,Guinea,Sierra Leone,Liberia,Côte d'Ivoire,Ghana,Togo,Benin,Burkina Faso"],
  ['Egito', 3, 25, 27.5, 'Egypt,Libya'],
  ['Congo', 3, 20, 0, 'Central African Rep.,Cameroon,Eq. Guinea,Gabon,Congo,Dem. Rep. Congo,Rwanda,Burundi'],
  ['Sudão', 3, 34, 11, 'Chad,Sudan,S. Sudan,Ethiopia,Eritrea,Djibouti,Somalia,Somaliland,Kenya,Uganda,Tanzania'],
  ['Madagascar', 3, 46.5, -19.5, 'Madagascar'],
  ['África do Sul', 3, 24, -22, 'Angola,Zambia,Malawi,Mozambique,Zimbabwe,Botswana,Namibia,South Africa,Lesotho,eSwatini'],
  ['Oriente Médio', 4, 45, 30, 'Turkey,Georgia,Armenia,Azerbaijan,Cyprus,N. Cyprus,Saudi Arabia,Yemen,Oman,United Arab Emirates,Qatar,Kuwait,Iraq,Syria,Jordan,Lebanon,Israel,Palestine,Iran'],
  ['Aral', 4, 66, 45, 'Kazakhstan,Uzbekistan,Turkmenistan,Kyrgyzstan,Tajikistan,Afghanistan'],
  ['Omsk', 4, 71, 60, 'Russia#Omsk'],
  ['Dudinka', 4, 96, 64, 'Russia#Dudinka'],
  ['Sibéria', 4, 126, 66, 'Russia#Sibéria'],
  ['Tchita', 4, 115, 54.5, 'Russia#Tchita'],
  ['Mongólia', 4, 103, 46.5, 'Mongolia'],
  ['Vladivostok', 4, 155, 64, 'Russia#Vladivostok'],
  ['China', 4, 104, 34, 'China,Taiwan,South Korea,North Korea'],
  ['Índia', 4, 78, 23, 'India,Pakistan,Nepal,Bhutan,Bangladesh,Sri Lanka'],
  ['Japão', 4, 138, 36.5, 'Japan'],
  ['Vietnã', 4, 101, 16, 'Vietnam,Laos,Cambodia,Thailand,Myanmar,Malaysia#Vietnã'],
  ['Bornéu', 5, 116, 2, 'Indonesia#Bornéu,Malaysia#Bornéu,Brunei,Philippines'],
  ['Sumatra', 5, 101.5, -3, 'Indonesia#Sumatra,Timor-Leste'],
  ['Nova Guiné', 5, 142, -5.5, 'Indonesia#Nova Guiné,Papua New Guinea,Solomon Is.,Vanuatu,New Caledonia,Fiji'],
  ['Austrália', 5, 134, -25, 'Australia,New Zealand'],
];

// Linhas que repartem os países grandes, em [longitude, latitude]. Cada área tira sua parte do que sobrou; a sem área fica com o resto.
const CORTES = {
  'United States of America': [
    ['(Havaí, fora do mapa)', [[-180, 10], [-150, 10], [-150, 30], [-180, 30]]],
    ['Alasca', [[-195, 50], [-129.5, 50], [-129.5, 75], [-195, 75]]],
    ['Califórnia', [[-130, 55], [-97, 55], [-97, 47], [-101.5, 43], [-99.5, 40], [-102, 37], [-100.5, 34], [-102.5, 31.5], [-101, 28], [-101, 20], [-130, 20]]],
    ['Nova York'],
  ],
  Canada: [
    ['Mackenzie', [[-145, 60], [-95, 60], [-88, 59], [-80, 63.2], [-74, 63.1], [-70, 61.6], [-65, 61], [-58, 60.6], [-58, 86], [-145, 86]]],
    ['Vancouver', [[-145, 60.5], [-102, 60.5], [-101, 57], [-103, 54], [-101, 51.5], [-106, 48], [-145, 45]]],
    ['Labrador', [[-79.3, 64], [-79.3, 51.5], [-77.5, 49.5], [-79, 47.5], [-76.5, 45.8], [-74.5, 45], [-74.5, 40], [-50, 40], [-50, 64]]],
    ['Ottawa'],
  ],
  Russia: [
    ['Moscou', [[10, 35], [50, 35], [50, 49], [58, 49], [58.5, 52], [60, 55], [58.5, 58], [60, 62], [62, 65.5], [66, 68], [67, 70], [70, 74], [71, 83], [10, 83]]],
    ['Omsk', [[50, 45], [88.5, 45], [88, 51], [89, 54], [86, 57], [86.5, 60], [82, 63], [83.5, 67], [79, 70], [80, 83], [50, 83]]],
    ['Tchita', [[98, 45], [98.5, 52], [101, 55], [105, 57], [109, 57.5], [113, 60], [119, 59], [124, 60], [129, 57.5], [132, 55], [131.5, 51], [133, 45]]],
    ['Dudinka', [[70, 45], [101, 45], [105, 57], [104, 60], [108, 63], [106, 67], [111, 71], [113, 74], [112, 83], [70, 83]]],
    ['Sibéria', [[100, 57], [132, 55], [136, 58], [139, 61], [144, 62.5], [143, 66], [150, 69], [149, 83], [100, 83]]],
    ['Vladivostok'],
  ],
  // O sul da península fica de fora, para não parecer ligado a Sumatra.
  Malaysia: [['(ponta da península)', [[95, -5], [107, -5], [107, 4.5], [95, 4.5]]], ['Vietnã', [[95, 4], [107, 4], [107, 10], [95, 10]]], ['Bornéu']],
  Indonesia: [
    ['Sumatra', [[90, 10], [106.9, 10], [106.9, -5], [116.5, -5.6], [118, -7.6], [128, -7.6], [128, -14], [90, -14]]],
    ['Bornéu', [[106, 10], [125.5, 10], [125.5, -7], [106, -7]]],
    ['Nova Guiné'],
  ],
};

// Projeção de Miller, com uma lente sobre a Europa: amplia nos dois sentidos para caberem as fichas,
// e o alargamento some em direção ao sul, para a África manter a proporção.
const OESTE = -170, LESTE = 192, NORTE = 79, SUL = -56, W = 1400;
const suave = k => { const x = Math.max(0, Math.min(1, k)); return x * x * (3 - 2 * x); };
const larg = (l, f) => l + 11 * Math.tanh((l - 14) / 20) * (.25 + .75 * suave((f - 18) / 24));
const miller = f => 1.25 * Math.log(Math.tan(Math.PI / 4 + .4 * f * Math.PI / 180)) * 180 / Math.PI;
const alt = f => miller(f) + 9 * Math.tanh((f - 50) / 11);
const esc = W / (larg(LESTE, 60) - larg(OESTE, 60));
const H = Math.round((alt(NORTE) - alt(SUL)) * esc);
const proj = ([l, f]) => [(larg(l, f) - larg(OESTE, 60)) * esc, (alt(NORTE) - alt(Math.max(SUL - 4, Math.min(NORTE, f)))) * esc].map(n => +n.toFixed(1));

// Nomes dos continentes, em [longitude, latitude].
const ROTULOS = [[-146, 30], [-112, -27], [0, 72], [-14, -14], [78, -14], [112, -45]];

// Rússia e Fiji cruzam a linha de data: os pontos que vêm como -180 continuam para o leste.
const pedacos = {};
for (const { properties: { name }, geometry: g } of feature(mundo, mundo.objects.countries).features)
  for (const p of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) {
    const guiana = name === 'France' && p[0][0][0] < -20, leste = name === 'Russia' || name === 'Fiji';
    (pedacos[guiana ? 'Guiana Francesa' : name] ??= []).push(p.map(a => a.map(([l, f]) => [leste && l < -100 ? l + 360 : l, f])));
  }
for (const [pais, areas] of Object.entries(CORTES)) {
  let resto = pc.union(...pedacos[pais].map(p => [p]));
  for (const [nome, area] of areas) {
    pedacos[pais + '#' + nome] = area ? pc.intersection(resto, [area]) : resto;
    if (area) resto = pc.difference(resto, [area]);
  }
}
const usados = new Set(Object.keys(CORTES).flatMap(p => [p, p + '#' + CORTES[p][0][0]]));
// Lago onde Aral, Omsk, Dudinka, Mongólia e China quase se tocam: deixa claro quem não faz fronteira com quem.
const LAGO = [[[83, 49.3], [84.6, 50.5], [87.2, 50.9], [89.6, 50.4], [91.8, 49.4], [91, 48.2], [88.6, 47.4], [85.8, 47.6], [83.8, 48.3]]];
const regioes = DIVISAO.map(d => pc.difference(pc.union(...d[4].split(',').flatMap(n => { usados.add(n); return pedacos[n] ? [pedacos[n]] : (console.warn('sem dados:', n), []); })), LAGO));
console.warn('fora do mapa:', Object.keys(pedacos).filter(n => !usados.has(n)).join(', '));

// O mapa é para jogar: ilhas soltas saem, menos as de quem é só ilha, e cada território da Oceania vira uma ilha só, ampliada e deslocada [escala, dx, dy].
const ILHA_MINIMA = 90, ARQUIPELAGOS = ['Inglaterra', 'Japão'];
const ILHA_UNICA = { Bornéu: [1.85, 40, 2], Sumatra: [1.65, -16, 36], 'Nova Guiné': [1.6, 62, -8], Austrália: [1.05, 24, 26] };
const area = a => Math.abs(a.reduce((s, [x, y], i) => { const [u, v] = a[(i + 1) % a.length]; return s + x * v - u * y; }, 0)) / 2;
const centro = a => [0, 1].map(k => (Math.min(...a.map(p => p[k])) + Math.max(...a.map(p => p[k]))) / 2);
const brutos = regioes.map(r => r.flatMap(p => p.map(a => a.slice(0, -1).map(proj))));
// Pedaço pequeno encostado em outro território não é ilha: faz parte da fronteira.
const encosta = (a, i) => brutos.some((r, j) => j !== i && r.some(b => a.some(p => b.some(q => p[0] === q[0] && p[1] === q[1]))));
const aneis = brutos.map((r, i) => {
  const todos = r.sort((a, b) => area(b) - area(a)), unica = ILHA_UNICA[DIVISAO[i][0]];
  if (!unica) return todos.filter((a, k) => k === 0 || area(a) >= ILHA_MINIMA && ARQUIPELAGOS.includes(DIVISAO[i][0]) || area(a) > 2 && encosta(a, i));
  const [k, dx, dy] = unica, [cx, cy] = centro(todos[0]);
  return [todos[0].map(([x, y]) => [cx + (x - cx) * k + dx, cy + (y - cy) * k + dy].map(n => +n.toFixed(1)))];
});
const caminhos = aneis.map(r => r.map(a => 'M' + a.map(p => p.join(' ')).join('L') + 'Z').join(''));

// Vizinhos: territórios cujas bordas correm juntas por pelo menos 5 px.
const bordas = aneis.map(r => {
  const s = new Set();
  for (const a of r) a.forEach(([x, y], i) => {
    const [u, v] = a[(i + 1) % a.length], n = Math.max(1, Math.ceil(Math.hypot(u - x, v - y) * 2));
    for (let k = 0; k < n; k++) s.add(Math.round(x + (u - x) * k / n) + ',' + Math.round(y + (v - y) * k / n));
  });
  return s;
});
const fronteiras = DIVISAO.flatMap((_, a) => DIVISAO.flatMap((_, b) => b > a && [...bordas[a]].filter(p => bordas[b].has(p)).length >= 5 ? [[a, b]] : []));

const mapa = { W, H, rotulos: ROTULOS.map(proj), terras: DIVISAO.map(([n, c, l, f], i) => [n, c, ...ILHA_UNICA[n] ? centro(aneis[i][0]).map(Math.round) : proj([l, f])]), fronteiras, caminhos };
fs.writeFileSync(path.join(__dirname, 'mapa.js'), `// Gerado por gerar-mapa.js. Dados: Natural Earth, domínio público.\nconst MAPA = ${JSON.stringify(mapa)};\nif (typeof module !== 'undefined') module.exports = MAPA;\n`);
console.log(W, H, fs.statSync(path.join(__dirname, 'mapa.js')).size, 'bytes');
DIVISAO.forEach((d, i) => console.log(d[0], '->', fronteiras.flatMap(([a, b]) => a === i ? [DIVISAO[b][0]] : b === i ? [DIVISAO[a][0]] : []).join(', ')));
