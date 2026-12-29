'use strict';
/* 动作图集每页 4 × 4，所有格子共享脚底锚点。镜像在最终绘制时处理。 */
const SPRITES = {
  '1a': '1a_五条悟_眼罩',
  '1b': '1b_五条悟_六眼全开',
  '2a': '2a_宿傩_惠皮',
  '2b': '2b_宿傩_四臂真身'
};
const CELL = 144, FOOT_X = 72, FOOT_Y = 124;
const fighterImages = {};
for (const [key, dir] of Object.entries(SPRITES)) {
  for (const [i, sheet] of ['主动作', '衔接动作'].entries())
    fighterImages[key + i] = '像素人物素材图/' + dir + '/' + sheet + '.png';
}
// 六眼的高光跟随每张施术原画的眼角。坐标相对于单格左上角。
const EYES = { 0:[73,33], 4:[78,43], 8:[73,31], 9:[61,32], 10:[76,48], 11:[67,29] };
function drawCell(c, key, frame, x, y) {
  const page = IMG[key + (frame >> 4)];
  const left = Math.round(x) - FOOT_X, top = Math.round(y) - FOOT_Y;
  c.drawImage(page, (frame & 3) * CELL, ((frame >> 2) & 3) * CELL, CELL, CELL,
    left, top, CELL, CELL);
  if (key==='1b' && EYES[frame]) {
    const [u,v] = EYES[frame];
    c.fillStyle='#2a467f'; c.fillRect(left+u-1,top+v-1,3,1);
    c.fillStyle='#00bfff'; c.fillRect(left+u-1,top+v,3,1);
    c.fillStyle='#dbffff'; c.fillRect(left+u,top+v,1,1);
  }
}
const SHADOW = mkCv(230, 200); // 描边时临时用的画布
class Doll {
  constructor(id) {
    this.id = String(id);
    [this.cv, this.c] = mkCv(230, 200);
    this.setForm('a');
    this.X = 0; this.Y = GY / PX; this.dir = 1;
  }
  setForm(form) {
    this.key = this.id + form;
    this.frame = 0; this.dx = this.dy = 0;
    this.cache = '';
  }
  pose(f) {
    this.key = f.id + f.form;
    this.X = f.x / PX; this.Y = (GY + f.y) / PX;
    this.dir = f.dir;
    [this.frame, this.dx, this.dy] = fighterPose(f);
  }
  render(flat = 0, rim = 0) {
    const stamp = [this.key, this.frame, this.dx, this.dy, flat, rim].join('/');
    if (stamp === this.cache) return this.cv;
    this.cache = stamp;
    const c = this.c, x = 115 + this.dx, y = 150 + this.dy;
    c.clearRect(0, 0, this.cv.width, this.cv.height);
    c.imageSmoothingEnabled = false;
    const ring = [[1,0],[-1,0],[0,1],[0,-1]];
    if (flat) { // 整个人涂成一色，外面再留一圈边
      drawCell(c, this.key, this.frame, x, y); this.tint(flat); if (!rim) return this.cv;
      const [v, q] = SHADOW; q.clearRect(0, 0, v.width, v.height); for (const [a,b] of ring) drawCell(q, this.key, this.frame, x+a, y+b); this.tint(rim, q);
      c.globalCompositeOperation = 'destination-over'; c.drawImage(v, 0, 0); c.globalCompositeOperation = 'source-over'; return this.cv;
    }
    if (rim) { for (const [u,v] of ring) drawCell(c, this.key, this.frame, x+u, y+v); this.tint(rim); }
    drawCell(c, this.key, this.frame, x, y);
    return this.cv;
  }
  tint(color, c = this.c) {
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = color; c.fillRect(0, 0, this.cv.width, this.cv.height);
    c.globalCompositeOperation = 'source-over';
  }
}
