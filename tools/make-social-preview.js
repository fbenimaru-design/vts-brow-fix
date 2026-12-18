#!/usr/bin/env node
"use strict";
/**
 * GitHub の Social preview（SNSで共有したときの画像・OGP）を作る。1280×640。
 * 出力：release/social-preview.png（リポジトリには入れない）
 * 絵：assets/face.webp（透かし入りの顔）に眉を重ねる。
 *   向かって右の眉：assets/brow-screen-right.webp（ツールの画面と同じ重ね方）
 *   向かって左の眉：assets/komari.png（困り眉）。もとの左の眉（brow-screen-left.webp）と同じ幅にして、同じ場所の中心に置く
 * 使い方：node tools/make-social-preview.js（Playwright の Chrome が必要）
 * できた画像は GitHub の Settings → General → Social preview に上げる。
 */
const path = require("node:path");
const fs = require("node:fs");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..");
const ART = ["face.webp", "brow-screen-right.webp"].map((f) => path.join(ROOT, "assets", f));
const KOMARI = path.join(ROOT, "assets", "komari.png");
// もとの向かって左の眉が描かれている範囲（face.webp と同じ 1205×1525 の座標。brow-screen-left.webp の不透明な部分）
const LEFT_BROW = { x: 140, y: 637, w: 335, h: 80 };
const KOMARI_SIZE = { w: 260, h: 67 };
const FACE_W = 1205, SHOW_W = 700; // 顔の絵の元の幅と、画像の中での幅
const k = SHOW_W / FACE_W, kw = LEFT_BROW.w / KOMARI_SIZE.w;
const komariBox = { w: KOMARI_SIZE.w * kw * k, h: KOMARI_SIZE.h * kw * k,
  x: (LEFT_BROW.x + LEFT_BROW.w / 2) * k - (KOMARI_SIZE.w * kw * k) / 2,
  y: (LEFT_BROW.y + LEFT_BROW.h / 2) * k - (KOMARI_SIZE.h * kw * k) / 2 };
const OUT = path.join(ROOT, "release", "social-preview.png");

const b64 = (f) => `data:image/${path.extname(f) === ".webp" ? "webp" : "png"};base64,` + fs.readFileSync(f).toString("base64");

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  body { margin: 0; }
  #c { position: relative; width: 1280px; height: 640px; overflow: hidden;
       background: linear-gradient(180deg, #fdeedd 0%, #f9d3d3 100%);
       font-family: "Hiragino Sans", "Yu Gothic UI", "Segoe UI", sans-serif; color: #22373c; }
  /* 右：顔（眉から口まで）。左端はぼかして背景になじませる */
  .face { position: absolute; right: 0; top: 0; width: 640px; height: 640px; overflow: hidden;
          -webkit-mask-image: linear-gradient(90deg, transparent 0, #000 90px); }
  .face .art { position: absolute; width: 700px; height: calc(700px * 1525 / 1205); left: 0px; top: -250px; }
  .face .art img { position: absolute; left: 0; top: 0; width: 100%; }
  .face .art img.komari { width: auto; }
  /* 左：文字 */
  .text { position: absolute; left: 80px; top: 104px; width: 600px; display: flex; flex-direction: column; }
  .for { display: inline-block; align-self: flex-start; background: #4fc0b9; color: #fff; font-weight: 800; font-size: 24px; padding: 6px 18px; border-radius: 999px; letter-spacing: .04em; }
  h1 { margin: 22px 0 6px; font-size: 70px; white-space: nowrap; font-weight: 900; letter-spacing: .02em; line-height: 1.1; }
  .en { font-size: 34px; font-weight: 700; color: #2e8fa6; letter-spacing: .02em; }
  .lead { margin-top: 28px; font-size: 30px; font-weight: 700; line-height: 1.5; }
  .lead b { background: linear-gradient(transparent 62%, #feaac3 62%); }
  .foot { position: absolute; left: 80px; bottom: 44px; display: flex; align-items: center; gap: 14px; font-size: 22px; font-weight: 700; color: #535452; }
  .foot img { width: 52px; height: 52px; border-radius: 12px; }
</style></head><body><div id="c">
  <div class="face"><div class="art">${ART.map((f) => `<img src="${b64(f)}">`).join("")}<img class="komari" src="${b64(KOMARI)}" style="left:${komariBox.x}px;top:${komariBox.y}px;width:${komariBox.w}px;height:${komariBox.h}px"></div></div>
  <div class="text">
    <span class="for">VTube Studio 用</span>
    <h1>困り眉ストッパー</h1>
    <div class="en">Komari Brow Fix</div>
    <div class="lead">笑ったときの<b>困り眉</b>を止める<br>無料のツール</div>
  </div>
  <div class="foot"><img src="${b64(path.join(ROOT, "assets", "icon.png"))}">べにまる海牛 / Benimaru Umiushi</div>
</div></body></html>`;

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 640 }, deviceScaleFactor: 1 });
    await page.setContent(html);
    await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    await page.locator("#c").screenshot({ path: OUT });
    const kb = fs.statSync(OUT).size / 1024;
    console.log(path.relative(ROOT, OUT) + "  1280×640  " + kb.toFixed(0) + " KB" + (kb >= 1024 ? "  ※1MBを超えている（GitHubの上限）" : ""));
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
