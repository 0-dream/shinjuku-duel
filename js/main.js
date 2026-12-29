'use strict';
/* 主循环、输入、菜单 */
const $ = s => document.querySelector(s);
const KEYS = {
  p1: { KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd', KeyJ: 'atk', KeyK: 'jmp', KeyL: 'dash', KeyU: 'sp', KeyI: 'ult' },
  p2: { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', Numpad1: 'atk', Numpad2: 'jmp', Numpad3: 'dash', Numpad4: 'sp', Numpad5: 'ult', Comma: 'atk', Period: 'jmp', Slash: 'dash', Semicolon: 'sp', Quote: 'ult' }
};
const Main = {
  scene: 'load', g: null, mode: 'ai', lv: 1, me: 1, paused: false, last: 0, acc: 0, cap: 2, slow: 0,
  async boot() {
    this.c = $('#view').getContext('2d'); this.g = new Game(); if (Pad.on) this.cap = navigator.deviceMemory < 4 ? 1 : 4 / 3; document.body.classList.toggle('full', Pad.canFull); this.bind(); Pad.init(); const step = k => { $('#load').style.setProperty('--k', k); return new Promise(ok => setTimeout(ok, 4)); }; this.fit(); // 载入画面的两道线走到哪，让浏览器画一下再继续
    addEventListener('resize', () => this.fit());
    try { await Promise.all([loadImages(k => step(k * .3)), document.fonts.load('700 40px "NS"', '新'), document.fonts.load('40px "ZM"', '新')].map((p, i) => i ? p.catch(() => 0) : p)); } catch (e) { $('#load p').textContent = e.message + '。请确认 assets 和像素人物素材图这两个文件夹与 index.html 在同一目录。'; return; }
    buildFaces(); await step(.4); this.warm(); await step(.5); await this.rehearse(step); this.show('title'); this.last = performance.now(); requestAnimationFrame(t => this.loop(t));
  },
  /* 载入后把大图处理成现成的画布：技能贴图缩到实际用得到的大小，动态漫画的插图先印好色，打斗中就不会卡顿 */
  warm() {
    buildSpells();
    for (const k in fighterImages) { const im = IMG[k], [v, x] = mkCv(im.width, im.height); x.drawImage(im, 0, 0); IMG[k] = v; }
    for (const k of ['c1a', 'k1void', 'c2a', 't2', 'k1pull', 'k1push']) { const im = IMG[k], z = Pad.on ? Math.min(1, 1440 / im.width) : 1, [v, x] = mkCv(Math.round(im.width * z), Math.round(im.height * z)); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, v.width, v.height); IMG[k] = v; } // 手机上图存小一点，省内存
    { const [v, x] = mkCv(IMG.k1void.width, IMG.k1void.height); x.drawImage(IMG.k1voidM, 0, 0, v.width, v.height); x.globalCompositeOperation = 'source-in'; x.drawImage(IMG.k1void, 0, 0); IMG.k1voidF = v; } // 只留人物，背景换成星空时用
    duo('k1beam', '#170633', '#f4eaff', '#b884ff'); duo('k2giant', '#16050b', '#ffeee2', '#d8262a'); duo('k2storm', '#160407', '#ffe9dc', '#e02a2a'); duo('f2a', '#14040a', '#ffa08a');
  },
  /* 躲在载入画面后面先演几帧标题、选人和对战，每帧都等真正画完：贴图提前传进显存，第一次出现时才不会卡；一帧画得太慢就把清晰度降下来 */
  async rehearse(step) {
    const T = Title.HIT, g = this.g, act = s => { const t0 = performance.now(), [, tap] = mkCv(8, 8), [, ask] = mkCv(300, 300); this.draw(s); tap.drawImage(this.c.canvas, 0, 0, 1, 1); ask.fillRect(0, 0, 9, 9); ask.getImageData(0, 0, 1, 1); return performance.now() - t0; }; // 从画布取一个像素，会一直等到前面排队的都画完
    const play = t => { Title.t = t; return act('title'); }, title = () => { [6, T + 2, T + 60, T + 116, T + Title.LOOP - 60].forEach(play); };
    title(); await step(.65); if (RS > 1) { let ok = 0; for (let k = 61; k < 65 && ok < 2; k++) ok += play(T + k) <= 28; if (ok < 2) { this.cap = 1; this.fit(); title(); } } await step(.7); // 先定下清晰度，再准备别的画面。试画四帧，两帧够快就行：刚载入时偶尔会有一两帧被别的事拖慢
    for (const k of [0, .5, 1]) { Select.k = k; act('select'); } await step(.8); g.start('train', 1, 2);
    for (const t of [Versus.CUT - 1, Versus.CUT + 1]) { g.pt = t; act('fight'); await step(.85 + (t > Versus.CUT) * .08); } g.phase = 'fight'; g.tick(); act('fight'); for (const k in ARENA) { g.arena = { k, f: g.f[0], t: 9, out: 0 }; act('fight'); }
    let u = .93; for (const [i, form, k, ...ts] of [[0, 'a', 'ult', 4, 20, 34, 60, 78, 110], [1, 'a', 'ult', 40, 110], [0, 'b', 'domain', 24, 60, 130], [1, 'b', 'domain', 40, 110], [0, 'a', 'awaken', 40, 86, 120, 170], [1, 'a', 'awaken', 40, 110, 170]]) { const f = g.f[i]; for (const t of ts) { g.cut = { f, foe: f.foe, t, dur: LEN[k], k, key: f.id + form, seed: 1 }; act('fight'); } await step(u += .009); } g.cut = null; g.f.forEach(f => f.form = 'b'); g.startClash(g.f[0]); g.clash.t = CLASH.ready + 4; act('fight'); g.clash = null; // 每段动态漫画第一次用到大图的那几帧，加上领域对拼
    for (const w of [0, 1]) { Ending.start({ win: g.f[w], lose: g.f[1 - w] }); for (const p of ['lose', 'win']) { Ending.phase = p; Ending.t = 60; act('ending'); } } await step(1); // 四张胜负图
  },
  /* 画布按窗口大小提高分辨率。倍率取 1/3 的整数倍，像素人物的格子才整齐 */
  fit() { Pad.fit(); const cv = $('#view'), need = cv.clientWidth * (devicePixelRatio || 1) / W; RS = clamp(Math.ceil(need * 3 - .15) / 3, Math.min(1, this.cap), this.cap); const w = Math.round(W * RS); if (cv.width !== w) { cv.width = w; cv.height = Math.round(H * RS); } },
  show(s) { this.scene = s; this.paused = false; document.querySelectorAll('.scr').forEach(e => e.hidden = e.id !== s); $('#moves').hidden = $('#pause').hidden = true; // 暂停层不属于任何一个画面，换画面时要一起收掉
    if (s === 'title') Title.start(); if (s === 'select') { this.drawSelect(); Pick.open(); Select.k = .5; } if (s === 'show') Gallery.open(); this.focus(); },
  focus() { if (Pad.on) return; const s = document.querySelector('.scr:not([hidden]) [data-first]'); s?.focus({ preventScroll: true }); },
  loop(now) {
    requestAnimationFrame(t => this.loop(t)); const dt = now - this.last, fine = RS > 1, lim = fine ? 40 : 150; this.slow = clamp(this.slow + (dt > 24 && dt < 400 ? Math.min(5, dt / 16) : -.5), 0, lim); if (this.slow >= lim && (fine || Pad.on)) { this.cap = !fine ? 2 / 3 : dt > 50 ? 1 : Math.max(1, RS - 1 / 3); this.slow = 0; this.fit(); } this.acc = Math.min(this.acc + (now - this.last) * .06, 4); this.last = now; if (this.acc < 1) return; let n = 0; while (this.acc >= 1 && n++ < 4) { this.acc--; if (!this.paused) this.tick(); } this.draw();
  },
  tick() { const s = this.scene; if (s === 'title') Title.tick(); else if (s === 'select') { Select.tick(); Pick.tick(); } else if (s === 'show') Gallery.tick(); else if (s === 'fight') { Pad.tick(); this.g.tick(); if (this.g.result && this.scene === 'fight') { this.show('ending'); $('#end').hidden = true; Ending.start(this.g.result); } } else if (s === 'ending') Ending.tick(); },
  draw(s = this.scene) { const c = this.c; c.setTransform(RS, 0, 0, RS, 0, 0); c.globalAlpha = 1; if (s === 'title') Title.draw(c); else if (s === 'select') { Select.draw(c); Pick.draw(); } else if (s === 'show') Gallery.draw(c); else if (s === 'fight') renderFight(c, this.g); else if (s === 'ending') Ending.draw(c); Pad.sync(); },
  pick(mode) { this.mode = mode; if (mode === 'watch') return this.go(); this.show('select'); },
  go() { const a = this.mode === 'watch' ? 1 : this.me, b = a === 1 ? 2 : 1; this.g.start(this.mode, a, b, this.lv); this.show('fight'); },
  drawSelect() {
    $('#lv').hidden = this.mode !== 'ai'; $('#selT').textContent = this.mode === 'pvp' ? '1P 选角色，2P 用另一位' : '选择角色';
    for (const id of [1, 2]) { const C = CFG.fighters[id], b = $(`#p${id}`); b.classList.toggle('on', this.me === id); b.setAttribute('aria-pressed', this.me === id); b.style.setProperty('--c', C.color); b.querySelector('.nm').textContent = C.name; b.querySelector('.ep').textContent = C.epithet; }
    document.querySelectorAll('#lv button').forEach(b => { const on = +b.dataset.lv === this.lv; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  },
  moves(on = $('#moves').hidden) {
    const m = $('#moves'), dl = L => `<dl>${L.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`; if (on) {
      m.querySelector('.cols').innerHTML = [1, 2].map(id => { const C = CFG.fighters[id]; return ['a', 'b'].map(k => { const F = CHARS[id][k]; return `<section style="--c:${C.color}"><h3>${C.name} · ${FORM[k]}</h3>${dl(F.list.map(([a, b]) => [Pad.keyed(a), b]))}</section>`; }).join(''); }).join('');
      const T = Pad.on, tear = ['黑闪', `普攻连中 ${TEAR.hits} 下，有 ${Math.round(TEAR.chance * 100)}% 的几率打出，伤害是这一招的 ${TEAR.power} 倍，回 1 格能量`], wake = '花 2 格，进入第二形态。五条悟会缓慢回血，宿傩部分招式带霸体';
      m.querySelector('.base').innerHTML = T ? dl([['移动', '摇杆左右推'], ['防御', '摇杆往下拉住。体力（血条下的细条）见底会破防'], ['冲刺', '挨打时按，花 1 格能量脱身'], tear]) + dl([['↑+ ↓+', '摇杆往上推或往下拉，同时按按钮'], ['变身', '满能量时出现，' + wake], ['领域对拼', '双方都变身且满能量，对方展开领域时按奥义接招']])
        : dl([['移动', '1P 用 A D，2P 用 ← →'], ['防御', '1P 按住 S，2P 按住 ↓。体力（血条下的细条）见底会破防'], ['冲刺', 'L / 小键盘 3。挨打时按，花 1 格能量脱身'], tear]) + dl([['2P 出招', '小键盘 1 攻击、2 跳、3 冲刺、4 招式、5 奥义；没有小键盘用 , . / ; \''], ['变身', '满能量时 J+K（2P 是 1+2），' + wake], ['领域对拼', '双方都变身且满能量，对方展开领域时按奥义接招']]);
    } m.hidden = !on; m.scrollTop = 0; if (on) m.querySelector('button').focus({ preventScroll: true }); else if (this.paused) $('#pause button').focus(); else this.focus();
  },
  pause(on = !this.paused) { if (this.scene !== 'fight') on = false; this.paused = on; $('#pause').hidden = !on; $('#moves').hidden = true; if (on) $('#pause button').focus(); else if (this.scene === 'fight') document.activeElement?.blur(); else this.focus(); },
  endMenu() { $('#end').hidden = false; $('#end').classList.toggle('lt', Ending.V.f.id === '1'); this.quiet = performance.now(); $('#end button').focus({ preventScroll: true }); },
  act(a) { ({ ai: () => this.pick('ai'), pvp: () => this.pick('pvp'), train: () => this.pick('train'), watch: () => this.pick('watch'), moves: () => this.moves(true), unmoves: () => this.moves(false), p1: () => { this.me = 1; this.drawSelect(); }, p2: () => { this.me = 2; this.drawSelect(); }, go: () => this.go(), title: () => this.show('title'), select: () => this.show(this.mode === 'watch' ? 'title' : 'select'), resume: () => this.pause(false), again: () => this.go(), show: () => this.show('show'), slow: () => { Gallery.slow ^= 1; const b = $('[data-a=slow]'); b.textContent = Gallery.slow ? '速度：慢放' : '速度：正常'; }, calm: () => this.calm(), pause: () => this.pause(true), full: () => Pad.full() })[a]?.(); },
  calm() { const r = this.g.reduced = !this.g.reduced; document.querySelectorAll('[data-a=calm]').forEach(b => b.textContent = r ? '晃动：弱' : '晃动：强'); },
  bind() {
    document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) return this.act(b.dataset.a); const l = e.target.closest('[data-lv]'); if (l) { this.lv = +l.dataset.lv; this.drawSelect(); return; } const gk = e.target.closest('[data-gk]'), ga = e.target.closest('[data-ga]'); if (gk) { Gallery.pickKey(gk.dataset.gk); $(`[data-gk="${gk.dataset.gk}"]`).focus(); return; } if (ga) { Gallery.pickAct(+ga.dataset.ga); $(`[data-ga="${ga.dataset.ga}"]`).focus(); return; } if (this.scene === 'ending') Ending.skip(); });
    addEventListener('keydown', e => {
      if (Pad.on && KEYS.p1[e.code]) Pad.set(false); // 接了键盘就收起触屏按钮
      const k = e.code, fight = this.scene === 'fight' && !this.paused; if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (k === 'Escape') { if (!$('#moves').hidden) return this.moves(false); if (this.scene === 'fight') return this.pause(); if (this.scene === 'select' || this.scene === 'show') return this.show('title'); return; }
      if (fight) { for (const f of this.g.f) { const a = KEYS[f.ctrl]?.[k]; if (!a) continue; e.preventDefault(); if (e.repeat) continue; if (a.length === 1) f.inp[a] = 1; else f.press(a, this.g.t); } return; }
      if (this.scene === 'ending' && $('#end').hidden && ['Enter', 'Space', 'KeyJ'].includes(k)) { e.preventDefault(); Ending.skip(); return; }
      const box = !$('#moves').hidden ? $('#moves') : this.paused ? $('#pause') : document.querySelector('.scr:not([hidden])'), bs = [...(box?.querySelectorAll('button') || [])].filter(b => b.offsetParent), i = bs.indexOf(document.activeElement), d = { ArrowRight: 1, ArrowDown: 1, KeyD: 1, KeyS: 1, ArrowLeft: -1, ArrowUp: -1, KeyA: -1, KeyW: -1 }[k];
      if (d && bs.length) { e.preventDefault(); bs[(i + d + bs.length) % bs.length].focus(); } else if (k === 'KeyJ' && i >= 0) { e.preventDefault(); if (this.scene === 'ending') { const t = performance.now(), idle = t - this.quiet; this.quiet = t; if (e.repeat || idle < 600) return; } bs[i].click(); } // 结算时连按 J 不会误触「再打一场」
    });
    addEventListener('keyup', e => { if (!this.g.f) return; for (const f of this.g.f) { const a = KEYS[f.ctrl]?.[e.code]; if (a?.length === 1) f.inp[a] = 0; } });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.scene === 'fight' && !this.g.result) { Pad.drop(); this.pause(true); } });
    addEventListener('blur', () => { Pad.drop(); this.g.f?.forEach(f => f.inp = { l: 0, r: 0, u: 0, d: 0 }); if (this.scene === 'fight' && !this.g.result) this.pause(true); });
  }
};
Main.boot();
