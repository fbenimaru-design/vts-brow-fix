#!/usr/bin/env node
"use strict";
/**
 * 使い方説明書（README）の画像を作る。出力は docs/images/。
 *  - ツールの画面：モックVTSにつないだ brow-fix.html を Chrome で撮る（日本語の画面）
 *  - VTSやブラウザの画面：docs/images/src/ の録画（OBS）やスクリーンショットから ffmpeg で切り出す
 *  - 番号・枠・矢印：ブラウザで画像の上にSVGで描いて、そのまま撮る
 * 使い方：node tools/make-doc-images.js（ffmpeg と Playwright の Chrome が必要）
 */
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");
const { execFileSync } = require("node:child_process");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");
const { MockVTS } = require("../test/mock-vts");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "docs", "images");
const SRC = path.join(OUT, "src");
const FILE_URL = pathToFileURL(path.join(ROOT, "brow-fix.html")).href;
const PINK = "#feaac3", TEAL = "#4fc0b9", INK = "#3d2a30";

/** 録画から1コマ切り出して切り抜く（crop は録画の座標で x,y,w,h） */
function frame(video, sec, crop, tmp) {
  const out = path.join(tmp, path.basename(video, ".mp4").replace(/\s/g, "_") + "_" + sec + ".png");
  const [x, y, w, h] = crop;
  execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", String(sec), "-i", path.join(SRC, video),
    "-frames:v", "1", "-vf", `crop=${w}:${h}:${x}:${y}`, out]);
  return out;
}

/**
 * 画像に番号・枠・矢印を描いて保存する。
 * marks: { n: 番号, box: [x,y,w,h], color, badge: [x,y]（番号の中心）}
 * 座標は元の画像の画素。scale で縮小して書き出す。
 */
async function annotate(browser, img, marks, file, { scale = 1, covers = [] } = {}) {
  const b64 = fs.readFileSync(img).toString("base64");
  const mime = /\.webp$/.test(img) ? "image/webp" : "image/png";
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  // covers: { box: [x,y,w,h], text, size, color } 写したくない文字（ユーザー名など）を、すぐ左の地の色で塗って書き直す
  const size = await page.evaluate(async ({ src, covers }) => {
    const im = new Image(); im.src = src; await im.decode();
    const cv = document.createElement("canvas"); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
    const g = cv.getContext("2d"); g.drawImage(im, 0, 0);
    const bg = covers.map((c) => { const d = g.getImageData(c.box[0] - 6, c.box[1] + 2, 1, 1).data; return `rgb(${d[0]},${d[1]},${d[2]})`; });
    return { w: im.naturalWidth, h: im.naturalHeight, bg };
  }, { src: `data:${mime};base64,` + b64, covers });
  const W = Math.round(size.w * scale), H = Math.round(size.h * scale);
  const s = (v) => v * scale;
  const cover = covers.map((c, i) => {
    const [x, y, w, h] = c.box.map(s);
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${size.bg[i]}"/>
      <text x="${x}" y="${y + h * 0.72}" font-size="${s(c.size)}" fill="${c.color}" font-family="'Segoe UI','Hiragino Sans',sans-serif">${c.text}</text>`;
  }).join("\n");
  const svg = cover + marks.map((m) => {
    const c = m.color || TEAL;
    const [x, y, w, h] = m.box.map(s);
    const [bx, by] = m.badge.map(s);
    // 枠の近い辺の中点へ向けて矢印を引く
    const cx = Math.min(Math.max(bx, x), x + w), cy = Math.min(Math.max(by, y), y + h);
    const tx = bx < x ? x : bx > x + w ? x + w : cx, ty = by < y ? y : by > y + h ? y + h : cy;
    const dx = tx - bx, dy = ty - by, len = Math.hypot(dx, dy);
    const R = 22;
    let arrow = "";
    if (len > R + 16) {
      const ux = dx / len, uy = dy / len;
      const sx = bx + ux * (R + 4), sy = by + uy * (R + 4), ex = tx - ux * 6, ey = ty - uy * 6;
      const hx = ex - ux * 16, hy = ey - uy * 16, px = -uy * 9, py = ux * 9;
      const line = `M${sx},${sy} L${hx},${hy}`, head = `M${ex},${ey} L${hx + px},${hy + py} L${hx - px},${hy - py} Z`;
      arrow = `<path d="${line}" stroke="#fff" stroke-width="11" stroke-linecap="round"/>
        <path d="${head}" fill="#fff" stroke="#fff" stroke-width="6" stroke-linejoin="round"/>
        <path d="${line}" stroke="${c}" stroke-width="6" stroke-linecap="round"/>
        <path d="${head}" fill="${c}" stroke="${c}" stroke-width="1" stroke-linejoin="round"/>`;
    }
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="none" stroke="#fff" stroke-width="10"/>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="none" stroke="${c}" stroke-width="5"/>
      ${arrow}
      <circle cx="${bx}" cy="${by}" r="${R + 3}" fill="#fff" filter="url(#sh)"/>
      <circle cx="${bx}" cy="${by}" r="${R}" fill="${PINK}"/>
      <text x="${bx}" y="${by + 9}" text-anchor="middle" font-size="26" font-weight="800" fill="${INK}">${m.n}</text>`;
  }).join("\n");
  await page.setViewportSize({ width: W, height: H });
  await page.setContent(`<!DOCTYPE html><html><body style="margin:0">
    <div id="c" style="position:relative;width:${W}px;height:${H}px;font-family:'Segoe UI','Hiragino Sans',sans-serif">
      <img src="data:${mime};base64,${b64}" style="width:${W}px;height:${H}px;display:block">
      <svg width="${W}" height="${H}" style="position:absolute;left:0;top:0" font-family="'Segoe UI','Hiragino Sans',sans-serif">
        <defs><filter id="sh" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-opacity=".35"/></filter></defs>
        ${svg}
      </svg></div></body></html>`);
  const opts = /\.jpe?g$/.test(file) ? { type: "jpeg", quality: 85 } : { type: "png" };
  await page.locator("#c").screenshot({ path: path.join(OUT, file), ...opts });
  await page.close();
  console.log("docs/images/" + file + "  " + W + "×" + H + "  " + (fs.statSync(path.join(OUT, file)).size / 1024).toFixed(0) + " KB");
}

/** ツールの画面を撮って、要素の位置（画像の座標）も返す */
async function shootTool(browser, mock, { manual = false, clip, ids = [] }, tmp, name) {
  const ctx = await browser.newContext({ viewport: { width: 760, height: 1100 }, deviceScaleFactor: 1, locale: "ja-JP" });
  const page = await ctx.newPage();
  await page.addInitScript(() => { try { localStorage.setItem("vtsBrowFix.lang", "ja"); } catch (e) {} });
  await page.goto(FILE_URL);
  await page.$eval("#port", (e, v) => { e.value = v; }, String(mock.port));
  return { ctx, page, async snap(after) {
    if (after) await after(page);
    const area = await page.locator(clip).boundingBox();
    const pad = 12;
    const c = { x: Math.max(0, area.x - pad), y: Math.max(0, area.y - pad), width: area.width + pad * 2, height: area.height + pad * 2 };
    const file = path.join(tmp, name + ".png");
    await page.screenshot({ path: file, clip: c });
    const boxes = {};
    for (const id of ids) {
      const b = await page.locator(id).boundingBox();
      boxes[id] = [b.x - c.x, b.y - c.y, b.width, b.height];
    }
    await ctx.close();
    return { file, boxes };
  } };
}

const grow = ([x, y, w, h], d) => [x - d, y - d, w + d * 2, h + d * 2];

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "brow-doc-"));
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    // ---- 1. VTSの設定で「APIの起動（プラグインを許可）」をオン ----
    // スクリーンショット vts-api-on.webp（設定を下へスクロールした所の VTube Studio Plugins の欄）
    {
      const crop = [946, 222, 582, 540];
      const f = path.join(tmp, "api.png");
      execFileSync("ffmpeg", ["-v", "error", "-y", "-i", path.join(SRC, "vts-api-on.webp"),
        "-vf", `crop=${crop[2]}:${crop[3]}:${crop[0]}:${crop[1]}`, f]);
      const o = ([x, y, w, h]) => [x - crop[0], y - crop[1], w, h];
      const p = ([x, y]) => [x - crop[0], y - crop[1]];
      await annotate(browser, f, [
        { n: 1, box: o([960, 314, 405, 46]), badge: p([1470, 285]) },
        { n: 2, box: o([968, 582, 320, 62]), badge: p([1360, 613]) },
      ], "step1-vts-api.png");
    }

    // ---- ブラウザの設定：Edge のパフォーマンス（パネルの「…」と「サイトの追加」） ----
    // 登録済みの URL に Windows のユーザー名が写っているので、そこは書き直す
    {
      await annotate(browser, path.join(SRC, "edge-performance.png"), [
        { n: 1, box: [985, 86, 38, 34], badge: [862, 103] },
        { n: 2, box: [508, 503, 112, 60], badge: [462, 488] },
      ], "browser-edge-performance.png", {
        scale: 0.75,
        covers: [{ box: [110, 574, 466, 26], text: "file:///C:/Users/（ユーザー名）/Downloads/brow-fix.html", size: 14, color: "#e8e8e8" }],
      });
    }

    // ---- 2. 接続：「接続」ボタン → 許可待ちの表示 → VTSのポップアップで「許可する」 ----
    {
      const mock = await new MockVTS({ port: 0, tokenMode: "manual" }).start();
      const s = await shootTool(browser, mock, { clip: "#cardConnect", ids: ["#btnConnect"] }, tmp, "idle");
      const idle = await s.snap();
      const w = await shootTool(browser, mock, { clip: "#cardConnect", ids: ["#status", "#msgInfo"] }, tmp, "wait");
      const wait = await w.snap(async (page) => {
        await page.click("#btnConnect");
        await page.waitForFunction(() => document.querySelector("#status").textContent === "VTSで許可を待っています");
      });
      await mock.stop();
      // 2枚を縦に並べて1枚にする
      const page = await browser.newPage({ deviceScaleFactor: 1 });
      const a = fs.readFileSync(idle.file).toString("base64"), b = fs.readFileSync(wait.file).toString("base64");
      // 3枚目：VTSの画面に出る許可のポップアップ（スクリーンショットから切り抜き、ツールの画像と同じ幅に縮める）
      const pop = path.join(tmp, "popup.png");
      const PC = [565, 196, 854, 688]; // 元のスクリーンショットの座標 x,y,w,h
      execFileSync("ffmpeg", ["-v", "error", "-y", "-i", path.join(SRC, "VTube Studio 2026_12_17 15_34_54.png"),
        "-vf", `crop=${PC[2]}:${PC[3]}:${PC[0]}:${PC[1]}`, pop]);
      const c64 = fs.readFileSync(pop).toString("base64");
      await page.setContent(`<body style="margin:0;background:#fff"><div id="c" style="display:inline-flex;flex-direction:column;gap:0">
        <img id="a" src="data:image/png;base64,${a}"><img id="b" src="data:image/png;base64,${b}">
        <div style="height:16px"></div><img id="p" src="data:image/png;base64,${c64}"></div></body>`);
      await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
      const pw = await page.$eval("#a", (e) => e.naturalWidth);
      await page.$eval("#p", (e, w) => { e.style.width = w + "px"; }, pw);
      // 位置は3枚とも読み込んで並べ終えてから測る
      const top = (id) => page.$eval(id, (e) => e.getBoundingClientRect().top - document.querySelector("#c").getBoundingClientRect().top);
      const offB = await top("#b"), offP = await top("#p");
      const hB = await page.$eval("#b", (e) => e.getBoundingClientRect().height);
      const ps = pw / PC[2];
      const P = (x, y, w, h) => [(x - PC[0]) * ps, (y - PC[1]) * ps + offP, w * ps, h * ps];
      const both = path.join(tmp, "step2.png");
      await page.locator("#c").screenshot({ path: both });
      await page.close();
      const [bx, by, bw, bh] = idle.boxes["#btnConnect"];
      const msg = wait.boxes["#msgInfo"], st = wait.boxes["#status"];
      await annotate(browser, both, [
        { n: 1, box: grow([bx, by, bw, bh], 6), badge: [bx + bw + 60, by + bh / 2] },
        // 状態の表示と、その下のお知らせをまとめて囲む
        { n: 2, box: grow([Math.min(st[0], msg[0]), st[1] + offB, msg[0] + msg[2] - Math.min(st[0], msg[0]), Math.min(msg[1] + msg[3], hB - 12) - st[1]], 6), badge: [msg[0] + msg[2] - 30, st[1] + offB - 6] },
        // VTSのポップアップの「許可する」
        { n: 3, box: grow(P(1133, 822, 266, 40), 5), badge: [P(1133, 822, 266, 40)[0] - 50, P(1133, 822, 266, 40)[1] + 20 * ps] },
      ], "step2-connect.png");
    }

    // ---- 3. 入力が自動で選ばれている（Brows・MouthSmile） ----
    {
      const mock = await new MockVTS({ port: 0 }).start();
      const s = await shootTool(browser, mock, { clip: "#cardFace", ids: ["#slotR", "#slotL", "#selSmile"] }, tmp, "inputs");
      const shot = await s.snap(async (page) => {
        await page.click("#btnConnect");
        await page.waitForFunction(() => document.querySelector("#selSmile").value === "MouthSmile");
        await page.waitForTimeout(600);
      });
      await mock.stop();
      // 眉の欄は、下の出力先の名前（→ KomariBrowFixR など）まで囲む
      const r = shot.boxes["#slotR"], l = shot.boxes["#slotL"], m = shot.boxes["#selSmile"];
      await annotate(browser, shot.file, [
        { n: 1, box: grow([r[0], r[1], l[0] + l[2] - r[0], Math.max(r[3], l[3])], 6), badge: [l[0] + l[2] + 44, r[1] + r[3] / 2] },
        { n: 2, box: grow(m, 6), badge: [m[0] + m[2] + 44, m[1] + m[3] / 2] },
      ], "step3-inputs.png");
    }

    // ---- 4. VTSのモデル設定：Brow Form の入力を KomariBrowFixL／R に ----
    // 録画 15-51-50：Brow Form Left の IN が KomariBrowFixL。下の Brow Height Right は関係ないので写さない
    {
      const crop = [1000, 85, 920, 640];
      const f = frame("2026-12-17 15-51-50.mp4", 2.0, crop, tmp);
      const o = (x, y, w, h) => [x - crop[0], y - crop[1], w, h];
      await annotate(browser, f, [
        { n: 1, box: o(1488, 158, 425, 82), badge: [1400 - crop[0], 199 - crop[1]] },
      ], "step4-vts-brow-form.jpg", { scale: 0.8 });
    }

    // ---- 5. 笑いながら「強さ」を調整 ----
    {
      const crop = [90, 30, 1330, 960];
      const f = frame("2026-12-17 15-51-50.mp4", 2.0, crop, tmp);
      await annotate(browser, f, [
        { n: 1, box: [96 - crop[0], 530 - crop[1], 428, 104], badge: [580 - crop[0], 582 - crop[1]] },
      ], "step5-strength.jpg", { scale: 0.75 });
    }
  } finally {
    await browser.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch((e) => { console.error(e); process.exit(1); });
