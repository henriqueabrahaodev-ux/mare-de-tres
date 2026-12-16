// Gera mapa.js a partir do Natural Earth (domínio público). Só é preciso rodar para mudar a divisão do mapa:
//   npm i --no-save world-atlas@2 topojson-client@3 && node gerar-mapa.js
const fs = require('node:fs'), path = require('node:path');
const { merge, neighbors } = require('topojson-client');
const mundo = require('world-atlas/countries-110m.json');

// [nome, continente, longitude e latitude da ficha, países]
const DIVISAO = [
  ['Groenlândia', 0, -42, 73, 'Greenland'],
  ['Canadá', 0, -108, 58, 'Canada'],
  ['Estados Unidos', 0, -99, 40, 'United States of America'],
  ['México', 0, -103, 24.5, 'Mexico'],
  ['Caribe', 0, -80, 16, 'Guatemala,Belize,Honduras,El Salvador,Nicaragua,Costa Rica,Panama,Cuba,Haiti,Dominican Rep.,Jamaica,Puerto Rico,Bahamas,Trinidad and Tobago'],
  ['Orinoco', 1, -67, 5, 'Colombia,Venezuela,Ecuador,Guyana,Suriname,Guiana Francesa'],
  ['Andes', 1, -71, -14, 'Peru,Bolivia'],
  ['Brasil', 1, -49, -11, 'Brazil'],
  ['Cone Sul', 1, -66, -35, 'Argentina,Chile,Uruguay,Paraguay,Falkland Is.'],
  ['Ilhas Britânicas', 2, -8, 56, 'United Kingdom,Ireland'],
  ['Nórdicos', 2, 16, 64, 'Norway,Sweden,Finland,Denmark,Iceland'],
  ['Europa Ocidental', 2, 0, 45.5, 'France,Spain,Portugal,Belgium,Netherlands,Luxembourg,Germany,Switzerland,Austria'],
  ['Leste Europeu', 2, 33, 52.5, 'Poland,Estonia,Latvia,Lithuania,Belarus,Ukraine,Moldova,Czechia,Slovakia,Hungary'],
  ['Mediterrâneo', 2, 19, 40.5, 'Italy,Slovenia,Croatia,Bosnia and Herz.,Serbia,Montenegro,Kosovo,Albania,Macedonia,Greece,Bulgaria,Romania'],
  ['Magrebe', 3, 5, 29, 'Morocco,W. Sahara,Algeria,Tunisia,Libya'],
  ['Nilo', 3, 30, 20, 'Egypt,Sudan,S. Sudan'],
  ['África Ocidental', 3, -3, 13, "Mauritania,Mali,Niger,Nigeria,Senegal,Gambia,Guinea-Bissau,Guinea,Sierra Leone,Liberia,Côte d'Ivoire,Ghana,Togo,Benin,Burkina Faso"],
  ['Congo', 3, 20, 0, 'Chad,Central African Rep.,Cameroon,Eq. Guinea,Gabon,Congo,Dem. Rep. Congo,Angola'],
  ['Chifre da África', 3, 39, 4, 'Ethiopia,Eritrea,Djibouti,Somalia,Somaliland,Kenya,Uganda,Rwanda,Burundi,Tanzania'],
  ['África Austral', 3, 25, -22, 'Zambia,Malawi,Mozambique,Zimbabwe,Botswana,Namibia,South Africa,Lesotho,eSwatini,Madagascar'],
  ['Rússia', 4, 95, 62, 'Russia'],
  ['Ásia Central', 4, 67, 46, 'Kazakhstan,Uzbekistan,Turkmenistan,Kyrgyzstan,Tajikistan'],
  ['Anatólia', 4, 40, 39.5, 'Turkey,Georgia,Armenia,Azerbaijan,Cyprus,N. Cyprus'],
  ['Arábia', 4, 45, 24, 'Saudi Arabia,Yemen,Oman,United Arab Emirates,Qatar,Kuwait,Iraq,Syria,Jordan,Lebanon,Israel,Palestine'],
  ['Pérsia', 4, 61, 32, 'Iran,Afghanistan,Pakistan'],
  ['Índia', 4, 79, 21, 'India,Nepal,Bhutan,Bangladesh,Sri Lanka'],
  ['China', 4, 104, 33, 'China'],
  ['Mongólia', 4, 104, 46.8, 'Mongolia'],
  ['Extremo Oriente', 4, 134, 37, 'Japan,South Korea,North Korea,Taiwan'],
  ['Sudeste Asiático', 4, 101, 16, 'Myanmar,Thailand,Laos,Vietnam,Cambodia,Malaysia,Brunei'],
  ['Insulíndia', 5, 115, -2, 'Indonesia,Philippines,Timor-Leste'],
  ['Austrália', 5, 134, -25, 'Australia'],
  ['Pacífico Sul', 5, 160, -13, 'Papua New Guinea,New Zealand,Solomon Is.,Vanuatu,New Caledonia,Fiji'],
];

// Projeção de Miller, com a faixa da Europa e do Oriente Médio alargada para caberem as fichas.
const OESTE = -170, LESTE = 192, NORTE = 81, SUL = -56, W = 1400;
const larg = l => l + 17 * Math.tanh((l - 20) / 26);
const miller = f => 1.25 * Math.log(Math.tan(Math.PI / 4 + .4 * f * Math.PI / 180)) * 180 / Math.PI;
const esc = W / (larg(LESTE) - larg(OESTE));
const H = Math.round((miller(NORTE) - miller(SUL)) * esc);
const proj = ([l, f]) => [(larg(l) - larg(OESTE)) * esc, (miller(NORTE) - miller(Math.max(SUL - 4, Math.min(NORTE, f)))) * esc].map(n => +n.toFixed(1));

const { scale: [sx, sy], translate: [tx, ty] } = mundo.transform;
const lonDoAnel = anel => { const a = mundo.arcs[anel[0] < 0 ? ~anel[0] : anel[0]]; return a[0][0] * sx + tx; };
const pedacos = {};
for (const g of mundo.objects.countries.geometries)
  for (const arcs of g.type === 'Polygon' ? [g.arcs] : g.arcs) {
    const guiana = g.properties.name === 'France' && lonDoAnel(arcs[0]) < -20;
    (pedacos[guiana ? 'Guiana Francesa' : g.properties.name] ??= []).push({ type: 'Polygon', arcs });
  }
const usados = new Set();
const regioes = DIVISAO.map(d => d[4].split(',').flatMap(n => { usados.add(n); return pedacos[n] ?? (console.warn('sem dados:', n), []); }));
console.warn('fora do mapa:', Object.keys(pedacos).filter(n => !usados.has(n)).join(', '));

const caminhos = regioes.map((ps, i) => merge(mundo, ps).coordinates.map(aneis => {
  // Rússia e Fiji cruzam a linha de data: os pontos que vêm como -180 continuam para o leste.
  const leste = ['Rússia', 'Pacífico Sul'].includes(DIVISAO[i][0]);
  return aneis.map(a => 'M' + a.slice(0, -1).map(([l, f]) => proj([leste && l < -100 ? l + 360 : l, f]).join(' ')).join('L') + 'Z').join('');
}).join(''));
const fronteiras = neighbors(regioes.map(ps => ({ type: 'MultiPolygon', arcs: ps.map(p => p.arcs) })))
  .flatMap((v, a) => v.filter(b => b > a).map(b => [a, b]));

const mapa = { W, H, terras: DIVISAO.map(([n, c, l, f]) => [n, c, ...proj([l, f])]), fronteiras, caminhos };
fs.writeFileSync(path.join(__dirname, 'mapa.js'), `// Gerado por gerar-mapa.js. Dados: Natural Earth, domínio público.\nconst MAPA = ${JSON.stringify(mapa)};\nif (typeof module !== 'undefined') module.exports = MAPA;\n`);
console.log(W, H, fs.statSync(path.join(__dirname, 'mapa.js')).size, 'bytes');
DIVISAO.forEach((d, i) => console.log(d[0], '->', fronteiras.flatMap(([a, b]) => a === i ? [DIVISAO[b][0]] : b === i ? [DIVISAO[a][0]] : []).join(', ')));
