'use strict';
/* 战斗引擎：60 帧定步长。x 世界横坐标；y 高度，0 是地面，负数在空中。 */
const HOLLOW = mkCv(230, 200); // 残影挖空时临时用的画布
const GRAV = .98, MAXE = 300;
/* 只有奥义、领域展开和变身会全场定格、播放动态漫画。时长在 config.js 的 cut 里改 */
const CUTLEN = Object.fromEntries(Object.entries(CFG.cut).map(([k, s]) => [k, Math.round(s * 60)]));
const TEAR = CFG.blackFlash; // 黑闪的数值
const CLASH = { ready: 64, mash: 170, end: 70, step: .052 }; // 领域对拼：亮相 / 连按 / 分胜负（帧），step 是每按一下推进多少

class Fighter {
  constructor(id, side, ctrl, lv = 1) { this.id = String(id); this.cfg = CFG.fighters[id]; this.side = side; this.ctrl = ctrl; this.wins = 0; this.inp = { l: 0, r: 0, u: 0, d: 0 }; this.ai = { lv, cd: 30, mv: 0, guard: 0 }; this.energy = 0; this.mash = 0; this.doll = new Doll(this.id); this.reset(); }
  get F() { return CHARS[this.id][this.form]; }
  get C() { return this.cfg; }
  get tone() { return this.id === '1' ? 'ink' : 'cut'; } // 拳脚的线用黑还是白
  get hue() { return this.id === '1' ? 'blue' : 'red'; } // 招式和变身的线用什么颜色
  get grounded() { return this.y >= 0; }
  get hurtable() { return this.state === 'hit' || this.state === 'launch'; }
  reset() {
    Object.assign(this, { form: 'a', x: STAGE / 2 + (this.side ? 250 : -250), y: 0, vx: 0, vy: 0, dir: this.side ? -1 : 1, hp: 1000, lag: 1000, st: 100, state: 'idle', sf: 0, move: null, mname: '', mf: 0, hitSet: new Set(), conn: 0, stop: 0, stun: 0, inv: 0, armor: 0, cn: 0, cdmg: 0, bounced: 0, wall: 0, jumps: 0, adash: 0, asp: 0, buf: {}, keyT: {}, ghosts: [], flash: 0, uid: 0, dead: 0, hitK: 0, ddir: 1, tt: 0, trail: [], landT: 0, wph: 0, awakeT: 0, tear: 0, bfN: 0, bfT: -999, bfU: 0, show: { n: 0, dmg: 0, t: 0 } }); this.doll.setForm('a');
  }
  press(k, t) { this.mash++; this.buf[k] = { t: 11, u: this.inp.u, d: this.inp.d }; this.keyT[k] = t; }
  set(s) { this.state = s; this.sf = 0; this.move = null; this.tear = 0; }
}

class Game {
  constructor() { this.t = 0; this.ents = []; this.fx = []; this.cam = STAGE / 2; this.shk = 0; this.freeze = 0; this.cut = null; this.arena = null; this.zoom = 1; this.zx = 0; this.slow = 0; this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; this.banner = null; this.uid = 1; this.pops = []; this.dim = 0; this.clash = null; this.impact = null; this.bf = null; }
  start(mode, a, b, lv = 1) {
    this.mode = mode; const c = { ai: ['p1', 'ai'], pvp: ['p1', 'p2'], train: ['p1', 'dummy'], watch: ['ai', 'ai'] }[mode];
    this.f = [new Fighter(a, 0, c[0], lv), new Fighter(b, 1, c[1], lv)]; this.f[0].foe = this.f[1]; this.f[1].foe = this.f[0]; this.round = 0; this.result = null; this.nextRound();
  }
  nextRound() { this.round++; this.ents = []; this.fx = []; this.pops = []; this.dim = 0; this.clash = null; this.arena = null; this.cut = null; this.freeze = 0; this.slow = 0; this.bf = null; this.winner = null; this.timeup = 0; this.f.forEach(f => { f.reset(); f.sf = 290; }); this.phase = 'intro'; this.pt = 0; this.time = CFG.roundTime * 60; this.cam = STAGE / 2; this.zoom = 1; this.banner = null; }
  camL() { return this.cam - W / 2; } camR() { return this.cam + W / 2; }

  /* ---- 特效接口 ---- */
  shake(n) { if (this.reduced) n *= .3; this.shk = Math.max(this.shk, n); }
  px(x, y, vx, vy, tone, life = 24, s = 6, g = .4, m) { if (this.fx.length < 420) this.fx.push({ k: 'px', x, y, vx, vy, tone, life, max: life, s, g, m }); } // m 是拖尾长度
  shards(x, y, n, tone) { for (let i = 0; i < n; i++) this.px(x, y, rnd(-14, 14), rnd(-15, 4), tone, rnd(14, 26) | 0, rnd(6, 12), .7, 2.4); }
  rock(x) { this.fx.push({ k: 'rock', x, y: GY, vx: rnd(-3, 3), vy: rnd(-19, -8), r: rnd(TAU), vr: rnd(-.3, .3), life: 44, max: 44, s: rnd(12, 28) }); }
  ring(x, y, tone, r = 80, sq = 1) { this.fx.push({ k: 'ring', x, y, tone, r, sq, life: 15, max: 15, s: rnd(TAU) }); }
  dust(x, n, y = 0) { for (let i = 0; i < n; i++) this.px(x + rnd(-26, 26), GY + y - 3, rnd(-7, 7), rnd(-2.4, -.3), 'cut', rnd(12, 22) | 0, rnd(5, 10), -.02, 4); }
  thrust(f, x, y, len, hh) { this.fx.push({ k: 'thrust', x: f.x + f.dir * (x + 64), y: GY + f.y + y, dir: f.dir, len: len * .52, h: hh, tone: f.tone, life: 9, max: 9, s: rnd(99) }); }
  slashFx(x, y, a, l, tone) { this.fx.push({ k: 'line', x, y, a, l, tone, life: 14, max: 14 }); }
  streak(x0, x1, y, tone) { this.fx.push({ k: 'warp', x0, x1, y, tone, life: 14, max: 14, s: rnd(99) }); } // 瞬移、冲刺：一把横着的细线
  boom(x, y, r, tone) { this.fx.push({ k: 'burst', x, y, r, tone, life: 17, max: 17, s: rnd(99) }); this.ring(x, y, tone, r * 1.5); this.shards(x, y, Math.min(9, r / 30 | 0), tone); }
  /* 彩色招式炸开的一团：把一段流体轮廓播一遍。s 是放大倍数，rate 是几帧换一张，fy 压扁，back 为 1 时画在人物后面 */
  puff(name, skin, x, y, s, o = {}) { const life = Math.round(flowLen(name) * (o.rate || 2)); this.fx.push({ k: 'flow', name, skin, x, y, s, rate: 2, fy: 1, rot: rnd(TAU), ...o, life, max: life }); }
  chips(x, y, n, skin) { for (let i = 0; i < n; i++) { const a = rnd(TAU), v = rnd(5, 19), l = rnd(18, 36) | 0; this.fx.push({ k: 'chip', skin, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 5, r: rnd(TAU), vr: rnd(-.3, .3), s: rnd(7, 22), n: rnd(99), life: l, max: l }); } } // 带颜色的碎块
  cutFx(x, y, a, len, w) { this.fx.push({ k: 'gash', x, y, a, len, w, n: rnd(99), life: 16, max: 16 }); }
  sfxWord(x, y, s, size) { this.pops.push({ x, y, s, size, rot: rnd(-.16, .16), t: 0, max: 34 }); }
  callout(f, s, big) { this.pops = this.pops.filter(q => q.f !== f); this.pops.push({ f, s, big, dir: -f.dir, x: f.x, y: f.y, t: 0, max: big ? 58 : 44 }); } // 招名：竖着弹在出招者身后，不打断战斗
  /* 残影只留一圈轮廓：先涂成黑底白边，再把中间挖空 */
  ghost(f, life = 12) {
    const d = f.doll; if (!d.cache) return; const q = f.ghosts.length > 6 ? f.ghosts.shift() : {}; q.cv ||= mkCv(230, 200); const [cv, c] = q.cv, [v, x] = HOLLOW, S = d.render(INK, PAPER); c.globalCompositeOperation = 'copy'; c.drawImage(S, 0, 0); d.render(INK);
    x.globalCompositeOperation = 'copy'; x.drawImage(S, 0, 0); x.globalCompositeOperation = 'destination-in'; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) x.drawImage(S, a, b); c.globalCompositeOperation = 'destination-out'; c.drawImage(v, 0, 0); f.ghosts.push({ cv: q.cv, X: d.X, Y: d.Y, dir: d.dir, t: life, max: life });
  }
  enter(f, k) { this.arena = { k, f, t: 0, out: 0 }; }
  spawn(k, f, o) { this.ents.push({ k, f, foe: f.foe, t: 0, vx: 0, vy: 0, n: 0, cd: 0, y: 0, d: 0, dir: Math.sign(o.vx || 0), ...o }); }

  /* ---- 出招 ---- */
  begin(f, name, free = 0) {
    const m = f.F.moves[name]; if (!m) return; f.set('move'); f.move = m; f.mname = name; f.mf = 0; f.hitSet = new Set(); f.conn = 0; f.uid = this.uid++; f.buf = {}; f.armor = m.armor ? 2 : 0;
    if (name !== 'slam') f.dir = f.foe.x >= f.x ? 1 : -1; if (free) return; if (m.cost) f.energy = Math.max(0, f.energy - m.cost); if (m.type === 'u') this.startCut(f, m.domain ? 'domain' : 'ult'); else if (m.name) this.callout(f, m.name, m.type === 'x');
  }
  startCut(f, k, onEnd) { // 全场冻结，只画动态漫画
    this.bf = null; const o = f.foe, can = k === 'domain' && o.form === 'b' && o.energy >= MAXE && !o.dead, dur = CUTLEN[k]; this.freeze = dur; this.pops = []; delete o.buf.ult;
    this.cut = { f, foe: o, t: 0, dur, k, key: f.id + f.form, seed: rnd(99), onEnd, can, clash: 0, at: can && o.ctrl === 'ai' && Math.random() < [.45, .75, .95][o.ai.lv] ? rnd(.3, .7) * dur | 0 : -1 };
  }
  /* ---- 领域对拼：对方也满能量且已变身，就能在演出里按奥义接招 ---- */
  startClash(f) { const o = f.foe; o.energy = 0; this.f.forEach(q => { q.mash = 0; q.buf = {}; }); this.clash = { by: f, t: 0, p: 0, v: 0, seed: rnd(99) }; this.shake(26); }
  stepClash() {
    const q = this.clash, { ready, mash, end, step } = CLASH; q.t++; const on = q.t > ready && q.t <= ready + mash && !q.win;
    if (on) { this.f.forEach((f, i) => { if (f.ctrl === 'ai' && Math.random() < [.1, .135, .165][f.ai.lv]) f.mash++; q.v += (i ? -1 : 1) * f.mash * step * .34; if (f.mash) this.shake(7); }); q.v *= .74; q.p = clamp(q.p + q.v, -1, 1); }
    this.f.forEach(f => { f.mash = 0; f.buf = {}; }); if (!q.win && (Math.abs(q.p) >= 1 || q.t === ready + mash)) { q.win = q.p > 0 ? this.f[0] : q.p < 0 ? this.f[1] : q.by; q.at = q.t; q.p0 = q.p; this.shake(34); }
    if (q.win) { q.p = lerp(q.p0, q.win === this.f[0] ? 1.25 : -1.25, eOut(seg(q.t - q.at, 0, 22))); if (q.t - q.at >= end) { const w = q.win, l = w.foe; this.clash = null; l.set('idle'); l.inv = 0; this.begin(w, 'i', 1); } }
  }
  canAwaken(f) { return f.form === 'a' && f.energy >= MAXE && this.phase === 'fight' && !f.dead && (['idle', 'walk', 'block'].includes(f.state) || (f.state === 'jump' && f.sf <= 10 && !f.jumps) || (f.state === 'move' && f.move.type === 'n' && f.mf <= 12)); }
  awaken(f) {
    f.energy -= CFG.awakenCost * 100; f.buf = {}; f.keyT = {}; f.y = 0; f.vx = f.vy = 0; f.set('idle'); f.inv = 46;
    this.startCut(f, 'awaken', () => {
      f.form = 'b'; f.awakeT = CFG.awakenSeconds * 60; f.hp = Math.min(1000, f.hp + 80); f.set('move'); f.move = ROAR; f.mname = 'roar'; f.mf = 0; f.hitSet = new Set(); f.conn = 0; f.uid = this.uid++;
      this.shake(30); this.puff('burst', f.hue, f.x, GY - 180, 3.1, { rate: 1.9, back: 1, gnd: 1 }); this.chips(f.x, GY - 170, 18, f.hue); this.fx.push({ k: 'crackle', x: f.x, w: 620, life: 70, max: 70, s: rnd(99) }); for (let i = 0; i < 14; i++) this.rock(f.x + rnd(-300, 300));
      const o = f.foe; if (Math.abs(o.x - f.x) < 440 && !o.dead && o.state !== 'down') this.hit(f, o, { d: 40, kb: [20, -12], s: 36, stop: 8, heavy: 1, unb: 1 }, { x: f.x, dir: Math.sign(o.x - f.x) || 1, ent: 1 });
    });
  }
  act(f, a) {
    const b = f.buf, up = !f.grounded, E = f.energy;
    if (a.ult && b.ult && !up) { // I 只放奥义（满能量）；W+I 是必杀（1 格）
      const x = b.ult.u; if (E >= (x ? 100 : MAXE)) { this.begin(f, x ? 'x' : 'i'); return true; } this.deny = { f, t: 50, s: x ? '必杀要 1 格能量' : '奥义要攒满能量' }; delete b.ult;
    }
    if (a.sp && b.sp) { if (up) { if (!f.asp) { f.asp = 1; this.begin(f, 'au'); return true; } } else { this.begin(f, b.sp.u ? 'wu' : b.sp.d ? 'su' : 'u'); return true; } }
    if (a.dash && b.dash && f.st >= 25 && (!up || !f.adash)) {
      const m = f.inp.r - f.inp.l; f.ddir = m || f.dir; f.st -= 25; if (up) f.adash = 1; f.set('dash'); f.inv = Math.max(f.inv, f.F.blink ? 12 : 7); f.vx = f.ddir * f.F.dash; f.vy = 0; delete b.dash; this.dust(f.x, 4, f.y); this.ghost(f, 14); this.streak(f.x - f.ddir * 200, f.x + f.ddir * 30, GY + f.y, f.tone); return true;
    }
    if (a.atk && b.atk) { const q = b.atk; this.begin(f, up ? 'aj1' : q.u ? 'wj' : q.d ? 'sj' : 'j1'); return true; }
    if (a.jmp && b.jmp && (!up || f.jumps < 1)) {
      if (up) f.jumps++; f.y = Math.min(f.y, -.01); f.vy = CHARS[f.id].jump * (up ? .9 : 1); const m = f.inp.r - f.inp.l; f.vx = m * 6.4;
      if (a.chase) { const o = f.foe; f.dir = o.x >= f.x ? 1 : -1; f.vx = clamp((o.x - f.dir * 112 - f.x) / 12, -9, 12); f.vy = clamp(o.vy - 3 + (o.y - f.y) / 13, -24, -7); this.ghost(f, 14); this.ring(f.x, GY + f.y, f.tone, 80, .3); }
      f.set('jump'); delete b.jmp; this.dust(f.x, 6, f.y); return true;
    }
    return false;
  }

  /* ---- 命中结算：返回 0 没中 / 1 打中 / 2 被挡 ---- */
  hit(att, vic, h, src) {
    if (vic.inv > 0 || vic.state === 'down' || vic.state === 'getup' || vic.dead || this.phase === 'ko' || this.phase === 'over') return 0;
    const dir = src.dir || (vic.x >= src.x ? 1 : -1), hx = clamp((src.x + vic.x) / 2, vic.x - 50, vic.x + 50), hy = GY + clamp(src.hy ?? vic.y - 170, vic.y - 260, vic.y - 40), m = vic.move, held = (h.stop ?? 6) * .6 | 0;
    if (vic.state === 'move' && m.counter && vic.mf >= m.counter[0] && vic.mf <= m.counter[1] && !h.unb) {
      vic.x = clamp(src.ent ? vic.x : att.x - att.dir * 110, 60, STAGE - 60); vic.dir = Math.sign(att.x - vic.x) || 1; this.begin(vic, 'cut'); vic.inv = 20; att.stop = 18; this.shake(8); return 2;
    }
    const front = src.ent || (src.x - vic.x) * vic.dir >= -20;
    if ((vic.state === 'block' || vic.state === 'bstun') && front && !h.unb) {
      vic.hp = Math.max(1, vic.hp - h.d * (h.chip ?? .12)); vic.st -= h.d * .34 + 5; vic.vx = dir * Math.min(14, Math.abs(h.kb[0]) * .7 + 3); vic.stop = held; if (!src.ent) att.stop = held; vic.energy = Math.min(MAXE, vic.energy + h.d * .1); att.energy = Math.min(MAXE, att.energy + h.d * .1);
      if (vic.st <= 0) { vic.st = 40; vic.set('hit'); vic.stun = 60; vic.vx = dir * 8; this.sfxWord(vic.x, GY - 340, '破防', 90); this.boom(hx, hy, 170, 'cut'); this.shake(16); }
      else { vic.set('bstun'); vic.stun = clamp(h.s * .7, 10, 22); this.fx.push({ k: 'guard', x: vic.x + vic.dir * 60, y: GY + vic.y - 170, dir: vic.dir, tone: vic.tone, life: 12, max: 12, s: rnd(99) }); } return 2;
    }
    if (vic.state === 'move' && m.armor && vic.armor > 0 && vic.mf >= m.armor[0] && vic.mf <= m.armor[1] && !h.unb) { vic.armor--; vic.hp = Math.max(1, vic.hp - h.d * .5); vic.flash = 6; vic.stop = 6; if (!src.ent) att.stop = 6; this.ring(hx, hy, vic.tone, 120); return 2; }
    const bf = this.countFlash(att, vic, src); if (bf) { h = bf; } const stop = h.stop ?? 6, heavy = h.heavy;
    if (!vic.hurtable) { vic.cn = 0; vic.cdmg = 0; vic.bounced = 0; } vic.cn++;
    const sc = Math.max(h.min ?? .3, 1 - .05 * (vic.cn - 1)), d = Math.round(h.d * sc * vic.F.tough * (att.F.power || 1)); vic.hp -= d; vic.cdmg += d; att.show = { n: vic.cn, dmg: vic.cdmg, t: 80 };
    const eg = att.move?.cost ? .05 : .36; att.energy = Math.min(MAXE, att.energy + h.d * eg * (att.F.gain || 1)); vic.energy = Math.min(MAXE, vic.energy + d * .28 * (vic.F.gain || 1));
    vic.flash = heavy ? 6 : 3; vic.stop = stop; if (!src.ent) att.stop = stop; if (!h.fix) vic.dir = -dir; vic.hitK = heavy ? 2 : hy - GY - vic.y > -150 ? 1 : (vic.hitK + 1) % 3; if (heavy) { this.shake(h.d > 100 ? 20 : 11); this.impact = { x: hx, y: hy, t: 0, s: rnd(99) }; }
    if (bf) this.blackFlash(att, vic, hx, hy); else { this.fx.push({ k: 'burst', x: hx, y: hy, r: heavy ? 112 : 60, tone: att.tone, life: heavy ? 14 : 10, max: heavy ? 14 : 10, s: rnd(99) }); if (heavy) this.shards(hx, hy, 5, att.tone); if (att.id === '2' && src.ent) this.slashFx(hx, hy, rnd(-1.2, 1.2), heavy ? 260 : 150, 'cut'); }
    let [kx, ky] = h.kb; const up = !vic.grounded || vic.state === 'launch';
    if (vic.hp <= 0) { vic.hp = 0; if (this.mode === 'train') vic.hp = 1000; else { vic.dead = 1; ky = Math.min(ky, -15); kx = Math.max(kx, 10); this.ko(att, vic); } }
    if (h.fix && !vic.dead) { vic.stun = Math.max(vic.stun, h.s); return 1; }
    if (ky || up) {
      vic.set('launch'); vic.stun = h.s; vic.vx = dir * kx; vic.vy = ky || -7; if (vic.y >= 0 && vic.vy > 0) vic.vy *= -.7; vic.y = Math.min(vic.y, -1); vic.wall = h.wall || 0;
      if (!att.grounded && !src.ent && !h.spike && !h.lift) { att.vx = clamp(vic.vx + (vic.x - att.x - dir * 116) / 13, -8, 11); att.vy = clamp(vic.vy + 1.4 + (vic.y - att.y) / 15, -11, -2.6); } // 空中打中后跟住对手，连段才接得上
    } else { vic.set('hit'); vic.stun = Math.max(9, h.s * Math.max(.55, 1 - vic.cn * .018)); vic.vx = dir * kx * 1.5; }
    if (vic.cn >= 20 && !h.unb && !vic.dead) { vic.inv = 70; vic.wall = 0; if (vic.state === 'hit') { vic.set('launch'); vic.vy = -9; vic.y = -1; } } // 连段上限：强制落地，防止无限连
    return 1;
  }
  /* ---- 黑闪：普攻连着打中几下（被挡下的不算，挨打或隔太久就重数），最后一下有几率打出来 ----
     打出来时，这一下按整招伤害的倍数算，这一招剩下的几下不再打，攻击方回一格能量。src.bf 是必定打出，「看动作」用 */
  countFlash(att, vic, src) {
    vic.bfN = 0; const m = att.move; if (src.bf) att.bfN = TEAR.hits; if (src.ent || m?.type !== 'n' || att.bfU === att.uid) return 0; att.bfN = this.t - att.bfT < 150 ? att.bfN + 1 : 1; att.bfT = this.t; att.bfU = att.uid; if (att.bfN < TEAR.hits) return 0; att.bfN = 0; return src.bf || Math.random() < TEAR.chance ? this.flashHit(att) : 0;
  }
  flashHit(att) { const m = att.move; m.hits.forEach((_, i) => att.hitSet.add(i)); return { d: m.hits.reduce((s, q) => s + q.d, 0) * TEAR.power, kb: [25, -12], s: 46, stop: FLASH.HOLD, heavy: 1, wall: 1, min: .7 }; }
  blackFlash(att, vic, x, y) { this.bf = { x, y, t: 0, s: rnd(99), vic, dir: att.dir }; att.tear = 18; att.energy = Math.min(MAXE, att.energy + 100); this.callout(att, '黑闪', 1); this.shake(20); }
  stepTear(f) { // 打出黑闪后收住这一拳，剩下的动作不做了；可以马上追上去
    if (!f.grounded) { if (this.air(f, .8)) { f.set('idle'); f.landT = 7; return; } } else f.vx *= .84; if (this.act(f, { sp: 1, ult: 1, dash: 1, jmp: 1, chase: 1 })) return; if (--f.tear <= 0) f.set(f.grounded ? 'idle' : 'jump');
  }
  stepFlash() { // 停顿结束后，碎电还缠着飞出去的人
    const b = this.bf; if (!b) return; const n = ++b.t - FLASH.HOLD, v = b.vic; if (this.freeze > 0) for (const q of this.pops) q.t++; if (n >= 0 && n < 20 && n % 2 === 0) this.fx.push({ k: 'zap', x: v.x + rnd(-46, 46), y: GY + v.y - rnd(40, 230), vx: rnd(-9, 9), vy: rnd(-9, 9), red: n % 6 === 0, life: 11, max: 11, s: rnd(99) }); if (n === 0) { this.boom(b.x, b.y, 150, 'ink'); this.shake(14); } if (n > 20) this.bf = null;
  }
  ko(att, vic) {
    const b = this.bf && !this.bf.t; if (b) att.stop = vic.stop = 2; this.phase = 'ko'; this.pt = 0; this.winner = att; this.slow = 80; this.shake(34); this.freeze = b ? FLASH.HOLD : 16; this.koCard = 1; // 黑闪收尾：黑幕一拉开人就飞出去
    this.boom(vic.x, GY + vic.y - 160, 320, att.tone);
  }
  strike(e, h, x0, y0, w, hh, max = 1, cd = 9) {
    if (e.cd > 0) { e.cd--; return 0; } if (e.n >= max) return 0; const o = e.foe, hw = 34; if (!(x0 < o.x + hw && x0 + w > o.x - hw && y0 < o.y - 4 && y0 + hh > o.y - 270)) return 0;
    const r = this.hit(e.f, o, h, { x: e.x, dir: h.fix ? 0 : e.dir || 0, ent: 1, hy: clamp(y0 + hh / 2, o.y - 250, o.y - 60) }); if (r) { e.n++; e.cd = cd; if (e.f.state === 'move') e.f.conn = Math.max(e.f.conn, r === 1 ? 2 : 1); } return r;
  }

  /* ---- 每帧 ---- */
  tick() {
    this.t++; if (this.shk > 0) this.shk = Math.max(0, this.shk * .9 - .25); if (this.deny && --this.deny.t <= 0) this.deny = null; this.dim = Math.max(0, this.dim - .05); if (this.impact && ++this.impact.t > 9) this.impact = null;
    this.stepFlash(); if (this.freeze > 0) {
      this.freeze--; const c = this.cut; if (!c) return; c.t++; if (c.can && !c.clash && (c.t === c.at || (c.foe.ctrl !== 'ai' && c.foe.buf.ult))) { c.clash = 1; this.shake(20); }
      if (this.freeze === 0) { this.cut = null; c.onEnd?.(); if (c.clash) this.startClash(c.f); } return;
    }
    if (this.clash) return this.stepClash();
    if (this.slow > 0) { this.slow--; if (this.t % 4) { this.camera(); return; } }
    this.pt++;
    if (this.phase === 'intro') { if (this.pt === 96) { this.banner = { s: '开战', t: 0 }; this.shake(16); } if (this.pt > 112) { this.phase = 'fight'; this.pt = 0; } }
    else if (this.phase === 'fight' && this.mode !== 'train' && !this.f.some(f => f.state === 'move' && f.move.type === 'u')) { if (--this.time <= 0) { const [a, b] = this.f; this.phase = 'ko'; this.pt = 40; this.timeup = 1; const ra = a.hp, rb = b.hp; this.winner = Math.abs(ra - rb) < 1 ? null : ra > rb ? a : b; } }
    else if (this.phase === 'ko') { if (this.pt === 90 && this.winner && !this.winner.dead) { this.winner.set('win'); this.winner.vx = 0; } if (this.pt === 170) this.endRound(); }
    if (this.banner && ++this.banner.t > 50) this.banner = null;
    for (const f of this.f) { if (f.ctrl === 'ai') { f.inp = { l: 0, r: 0, u: 0, d: 0 }; if (this.phase === 'fight') think(f, this); } this.step(f); if (this.cut) break; }
    this.bodies(); this.stepEnts(); this.stepFx(); this.stepArena(); for (const f of this.f) this.animate(f); this.camera();
    if (this.mode === 'train') { const [p, d] = this.f; p.energy = MAXE; p.hp = Math.min(1000, p.hp + 5); if (!d.hurtable && d.sf > 50) d.hp = Math.min(1000, d.hp + 12); }
  }
  endRound() { const w = this.winner; if (w) w.wins++; if (w && w.wins >= CFG.roundsToWin) { this.phase = 'over'; this.result = { win: w, lose: w.foe }; } else { if (!w) this.round--; const keep = this.f.map(f => f.energy); this.nextRound(); this.f.forEach((f, i) => f.energy = Math.min(200, keep[i])); } }
  camera() {
    const [a, b] = this.f, mid = clamp((a.x + b.x) / 2, W / 2 - 60, STAGE - W / 2 + 60); this.cam = lerp(this.cam, mid, .13);
    const z = this.phase === 'ko' && !this.timeup ? 1.32 : 1; // 平时不缩放，像素才整齐
    this.zoom = lerp(this.zoom, z, this.phase === 'ko' ? .05 : .07);
  }
  stepArena() { const a = this.arena; if (!a) return; a.t++; const on = a.f.state === 'move' && a.f.move.big; if (!on && !a.out) a.out = 1; if (a.out && ++a.out > 16) this.arena = null; }
  step(f) {
    const o = f.foe, I = f.inp, g = this; if (f.stop <= 0) for (const k in f.buf) if (--f.buf[k].t <= 0) delete f.buf[k];
    if (f.inv > 0) f.inv--; if (f.flash > 0) f.flash--; if (f.show.t > 0) f.show.t--; f.lag += (f.hp - f.lag) * (f.hurtable ? .012 : .09); f.ghosts = f.ghosts.filter(q => --q.t > 0);
    if (!['block', 'bstun', 'dash'].includes(f.state) && !(o.hurtable && o.cn)) f.st = Math.min(100, f.st + .5);
    if (f.form === 'b') { if (f.F.regen && !f.dead) f.hp = Math.min(1000, f.hp + f.F.regen); if (g.phase === 'fight' && CFG.awakenSeconds && --f.awakeT <= 0 && ['idle', 'walk'].includes(f.state)) { f.form = 'a'; g.puff('burst', f.hue, f.x, GY - 170, 1.2, { back: 1 }); } if (g.t % 5 === 0 && !f.dead) g.px(f.x + rnd(-84, 84), GY + f.y - rnd(10, 210), 0, rnd(-6, -3), f.hue, 24, rnd(7, 17), -.05, 13); } // 变身后，身边不时有光丝往上走
    if (g.canAwaken(f) && f.keyT.atk && f.keyT.jmp && Math.abs(f.keyT.atk - f.keyT.jmp) <= 7 && g.t - Math.max(f.keyT.atk, f.keyT.jmp) <= 8) { g.awaken(f); return; }
    if (f.stop > 0) { f.stop--; return; } f.sf++; const lock = g.phase === 'intro' || g.phase === 'over' || (g.phase === 'ko' && g.pt > 30), face = () => { f.dir = o.x >= f.x ? 1 : -1; }; if (lock) f.buf = {};
    const mx = lock ? 0 : I.r - I.l, any = { ult: 1, sp: 1, dash: 1, atk: 1, jmp: 1 };
    switch (f.state) {
      case 'idle': case 'walk': face(); if (!lock && g.act(f, any)) break; if (I.d && !lock) { f.set('block'); f.vx = 0; break; } f.vx = mx * f.F.walk * (mx === f.dir ? 1 : .82); f.wph += Math.abs(f.vx) * .035; if (mx && f.state !== 'walk') f.set('walk'); if (!mx && f.state !== 'idle') f.set('idle'); break;
      case 'block': face(); f.vx *= .7; if (g.act(f, any)) break; if ((!I.d || lock) && f.sf > 4) f.set('idle'); break;
      case 'bstun': f.vx *= .86; if (f.sf >= f.stun) f.set(I.d ? 'block' : 'idle'); break;
      case 'jump': f.vx = clamp(f.vx + mx * .55, -7.6, 7.6); if (g.act(f, { sp: 1, dash: 1, atk: 1, jmp: 1 })) break; g.air(f, 1); break;
      case 'dash': if (f.sf % 3 === 0) g.ghost(f); f.vx = f.ddir * (f.sf < 11 ? f.F.dash : f.F.dash * .45); if (f.sf >= 7 && g.act(f, { ult: 1, sp: 1, atk: 1, jmp: 1 })) break; if (f.sf >= 15) { if (f.grounded) { f.set('idle'); f.vx = 0; } else { f.set('jump'); f.vx = f.ddir * 5; } } break;
      case 'move': g.stepMove(f); break;
      case 'hit': f.vx *= .87; if (g.burst(f)) break; if (f.sf >= f.stun) { f.set('idle'); f.cn = 0; } break;
      case 'launch': if (g.burst(f)) break; g.air(f, .82 + f.cn * .034); break;
      case 'down': f.vx *= .82; if (!f.dead && f.sf >= 24) f.set('getup'); break;
      case 'getup': f.vx = 0; if (f.sf >= 15) { f.set('idle'); f.inv = 14; f.cn = 0; } break;
      default: f.vx *= .8;
    }
    f.x += f.vx; if (f.y > 0) f.y = 0;
  }
  burst(f) { // 挨打时按冲刺：花 1 格能量脱身
    if (!f.buf.dash || f.energy < 100 || f.dead || f.sf < 2 || this.arena) return false; const o = f.foe; f.energy -= 100; this.ghost(f, 18); this.boom(f.x, GY + f.y - 160, 160, f.tone); f.x = clamp(o.x - o.dir * 180, 60, STAGE - 60); f.y = 0; f.vx = f.vy = 0; f.inv = 32; f.cn = 0; f.buf = {}; f.set('idle'); return true;
  }
  air(f, k) {
    f.vy += GRAV * k; f.y += f.vy; const L = this.camL() + 50, R = this.camR() - 50;
    if (f.state === 'launch' && f.wall && ((f.x <= L + 6 && f.vx < -5) || (f.x >= R - 6 && f.vx > 5))) { f.vx *= -.4; f.vy = -15; f.wall = 0; f.stop = 7; this.shake(18); this.boom(f.x, GY + f.y - 150, 170, 'ink'); this.fx.push({ k: 'wallcrack', x: f.x < this.cam ? L - 46 : R + 46, y: GY + f.y - 150, life: 60, max: 60, s: rnd(99) }); }
    if (f.y >= 0) {
      const v = f.vy; f.y = 0; f.vy = 0; f.jumps = f.adash = f.asp = 0;
      if (f.state === 'launch') { this.dust(f.x, 10); if (v > 14.5 && !f.bounced) { f.bounced = 1; f.y = -1; f.vy = -Math.min(14.5, v * .66); f.vx *= .6; this.shake(12); this.ring(f.x, GY, 'cut', 130, .25); this.fx.push({ k: 'crackle', x: f.x, w: 220, life: 40, max: 40, s: rnd(99) }); } else { f.set('down'); } } else if (f.state === 'jump') { f.set('idle'); f.landT = 7; this.dust(f.x, 4); } return true;
    } return false;
  }
  stepMove(f) {
    if (f.tear > 0) return this.stepTear(f); const m = f.move, n = ++f.mf, o = f.foe, u = f.uid; if (m.step && n === 3) f.vx = f.dir * m.step * 1.5; if (m.rise && n === m.rise[0]) { f.vy = m.rise[1]; f.vx = f.dir * 5; f.y = -1; }
    m.ev?.[n]?.(f, this); if (f.uid !== u || f.state !== 'move') return;
    if (m.dive) { if (n < 8) { f.vx = 0; f.vy = -2; f.y += f.vy; } else { f.vx = f.dir * 11; f.vy = 26; f.y += f.vy; if (n % 2 === 0) this.ghost(f); if (f.y >= 0) { f.y = 0; f.jumps = f.adash = f.asp = 0; f.vx = 0; const c = f.conn; this.begin(f, m.dive); f.conn = c; return; } } }
    else if (!f.grounded) { if (m.hang && n < 18) { f.vy = Math.min(f.vy * .5, .5); f.vx *= .7; } if (m.big || m.inv?.[1] > 40) { f.vx *= .8; if (m.big || n < m.dur - 14) f.vy = 0; else this.air(f, 1); } else if (this.air(f, m.air ? .8 : 1)) { if (m.air) { f.set('idle'); f.landT = 7; return; } if (m.rise) { f.mf = Math.max(f.mf, m.dur - 12); f.vx = 0; } } } else f.vx *= .84;
    if (m.armor && n % 4 === 0 && n < 26) this.ghost(f); if (m.inv && n >= m.inv[0] && n <= m.inv[1]) f.inv = Math.max(f.inv, 1);
    if (m.hits) for (let i = 0; i < m.hits.length; i++) {
      const q = m.hits[i]; if (n < q.a || n > q.b || f.hitSet.has(i)) continue; const [bx, by, bw, bh] = q.box, x0 = f.dir > 0 ? f.x + bx : f.x - bx - bw, y0 = f.y + by, hw = o.F.half || 36;
      if (x0 < o.x + hw && x0 + bw > o.x - hw && y0 < o.y - 5 && y0 + bh > o.y - (o.state === 'launch' ? 200 : 280)) { const r = this.hit(f, o, q, { x: f.x, dir: f.dir, hy: y0 + bh / 2 }); if (!r) continue; f.hitSet.add(i); f.conn = Math.max(f.conn, r === 1 ? 2 : 1); if (f.uid !== u || f.state !== 'move' || f.tear) return; }
    }
    const b = f.buf;
    if (m.type === 'n' && n >= m.cc) {
      if (m.next && b.atk && !((b.atk.u || b.atk.d) && !m.air && f.conn)) { this.begin(f, m.next); return; }
      if (f.conn) { const mod = b.atk && (b.atk.u || b.atk.d) && !m.air && f.mname !== 'wj' && f.mname !== 'sj'; if (this.act(f, { sp: 1, ult: 1, dash: 1, jmp: m.jc, chase: 1, atk: mod })) return; }
    } else if (m.type === 's' && m.cc && n >= m.cc && f.conn && this.act(f, { ult: 1, dash: 1 })) return;
    if (n >= m.dur) f.set(f.grounded ? 'idle' : 'jump');
  }
  bodies() {
    const [a, b] = this.f, still = s => ['dash', 'down', 'launch'].includes(s); if (!still(a.state) && !still(b.state) && Math.abs(a.y - b.y) < 150 && !(a.inv && a.state === 'move') && !(b.inv && b.state === 'move')) { const dx = b.x - a.x, ov = 122 - Math.abs(dx); if (ov > 0) { const s = (dx || (a.side ? -1 : 1)) > 0 ? 1 : -1; a.x -= s * ov * .5; b.x += s * ov * .5; } }
    for (const f of this.f) f.x = clamp(clamp(f.x, 60, STAGE - 60), this.camL() + 50, this.camR() - 50);
  }
  stepEnts() {
    for (const e of [...this.ents]) { e.t++; ENT[e.k].step(e, this); }
    for (const a of this.ents) for (const b of this.ents) if (a.f !== b.f && a.k === 'blade' && b.k === 'star' && Math.hypot(a.x - b.x, a.y - b.y) < 110) b.die = 1; // 斩波切掉小弹
    this.ents = this.ents.filter(e => !e.die);
  }
  stepFx() { this.pops = this.pops.filter(q => ++q.t < q.max); for (const p of this.fx) { p.life--; if (p.k === 'px' || p.k === 'rock' || p.k === 'chip') { p.x += p.vx; p.y += p.vy; p.vy += p.k === 'px' ? p.g : .7; p.vx *= .96; if (p.vr) p.r += p.vr; if (p.y > GY + 40 && p.vy > 0) { p.y = GY + 40; p.vy *= -.3; } } } this.fx = this.fx.filter(p => p.life > 0); }

  /* 实战与动作预览共用同一套时序。 */
  animate(f) {
    if (f.stop <= 0) f.tt++;
    f.doll.pose(f);
    if (f.landT > 0) f.landT--;
    trailStep(f);
  }
}
const ROAR = { type: 's', dur: 34, inv: [0, 30] };
