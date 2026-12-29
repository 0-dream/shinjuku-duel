'use strict';
/* 战斗画面：人物先画在低分辨率的透明画布上，再放大 3 倍叠到街道上；招式和火花是高清线条，直接画在人物前后。 */
const [LO, LC] = mkCv(LW, LH); let CX = 0; // CX：镜头左缘（游戏像素）
const gridT = c => c.setTransform(1, 0, 0, 1, OV, OV); // 游戏像素坐标
const RIM = '#f7f5f4'; // 人物外圈的白边，深色衣服不会融进黑楼里
function blitDoll(c, cv, X, Y, dir, dx = 0, dy = 0) { X = Math.round(X) - CX + dx; Y = Math.round(Y) + dy; if (dir > 0) c.drawImage(cv, X - 115, Y - 150); else { c.save(); c.translate(X + 115, Y - 150); c.scale(-1, 1); c.drawImage(cv, 0, 0); c.restore(); } }
/* 黑闪的一瞬间，还有被茈吞进去的时候，人只剩一圈白边 */
const outlined = (g, f) => flashing(g) || g.ents.some(e => e.k === 'hollow' && e.b && Math.hypot(f.x - e.x, f.y - 140 - e.y) < hollowR(e) && hollowGone(e) < .5);
function drawFighter(c, g, f) {
  const d = f.doll, sh = f.stop > 0 && f.hurtable ? (g.t & 1 ? 2 : -2) : 0, k = 1 + f.y / 900, X = Math.round(d.X) - CX, w = Math.round((f.id === '2' ? 30 : 24) * k * (f.form === 'b' && f.id === '2' ? 1.25 : 1)); if (outlined(g, f)) return blitDoll(c, d.render(INK, PAPER), d.X, d.Y, f.dir, sh);
  c.fillStyle = 'rgba(11,10,16,.55)'; c.fillRect(X - w, 203, w * 2, 3); c.fillRect(X - w + 4, 202, w * 2 - 8, 5); c.fillRect(X - w + 12, 201, w * 2 - 24, 7);
  for (const q of f.ghosts) { c.globalAlpha = Math.ceil(q.t / q.max * 4) / 4; blitDoll(c, q.cv[0], q.X, q.Y, q.dir); } c.globalAlpha = 1;
  const arm = f.state === 'move' && f.move.armor && f.armor > 0 && f.mf <= f.move.armor[1]; blitDoll(c, f.flash > 0 && f.flash % 4 < 2 ? d.render(INK, RIM) : d.render(0, arm && g.t & 2 ? INK : RIM), d.X, d.Y, f.dir, sh);
}
function drawWorld(g) {
  const c = LC, [a, b] = g.f, top = a.state === 'move' && !a.hurtable ? a : b; c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false; c.globalAlpha = 1; c.clearRect(0, 0, LW, LH); CX = Math.round((g.cam - W / 2) / PX); gridT(c); drawFighter(c, g, top.foe); drawFighter(c, g, top);
}
/* 高清线条，坐标是世界坐标。front 为 0 时画人物后面的，为 1 时画前面的 */
function drawLines(c, g, front) {
  const b = flashing(g) && g.bf; c.save(); c.translate(-CX * PX, 0); // 黑闪那一瞬间只留人的轮廓、闪电和场上的招式
  if (!front) { b ? drawFlashBack(c, b) : drawFx(c, g, 0); if (!b) for (const f of g.f) drawCast(c, f, 0); for (const e of g.ents) ENT[e.k].back?.(e, c, g); }
  else { if (!b) for (const f of g.f) drawCast(c, f, 1); for (const e of g.ents) ENT[e.k].draw?.(e, c, g); if (b) drawFlashFront(c, b); else { for (const f of g.f) drawTrail(c, f); drawFx(c, g, 1); } } c.restore();
}

/* ---- 血条、招名、回合字：画在高清漫画层 ---- */
const FACE = {};
function buildFaces() {
  for (const key in SPRITES) {
    const [cv, c] = mkCv(34, 30);
    c.imageSmoothingEnabled = false;
    const [x, y] = { '1a': [72, 34], '1b': [73, 33], '2a': [79, 43], '2b': [71, 22] }[key];
    c.scale(34/26,30/23);
    drawCell(c, key, 0, FOOT_X-x+14, FOOT_Y-y+11);
    FACE[key] = cv;
  }
}
const GOLD_ = '#ffd76a', NUM = ['一', '二', '三', '四', '五'];
/* 斜条：左右两边镜像，倾斜方向一致朝中间 */
function bar(c, x, y, w, h, k, col, sk = 9) { if (k <= 0) return; c.fillStyle = col; poly(c, [[x + sk, y], [x + sk + w * k, y], [x + w * k, y + h], [x, y + h]]); c.fill(); }
function drawHud(c, g) {
  if (g.phase === 'intro' && g.pt < 96) return Versus.on(g) ? Versus.draw(c, g) : drawIntro(c, g);
  const top = c.createLinearGradient(0, 0, 0, 130); top.addColorStop(0, 'rgba(11,10,16,.78)'); top.addColorStop(1, 'rgba(11,10,16,0)'); c.fillStyle = top; c.fillRect(0, 0, W, 130);
  for (const f of g.f) {
    const R = f.side, C = f.C, key = f.id + f.form, aw = f.form === 'b', full = f.energy >= MAXE, on = g.t % 24 < 14, al = R ? 'right' : 'left', X = v => R ? W - v : v, j = f.flash && g.shk > 8 ? (g.t & 1 ? 4 : -4) : 0;
    c.save(); c.translate(j, 0); c.save(); if (R) { c.translate(W, 0); c.scale(-1, 1); }
    const fr = [[34, 14], [124, 14], [108, 100], [18, 100]]; c.save(); poly(c, fr); c.clip(); c.fillStyle = aw ? C.color : C.dark; c.fillRect(0, 0, 140, 110); c.imageSmoothingEnabled = false; c.drawImage(FACE[key], 14, 12, 34 * 3.2, 30 * 3.2); c.restore(); poly(c, fr); c.lineJoin = 'miter'; c.strokeStyle = INK; c.lineWidth = 9; c.stroke(); c.strokeStyle = PAPER; c.lineWidth = 3; c.stroke();
    bar(c, 128, 20, 424, 28, 1, INK); bar(c, 133, 24, 414, 20, 1, '#2c2836', 7); bar(c, 133, 24, 414, 20, f.lag / 1000, PAPER, 7); bar(c, 133, 24, 414, 20, f.hp / 1000, C.color, 7); bar(c, 136, 24, 412, 5, f.hp / 1000, C.light, 2);
    bar(c, 124, 54, 216, 9, 1, INK, 3); bar(c, 127, 56, 210, 5, f.st / 100, f.st < 30 ? '#ff9427' : '#b9b3c4', 2);
    for (let i = 0; i < 3; i++) { const k = clamp(f.energy / 100 - i, 0, 1); bar(c, 119 + i * 96, 69, 90, 14, 1, INK, 5); bar(c, 122 + i * 96, 72, 84, 8, 1, '#2c2836', 3); bar(c, 122 + i * 96, 72, 84, 8, k, k < 1 ? '#8d7440' : full && on ? '#fff' : GOLD_, 3); }
    for (let i = 0; i < CFG.roundsToWin; i++) { const x = 536 - i * 26; c.fillStyle = INK; poly(c, [[x, 56], [x + 13, 69], [x, 82], [x - 13, 69]]); c.fill(); c.fillStyle = i < f.wins ? C.color : '#4a4556'; poly(c, [[x, 61], [x + 8, 69], [x, 77], [x - 8, 69]]); c.fill(); } c.restore();
    c.font = `38px ${BRUSH}`; const nw = [...C.name].length * 38; brushText(c, C.name, X(128), 112, 38, { align: al, lw: 8, tilt: 0 }); song(c, C.epithet, X(142 + nw), 114, 18, { align: al, out: INK });
    if (full && (f.ctrl === 'p2' || (f.ctrl === 'p1' && !Pad.on))) { const [J, I] = f.ctrl === 'p2' ? ['1+2', '5'] : ['J+K', 'I']; song(c, aw ? `${I} 领域展开` : `${I} 奥义　${J} 变身`, X(128), 154, 22, { align: al, out: INK, lw: 7, col: on ? GOLD_ : '#fff' }); }
    if (g.deny?.f === f) song(c, g.deny.s, X(128), 154, 20, { align: al, out: INK, lw: 7, a: seg(g.deny.t, 0, 12), col: '#ff9f8a' });
    if (f.show.t > 0 && f.show.n > 1) { const u = f.show, a = seg(u.t, 0, 14), z = 104 + 30 * seg(u.t, 72, 80), n = String(u.n), w = n.length * z * .56, Y = Pad.on ? 206 : 262; c.globalAlpha = a; c.font = `${z}px ${BRUSH}`; c.textAlign = al; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 13; c.strokeText(n, X(44), Y); c.fillStyle = PAPER; c.fillText(n, X(44), Y); song(c, '连击', X(62 + w), Y - 6, 24, { align: al, out: INK, lw: 7 }); song(c, `伤害 ${u.dmg}`, X(62 + w), Y + 24, 18, { align: al, out: INK, lw: 6, col: '#d9d3c4' }); }
    c.restore();
  }
  ink(c, 'inkA', W / 2, 46, 190, 96, INK, 1); const low = g.mode !== 'train' && g.time < 600; song(c, g.mode === 'train' ? '练习' : Math.max(0, Math.ceil(g.time / 60)), W / 2, 45, g.mode === 'train' ? 30 : 52, { align: 'center', col: low && g.t % 30 < 15 ? '#ff5238' : PAPER });
  if (!Pad.on && g.phase === 'fight' && g.f[0].ctrl === 'p1' && (g.round === 1 && g.pt < 540 || g.mode === 'train')) { c.fillStyle = 'rgba(11,10,16,.78)'; c.fillRect(0, H - 40, W, 40); song(c, 'A/D 移动　S 防御　J 攻击　K 跳　L 冲刺　U 招式　W+I 必杀　I 奥义（满能量）　J+K 变身（满能量）　Esc 暂停', W / 2, H - 20, 17, { align: 'center', ls: 1 }); }
}
/* 第二回合起的开场：两道笔触从两侧刷进来，名字各占一边，中间留给 VS */
function drawIntro(c, g) {
  const t = g.pt, k = eOut(seg(t, 2, 14)), z = eIn(seg(t, 80, 96)); wash(c, INK, .5 * k * (1 - z));
  for (const f of g.f) { const R = f.side, C = f.C, s = R ? 1 : -1, y = R ? 420 : 300, x = W / 2 + s * (360 + z * 900 + (1 - k) * 700); ink(c, R ? 'inkB' : 'inkA', x, y, 860, 190, INK, 1, { dir: R ? -1 : 1 }); ink(c, 'inkA', x + s * 40, y + 66, 760, 14, C.color, 1, { dir: R ? -1 : 1 }); brushText(c, C.name, x + s * 40, y + 6, 116, { lw: 14, tilt: .03 }); song(c, C.epithet, x + s * 40, y - 82, 28, { align: 'center', ls: 14, out: INK, lw: 9 }); }
  c.save(); c.globalAlpha = 1 - z; brushText(c, `第${NUM[g.round - 1] || g.round}回合`, W / 2, 118, 78, { t, at: 6, step: 3, lw: 12 }); if (t > 14) versus(c, W / 2, 360, t - 14); c.restore();
}
/* 招名竖着弹在出招者身后，破防弹在命中处。left 是画面左边被挪出屏幕的宽度，「看动作」里用 */
function drawPops(c, g, left = 0) {
  for (const q of g.pops) {
    const t = q.t, out = seg(t, q.max - 10, q.max), k = eOut(seg(t, 0, 7)); c.save(); c.globalAlpha = 1 - out;
    if (!q.f) { const X = clamp(q.x - g.cam + W / 2, 130, W - 130), Y = Math.max(210, q.y - 40); splat(c, X, Y, q.size * 1.5 * k, INK, q.rot * 9, .9); brushText(c, q.s, X, Y, q.size, { t, step: 2, rot: q.rot, gap: .92 }); c.restore(); continue; }
    if (q.s === '黑闪') { const X = clamp(q.x - g.cam + W / 2 + q.dir * 236, left + 90, W - 90) + q.dir * out * 24; brushText(c, q.s, X, 268, 128, { t, step: 3, vert: 1, lw: 22, tilt: .03 }); c.restore(); continue; } // 大字压在拳头后上方，不挡闪电
    const s = [...q.s].filter(ch => ch !== '·'), z = q.big ? 58 : 46, L = s.length * z, X = clamp(q.x - g.cam + W / 2 + q.dir * (150 - 26 * k), left + 56, W - 56) + q.dir * out * 20, Y = clamp(GY + q.y - 175, 170 + L / 2, 560 - L / 2);
    ink(c, 'inkA', X, Y, L + z * 1.9, z * 2.1, INK, k, { rot: Math.PI / 2 }); brushText(c, s.join(''), X, Y, z, { t, step: 1.6, vert: 1, lw: z * .16, from: 1.8, tilt: .03 }); c.restore();
  }
}
/* 领域对拼：两边各是自己的领域，中缝就是进度条，两股力量在缝上撞出一道电 */
const FIELD = {
  1: (c, x, t) => { // 无量空处
    sky(c, 'still', x, 330, 4.2); spell(c, 'void', x, 330, 1560, 1, .5, .5); gust(new Brush(), x, 330, 300, 1050, 30, 20, t, 6, -.022, { bend: .5 }).paint(c, 'void', 1); twinkle(c, 20, t * 2, ['#cfe4ff', '#8fb4ff', '#e2b8ff'], 720); glare(c, film(c, 'k1voidF', .509, .5, x, 356, 1330), SIX.k1void, t, 2, 300, 9);
  },
  2: (c, x, t, see) => { // 伏魔御厨子
    // 人物背后的大火只放露得出来的两团
    sky(c, 'storm', x, 330, 4.3); const n = t / 13 | 0, s = x > 640 ? 1 : -1; for (const [d, z, q] of [[330, 3.5, 0], [90, 2.9, 7]]) flowLoop(c, 'flame', t / 2.4 + q, x + s * d, H + 40, z * (q % 2 ? -1 : 1), z * 1.12, 'hell'); shot(c, 't2', .5, .29, x, 250, 960); for (let i = 0; i < 3; i++) { const m = n - i, h = hash(m * 3.3), y = hash(m * 5.7); gash(c, x + (h - .5) * 620, 90 + y * 500, (m % 2 ? 1 : -1) * (.25 + hash(m) * .7), 620, 30 + h * 26, (t - m * 13) / 40, m % 40); }
    blazeRow(c, t + 40, 1, 'fire', 7, 1.08, H + 46, see); motes(c, 60, 6, t, { cols: ['#ff7a3c', '#ffd0a0', '#ee2f2a'], vy: -3.2, s: [3, 9] });
  }
};
function drawClash(c, g, q) {
  const t = q.t, inn = eOut(seg(t, 0, 16)), on = t > CLASH.ready && !q.win, v = q.v || 0, X = 640 + q.p * 520 + (on ? Math.sin(t * .9) * 6 : 0), hot = Math.min(1, Math.abs(v) * 14 + (q.win ? .5 : 0)), S = zigzag(X + 62, -70, X - 62, H + 70, 34 + hot * 60, q.seed + (t >> 2), 5), sh = g.shk * .7; c.save(); c.translate(rnd(-sh, sh), rnd(-sh, sh)); wash(c, INK);
  g.f.forEach((f, i) => {
    const s = i ? 1 : -1, far = i ? W + 90 : -90, e = f.id === '1' ? 'blue' : 'red'; c.save(); c.translate(s * (1 - inn) * 760, 0); poly(c, [[far, -70], ...S, [far, H + 70]]); c.clip(); FIELD[f.id](c, 640 + s * 332 + (X - 640) * .14, t, i ? { lo: X - 130 - hot * 60 } : { hi: X + 130 + hot * 60 });
    for (let j = 0; j < 4; j++) { const h = hash(j * 3.1 + i * 7), y = (j + .5) * H / 4 + (h - .5) * 50, k = 1.08 + h * .55 + hot * .5; flowLoop(c, 'flame', t / 1.7 + j * 4 + i * 6, X + 62 - 124 * (y + 70) / (H + 140) - s * (32 + hot * 52), y, 1.7 * (j % 2 ? 1 : -1), k, e, { rot: s * Math.PI / 2 }); } // 撞回来的浪
    brushText(c, f.F.moves.i.name, W / 2 + s * 350, 612, 100, { t, at: 22, step: 4, lw: 18, halo: f.C.color }); c.restore();
  });
  if (inn > .9) { for (const [col, w] of [[INK, 40], ['#4d10a6', 27], ['#9431f0', 17], ['#e08aff', 9], ['#fff', 4]]) strokePts(c, S, col, w); const p = new Brush(), n = t >> 1; for (let i = 0; i < 9; i++) { const h = hash(n * 1.7 + i * 3.3), [x, y] = S[1 + (hash(n + i * 5.1) * (S.length - 2) | 0)], a = (i % 2 ? 0 : Math.PI) + (h - .5) * 1.9, l = 110 + h * 210 + hot * 120; p.bolt(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, 9 + h * 9, n * 7 + i, .2, 2); } p.paint(c, 'vio', 1); }
  if (t < CLASH.ready + 20) brushText(c, '领域对拼', W / 2, 118, 150, { t, at: 10, step: 6, lw: 22, halo: '#a53bff' });
  if (on) { const u = (t - CLASH.ready) / CLASH.mash, me = g.f.filter(f => f.ctrl === 'p1' || f.ctrl === 'p2'); if (me.length) { const z = 1 + (t % 8 < 4 ? .06 : 0); c.save(); c.translate(W / 2, 118); c.scale(z, z); ink(c, 'inkA', 0, 0, me.length > 1 ? 800 : 560, 130, INK); song(c, me.length > 1 ? '1P 连按 J　2P 连按 1' : `连按 ${Pad.name('atk')}`, 0, -2, 46, { align: 'center', ls: 6, col: GOLD_ }); c.restore(); } c.fillStyle = INK; c.fillRect(390, 682, 500, 14); c.strokeStyle = PAPER; c.lineWidth = 2; c.strokeRect(390, 682, 500, 14); c.fillStyle = PAPER; c.fillRect(394 + 246 * u, 686, 492 * (1 - u), 6); } c.restore();
}
/* 开战、击破、时间到：写在街道和人物之间，大字不挡人 */
function drawBanner(c, g) {
  if (!g.banner && g.phase !== 'ko') return; c.save(); c.setTransform(RS, 0, 0, RS, 0, 0);
  if (g.banner) { const t = g.banner.t, o = seg(t, 38, 50); c.save(); c.globalAlpha = 1 - o; ink(c, 'inkA', W / 2, 330, 760, 270, INK, eOut(seg(t, 0, 7))); brushText(c, g.banner.s, W / 2, 330, 220, { t, step: 4 }); c.restore(); }
  if (g.phase === 'ko') { const t = g.pt; if (g.timeup) { ink(c, 'inkA', W / 2, 330, 720, 220, INK, 1); brushText(c, '时间到', W / 2, 330, 170, {}); } else if (t > 4 && t < 116) { c.save(); c.globalAlpha = 1 - seg(t, 100, 116); ink(c, 'inkB', W / 2, 330, 860, 290, INK, eOut(seg(t, 4, 12))); brushText(c, '击破', W / 2, 330, 240, { t: t - 5, step: 7 }); c.restore(); } }
  c.restore();
}
/* 完整的一帧场面：街道、压暗、线条、像素人物、线条。x、y 是镜头抖动，z 是推近 */
function drawScene(c, g, x = 0, y = 0, z = 1) {
  drawWorld(g); c.save(); if (z !== 1 || x || y) { c.translate(W / 2 + x, 560 + y); c.scale(z, z); c.translate(-W / 2, -560); } drawStreet(c, g); const dark = a => { c.save(); c.globalAlpha = a; c.fillStyle = INK; c.fillRect(-60, -60, W + 120, H + 120); c.restore(); };
  if (g.dim > .01) dark(g.dim); // 茈蓄力时压暗背景
  if (g.phase === 'ko' && g.freeze > 0 && g.koCard) { const o = g.winner?.foe; dark(.86); if (o) speedLines(c, o.x - g.cam + W / 2, GY + o.y - 150, 330, 54, g.freeze >> 1, PAPER, .1); } // 击破的那一下：四周压黑，白线收向倒下的人
  drawBanner(c, g); drawLines(c, g, 0); c.imageSmoothingEnabled = false; c.drawImage(LO, -OV * PX, -OV * PX, LW * PX, LH * PX); c.imageSmoothingEnabled = true; drawLines(c, g, 1); c.restore();
}
function renderFight(c, g) {
  if (g.clash) return drawClash(c, g, g.clash);
  const s = g.shk, q = () => Math.round(rnd(-s, s) / PX) * PX; if (Versus.covers(g)) return Versus.draw(c, g); drawScene(c, g, q(), q(), g.zoom < 1.01 ? 1 : g.zoom);
  const m = g.impact; if (m && !g.cut && !flashing(g)) speedLines(c, m.x - g.cam + W / 2, m.y, lerp(470, 1050, m.t / 9), 30, m.s, INK, .16); // 重击时画面边缘收一圈细线
  if (g.cut) return drawCut(c, g, g.cut); drawPops(c, g); drawHud(c, g);
}
