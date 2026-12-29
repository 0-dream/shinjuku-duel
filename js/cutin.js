'use strict';
/* 大招、领域、变身的动态漫画。全场定格，只播放这里的画面。
   用的都是彩色原画和动画截图，线条是 paint.js 里带起伏的彩色笔触。五条悟的画面从撕开的洞里进出，宿傩的用刀切开。
   每段按下面的 LEN（帧）编排，实际播放时长由 config.js 的 cut 决定，会等比缩放。 */
const LEN = { ult: 180, domain: 204, awaken: 264 };
const soft = () => Main.g?.reduced ? .3 : 1;
const shake = (c, t, at, n, len = 16) => { const j = t >= at ? n * soft() * (1 - seg(t, at, at + len)) ** 2 : 0; c.translate(rnd(-j, j), rnd(-j, j)); };
/* 天幕铺满整屏：旋涡的中心放在 (x, y)，一格像素放大 z 倍 */
function sky(c, k, x = 640, y = 360, z = 4.1) { c.save(); c.imageSmoothingEnabled = false; c.drawImage(IMG['ar_' + k], x - 234 * z, y - 130 * z, 468 * z, 234 * z); c.restore(); }
/* 往外冲或往里收的一把光丝，每根都带弯。v > 0 往外 */
function gust(p, x, y, r0, r1, n, w, t, seed, v = .03, o = {}) {
  const { a0 = 0, a1 = TAU, sq = 1, bend = .1 } = o; for (let i = 0; i < n; i++) { const g = hash(seed + i * 5.3), T = t * Math.abs(v) * (.6 + g * .8) + hash(seed + i * 1.7), u = T % 1, m = Math.floor(T), d = (v > 0 ? u : 1 - u) ** 1.5, a = a0 + (a1 - a0) * hash(seed + i * 3.9 + m * .37), C = Math.cos(a), S = Math.sin(a) * sq, r = lerp(r0, r1, d), L = (r1 - r0) * (.07 + d * .3); p.sweep(x + C * r, y + S * r, x + C * (r + L), y + S * (r + L), w * (.25 + d * g * 1.5) * Math.sin(Math.PI * u) ** .6, (hash(i + m) - .5) * bend * 2, i + m, .35, t, .012); } return p;
}

/* ---- 转场 ---- */
/* 撕开的洞：边缘忽进忽出，带着尖。绕的方向和 rect 相反，填色时正好挖空 */
function holePath(p, x, y, R, t) { const n = 87; for (let i = n; i >= 0; i--) { const a = i / n * TAU, j = i % n, h = hash(j * 3.1), r = R * (1 + .026 * Math.sin(a * 5 + t * .13) + .02 * Math.sin(a * 13 - t * .19)) + (j % 3 ? 0 : h * h * (16 + R * .13)); p[i === n ? 'moveTo' : 'lineTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } p.closePath(); }
/* 洞口：几层颜色的毛边，外面再撕出一圈弯刃 */
function rim(c, x, y, R, t, skin = 'blue') {
  const S = SKIN[skin], k = Math.min(1, .25 + R / 320), p = new Path2D(); holePath(p, x, y, R, t); c.save(); c.lineJoin = 'miter'; c.miterLimit = 4; for (const [i, w] of [[0, 32], [1, 21], [2, 12], [4, 4]]) { c.strokeStyle = S[i]; c.lineWidth = w * k; c.stroke(p); } c.restore();
  new Brush().torn(x, y, R * 1.08 + 10, 12, 40 * k, 3, { a0: t * .05, a1: t * .05 + TAU, t, len: .9 }).torn(x, y, R * .88, 9, 20 * k, 8, { a0: -t * .07, a1: TAU - t * .07, t, len: .7 }).paint(c, skin);
}
/* draw 画在洞外面，洞里露出底下的画面 */
function iris(c, x, y, R, t, draw, skin) { if (R <= 0) return draw(c); if (R < 1500) { c.save(); c.beginPath(); c.rect(-90, -90, W + 180, H + 180); holePath(c, x, y, R, t); c.clip(); draw(c); c.restore(); rim(c, x, y, R, t, skin); } }
/* 刀口：黑、暗红、亮红、白，一层压一层 */
const EDGE = [[INK, 17], ['#8c0a20', 11], ['#f0303a', 6], ['#fff', 2]], seam = (c, P, cols = EDGE) => cols.forEach(([col, w]) => strokePts(c, P, col, w));
/* 刀切：先把整幅画画到另一张画布上，沿 cuts 切成几条，画面顺着刀口错开一点，再上下分开，缝里露出底下的画面。
   cuts 是每一刀到画面中心的距离，k 从 0 到 1。竖着分开，左右两边才不会露出画框 */
function shear(c, ang, cuts, k, draw) {
  if (k <= 0) return draw(c); if (k >= 1) return; if (!SNAP[0] || SNAP[0].width !== c.canvas.width) SNAP.splice(0, 2, ...mkCv(c.canvas.width, c.canvas.height)); const [v, x] = SNAP; x.globalCompositeOperation = 'source-over'; x.setTransform(RS, 0, 0, RS, 0, 0); x.save(); draw(x); x.restore();
  const C = Math.cos(ang), S = Math.sin(ang), T = Math.abs(S / C) * W / 2 + 30, R = 1900, e = [-R, ...cuts, R], n = e.length - 1, P = (u, d) => [W / 2 + C * u - S * d, H / 2 + S * u + C * d], slip = 26 * eOut(seg(k, 0, .16)), z = 1.05;
  for (let i = 0; i < n; i++) {
    const up = i < n / 2, rank = up ? i : n - 1 - i, far = up ? H / 2 + e[i + 1] / C + T : H / 2 - e[i] / C + T, y = (up ? -1 : 1) * (6 * eOut(seg(k, 0, .1)) + far * eIn(seg(k, .1 + rank * .08, 1))), m = i % 2 ? slip : -slip; c.save(); c.translate(0, y); poly(c, [P(-R, e[i]), P(R, e[i]), P(R, e[i + 1]), P(-R, e[i + 1])]); c.save(); c.clip(); c.drawImage(v, W / 2 * (1 - z) + C * m, H / 2 * (1 - z) + S * m, W * z, H * z); c.restore();
    for (const d of [i ? e[i] : 0, i < n - 1 ? e[i + 1] : 0]) if (d || n === 2) seam(c, [P(-R, d), P(R, d)]); c.restore();
  }
}
/* 开头：街道沉进黑里，只剩出招者。五条悟这边是收拢的洞，宿傩这边是合上的刀口 */
function intoInk(c, g, u, t) {
  const f = u.f, d = f.doll, one = f.id === '1', x = clamp(W / 2 + f.x - g.cam, 120, W - 120), y = GY + f.y - 170, k = eIO(seg(t, 0, 10)); c.fillStyle = INK;
  if (one) { const R = lerp(1000, 0, k); c.beginPath(); c.rect(-60, -60, W + 120, H + 120); if (R > 1) holePath(c, x, y, R, t); c.fill(); if (R > 40) rim(c, x, y, R, t); }
  else { const D = lerp(720, 0, k), a = -.3, C = Math.cos(a), S = Math.sin(a), P = (l, o) => [x + C * l - S * o, y + S * l + C * o]; for (const s of [-1, 1]) { poly(c, [P(-1900, s * D), P(1900, s * D), P(1900, s * 1900), P(-1900, s * 1900)]); c.fill(); if (D > 4) seam(c, [P(-1900, s * D), P(1900, s * D)]); } }
  gust(new Brush(), x, y, 190, 1100, 34, 15, t + 20, 5, -.045).paint(c, one ? 'blue' : 'red', 1);
  c.save(); c.imageSmoothingEnabled = false; c.translate((Math.round(d.X) - CX) * PX, Math.round(d.Y) * PX); c.scale(d.dir * PX, PX); c.drawImage(d.render(0, '#ffffff'), -115, -150); c.restore();
}

/* 彩图：图上的点 (u, v) 落在屏幕 (x, y)，宽 w。返回把图上坐标换成屏幕坐标的函数，线条靠它跟住眼睛和指尖 */
function film(c, key, u, v, x, y, w) { shot(c, key, u, v, x, y, w); const h = w * 9 / 16; return p => [x + (p[0] - u) * w, y + (p[1] - v) * h]; }
const SIX = { c1a: [[.4115, .374], [.577, .3245]], k1void: [[.4333, .526], [.5844, .5305]] }, SIGN = [.49, .565]; // 两张图里双眼和指尖的位置
/* 睁眼的形状：上下两道弧夹出来的缝。w、h 是半宽、半高 */
function lid(p, x, y, w, h, a = 0) { const C = Math.cos(a), S = Math.sin(a), P = (m, n) => [x + C * m - S * n, y + S * m + C * n]; p.moveTo(...P(-w, 0)); p.quadraticCurveTo(...P(-w * .1, -h * 2), ...P(w, 0)); p.quadraticCurveTo(...P(w * .1, h * 2), ...P(-w, 0)); }
/* 从眼里窜出来的蓝电 */
function glare(c, at, E, t, n, L, w, k = 1) { const p = new Brush(), s = t >> 2; E.forEach((e, i) => { const [x, y] = at(e); for (let j = 0; j < n; j++) { const h = hash(s * 1.7 + j * 3.1 + i * 9), a = (i ? -.25 : Math.PI + .25) + (h - .5) * 2, l = L * (.55 + hash(s + j * 7.7 + i) * .8); p.bolt(x + Math.cos(a) * 46, y + Math.sin(a) * 26, x + Math.cos(a) * l, y + Math.sin(a) * l * .66, w * k, s * 5 + j + i * 7, .15, 2); } }); p.paint(c, 'blue', 1); }
/* 屏幕底下窜上来的一排火 */
function blazeRow(c, t, k, skin, n = 8, s = 2.4, y = H + 40, o = {}) { const { lo = -90, hi = W + 90 } = o; for (let i = 0; i < n; i++) { const h = hash(i * 3.7), z = s * (.65 + h * .75), x = (i + .5 + (h - .5) * .7) * W / n; if (x + z * 100 < lo || x - z * 100 > hi) continue; flowLoop(c, 'flame', t / 2.4 + i * 4, x, y, z * (i % 2 ? 1 : -1), z * k * 1.08, skin, o); } } // lo、hi 是看得见的左右边界，外面的火不画
/* 斜着的黑底，给竖排的名字用。x0 是上沿，x1 是下沿，s = -1 压住左边，1 压住右边 */
function slab(c, x0, x1, s) { c.fillStyle = INK; poly(c, [[s * 1500 + 640, -90], [x0, -90], [x1, H + 90], [s * 1500 + 640, H + 90]]); c.fill(); seam(c, [[x0, -90], [x1, H + 90]]); }

/* 茈胀到比屏幕还大：里面是翻卷的紫焰，几道粗电从中心劈出来 */
function core(c, x, y, r, t) {
  if (r < 6) return; const z = clamp(r / 210, .4, 5), n = t >> 2, b = new Brush(), p = new Path2D(); holePath(p, x, y, r, t); c.save(); c.clip(p); wash(c, '#2b0866'); flowLoop(c, 'swirl', t / 1.6, x, y, z * 1.9, z * 1.5, ['#3d0c8c', '#5a16bd', '#8a2cf0', '#c26bff', '#f3d4ff'], { rot: t * .03 }); flowLoop(c, 'swirl', t / 1.6 + 6, x, y, -z * .95, z * .8, 'vio', { rot: 2 - t * .05 });
  for (let i = 0; i < 7; i++) { const a = (i + hash(n * 1.3 + i * 4.7)) / 7 * TAU, l = Math.min(r, 760) * (.8 + hash(n + i * 2.3) * .5); b.bolt(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l * .8, 10 + z * 9, n * 5 + i, .16, 3); } b.paint(c, 'vio', 1); c.restore(); rim(c, x, y, r, t, 'vio');
}
const SHADE = ['#09060f', '#09060f', '#160c2b', '#2b1656', '#4a25a0'], HEM = { edge: '#6f3df0' }; // 影子：黑的，边上一圈细细的紫
const SOOT = ['#0a0306', '#0a0306', '#23070d', '#4a0c15', '#8a1620'], CHAR = '#d3202b'; // 黑焰：黑的，边上一圈细细的红

const COMIC = {
  /* 茈：左边砸进来苍，右边砸进来赫，两半拉开，两颗球绕着转拢，叠成一颗，再推出去 */
  '1a': (c, g, u, t) => {
    const X = 640, Y = 352, BX = 312, BY = 364, HIT = 70, OUT = 92, big = c => { wash(c, '#1d0745'); core(c, X, Y, 1500, t); };
    if (t < OUT) {
      const e = eIn(seg(t, 46, HIT)), a = -.5 + t * .02 + e * 5.4, R = 330 * (1 - e), at = s => [X + Math.cos(a) * R * 1.05 * s, Y + Math.sin(a) * R * .42 * s], boom = t >= HIT; c.save(); shake(c, t, 14, 16, 9); shake(c, t, 27, 16, 9); shake(c, t, HIT, 26); wash(c, '#07040e');
      if (t > 38) { const n = boom ? .055 : -.034; for (const [s, skin] of [[-1, 'blue'], [1, 'red']]) gust(new Brush(), X, Y, boom ? 150 : 330, 980, 30, 26, t, s + 4, n, { a0: s < 0 ? Math.PI / 2 : -Math.PI / 2, a1: s < 0 ? Math.PI * 1.5 : Math.PI / 2 }).paint(c, boom ? 'vio' : skin, 1); if (!boom) { flowLoop(c, 'swirl', t / 2, X, Y, 1 + e * 2.4, .8 + e * 1.6, 'vio', { a: .3 + e * .7 }); drawFlare(c, ...at(1), 228, t); drawBlue(c, ...at(-1), 98, t); if (e > .06) { const b = new Brush(), s = t >> 1; for (let i = 0; i < 4; i++) b.bolt(...at(-1), ...at(1), 7 + e * 12, s * 3 + i, .3, 2); b.paint(c, 'vio', 1); } } }
      const half = (s, at, key, U, V, w, word, wx, wy, skin) => { // 斜着的半幅画面
        const k = eOut(seg(t, at, at + 8)); if (k <= 0 || t > 56) return; const S = SKIN[skin], P = [[694, -90], [586, H + 90]]; c.save(); c.translate(s * ((1 - k) * 860 + eIn(seg(t, 40, 55)) * 860), 0); c.save(); poly(c, [[s * 1500 + 640, -90], ...P, [s * 1500 + 640, H + 90]]); c.clip(); shot(c, key, U, V, 640 + s * 320, 360, w + (t - at) * 6); gust(new Brush(), 640 + s * 320, 380, 330, 900, 20, 17, t, at, s < 0 ? -.04 : .05).paint(c, skin, 1); c.restore();
        seam(c, P, [[INK, 30], [S[1], 19], [S[2], 11], [S[4], 4]]); brushText(c, word, wx, wy, 236, { t, at: at + 4, halo: S[2], lw: 26 }); c.restore();
      }; half(-1, 13, 'k1pull', .5, .54, 1500, '苍', 178, 548, 'blue'); half(1, 26, 'k1push', .71, .44, 2280, '赫', 1098, 182, 'red');
      if (boom) { const q = t - HIT, k = eOut(seg(q, 0, 9)); blow(c, q / 1.25, X, Y, 4.6 * k, 3.3 * k, 'vio', .4); new Brush().torn(X, Y, 760 * eOut(seg(q, 0, 16)), 15, 70 * (1 - seg(q, 2, 18)), 9, { t, sq: .72 }).paint(c, 'vio'); hollowBall(c, X, Y, 150 * k + 170 * eIn(seg(q, 4, 14)), t * 1.2); core(c, X, Y, 1500 * eIn(seg(q, 5, 22)), t); } c.restore(); return;
    }
    const q = t - OUT, out = eIn(seg(t, 158, 172)); iris(c, BX, BY, 1500 * eIO(seg(t, 168, 180)), t, c => {
      c.save(); shake(c, q, 4, 20); shot(c, duo('k1beam', '#170633', '#f4eaff', '#b884ff'), .5, .5, 690, 345, lerp(1710, 1490, eOut(seg(q, 0, 26))) + q * .55);
      gust(new Brush(), BX, BY, 200, 1450, 44, 30, t, 9, .05).paint(c, 'vio', 1); hollowBall(c, BX, BY, 158 + Math.sin(t * .5) * 5 + eOut(seg(q, 0, 20)) * 22 + out * 160, t); core(c, BX, BY, out * 1500, t);
      if (out < .3) { song(c, '虚式', 806, 470, 50, { vert: 1, ls: 14, a: seg(q, 10, 18), out: '#170633', lw: 13 }); brushText(c, '茈', 990, 512, 330, { t: q, at: 14, halo: '#8a2cff' }); } c.restore();
    }, 'vio'); if (q < 13) iris(c, X, Y, 1 + 900 * eIO(seg(q, 0, 13)), t, big, 'vio');
  },
  /* 影子漫上来，式神现身 */
  '2a': (c, g, u, t) => {
    const words = (c, o) => [...'十种影法术'].forEach((ch, i) => { const k = seg(t, 20 + i * 5, 26 + i * 5); if (k <= 0) return; c.save(); c.globalAlpha *= k; brushText(c, ch, 640 + (i - 2) * 196, 300 + (i % 2 ? 20 : -20), 178, { lw: 18, tilt: 0, ...o }); c.restore(); });
    const rise = c => { // 暗红的云眼底下，影子像火一样往上窜，最后把字和整个画面都吞掉
      sky(c, 'abyss', 640, 330 - t * .5, 4.3); motes(c, 60, 4, t, { cols: ['#ff5a3c', '#ffb98a', INK], vy: -2.6, s: [3, 9] }); const full = eIn(seg(t, 54, 70)), y = H + 60 - full * (H + 330);
      for (let i = 0; i < 9; i++) { const h = hash(i * 3.3 + 2), k = eOut(seg(t, 12 + h * 14, 36 + h * 18)); flowLoop(c, 'flame', t / 2.2 + i * 5, (i + .5 + (h - .5) * .9) * W / 9, y, (1.2 + h) * (i % 2 ? 1 : -1), (2 + hash(i * 7.1) * 1.9) * k, SHADE, { rot: (h - .5) * .34, ...HEM }); }
      blazeRow(c, t + 30, eOut(seg(t, 14, 44)), SHADE, 8, 1.6, y, HEM); words(c, { halo: '#c2151c' }); if (full) { blazeRow(c, t + 7, 1, SHADE, 7, 3, y + 330 * (1 - full), HEM); c.fillStyle = INK; c.fillRect(-90, y + 40, W + 180, H * 2); }
    };
    if (t < 70) { c.save(); wash(c, INK); shake(c, t, 56, 14, 20); t < 22 ? (rise(c), shear(c, -.3, [0], seg(t, 12, 22), c => wash(c, INK))) : rise(c); c.restore(); return; }
    const q = t - 70, m = eOut(seg(q, 0, 56)), frame = c => {
      c.save(); shake(c, q, 2, 22); wash(c, INK); shot(c, duo('k2giant', '#16050b', '#ffeee2', '#d8262a'), lerp(.42, .5, m), lerp(.66, .36, m), 730, 360, lerp(1900, 1260, m) + q * .5); gust(new Brush(), 760, 250, 420, 1300, 34, 24, t, 5, -.032).paint(c, 'red', 1); blazeRow(c, t, eOut(seg(q, 4, 26)), SHADE, 8, 1.2, H + 26, HEM); motes(c, 46, 8, t, { cols: ['#ff5a3c', '#ffb98a', INK], vy: -2.4, s: [3, 9] });
      const x = lerp(-460, 0, eOut(seg(q, 12, 24))); slab(c, x + 338, x + 232, -1); brushText(c, '魔虚罗', 146, 366, 206, { t: q, at: 24, step: 8, vert: 1, halo: '#c2151c' }); c.restore(); if (t > 156) gash(c, 640, 360, -.42, 1050, 92, seg(t, 156, 186), 4);
    }; shear(c, -.42, [0], seg(t, 161, 180), frame); if (q < 10) shear(c, -.42, [0], .001 + seg(q, 0, 10), c => wash(c, INK));
  },
  /* 无量空处：黑暗里先睁开六眼，单手结印，星空从指尖撕开 */
  '1b': (c, g, u, t) => {
    const E = SIX.k1void, cam = (k, q) => [lerp(.509, .5, k), lerp(.53, .5, k), 640, lerp(350, 360, k), lerp(2480, 1330, k) + q];
    if (t < 46) {
      const q = t - 12, open = eIn(seg(q, 20, 34)), p = new Path2D(); c.save(); shake(c, q, 6, 10, 9); shake(c, q, 15, 10, 9); wash(c, '#02030b'); E.forEach((e, i) => { const at = 3 + i * 9, x = 640 + (e[0] - .509) * (2480 + q * 8), y = 350 + (e[1] - .53) * (2480 + q * 8) * 9 / 16; if (q > at) lid(p, x, y, 215 * eOut(seg(q, at, at + 5)) + open * 2600, 1 + 56 * eOut(seg(q, at + 3, at + 10)) + open * 1500, -.03); });
      c.save(); c.clip(p); const at = film(c, 'k1void', ...cam(0, q * 8)); c.restore(); if (open < .01) { c.lineJoin = 'round'; for (const [i, w] of [[0, 20], [1, 12], [2, 7], [4, 2.5]]) { c.strokeStyle = SKIN.blue[i]; c.lineWidth = w; c.stroke(p); } } if (q > 12) glare(c, at, E, t, 3, 330 + open * 500, 15); c.restore(); return;
    }
    const q = t - 46, k = eIO(seg(q, 0, 18)), v = cam(k, lerp(272, 0, k) + q * .75), R = eIO(seg(q, 42, 74)) * 1150, tx = 640 + (SIGN[0] - v[0]) * v[4], ty = v[3] + (SIGN[1] - v[1]) * v[4] * 9 / 16;
    iris(c, tx, ty, 1500 * eIO(seg(t, 189, 204)), t, c => {
      c.save(); shake(c, q, 42, 18); wash(c, '#02030b'); const at = film(c, 'k1void', ...v); if (R < 1150) { gust(new Brush(), tx, ty, 420, 1150, 34, 20, t, 2, -.032).paint(c, 'blue', 1); c.save(); c.globalAlpha = 1 - seg(q, 40, 50); brushText(c, '领域展开', 150, 360, 146, { t: q, at: 10, step: 4, vert: 1, gap: 1.04, halo: '#2f6bff' }); c.restore(); }
      if (R > 0) { c.save(); if (R < 1150) { c.beginPath(); holePath(c, tx, ty, R, t); c.clip(); } const z = eOut(seg(q, 42, 100)); sky(c, 'still', 640, 330, 4.7 - z * .4); spell(c, 'void', 640, 330, 3500 - 300 * z + Math.sin(t * .06) * 26, 1, .5, .5); gust(new Brush(), 640, 330, 330, 1150, 60, 22, t, 6, -.02, { bend: .5 }).paint(c, 'void', 1); twinkle(c, 26, t * 2, ['#cfe4ff', '#8fb4ff', '#e2b8ff'], 720); film(c, 'k1voidF', ...v); c.restore(); if (R < 1150) rim(c, tx, ty, R, t); }
      glare(c, at, E, t, 2, 420, 11); const f = seg(q, 14, 44); if (f > 0 && f < 1) new Brush().torn(tx, ty - 40, (1 - f) * 330 + 14, 9, 30 * Math.sin(Math.PI * f), 5, { t, a0: t * .1, a1: t * .1 + TAU }).paint(c, 'blue'); // 光收向指尖
      brushText(c, '无量', 168, 350, 232, { t: q, at: 74, step: 7, vert: 1, gap: 1.02, halo: '#2f6bff' }); brushText(c, '空处', W - 168, 350, 232, { t: q, at: 88, step: 7, vert: 1, gap: 1.02, halo: '#2f6bff' }); c.restore();
    }, 'void');
  },
  /* 伏魔御厨子：斩痕铺满，烧着的天被切开，殿宇露出来 */
  '2b': (c, g, u, t) => {
    const A = -.5, cuts = c => {
      sky(c, 'storm', 640, 300 + t * .9, 4.3); wash(c, INK, .34); blazeRow(c, t, eOut(seg(t, 12, 40)), 'hell', 8, 2.2); motes(c, 90, 6, t, { cols: ['#ff7a3c', '#ffd0a0', '#ee2f2a'], vy: -3.4, s: [3, 9] });
      for (let i = 0; i < 17; i++) gash(c, 640 + (hash(i * 3) - .5) * 900, 360 + (hash(i * 5) - .5) * 520, (i % 2 ? 1 : -1) * (.2 + hash(i) * .8), 720, 26 + hash(i * 7) * 34, seg(t, 13 + i * 2.7, 34 + i * 2.7), i * 1.9);
      [...'领域展开'].forEach((ch, i) => brushText(c, ch, 640 + (i - 1.5) * 250, 360 + (i % 2 ? 26 : -26), 216, { t, at: 18 + i * 7, lw: 26, halo: '#e0142a' })); gash(c, 640, 360, A, 1100, 110, seg(t, 57, 82), 4);
    };
    if (t < 62) { c.save(); shake(c, t, 57, 20); cuts(c); c.restore(); return; }
    const q = t - 62, m = eOut(seg(q, 0, 74)), frame = c => {
      c.save(); shake(c, q, 0, 22); wash(c, INK); shot(c, duo('k2storm', '#160407', '#ffe9dc', '#e02a2a'), .5, lerp(.82, .33, m), 500, 380, lerp(1500, 1180, m) + q * .5); blazeRow(c, t, eOut(seg(q, 6, 30)), 'fire', 9, 1.7, H + 26); slab(c, 1010, 910, 1); motes(c, 70, 6, t, { cols: ['#ff7a3c', '#ffd0a0', '#ee2f2a'], vy: -2.8, s: [3, 9] });
      brushText(c, '伏魔御厨子', 1122, 360, 142, { t: q, at: 26, step: 6, vert: 1, gap: .97, halo: '#ee2f2a' }); c.restore(); if (t > 180) for (let i = 0; i < 3; i++) gash(c, 640, 360 + (i - 1) * 210, -.3, 1100, 74, seg(t, 180 + i * 2, 208 + i * 2), i * 3 + 2);
    }; shear(c, -.3, [-200, 0, 200], seg(t, 187, 204), frame); if (q < 13) shear(c, A, [0], .001 + seg(q, 0, 13), cuts);
  }
};

/* ---- 变身：蓄势 → 睁眼或撕开的一瞬 → 新的样子登场 ---- */
const AWAKEN = {
  1: (c, g, u, t, C) => {
    const E = SIX.c1a, TILT = Math.atan2((E[1][1] - E[0][1]) * 9 / 16, E[1][0] - E[0][0]);
    if (t < 58) { // 眼罩：一条黑布横在眼前，从上沿往下扯开
      const k = eIn(seg(t, 24, 58)), z = 2150 + t * 3; c.save(); shake(c, t, 24, 9, 12); const at = film(c, 'c1a', .494, .36, 640, 350, z), [mx, my] = at([.494, .349]); wash(c, '#31488f', .62 * (1 - k), 'multiply'); if (k > .3) glare(c, at, E, t, 3, 420, 16, k); c.save(); c.translate(mx - k * 260, my + k * 900); c.rotate(TILT - k * .16); const top = -168, bot = 190, p = new Path2D(), sag = 90 * k; p.moveTo(-1100, top); p.quadraticCurveTo(-260 + 500 * k, top - sag * 1.6, 1100, top); p.lineTo(1100, bot); p.quadraticCurveTo(0, bot + 24 + sag, -1100, bot); p.closePath(); c.fillStyle = '#0c0b19'; c.fill(p); for (const [col, w] of [[INK, 14], ['#2d3f9e', 7], ['#a9cbff', 2.4]]) { c.strokeStyle = col; c.lineWidth = w; c.stroke(p); }
      const f = new Pen(), l = new Pen(); for (let i = 0; i < 13; i++) { const h = hash(i * 3.7), y = lerp(top + 22, bot - 16, (i + .5) / 13), x = (hash(i * 8.1) - .5) * 900, L = 260 + h * 420, P = []; for (let j = 0; j <= 10; j++) { const m = j / 10; P.push([x + (m - .5) * L * 2, y - Math.sin(m * Math.PI) * (10 + sag * .8) * (y < 0 ? 1 : -.6) + Math.sin(m * 5 + t * .16 + i) * (2 + 13 * k)]); } (i % 3 ? f : l).path(P, 3 + h * 7, .3 + h * .4); } f.draw(c, '#1f2350'); l.draw(c, '#5667bd'); c.restore(); c.restore(); if (t < 24) iris(c, 640, 350, 1 + 900 * eIO(seg(t, 12, 24)), t, c => wash(c, INK)); return;
    }
    if (t < 104) { // 两只眼睛先后炸出蓝电，然后一齐冲出去
      const q = t - 58, hit = seg(q, 16, 46); c.save(); shake(c, q, 1, 9, 9); shake(c, q, 7, 9, 9); shake(c, q, 16, 24, 16); const at = film(c, 'c1a', .494, .355, 640, 354, lerp(2324, 2520, eOut(seg(q, 0, 16))) + q * 5), p = new Brush();
      E.forEach((e, i) => { const [x, y] = at(e); for (let j = 0; j < 3; j++) { const n = seg(q, 1 + i * 6 + j * 3, 20 + i * 6 + j * 4); if (n > 0 && n < 1) p.torn(x, y, 60 + eOut(n) * (240 + j * 80), 7 + j, (34 - j * 7) * (1 - n), j * 9 + i * 31, { sq: .6, rot: TILT, t, len: .8 }); } }); if (hit > 0 && hit < 1) { const [a, b] = E.map(at), X = (a[0] + b[0]) / 2, Y = (a[1] + b[1]) / 2; for (const [r, d, n, w] of [[1050, 0, 13, 96], [720, .1, 10, 64], [430, .2, 8, 40]]) { const u = seg(hit, d, 1); if (u > 0) p.torn(X, Y, 90 + r * eOut(u), n, w * (1 - u) ** .7, r, { sq: .66, rot: TILT, t, len: .85 }); } gust(p, X, Y, 260, 1200, 34, 40 * Math.sin(Math.PI * hit), t, 12, .055); } p.paint(c, 'blue'); glare(c, at, E, t, 3, 480, 17, seg(q, 2, 12)); c.restore(); return;
    }
    if (t < 154) { // 三格：左眼、右眼、嘴，依次砸进来
      const q = t - 104; c.save(); shake(c, q, 6, 16, 9); shake(c, q, 14, 16, 9); shake(c, q, 22, 20, 10); sky(c, 'still', 640, 360, 4.4);
      for (const [at, x0, x1, dir, U, V, w] of [[0, -60, 424, -1, ...E[0], 3350], [8, 856, 1340, 1, ...E[1], 3350], [16, 424, 856, -1, .521, .628, 2700]]) { const k = eOut(seg(q, at, at + 7)); if (k <= 0) continue; const L = x0 < 0 ? 0 : 46, Rr = x1 > W ? 0 : 46, eye = w > 3000; c.save(); c.translate(0, dir * (1 - k) * 800); panel(c, [[x0 + L, -30], [x1 + Rr, -30], [x1 - Rr, H + 30], [x0 - L, H + 30]], () => { const p = film(c, 'c1a', U, V, x0 < 0 ? 206 : x1 > W ? 1074 : 640, 360, w + (q - at) * 7); if (eye) glare(c, p, [[U, V]], t + at, 3, 330, 14); }, { gut: 12, lw: 6, col: '#bfe4ff' }); c.restore(); } c.restore(); return;
    }
    const q = t - 154, z = lerp(1.62, 1.045, eOut(seg(q, 0, 14))) + q * .0007, [ex, ey] = [640 + (.494 - .5) * W * z, 360 + (.35 - .5) * H * z]; iris(c, ex, ey, 1500 * eIO(seg(q, 96, 110)), t, c => { // 整张画面：俯视
      c.save(); shake(c, q, 0, 26, 20); const at = film(c, 'c1a', .5, .5, 640, 360, W * z); gust(new Brush(), ex, ey, 500, 1200, 34, 24, t, 4, .034).paint(c, 'blue', 1); const n = seg(q, 2, 30); if (n < 1) new Brush().torn(ex, ey, 900 * eOut(n), 15, 80 * (1 - n), 7, { t, sq: .7 }).paint(c, 'blue'); glare(c, at, E, t, 3, 400, 13); motes(c, 60, 5, q, { cols: ['#ffffff', '#9fdcff', '#2f9bff'], vy: -2.6, s: [3, 8] }); plate(c, q, C); c.restore();
    });
    if (q < 9) shutter(c, eIO(seg(q, 0, 9)));
  },
  2: (c, g, u, t, C) => {
    const beats = [22, 44, 60, 72, 80], pulse = c => { // 心跳一下，四周的黑焰就往中间扑一截
      const last = beats.filter(a => t >= a).at(-1) ?? -99, b = Math.max(0, 1 - (t - last) / 12), n = beats.reduce((s, a) => s + eOut(seg(t, a, a + 9)), 0); c.save(); shake(c, t, last, 14, 10); sky(c, 'abyss', 706, 300, 4.4 + b * .12); blazeRow(c, t, 1, 'hell', 8, 2.3); gust(new Brush(), 640, 330, 380, 1100, 34, 22, t, 7, -.026).paint(c, 'red', 1); shot(c, duo('f2a', '#14040a', '#ffa08a'), .53, .45, 660, 372, 1330 + t * 1.8 + b * 60);
      ring(c, 700, 320, n > 4 ? 560 * (5 - n) : 1010 - n * 112, t, b); c.restore();
    };
    const tear = c => { // 先是抓过来的手，再甩上去：狂笑的脸
      const q = t - 92, m = eIO(seg(q, 5, 18)), x = lerp(640, 800, m), y = lerp(380, 282, m); c.save(); shake(c, q, 1, 24); shake(c, q, 17, 12, 9); sky(c, 'storm', 760, 270, 4.6); wash(c, '#b80f1b', .72); blazeRow(c, t, 1, ['#3a0409', '#7a0b14', '#c2151c', '#f0452a', '#ff9a4a'], 8, 3.5, H + 60); gust(new Brush(), 770, 290, 330, 1500, 54, 74, t, 3, .04, { bend: .16 }).paint(c, [INK, INK, INK, INK, '#3a0a10']);
      shot(c, 'c2a', lerp(.58, .72, m), lerp(.7, .2, m), x, y, lerp(2500, 1330, m) + q * 2.2); gust(new Brush(), 770, 290, 560, 1500, 30, 40, t, 8, .05).paint(c, 'red', 1); [30, 35, 40].forEach((a, i) => gash(c, 640, 360 + (i - 1) * 190, -.24 + i * .1, 1100, 84, seg(q, a, a + 26), i * 3 + 1)); c.restore();
    };
    const king = c => { const q = t - 142, k = eOut(seg(q, 0, 18)), w = 1300 * lerp(1.45, 1, k) * (1 + q * .0007); c.save(); shake(c, q, 6, 26, 20); sky(c, 'storm', 640, 330, 4.3); blazeRow(c, t, eOut(seg(q, 0, 22)), 'hell', 7, 3.3); gust(new Brush(), 640, 250, 330, 1200, 46, 28, t, 8, .034).paint(c, 'red', 1); shot(c, 't2', .5, .28, 640, 150 + (1 - k) * 220, w); blazeRow(c, t + 40, eOut(seg(q, 8, 30)), 'fire', 9, 1.25, H + 24); motes(c, 90, 5, q, { cols: ['#ffd9a8', '#ff6a3c', '#ee2f2a'], vy: -3.4, s: [3, 9] }); plate(c, q, C); if (t > 240) for (const s of [-1, 1]) gash(c, 640, 360, .5 * s, 1100, 84, seg(t, s < 0 ? 240 : 243, 270), 5 + s); c.restore(); };
    if (t < 92) { pulse(c); if (t < 24) shear(c, -.3, [0], .001 + seg(t, 12, 24), c => wash(c, INK)); return; } if (t < 134) { tear(c); if (t < 100) shear(c, .24, [0], .001 + seg(t, 92, 100), c => wash(c, INK)); return; }
    if (t < 152) { king(c); return shear(c, -.14, [-190, 0, 190], .001 + seg(t, 134, 152), tear); } shear(c, .5, [0], seg(t, 247, 264), king);
  }
};
/* 一圈往中间扑的黑焰，火舌全朝着 (x, y)，后面透着红。r 是圈的大小，b 是心跳那一下鼓起来多少 */
function ring(c, x, y, r, t, b = 0) {
  const q = .62, R = r * 1.12, s0 = clamp(r / 420, .3, 1.75); if (r > 4) for (const [n, k, skin, o, edge] of [[11, 1.25, 'hell', 0], [16, 1, SOOT, 9, CHAR]]) for (let i = 0; i < n; i++) { const h = hash(i * 3.7 + o), a = (i + h * .7) / n * TAU, C = Math.cos(a), S = Math.sin(a) * q, s = s0 * (.7 + h * .5) * k; flowLoop(c, 'flame', t / 2 + i * 5 + o, x + C * (R + 60 * s), y + S * (R + 60 * s), s * 1.25 * (i % 2 ? 1 : -1), s * (1 + b * .3), skin, { edge, rot: Math.atan2(-S, -C) + Math.PI / 2 }); }
  const p = new Path2D(); c.save(); c.translate(x, y); c.scale(1, q); p.rect(-1600, -1600, 3200, 3200); if (r > 4) holePath(p, 0, 0, R, t); c.fillStyle = INK; c.fill(p); c.restore();
}
/* 黑幕上下拉开 */
function shutter(c, k) { c.fillStyle = INK; for (const s of [-1, 1]) { const y = H / 2 + s * k * 420; c.fillRect(-90, s < 0 ? -90 : y, W + 180, s < 0 ? y + 90 : H + 90 - y); strokePts(c, [[-90, y], [W + 90, y]], PAPER, 5); } }
/* 名字砸在画面两侧。每边一个字就放大，两个字就竖排 */
function plate(c, q, C) { C.awaken.forEach((s, i) => { const one = [...s].length < 2; brushText(c, s, i ? W - 172 : 172, one ? 330 : 350, one ? 300 : 240, { t: q, at: 14 + i * 16, step: 8, vert: 1, gap: 1.02, halo: C.color }); }); }

function drawCut(c, g, u) {
  const t = u.t * LEN[u.k] / u.dur; c.save();
  if (t < 12) intoInk(c, g, u, t); else if (u.k === 'awaken') AWAKEN[u.f.id](c, g, u, t, u.f.C); else COMIC[u.key](c, g, u, t);
  c.restore(); if (u.can) { const b = 1 + Math.sin(u.t * .35) * .06; c.save(); ink(c, 'inkA', W / 2, 676, 560, 92, INK, 1); c.translate(W / 2, 674); c.scale(b, b); song(c, u.clash ? '领域对拼' : `按 ${u.foe.ctrl === 'p2' ? '5' : Pad.name('ult')} 展开领域对拼`, 0, 0, 32, { align: 'center', ls: 4, col: '#ffe27a' }); c.restore(); }
}
