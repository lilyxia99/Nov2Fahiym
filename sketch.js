// 从第几幕开始（1 = S1，2 = S2，3 = S3，4 = S4，5 = S5）。调试某一幕时改这里
let START_SCENE = 1;

// 所有文字用的字体（Google Fonts 的 Short Stack，index.html 里已经引入）
let FONT = 'Short Stack';

let fadingBrushArr=[];

let S1 = {
  assets:{
    leaf: undefined,
    figure: undefined,
  },

  // ---- 参数 ----
  brushSize: 50,        // 擦除笔刷直径（屏幕像素）
  threshold: 0.8,       // 擦出 figure 的多少算完成
  revealFade: 1.5,      // 完成后盖子淡出、figure 整体显现的秒数
  coverRes: 1024,       // 盖子画布的分辨率（越大边缘越细腻，也越吃性能）
  endText: 'fall',      // 完成后中央出现的字
  endTextSize: 16,
  endTextColor: [255, 255, 255],
  holdSec: 2,           // fall 完全显现之后，停留几秒再开始变白
  fadeToWhiteSec: 1.5,  // 渐渐变成白色的秒数

  // ---- 运行时状态（initScene1 里设置）----
  cover: undefined,     // 盖在最上面的那层（leaf 的复制品，被擦出洞）
  prev: undefined,      // 上一帧的笔刷位置（盖子坐标），松开后为 null
  doneAt: undefined,    // 完成的时间（毫秒），没完成为 null
  gridRes: 100,         // 统计擦除比例用的小网格
  opaque: undefined,    // 网格里哪些格子在 figure 里有图像
  hit: undefined,       // 网格里哪些格子已经被擦到
  total: 0,
  count: 0,
}

let S2 = {
  bgColor: '#a8d8ff',   // 背景色
  fadeInSec: 1.5,       // 从白色渐渐显现的秒数
  assets:{
    flight: undefined,
  },
  brushSize: 100,        // 擦除笔刷直径（屏幕像素）
  maskWidth: 1280,      // 擦除遮罩的宽度（越大边缘越细腻，也越吃性能）
  threshold: 0.8,       // 擦出心形图线条的多少算完成
  revealFade: 1.5,      // 完成后剩下的线条和字淡入的秒数
  holdSec: 2,           // 字完全显现之后，停留几秒再进入 S3
  endText: 'our path crossed',   // 完成后中央出现的字
  endTextSize: 16,
  endTextColor: [255, 255, 255],

  // ---- 云 ----
  cloudCount: 8,        // 几朵云
  cloudAlpha: 1.5,        // 云整体的浓度（0-2，1 = 默认）
  cloudSpeed: 1,        // 云飘动的速度倍数
  cloudBlur: 0.5,       // 云的边缘有多虚（0.1 很实 ~ 1 很虚）

  // ---- 运行时状态（initScene2 里设置）----
  startAt: undefined,   // 进入这一幕的时间（毫秒）
  clouds: undefined,    // 所有云
  puff: undefined,      // 一个"虚边圆"的图（所有云都用它画）
  mask: undefined,      // 擦到的地方（白色笔画）
  layer: undefined,     // 遮罩 ∩ 心形图 = 已经擦出来的部分
  prev: undefined,      // 上一帧笔刷位置，松开后为 null
  dirty: false,         // 遮罩有变化，需要重新合成 layer
  doneAt: undefined,    // 完成的时间（毫秒），没完成为 null
  gridW: 192,           // 统计擦除比例用的小网格（宽；高按图片比例算）
  gridH: 0,
  opaque: undefined,    // 网格里哪些格子在心形图里有线条
  hit: undefined,       // 网格里哪些格子已经被擦到
  total: 0,
  count: 0,
}

let S3 = {
  assets:{
    desktop: undefined,
    brunch: undefined,
    everything: undefined,   // youCanSeeEverything.png
    mask: undefined,
  },

  // 三关：每一关擦出一张图，擦到 80% 后全部显现，再出一行字
  stages: [
    { key: 'brunch',     text: 'enjoyed brunch you took me' },
    // region: 'circle' = 只统计屏幕正中间一个圆（直径 = 浏览器高度）里擦出的比例
    // threshold：这一关单独的完成比例（不写就用下面 S3.threshold）
    { key: 'everything', text: 'See everything', region: 'circle' },
    { key: 'mask',       text: 'mask together', threshold: 0.6 },
  ],

  // ---- 参数 ----
  fit: 'cover',         // 'cover' = 铺满屏幕（会裁掉边缘）| 'contain' = 完整显示（可能有空白边）
  brushSize: 90,        // 擦除笔刷直径（屏幕像素）
  threshold: 0.8,       // 每一关擦出多少算完成（stages 里可以单独覆盖）
  mobileThreshold: 0.75, // 手机竖屏时，region: 'circle' 的那一关改成"整个屏幕擦到这个比例就算完成"
  needed: 0.8,          // （运行时）这一关实际要擦到的比例
  revealFade: 1.5,      // 完成后盖子淡出、图和字淡入的秒数
  holdSec: 2,           // 最后一关的字完全显现之后，停留几秒再进入 S4（从上往下渐变）
  textSize: 16,
  textColor: "#ffffff",
  shadowColor: 'rgba(0,0,0,0.55)',  // 字的阴影颜色（含透明度）
  shadowBlur: 5,        // 阴影的模糊程度（0 = 硬边）
  shadowOffset: 2,      // 阴影往右下偏移多少像素
  coverW: 1600,         // 盖子画布的宽度（越大越清晰，也越吃内存）

  // ---- 从 S2 过渡到 S3 的 Voronoi 渐变 ----
  transitionSec: 2.5,   // 过渡总时长
  voronoiCells: 40,     // Voronoi 格子数量（越多，烟雾的团块越碎）
  voronoiSoft: 0.5,     // 每一处从完整到消失要多久（0.1 比较利落 ~ 1 很缓很糊）
  smokeBlur: 10,        // 烟雾边缘的模糊程度（越大越糊，团块之间过渡越平滑）
  smokeWarp: 0.12,      // 用噪声把团块边缘扭歪的程度（0 = 圆润 ~ 0.3 很飘）

  // ---- 运行时状态 ----
  stage: 0,             // 现在是第几关（0 开始）
  cover: undefined,     // 盖在最上面的那层
  prev: undefined,
  doneAt: undefined,    // 这一关完成的时间（毫秒），没完成为 null
  gridW: 160,
  gridH: 0,
  opaque: undefined,
  hit: undefined,
  total: 0,
  count: 0,
  delayField: undefined,   // 低分辨率图：每个位置什么时候开始消失（0 = 最先，1 = 最后）
  maskImg: undefined,      // 每帧更新的透明度图
  snap: undefined,      // S2 最后一帧的截图
  snapG: undefined,
  transStart: null,     // 过渡开始的时间（毫秒），null = 没有在过渡
}

let S4 = {
  assets:{
    bg: undefined,        // PCD-BG.png
    leilei: undefined,    // Leilei.png（最上层）
    door: undefined,
    fahiym: undefined,
    light: undefined,
  },

  // 图层顺序（从上到下）：Leilei → door → fahiym → light → PCD-BG
  // 一开始只能看到 PCD-BG 和 Leilei；擦除会显示 door 和 light；
  // 擦到 threshold 之后 door/light 完全显现，fahiym 再渐渐出现，最后出字

  // ---- 参数 ----
  fit: 'cover',         // 'cover' = 铺满屏幕（会裁掉边缘）| 'contain' = 完整显示
  brushSize: 80,        // 擦除笔刷直径（屏幕像素）
  threshold: 0.8,       // door + light 擦出多少算完成
  revealFade: 1.5,      // 完成后 door 和 light 完全显现的秒数
  fahiymFade: 2,        // 然后 fahiym 渐渐出现的秒数
  lightBlend: 'lighter',      // light 的混合模式：'lighter'(相加，最强) | 'screen' | 'overlay' | 'soft-light'(最弱) | 'source-over'(普通)
  lightAlpha: 0.4,      // light 的强度（0-1）。相加模式下 1 会爆成纯白，白字会看不见；0.3~0.6 比较合适
  text: 'knowing that\nyou will be my light',   // \n = 换行
  textSize: 16,
  textColor: [255, 255, 255],
  textX: 0.5,           // 字的位置（相对屏幕宽高，0.5 = 正中）
  textY: 0.6,
  textDelay: 0.5,       // fahiym 完全出现之后，等几秒再出字
  textFade: 1.5,        // 字淡入的秒数
  holdSec: 0.5,         // 字完全显现之后，等几秒进入 S5（没有场景切换，画面保持不变，直接可以继续擦）
  maskW: 1600,          // 擦除遮罩的宽度（越大越细腻，也越吃内存）
  gridW: 160,           // 统计擦除比例用的小网格宽度

  // ---- 从 S3 过渡到 S4：从上往下渐变 ----
  transitionSec: 2.5,   // 过渡总时长
  transitionSoft: 0.35, // 渐变带的高度（相对屏幕高度，越大越柔和）

  // ---- 运行时状态 ----
  mask: undefined,      // 擦到的地方（白色笔画）
  maskFinal: undefined, // 笔画 + 完成后整体显现 = 实际用来挖 door/light 的遮罩
  lightLayer: undefined,
  doorLayer: undefined,
  prev: undefined,
  dirty: false,
  fullyRevealed: false,
  doneAt: undefined,
  gridH: 0,
  opaque: undefined,
  hit: undefined,
  total: 0,
  count: 0,
  snap: undefined,      // S3 最后一帧的截图
  snapG: undefined,
  transStart: null,
}

let S5 = {
  // S5 没有场景切换：S4 的画面保持不变，S4 的字淡出，玩家可以继续擦。
  // 擦的是 S4 的整张画面，但 figure.png 的形状（S1 里那对人）里的 S4 画面会保留下来，
  // 相当于 figure 当 image mask：底下是"只剩 figure 形状的 S4 图"，上面盖着完整的 S4 图。
  // 擦到 threshold 之后，其余部分全部消失，只剩 figure 形状里的画面，然后出字。

  // ---- 参数 ----
  brushSize: 100,        // 擦除笔刷直径（屏幕像素）
  threshold: 0.8,       // figure 以外的区域擦掉多少算完成
  s4TextFade: 0.8,      // 刚进入 S5 时，S4 的字淡出的秒数
  revealFade: 1.5,      // 完成后，剩下的部分全部消失的秒数
  under: 'color',       // 擦出来的地方显示什么：'color' = 纯色 underColor | 'leaf' = S1 的 leaf 图
  underColor: '#ffffff',
  text: 'Leilei ♥ Fahiym\n2026 Nov',
  textSize: 20,
  // 字的颜色，改这一个就行。几个备选：
  //   '#ff8fb1' 柔粉（默认） | '#ffc2d6' 浅粉 | '#ff6f9f' 玫粉 | '#ff5c8a' 亮粉 | '#f7a8c4' 偏灰的粉
  // 注意：底色是白色的话浅粉会不明显，可以改深一点，或者把 underColor 换成深色
  textColor: '#ff8368',
  textX: 0.5,
  textY: 0.3,
  textDelay: 0.3,       // 完成之后，等几秒再出字
  textFade: 1.5,        // 字淡入的秒数
  textHold: 3,          // 字完全显现之后停留几秒（填 Infinity = 一直留着）
  textFadeOut: 1.5,     // 停留结束后，字淡出的秒数
  gridW: 160,           // 统计擦除比例用的网格宽度

  // ---- 运行时状态 ----
  snap: undefined,      // S4 的画面（不含字）的截图
  figG: undefined,      // 截图 ∩ figure 形状（始终保留的部分）
  coverG: undefined,    // 截图 − 擦掉的地方
  mask: undefined,      // 擦到的地方（白色笔画，屏幕坐标）
  prev: undefined,
  dirty: false,
  fullyRevealed: false,
  enterAt: 0,
  doneAt: undefined,
  gridH: 0,
  opaque: undefined,
  hit: undefined,
  total: 0,
  count: 0,
}

let currentScene = 1;   // 当前是第几幕

async function setup(){
  canvas = createCanvas(windowWidth, windowHeight);
  try { await document.fonts.load(`16px "${FONT}"`); } catch (e) {}   // 等字体加载完，否则第一次画字会用备用字体
  let leaf = await loadImage('assets/S1/leaf.png');
  S1.assets.leaf = leaf;
  let figure = await loadImage('assets/S1/figure.png');
  S1.assets.figure = figure;
  let flight = await loadImage('assets/S2/flightHeart.png');
  S2.assets.flight = flight;
  let [desktop, brunch, everything, mask] = await Promise.all([
    loadImage('assets/S3/desktop.png'),
    loadImage('assets/S3/brunch.png'),
    loadImage('assets/S3/youCanSeeEverything.png'),
    loadImage('assets/S3/mask.png'),
  ]);
  S3.assets.desktop = desktop;
  S3.assets.brunch = brunch;
  S3.assets.everything = everything;
  S3.assets.mask = mask;
  let [bg4, leilei, door, fahiym, light] = await Promise.all([
    loadImage('assets/S4/PCD-BG.png'),
    loadImage('assets/S4/Leilei.png'),
    loadImage('assets/S4/door.png'),
    loadImage('assets/S4/fahiym.png'),
    loadImage('assets/S4/light.png'),
  ]);
  S4.assets.bg = bg4;
  S4.assets.leilei = leilei;
  S4.assets.door = door;
  S4.assets.fahiym = fahiym;
  S4.assets.light = light;
  initScene1();
  initScene2();
  initScene3();
  initScene4();
  initScene5();
  if (START_SCENE === 2) goToScene2();
  if (START_SCENE === 3) goToScene3(false);
  if (START_SCENE === 5) {                    // 直接从 S5 开始：先把 S4 当作已经完成，它会自动进入 S5
    goToScene4(false);
    S4.doneAt = millis() - 1e6;
  }
  if (START_SCENE === 4) goToScene4(false);   // 直接从 S4 开始，没有过渡   // 直接从 S3 开始，没有过渡   // 直接从 S2 开始（会设好 S2 的开始时间）
}

function windowResized(){
  resizeCanvas(windowWidth, windowHeight);
}

function draw(){
  background(255);
  textFont(FONT);
  if (currentScene === 1) scene1();
  else if (currentScene === 2) scene2();
  else if (currentScene === 3) scene3();
  else if (currentScene === 4) scene4();
  else if (currentScene === 5) scene5();
  //fill(0);
  //text(`mouseX: ${mouseX/width}, mouseY: ${mouseY/height}`, 10, 10);
}

// 进入 scene1 时初始化一次
function initScene1(){
  // 盖子 = leaf 的复制品，盖着的时候看起来就是普通的 leaf
  let R = S1.coverRes;
  S1.cover = createGraphics(R, R);
  S1.cover.pixelDensity(1);              // 否则视网膜屏上实际尺寸会翻倍
  S1.cover.image(S1.assets.leaf, 0, 0, R, R);

  // 统计比例用：figure 缩成小网格，标出"有图像"的格子
  let G = S1.gridRes;
  let small = S1.assets.figure.get();
  small.resize(G, G);
  small.loadPixels();
  S1.opaque = new Uint8Array(G * G);
  S1.hit = new Uint8Array(G * G);
  S1.total = 0;
  S1.count = 0;
  for (let i = 0; i < G * G; i++) {
    if (small.pixels[i * 4 + 3] > 10) {   // 第 4 个值是 alpha
      S1.opaque[i] = 1;
      S1.total++;
    }
  }

  S1.prev = null;
  S1.doneAt = null;
}

function scene1(){
  

  let leaf = S1.assets.leaf;
  let w = leaf.width * (height / leaf.height);   // 高度撑满，宽度等比
  let ox = (width - w) / 2;                      // 水平居中

  // 1. 擦除（完成之后不能再擦）
  if (mouseIsPressed && S1.doneAt === null) {
    eraseCover(ox, w);
  } else {
    S1.prev = null;
  }

  // 2. 判断是否完成
  if (S1.doneAt === null && S1.count / S1.total >= S1.threshold) {
    S1.doneAt = millis();
  }

  // 3. 三层从下到上：leaf → figure → 盖子
  image(leaf, ox, 0, w, height);
  image(S1.assets.figure, ox, 0, w, height);

  let coverAlpha = 1;
  if (S1.doneAt !== null) {
    // 完成后盖子慢慢淡出，figure 整体显现
    coverAlpha = 1 - constrain((millis() - S1.doneAt) / 1000 / S1.revealFade, 0, 1);
  }
  if (coverAlpha > 0) {
    drawingContext.globalAlpha = coverAlpha;
    image(S1.cover, ox, 0, w, height);
    drawingContext.globalAlpha = 1;
  }

  // 4. figure 显现的同时，中央的字一起淡入
  if (S1.doneAt !== null) {
    push();                                      // push/pop：里面的样式设置不影响别处
    noStroke();
    fill(...S1.endTextColor, 255 * (1 - coverAlpha));
    textSize(S1.endTextSize);
    textAlign(CENTER, CENTER);
    text(S1.endText, width / 2, height / 2);
    pop();
  }

  // 5. 完成后：fall 完全显现 → 停留几秒 → 渐渐变白 → 进入 S2
  if (S1.doneAt !== null) {
    let t = (millis() - S1.doneAt) / 1000;             // 完成后过了几秒
    let fadeStart = S1.revealFade + S1.holdSec;        // fall 完全显现 + 停留
    let whiteAlpha = constrain((t - fadeStart) / S1.fadeToWhiteSec, 0, 1);
    drawWhiteOverlay(whiteAlpha);
    if (whiteAlpha >= 1) goToScene2();
  }

  noStroke();
  fill(255);
  if (dist(mouseX, mouseY, width/2, height*0.7) < 50) {
  fadingBrush(mouseX, mouseY, 80, 20, fadingBrushArr, [255,255,255,255]);
  fill('red');
  if(!mouseIsPressed && S1.doneAt === null){
    textAlign(CENTER, CENTER);
    text('click and drag', mouseX, mouseY);
  }
  
}else{
  fadingBrush(mouseX, mouseY, 50, 20, fadingBrushArr, [255,255,255,255]);
}
  
  //circle(mouseX, mouseY, S1.brushSize);
}

// 切到第二幕
function goToScene2(){
  currentScene = 2;
  S2.startAt = millis();
}

// 进入 scene2 时初始化一次
function initScene2(){
  // 虚边圆：中心白色不透明，往外渐渐透明（= 模糊的圆，比 filter(BLUR) 快得多，所有浏览器都能用）
  let R = 256;
  S2.puff = createGraphics(R, R);
  S2.puff.pixelDensity(1);
  let ctx = S2.puff.drawingContext;
  let g = ctx.createRadialGradient(R / 2, R / 2, 0, R / 2, R / 2, R / 2);
  let hard = 1 - S2.cloudBlur;                     // 这个比例以内保持不透明
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(constrain(hard, 0.01, 0.99), 'rgba(255,255,255,0.8)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, R, R);

  // 每朵云 = 一堆大小不一、半透明的圆挤在一起
  // x 是屏幕宽度的比例，y 和其他尺寸是屏幕高度的比例，所以窗口缩放时云会跟着走
  S2.clouds = [];
  for (let i = 0; i < S2.cloudCount; i++) {
    let c = {
      x: random(-0.1, 1.1),
      y: random(0.05, 0.9),
      s: random(0.6, 1.5),                         // 整朵云的大小倍数
      speed: random(0.006, 0.02),                  // 每秒飘过屏幕宽度的比例
      phase: random(TWO_PI),                       // 上下飘动的起始相位
      puffs: [],
    };
    let n = floor(random(6, 12));
    for (let j = 0; j < n; j++) {
      c.puffs.push({
        dx: random(-0.4, 0.4),                     // 在云里的位置
        dy: random(-0.1, 0.1),
        r: random(0.04, 0.16),                     // 圆半径（相对屏幕高度）
        a: random(0.1, 0.3),                       // 这个圆的不透明度
      });
    }
    S2.clouds.push(c);
  }

  // 擦除遮罩和结果层：和心形图同样的宽高比
  let img = S2.assets.flight;
  let mw = S2.maskWidth;
  let mh = round(mw * img.height / img.width);
  S2.mask = createGraphics(mw, mh);
  S2.mask.pixelDensity(1);
  S2.layer = createGraphics(mw, mh);
  S2.layer.pixelDensity(1);
  S2.prev = null;
  S2.dirty = false;
  S2.doneAt = null;

  // 统计比例用：心形图缩成小网格，标出"有线条"的格子
  let gw = S2.gridW;
  let gh = round(gw * img.height / img.width);
  S2.gridH = gh;
  let small = img.get();
  small.resize(gw, gh);
  small.loadPixels();
  S2.opaque = new Uint8Array(gw * gh);
  S2.hit = new Uint8Array(gw * gh);
  S2.total = 0;
  S2.count = 0;
  for (let i = 0; i < gw * gh; i++) {
    if (small.pixels[i * 4 + 3] > 10) {   // 第 4 个值是 alpha
      S2.opaque[i] = 1;
      S2.total++;
    }
  }
}

function scene2(){
  background(S2.bgColor);

  // 1. 云（最下面一层，从一开始就能看到）
  drawClouds();

  // 2. 心形图：只在擦到的地方显示
  let img = S2.assets.flight;
  let k = min(width / img.width, height / img.height);     // 完整显示、等比缩放
  let dw = img.width * k, dh = img.height * k;
  let ox = (width - dw) / 2, oy = (height - dh) / 2;       // 居中

  if (mouseIsPressed && S2.doneAt === null) {      // 完成之后不能再擦
    eraseHeart(ox, oy, dw, dh);
  } else {
    S2.prev = null;
  }

  if (S2.doneAt === null && S2.count / S2.total >= S2.threshold) {
    S2.doneAt = millis();
  }

  if (S2.dirty) {                                          // 遮罩 ∩ 心形图
    S2.layer.clear();
    S2.layer.image(S2.mask, 0, 0);
    S2.layer.drawingContext.globalCompositeOperation = 'source-in';   // 只保留和已有内容重叠的部分
    S2.layer.image(img, 0, 0, S2.layer.width, S2.layer.height);
    S2.layer.drawingContext.globalCompositeOperation = 'source-over';
    S2.dirty = false;
  }
  image(S2.layer, ox, oy, dw, dh);

  // 完成后：剩下的线条自动淡入，中央的字也一起淡入
  if (S2.doneAt !== null) {
    let a = constrain((millis() - S2.doneAt) / 1000 / S2.revealFade, 0, 1);
    drawingContext.globalAlpha = a;
    image(img, ox, oy, dw, dh);
    drawingContext.globalAlpha = 1;

    push();
    noStroke();
    fill(...S2.endTextColor, 255 * a);
    textSize(S2.endTextSize);
    textAlign(CENTER, CENTER);
    text(S2.endText, width / 2, height / 2);
    pop();

    // 字完全显现之后停留几秒 → 用 Voronoi 渐变进入 S3
    if (millis() - S2.doneAt > (S2.revealFade + S2.holdSec) * 1000) {
      goToScene3(true);
      return;
    }
  }

  // 3. 渐隐笔刷（和 S1 一样）
  noStroke();
  fill(255);
  fadingBrush(mouseX, mouseY, S2.brushSize, 20, fadingBrushArr, [255,255,255,255]);

  // 4. 从白色渐渐显现
  let t = (millis() - S2.startAt) / 1000;
  drawWhiteOverlay(1 - constrain(t / S2.fadeInSec, 0, 1));
}

// 画所有云，并让它们飘动
function drawClouds(){
  let dt = deltaTime / 1000;
  let t = millis() / 1000;
  for (let c of S2.clouds) {
    c.x += c.speed * S2.cloudSpeed * dt;                   // 向右飘
    let margin = 0.7 * c.s * height / width;               // 完全飘出屏幕才回到左边
    if (c.x > 1 + margin) c.x = -margin;

    let cy = c.y + sin(t * 0.3 + c.phase) * 0.01;          // 轻微上下飘
    for (let p of c.puffs) {
      let r = p.r * c.s * height;
      let x = c.x * width + p.dx * c.s * height * 2;
      let y = cy * height + p.dy * c.s * height;
      drawingContext.globalAlpha = constrain(p.a * S2.cloudAlpha, 0, 1);
      image(S2.puff, x - r, y - r, r * 2, r * 2);
    }
  }
  drawingContext.globalAlpha = 1;
}

// 在遮罩上画一笔（鼠标位置 → 遮罩坐标）
function eraseHeart(ox, oy, dw, dh){
  let k = S2.mask.width / dw;                              // 屏幕像素 → 遮罩像素
  let x = (mouseX - ox) * k;
  let y = (mouseY - oy) * k;
  let p = S2.prev || { x: x, y: y };
  let d = S2.brushSize * k;

  S2.mask.stroke(255);                                     // 颜色无所谓，只要不透明
  S2.mask.strokeWeight(d);
  S2.mask.line(p.x, p.y, x, y);
  S2.mask.noStroke();
  S2.mask.fill(255);
  S2.mask.circle(x, y, d);

  // 在小网格上沿着这一笔每隔一小段标记一次
  let gk = S2.gridW / S2.mask.width;               // 遮罩坐标 → 网格坐标
  let steps = max(1, ceil(dist(p.x, p.y, x, y) / (d * 0.25)));
  for (let i = 0; i <= steps; i++) {
    markGrid2(lerp(p.x, x, i / steps) * gk, lerp(p.y, y, i / steps) * gk, d / 2 * gk);
  }

  S2.prev = { x: x, y: y };
  S2.dirty = true;
}

// 把网格里以 (cx, cy) 为圆心、半径 r 内的格子标成"已擦到"（S2 用）
function markGrid2(cx, cy, r){
  let gw = S2.gridW, gh = S2.gridH;
  for (let gy = max(0, floor(cy - r)); gy <= min(gh - 1, ceil(cy + r)); gy++) {
    for (let gx = max(0, floor(cx - r)); gx <= min(gw - 1, ceil(cx + r)); gx++) {
      let i = gy * gw + gx;
      if (!S2.opaque[i] || S2.hit[i]) continue;
      if (dist(gx + 0.5, gy + 0.5, cx, cy) <= r) {
        S2.hit[i] = 1;
        S2.count++;
      }
    }
  }
}

// ===================== 第三幕 =====================

// 进入 S3 前初始化一次
function initScene3(){
  // 盖子 = 桌面
  let d = S3.assets.desktop;
  let cw = S3.coverW;
  let ch = round(cw * d.height / d.width);
  S3.cover = createGraphics(cw, ch);
  S3.cover.pixelDensity(1);
  S3.cover.image(d, 0, 0, cw, ch);

  S3.stage = 0;
  prepareGrid3();

  // ---- 烟雾状的消失顺序（只算一次）----
  // 1) 随机撒一些种子点，每个种子点（= 一个 Voronoi 格子）有自己的"消失时间"
  // 2) 每个位置的时间 = 它所在格子的时间 + 离种子点远一点就稍晚一点（格子中心先消失）
  // 3) 用噪声把格子边界扭歪，再整体模糊，格子就变成一团一团的烟雾
  let lw = 320, lh = 180;
  let seeds = [];
  for (let i = 0; i < S3.voronoiCells; i++) {
    seeds.push({ x: random(), y: random(), t: random() });
  }
  let field = new Float32Array(lw * lh);
  for (let py = 0; py < lh; py++) {
    for (let px = 0; px < lw; px++) {
      let x = (px + 0.5) / lw, y = (py + 0.5) / lh;
      let wx = x + (noise(x * 3, y * 3) - 0.5) * S3.smokeWarp * 2;          // 噪声扭曲
      let wy = y + (noise(x * 3 + 50, y * 3 + 50) - 0.5) * S3.smokeWarp * 2;
      let best = 0, bestD = Infinity;
      for (let i = 0; i < seeds.length; i++) {
        let dx = (wx - seeds[i].x) * (lw / lh);                              // 乘宽高比，格子才不会被拉扁
        let dy = wy - seeds[i].y;
        let dd = dx * dx + dy * dy;
        if (dd < bestD) { bestD = dd; best = i; }
      }
      field[py * lw + px] = seeds[best].t * 0.75 + min(sqrt(bestD) / 0.15, 1) * 0.25;
    }
  }
  boxBlur(field, lw, lh, S3.smokeBlur);
  boxBlur(field, lw, lh, S3.smokeBlur);
  // 拉伸到 0~1
  let lo = Infinity, hi = -Infinity;
  for (let v of field) { lo = min(lo, v); hi = max(hi, v); }
  for (let i = 0; i < field.length; i++) field[i] = (field[i] - lo) / (hi - lo);
  S3.delayField = field;

  S3.maskImg = createImage(lw, lh);
  S3.maskImg.loadPixels();
  for (let i = 0; i < lw * lh; i++) {
    S3.maskImg.pixels[i * 4] = 255;
    S3.maskImg.pixels[i * 4 + 1] = 255;
    S3.maskImg.pixels[i * 4 + 2] = 255;
    S3.maskImg.pixels[i * 4 + 3] = 0;
  }
  S3.maskImg.updatePixels();
}

// 简单的方框模糊（先横后竖），直接改 f
function boxBlur(f, w, h, r){
  let tmp = new Float32Array(f.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += f[y * w + constrain(x + k, 0, w - 1)];
      tmp[y * w + x] = sum / (2 * r + 1);
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += tmp[constrain(y + k, 0, h - 1) * w + x];
      f[y * w + x] = sum / (2 * r + 1);
    }
  }
}

// S3 的图在屏幕上的位置（所有图一样大，叠在一起）
function s3Rect(){
  let d = S3.assets.desktop;
  let k = S3.fit === 'cover' ? max(width / d.width, height / d.height)
                             : min(width / d.width, height / d.height);
  let dw = d.width * k, dh = d.height * k;
  return { ox: (width - dw) / 2, oy: (height - dh) / 2, dw: dw, dh: dh };
}

// 统计擦除比例用：把当前这一关的图缩成小网格，标出"有图像"的格子
function prepareGrid3(){
  let img = S3.assets[S3.stages[S3.stage].key];
  let gw = S3.gridW;
  let gh = round(gw * img.height / img.width);
  S3.gridH = gh;
  let small = img.get();
  small.resize(gw, gh);
  small.loadPixels();
  S3.opaque = new Uint8Array(gw * gh);
  S3.hit = new Uint8Array(gw * gh);
  S3.total = 0;
  S3.count = 0;

  let stage = S3.stages[S3.stage];
  let R = s3Rect();
  let portrait = width < height;                       // 手机竖屏
  // 这一关擦到多少算完成：手机竖屏的圆形关卡 = 整个屏幕擦到 mobileThreshold
  S3.needed = (stage.region === 'circle' && portrait) ? S3.mobileThreshold : (stage.threshold ?? S3.threshold);
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      let i = gy * gw + gx;
      if (small.pixels[i * 4 + 3] <= 10) continue;       // 这一格没有图像
      let sx = R.ox + (gx + 0.5) / gw * R.dw;
      let sy = R.oy + (gy + 0.5) / gh * R.dh;
      if (sx < 0 || sx > width || sy < 0 || sy > height) continue;   // 被屏幕裁掉的部分擦不到，不算
      if (stage.region === 'circle' && !portrait) {      // 只算屏幕中间那个圆里的格子（手机竖屏不用圆，看整个屏幕）
        if (dist(sx, sy, width / 2, height / 2) > height / 2) continue;
      }
      S3.opaque[i] = 1;
      S3.total++;
    }
  }
  S3.prev = null;
  S3.doneAt = null;
}

// 进入第三幕。withTransition = true 时先截下 S2 的画面，用 Voronoi 渐变过渡
function goToScene3(withTransition){
  if (withTransition) {
    S3.snap = get();                                   // 截下现在的画面（S2 的最后一帧）
    S3.snapG = createGraphics(width, height);
    S3.transStart = millis();
  } else {
    S3.transStart = null;
  }
  currentScene = 3;
}

function scene3(){
  // 图片的位置：所有图一样大，叠在一起
  let d = S3.assets.desktop;
  let { ox, oy, dw, dh } = s3Rect();
  let stage = S3.stages[S3.stage];

  let inTransition = S3.transStart !== null;           // 还在 Voronoi 过渡中吗

  // 1. 擦除（过渡中、这一关完成之后都不能擦）
  if (mouseIsPressed && !inTransition && S3.doneAt === null) {
    eraseCover3(ox, oy, dw);
  } else {
    S3.prev = null;
  }

  // 2. 判断这一关是否完成
  if (!inTransition && S3.doneAt === null && S3.count / S3.total >= S3.needed) {
    S3.doneAt = millis();
  }

  // 3. 三层从下到上：桌面 → 这一关的图 → 盖子
  image(d, ox, oy, dw, dh);
  image(S3.assets[stage.key], ox, oy, dw, dh);

  let a = 0;                                           // 完成后的显现进度 0→1
  if (S3.doneAt !== null) {
    a = constrain((millis() - S3.doneAt) / 1000 / S3.revealFade, 0, 1);
  }
  if (a < 1) {
    drawingContext.globalAlpha = 1 - a;                // 盖子慢慢淡出
    image(S3.cover, ox, oy, dw, dh);
    drawingContext.globalAlpha = 1;
  }

  // 4. 完成后：这一关的字淡入
  if (S3.doneAt !== null) {
    push();
    noStroke();
    fill(withAlpha(S3.textColor, a));                  // 淡入。textColor 数组 [r,g,b] 或 '#ff6017' 都可以
    drawingContext.shadowColor = rgbaString(withAlpha(S3.shadowColor, a));   // 右下角的模糊阴影（跟着淡入）
    drawingContext.shadowBlur = S3.shadowBlur;
    drawingContext.shadowOffsetX = S3.shadowOffset;
    drawingContext.shadowOffsetY = S3.shadowOffset;
    textSize(S3.textSize);
    textAlign(CENTER, CENTER);
    text(stage.text, width / 2, height / 2);
    drawingContext.shadowColor = 'rgba(0,0,0,0)';      // 关掉阴影，免得影响后面画的东西
    drawingContext.shadowBlur = 0;
    drawingContext.shadowOffsetX = 0;
    drawingContext.shadowOffsetY = 0;
    pop();
  }

  // 5. 完全显现后，如果还有下一关：换一张新盖子，让用户继续擦
  if (S3.doneAt !== null && a >= 1 && S3.stage < S3.stages.length - 1) {
    nextStage3(dw);
  }

  // 最后一关完成、字完全显现并停留之后 → 从上往下渐变进入 S4
  if (S3.doneAt !== null && S3.stage === S3.stages.length - 1 &&
      millis() - S3.doneAt > (S3.revealFade + S3.holdSec) * 1000) {
    goToScene4(true);
    return;
  }

  // 6. Voronoi 过渡：S2 的截图一块一块地消失
  if (inTransition) drawVoronoiTransition();

  // 7. 渐隐笔刷
  noStroke();
  fill(255);
  fadingBrush(mouseX, mouseY, S3.brushSize, 20, fadingBrushArr, [255,255,255,255]);
}

// 新盖子 = 你现在看到的画面（桌面 + 刚显现的图 + 字），擦掉它就会露出下一关
function nextStage3(dw){
  let cv = S3.cover;
  let stage = S3.stages[S3.stage];
  cv.clear();
  cv.image(S3.assets.desktop, 0, 0, cv.width, cv.height);
  cv.image(S3.assets[stage.key], 0, 0, cv.width, cv.height);
  cv.push();
  cv.noStroke();
  cv.fill(S3.textColor);
  cv.textFont(FONT);
  let k = cv.width / dw;                               // 屏幕像素 → 盖子像素
  cv.drawingContext.shadowColor = S3.shadowColor;      // 阴影也要换算，这样和上面显示的一模一样
  cv.drawingContext.shadowBlur = S3.shadowBlur * k;
  cv.drawingContext.shadowOffsetX = S3.shadowOffset * k;
  cv.drawingContext.shadowOffsetY = S3.shadowOffset * k;
  cv.textSize(S3.textSize * k);                        // 字的大小换算到盖子的像素
  cv.textAlign(CENTER, CENTER);
  cv.text(stage.text, cv.width / 2, cv.height / 2);
  cv.pop();

  S3.stage++;
  prepareGrid3();
}

// 在盖子上擦一笔
function eraseCover3(ox, oy, dw){
  let cv = S3.cover;
  let k = cv.width / dw;                               // 屏幕像素 → 盖子像素
  let x = (mouseX - ox) * k;
  let y = (mouseY - oy) * k;
  let p = S3.prev || { x: x, y: y };
  let d = S3.brushSize * k;

  cv.erase();
  cv.stroke(0);
  cv.strokeWeight(d);
  cv.line(p.x, p.y, x, y);
  cv.noStroke();
  cv.circle(x, y, d);
  cv.noErase();

  let gk = S3.gridW / cv.width;                        // 盖子坐标 → 网格坐标
  let steps = max(1, ceil(dist(p.x, p.y, x, y) / (d * 0.25)));
  for (let i = 0; i <= steps; i++) {
    markGrid3(lerp(p.x, x, i / steps) * gk, lerp(p.y, y, i / steps) * gk, d / 2 * gk);
  }
  S3.prev = { x: x, y: y };
}

function markGrid3(cx, cy, r){
  let gw = S3.gridW, gh = S3.gridH;
  for (let gy = max(0, floor(cy - r)); gy <= min(gh - 1, ceil(cy + r)); gy++) {
    for (let gx = max(0, floor(cx - r)); gx <= min(gw - 1, ceil(cx + r)); gx++) {
      let i = gy * gw + gx;
      if (!S3.opaque[i] || S3.hit[i]) continue;
      if (dist(gx + 0.5, gy + 0.5, cx, cy) <= r) {
        S3.hit[i] = 1;
        S3.count++;
      }
    }
  }
}

// 把 S2 的截图盖在上面，像烟雾一样渐渐散开：有的地方先散，有的地方后散，先后的分布是 Voronoi 的
function drawVoronoiTransition(){
  let p = constrain((millis() - S3.transStart) / 1000 / S3.transitionSec, 0, 1);
  let soft = S3.voronoiSoft;

  // 每个位置现在消失到什么程度（0 = 还完整，1 = 完全消失）
  // 位置的 delay 越小越先消失；soft 越大，从"开始消失"到"完全消失"越慢
  let img = S3.maskImg;
  img.loadPixels();
  for (let i = 0; i < S3.delayField.length; i++) {
    let a = constrain((p * (1 + soft) - S3.delayField[i]) / soft, 0, 1);
    img.pixels[i * 4 + 3] = a * a * (3 - 2 * a) * 255;   // smoothstep，让开始和结束更柔和
  }
  img.updatePixels();

  // 截图 − 透明度图 = 还没消失的部分（低分辨率图放大时自带平滑，边缘就是虚的）
  let g = S3.snapG;
  g.clear();
  g.image(S3.snap, 0, 0, width, height);
  g.drawingContext.globalCompositeOperation = 'destination-out';
  g.image(img, 0, 0, width, height);
  g.drawingContext.globalCompositeOperation = 'source-over';
  image(g, 0, 0, width, height);

  if (p >= 1) {                                        // 过渡结束
    S3.transStart = null;
    S3.snapG.remove();
    S3.snapG = undefined;
    S3.snap = undefined;
  }
}

// ===================== 第四幕 =====================

function initScene4(){
  let A = S4.assets;
  let mw = S4.maskW;
  let mh = round(mw * A.bg.height / A.bg.width);
  for (let name of ['mask', 'maskFinal', 'lightLayer', 'doorLayer']) {
    S4[name] = createGraphics(mw, mh);
    S4[name].pixelDensity(1);
  }
  S4.prev = null;
  S4.dirty = false;
  S4.fullyRevealed = false;
  S4.doneAt = null;

  // 统计比例用：door 和 light 合在一起，标出"有图像"的格子
  let gw = S4.gridW;
  let gh = round(gw * A.bg.height / A.bg.width);
  S4.gridH = gh;
  S4.opaque = new Uint8Array(gw * gh);
  S4.hit = new Uint8Array(gw * gh);
  S4.total = 0;
  S4.count = 0;
  for (let img of [A.door, A.light]) {
    let small = img.get();
    small.resize(gw, gh);
    small.loadPixels();
    for (let i = 0; i < gw * gh; i++) {
      if (small.pixels[i * 4 + 3] > 10) S4.opaque[i] = 1;
    }
  }
  for (let i = 0; i < gw * gh; i++) if (S4.opaque[i]) S4.total++;
}

// S4 的图在屏幕上的位置（所有图一样大，叠在一起）
function s4Rect(){
  let bg = S4.assets.bg;
  let k = S4.fit === 'cover' ? max(width / bg.width, height / bg.height)
                             : min(width / bg.width, height / bg.height);
  let dw = bg.width * k, dh = bg.height * k;
  return { ox: (width - dw) / 2, oy: (height - dh) / 2, dw: dw, dh: dh };
}

// 进入第四幕。withTransition = true 时先截下 S3 的画面，从上往下渐变过渡
function goToScene4(withTransition){
  if (withTransition) {
    S4.snap = get();
    S4.snapG = createGraphics(width, height);
    S4.transStart = millis();
  } else {
    S4.transStart = null;
  }
  currentScene = 4;
}

function scene4(){
  let A = S4.assets;
  let { ox, oy, dw, dh } = s4Rect();
  let inTransition = S4.transStart !== null;

  // 1. 擦除（过渡中、完成之后都不能擦）
  if (mouseIsPressed && !inTransition && S4.doneAt === null) {
    eraseMask4(ox, oy, dw);
  } else {
    S4.prev = null;
  }

  // 2. 判断是否完成
  if (!inTransition && S4.doneAt === null && S4.count / S4.total >= S4.threshold) {
    S4.doneAt = millis();
  }

  // 3. 完成之后的时间线：door/light 完全显现 → fahiym 渐渐出现 → 出字
  let t = S4.doneAt !== null ? (millis() - S4.doneAt) / 1000 : 0;
  let revealA = S4.doneAt !== null ? constrain(t / S4.revealFade, 0, 1) : 0;
  let fahiymA = S4.doneAt !== null ? constrain((t - S4.revealFade) / S4.fahiymFade, 0, 1) : 0;
  let textT = t - S4.revealFade - S4.fahiymFade - S4.textDelay;
  let textA = S4.doneAt !== null ? constrain(textT / S4.textFade, 0, 1) : 0;

  // 4. 有新笔画，或者正在整体显现时，重新合成 door / light
  if (S4.dirty || (S4.doneAt !== null && !S4.fullyRevealed)) {
    composeLayers4(revealA);
    if (revealA >= 1) S4.fullyRevealed = true;
  }

  // 5. 从下到上：PCD-BG → light（混合模式）→ fahiym → door → Leilei
  image(A.bg, ox, oy, dw, dh);

  drawingContext.globalCompositeOperation = S4.lightBlend;
  drawingContext.globalAlpha = S4.lightAlpha;
  image(S4.lightLayer, ox, oy, dw, dh);
  drawingContext.globalAlpha = 1;
  drawingContext.globalCompositeOperation = 'source-over';

  if (fahiymA > 0) {
    drawingContext.globalAlpha = fahiymA;
    image(A.fahiym, ox, oy, dw, dh);
    drawingContext.globalAlpha = 1;
  }

  image(S4.doorLayer, ox, oy, dw, dh);
  image(A.leilei, ox, oy, dw, dh);

  // 字完全显现并停留之后 → 进入 S5。先截下不含字的画面（字在 S5 里单独画，因为它要淡出）
  if (!inTransition && S4.doneAt !== null && textT > S4.textFade + S4.holdSec) {
    goToScene5();
    return;
  }

  // 6. 字
  drawText4(textA);

  // 7. 从上往下的渐变过渡
  if (inTransition) drawTopDownTransition();

  // 8. 渐隐笔刷
  noStroke();
  fill(255);
  fadingBrush(mouseX, mouseY, S4.brushSize, 20, fadingBrushArr, [255,255,255,255]);
}

// 颜色（数组 [r,g,b(,a)] 或 '#rrggbb' / 'rgba(...)' 字符串）+ 淡入进度 a(0-1) → p5 颜色
function withAlpha(col, a){
  let c = color(col);
  c.setAlpha(alpha(c) * a);
  return c;
}

// p5 颜色 → canvas 用的 'rgba(r,g,b,a)' 字符串（给 shadowColor 用）
function rgbaString(c){
  return `rgba(${red(c)},${green(c)},${blue(c)},${alpha(c) / 255})`;
}

// S4 的字（S5 里也要用，所以单独写成函数）
function drawText4(alpha){
  if (alpha <= 0) return;
  push();
  noStroke();
  fill(withAlpha(S4.textColor, alpha));                // 淡入淡出。数组 [r,g,b] 或 '#ffffff' 都可以
  textSize(S4.textSize);
  textAlign(CENTER, CENTER);
  text(S4.text, S4.textX * width, S4.textY * height);
  pop();
}

// door / light = 遮罩 ∩ 图片。完成后遮罩逐渐被白色填满（= 整张图淡入，而且不会和已经擦出的部分叠两次）
function composeLayers4(revealA){
  let A = S4.assets;
  let f = S4.maskFinal;
  f.clear();
  f.image(S4.mask, 0, 0);
  if (revealA > 0) {
    f.noStroke();
    f.fill(255, 255 * revealA);
    f.rect(0, 0, f.width, f.height);
  }
  for (let [layer, img] of [[S4.lightLayer, A.light], [S4.doorLayer, A.door]]) {
    layer.clear();
    layer.image(f, 0, 0);
    layer.drawingContext.globalCompositeOperation = 'source-in';   // 只保留和遮罩重叠的部分
    layer.image(img, 0, 0, layer.width, layer.height);
    layer.drawingContext.globalCompositeOperation = 'source-over';
  }
  S4.dirty = false;
}

// 在遮罩上画一笔
function eraseMask4(ox, oy, dw){
  let m = S4.mask;
  let k = m.width / dw;
  let x = (mouseX - ox) * k;
  let y = (mouseY - oy) * k;
  let p = S4.prev || { x: x, y: y };
  let d = S4.brushSize * k;

  m.stroke(255);
  m.strokeWeight(d);
  m.line(p.x, p.y, x, y);
  m.noStroke();
  m.fill(255);
  m.circle(x, y, d);

  let gk = S4.gridW / m.width;
  let steps = max(1, ceil(dist(p.x, p.y, x, y) / (d * 0.25)));
  for (let i = 0; i <= steps; i++) {
    markGrid4(lerp(p.x, x, i / steps) * gk, lerp(p.y, y, i / steps) * gk, d / 2 * gk);
  }
  S4.prev = { x: x, y: y };
  S4.dirty = true;
}

function markGrid4(cx, cy, r){
  let gw = S4.gridW, gh = S4.gridH;
  for (let gy = max(0, floor(cy - r)); gy <= min(gh - 1, ceil(cy + r)); gy++) {
    for (let gx = max(0, floor(cx - r)); gx <= min(gw - 1, ceil(cx + r)); gx++) {
      let i = gy * gw + gx;
      if (!S4.opaque[i] || S4.hit[i]) continue;
      if (dist(gx + 0.5, gy + 0.5, cx, cy) <= r) {
        S4.hit[i] = 1;
        S4.count++;
      }
    }
  }
}

// 把 S3 的截图盖在上面，用一条从上往下移动的柔和渐变带把它擦掉，露出下面的 S4
function drawTopDownTransition(){
  let p = constrain((millis() - S4.transStart) / 1000 / S4.transitionSec, 0, 1);
  let soft = S4.transitionSoft * height;
  let e = -soft + p * (height + soft);                 // 渐变带的上沿：它上面已经擦掉，下面还在

  let g = S4.snapG;
  g.clear();
  g.image(S4.snap, 0, 0, width, height);
  let ctx = g.drawingContext;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  let grad = ctx.createLinearGradient(0, e, 0, e + soft);   // 带之外颜色自动延伸：上面全擦掉，下面全保留
  grad.addColorStop(0,    'rgba(0,0,0,1)');
  grad.addColorStop(0.25, 'rgba(0,0,0,0.85)');
  grad.addColorStop(0.5,  'rgba(0,0,0,0.5)');
  grad.addColorStop(0.75, 'rgba(0,0,0,0.15)');
  grad.addColorStop(1,    'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
  image(g, 0, 0, width, height);

  if (p >= 1) {
    S4.transStart = null;
    S4.snapG.remove();
    S4.snapG = undefined;
    S4.snap = undefined;
  }
}

// ===================== 第五幕 =====================

function initScene5(){
  S5.prev = null;
  S5.dirty = false;
  S5.fullyRevealed = false;
  S5.doneAt = null;
}

// 进入 S5：把 S4 当前的画面（不含字）截下来，没有任何过渡
function goToScene5(){
  let { ox, w } = s5FigureRect();
  S5.snap = get();

  // 遮罩：屏幕大小，只存笔画
  S5.mask = createGraphics(width, height);
  S5.mask.pixelDensity(1);
  S5.prev = null;
  S5.fullyRevealed = false;
  S5.doneAt = null;

  // 始终保留的部分 = S4 截图 ∩ figure 形状（image mask）
  S5.figG = createGraphics(width, height);
  S5.figG.image(S5.snap, 0, 0, width, height);
  S5.figG.drawingContext.globalCompositeOperation = 'destination-in';
  S5.figG.image(S1.assets.figure, ox, 0, w, height);
  S5.figG.drawingContext.globalCompositeOperation = 'source-over';

  S5.coverG = createGraphics(width, height);

  // 统计用网格：figure 以外的格子才算数
  let G = S5.gridW;
  S5.gridH = round(G * height / width);
  let small = S1.assets.figure.get();
  small.resize(256, 256);
  small.loadPixels();
  S5.opaque = new Uint8Array(G * S5.gridH);
  S5.hit = new Uint8Array(G * S5.gridH);
  S5.total = 0;
  S5.count = 0;
  for (let gy = 0; gy < S5.gridH; gy++) {
    for (let gx = 0; gx < G; gx++) {
      let sx = (gx + 0.5) / G * width;
      let sy = (gy + 0.5) / S5.gridH * height;
      let fx = floor((sx - ox) / w * 256);
      let fy = floor(sy / height * 256);
      let inside = fx >= 0 && fx < 256 && fy >= 0 && fy < 256 && small.pixels[(fy * 256 + fx) * 4 + 3] > 10;
      if (!inside) {
        S5.opaque[gy * G + gx] = 1;
        S5.total++;
      }
    }
  }

  S5.enterAt = millis();
  S5.dirty = true;
  currentScene = 5;
}

// figure 在屏幕上的位置：和 S1 一样，高度撑满、水平居中
function s5FigureRect(){
  let f = S1.assets.figure;
  let w = f.width * (height / f.height);
  return { ox: (width - w) / 2, w: w };
}

function scene5(){
  // 1. 擦除（完成之后不能再擦）
  if (mouseIsPressed && S5.doneAt === null) {
    eraseHole5();
  } else {
    S5.prev = null;
  }

  // 2. 判断是否完成
  if (S5.doneAt === null && S5.count / S5.total >= S5.threshold) {
    S5.doneAt = millis();
  }

  // 3. 时间线：S4 的字淡出；完成后其余部分全部消失 → 出 S5 的字
  let s4TextA = 1 - constrain((millis() - S5.enterAt) / 1000 / S5.s4TextFade, 0, 1);
  let t = S5.doneAt !== null ? (millis() - S5.doneAt) / 1000 : 0;
  let revealA = S5.doneAt !== null ? constrain(t / S5.revealFade, 0, 1) : 0;
  let tText = t - S5.revealFade - S5.textDelay;       // 字出现之后过了几秒
  let textA = S5.doneAt !== null ? constrain(tText / S5.textFade, 0, 1) : 0;
  textA *= 1 - constrain((tText - S5.textFade - S5.textHold) / S5.textFadeOut, 0, 1);   // 停留结束后淡出

  // 4. 有新笔画，或者正在整体消失时，重新合成"盖子"
  if (S5.dirty || (S5.doneAt !== null && !S5.fullyRevealed)) {
    composeCover5(revealA);
    if (revealA >= 1) S5.fullyRevealed = true;
  }

  // 5. 底色（/ leaf）→ 盖子（S4 图 − 擦掉的）→ figure 形状里的 S4 图（始终保留）
  background(S5.underColor);
  if (S5.under === 'leaf') {
    let { ox, w } = s5FigureRect();
    let lw = S1.assets.leaf.width * (height / S1.assets.leaf.height);
    image(S1.assets.leaf, (width - lw) / 2, 0, lw, height);
  }
  image(S5.coverG, 0, 0, width, height);
  image(S5.figG, 0, 0, width, height);

  // 6. S4 的字淡出，S5 的字淡入
  drawText4(s4TextA);
  if (textA > 0) {
    push();
    noStroke();
    fill(withAlpha(S5.textColor, textA));
    textSize(S5.textSize);
    textAlign(CENTER, CENTER);
    // 一行一行单独画：带 emoji 的多行文字在 p5 里对齐会错位
    let lines = S5.text.split('\n');
    let lh = S5.textSize * 1.4;
    for (let i = 0; i < lines.length; i++) {
      text(lines[i], S5.textX * width, S5.textY * height + (i - (lines.length - 1) / 2) * lh);
    }
    pop();
  }

  // 7. 渐隐笔刷
  noStroke();
  fill(255);
  fadingBrush(mouseX, mouseY, S5.brushSize, 20, fadingBrushArr, [255,255,255,255]);
}

// 盖子 = S4 截图 − 擦掉的地方（完成后逐渐把整张都擦掉）
function composeCover5(revealA){
  let c = S5.coverG;
  c.clear();
  c.image(S5.snap, 0, 0, width, height);
  c.drawingContext.globalCompositeOperation = 'destination-out';
  c.image(S5.mask, 0, 0, width, height);
  if (revealA > 0) {
    c.noStroke();
    c.fill(255, 255 * revealA);
    c.rect(0, 0, width, height);
  }
  c.drawingContext.globalCompositeOperation = 'source-over';
  S5.dirty = false;
}

// 在遮罩上画一笔（屏幕坐标）
function eraseHole5(){
  let m = S5.mask;
  let p = S5.prev || { x: mouseX, y: mouseY };
  let d = S5.brushSize;

  m.stroke(255);
  m.strokeWeight(d);
  m.line(p.x, p.y, mouseX, mouseY);
  m.noStroke();
  m.fill(255);
  m.circle(mouseX, mouseY, d);

  let gk = S5.gridW / width;
  let steps = max(1, ceil(dist(p.x, p.y, mouseX, mouseY) / (d * 0.25)));
  for (let i = 0; i <= steps; i++) {
    markGrid5(lerp(p.x, mouseX, i / steps) * gk, lerp(p.y, mouseY, i / steps) * gk, d / 2 * gk);
  }
  S5.prev = { x: mouseX, y: mouseY };
  S5.dirty = true;
}

function markGrid5(cx, cy, r){
  let G = S5.gridW;
  for (let gy = max(0, floor(cy - r)); gy <= min(S5.gridH - 1, ceil(cy + r)); gy++) {
    for (let gx = max(0, floor(cx - r)); gx <= min(G - 1, ceil(cx + r)); gx++) {
      let i = gy * G + gx;
      if (!S5.opaque[i] || S5.hit[i]) continue;
      if (dist(gx + 0.5, gy + 0.5, cx, cy) <= r) {
        S5.hit[i] = 1;
        S5.count++;
      }
    }
  }
}

// 盖一层白色，alpha 0-1
function drawWhiteOverlay(alpha){
  if (alpha <= 0) return;
  push();
  noStroke();
  fill(255, 255 * alpha);
  rect(0, 0, width, height);
  pop();
}

// 在盖子上擦一笔（鼠标位置 → 盖子坐标），同时记录擦过的格子
function eraseCover(ox, w){
  let k = S1.cover.width / w;                    // 屏幕像素 → 盖子像素
  let x = (mouseX - ox) * k;
  let y = mouseY * k;
  let p = S1.prev || { x: x, y: y };             // 第一笔没有上一个点，用自己
  let d = S1.brushSize * k;                      // 笔刷直径（盖子像素）

  S1.cover.erase();                              // 之后画的东西都变成橡皮
  S1.cover.stroke(0);
  S1.cover.strokeWeight(d);
  S1.cover.line(p.x, p.y, x, y);                 // 画线，快速拖动也连续
  S1.cover.noStroke();
  S1.cover.circle(x, y, d);                      // 补一个圆，单击也能擦出一个点
  S1.cover.noErase();                            // 恢复正常画画

  // 在小网格上沿着这一笔每隔一小段标记一次
  let G = S1.gridRes;
  let gk = G / S1.cover.width;                   // 盖子坐标 → 网格坐标
  let steps = max(1, ceil(dist(p.x, p.y, x, y) / (d * 0.25)));
  for (let i = 0; i <= steps; i++) {
    markGrid(lerp(p.x, x, i / steps) * gk, lerp(p.y, y, i / steps) * gk, d / 2 * gk);
  }

  S1.prev = { x: x, y: y };
}

// 把网格里以 (cx, cy) 为圆心、半径 r 内的格子标成"已擦到"
function markGrid(cx, cy, r){
  let G = S1.gridRes;
  for (let gy = max(0, floor(cy - r)); gy <= min(G - 1, ceil(cy + r)); gy++) {
    for (let gx = max(0, floor(cx - r)); gx <= min(G - 1, ceil(cx + r)); gx++) {
      let i = gy * G + gx;
      if (!S1.opaque[i] || S1.hit[i]) continue;  // 没图像的格子、已经擦过的格子不用管
      if (dist(gx + 0.5, gy + 0.5, cx, cy) <= r) {
        S1.hit[i] = 1;
        S1.count++;
      }
    }
  }
}


