// =====================================================================
//  全局设置
// =====================================================================

const BG_COLOR = '#ffffff';   // 画布底色
const LOOP = true;            // 最后一幕之后是否回到第一幕
const START_AT = 0;           // 从第几幕开始（0 = 第一幕），调试时方便
const DEBUG = false;          // true = 左下角显示调试信息

// 幕的顺序：这里放每一幕的 function 名字
const SCENES = [scene1];

// 所有要用的图片：名字 → 路径。之后在代码里用 img.名字
const IMAGE_PATHS = {
  leaf:   'assets/S1/leaf.png',
  figure: 'assets/S1/figure.png',
};


// =====================================================================
//  Scene 1：擦除显现 figure → 出字 "fall" → 点击进入下一幕
// =====================================================================

const S1 = {
  fadeIn: 0,                 // 进入时从黑色淡入的秒数（0 = 直接出现）
  fadeOut: 1.5,              // 点击后淡出到黑色的秒数

  cursorSize: 24,            // 鼠标圆的直径
  brushSize: 90,             // 按下时圆的直径 = 擦除笔刷大小
  cursorColor: [255, 255, 255],

  trailFade: 0.6,            // 拖拽轨迹几秒消失
  trailAlpha: 40,            // 轨迹不透明度 0-255

  threshold: 0.8,            // 擦出 figure 的多少算完成
  revealFade: 1.5,           // 完成后 figure 整体显现的秒数

  text: 'fall',
  textDelay: 1.0,            // 完成后几秒出字
  textFade: 1.5,             // 字淡入秒数
  textSize: 16,
  textColor: [255, 255, 255],
  textFont: 'Georgia, serif',
  textX: 0.5,                // 字的位置（相对屏幕，0.5 = 中间）
  textY: 0.5,
};

let s1;   // 这一幕运行时的状态，每次进入这一幕都会重置

function scene1() {
  // 第一帧：初始化
  if (sceneFrame === 0) {
    s1 = {
      eraser: new Eraser(img.figure),
      doneAt: null,          // 完成的时间（秒）
    };
  }

  const L = layout(img.leaf);          // 图片在屏幕上的位置和大小

  // 1. 背景
  drawImage(img.leaf, L);

  // 2. 擦除（完成之后就不能再擦）
  if (mouseIsPressed && s1.doneAt === null) {
    s1.eraser.brush(mouseX, mouseY, S1.brushSize, L);
  } else {
    s1.eraser.lift();
  }
  s1.eraser.draw(L);

  // 3. 判断是否完成
  if (s1.doneAt === null && s1.eraser.progress() >= S1.threshold) {
    s1.doneAt = sceneTime();
  }

  // 4. 完成之后：figure 显现 → 出字 → 点击进入下一幕
  if (s1.doneAt !== null) {
    const t = sceneTime() - s1.doneAt;           // 完成后过了几秒
    drawImage(img.figure, L, fadeAlpha(t, S1.revealFade));

    const tText = t - S1.textDelay;             // 字出现后过了几秒
    if (tText >= 0) {
      drawText(S1.text, S1.textX * width, S1.textY * height,
               S1.textSize, S1.textColor, S1.textFont, fadeAlpha(tText, S1.textFade));
      if (clicked) nextScene(S1.fadeOut);
    }
  }

  // 5. 轨迹、淡入、鼠标圆（越后面画的越在上层）
  drawTrail(S1.brushSize, S1.cursorColor, S1.trailAlpha, S1.trailFade);
  drawFadeIn(S1.fadeIn);
  drawCursor(S1.cursorSize, S1.brushSize, S1.cursorColor);

  if (DEBUG) debugText(`S1  erased ${(s1.eraser.progress() * 100).toFixed(1)}%`);
}


// =====================================================================
//  主程序：调用当前幕 + 处理幕之间的切换
// =====================================================================

const img = {};
let current = START_AT;       // 当前是第几幕
let sceneFrame = 0;           // 进入这一幕后第几帧（0 = 第一帧，用来初始化）
let sceneStartMs = 0;
let clicked = false;          // 这一帧有没有点击

let transition = null;        // 正在切换时：{ start, duration }

function preload() {
  for (const name in IMAGE_PATHS) img[name] = loadImage(IMAGE_PATHS[name]);
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  noCursor();                 // 隐藏系统鼠标（某一幕想显示的话在那一幕里调用 cursor()）
  sceneStartMs = millis();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function draw() {
  background(BG_COLOR);

  SCENES[current]();          // 画当前幕
  sceneFrame++;

  drawTransition();           // 切换中的黑场

  clicked = false;
}

function mousePressed() {
  clicked = true;
}

// 进入这一幕后过了几秒
function sceneTime() {
  return (millis() - sceneStartMs) / 1000;
}

// 在 scene 里调用：淡出到黑色后进入下一幕
function nextScene(fadeOutSec = 1.5) {
  if (transition) return;
  transition = { start: millis(), duration: fadeOutSec };
}

function drawTransition() {
  if (!transition) return;
  const t = (millis() - transition.start) / 1000;
  const a = transition.duration > 0 ? t / transition.duration : 1;
  drawOverlay(a);
  if (a >= 1) {
    transition = null;
    current++;
    if (current >= SCENES.length) current = LOOP ? 0 : SCENES.length - 1;
    sceneFrame = 0;
    sceneStartMs = millis();
    trailPoints = [];
  }
}


// =====================================================================
//  工具函数：在任何 scene 里都可以直接调用
// =====================================================================

// 图片居中、完整显示在屏幕里（fit = 'cover' 则铺满屏幕）
function layout(pic, fit = 'contain', scale = 1) {
  const k = (fit === 'cover' ? max(width / pic.width, height / pic.height)
                             : min(width / pic.width, height / pic.height)) * scale;
  const w = pic.width * k, h = pic.height * k;
  return { x: (width - w) / 2, y: (height - h) / 2, w, h, s: k };
}

// 按 layout 画图片，alpha 0-1
function drawImage(pic, L, alpha = 1) {
  if (alpha <= 0) return;
  drawingContext.globalAlpha = constrain(alpha, 0, 1);
  image(pic, L.x, L.y, L.w, L.h);
  drawingContext.globalAlpha = 1;
}

// 画一行字，alpha 0-1
function drawText(str, x, y, size, color, font, alpha = 1) {
  noStroke();
  fill(...color, alpha * 255);
  textFont(font);
  textSize(size);
  textAlign(CENTER, CENTER);
  text(str, x, y);
}

// t 秒时的淡入进度 0→1
function fadeAlpha(t, sec) {
  if (t < 0) return 0;
  return sec > 0 ? constrain(t / sec, 0, 1) : 1;
}

// 黑色遮罩，alpha 0-1
function drawOverlay(alpha, color = [0, 0, 0]) {
  if (alpha <= 0) return;
  noStroke();
  fill(...color, constrain(alpha, 0, 1) * 255);
  rect(0, 0, width, height);
}

// 进入一幕时从黑色淡入
function drawFadeIn(sec) {
  drawOverlay(1 - fadeAlpha(sceneTime(), sec));
}

// 跟随鼠标的圆，按下时变大
function drawCursor(size, pressedSize, color = [255, 255, 255], alpha = 220, weight = 1.5) {
  noFill();
  stroke(...color, alpha);
  strokeWeight(weight);
  circle(mouseX, mouseY, mouseIsPressed ? pressedSize : size);
}

// 按住拖拽时的渐隐轨迹
let trailPoints = [];
let trailLast = null;
function drawTrail(size, color, alpha, fadeSec) {
  const now = millis();
  if (mouseIsPressed) {
    const step = max(1, size * 0.12);
    if (!trailLast) {
      trailLast = { x: mouseX, y: mouseY };
      trailPoints.push({ x: mouseX, y: mouseY, t: now });
    }
    // 两帧之间补点，快速拖动时轨迹也连续
    const d = dist(trailLast.x, trailLast.y, mouseX, mouseY);
    for (let i = 1; i <= floor(d / step); i++) {
      const p = { x: lerp(trailLast.x, mouseX, (i * step) / d), y: lerp(trailLast.y, mouseY, (i * step) / d), t: now };
      trailPoints.push(p);
      trailLast = p;
    }
  } else {
    trailLast = null;
  }
  trailPoints = trailPoints.filter(p => now - p.t < fadeSec * 1000);
  noStroke();
  for (const p of trailPoints) {
    fill(...color, alpha * (1 - (now - p.t) / (fadeSec * 1000)));
    circle(p.x, p.y, size);
  }
}

function debugText(str) {
  noStroke(); fill(127); textSize(12); textFont('monospace'); textAlign(LEFT, BOTTOM);
  text(str, 10, height - 10);
}

// 擦除器：擦到哪里就显示 figure 的哪里
//   new Eraser(图片)        创建
//   .brush(x, y, 直径, L)   在屏幕坐标 x,y 擦一笔
//   .lift()                 松开（下一笔不会和上一笔连起来）
//   .draw(L)                画出已擦出的部分
//   .progress()             已擦出比例 0-1（只算图片里不透明的部分）
class Eraser {
  constructor(figure, resolution = 1024) {
    this.fig = figure;
    this.R = resolution;
    this.mask = createGraphics(this.R, this.R);
    this.mask.pixelDensity(1);
    this.result = createGraphics(this.R, this.R);
    this.result.pixelDensity(1);
    this.dirty = false;
    this.prev = null;

    // 低分辨率网格，用来统计擦除比例
    this.G = 200;
    const small = figure.get();
    small.resize(this.G, this.G);
    small.loadPixels();
    this.opaque = new Uint8Array(this.G * this.G);
    this.hit = new Uint8Array(this.G * this.G);
    this.total = 0;
    this.count = 0;
    for (let i = 0; i < this.G * this.G; i++) {
      if (small.pixels[i * 4 + 3] > 10) { this.opaque[i] = 1; this.total++; }
    }
  }

  progress() { return this.total ? this.count / this.total : 1; }

  lift() { this.prev = null; }

  brush(sx, sy, diameter, L) {
    const p = { x: (sx - L.x) / L.s, y: (sy - L.y) / L.s };   // 屏幕 → 图片坐标
    const a = this.prev || p;
    const r = diameter / 2 / L.s;
    this.prev = p;

    const k = this.R / this.fig.width;
    this.mask.stroke(255); this.mask.strokeWeight(2 * r * k); this.mask.strokeCap(ROUND);
    this.mask.line(a.x * k, a.y * k, p.x * k, p.y * k);
    this.mask.noStroke(); this.mask.fill(255);
    this.mask.circle(p.x * k, p.y * k, 2 * r * k);
    this.dirty = true;

    const gk = this.G / this.fig.width;
    const steps = max(1, ceil(dist(a.x, a.y, p.x, p.y) / max(r * 0.5, 1)));
    for (let i = 0; i <= steps; i++) {
      this._stamp(lerp(a.x, p.x, i / steps) * gk, lerp(a.y, p.y, i / steps) * gk, r * gk);
    }
  }

  _stamp(cx, cy, r) {
    const G = this.G, r2 = r * r;
    for (let y = max(0, floor(cy - r)); y <= min(G - 1, ceil(cy + r)); y++) {
      for (let x = max(0, floor(cx - r)); x <= min(G - 1, ceil(cx + r)); x++) {
        const i = y * G + x;
        if (!this.opaque[i] || this.hit[i]) continue;
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
        if (dx * dx + dy * dy <= r2) { this.hit[i] = 1; this.count++; }
      }
    }
  }

  draw(L) {
    if (this.dirty) {   // 遮罩 ∩ figure
      const ctx = this.result.drawingContext;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'copy';
      ctx.drawImage(this.mask.elt, 0, 0, this.R, this.R);
      ctx.globalCompositeOperation = 'source-in';
      ctx.drawImage(this.fig.canvas, 0, 0, this.R, this.R);
      ctx.restore();
      this.dirty = false;
    }
    image(this.result, L.x, L.y, L.w, L.h);
  }
}
