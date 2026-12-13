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

window.seek = t => {
  let bi = T.beats.findIndex((b, i) => t < b.until); if (bi < 0) bi = T.beats.length - 1;
  const energy = R.beats[bi].scene === 'hook' ? 1 : 0.3;
  background(t, energy); wipe(t);
  // draw current scene; the next one starts entering 0.25 s before its line
  T.beats.forEach((b, i) => { const st = b.start - 0.25, en = b.until + 0.05; if (t < st || t > en) return;
    const lt = t - st, last = i === T.beats.length - 1;
    const e = eo(lt / 0.35) * (last ? 1 : 1 - eo((t - (b.until - 0.25)) / 0.3));
    if (e <= 0.001) return; const fn = S[R.beats[i].scene]; if (fn) fn(R.beats[i].p || {}, lt, e); });
  header(t); vignette(); captions(t);
};
})();
