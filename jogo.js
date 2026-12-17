'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const CORES = ['#a8402c', '#b8923a', '#4c7896', '#5f7a3a', '#3b3a42', '#c4bfb0'] /* na ordem de NOMES_CORES */;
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
const FORMAS = ['<circle class="fundo" r="21"/>', '<rect class="fundo" x="-19" y="-19" width="38" height="38" rx="6"/>', '<path class="fundo" d="M0-26 25 0 0 26-25 0Z"/>',
  '<path class="fundo" d="M0-27 27 20H-27Z"/>', '<path class="fundo" d="M-10-24H10V-10H24V10H10V24H-10V10H-24V-10H-10Z"/>', '<path class="fundo" d="M-22-22H22V4L0 26-22 4Z"/>'];
const brasao = p => `<svg viewBox="-30 -30 60 60" aria-hidden="true"><g fill="${CORES[p]}" stroke="#e8e0cc" stroke-width="4">${FORMAS[p].replace('class="fundo"', '')}</g></svg>`;
// Nome comprido vira duas linhas embaixo da ficha.
function linhasNome(n) {
  const p = n.split('/'), meio = Math.ceil(p.length / 2);
  const v = n.length > 12 && p.length > 1 ? [p.slice(0, meio).join('/') + '/', p.slice(meio).join('/')] : [n];
  return v.map((l, i) => `<tspan x="0" y="${27 + i * 12}">${l}</tspan>`).join('');
}
const svg = $('#svg');
const pos = t => [TERRAS[t][2], TERRAS[t][3]];

// Trechos de uma viagem; as do Pacífico saem por um lado do mapa e voltam pelo outro.
const PACIFICO = ['Alasca-Vladivostok', 'Japão-Califórnia'].map(s => s.split('-').map(idTerra).sort().join());
function trechos(a, b) {
  const p = pos(a), q = pos(b);
  if (!PACIFICO.includes([a, b].sort().join())) return [[p, q]];
  const y = (p[1] + q[1]) / 2, [sai, volta] = p[0] > q[0] ? [MAPA.W + 20, -20] : [-20, MAPA.W + 20];
  return [[p, [sai, y]], [[volta, y], q]];
}

function desenharMapa() {
  const { W, H, caminhos } = MAPA;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.setProperty('--prop', W / H);
  const ondas = Array.from({ length: 44 }, (_, i) => `<path class="espuma" style="animation-delay:${-i * .7}s" d="M${(i * 397) % W} ${(i * 211) % H}q9-9 18 0t18 0"/>`).join('');
  const rotas = ROTAS.map(([a, b]) => '<path class="rota" d="' + trechos(a, b).map(([[x, y], [u, v]]) =>
    `M${x} ${y}Q${(x + u) / 2 + (v - y) * .1} ${(y + v) / 2 - (u - x) * .1} ${u} ${v}`).join('') + '"/>').join('');
  const camada = (cl, extra = '') => `<g class="${cl}" ${extra}>${caminhos.map(d => `<path d="${d}"/>`).join('')}</g>`;
  const terras = TERRAS.map((_, t) => `<g class="terra" data-t="${t}" role="button" tabindex="0"><path class="chao" d="${caminhos[t]}" fill="#4d5550"/></g>`).join('');
  const nomesCont = MAPA.rotulos.map(([x, y], i) =>
    `<text class="cont" data-c="${i}" tabindex="0" role="img" aria-label="${CONTINENTES[i].nome}, bônus de ${CONTINENTES[i].bonus} tropas, ${TERRAS.filter(t => t[1] === i).length} territórios" x="${x}" y="${y}">${CONTINENTES[i].nome} +${CONTINENTES[i].bonus}</text>`).join('');
  const fichas = TERRAS.map(([nome, , x, y], t) => `<g class="marca" data-m="${t}" transform="translate(${x} ${y})"><g class="salto"><g class="ficha"></g><text class="num"></text></g><text class="nm">${linhasNome(nome)}</text></g>`).join('');
  const grade = Array.from({ length: 13 }, (_, i) => `M${i * W / 12} 0V${H}`).join('') + Array.from({ length: 7 }, (_, i) => `M0 ${i * H / 6}H${W}`).join('');
  svg.innerHTML = `<path class="grade" d="${grade}"/>${ondas}
    ${camada('raso')}<g id="rotas">${rotas}</g>${camada('penha', 'transform="translate(0 6)"')}${terras}<g id="barcos" pointer-events="none"></g>${nomesCont}<g id="fichas">${fichas}</g>`;
}
const marcaEl = t => svg.querySelector(`[data-m="${t}"]`);
// No celular o mapa é mais largo que a tela: leva a rolagem até o lugar da ação.
function focar(...ts) {
  const m = $('#rolo'), r = m.getBoundingClientRect(), ps = ts.map(naTela), meio = i => ps.reduce((s, p) => s + p[i], 0) / ps.length;
  m.scrollBy({ left: meio(0) - r.left - r.width / 2, top: meio(1) - r.top - r.height / 2, behavior: parado() ? 'auto' : 'smooth' });
}
const terraEl = t => svg.querySelector(`[data-t="${t}"]`);
function naTela(t) { const [x, y] = pos(t), p = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM()); return [p.x, p.y]; }

// Territórios do objetivo: os continentes pedidos ou as terras do rival.
const ehAlvo = (t, dono) => { const m = E.g.missoes[E.seat]; return !!m.continentes?.includes(TERRAS[t][1]) || m.rival === dono; };
function pintarTerra(t, dono, tropas) {
  const el = terraEl(t);
  el.querySelector('.chao').setAttribute('fill', CORES[dono]);
  const m = marcaEl(t);
  m.querySelector('.ficha').innerHTML = FORMAS[dono];
  m.querySelector('.num').textContent = tropas;
  m.classList.toggle('missao', ehAlvo(t, dono));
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
  b.innerHTML = `<g transform="scale(${lado} 1)"><path d="M-34 4H36L28 15H-29Z" fill="#59645f" stroke="#0a0d0c" stroke-width="2.5"/><path d="M-33 9H32L28 15H-29Z" fill="${CORES[p]}"/><path d="M-14 4V-7H-6V-15H4V-7H11V4Z" fill="#3b4440" stroke="#0a0d0c" stroke-width="2.5"/><path d="M-1-15V-27M-5-22H3M13 1H31M-16 1H-30" stroke="#0a0d0c" stroke-width="3"/><circle class="fumaca" cx="-3" cy="-18" r="5" fill="#0a0d0c"/></g>`;
  $('#barcos').append(b);
  const em = (k, r) => ({ transform: `translate(${x + (u - x) * k}px,${y + (v - y) * k - Math.sin(k * Math.PI) * 24}px) rotate(${r}deg)` });
  await anima(b, [em(0, 0), em(.25, -8), em(.5, 7), em(.75, -6), em(1, 0)], 850);
  b.remove();
}
const sacudir = t => anima(terraEl(t), [0, -9, 9, -7, 6, 0].map(n => ({ transform: `translateX(${n}px)` })), 380);
const saltar = t => anima(marcaEl(t).querySelector('.salto'), [{ transform: 'scale(1)' }, { transform: 'scale(1.6)' }, { transform: 'scale(.95)' }, { transform: 'scale(1)' }], 480);
async function faixa(texto, cor, ms = 1250) {
  const f = $('#faixa'); f.textContent = texto; f.style.setProperty('--c', cor); f.classList.toggle('claro', cor === CORES[1] || cor === CORES[5]);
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
  // Fica do lado oposto ao território atacado, para não cobri-lo.
  const r = $('#mapa').getBoundingClientRect();
  caixa.style.inset = naTela(e.para)[1] > r.top + r.height / 2 ? '12px 0 auto' : 'auto 0 12px';
  caixa.style.visibility = 'visible'; som('dados');
  anima(caixa, [{ transform: 'translateY(140%)' }, { transform: 'none' }], 300, { easing: 'cubic-bezier(.2,1.5,.4,1)' });
  await Promise.all([...caixa.querySelectorAll('.dado')].map((d, i) => {
    const [x, y] = GIRO[d.dataset.v];
    d.style.transform = `rotateX(${x}deg) rotateY(${y}deg)`;
    return anima(d, [{ transform: `translateY(-130px) rotateX(${x + 900}deg) rotateY(${y - 720}deg)` }, { transform: `translateY(0) rotateX(${x + 200}deg) rotateY(${y - 160}deg)`, offset: .6 },
      { transform: `translateY(-22px) rotateX(${x + 70}deg) rotateY(${y - 50}deg)`, offset: .8 }, { transform: `translateY(0) rotateX(${x}deg) rotateY(${y}deg)` }], 900 + i * 90, { easing: 'linear' });
  }));
  $('#placar').textContent = (e.rolagens > 1 ? `Total de ${e.rolagens} rolagens: ataque perdeu ` : 'Ataque perdeu ') + `${e.pa}, defesa perdeu ${e.pd}`;
  await espera(900);
  caixa.style.visibility = 'hidden';
}
async function animar(e, g) {
  const cor = CORES[e.p];
  if (e.k === 'inicio') {
    focar(idTerra('Argélia/Nigéria'));
    TERRAS.forEach((_, t) => pintarTerra(t, g.dono[t], g.tropas[t]));
    const op = t => ({ delay: t * 45, fill: 'backwards' });
    await Promise.all(TERRAS.flatMap((_, t) => [anima(marcaEl(t), [{ opacity: 0 }, { opacity: 0, offset: .7 }, { opacity: 1 }], 620, op(t)), anima(terraEl(t), [{ transform: 'translateY(-320px) scale(.3)', opacity: 0 }, { transform: 'translateY(12px) scale(1.12)', opacity: 1, offset: .75 }, { transform: 'none', opacity: 1 }], 620, op(t))]));
    abrirObjetivo();
  } else if (e.k === 'por') {
    if (e.p !== E.seat) focar(e.t);
    pintarTerra(e.t, g.dono[e.t], g.tropas[e.t]);
    const [x, y] = naTela(e.t); estourar(x, y, [cor, '#e8e0cc'], 14, 4); saltar(e.t);
    await espera(160);
  } else if (e.k === 'carta') {
    if (e.p === E.seat) avisar('Você recebeu uma carta de território.');
  } else if (e.k === 'troca') {
    for (let i = 0; i < 4; i++) estourar(innerWidth * (.2 + .2 * i), innerHeight * .4, ['#e8e0cc', '#c9a24a', '#8ea69d'], 26, 7);
    for (const t of e.bonus) { pintarTerra(t, g.dono[t], g.tropas[t]); saltar(t); }
    await faixa(`${nome(e.p)} trocou cartas por ${e.n} tropas`, cor);
  } else if (e.k === 'batalha') {
    terraEl(e.de).classList.add('sel'); terraEl(e.para).classList.add('mira');
    focar(e.de, e.para); som('navio');
    await velejar(e.de, e.para, e.p);
    const [x, y] = naTela(e.para);
    estourar(x, y, ['#8ea69d', '#3b4440', '#ff7a2e'], 34, 7); sacudir(e.para);
    await rolarDados(e);
    som('explosao');
    if (e.pd) { estourar(x, y, ['#ff7a2e', '#ffd27a', '#0a0d0c', '#3b4440'], 40, 8); sacudir(e.para); }
    if (e.pa) { const [a, b] = naTela(e.de); estourar(a, b, ['#ff7a2e', '#0a0d0c'], 24, 6); sacudir(e.de); }
    pintarTerra(e.de, e.p, g.tropas[e.de]); pintarTerra(e.para, g.dono[e.para], g.tropas[e.para]);
    if (e.venceu) { estourar(x, y, ['#ff7a2e', '#ffd27a', '#0a0d0c', cor], 80, 10); saltar(e.para); await faixa(`${nome(e.p)} tomou ${TERRAS[e.para][0]}!`, cor, 1100); }
    else await espera(250);
  } else if (e.k === 'eliminado') {
    som('explosao'); await faixa(`${nome(e.alvo)} foi eliminado!`, '#0a0d0c', 1700);
    if (g.missoes[E.seat]?.era === e.alvo && g.venceu === null) { avisar('Seu objetivo mudou.'); abrirObjetivo(); }
  } else if (e.k === 'mover') {
    await velejar(e.de, e.para, e.p);
    pintarTerra(e.de, e.p, g.tropas[e.de]); pintarTerra(e.para, e.p, g.tropas[e.para]); saltar(e.para);
  } else if (e.k === 'mare') {
    som('mare'); anima($('#onda'), [{ transform: 'none' }, { transform: 'translateX(310%)' }], 1900);
    await espera(350); pintarRotas(e.mare);
    await faixa(e.mare === 1 ? 'A maré subiu!' : 'A maré baixou!', '#31443f', 1500);
  } else if (e.k === 'tempo') {
    await faixa(e.p === E.seat ? 'Seu tempo acabou!' : `O tempo de ${nome(e.p)} acabou!`, '#0a0d0c', 1300);
  } else if (e.k === 'vez') {
    if (e.p === E.seat) som('corneta');
    await faixa(e.p === E.seat ? 'Sua vez!' : `Vez de ${nome(e.p)}`, cor);
  } else if (e.k === 'vitoria') {
    som('corneta');
    for (let i = 0; i < 9; i++) { estourar(innerWidth * (.1 + Math.random() * .8), innerHeight * (.15 + Math.random() * .4), ['#ff7a2e', '#ffd27a', '#a5301c', '#e8e0cc'], 60, 11); await espera(230); }
  }
}

/* ---------- som (sintetizado, sem arquivos) ---------- */
let audio = null, comSom = guarda.ler('som') !== '0';
addEventListener('pointerdown', () => { try { audio ??= new AudioContext(); audio.resume(); } catch { /* sem áudio: joga mudo */ } });
function som(tipo) {
  if (!comSom || !audio || document.hidden) return;
  const t0 = audio.currentTime;
  const ruido = (em, dur, freq, vol) => {
    const b = audio.createBuffer(1, audio.sampleRate * dur, audio.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
    const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
    s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f).connect(g).connect(audio.destination); s.start(t0 + em);
  };
  const tom = (em, dur, freq, vol) => {
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = 'sawtooth'; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t0 + em); g.gain.exponentialRampToValueAtTime(.001, t0 + em + dur);
    o.connect(g).connect(audio.destination); o.start(t0 + em); o.stop(t0 + em + dur);
  };
  if (tipo === 'explosao') ruido(0, 1.1, 260, .9);
  else if (tipo === 'dados') [0, .12, .22, .4, .6, .75].forEach(s => ruido(s, .05, 3200, .25));
  else if (tipo === 'navio') tom(0, .8, 62, .12);
  else if (tipo === 'mare') ruido(0, 1.8, 600, .3);
  else if (tipo === 'corneta') [[0, 147], [.22, 147], [.4, 196]].forEach(([s, f]) => tom(s, .5, f, .07));
}

/* ---------- estado e fila ---------- */
let E = null;          // último estado mostrado: {seat, jogadores, g}
let fila = [], ocupado = false, sel = null, alvo = null;
let aguardando = false; // jogada enviada, ainda sem resposta: evita que um toque duplo valha por dois
let escolha = null;     // quantidade de tropas escolhida no controle
const VEZ_MS = 180000;  // tempo de cada vez
const nome = p => E?.jogadores[p]?.nome ?? '…';

async function receber(m) {
  fila.push(m); aguardando = false;
  // Cada aparelho conta com o próprio relógio: quem criou a sala manda só quanto falta.
  m.fim = Date.now() + m.resta;
  if (ocupado) return;
  ocupado = true;
  while (fila.length) {
    const n = fila.shift(), comecou = n.g && (!E?.g || n.ev?.some(e => e.k === 'inicio'));
    E = n; if (n.g?.venceu == null) $('#fim').close();
    $('#barra').inert = true; $('#topo').hidden = $('#barra').hidden = !n.g;
    try {
      if (n.g) {
        mostrarContinente(null);
        $('#capa').replaceChildren();
        if (comecou) { pintarTopo(); $('#barra').innerHTML = ''; }
        if (fila.length < 4) for (const e of n.ev || []) await animar(e, n.g);
      }
    } catch (erro) { console.error(erro); }
    if (n.ev?.length || comecou) sel = alvo = escolha = null;
    // Depois de um ataque sem conquista, mantém a mira para repetir com um toque.
    const b = n.ev?.find(e => e.k === 'batalha');
    if (b && !b.venceu && b.p === n.seat && n.g.tropas[b.de] > 1) { sel = b.de; alvo = b.para; }
    if (!fila.length) $('#barra').inert = ocupado = false;
    pintar();
  }
}
let avisou = false;
setInterval(() => {
  const r = $('#relogio'), falta = E?.g && E.g.venceu === null ? Math.max(0, Math.ceil((E.fim - Date.now()) / 1000)) : null;
  r.hidden = falta === null;
  if (falta === null) return;
  r.textContent = `${Math.floor(falta / 60)}:${String(falta % 60).padStart(2, '0')}`;
  r.style.setProperty('--c', CORES[E.g.vez]); r.classList.toggle('pouco', falta <= 30);
  if (falta > 30) avisou = false;
  else if (!avisou && minhaVez()) { avisou = true; avisar(`Faltam ${falta} segundos para sua vez acabar.`); }
}, 250);
const minhaVez = () => !ocupado && E?.g && E.g.venceu === null && E.g.vez === E.seat;
function agir(a) {
  if (!minhaVez() || aguardando) return;
  aguardando = true; setTimeout(() => { aguardando = false; }, 2500);
  enviar({ t: 'acao', a });
}

function pintarRotas(mare) { [...$('#rotas').children].forEach((r, i) => r.classList.toggle('fechada', ROTAS[i][2] !== 0 && ROTAS[i][2] !== mare)); }
function pintarTopo() {
  const g = E.g;
  $('#jogadores').style.setProperty('--n', E.jogadores.length); $('#topo').classList.toggle('muitos', E.jogadores.length > 3);
  $('#jogadores').innerHTML = E.jogadores.map((j, p) => {
    const t = terrasDe(g, p);
    return `<div class="jog ${g.vez === p ? 'vez' : ''} ${p === E.seat ? 'eu' : ''} ${j.on && t.length ? '' : 'fora'}" style="--c:${CORES[p]}">${brasao(p)}<strong>${esc(j.nome)}${p === E.seat ? '<span> (você)</span>' : ''}</strong>
      <small>${!t.length ? 'eliminado' : j.on ? `${t.length} terras<span class="mais">, ${t.reduce((s, k) => s + g.tropas[k], 0)} tropas, ${g.cartas[p].length} carta${g.cartas[p].length === 1 ? '' : 's'}</span>` : 'desconectado'}</small></div>`;
  }).join('');
  $('#mare').innerHTML = `<b>Maré ${g.mare === 1 ? 'alta' : 'baixa'}</b> <span>rodada ${Number(g.rodada)}</span>`;
}
const textoReforco = d => `${d.terras} territórios ÷ 2 = ${Math.floor(d.terras / 2)}${d.base > Math.floor(d.terras / 2) ? `, mínimo ${d.base}` : ''}${d.continentes.map(c => `, ${c.nome} +${c.bonus}`).join('')}`;
const alcance = (de, meus) => TERRAS.flatMap((_, t) => (E.g.dono[t] === E.seat) === meus && vizinhos(de, t, E.g.mare) ? [t] : []);
const faixaN = (min, max) => {
  const v = Math.max(min, Math.min(max, escolha ?? max));
  return `<input type="range" id="qtd" min="${min}" max="${max}" value="${v}" aria-label="Quantidade de tropas"><output>${v}</output>`;
};
const btn = (a, txt, cl = '') => `<button data-a="${a}" class="${cl}">${txt}</button>`;

function pintar() {
  if (!E) return;
  if (!E.g) return pintarSala();
  const g = E.g, eu = E.seat, minha = minhaVez(), foco = { ...document.activeElement?.dataset };
  TERRAS.forEach((_, t) => pintarTerra(t, g.dono[t], g.tropas[t]));
  pintarRotas(g.mare); pintarTopo();
  const alvos = minha && sel !== null && !g.ocupar && g.fase ? alcance(sel, g.fase === 2) : [];
  TERRAS.forEach((_, t) => {
    const c = terraEl(t).classList;
    c.toggle('sel', t === sel); c.toggle('mira', t === alvo); c.toggle('alvo', alvos.includes(t) && alvo === null);
    c.toggle('apagada', alvos.length > 0 && t !== sel && !alvos.includes(t));
    if (alvos.includes(t) || t === sel) terraEl(t).parentNode.insertBefore(terraEl(t), $('#barcos').previousElementSibling);
  });
  const etapa = minha && !g.fase ? contDaVez(g) : -1;
  mostrarContinente(null);
  if (etapa >= 0 && etapa !== pintar.etapa) focar(...TERRAS.flatMap((x, t) => x[1] === etapa ? [t] : []));
  pintar.etapa = etapa;
  const n = t => TERRAS[t][0];
  let titulo, texto, acoes = '';
  if (g.venceu !== null) {
    titulo = g.venceu === eu ? 'Você venceu!' : `${nome(g.venceu)} venceu!`;
    texto = 'A partida terminou.';
    acoes = btn('resultado', 'Ver resultado', 'ouro');
  } else if (!minha) {
    titulo = `Vez de ${nome(g.vez)}`;
    texto = (terrasDe(g, eu).length ? '' : 'Seu exército caiu, mas você pode assistir até o fim. ') + (E.jogadores[g.vez].on ? `Fase: ${FASES[g.fase].toLowerCase()}. Acompanhe o mapa.` : 'A conexão caiu. Se a pessoa não voltar pelo link, a vez passa quando o tempo acabar.');
    if (eu === 0 && !E.jogadores[g.vez].on) acoes = btn('pular', 'Pular a vez');
  } else if (g.ocupar) {
    titulo = `Você tomou ${n(g.ocupar.para)}!`; texto = `Quantas tropas de ${n(g.ocupar.de)} ocupam o território? No máximo ${g.ocupar.extra + 1}.`;
    acoes = faixaN(1, g.ocupar.extra + 1) + btn('ocupar', 'Enviar', 'ouro');
  } else if (g.fase === 0) {
    const c = contDaVez(g), tropas = x => `${x} tropa${x === 1 ? '' : 's'}`, bonus = detalheReforco(g, eu).continentes.length > 0;
    titulo = c >= 0 ? `Etapa 1 de 2: ${tropas(g.sobraCont[c])} na ${CONTINENTES[c].nome}` : bonus ? `Etapa 2 de 2: ${tropas(g.sobra)} livre${g.sobra === 1 ? '' : 's'}` : `Reforçar: ${tropas(g.sobra)}`;
    texto = sel === null ? c >= 0 ? 'Toque em um território do continente que está piscando.' : 'Toque em um território seu.' : `Quantas vão para ${n(sel)}?`;
    texto += `\nReforço da vez: ${textoReforco(detalheReforco(g, eu))}`;
    if (c >= 0) texto += `\nDepois: ${aPor(g) - g.sobraCont[c]} em outras etapas.`;
    if (g.rodada === 1) texto += '\nPrimeira rodada: todos só reforçam.';
    if (sel !== null) acoes = faixaN(1, podePor(g, sel)) + btn('por', 'Colocar', 'ouro');
    if (g.cartas[eu].length >= MAX_CARTAS) { texto = `Você tem ${g.cartas[eu].length} cartas. Troque um trio antes de reforçar.`; acoes = ''; }
    if (g.cartas[eu].length >= 3) acoes += btn('cartas', `Trocar cartas por ${valorTroca(g)} tropas`, 'leve');
  } else if (g.fase === 1) {
    titulo = 'Atacar';
    texto = sel === null ? 'Toque em um território seu com 2 tropas ou mais.' : alvo === null ? (alvos.length ? `De ${n(sel)} para onde? Toque em um alvo piscando.` : `${n(sel)} não alcança nenhum inimigo.`)
      : `${n(sel)} (${g.tropas[sel]}) contra ${n(alvo)} (${g.tropas[alvo]})`;
    if (alvo !== null) acoes = btn('atacar', 'Atacar', 'coral') + btn('tudo', 'Atacar até o fim', 'ouro');
    acoes += btn('fase', 'Parar de atacar', 'leve');
  } else {
    titulo = 'Deslocar tropas';
    texto = sel === null ? 'Desloque tropas entre territórios vizinhos seus quantas vezes quiser. Cada tropa anda uma vez só.' : alvo === null ? `De ${n(sel)} para onde?` : `De ${n(sel)} para ${n(alvo)}.`;
    if (alvo !== null) acoes = faixaN(1, podeSair(g, sel)) + btn('mover', 'Deslocar', 'ouro');
    acoes += btn('fim', 'Encerrar a vez', 'leve');
  }
  const b = $('#barra'); b.style.setProperty('--c', CORES[g.vez]);
  b.innerHTML = `<div class="txt"><b class="t">${esc(titulo)}</b>${esc(texto)}</div><div class="acoes">${acoes}</div>`;
  $('#verObj').hidden = g.venceu !== null;
  if ($('#objetivo').open) pintarObjetivo();
  if ($('#cartas').open) pintarCartas();
  if (g.venceu === null) viuFim = false; else if (!viuFim) abrirFim();
  // Redesenhar tira o foco do teclado: devolve ao mesmo lugar.
  if (foco.t) terraEl(foco.t).focus({ preventScroll: true }); else if (foco.a) $(`#barra [data-a="${foco.a}"]`)?.focus();
}

const linhaHist = e => {
  const n = t => TERRAS[t][0], q = nome(e.p);
  return { por: () => `${q} pôs ${e.n} em ${n(e.t)}`, troca: () => `${q} trocou cartas por ${e.n} tropas${e.bonus.length ? `, com +${BONUS_CARTA} em ${e.bonus.map(n).join(' e ')}` : ''}`, carta: () => `${q} recebeu uma carta`,
    batalha: () => `${q} atacou ${n(e.para)} (${nome(e.alvo)}) a partir de ${n(e.de)}: ${e.venceu ? 'conquistou' : 'não conquistou'}. Baixas: ${e.pa} no ataque, ${e.pd} na defesa`,
    eliminado: () => `${q} eliminou ${nome(e.alvo)}`, mover: () => `${q} moveu ${e.n} de ${n(e.de)} para ${n(e.para)}`,
    mare: () => e.mare === 1 ? 'A maré subiu' : 'A maré baixou', vez: () => `Vez de ${q}`, tempo: () => `O tempo de ${q} acabou`, vitoria: () => `${q} venceu a guerra` }[e.k]?.() ?? '';
};
$('#verHist').onclick = () => {
  $('#hist ol').innerHTML = E.g.hist.map(e => `<li class="${e.k}">${esc(linhaHist(e))}</li>`).reverse().join('') || '<li>Nada aconteceu ainda.</li>';
  $('#hist').showModal();
};
/* objetivo */
function pintarObjetivo() {
  const g = E.g, m = g.missoes[E.seat], nomes = E.jogadores.map(x => x.nome);
  const mapa = `<svg viewBox="0 0 ${MAPA.W} ${MAPA.H}" aria-hidden="true">${MAPA.caminhos.map((d, t) => `<path d="${d}" class="${(m.territorios ? g.dono[t] === E.seat : ehAlvo(t, g.dono[t])) ? g.dono[t] === E.seat ? 'tenho' : 'falta' : ''}"/>`).join('')}</svg>`;
  const linhas = m.rival !== undefined ? `<p>${esc(nomes[m.rival])} ainda tem ${terrasDe(g, m.rival).length} territórios. O último precisa ser tomado por você. Se outra pessoa eliminar esse rival, seu objetivo vira dominar territórios.</p>`
    : progresso(g, E.seat).map(x => `<div class="prog"><span>${x.nome}</span><b>${Math.min(x.tem, x.precisa)} de ${x.precisa}</b><progress value="${x.tem}" max="${x.precisa}" aria-label="${x.nome}"></progress></div>`).join('');
  $('#objCorpo').innerHTML = `<strong class="alvoTxt">${esc(textoMissao(m, nomes))}</strong>${m.era !== undefined ? `<p>Outra pessoa eliminou ${esc(nomes[m.era])}, então seu objetivo mudou.</p>` : ''}${mapa}
    <p class="leg">${m.territorios ? '<i class="tenho"></i>Seus territórios' : '<i class="falta"></i>Falta tomar' + (m.rival === undefined ? ' <i class="tenho"></i>Já é seu' : '')}</p>${linhas}<p>É segredo: só você vê.</p>`;
}
function abrirObjetivo() { if (!E?.g || E.g.venceu !== null) return; pintarObjetivo(); if (!$('#objetivo').open) $('#objetivo').showModal(); }
$('#verObj').onclick = abrirObjetivo;

/* fim de jogo */
let viuFim = false; // abre sozinha uma vez por partida
function abrirFim() {
  const g = E.g, nomes = E.jogadores.map(j => j.nome), ordem = [g.venceu, ...nomes.map((_, p) => p).filter(p => p !== g.venceu)];
  const qtd = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  viuFim = true;
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  $('#fimTitulo').textContent = g.venceu === E.seat ? 'Você venceu!' : `${nome(g.venceu)} venceu!`;
  $('#fimTexto').textContent = `Fim de jogo na rodada ${g.rodada}. Estes eram os objetivos secretos:`;
  $('#fim ol').innerHTML = ordem.map(p => {
    const { conquistas, causadas, sofridas } = g.est[p], t = terrasDe(g, p).length;
    return `<li class="${p === g.venceu ? 'venceu' : ''}" style="--c:${CORES[p]}">${brasao(p)}<strong>${esc(nomes[p])}${p === E.seat ? ' (você)' : ''}${p === g.venceu ? ' <em>cumpriu o objetivo</em>' : ''}</strong>
      <span>${esc(textoMissao(g.missoes[p], nomes))}</span><small>${t ? qtd(t, 'território', 'territórios') : 'Eliminado'}, ${qtd(conquistas, 'conquista', 'conquistas')}, ${qtd(causadas, 'baixa causada', 'baixas causadas')}, ${qtd(sofridas, 'sofrida', 'sofridas')}</small></li>`;
  }).join('');
  const dono = E.seat === 0;
  $('#fim [data-f=revanche]').hidden = !dono;
  $('#fimAviso').textContent = dono ? 'Jogar de novo leva todos de volta para a sala. Se você for para a tela inicial, a sala fecha.' : `Para jogar de novo, espere aqui: ${nome(0)} pode reabrir a sala.`;
  $('#fim').showModal();
}
$('#fim').onclick = e => {
  const f = e.target.dataset.f;
  if (f === 'revanche') enviar({ t: f });
  else if (f === 'inicio') location.assign(location.pathname);
  else if (f === 'mapa') $('#fim').close();
};

/* cartas */
const DESENHO_SIMBOLO = [
  '<circle cy="-13" r="4"/><path d="M0-9V15M-8-3H8M-14 4Q-11 15 0 15T14 4"/>',
  '<circle r="5"/><circle r="11"/><path d="M0-11V-17M0 11V17M-11 0H-17M11 0H17M-8-8-12-12M8 8 12 12M8-8 12-12M-8 8-12 12"/>',
  '<path d="M4-17-9 3H-1L-4 17 9-3H1Z"/>',
];
const CORINGA = '<path d="M0-16 5-5 16-5 7 2 10 14 0 7-10 14-7 2-16-5-5-5Z"/>';
let marcadas = [];
function cartaHtml(c) {
  const s = simbolo(c), nm = s === null ? 'Curinga' : TERRAS[c][0], minha = s !== null && E.g.dono[c] === E.seat;
  let mapa = '';
  if (s !== null) { const b = terraEl(c).querySelector('.chao').getBBox(); mapa = `<svg class="silhueta" viewBox="${b.x - 4} ${b.y - 4} ${b.width + 8} ${b.height + 8}"><path d="${MAPA.caminhos[c]}"/></svg>`; }
  return `<button type="button" class="carta" data-c="${c}" aria-pressed="${marcadas.includes(c)}"><strong>${nm}</strong>${mapa}<svg class="simb" viewBox="-20 -20 40 40">${s === null ? CORINGA : DESENHO_SIMBOLO[s]}</svg><small>${s === null ? 'Qualquer símbolo' : SIMBOLOS[s]}${minha ? `, +${BONUS_CARTA}` : ''}</small></button>`;
}
function pintarCartas() {
  const g = E.g, mao = g.cartas[E.seat];
  marcadas = marcadas.filter(c => mao.includes(c));
  $('#mao').innerHTML = mao.map(cartaHtml).join('') || 'Você ainda não tem cartas. Conquiste um território na sua vez para ganhar uma.';
  $('#trocas').innerHTML = `<b>Próximas trocas</b><ol>${[0, 1, 2, 3, 4, 5].map(i => `<li>${valorTroca(g, i)}<small>${i ? `${i + 1}ª` : 'agora'}</small></li>`).join('')}</ol><p>Valor em tropas. A lista é a mesma para todos: cada troca, de qualquer jogador, aumenta a seguinte.</p>`;
  const pode = minhaVez() && g.fase === 0, ok = trioValido(marcadas);
  $('#trocar').hidden = !pode; $('#trocar').disabled = !ok;
  $('#trocar').textContent = `Trocar por ${valorTroca(g)} tropas`;
  $('#dicaCartas').textContent = !pode ? 'A troca é feita na sua vez, antes de terminar o reforço.' : marcadas.length === 3 && !ok ? 'Esse trio não vale: use três símbolos iguais ou três diferentes.' : 'Escolha três cartas.';
}
function abrirCartas() { if (!E?.g) return; marcadas = []; pintarCartas(); $('#cartas').showModal(); }
$('#verCartas').onclick = abrirCartas;
$('#mao').onclick = ev => {
  const c = ev.target.closest('.carta'); if (!c) return;
  const i = +c.dataset.c;
  marcadas = marcadas.includes(i) ? marcadas.filter(x => x !== i) : [...marcadas, i].slice(-3);
  pintarCartas(); $(`#mao [data-c="${i}"]`).focus();
};
$('#trocar').onclick = () => { agir({ k: 'trocar', cartas: marcadas }); $('#cartas').close(); };

const rotuloSom = () => { $('#som').textContent = comSom ? 'Som ligado' : 'Som desligado'; };
$('#som').onclick = () => { comSom = !comSom; guarda.por('som', comSom ? '1' : '0'); rotuloSom(); };
rotuloSom();

function tocar(t) {
  if (!minhaVez()) return;
  const g = E.g, meu = g.dono[t] === E.seat;
  if (g.ocupar) return avisar('Escolha primeiro quantas tropas enviar.');
  if (g.fase === 0) { if (!meu) return avisar('Esse território não é seu.'); if (!podePor(g, t)) return avisar(`Coloque primeiro as tropas da ${CONTINENTES[contDaVez(g)].nome}.`); sel = t; }
  else if (g.fase === 2 && sel !== null && t !== sel && meu && vizinhos(sel, t, g.mare)) alvo = t;
  else if (meu) {
    if (g.tropas[t] < 2) return avisar('É preciso ter pelo menos 2 tropas ali.');
    if (g.fase === 2 && podeSair(g, t) < 1) return avisar('Essas tropas já se deslocaram nesta vez.');
    sel = sel === t ? null : t; alvo = null;
  } else if (g.fase === 1 && sel !== null && vizinhos(sel, t, g.mare)) alvo = t;
  else return avisar(g.fase === 2 ? 'Só dá para deslocar entre territórios seus.' : sel === null ? 'Escolha primeiro um território seu.' : 'Fora de alcance nesta maré.');
  saltar(t); pintar();
}
svg.addEventListener('click', e => { const t = e.target.closest('.terra, .marca'); if (t) tocar(+(t.dataset.t ?? t.dataset.m)); });
svg.addEventListener('keydown', e => {
  const t = e.target.closest('.terra');
  if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tocar(+t.dataset.t); }
});
// Apontar o nome do continente acende os territórios dele e apaga o resto; no toque, dura 2,5 s.
// Sem nada apontado, volta a piscar o continente que está recebendo o bônus, se for a sua vez.
function mostrarContinente(apontado) {
  clearTimeout(mostrarContinente.t);
  const g = E?.g, bonus = g && g.venceu === null && g.vez === E.seat && g.fase === 0 ? contDaVez(g) : -1;
  const c = apontado ?? (bonus < 0 ? null : bonus);
  svg.classList.toggle('mostraCont', c !== null);
  TERRAS.forEach((x, t) => { for (const el of [terraEl(t), marcaEl(t)]) el.classList.toggle('doCont', x[1] === c); });
}
const contDe = e => e.target.closest('.cont');
svg.addEventListener('pointerover', e => { if (contDe(e)) mostrarContinente(+contDe(e).dataset.c); });
svg.addEventListener('pointerout', e => {
  if (!contDe(e)) return;
  if (e.pointerType === 'touch') mostrarContinente.t = setTimeout(mostrarContinente, 2500, null); else mostrarContinente(null);
});
svg.addEventListener('focusin', e => { if (contDe(e)?.matches(':focus-visible')) mostrarContinente(+contDe(e).dataset.c); });
svg.addEventListener('focusout', e => { if (contDe(e)) mostrarContinente(null); });
$('#barra').addEventListener('input', e => { if (e.target.id === 'qtd') $('#barra output').textContent = escolha = Number(e.target.value); });
$('#barra').addEventListener('click', e => {
  const a = e.target.closest('[data-a]')?.dataset.a, n = Number($('#qtd')?.value);
  if (!a) return;
  if (a === 'cartas') return abrirCartas();
  if (a === 'resultado') return abrirFim();
  if (a === 'pular') return enviar({ t: a });
  agir({ por: { k: 'por', t: sel, n }, atacar: { k: 'atacar', de: sel, para: alvo }, tudo: { k: 'atacar', de: sel, para: alvo, tudo: true },
    ocupar: { k: 'ocupar', n: n - 1 }, fase: { k: 'fase' }, mover: { k: 'mover', de: sel, para: alvo, n }, fim: { k: 'fim' } }[a]);
});

/* ---------- rede: quem cria a sala é o juiz, os outros se conectam direto a ele ---------- */
const PREFIXO = 'mare-de-tres-';
const idSala = location.hash.slice(1).replace(/[^a-z0-9]/g, '').slice(0, 20);
let enviar = () => {}, sala = null;
const linkSala = c => location.origin + location.pathname + '#' + c;
const limparNome = s => String(s ?? '').trim().slice(0, 14) || 'Navegante';

function abrirSala(s) {
  sala = s;
  let conexoes = [null];
  const salvar = () => guarda.por('sala:' + sala.codigo, JSON.stringify(sala));
  let prazo = Date.now() + VEZ_MS; // recomeça se quem criou a sala recarregar a página
  const difundir = (ev = []) => {
    if (ev.some(e => e.k === 'vez')) prazo = Date.now() + VEZ_MS;
    salvar();
    const jogadores = sala.lugares.map((l, i) => ({ nome: l.nome, on: i === 0 || !!conexoes[i]?.open }));
    sala.lugares.forEach((_, i) => {
      const m = { t: 'estado', seat: i, jogadores, g: sala.g && visao(sala.g, i), resta: prazo - Date.now(), ev };
      if (i === 0) receber(structuredClone(m)); else if (conexoes[i]?.open) conexoes[i].send(m);
    });
  };
  const abertura = () => { sala.g = novoJogo(sala.lugares.length); difundir([{ k: 'inicio', p: 0 }, { k: 'vez', p: sala.g.vez }]); };
  const tratar = (i, m) => {
    if (m?.t === 'acao' && sala.g) { const ev = jogar(sala.g, i, m.a); if (ev) difundir(ev); }
    else if (i === 0 && m.t === 'comecar' && !sala.g) {
      // Quem saiu antes da largada fica de fora, senão a vez pararia num jogador ausente.
      const vivos = sala.lugares.flatMap((_, k) => k === 0 || conexoes[k]?.open ? [k] : []);
      if (vivos.length < MIN_JOGADORES) return;
      sala.lugares = vivos.map(k => sala.lugares[k]); conexoes = vivos.map(k => conexoes[k]);
      conexoes.forEach((c, k) => { if (c) c.lugar = k; });
      abertura();
    }
    // A revanche volta para a sala, onde dá para entrar mais gente.
    else if (i === 0 && m.t === 'revanche' && sala.g?.venceu != null) { sala.g = null; difundir(); }
    else if (i === 0 && m.t === 'pular' && sala.g?.venceu === null && sala.g.vez !== 0 && !conexoes[sala.g.vez]?.open) { const ev = passarVez(sala.g); registrar(sala.g, ev); difundir(ev); }
  };
  enviar = m => tratar(0, m);
  const entrar = (c, m) => {
    const ficha = String(m.ficha ?? '').slice(0, 40), nomeNovo = limparNome(m.nome);
    if (!ficha) return;
    let i = sala.lugares.findIndex((l, k) => k > 0 && l.ficha === ficha);
    // Quem voltar por outro aparelho com o mesmo nome recupera o lugar, se ele estiver vazio.
    if (i < 0) i = sala.lugares.findIndex((l, k) => k > 0 && !conexoes[k]?.open && l.nome.toLowerCase() === nomeNovo.toLowerCase());
    // Antes da largada, quem chega ocupa uma vaga livre ou, com a sala cheia, a de quem saiu.
    if (i < 0 && !sala.g) i = sala.lugares.length < MAX_JOGADORES ? sala.lugares.push({}) - 1 : sala.lugares.findIndex((_, k) => k > 0 && !conexoes[k]?.open);
    if (i < 0) return c.send({ t: 'cheia', emJogo: !!sala.g });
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
  setInterval(() => { if (sala.g?.venceu === null && Date.now() >= prazo) difundir(esgotarTempo(sala.g)); }, 500);
  setInterval(() => conexoes.forEach(c => { if (c?.open && Date.now() - c.visto > 20000) c.close(); }), 5000);
  difundir();
}

function entrarSala(cod, nomeMeu) {
  let ficha = guarda.ler('ficha'); if (!ficha) guarda.por('ficha', ficha = codigo(20));
  let conn = null, visto = Date.now(), peer, relogio;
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
        else if (m?.t === 'cheia') telaEspera(m.emJogo ? 'A partida já começou. Você entra na próxima.' : `A sala está cheia: já tem ${MAX_JOGADORES} jogadores.`);
      });
    });
    meu.on('error', e => esperar(e.type === 'peer-unavailable' ? 'Quem criou a sala está fora do ar. Tentando de novo…' : 'Sem conexão. Tentando de novo…'));
    clearInterval(relogio);
    relogio = setInterval(() => {
      // Sem lugar ainda, pede de novo: a vaga pode abrir na próxima partida.
      if (conn?.open) conn.send(E ? { t: 'ping' } : { t: 'oi', ficha, nome: nomeMeu });
      if (Date.now() - visto > 14000) { esperar('A conexão caiu. Reconectando…'); ligar(); }
    }, 4000);
  })();
  enviar = m => conn?.open ? conn.send(m) : avisar('Reconectando, espere um instante…');
}

/* ---------- telas de entrada ---------- */
const REGRAS = `<details><summary>Como se joga</summary><ul>
  <li>Na sua vez: reforce, ataque quantas vezes quiser e desloque tropas. Cada tropa se desloca uma vez por turno.</li>
  <li>Cada vez dura até ${VEZ_MS / 60000} minutos. Se o tempo acabar, a vez passa e o reforço que não foi colocado se perde.</li>
  <li>Na primeira rodada, todos só reforçam.</li>
  <li>Ao conquistar, entram no máximo tantas tropas quantas atacaram na última rolagem, até 3.</li>
  <li>O ataque rola até 3 dados e a defesa também. Os maiores se enfrentam e o empate é da defesa.</li>
  <li>A cada rodada a maré muda: algumas rotas do mar abrem e outras fecham.</li>
  <li>Conquistou algo na vez? Ganha 1 carta. Três cartas com símbolos iguais, ou todos diferentes, valem tropas; o curinga serve como qualquer símbolo. A primeira troca vale 4 e cada troca seguinte vale 2 a mais.</li>
  <li>Se a carta trocada for de um território seu, ele ganha ${BONUS_CARTA} tropas. Com ${MAX_CARTAS} cartas, a troca é obrigatória. Quem elimina um jogador fica com as cartas dele, até completar ${MAX_CARTAS}.</li>
  <li>Continente inteiro rende tropas extras por vez, para usar nele. Esse bônus é colocado primeiro, um continente por vez, e só depois vêm as tropas livres: ${CONTINENTES.map(c => `${c.nome} ${c.bonus}`).join(', ')}.</li>
  <li>Cada um tem um objetivo secreto: conquistar continentes, dominar territórios ou eliminar um adversário. Veja o seu no botão Meu objetivo.</li>
  <li>No mapa, os alvos do seu objetivo têm o nome em amarelo. Quem cumprir o objetivo primeiro vence.</li></ul></details>`;
function telaInicio() {
  $('#capa').innerHTML = `<form class="cartao"><h1>Maré de Três</h1><p>${idSala ? 'Sua frota está de prontidão. Diga seu nome e entre na guerra.' : 'De 2 a 6 potências, um mundo em ruínas e uma maré que muda os caminhos. Crie a sala e mande o link.'}</p>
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
  const n = E.jogadores.filter(j => j.on).length, fora = E.jogadores.length - n, falta = n < MIN_JOGADORES, dono = E.seat === 0, link = linkSala(sala?.codigo ?? idSala);
  const convite = 'https://wa.me/?text=' + encodeURIComponent('Vem jogar Maré de Três comigo: ' + link);
  const jaAberta = $('#capa .sala'), antes = document.querySelectorAll('#capa .vaga.cheia').length;
  $('#capa').innerHTML = `<div class="cartao sala"><h2>${falta ? 'Esperando a frota' : n < MAX_JOGADORES ? 'Frota pronta!' : 'Frota completa!'}</h2>
    ${dono ? `<label for="link">${sala.pronta ? `Mande este link para até ${MAX_JOGADORES - 1} pessoas` : 'Abrindo a sala…'}<input type="text" id="link" readonly value="${esc(link)}"></label>
    <div class="linha"><button id="copiar" class="leve">Copiar link</button><a class="bt" href="${esc(convite)}" target="_blank" rel="noopener">Mandar no WhatsApp</a></div>` : ''}
    <div class="vagas">${CORES.map((_, p) => { const j = E.jogadores[p]; return `<div class="vaga ${j ? 'cheia' : ''}" style="--c:${CORES[p]}">${brasao(p)}<span>${j ? esc(j.nome) + (p === E.seat ? ' (você)' : '') + (j.on ? '' : ', desconectado') : 'Vaga livre'}</span></div>`; }).join('')}</div>
    ${dono ? `<button id="comecar" class="ouro" ${falta ? 'disabled' : ''}>${falta ? 'Falta pelo menos 1 pessoa' : `Começar com ${n} jogadores`}</button><p>${fora ? 'Quem estiver desconectado fica de fora. ' : ''}Deixe esta aba aberta até o fim: a partida acontece nela.</p>` : '<p>Quem criou a sala dá a largada.</p>'}${REGRAS}</div>`;
  // Só anima quem acabou de chegar.
  if (jaAberta) for (const el of [$('#capa .sala'), ...[...document.querySelectorAll('#capa .vaga')].slice(0, antes)]) el.style.animation = 'none';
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
  if (idSala && minha?.lugares) {
    if (minha.g?.dono.length !== TERRAS.length) minha.g = null; // partida salva por uma versão antiga das regras
    minha.pronta = false; abrirSala(minha); } else telaInicio();
}
