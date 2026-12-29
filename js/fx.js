'use strict';
/* 拳脚带出的残线、火花、裂纹：打击感用漫画的黑白线，五条悟黑线，宿傩白线（见 line.js）。
   招式和必杀带出的残线、变身之后身边的光丝是彩色的，五条悟蓝，宿傩红（见 paint.js） */
/* 判定开始的那一帧，记下出手的位置和方向。受击停顿时残线也跟着停住 */
function trailStep(f) {
  f.trail = f.trail.filter(q => f.tt - q.start < 9); if (f.state !== 'move' || !f.move.hits) return;
  for (const h of f.move.hits) {
    if (h.a !== f.mf || f.trail.some(q => q.uid === f.uid && q.hit === h)) continue;
    const kick = [23, 25].includes(f.doll.frame) || (f.doll.frame === 7 && f.doll.key !== '2b'), type = f.mname === 'sj' ? 'sweep' : h.lift ? 'rise' : h.spike ? 'fall' : kick ? 'kick' : 'fist';
    f.trail.push({ type, uid: f.uid, hit: h, start: f.tt, dir: f.dir, x: f.doll.X * PX, y: f.doll.Y * PX, hot: f.move.type !== 'n' });
  }
}
const HUE = { 1: 'blue', 2: 'red' };
const SWING = { sweep: [-30, 224, -25, 40, .32], rise: [-140, 184, 48, -84, 1.04], kick: [-160, 208, 44, -50, .9], fall: [-180, 204, -78, 50, .91] }; // [中心高度, 半径, 从几度, 到几度, 压扁]
function drawTrail(c, f) {
  for (const q of f.trail) {
    const u = (f.tt - q.start) / 9, e = eIO(seg(u, .15, 1)), p = q.hot ? new Brush() : new Pen(), z = q.hot ? 1.9 : 1, S = q.uid * 3 + q.hit.a; c.save(); c.translate(q.x, q.y); c.scale(q.dir, 1);
    if (q.type === 'fist') for (let i = 0; i < 5; i++) { const h = hash(S + i * 3.1), y = -236 + i * 15 + h * 7, l1 = 176 + 46 * eOut(u) - Math.abs(i - 2) * 24; p.line(lerp(-h * 70, l1, e), y, l1, y, (i === 2 ? 7 : 2.8) * z * (1 - u * .5), .8); }
    else { const [y, r, a0, a1, sq] = SWING[q.type], D = Math.PI / 180; for (let i = 0; i < 4; i++) { const h = hash(S + i * 2.7); p.arc(0, y, r + u * 16 - i * 13, lerp(a0 + h * 26, a1, e) * D, (a1 - i * 5 * Math.sign(a1 - a0)) * D, [10, 3.6, 2.4, 1.8][i] * z * (1 - u * .5), { sq, k: .74 }); } }
    q.hot ? p.paint(c, HUE[f.id]) : f.id === '1' ? p.ink(c) : p.cut(c); c.restore();
  }
}
/* front 为 0 时只画地裂、墙裂，垫在人物后面 */
function drawFx(c, g, front) {
  const P = { ink: new Pen(), cut: new Pen(), blue: new Brush(), red: new Brush() }, red = new Pen(), D = (a, d) => d > 0 ? a : Math.PI - a;
  for (const p of g.fx) {
    const u = 1 - p.life / p.max, k = P[p.tone] || P.cut; if ((p.k === 'crackle' || p.k === 'wallcrack' || !!p.back) === !!front) continue;
    switch (p.k) {
      case 'px': { const m = p.m || 1.8, w = p.s * .42 * (1 - u) ** .5 + .5; k.line(p.x - p.vx * m, p.y - p.vy * m, p.x, p.y, w, .7); break; }
      case 'flow': { const z = p.s * lerp(.3, 1, eOut(seg(u * p.max, 0, 6))); if (p.name === 'burst') blow(c, u * p.max / p.rate, p.x, p.y, z, z * p.fy, p.skin, p.rot, p.gnd ? GY : 0); else flow(c, p.name, u * p.max / p.rate, p.x, p.y, z, z * p.fy, p.skin, { rot: p.rot }); break; }
      case 'chip': shard(c, p.x, p.y, p.s * Math.min(1, p.life / 14), p.r, p.n, p.skin); break;
      case 'gash': gash(c, p.x, p.y, p.a, p.len, p.w, u, p.n); break;
      case 'rock': chip(c, p.x, p.y, p.s * .6 * Math.min(1, p.life / 12), p.r, p.s); break;
      case 'ring': k.arc(p.x, p.y, p.r * eOut(u), p.s + u, p.s + u + TAU * .95, (p.r > 200 ? 10 : 6.5) * (1 - u) + .4, { sq: p.sq }); break;
      case 'thrust': { const L = p.len * 1.25, d = p.dir, k1 = eOut(Math.min(1, u * 2.4)), e = eIO(seg(u, .22, 1)); for (let i = 0; i < 5; i++) { const h = hash(p.s + i * 3.3), y = p.y + (i - 2) / 2 * p.h * .55, a = p.x + d * (L * e - 40 - h * 40), b = p.x + d * L * k1 * (1 - Math.abs(i - 2) * .17); if ((b - a) * d > 4) k.line(a, y, b, y, (i === 2 ? 8 : 3) * (1 - u * .5), .8); } break; }
      case 'burst': sparks(k, p.x, p.y, p.r * 1.35, p.r > 300 ? 22 : p.r > 80 ? 13 : 8, p.r > 300 ? 13 : p.r > 80 ? 10 : 7, p.s, u); break;
      case 'line': slit(k, p.x, p.y, p.a, p.l * .8, p.l > 200 ? 11 : 7, u); break;
      case 'guard': for (let i = 0; i < 3; i++) k.arc(p.x - 70 * p.dir, p.y, 104 + i * 15 + u * 22, D(-.95 + i * .16 + u * .3, p.dir), D(.95 - i * .16 - u * .3, p.dir), (8 - i * 2.4) * (1 - u)); break;
      case 'warp': for (let i = 0; i < 11; i++) { const h = hash(p.s + i * 2.9), q = hash(p.s + i * 6.1), y = p.y - 26 - 260 * (i + q * .8) / 11, e = eIO(seg(u, h * .25, .55 + h * .45)), s = eOut(seg(u, 0, .3)), a = lerp(p.x0, p.x1, e * .96 + h * .04), b = lerp(p.x0, p.x1, s * (.75 + q * .25)); if (Math.abs(b - a) > 6) k.line(a, y, b, y, (2 + q * 2.6) * (P[p.tone] === P.ink || k === P.cut ? 1 : 1 + q * 2.6), .75); } break;
      case 'crackle': { const m = Math.min(1, p.life / 16) * 6; for (let i = 0; i < 7; i++) { const d = i / 6 * 2 - 1, q = eOut(Math.min(1, u * 5)); P.ink.path(crack(c, p.x, GY + 2, p.x + d * p.w * .5 * q, GY + 6 + (1 - Math.abs(d)) * 60 * q + hash(p.s + i) * 20, 26, p.s + i, 8), m, 0); } break; }
      case 'wallcrack': { const m = Math.min(1, p.life / 16) * 8, q = eOut(Math.min(1, u * 6)); for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + hash(p.s) * 2, L = (120 + hash(p.s + i) * 110) * q; P.ink.path(crack(c, p.x, p.y, p.x + Math.cos(a) * L, p.y + Math.sin(a) * L, 40, p.s + i, 7), m, 0); } break; }
      case 'zap': { const q = zigzag(p.x, p.y, p.x + p.vx * 13, p.y + p.vy * 13, 26, p.s + (p.life >> 2), 3); P.ink.path(q, 15 * (1 - u), -1); if (p.red) red.path(q, 3 * (1 - u), -1); break; } // 黑闪打飞之后，还缠在身上的碎电
    }
  }
  P.blue.paint(c, 'blue', 1); P.red.paint(c, 'red', 1); P.ink.ink(c, 1.8); P.cut.cut(c, 1.8); red.draw(c, TINGE.red);
}
