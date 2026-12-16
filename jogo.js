'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const CORES = ['#f2543d', '#ffc53a', '#7a4bd0'];
const FASES = ['Reforçar', 'Atacar', 'Deslocar'];
const parado = () => document.hidden || matchMedia('(prefers-reduced-motion:reduce)').matches;
const espera = ms => new Promise(r => setTimeout(r, parado() ? 0 : ms));
// O prazo extra garante que a fila ande mesmo se a aba for para segundo plano no meio da animação.
const anima = (el, quadros, ms, op = {}) => parado() || !el ? Promise.resolve()
  : Promise.race([el.animate(quadros, { duration: ms, easing: 'ease-in-out', ...op }).finished.catch(() => {}), espera(ms + (op.delay || 0) + 250)]);
const guarda = {
  ler(k) { try { return localStorage.getItem('mdt:' + k); } catch { return null; } },
  por(k, v) { try { localStorage.setItem('mdt:' + k, v); } catch { /* sem armazenamento: só perde a retomada */ } },
};
const codigo = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
function avisar(t) { const a = $('#aviso'); a.textContent = t; a.classList.add('on'); clearTimeout(avisar.t); avisar.t = setTimeout(() => a.classList.remove('on'), 3200); }

/* ---------- mapa ---------- */
// Cada jogador tem cor e formato próprios, para não depender só da cor.
const FORMAS = ['<circle class="fundo" r="21"/>', '<rect class="fundo" x="-19" y="-19" width="38" height="38" rx="6"/>', '<path class="fundo" d="M0-26 25 0 0 26-25 0Z"/>'];
const brasao = p => `<svg viewBox="-30 -30 60 60" aria-hidden="true"><g fill="${CORES[p]}" stroke="#143238" stroke-width="5">${FORMAS[p].replace('class="fundo"', '')}</g></svg>`;
const DESENHOS = {
  pinheiro: '<path d="M-2 0V-6H2V0Z" fill="#6d4426"/><g class="copa"><path d="M-9-5 0-19 9-5Z" fill="#23734a"/><path d="M-7-13 0-26 7-13Z" fill="#3a9a63"/></g>',
  arvore: '<path d="M-2 0V-11H2V0Z" fill="#6d4426"/><g class="copa"><circle cx="-6" cy="-13" r="7" fill="#2c8a4b"/><circle cx="6" cy="-13" r="7" fill="#2c8a4b"/><circle cy="-19" r="8" fill="#48b065"/></g>',
  montanha: '<path d="M-16 0-4-22 4-11 9-17 18 0Z" fill="#6b5f63"/><path d="M-8-14-4-22 0-16-3-13-5-15Z" fill="#fff"/>',
  vulcao: '<circle class="fumaca" cx="0" cy="-21" r="5" fill="#fff"/><path d="M-15 0-4-19H4L15 0Z" fill="#5b4a4a"/><path d="M-4-19H4L2-12-1-15-3-11Z" fill="#ff7a2e"/>',
  piramide: '<path d="M-14 0 0-20 14 0Z" fill="#f7dd8a"/><path d="M0-20 14 0H3Z" fill="#c99b3c"/>',
  gelo: '<path d="M-12 0-8-13-2-6 2-20 12 0Z" fill="#e8fbff"/><path d="M2-20 12 0H3Z" fill="#8fd0e2"/>',
};
const ENFEITES = [['gelo', 470, 66], ['pinheiro', 190, 165], ['pinheiro', 335, 160], ['montanha', 212, 232], ['arvore', 458, 416], ['montanha', 388, 440], 
  ['piramide', 765, 285], ['arvore', 754, 384], ['montanha', 985, 258], ['pinheiro', 985, 120], ['pinheiro', 1150, 130], ['vulcao', 1150, 385], ['arvore', 1235, 450]];
const svg = $('#svg');
const pos = t => [TERRAS[t][2], TERRAS[t][3]];

// Trechos de uma viagem; as do Pacífico saem por um lado do mapa e voltam pelo outro.
const PACIFICO = ['Rússia-Estados Unidos', 'Extremo Oriente-Estados Unidos'].map(s => s.split('-').map(idTerra).sort().join());
function trechos(a, b) {
  const p = pos(a), q = pos(b);
  if (!PACIFICO.includes([a, b].sort().join())) return [[p, q]];
  const y = (p[1] + q[1]) / 2, [sai, volta] = p[0] > q[0] ? [MAPA.W + 20, -20] : [-20, MAPA.W + 20];
  return [[p, [sai, y]], [[volta, y], q]];
}

function desenharMapa() {
  const { W, H, caminhos } = MAPA;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const ondas = Array.from({ length: 44 }, (_, i) => `<path class="espuma" style="animation-delay:${-i * .7}s" d="M${(i * 397) % W} ${(i * 211) % H}q9-9 18 0t18 0"/>`).join('');
  const rotas = ROTAS.map(([a, b]) => '<path class="rota" d="' + trechos(a, b).map(([[x, y], [u, v]]) =>
    `M${x} ${y}Q${(x + u) / 2 + (v - y) * .1} ${(y + v) / 2 - (u - x) * .1} ${u} ${v}`).join('') + '"/>').join('');
  const camada = (cl, extra = '') => `<g class="${cl}" ${extra}>${caminhos.map(d => `<path d="${d}"/>`).join('')}</g>`;
  const terras = TERRAS.map((_, t) => `<g class="terra" data-t="${t}" role="button" tabindex="0"><path class="chao" d="${caminhos[t]}" fill="#f3dfae"/></g>`).join('');
  const enfeites = ENFEITES.map(([d, x, y]) => `<g transform="translate(${x} ${y})">${DESENHOS[d]}</g>`).join('');
  const fichas = TERRAS.map(([nome, , x, y], t) => `<g class="marca" data-m="${t}" transform="translate(${x} ${y})"><g class="salto"><g class="ficha"></g><text class="num"></text></g><text class="nm" y="29">${nome}</text></g>`).join('');
  svg.innerHTML = `${ondas}<g class="baleia"><path d="M520 480c-6-26-34-30-44-22 12 4 18 14 24 22-6 10-8 18-6 28h26c2-10 0-18-6-28 6-8 12-18 24-22-10-8-34-4-38 22Z" fill="#0b5f6b"/></g>
    ${camada('raso')}<g id="rotas">${rotas}</g>${camada('penha', 'transform="translate(0 6)"')}${terras}<g pointer-events="none">${enfeites}</g><g id="barcos" pointer-events="none"></g><g id="fichas">${fichas}</g>
    <g pointer-events="none"><path class="gaivota" d="M0 ${H * .3}q12-14 20 0 8-14 20 0"/><path class="gaivota" style="animation-delay:-9s" d="M0 ${H * .7}q12-14 20 0 8-14 20 0"/></g>`;
}
const marcaEl = t => svg.querySelector(`[data-m="${t}"]`);
// No celular o mapa é mais largo que a tela: leva a rolagem até o lugar da ação.
function focar(...ts) {
  const m = $('#rolo'), k = svg.clientWidth / MAPA.W, x = ts.reduce((s, t) => s + pos(t)[0], 0) / ts.length * k;
  if (svg.clientWidth > m.clientWidth) m.scrollTo({ left: x - m.clientWidth / 2, behavior: parado() ? 'auto' : 'smooth' });
}
const terraEl = t => svg.querySelector(`[data-t="${t}"]`);
function naTela(t) { const [x, y] = pos(t), p = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM()); return [p.x, p.y]; }

function pintarTerra(t, dono, tropas) {
  const el = terraEl(t);
  el.querySelector('.chao').setAttribute('fill', CORES[dono]);
  const m = marcaEl(t);
  m.querySelector('.ficha').innerHTML = FORMAS[dono];
  m.querySelector('.num').textContent = tropas;
  m.classList.toggle('missao', !!E.g.missoes[E.seat]?.lista?.includes(t));
  el.setAttribute('aria-label', `${TERRAS[t][0]}, ${CONTINENTES[TERRAS[t][1]].nome}, de ${nome(dono)}, ${tropas} tropas`);
}

/* ---------- efeitos ---------- */
const tela = $('#efeitos'), ctx = tela.getContext('2d');
let faiscas = [], rodando = false;
function estourar(x, y, cores, n, forca = 6) {
  if (parado()) return;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 7, v = forca * (.3 + Math.random());
    faiscas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - forca * .6, r: 3 + Math.random() * 6, c: cores[i % cores.length], l: 1, g: Math.random() * 6 });
  }
  if (rodando) return;
  rodando = true; tela.width = innerWidth; tela.height = innerHeight;
  let antes = performance.now();
  requestAnimationFrame(function quadro(t) {
    const k = Math.min((t - antes) / 16.7, 3); antes = t;
    ctx.clearRect(0, 0, tela.width, tela.height);
    faiscas = faiscas.filter(f => (f.l -= .014 * k) > 0);
    for (const f of faiscas) {
      f.vy += .2 * k; f.x += f.vx * k; f.y += f.vy * k; f.g += .15 * k;
      ctx.save(); ctx.globalAlpha = Math.min(1, f.l * 2); ctx.fillStyle = f.c; ctx.translate(f.x, f.y); ctx.rotate(f.g);
      ctx.fillRect(-f.r / 2, -f.r / 2, f.r, f.r * .7); ctx.restore();
    }
    if (faiscas.length) requestAnimationFrame(quadro); else { rodando = false; ctx.clearRect(0, 0, tela.width, tela.height); }
  });
}
async function velejar(de, para, p) {
  if (parado()) return;
  for (const [p1, p2] of trechos(de, para)) await navegar(p1, p2, p);
}
async function navegar([x, y], [u, v], p) {
  const lado = u < x ? -1 : 1;
  const b = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  b.innerHTML = `<g transform="scale(${lado} 1)"><path d="M-22 4H22L14 17H-14Z" fill="#6d3f20" stroke="#143238" stroke-width="3"/><path d="M-1 2V-34" stroke="#143238" stroke-width="3"/><path d="M2-33Q24-18 20-2H2Z" fill="${CORES[p]}" stroke="#143238" stroke-width="2.5"/><path d="M-4-28Q-18-14-16-2H-4Z" fill="#fff" stroke="#143238" stroke-width="2.5"/></g>`;
  $('#barcos').append(b);
  const em = (k, r) => ({ transform: `translate(${x + (u - x) * k}px,${y + (v - y) * k - Math.sin(k * Math.PI) * 24}px) rotate(${r}deg)` });
  await anima(b, [em(0, 0), em(.25, -8), em(.5, 7), em(.75, -6), em(1, 0)], 850);
  b.remove();
}
const sacudir = t => anima(terraEl(t), [0, -9, 9, -7, 6, 0].map(n => ({ transform: `translateX(${n}px)` })), 380);
const saltar = t => anima(marcaEl(t).querySelector('.salto'), [{ transform: 'scale(1)' }, { transform: 'scale(1.6)' }, { transform: 'scale(.95)' }, { transform: 'scale(1)' }], 480);
async function faixa(texto, cor, ms = 1250) {
  const f = $('#faixa'); f.textContent = texto; f.style.setProperty('--c', cor); f.classList.toggle('claro', cor === CORES[1]);
  if (parado()) return;
  f.style.visibility = 'visible';
  await anima(f, [{ transform: 'translateX(-105%) skewX(-12deg)' }, { transform: 'none', offset: .25 }, { transform: 'none', offset: .75 }, { transform: 'translateX(105%) skewX(-12deg)' }], ms);
  f.style.visibility = 'hidden';
}
const PINTAS = [, [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
const LADOS = { 1: '', 6: 'rotateY(180deg)', 2: 'rotateY(90deg)', 5: 'rotateY(-90deg)', 3: 'rotateX(90deg)', 4: 'rotateX(-90deg)' };
const GIRO = { 1: [0, 0], 6: [0, 180], 2: [0, -90], 5: [0, 90], 3: [-90, 0], 4: [90, 0] };
const dado = v => `<div class="dado" data-v="${v}">${Object.entries(LADOS).map(([n, l]) =>
  `<div style="transform:${l} translateZ(var(--m))">${PINTAS[n].map(i => `<u style="grid-area:${1 + (i / 3 | 0)}/${1 + i % 3}"></u>`).join('')}</div>`).join('')}</div>`;
async function rolarDados(e) {
  const caixa = $('#dados');
  const lado = (p, titulo, v) => `<div class="lado" style="--c:${CORES[p]}">${titulo} ${esc(nome(p))}<div class="fila">${v.map(dado).join('')}</div></div>`;
  caixa.innerHTML = `<div class="lados">${lado(e.p, 'Ataque:', e.a)}${lado(e.alvo, 'Defesa:', e.d)}</div><div id="placar"></div>`;
  caixa.style.setProperty('--m', caixa.querySelector('.dado').clientWidth / 2 + 'px');
  caixa.style.visibility = 'visible';
  anima(caixa, [{ transform: 'translateY(140%)' }, { transform: 'none' }], 300, { easing: 'cubic-bezier(.2,1.5,.4,1)' });
  await Promise.all([...caixa.querySelectorAll('.dado')].map((d, i) => {
    const [x, y] = GIRO[d.dataset.v];
    d.style.transform = `rotateX(${x}deg) rotateY(${y}deg)`;
    return anima(d, [{ transform: `translateY(-130px) rotateX(${x + 900}deg) rotateY(${y - 720}deg)` }, { transform: `translateY(0) rotateX(${x + 200}deg) rotateY(${y - 160}deg)`, offset: .6 },
      { transform: `translateY(-22px) rotateX(${x + 70}deg) rotateY(${y - 50}deg)`, offset: .8 }, { transform: `translateY(0) rotateX(${x}deg) rotateY(${y}deg)` }], 900 + i * 90, { easing: 'linear' });
  }));
  $('#placar').textContent = `Ataque perdeu ${e.pa}, defesa perdeu ${e.pd}`;
  await espera(900);
  caixa.style.visibility = 'hidden';
}
async function animar(e, g) {
  const cor = CORES[e.p];
  if (e.k === 'inicio') {
    focar(idTerra('Magrebe'));
    TERRAS.forEach((_, t) => pintarTerra(t, g.dono[t], g.tropas[t]));
    const op = t => ({ delay: t * 45, fill: 'backwards' });
    await Promise.all(TERRAS.flatMap((_, t) => [anima(marcaEl(t), [{ opacity: 0 }, { opacity: 0, offset: .7 }, { opacity: 1 }], 620, op(t)), anima(terraEl(t), [{ transform: 'translateY(-320px) scale(.3)', opacity: 0 }, { transform: 'translateY(12px) scale(1.12)', opacity: 1, offset: .75 }, { transform: 'none', opacity: 1 }], 620, op(t))]));
  } else if (e.k === 'por') {
    if (e.p !== E.seat) focar(e.t);
    pintarTerra(e.t, g.dono[e.t], g.tropas[e.t]);
    const [x, y] = naTela(e.t); estourar(x, y, [cor, '#fff'], 14, 4); saltar(e.t);
    await espera(160);
  } else if (e.k === 'perolas') {
    for (let i = 0; i < 4; i++) estourar(innerWidth * (.2 + .2 * i), innerHeight * .4, ['#fff', '#ffe9f2', '#bdeff0'], 26, 7);
    await faixa(`${nome(e.p)} trocou pérolas por tropas`, cor);
  } else if (e.k === 'batalha') {
    terraEl(e.de).classList.add('sel'); terraEl(e.para).classList.add('mira');
    focar(e.de, e.para);
    await velejar(e.de, e.para, e.p);
    const [x, y] = naTela(e.para);
    estourar(x, y, ['#fff', '#b9f3ee', '#ff9c3d'], 34, 7); sacudir(e.para);
    await rolarDados(e);
    if (e.pd) { estourar(x, y, ['#ff7a2e', '#ffd34d', '#5b4a4a'], 40, 8); sacudir(e.para); }
    if (e.pa) { const [a, b] = naTela(e.de); estourar(a, b, ['#ff7a2e', '#5b4a4a'], 24, 6); sacudir(e.de); }
    pintarTerra(e.de, e.p, g.tropas[e.de]); pintarTerra(e.para, g.dono[e.para], g.tropas[e.para]);
    if (e.venceu) { estourar(x, y, [cor, '#fff', '#ffe873'], 80, 10); saltar(e.para); await faixa(`${nome(e.p)} tomou ${TERRAS[e.para][0]}!`, cor, 1100); }
    else await espera(250);
  } else if (e.k === 'mover') {
    await velejar(e.de, e.para, e.p);
    pintarTerra(e.de, e.p, g.tropas[e.de]); pintarTerra(e.para, e.p, g.tropas[e.para]); saltar(e.para);
  } else if (e.k === 'mare') {
    anima($('#onda'), [{ transform: 'none' }, { transform: 'translateX(310%)' }], 1900);
    await espera(350); pintarRotas(e.mare);
    await faixa(e.mare === 1 ? 'A maré subiu!' : 'A maré baixou!', '#0b5f6b', 1500);
  } else if (e.k === 'vez') {
    await faixa(e.p === E.seat ? 'Sua vez!' : `Vez de ${nome(e.p)}`, cor);
  } else if (e.k === 'vitoria') {
    for (let i = 0; i < 9; i++) { estourar(innerWidth * (.1 + Math.random() * .8), innerHeight * (.15 + Math.random() * .4), [...CORES, '#fff'], 60, 11); await espera(230); }
  }
}

/* ---------- estado e fila ---------- */
let E = null;          // último estado mostrado: {seat, jogadores, g}
let fila = [], ocupado = false, sel = null, alvo = null;
const nome = p => E?.jogadores[p]?.nome ?? '…';

async function receber(m) {
  fila.push(m);
  if (ocupado) return;
  ocupado = true;
  while (fila.length) {
    const n = fila.shift(), comecou = !E?.g && n.g;
    E = n;
    try {
      if (n.g) {
        $('#topo').hidden = $('#barra').hidden = false;
        $('#capa').replaceChildren();
        if (comecou) { pintarTopo(); $('#barra').innerHTML = ''; }
        if (fila.length < 4) for (const e of comecou ? [{ k: 'inicio', p: 0 }, { k: 'vez', p: n.g.vez }] : n.ev || []) await animar(e, n.g);
      }
    } catch (erro) { console.error(erro); }
    if (n.ev?.length || comecou) sel = alvo = null;
    // Depois de um ataque sem conquista, mantém a mira para repetir com um toque.
    const b = n.ev?.find(e => e.k === 'batalha');
    if (b && !b.venceu && b.p === n.seat && n.g.tropas[b.de] > 1) { sel = b.de; alvo = b.para; }
    if (!fila.length) ocupado = false;
    pintar();
  }
}
const minhaVez = () => !ocupado && E?.g && E.g.venceu === null && E.g.vez === E.seat;
function agir(a) { if (minhaVez()) enviar({ t: 'acao', a }); }

function pintarRotas(mare) { [...$('#rotas').children].forEach((r, i) => r.classList.toggle('fechada', ROTAS[i][2] !== 0 && ROTAS[i][2] !== mare)); }
function pintarTopo() {
  const g = E.g;
  $('#jogadores').innerHTML = E.jogadores.map((j, p) => {
    const t = terrasDe(g, p);
    return `<div class="jog ${g.vez === p ? 'vez' : ''} ${j.on ? '' : 'fora'}" style="--c:${CORES[p]}">${brasao(p)}<strong>${esc(j.nome)}${p === E.seat ? ' (você)' : ''}</strong>
      <small>${j.on ? `${t.length} terras, ${t.reduce((s, k) => s + g.tropas[k], 0)} tropas, ${g.perolas[p]} pérola${g.perolas[p] === 1 ? '' : 's'}` : 'desconectado'}</small></div>`;
  }).join('');
  $('#mare').innerHTML = `<b>Maré ${g.mare === 1 ? 'alta' : 'baixa'}</b> <span>rodada ${Number(g.rodada)}</span>`;
}
const alcance = (de, meus) => TERRAS.flatMap((_, t) => (E.g.dono[t] === E.seat) === meus && vizinhos(de, t, E.g.mare) ? [t] : []);
const faixaN = (min, max) => `<input type="range" id="qtd" min="${min}" max="${max}" value="${max}" aria-label="Quantidade de tropas"><output>${max}</output>`;
const btn = (a, txt, cl = '') => `<button data-a="${a}" class="${cl}">${txt}</button>`;

function pintar() {
  if (!E) return;
  if (!E.g) return pintarSala();
  const g = E.g, eu = E.seat, minha = minhaVez();
  TERRAS.forEach((_, t) => pintarTerra(t, g.dono[t], g.tropas[t]));
  pintarRotas(g.mare); pintarTopo();
  const alvos = minha && sel !== null && !g.ocupar ? alcance(sel, g.fase === 2) : [];
  TERRAS.forEach((_, t) => {
    const c = terraEl(t).classList;
    c.toggle('sel', t === sel); c.toggle('mira', t === alvo); c.toggle('alvo', alvos.includes(t) && alvo === null);
    c.toggle('apagada', alvos.length > 0 && t !== sel && !alvos.includes(t));
    if (alvos.includes(t) || t === sel) terraEl(t).parentNode.insertBefore(terraEl(t), $('#barcos').previousElementSibling);
  });
  const n = t => TERRAS[t][0];
  let titulo, texto, acoes = '';
  if (g.venceu !== null) {
    titulo = g.venceu === eu ? 'Você venceu!' : `${nome(g.venceu)} venceu!`;
    texto = g.missoes.map((m, p) => `${nome(p)}: ${textoMissao(m)}`).join('. ') + '.';
    if (eu === 0) acoes = btn('revanche', 'Jogar de novo', 'ouro');
  } else if (!minha) {
    titulo = `Vez de ${nome(g.vez)}`;
    texto = E.jogadores[g.vez].on ? `Fase: ${FASES[g.fase].toLowerCase()}. Acompanhe o mapa.` : 'A conexão caiu. A partida continua quando a pessoa reabrir o link.';
    if (eu === 0 && !E.jogadores[g.vez].on) acoes = btn('pular', 'Pular a vez');
  } else if (g.ocupar) {
    titulo = `${n(g.ocupar.para)} é sua!`; texto = `Quantas tropas extras saem de ${n(g.ocupar.de)}?`;
    acoes = faixaN(0, g.tropas[g.ocupar.de] - 1) + btn('ocupar', 'Enviar', 'ouro');
  } else if (g.fase === 0) {
    titulo = `Reforçar: ${g.sobra} tropa${g.sobra === 1 ? '' : 's'}`;
    texto = sel === null ? 'Toque em um território seu.' : `Quantas vão para ${n(sel)}?`;
    if (sel !== null) acoes = faixaN(1, g.sobra) + btn('por', 'Colocar', 'ouro');
    if (g.perolas[eu] >= PEROLAS) acoes += btn('perolas', `Trocar ${PEROLAS} pérolas por ${TROPAS_PEROLAS} tropas`, 'leve');
  } else if (g.fase === 1) {
    titulo = 'Atacar';
    texto = sel === null ? 'Toque em um território seu com 2 tropas ou mais.' : alvo === null ? (alvos.length ? `De ${n(sel)} para onde? Toque em um alvo piscando.` : `${n(sel)} não alcança nenhum inimigo.`)
      : `${n(sel)} (${g.tropas[sel]}) contra ${n(alvo)} (${g.tropas[alvo]})`;
    if (alvo !== null) acoes = btn('atacar', 'Atacar', 'coral') + btn('tudo', 'Atacar até o fim', 'ouro');
    acoes += btn('fase', 'Parar de atacar', 'leve');
  } else {
    titulo = 'Deslocar tropas';
    texto = sel === null ? 'Faça um deslocamento entre territórios vizinhos seus, ou encerre a vez.' : alvo === null ? `De ${n(sel)} para onde?` : `De ${n(sel)} para ${n(alvo)}. A vez termina em seguida.`;
    if (alvo !== null) acoes = faixaN(1, g.tropas[sel] - 1) + btn('mover', 'Deslocar', 'ouro');
    acoes += btn('fim', 'Encerrar a vez', 'leve');
  }
  const b = $('#barra'); b.style.setProperty('--c', CORES[g.vez]);
  b.innerHTML = `<div class="txt"><b class="t">${esc(titulo)}</b>${esc(texto)}</div><div class="acoes">${acoes}</div>` +
    (g.venceu === null ? `<div class="missao"><b>Sua missão secreta:</b> ${esc(textoMissao(g.missoes[eu]))}. Com ${META_GERAL} territórios, qualquer um vence.</div>` : '');
}

function tocar(t) {
  if (!minhaVez()) return;
  const g = E.g, meu = g.dono[t] === E.seat;
  if (g.ocupar) return avisar('Escolha primeiro quantas tropas enviar.');
  if (g.fase === 0) { if (!meu) return avisar('Esse território não é seu.'); sel = t; }
  else if (g.fase === 2 && sel !== null && t !== sel && meu && vizinhos(sel, t, g.mare)) alvo = t;
  else if (meu) {
    if (g.tropas[t] < 2) return avisar('É preciso ter pelo menos 2 tropas ali.');
    sel = sel === t ? null : t; alvo = null;
  } else if (g.fase === 1 && sel !== null && vizinhos(sel, t, g.mare)) alvo = t;
  else return avisar(sel === null ? 'Escolha primeiro um território seu.' : 'Fora de alcance nesta maré.');
  saltar(t); pintar();
}
svg.addEventListener('click', e => { const t = e.target.closest('.terra, .marca'); if (t) tocar(+(t.dataset.t ?? t.dataset.m)); });
svg.addEventListener('keydown', e => {
  const t = e.target.closest('.terra');
  if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tocar(+t.dataset.t); }
});
$('#barra').addEventListener('input', e => { if (e.target.id === 'qtd') $('#barra output').textContent = e.target.value; });
$('#barra').addEventListener('click', e => {
  const a = e.target.closest('[data-a]')?.dataset.a, n = Number($('#qtd')?.value);
  if (!a) return;
  if (a === 'revanche' || a === 'pular') return enviar({ t: a });
  agir({ por: { k: 'por', t: sel, n }, perolas: { k: 'perolas' }, atacar: { k: 'atacar', de: sel, para: alvo }, tudo: { k: 'atacar', de: sel, para: alvo, tudo: true },
    ocupar: { k: 'ocupar', n }, fase: { k: 'fase' }, mover: { k: 'mover', de: sel, para: alvo, n }, fim: { k: 'fim' } }[a]);
});

/* ---------- rede: quem cria a sala é o juiz, os outros dois se conectam direto a ele ---------- */
const PREFIXO = 'mare-de-tres-';
const idSala = location.hash.slice(1).replace(/[^a-z0-9]/g, '').slice(0, 20);
let enviar = () => {}, sala = null;
const linkSala = c => location.origin + location.pathname + '#' + c;
const limparNome = s => String(s ?? '').trim().slice(0, 14) || 'Navegante';

function abrirSala(s) {
  sala = s;
  const conexoes = [null, null, null];
  const salvar = () => guarda.por('sala:' + sala.codigo, JSON.stringify(sala));
  const difundir = (ev = []) => {
    salvar();
    const jogadores = sala.lugares.map((l, i) => ({ nome: l.nome, on: i === 0 || !!conexoes[i]?.open }));
    sala.lugares.forEach((_, i) => {
      const m = { t: 'estado', seat: i, jogadores, g: sala.g && visao(sala.g, i), ev };
      if (i === 0) receber(structuredClone(m)); else if (conexoes[i]?.open) conexoes[i].send(m);
    });
  };
  const tratar = (i, m) => {
    if (m?.t === 'acao' && sala.g) { const ev = jogar(sala.g, i, m.a); if (ev) difundir(ev); }
    else if (i === 0 && m.t === 'comecar' && sala.lugares.length === 3 && !sala.g) { sala.g = novoJogo(); difundir(); }
    else if (i === 0 && m.t === 'revanche' && sala.g?.venceu != null) { sala.g = novoJogo(); difundir([{ k: 'inicio', p: 0 }, { k: 'vez', p: sala.g.vez }]); }
    else if (i === 0 && m.t === 'pular' && sala.g?.venceu === null && !conexoes[sala.g.vez]?.open) difundir(passarVez(sala.g));
  };
  enviar = m => tratar(0, m);
  const entrar = (c, m) => {
    const ficha = String(m.ficha ?? '').slice(0, 40), nomeNovo = limparNome(m.nome);
    if (!ficha) return;
    let i = sala.lugares.findIndex((l, k) => k > 0 && l.ficha === ficha);
    // Quem voltar por outro aparelho com o mesmo nome recupera o lugar, se ele estiver vazio.
    if (i < 0) i = sala.lugares.findIndex((l, k) => k > 0 && !conexoes[k]?.open && l.nome.toLowerCase() === nomeNovo.toLowerCase());
    if (i < 0 && sala.lugares.length < 3) i = sala.lugares.push({}) - 1;
    if (i < 0) return c.send({ t: 'cheia' });
    sala.lugares[i] = { ficha, nome: nomeNovo };
    const velha = conexoes[i]; conexoes[i] = c; c.lugar = i;
    if (velha && velha !== c) velha.close();
    difundir();
  };
  (function ligar() {
    const peer = new Peer(PREFIXO + sala.codigo);
    peer.on('open', () => { sala.pronta = true; if (!E?.g) pintar(); });
    peer.on('connection', c => {
      c.visto = Date.now();
      c.on('data', m => {
        c.visto = Date.now();
        if (m?.t === 'oi') entrar(c, m); else if (m?.t === 'ping') c.send({ t: 'pong' });
        else if (c.lugar && conexoes[c.lugar] === c && m?.t === 'acao') tratar(c.lugar, m);
      });
      c.on('close', () => { if (c.lugar && conexoes[c.lugar] === c) { conexoes[c.lugar] = null; difundir(); } });
      c.on('error', () => c.close());
    });
    peer.on('disconnected', () => setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000));
    peer.on('error', e => {
      // Após recarregar, o servidor pode segurar o código antigo por alguns segundos.
      if (e.type === 'unavailable-id' && !sala.pronta) { peer.destroy(); setTimeout(ligar, 4000); }
      else if (!sala.pronta) { avisar('Sem contato com o servidor de salas. Tentando de novo…'); peer.destroy(); setTimeout(ligar, 4000); }
    });
  })();
  setInterval(() => conexoes.forEach(c => { if (c?.open && Date.now() - c.visto > 20000) c.close(); }), 5000);
  difundir();
}

function entrarSala(cod, nomeMeu) {
  let ficha = guarda.ler('ficha'); if (!ficha) guarda.por('ficha', ficha = codigo(20));
  let conn = null, visto = Date.now(), cheia = false, peer, relogio;
  const esperar = t => { if (!E) telaEspera(t); else avisar(t); };
  telaEspera('Remando até a sala…');
  (function ligar() {
    peer?.destroy(); visto = Date.now();
    const meu = peer = new Peer();
    meu.on('open', () => {
      conn = meu.connect(PREFIXO + cod, { reliable: true, serialization: 'json' });
      conn.on('open', () => conn.send({ t: 'oi', ficha, nome: nomeMeu }));
      conn.on('data', m => {
        visto = Date.now();
        if (m?.t === 'estado') receber(m);
        else if (m?.t === 'cheia') { cheia = true; telaEspera('Esta sala já tem três jogadores.'); }
      });
    });
    meu.on('error', e => esperar(e.type === 'peer-unavailable' ? 'Quem criou a sala está fora do ar. Tentando de novo…' : 'Sem conexão. Tentando de novo…'));
    clearInterval(relogio);
    relogio = setInterval(() => {
      if (cheia) return clearInterval(relogio);
      if (conn?.open) conn.send({ t: 'ping' });
      if (Date.now() - visto > 14000) { esperar('A conexão caiu. Reconectando…'); ligar(); }
    }, 4000);
  })();
  enviar = m => conn?.open ? conn.send(m) : avisar('Reconectando, espere um instante…');
}

/* ---------- telas de entrada ---------- */
const REGRAS = `<details><summary>Como se joga</summary><ul>
  <li>Na sua vez: reforce, ataque quantas vezes quiser e faça um deslocamento.</li>
  <li>O ataque rola até 3 dados e a defesa até 2. Os maiores se enfrentam e o empate é da defesa.</li>
  <li>A cada rodada a maré muda: algumas rotas do mar abrem e outras fecham.</li>
  <li>Conquistou algo na vez? Ganha 1 pérola. Com ${PEROLAS} pérolas, troque por ${TROPAS_PEROLAS} tropas.</li>
  <li>Continente inteiro rende tropas extras por vez: ${CONTINENTES.map(c => `${c.nome} ${c.bonus}`).join(', ')}.</li>
  <li>Seus alvos de missão têm o nome em amarelo no mapa.</li>
  <li>Vence quem cumprir a missão secreta ou dominar ${META_GERAL} dos ${TERRAS.length} territórios.</li></ul></details>`;
function telaInicio() {
  $('#capa').innerHTML = `<form class="cartao"><h1>Maré de Três</h1><p>${idSala ? 'Guardaram um barco para você. Diga seu nome e entre na disputa.' : 'Três frotas, um mundo inteiro e uma maré que muda os caminhos. Crie a sala e mande o link.'}</p>
    <label for="nome">Seu nome<input type="text" id="nome" maxlength="14" required autocomplete="nickname" value="${esc(guarda.ler('nome') || '')}"></label>
    <button class="ouro">${idSala ? 'Entrar na sala' : 'Criar sala'}</button>${REGRAS}</form>`;
  $('#capa form').addEventListener('submit', e => {
    e.preventDefault();
    const nm = limparNome($('#nome').value); guarda.por('nome', nm);
    if (idSala) return entrarSala(idSala, nm);
    const c = codigo(10);
    history.replaceState(null, '', '#' + c);
    abrirSala({ codigo: c, lugares: [{ nome: nm }], g: null });
  });
}
function telaEspera(t) { $('#capa').innerHTML = `<div class="cartao"><h2>${esc(t)}</h2><p>Deixe esta página aberta.</p></div>`; }
function pintarSala() {
  const n = E.jogadores.length, dono = E.seat === 0, link = linkSala(sala?.codigo ?? idSala);
  const convite = 'https://wa.me/?text=' + encodeURIComponent('Vem jogar Maré de Três comigo: ' + link);
  const jaAberta = $('#capa .sala');
  $('#capa').innerHTML = `<div class="cartao sala"><h2>${n < 3 ? 'Esperando a frota' : 'Frota completa!'}</h2>
    ${dono ? `<label for="link">${sala.pronta ? 'Mande este link para os outros dois' : 'Abrindo a sala…'}<input type="text" id="link" readonly value="${esc(link)}"></label>
    <div class="linha"><button id="copiar" class="leve">Copiar link</button><a class="bt" href="${esc(convite)}" target="_blank" rel="noopener">Mandar no WhatsApp</a></div>` : ''}
    <div class="vagas">${[0, 1, 2].map(p => { const j = E.jogadores[p]; return `<div class="vaga ${j ? 'cheia' : ''}" style="--c:${CORES[p]}">${brasao(p)}<span>${j ? esc(j.nome) + (p === E.seat ? ' (você)' : '') + (j.on ? '' : ', desconectado') : 'Vaga livre'}</span></div>`; }).join('')}</div>
    ${dono ? `<button id="comecar" class="ouro" ${n < 3 ? 'disabled' : ''}>${n < 3 ? `Faltam ${3 - n}` : 'Começar a partida'}</button><p>Deixe esta aba aberta até o fim: a partida acontece nela.</p>` : '<p>Quem criou a sala dá a largada.</p>'}${REGRAS}</div>`;
  if (jaAberta) $('#capa .sala').style.animation = 'none';
  if (!dono) return;
  $('#comecar').onclick = () => enviar({ t: 'comecar' });
  $('#copiar').onclick = async () => {
    try { await navigator.clipboard.writeText(link); avisar('Link copiado!'); } catch { $('#link').select(); avisar('Copie o link selecionado.'); }
  };
}

addEventListener('hashchange', () => location.reload());
desenharMapa();
if (typeof Peer === 'undefined') telaEspera('Não foi possível carregar a conexão. Recarregue a página.');
else {
  let minha = null;
  try { minha = JSON.parse(guarda.ler('sala:' + idSala)); } catch { /* registro corrompido: entra como convidado */ }
  if (idSala && minha?.lugares) { minha.pronta = false; abrirSala(minha); } else telaInicio();
}
