'use strict';
/* 选人和动作预览共用图集。招式使用实战的帧事件和特效。 */
const STEP = (s, n, o) => ({ s, n, ...o }), MV = (...m) => m.map((k, i) => ({ m: k, cancel: i < m.length - 1 })), AIR = list => list.map(q => ({ ...q, y: -90 }));
const FORM = { a: '第一形态', b: '第二形态' };
const COMBO = { '1a': ['j1', 'j2', 'j3', 'j4'], '1b': ['j1', 'j2', 'j3', 'j4', 'j5'], '2a': ['j1', 'j2', 'j3', 'j4'], '2b': ['j1', 'j2', 'j3', 'j4'] };
function actList(key) { // [按钮名, 步骤]
  const M = CHARS[key[0]][key[1]].moves, nm = k => M[k].name || M[k].tag, L = [['连段 J', MV(...COMBO[key])], ['黑闪', [{ m: 'j1', cancel: 1 }, { m: 'j2', cancel: 1 }, { m: 'j3', tear: 1 }, STEP('idle', 26)]], ['挑空 W+J', MV('wj')], ['扫腿 S+J', MV('sj')], ['空中连段', AIR(MV('aj1', 'aj2', 'aj3', 'aj4'))], [nm('u') + ' U', MV('u')], [nm('wu') + ' W+U', MV('wu')], [nm('su') + ' S+U', M.cut ? [{ m: 'su', n: 16 }, { m: 'cut' }] : MV('su')], [nm('au') + ' 空中U', M.slam ? [{ m: 'au', n: 24, y: -90 }, { m: 'slam' }] : AIR(MV('au'))], [nm('x') + ' W+I', MV('x')], ['奥义 ' + nm('i') + ' I', MV('i'), M.i.domain ? 'domain' : 'ult']];
  L.push(['站姿', [STEP('idle', 300, { from: 200 })]], ['走路', [STEP('walk', 90, { vx: 5 }), STEP('walk', 60, { vx: -5 })]], ['冲刺', [STEP('dash', 26, { dd: 1 }), STEP('idle', 14), STEP('dash', 22, { dd: -1 })]], ['二段跳', [STEP('jump', 60)]], ['防御', [STEP('block', 26), STEP('bstun', 14), STEP('block', 20)]], ['受击', [0, 1, 2].flatMap(k => [STEP('hit', 24, { k })]).concat(STEP('launch', 34), STEP('down', 26), STEP('getup', 16))], ['胜利', [STEP('win', 90)]]); L.push(['变身 J+K', [{ m: 'roar', dur: 34 }], 'awaken']); return L;
}
class Demo {
  constructor(id,form='a') {
    this.id=String(id);
    this.g=new Game();
    this.setForm(form);
  }
  setForm(form) { this.form=form; this.play([STEP('idle',60)]); }
  play(steps,X=140,Y=204) {
    const g=this.g;
    g.start('train',this.id,3-Number(this.id));
    g.phase='fight'; g.cam=W/2; g.t=0;
    this.steps=steps; this.i=-1; this.done=false;
    this.X=X; this.Y=Y;
    const [f,o]=g.f;
    this.f=f; f.form=this.form; f.doll.setForm(f.form);
    this.technique=['u','wu','su','au','x','i'].includes(steps[0].m);
    this.close=steps.some(q=>q.tear); // 对手贴身站着挨打
    f.x=(this.close?170:this.technique?128:214)*PX;
    o.x=(this.close?212:this.technique?284:530)*PX;
    g.animate(f); g.animate(o);
    this.next();
  }
  next() {
    const f=this.f, q=this.steps[++this.i];
    if(!q) {
      this.done=true; f.set('idle'); this.n=Infinity; f.y=f.y0=0;
      return;
    }
    f.uid++; f.mf=0; f.sf=q.from||0; f.jumps=0; f.vx=q.vx||0;
    f.ddir=q.dd||1; f.hitK=q.k||0;
    f.vy=['jump','launch'].includes(q.s)?-11:0; f.y0=q.y||0;
    if(q.m) {
      const m=f.F.moves[q.m]||ROAR;
      f.state='move'; f.mname=q.m; f.move=m;
      this.n=q.n||(q.cancel?m.cc:m.dur);
    } else { f.state=q.s; f.move=null; this.n=q.n; }
  }
  tick() {
    const g=this.g, f=this.f;
    if (g.freeze>0) { g.freeze--; return; }
    g.t++; g.dim=Math.max(0,g.dim-.05); if (g.shk>0) g.shk=Math.max(0,g.shk*.9-.25);
    g.stepFlash(); if (flashing(g)) { g.step(f.foe); g.stepFx(); return; }
    if(this.n--<=0)this.next();
    f.sf++; if (f.tear>0) { if (--f.tear===0) this.n=0; } else f.mf++; f.wph+=Math.abs(f.vx)*.035;
    f.ghosts=f.ghosts.filter(q=>--q.t>0);
    if (f.state==='jump'||f.state==='launch') {
      if (f.state==='jump' && !f.jumps && f.sf===22) {f.jumps=1; f.sf=0; f.vy=-9; this.n=26;}
      f.vy+=.72; f.y=Math.min(0,f.y+f.vy);
    } else if (f.state==='move' && f.move.rise && f.mf>=f.move.rise[0]) {
      if(f.mf===f.move.rise[0]) f.vy=f.move.rise[1];
      f.vy+=1; f.y=Math.min(0,f.y+f.vy);
    } else f.y=lerp(f.y,f.y0,.32);
    if(f.state==='move') f.move.ev?.[f.mf]?.(f,g);
    if(this.close && f.state==='move' && !f.tear) {
      const q=this.steps[this.i];
      f.move.hits.forEach((h,i)=>{ if (f.mf===h.a && !(q.tear && i)) g.hit(f,f.foe,h,{x:f.x,dir:f.dir,hy:h.box[1]+h.box[3]/2,bf:q.tear}); });
    }
    if(this.technique||this.close) g.step(f.foe);
    g.stepEnts(); g.stepFx(); g.stepArena();
    g.animate(f); g.animate(f.foe);
  }
  draw(c) {
    const d=this.f.doll, w=this.id==='2'?30:19;
    c.fillStyle='rgba(16,11,28,.55)';
    c.fillRect(this.X-w,this.Y-1,w*2,3);
    const x=CX; CX=0;
    blitDoll(c,d.render(0,RIM),this.X,this.Y+Math.max(-22,this.f.y/PX),1);
    CX=x;
  }
}
/* 「看动作」页面 */
const Gallery = {
  key: '1a', act: -1, slow: 0, t: 0,
  open() { this.t = 0; this.pickKey(this.key); },
  pickKey(k) { this.key = k; this.d = new Demo(k[0], k[1]); this.L = actList(k); this.i = 0; this.act = -1; this.ui(); this.run(); },
  pickAct(i) { this.act = i; if (i >= 0) this.i = i; this.ui(); this.run(); },
  /* 奥义和变身先完整播一遍动态漫画，再看场上的动作 */
  run() {
    this.wait = 22; const [, steps, k] = this.L[this.i]; this.d.play(steps, 140, 204); this.cut = null; if (!k) return this.side();
    const f = this.d.f, form = f.form; if (k === 'awaken') { f.form = 'a'; f.set('idle'); this.d.g.animate(f); } this.cut = { f, foe: f.foe, t: 0, dur: CUTLEN[k], k, key: f.id + form, seed: rnd(99), done: () => { f.form = 'b'; f.doll.setForm('b'); this.d.form = 'b'; this.d.play(steps, 140, 204); this.d.form = form; } }; this.side();
  },
  side() { $('#show .side').style.visibility = this.cut ? 'hidden' : ''; },
  ui() { const C = CFG.fighters; $('#g1').innerHTML = ['1a', '1b', '2a', '2b'].map(k => `<button data-gk="${k}" class="${k === this.key ? 'on' : ''}" aria-pressed="${k === this.key}">${C[k[0]].name} · ${FORM[k[1]]}</button>`).join(''); $('#g2').innerHTML = [['全部轮播', -1], ...this.L.map((a, i) => [a[0], i])].map(([s, i]) => `<button data-ga="${i}" class="${i === this.act ? 'on' : ''}" aria-pressed="${i === this.act}">${Pad.keyed(s)}</button>`).join(''); },
  tick() { this.t++; if (this.slow && this.t % 4) return; const u = this.cut; if (u) { if (++u.t >= u.dur) { this.cut = null; this.side(); if (u.k === 'awaken') u.done(); } return; } this.d.tick(); if (this.d.done && --this.wait <= 0) { if (this.act < 0) this.i = (this.i + 1) % this.L.length; this.run(); } },
  draw(c) {
    if (this.cut) { drawScene(c, this.d.g); return drawCut(c, this.d.g, this.cut); }
    const C=CFG.fighters[this.key[0]];
    c.fillStyle=INK; c.fillRect(0,0,W,H);
    c.save(); c.beginPath(); c.rect(0,0,840,H); c.clip(); c.translate(-222,0); drawScene(c,this.d.g); c.restore();
    ink(c,'inkA',420,66,Math.max(360,[...Pad.keyed(this.L[this.i][0])].length*40+160),92,INK); song(c,Pad.keyed(this.L[this.i][0]),420,65,34,{align:'center',ls:4,out:INK,lw:7});
    c.save(); c.translate(-222,0); drawPops(c,this.d.g,222); c.restore();
  }
};
/* 选人界面的两个预览 */
const Pick = {
  P: null, open() { this.P = [1, 2].map(id => ({ d: new Demo(id), id, i: 0, form: 'a' })); this.P.forEach(p => this.run(p)); },
  run(p) { const L = [[STEP('idle', 50)], MV(...COMBO[p.id + p.form]), [STEP('idle', 16)], MV('wj'), AIR(MV('aj1', 'aj2', 'aj3', 'aj4')), MV('x')]; if (p.i >= L.length) { p.i = 0; p.form = p.form === 'a' ? 'b' : 'a'; p.d.setForm(p.form); if (p.form === 'b') { p.d.play([{ m: 'roar', dur: 34 }], 82, 142); return; } } p.d.play(L[p.i++], 82, 142); },
  tick() { this.P?.forEach(p => { p.d.tick(); if (p.d.done) this.run(p); }); },
  draw() { this.P?.forEach(p => { const cv = $(`#p${p.id} canvas`), c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); c.imageSmoothingEnabled = false; if (p.id === 2) { c.save(); c.translate(cv.width, 0); c.scale(-1, 1); p.d.draw(c); c.restore(); } else p.d.draw(c); }); }
};
