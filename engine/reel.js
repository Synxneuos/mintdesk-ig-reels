/* Mintdesk reel engine. Deterministic: window.seek(t) draws the frame at t seconds.
   Input: window.REEL = {beats:[{say,scene,p}], timing:{duration,beats:[{start,end,until,words}]}, data:{...}} */
(() => {
const R = window.REEL, D = R.data, T = R.timing;
const W = 1080, H = 1920;
const cv = document.getElementById('c'), g = cv.getContext('2d');
const C = { bg:'#050a17', navy:'#0c1630', navy2:'#101d3f', line:'#1c2c55', blue:'#5b8cff', cyan:'#7fd8ff',
  mint:'#3ee0a0', amber:'#f0b24a', coral:'#ff6b5e', text:'#eef3ff', dim:'#93a3c8', faint:'#5d6d93' };
const clamp = (x, a=0, b=1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const eo = k => 1 - Math.pow(1 - clamp(k), 3);
const eio = k => { k = clamp(k); return k < .5 ? 4*k*k*k : 1 - Math.pow(-2*k + 2, 3) / 2; };
const back = k => { k = clamp(k); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3*Math.pow(k-1,3) + c1*Math.pow(k-1,2); };
const money = (x, cents) => '$' + (cents ? x.toFixed(2) : Math.round(x).toString()).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const short = s => s.slice(0, 4) + '…' + s.slice(-5);

const logo = new Image(); logo.src = 'logo.svg';
window.READY = Promise.all([document.fonts.load('100px IDB'), document.fonts.load('40px IDBold'), document.fonts.load('40px ISemi'),
  document.fonts.load('40px IMed'), document.fonts.load('40px JBM'), document.fonts.load('40px JBMm'),
  new Promise(r => { logo.onload = r; logo.onerror = r; })]);
window.DURATION = T.duration; window.FPS = 30; window.SIZE = [W, H];

function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x+r, y); g.arcTo(x+w, y, x+w, y+h, r); g.arcTo(x+w, y+h, x, y+h, r);
  g.arcTo(x, y+h, x, y, r); g.arcTo(x, y, x+w, y, r); g.closePath(); }
function txt(s, x, y, font, color, align='center', ls=0) { g.font = font; g.fillStyle = color; g.textAlign = align;
  g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = ls + 'px'; g.fillText(s, x, y); if ('letterSpacing' in g) g.letterSpacing = '0px'; }
function fit(s, font, max, size) { g.font = font.replace('#', size); while (g.measureText(s).width > max && size > 20) { size -= 4; g.font = font.replace('#', size); } return size; }

/* ---------- always-on layers ---------- */
function background(t, energy) {
  g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
  let rg = g.createRadialGradient(W*0.5 + Math.sin(t*0.3)*140, 520, 40, W*0.5, 620, 1100);
  rg.addColorStop(0, 'rgba(70,110,255,0.30)'); rg.addColorStop(0.45, 'rgba(30,60,170,0.10)'); rg.addColorStop(1, 'rgba(5,10,23,0)');
  g.fillStyle = rg; g.fillRect(0, 0, W, H);
  // grid, drifting
  g.strokeStyle = 'rgba(120,150,255,0.055)'; g.lineWidth = 1;
  const off = (t * 18) % 90;
  for (let x = -90 + (off*0.5)%90; x < W; x += 90) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = -off; y < H; y += 90) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  // real SOL candles, scrolling
  const cs = D.candles; if (!cs || !cs.length) return;
  let lo = Infinity, hi = -Infinity; cs.forEach(c => { lo = Math.min(lo, c[2]); hi = Math.max(hi, c[1]); });
  const top = 1020, bot = 1560, step = 30, bw = 16, scroll = t * 26;
  const Y = v => bot - (v - lo) / (hi - lo || 1) * (bot - top);
  const a = 0.16 + 0.14 * energy;
  for (let i = 0; i < cs.length; i++) {
    const x = i*step - scroll + 60; const xx = ((x % (cs.length*step)) + cs.length*step) % (cs.length*step) - 40;
    if (xx < -40 || xx > W + 40) continue;
    const [o, h, l, c] = cs[i], up = c >= o;
    g.globalAlpha = a; g.strokeStyle = g.fillStyle = up ? C.mint : C.coral; g.lineWidth = 2;
    g.beginPath(); g.moveTo(xx + bw/2, Y(h)); g.lineTo(xx + bw/2, Y(l)); g.stroke();
    const y1 = Y(Math.max(o, c)), y2 = Y(Math.min(o, c)); g.fillRect(xx, y1, bw, Math.max(2, y2 - y1));
  }
  g.globalAlpha = 1;
  // fade candles into the background at top and bottom
  let lg = g.createLinearGradient(0, 960, 0, 1640);
  lg.addColorStop(0, 'rgba(5,10,23,1)'); lg.addColorStop(0.25, 'rgba(5,10,23,0)'); lg.addColorStop(0.75, 'rgba(5,10,23,0)'); lg.addColorStop(1, 'rgba(5,10,23,1)');
  g.fillStyle = lg; g.fillRect(0, 960, W, 680);
}
function vignette() {
  const v = g.createRadialGradient(W/2, H/2, 500, W/2, H/2, 1250);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
}
function header(t) {
  if (logo.complete && logo.naturalWidth) g.drawImage(logo, 70, 196, 76, 76);
  txt('MINTDESK', 166, 236, '36px IDBold', C.text, 'left', 7);
  const pulse = 0.5 + 0.5 * Math.sin(t * 5);
  g.fillStyle = `rgba(62,224,160,${0.45 + 0.55*pulse})`; g.beginPath(); g.arc(800, 236, 9, 0, 7); g.fill();
  txt('LIVE DATA', 822, 237, '26px JBM', C.mint, 'left', 3);
}
function wipe(t) { // light sweep at each beat start
  for (const b of T.beats) { const k = (t - b.start + 0.2) / 0.55; if (k < 0 || k > 1) continue;
    const x = lerp(-600, W + 600, eio(k)); g.save(); g.translate(x, H/2); g.rotate(-0.35);
    const lg = g.createLinearGradient(-160, 0, 160, 0); lg.addColorStop(0, 'rgba(127,216,255,0)');
    lg.addColorStop(0.5, 'rgba(127,216,255,0.10)'); lg.addColorStop(1, 'rgba(127,216,255,0)');
    g.fillStyle = lg; g.fillRect(-160, -1400, 320, 2800); g.restore(); }
}

/* ---------- captions: 2-4 words at a time, current word lit ---------- */
const GROUPS = [];
T.beats.forEach((b, bi) => { let cur = [];
  b.words.forEach((w, i) => { cur.push(w); const len = cur.map(x => x[0]).join(' ').length;
    if (/[.,?!]$/.test(w[0]) || len > 15 || cur.length >= 4 || i === b.words.length - 1) { GROUPS.push({ bi, w: cur }); cur = []; } }); });
GROUPS.forEach(gp => { gp.s = gp.w[0][1]; });
GROUPS.forEach((gp, i) => { const nx = GROUPS[i+1];
  gp.e = nx && nx.bi === gp.bi ? nx.s : T.beats[gp.bi].until - 0.05; });
function captions(t) {
  const gp = GROUPS.find(x => t >= x.s - 0.05 && t < x.e); if (!gp) return;
  const k = eo((t - gp.s + 0.05) / 0.18), y = 1290 + (1 - k) * 22;
  const words = gp.w.map(w => w[0].replace(/^"|"$/g, ''));
  let size = 76; g.font = `${size}px IDB`; const sp = 22;
  let total = words.reduce((a, w) => a + g.measureText(w).width, 0) + sp * (words.length - 1);
  while (total > 960) { size -= 4; g.font = `${size}px IDB`; total = words.reduce((a, w) => a + g.measureText(w).width, 0) + sp*(words.length-1); }
  let x = W/2 - total/2; g.globalAlpha = k;
  words.forEach((w, i) => { const ww = g.measureText(w).width, on = t >= gp.w[i][1] - 0.02;
    const lit = on && (i === words.length - 1 || t < gp.w[i+1][1] - 0.02);
    if (lit) { g.fillStyle = C.mint; rr(x - 12, y - size*0.62, ww + 24, size*1.2, 16); g.fill(); }
    g.save(); g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = lit ? 0 : 18;
    txt(w, x + ww/2, y, `${size}px IDB`, lit ? '#04140d' : (on ? C.text : 'rgba(238,243,255,0.55)')); g.restore();
    x += ww + sp; });
  g.globalAlpha = 1;
}

/* ---------- scenes (centre area y 330..1150) ---------- */
const S = {};
S.hook = (p, lt, e) => {
  const sc = lerp(1.35, 1, back(lt / 0.5));
  g.save(); g.translate(W/2, 700); g.scale(sc, sc); g.globalAlpha = e;
  const size = fit(p.big, '#px IDB', 900, 300);
  const lg = g.createLinearGradient(0, -size/2, 0, size/2); lg.addColorStop(0, '#ffffff'); lg.addColorStop(1, '#a9c1ff');
  g.shadowColor = 'rgba(91,140,255,0.55)'; g.shadowBlur = 60; txt(p.big, 0, 0, `${size}px IDB`, lg); g.shadowBlur = 0;
  g.font = `${size}px IDB`; const w = g.measureText(p.big).width;
  if (p.strike) { const k = eo((lt - 0.9) / 0.35); if (k > 0) { g.strokeStyle = C.coral; g.lineWidth = 22; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-w/2 - 20, 14); g.lineTo(-w/2 - 20 + (w + 40) * k, -14); g.stroke(); } }
  else { const k = eo((lt - 0.5) / 0.5); g.fillStyle = C.mint; rr(-w/2*k, size*0.55, w*k, 14, 7); g.fill(); }
  g.restore();
  const k2 = eo((lt - 0.25) / 0.4); g.globalAlpha = k2 * e;
  g.font = '34px JBM'; const sw = g.measureText(p.small.toUpperCase()).width + 70;
  g.fillStyle = 'rgba(127,216,255,0.12)'; rr(W/2 - sw/2, 440 - 34, sw, 68, 34); g.fill();
  g.strokeStyle = 'rgba(127,216,255,0.5)'; g.lineWidth = 2; g.stroke();
  txt(p.small.toUpperCase(), W/2, 441, '34px JBM', C.cyan, 'center', 4); g.globalAlpha = 1;
};
S.desk = (p, lt, e) => {
  const k = back(lt / 0.6), cx = W/2, cy = lerp(1100, 700, k);
  g.save(); g.translate(cx, cy); g.rotate(lerp(0.12, -0.02, eo(lt/0.7))); g.globalAlpha = e;
  const w = 880, h = 560;
  g.shadowColor = 'rgba(40,80,255,0.45)'; g.shadowBlur = 80; rr(-w/2, -h/2, w, h, 40);
  const bg = g.createLinearGradient(-w/2, -h/2, w/2, h/2); bg.addColorStop(0, '#0f1c42'); bg.addColorStop(1, '#091230');
  g.fillStyle = bg; g.fill(); g.shadowBlur = 0;
  const bd = g.createLinearGradient(-w/2, 0, w/2, 0); bd.addColorStop(0, C.blue); bd.addColorStop(0.6, C.cyan); bd.addColorStop(1, C.mint);
  g.strokeStyle = bd; g.lineWidth = 4; g.stroke();
  txt('FUNDED DESK', -w/2 + 56, -h/2 + 70, '30px JBM', C.cyan, 'left', 5);
  g.fillStyle = 'rgba(62,224,160,0.14)'; rr(w/2 - 236, -h/2 + 40, 186, 60, 30); g.fill();
  txt('SOLANA', w/2 - 143, -h/2 + 71, '26px JBM', C.mint, 'center', 4);
  const target = +p.size.replace(/[^0-9]/g, ''), n = target * eo((lt - 0.2) / 1.1);
  txt(money(n), -w/2 + 52, -40, '170px IDB', C.text, 'left');
  txt(p.plan, -w/2 + 58, 72, '40px ISemi', C.dim, 'left');
  g.setLineDash([14, 12]); g.strokeStyle = 'rgba(147,163,200,0.35)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(-w/2 + 40, 140); g.lineTo(w/2 - 40, 140); g.stroke(); g.setLineDash([]);
  txt('DESK FEE', -w/2 + 58, 210, '30px JBM', C.faint, 'left', 4);
  const sk = back((lt - 1.15) / 0.4);
  if (sk > 0) { g.save(); g.translate(w/2 - 170, 205); g.rotate(-0.14); g.scale(lerp(1.8, 1, clamp(sk)), lerp(1.8, 1, clamp(sk)));
    g.globalAlpha = clamp(sk) * e; g.strokeStyle = C.mint; g.lineWidth = 5; rr(-140, -62, 280, 124, 22); g.stroke();
    txt(p.price, 0, 4, '96px IDB', C.mint); g.restore(); }
  g.restore();
};
S.split = (p, lt, e) => {
  g.globalAlpha = e; const you = p.you, k = eo((lt - 0.15) / 1.2);
  txt('YOU KEEP', W/2, 430, '36px JBM', C.cyan, 'center', 6);
  g.save(); g.shadowColor = 'rgba(62,224,160,0.6)'; g.shadowBlur = 70;
  txt(Math.round(you * k) + '%', W/2, 640, '300px IDB', C.mint); g.restore();
  txt('of the profit', W/2, 820, '46px ISemi', C.dim);
  const x = 100, y = 920, w = 880, hh = 110;
  g.fillStyle = 'rgba(91,140,255,0.18)'; rr(x, y, w, hh, 30); g.fill();
  const lg = g.createLinearGradient(x, 0, x + w, 0); lg.addColorStop(0, '#2bd18f'); lg.addColorStop(1, C.mint);
  g.fillStyle = lg; rr(x, y, Math.max(60, w * you/100 * k), hh, 30); g.fill();
  txt('YOU ' + you + '%', x + 40, y + hh/2 + 2, '38px JBM', '#04140d', 'left', 2);
  g.globalAlpha = e * eo((lt - 1.0) / 0.4); txt((100 - you) + '%', x + w - 40, y + hh/2 + 2, '38px JBM', C.dim, 'right', 2);
  g.globalAlpha = 1;
};
const CATC = { crypto: C.amber, equity: C.blue, commodity: '#e7c35a', fx: C.cyan, index: '#b08cff', preipo: C.coral };
S.markets = (p, lt, e) => {
  g.globalAlpha = e; const M = D.markets, tk = M.tickers;
  const pick = p.focus === 'other'
    ? [['commodity',4],['fx',3],['index',2],['preipo',2],['crypto',2],['equity',3]]
    : [['crypto',6],['equity',5],['commodity',2],['index',1],['fx',1],['preipo',1]];
  const chips = []; pick.forEach(([c, n]) => (tk[c] || []).slice(0, n).forEach(s => chips.push([s, c])));
  const n = Math.round(M.count * eo(lt / 1.0));
  g.save(); g.shadowColor = 'rgba(91,140,255,0.6)'; g.shadowBlur = 50; txt(String(n), W/2, 450, '200px IDB', C.text); g.restore();
  txt('MARKETS · ONE TERMINAL', W/2, 590, '32px JBM', C.cyan, 'center', 5);
  const cw = 228, ch = 92, gap = 18, cols = 4, x0 = W/2 - (cols*cw + (cols-1)*gap)/2;
  chips.slice(0, 16).forEach(([s, c], i) => {
    const k = back((lt - 0.25 - i*0.06) / 0.4); if (k <= 0) return;
    const col = i % cols, row = Math.floor(i / cols), x = x0 + col*(cw + gap), y = 660 + row*(ch + gap) + Math.sin(lt*2 + i)*4;
    g.save(); g.translate(x + cw/2, y + ch/2); g.scale(clamp(k, 0, 1.2), clamp(k, 0, 1.2));
    g.fillStyle = 'rgba(16,29,63,0.92)'; rr(-cw/2, -ch/2, cw, ch, 20); g.fill(); g.strokeStyle = 'rgba(91,140,255,0.35)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = CATC[c] || C.cyan; g.beginPath(); g.arc(-cw/2 + 30, 0, 9, 0, 7); g.fill();
    const label = s.replace(/^k(?=[A-Z])/, ''); txt(label, 14, 2, `${fit(label, '#px JBM', 150, 36)}px JBM`, C.text); g.restore();
  });
  g.globalAlpha = 1;
};
function roll(v, x, y, size, color, lt) { // slot-machine style digits
  const s = money(v); g.font = `${size}px IDB`; const cw = g.measureText('0').width * 1.0;
  let tw = 0; for (const ch of s) tw += /\d/.test(ch) ? cw : g.measureText(ch).width;
  let xx = x - tw/2; let di = 0;
  g.save(); g.beginPath(); g.rect(0, y - size*0.62, W, size*1.24); g.clip();
  for (const ch of s) { if (!/\d/.test(ch)) { const w = g.measureText(ch).width; txt(ch, xx + w/2, y, `${size}px IDB`, color); xx += w; continue; }
    const k = eo((lt - 0.1 - di*0.09) / 1.0), d = +ch, spins = 10 + d, pos = spins * k, cur = Math.floor(pos), fr = pos - cur;
    txt(String(cur % 10), xx + cw/2, y - fr*size*1.15, `${size}px IDB`, color); txt(String((cur + 1) % 10), xx + cw/2, y + (1 - fr)*size*1.15, `${size}px IDB`, color);
    xx += cw; di++; }
  g.restore();
}
S.reserve = (p, lt, e) => {
  g.globalAlpha = e; const r = D.reserve;
  txt('RESERVE WALLET · LIVE', W/2, 420, '34px JBM', C.cyan, 'center', 5);
  g.save(); g.shadowColor = 'rgba(62,224,160,0.5)'; g.shadowBlur = 60; roll(r.total, W/2, 600, 190, C.mint, lt); g.restore();
  const k = eo((lt - 0.9) / 0.4); g.globalAlpha = e * k;
  const pills = [r.usdc.toFixed(2) + ' USDC', r.sol.toFixed(2) + ' SOL']; let x = W/2 - 420;
  pills.forEach(s => { g.fillStyle = 'rgba(91,140,255,0.16)'; rr(x, 760, 400, 84, 42); g.fill(); g.strokeStyle = 'rgba(91,140,255,0.45)'; g.lineWidth = 2; g.stroke();
    txt(s, x + 200, 803, '38px JBM', C.text, 'center', 1); x += 440; });
  g.globalAlpha = e * eo((lt - 1.3) / 0.4);
  g.fillStyle = 'rgba(12,22,48,0.9)'; rr(70, 900, 940, 150, 26); g.fill(); g.strokeStyle = 'rgba(127,216,255,0.25)'; g.stroke();
  txt('Reserve wallet (public on Solscan)', 110, 946, '28px ISemi', C.dim, 'left');
  txt(r.address, W/2, 1004, `${fit(r.address, '#px JBMm', 880, 30)}px JBMm`, C.text, 'center');
  g.globalAlpha = 1;
};
S.payouts = (p, lt, e) => {
  g.globalAlpha = e; const P = D.payouts;
  txt(P.count + ' PAYOUTS · ON-CHAIN', W/2, 420, '34px JBM', C.cyan, 'center', 5);
  txt(money(P.total * eo(lt / 1.0), true), W/2, 540, '130px IDB', C.mint);
  P.recent.slice(0, 4).forEach((q, i) => { const k = eo((lt - 0.35 - i*0.15) / 0.45); if (k <= 0) return;
    const y = 660 + i*118, x = lerp(W + 40, 80, k);
    g.fillStyle = 'rgba(16,29,63,0.92)'; rr(x, y, 920, 100, 24); g.fill(); g.strokeStyle = 'rgba(62,224,160,0.3)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = C.mint; g.beginPath(); g.arc(x + 54, y + 50, 24, 0, 7); g.fill();
    g.strokeStyle = '#04140d'; g.lineWidth = 6; g.beginPath(); g.moveTo(x + 42, y + 51); g.lineTo(x + 51, y + 60); g.lineTo(x + 67, y + 40); g.stroke();
    txt(money(q.amount, true), x + 100, y + 52, '50px IDB', C.text, 'left');
    txt('tx ' + short(q.tx), x + 890, y + 52, '30px JBMm', C.dim, 'right'); });
  g.globalAlpha = 1;
};
S.cta = (p, lt, e) => {
  g.globalAlpha = e; const k = back(lt / 0.6);
  g.save(); g.translate(W/2, 560); g.scale(lerp(0.4, 1, clamp(k, 0, 1.2)), lerp(0.4, 1, clamp(k, 0, 1.2)));
  g.shadowColor = 'rgba(91,140,255,0.75)'; g.shadowBlur = 90; if (logo.naturalWidth) g.drawImage(logo, -140, -140, 280, 280); g.restore();
  g.globalAlpha = e * eo((lt - 0.3) / 0.4); txt(p.line1, W/2, 800, '84px IDB', C.text);
  g.globalAlpha = e * eo((lt - 0.55) / 0.4);
  g.font = '56px JBM'; const w = g.measureText(p.line2).width + 90;
  g.fillStyle = 'rgba(62,224,160,0.15)'; rr(W/2 - w/2, 880, w, 100, 50); g.fill(); g.strokeStyle = C.mint; g.lineWidth = 3; g.stroke();
  txt(p.line2, W/2, 932, '56px JBM', C.mint, 'center', 1);
  g.globalAlpha = e * eo((lt - 0.8) / 0.4); txt('Trading involves risk. Not financial advice.', W/2, 1450, '30px ISemi', C.faint);
  g.globalAlpha = 1;
};

/* ================= more styles: each one has its own layout, components, captions and CTA ================= */
const curGroup = t => GROUPS.find(x => t >= x.s - 0.05 && t < x.e);
const beatDur = i => T.beats[i].until - T.beats[i].start;
const pct = v => (v >= 0 ? '+' : '') + v.toFixed(2) + '%';
function wrapLines(s, font, max) { g.font = font; const out = []; let cur = '';
  for (const w of s.split(/\s+/)) { const tryS = cur ? cur + ' ' + w : w; if (g.measureText(tryS).width > max && cur) { out.push(cur); cur = w; } else cur = tryS; }
  if (cur) out.push(cur); return out; }

/* ---------- TAPE: editorial, charcoal + signal yellow, live ticker rows, left-aligned stacked type ---------- */
const Y = '#ffd23f';
const TAPE = { scenes: {} };
TAPE.bg = (t) => {
  g.fillStyle = '#0b0b0d'; g.fillRect(0, 0, W, H);
  const mv = (D.movers || []).length ? D.movers : [{ t: 'BTC', p: 0 }];
  for (let r = 0; r < 14; r++) { const y = 150 + r * 128, dir = r % 2 ? 1 : -1, sp = 40 + (r % 4) * 14;
    let x = ((t * sp * dir) % 2600) - 1300 + (r * 173) % 400; g.globalAlpha = 0.05;
    for (let k = 0; x < W + 200; k++) { const m = mv[(r * 7 + k) % mv.length], s = `${m.t} ${pct(m.p)}`;
      txt(s, x, y, '44px JBM', m.p >= 0 ? '#9cffcf' : '#ff9d94', 'left'); g.font = '44px JBM'; x += g.measureText(s).width + 70; }
  }
  g.globalAlpha = 1;
  g.fillStyle = Y; g.fillRect(0, 0, 18, H); // signal edge
};
TAPE.over = (t) => {
  txt('MINTDESK', 70, 210, '30px JBM', Y, 'left', 10);
  txt('FUNDED DESK · SOLANA', W - 70, 210, '24px JBMm', 'rgba(255,255,255,0.55)', 'right', 4);
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(70, 240, W - 140, 2);
  const gp = curGroup(t); if (!gp) return;
  const words = gp.w.map(w => w[0]); const font = '62px IDB';
  g.font = font; const full = words.join(' '), w = Math.min(g.measureText(full).width, 900);
  const k = eo((t - gp.s + 0.05) / 0.2);
  g.fillStyle = '#000'; g.fillRect(70, 1238, (w + 60) * k, 104); g.fillStyle = Y; g.fillRect(70, 1238, 10, 104);
  let x = 110; words.forEach((wd, i) => { const on = t >= gp.w[i][1] - 0.02; g.font = font; const ww = g.measureText(wd).width;
    if (x + ww < 70 + (w + 60) * k + 10) txt(wd, x, 1292, font, on ? Y : 'rgba(255,255,255,0.35)', 'left'); x += ww + 18; });
};
TAPE.scenes.bigline = (p, lt, e) => {
  const lines = p.lines || []; let y = 470;
  lines.forEach((ln, i) => { const k = eo((lt - 0.12 - i * 0.22) / 0.4); if (k <= 0) { y += 0; return; }
    const size = fit(ln, '#px IDB', 900, i === (p.hi ?? -1) ? 200 : 150);
    g.save(); g.globalAlpha = e * k; g.translate(lerp(-120, 0, k), 0);
    if (i === (p.hi ?? -1)) { g.font = `${size}px IDB`; const w = g.measureText(ln).width; g.fillStyle = Y; g.fillRect(64, y - size*0.55, w + 30, size * 1.05); txt(ln, 78, y, `${size}px IDB`, '#0b0b0d', 'left'); }
    else txt(ln, 70, y, `${size}px IDB`, '#ffffff', 'left');
    g.restore(); y += size * 1.08; });
};
TAPE.scenes.stat = (p, lt, e) => {
  g.globalAlpha = e; txt(p.label.toUpperCase(), 70, 430, '34px JBM', Y, 'left', 5);
  const n = p.value * eo((lt - 0.1) / 1.0); const s = (p.prefix || '') + (p.decimals ? n.toFixed(p.decimals) : Math.round(n).toLocaleString('en-US')) + (p.suffix || '');
  txt(s, 64, 640, `${fit(s, '#px IDB', 940, 280)}px IDB`, '#fff', 'left');
  if (p.sub) { const k = eo((lt - 0.8) / 0.4); g.globalAlpha = e * k; wrapLines(p.sub, '44px ISemi', 900).forEach((l, i) => txt(l, 70, 830 + i * 60, '44px ISemi', 'rgba(255,255,255,0.75)', 'left')); }
  g.globalAlpha = 1;
};
TAPE.scenes.list = (p, lt, e) => {
  g.globalAlpha = e; txt((p.title || '').toUpperCase(), 70, 400, '34px JBM', Y, 'left', 5);
  (p.rows || []).forEach((r, i) => { const k = eo((lt - 0.2 - i * 0.18) / 0.35); if (k <= 0) return; const y = 500 + i * 132;
    g.globalAlpha = e * k; g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(70, y - 52, W - 140, 108);
    txt(String(i + 1).padStart(2, '0'), 100, y + 2, '40px JBM', Y, 'left');
    txt(r[0], 200, y + 2, `${fit(r[0], '#px IDBold', 560, 54)}px IDBold`, '#fff', 'left');
    if (r[1]) txt(r[1], W - 100, y + 2, '40px JBM', r[2] || 'rgba(255,255,255,0.7)', 'right'); });
  g.globalAlpha = 1;
};
TAPE.scenes.cta = (p, lt, e) => {
  g.globalAlpha = e * eo(lt / 0.4);
  txt('TRY IT', 70, 470, '40px JBM', Y, 'left', 8);
  txt(p.line1 || 'Free practice desk', 64, 600, `${fit(p.line1 || '', '#px IDB', 940, 120)}px IDB`, '#fff', 'left');
  g.globalAlpha = e * eo((lt - 0.35) / 0.4); g.fillStyle = Y; g.font = '70px JBM'; const w = g.measureText(p.line2).width;
  g.fillRect(64, 700, w + 70, 120); txt(p.line2, 99, 762, '70px JBM', '#0b0b0d', 'left');
  if (logo.naturalWidth) { g.globalAlpha = e * eo((lt - 0.6) / 0.4); g.drawImage(logo, 70, 880, 150, 150); }
  g.globalAlpha = e * eo((lt - 0.8) / 0.4); txt('Trading involves risk. Not financial advice.', 70, 1470, '30px ISemi', 'rgba(255,255,255,0.45)', 'left');
  g.globalAlpha = 1;
};

/* ---------- MEME: classic white top bar + a chart that plays the joke out ---------- */
const MEME = { scenes: {} };
MEME.bg = (t) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); };
function memePath(kind, n) { // illustrative price path, 0..1 vertical, not market data
  const out = []; let v = 0.35; const rnd = i => Math.sin(i * 12.9898) * 43758.5453 % 1;
  for (let i = 0; i < n; i++) { const f = i / (n - 1), j = (rnd(i) - 0.5) * 0.03;
    if (kind === 'tp_miss') v = f < 0.72 ? 0.3 + f / 0.72 * 0.48 + j : 0.78 - (f - 0.72) / 0.28 * 0.62 + j;
    else if (kind === 'instant_red') v = f < 0.35 ? 0.55 + j : 0.55 - (f - 0.35) / 0.65 * 0.42 + j * 2;
    else if (kind === 'exit_pump') v = f < 0.45 ? 0.45 - f * 0.25 + j : f < 0.55 ? 0.34 + j : 0.34 + (f - 0.55) / 0.45 * 0.55 + j;
    else if (kind === 'sl_move') v = 0.6 - f * 0.48 + j * 1.5;
    out.push(clamp(v, 0.03, 0.97)); }
  return out;
}
MEME.scenes.meme = (p, lt, e, i) => {
  const dur = beatDur(i);
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, 560);
  const lines = wrapLines(p.top, '66px IDB', 960);
  lines.forEach((l, k) => txt(l, W/2, 560/2 - (lines.length - 1) * 40 + k * 80 + 20, '66px IDB', '#000'));
  // chart panel
  const x0 = 70, x1 = W - 70, y0 = 660, y1 = 1180;
  g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 1;
  for (let y = y0; y <= y1; y += 65) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); }
  const path = memePath(p.pattern, 60), prog = clamp(lt / (dur * 0.9)), shown = Math.max(2, Math.floor(prog * path.length));
  const X = k => lerp(x0, x1 - 60, k / (path.length - 1)), Yv = v => lerp(y1, y0, v);
  const line = (v, col, label) => { g.setLineDash([16, 12]); g.strokeStyle = col; g.lineWidth = 4; g.beginPath(); g.moveTo(x0, Yv(v)); g.lineTo(x1, Yv(v)); g.stroke(); g.setLineDash([]);
    g.fillStyle = col; rr(x1 - 150, Yv(v) - 26, 150, 52, 10); g.fill(); txt(label, x1 - 75, Yv(v) + 2, '30px JBM', '#000'); };
  if (p.pattern === 'tp_miss') line(0.8, '#3ee0a0', 'TP');
  if (p.pattern === 'sl_move') { const sv = lerp(0.42, 0.08, eo(prog * 1.2)); line(sv, '#ff6b5e', 'SL'); }
  if (p.pattern === 'instant_red' || p.pattern === 'exit_pump') { const ek = p.pattern === 'instant_red' ? 0.33 : 0.5, ex = Math.floor(ek * (path.length - 1));
    if (shown > ex) { g.fillStyle = p.pattern === 'instant_red' ? '#5b8cff' : '#ffd23f'; g.beginPath(); g.arc(X(ex), Yv(path[ex]), 16, 0, 7); g.fill();
      txt(p.pattern === 'instant_red' ? 'YOU BUY' : 'YOU SELL', X(ex), Yv(path[ex]) - 50, '30px JBM', '#fff'); } }
  const up = path[shown - 1] >= path[0];
  g.strokeStyle = up ? '#3ee0a0' : '#ff6b5e'; g.lineWidth = 8; g.lineJoin = 'round'; g.beginPath();
  for (let k = 0; k < shown; k++) { const xx = X(k), yy = Yv(path[k]); k ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(X(shown - 1), Yv(path[shown - 1]), 12, 0, 7); g.fill();
  if (prog > 0.92 && p.react) { const k = back((lt - dur * 0.85) / 0.35); g.save(); g.translate(W/2, 930); g.scale(k, k); txt(p.react, 0, 0, '170px IDB', '#fff'); g.restore(); }
};
MEME.scenes.punch = (p, lt, e) => {
  g.globalAlpha = e; g.fillStyle = '#fff'; g.fillRect(0, 0, W, 560);
  txt('MEANWHILE ON MINTDESK', W/2, 300, '40px JBM', '#000', 'center', 6);
  const k = back(lt / 0.5); g.save(); g.translate(W/2, 830); g.scale(clamp(k, 0, 1.1), clamp(k, 0, 1.1));
  wrapLines(p.line, '96px IDB', 920).forEach((l, i, a) => txt(l, 0, (i - (a.length - 1) / 2) * 110, '96px IDB', '#3ee0a0')); g.restore();
  g.globalAlpha = e * eo((lt - 0.6) / 0.4); wrapLines(p.sub, '46px ISemi', 900).forEach((l, i) => txt(l, W/2, 1060 + i * 62, '46px ISemi', '#fff'));
  g.globalAlpha = 1;
};
MEME.scenes.cta = (p, lt, e) => {
  g.globalAlpha = e; g.fillStyle = '#fff'; g.fillRect(0, 0, W, 560);
  txt('tag the friend who does this', W/2, 300, '54px IDB', '#000');
  if (logo.naturalWidth) { const k = back(lt / 0.5); g.save(); g.translate(W/2, 790); g.scale(clamp(k, 0, 1.1), clamp(k, 0, 1.1)); g.drawImage(logo, -110, -110, 220, 220); g.restore(); }
  g.globalAlpha = e * eo((lt - 0.4) / 0.4); txt(p.line1, W/2, 990, '70px IDB', '#fff'); txt(p.line2, W/2, 1080, '52px JBM', '#3ee0a0');
  g.globalAlpha = e * eo((lt - 0.7) / 0.4); txt('Trading involves risk. Not financial advice.', W/2, 1470, '30px ISemi', 'rgba(255,255,255,0.45)');
  g.globalAlpha = 1;
};
MEME.over = (t) => { const gp = curGroup(t); if (!gp) return;
  const s = gp.w.map(w => w[0]).join(' '); const y = 1330;
  g.save(); g.lineWidth = 12; g.strokeStyle = '#000'; g.lineJoin = 'round'; g.font = '60px IDB'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.strokeText(s, W/2, y); g.fillStyle = '#ffe14d'; g.fillText(s, W/2, y); g.restore(); };

/* ---------- RECEIPT: on-chain proof printed on paper ---------- */
const PAPER = '#f4f0e6', INK = '#16181d';
const RECEIPT = { scenes: {} };
RECEIPT.bg = (t) => { const lg = g.createLinearGradient(0, 0, 0, H); lg.addColorStop(0, '#08261d'); lg.addColorStop(1, '#030807'); g.fillStyle = lg; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(62,224,160,0.05)'; for (let i = 0; i < 40; i++) { const x = (i * 97 + t * 20) % W, y = (i * 211) % H; g.fillRect(x, y, 2, 2); } };
function paper(x, y, w, h) { g.fillStyle = PAPER; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h);
  for (let k = 0; k <= 24; k++) g.lineTo(x + w - k * w / 24, y + h + (k % 2 ? 16 : 0)); g.closePath();
  g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 40; g.fill(); g.restore(); }
function dashes(x0, x1, y) { g.setLineDash([8, 8]); g.strokeStyle = 'rgba(22,24,29,0.4)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); g.setLineDash([]); }
RECEIPT.scenes.receipt = (p, lt, e) => {
  const P = D.payouts, rows = P.recent.slice(0, 4), fullH = 300 + rows.length * 100 + 160;
  const h = fullH * eo(lt / 1.6), x = 140, w = 800, y = 300;
  g.globalAlpha = e; g.fillStyle = '#1e2420'; rr(110, 270, 860, 40, 20); g.fill(); // printer slot
  g.save(); g.beginPath(); g.rect(0, 300, W, h + 20); g.clip();
  paper(x, y, w, fullH);
  txt('MINTDESK', W/2, y + 70, '44px JBM', INK, 'center', 8); txt('PAYOUT RECEIPTS · SOLANA', W/2, y + 120, '24px JBMm', 'rgba(22,24,29,0.6)', 'center', 3);
  dashes(x + 40, x + w - 40, y + 165);
  rows.forEach((q, i) => { const yy = y + 230 + i * 100; txt(money(q.amount, true) + ' USDC', x + 50, yy, '40px JBM', INK, 'left');
    txt('tx ' + short(q.tx), x + w - 50, yy, '26px JBMm', 'rgba(22,24,29,0.6)', 'right'); txt('$' + (q.size / 1000) + 'K desk · ' + q.plan, x + 50, yy + 38, '22px JBMm', 'rgba(22,24,29,0.5)', 'left'); });
  const ty = y + 230 + rows.length * 100; dashes(x + 40, x + w - 40, ty - 20);
  txt('TOTAL PAID (' + P.count + ')', x + 50, ty + 40, '32px JBM', INK, 'left'); txt(money(P.total, true), x + w - 50, ty + 40, '40px JBM', INK, 'right');
  g.restore();
  if (lt > 1.7) { const k = back((lt - 1.7) / 0.35); g.save(); g.translate(760, y + fullH - 90); g.rotate(-0.2); g.scale(clamp(k, 0, 1.3), clamp(k, 0, 1.3));
    g.strokeStyle = '#0e9f63'; g.lineWidth = 6; rr(-150, -50, 300, 100, 14); g.stroke(); txt('ON-CHAIN', 0, 3, '46px JBM', '#0e9f63', 'center', 4); g.restore(); }
  g.globalAlpha = 1;
};
RECEIPT.scenes.wallet = (p, lt, e) => {
  const r = D.reserve; g.globalAlpha = e;
  paper(110, 330, 860, 700);
  txt('RESERVE WALLET', W/2, 410, '34px JBM', INK, 'center', 6); dashes(150, 930, 455);
  roll(r.total, W/2, 590, 150, '#0e7a4d', lt);
  txt(r.usdc.toFixed(2) + ' USDC   +   ' + r.sol.toFixed(2) + ' SOL', W/2, 730, '36px JBMm', INK); dashes(150, 930, 790);
  txt('anyone can check it on Solscan:', W/2, 850, '28px ISemi', 'rgba(22,24,29,0.65)');
  txt(r.address, W/2, 920, `${fit(r.address, '#px JBMm', 800, 28)}px JBMm`, INK);
  g.globalAlpha = 1;
};
RECEIPT.scenes.cta = (p, lt, e) => {
  g.globalAlpha = e; paper(190, 360, 700, 560);
  if (logo.naturalWidth) g.drawImage(logo, W/2 - 90, 420, 180, 180);
  txt(p.line1, W/2, 690, '60px IDB', INK); dashes(240, 840, 750); txt(p.line2, W/2, 830, '54px JBM', '#0e7a4d');
  g.globalAlpha = e * eo((lt - 0.6) / 0.4); txt('Trading involves risk. Not financial advice.', W/2, 1470, '30px ISemi', 'rgba(255,255,255,0.5)');
  g.globalAlpha = 1;
};
RECEIPT.over = (t) => { txt('PROOF, NOT PROMISES', W/2, 200, '30px JBM', '#3ee0a0', 'center', 8);
  const gp = curGroup(t); if (!gp) return; const s = gp.w.map(w => w[0]).join(' ');
  g.font = '50px JBM'; const w = Math.min(g.measureText(s).width + 70, 1000); const k = eo((t - gp.s + 0.05) / 0.15);
  g.globalAlpha = k; g.fillStyle = PAPER; rr(W/2 - w/2, 1250, w, 92, 46); g.fill(); txt(s, W/2, 1297, `${fit(s, '#px JBM', 940, 50)}px JBM`, INK); g.globalAlpha = 1; };

/* ---------- BOARD: broadcast scoreboard for the cups ---------- */
const BOARD = { scenes: {} };
BOARD.bg = (t) => { const lg = g.createLinearGradient(0, 0, 0, H); lg.addColorStop(0, '#071a4a'); lg.addColorStop(1, '#02050f'); g.fillStyle = lg; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 5; i++) { const a = -0.5 + i * 0.25 + Math.sin(t * 0.6 + i) * 0.05; g.save(); g.translate(W/2, -100); g.rotate(a);
    const bl = g.createLinearGradient(0, 0, 0, 1700); bl.addColorStop(0, 'rgba(160,200,255,0.16)'); bl.addColorStop(1, 'rgba(160,200,255,0)'); g.fillStyle = bl; g.fillRect(-60, 0, 120, 1700); g.restore(); } };
BOARD.scenes.board = (p, lt, e) => {
  const C2 = D.practiceCup || { rows: [] }; g.globalAlpha = e;
  g.fillStyle = '#e8f0ff'; rr(90, 330, 900, 110, 18); g.fill(); txt((p.title || 'PRACTICE CUP').toUpperCase(), 130, 387, '50px IDB', '#071a4a', 'left');
  g.fillStyle = '#ff3b5c'; rr(800, 355, 150, 62, 12); g.fill(); txt('LIVE', 875, 388, '34px JBM', '#fff');
  C2.rows.slice(0, 5).forEach((r, i) => { const k = eo((lt - 0.3 - i * 0.16) / 0.35); if (k <= 0) return; const y = 480 + i * 118;
    g.globalAlpha = e * k; g.fillStyle = i === 0 ? 'rgba(255,210,63,0.95)' : 'rgba(20,40,100,0.92)'; rr(lerp(-900, 90, k), y, 900, 100, 16); g.fill();
    const fg = i === 0 ? '#071a4a' : '#fff', xo = lerp(-900, 90, k);
    txt('#' + r.rank, xo + 50, y + 52, '44px IDB', fg, 'left'); txt(r.trader, xo + 190, y + 52, '40px JBM', fg, 'left'); txt(pct(r.gain), xo + 860, y + 52, '46px IDB', i === 0 ? '#071a4a' : '#3ee0a0', 'right'); });
  g.globalAlpha = 1;
};
BOARD.scenes.prize = (p, lt, e) => {
  g.globalAlpha = e; txt('PRIZE', W/2, 430, '40px JBM', '#9fc0ff', 'center', 10);
  const k = back(lt / 0.5); g.save(); g.translate(W/2, 640); g.scale(clamp(k, 0, 1.15), clamp(k, 0, 1.15));
  g.shadowColor = 'rgba(255,210,63,0.7)'; g.shadowBlur = 60; txt(p.big, 0, 0, `${fit(p.big, '#px IDB', 920, 210)}px IDB`, '#ffd23f'); g.restore();
  g.globalAlpha = e * eo((lt - 0.5) / 0.4); wrapLines(p.sub, '46px ISemi', 880).forEach((l, i) => txt(l, W/2, 840 + i * 62, '46px ISemi', '#e8f0ff'));
  g.globalAlpha = 1;
};
BOARD.scenes.cta = (p, lt, e) => {
  g.globalAlpha = e; if (logo.naturalWidth) { const k = back(lt / 0.5); g.save(); g.translate(W/2, 560); g.scale(clamp(k, 0, 1.1), clamp(k, 0, 1.1)); g.drawImage(logo, -120, -120, 240, 240); g.restore(); }
  g.globalAlpha = e * eo((lt - 0.3) / 0.4); txt(p.line1, W/2, 790, '76px IDB', '#fff');
  g.fillStyle = '#ffd23f'; g.font = '56px JBM'; const w = g.measureText(p.line2).width + 80; rr(W/2 - w/2, 860, w, 100, 50); g.fill(); txt(p.line2, W/2, 911, '56px JBM', '#071a4a');
  g.globalAlpha = e * eo((lt - 0.7) / 0.4); txt('Trading involves risk. Not financial advice.', W/2, 1470, '30px ISemi', 'rgba(255,255,255,0.45)');
  g.globalAlpha = 1;
};
BOARD.over = (t) => { txt('MINTDESK SPORTS DESK', 70, 210, '28px JBM', '#9fc0ff', 'left', 6);
  const gp = curGroup(t); if (!gp) return; const s = gp.w.map(w => w[0]).join(' ');
  g.fillStyle = 'rgba(7,26,74,0.95)'; g.fillRect(0, 1240, W, 110); g.fillStyle = '#ffd23f'; g.fillRect(0, 1240, 16, 110);
  txt(s, 70, 1296, `${fit(s, '#px IDBold', 940, 58)}px IDBold`, '#fff', 'left'); };

const STYLES = {
  desk: { bg: (t, en) => { background(t, en); wipe(t); }, scenes: S, over: (t) => { header(t); vignette(); captions(t); } },
  tape: TAPE, meme: MEME, receipt: RECEIPT, board: BOARD,
};

window.seek = t => {
  const ST = STYLES[R.style] || STYLES.desk;
  let bi = T.beats.findIndex(b => t < b.until); if (bi < 0) bi = T.beats.length - 1;
  const energy = R.beats[bi].scene === 'hook' ? 1 : 0.3;
  g.save(); ST.bg(t, energy); g.restore();
  // current scene; the next one starts entering 0.25 s before its line
  T.beats.forEach((b, i) => { const st = b.start - 0.25, en = b.until + 0.05; if (t < st || t > en) return;
    const lt = t - st, last = i === T.beats.length - 1;
    const e = eo(lt / 0.35) * (last ? 1 : 1 - eo((t - (b.until - 0.25)) / 0.3));
    if (e <= 0.001) return; const fn = ST.scenes[R.beats[i].scene] || S[R.beats[i].scene];
    if (fn) { g.save(); fn(R.beats[i].p || {}, lt, e, i); g.restore(); } });
  g.save(); ST.over(t); g.restore();
};
})();
