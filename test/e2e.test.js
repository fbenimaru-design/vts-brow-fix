// ブラウザ（Chrome）で file:// のHTMLを開き、モックVTSに対して一連の動作を確かめる
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");
const { MockVTS } = require("./mock-vts");

const FILE_URL = pathToFileURL(path.join(__dirname, "..", "brow-fix.html")).href;
const SHOTS = path.join(__dirname, "screenshots");
fs.mkdirSync(SHOTS, { recursive: true });
const OUT_L = "KomariBrowFixL", OUT_R = "KomariBrowFixR", OUTS = [OUT_L, OUT_R];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 5000, label = "condition") {
  const t0 = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timeout: " + label);
    await sleep(25);
  }
}

let browser;
test.before(async () => {
  browser = await chromium.launch({ channel: process.env.PW_CHANNEL || "chrome", headless: process.env.HEADED ? false : true });
});
test.after(async () => { if (browser) await browser.close(); });

async function openPage(ctx, port, { lang = "ja" } = {}) {
  const page = await ctx.newPage();
  // 既存のテストは日本語の画面で確かめる（lang: null ならブラウザの言語設定に任せる）
  if (lang) await page.addInitScript((l) => { try { if (!localStorage.getItem("vtsBrowFix.lang")) localStorage.setItem("vtsBrowFix.lang", l); } catch (e) {} }, lang);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(FILE_URL);
  if (port) await setPort(page, port);
  page.errors = errors;
  return page;
}
const status = (page) => page.textContent("#status");
// ポート欄は閉じた「詳細設定」の中にあるので、値を直接入れる
const setPort = (page, port) => page.$eval("#port", (e, v) => { e.value = v; }, String(port));
const setRange = (page, sel, v) => page.$eval(sel, (e, v) => { e.value = v; e.dispatchEvent(new Event("input")); }, v);
const lastOf = (mock, id) => { const x = [...mock.injects].reverse().find((i) => i.id === id); return x ? x.value : undefined; };
async function connect(page) {
  await page.click("#btnConnect");
  await until(async () => ["接続済み", "Connected"].includes(await status(page)), 5000, "接続済み");
  await until(() => page.isEnabled("#selBrowL"), 3000, "select enabled");
}
async function connectAndSelect(page, mock, l = "BrowLeftY", r = "BrowRightY", smile = "MouthSmile") {
  await connect(page);
  await page.selectOption("#selBrowL", l);
  await page.selectOption("#selBrowR", r);
  await page.selectOption("#selSmile", smile);
  await until(() => OUTS.every((id) => mock.injects.some((x) => x.id === id)), 3000, "inject start");
}
/** スムージング0・閾値0にして、計算を確かめやすくする */
async function exactMode(page) {
  await page.click("#cardAdvanced summary");
  await setRange(page, "#smoothing", 0);
  await setRange(page, "#threshold", 0);
}
async function expectOut(mock, l, r, label) {
  await until(() => Math.abs(lastOf(mock, OUT_L) - l) < 1e-6 && Math.abs(lastOf(mock, OUT_R) - r) < 1e-6, 2000,
    `${label}: expect L=${l} R=${r} got L=${lastOf(mock, OUT_L)} R=${lastOf(mock, OUT_R)}`);
}

test("file://から接続・初回認証・一覧・左右のパラメータ作成・注入・値の計算", async () => {
  const mock = await new MockVTS({ port: 0 }).start();
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
  try {
    const page = await openPage(ctx, mock.port);
    assert.ok(page.url().startsWith("file://"));
    assert.equal(await status(page), "未接続");
    await connectAndSelect(page, mock);

    // file:// からの接続（Origin は "null" になる）
    assert.ok(mock.lastOrigin === "null" || mock.lastOrigin === null, "origin=" + mock.lastOrigin);
    // 認証：トークン要求1回 → トークン付き認証。名前は2段階で同じ
    assert.equal(mock.tokenRequests, 1);
    const tokReq = mock.log.find((l) => l.type === "AuthenticationTokenRequest").data;
    const auth = mock.authRequests[mock.authRequests.length - 1];
    assert.equal(tokReq.pluginName, auth.pluginName);
    assert.equal(tokReq.pluginDeveloper, auth.pluginDeveloper);
    for (const s of [tokReq.pluginName, tokReq.pluginDeveloper]) assert.ok(s.length >= 3 && s.length <= 32);
    assert.equal(tokReq.pluginName, "Komari Brow Fix");
    assert.equal(tokReq.pluginDeveloper, "Benimaru Expression Lab");
    // アイコン：assets/icon.png（128×128のPNG）を data: を外した Base64 で送る
    const icon = fs.readFileSync(path.join(__dirname, "..", "assets", "icon.png"));
    assert.equal(tokReq.pluginIcon, icon.toString("base64"));
    assert.deepEqual([icon.readUInt32BE(16), icon.readUInt32BE(20)], [128, 128]);
    assert.equal(mock.lastIcon, tokReq.pluginIcon, "モックがアイコンを受け付けた");
    assert.ok(!("pluginIcon" in auth), "2段階目には送らない");
    assert.ok(await page.evaluate(() => !!localStorage.getItem("vtsBrowFix.token")), "トークン保存");

    // プルダウンに出力パラメータが出ない（フィードバックループ防止）。旧名も作らない
    const opts = await page.$$eval("#selBrowL option, #selBrowR option, #selSmile option", (os) => os.map((o) => o.value));
    assert.ok(opts.includes("BrowLeftY") && opts.includes("BrowRightY") && opts.includes("MouthSmile"));
    for (const o of [...OUTS, "KomariBrowFix"]) assert.ok(!opts.includes(o), o);
    assert.ok(!mock.created.some((c) => c.parameterName === "KomariBrowFix"), "旧名は作らない");

    // パラメータ作成：左右それぞれ眉の範囲・既定値を引き継ぐ
    for (const id of OUTS) {
      const c = [...mock.created].reverse().find((x) => x.parameterName === id);
      assert.ok(c, id + " created");
      assert.deepEqual([c.min, c.max, c.defaultValue], [0, 1, 0.5]);
    }

    await exactMode(page);
    mock.setValue("BrowLeftY", 0.1); mock.setValue("BrowRightY", 0.3);
    mock.setValue("MouthSmile", 0);   await expectOut(mock, 0.1, 0.3, "笑顔0");
    mock.setValue("MouthSmile", 1);   await expectOut(mock, 0.5, 0.5, "満面の笑み");
    mock.setValue("MouthSmile", 0.5); await expectOut(mock, 0.3, 0.4, "半分");
    await setRange(page, "#strength", 2); await expectOut(mock, 0.5, 0.5, "強さ200%");
    await setRange(page, "#strength", 0); await expectOut(mock, 0.1, 0.3, "強さ0%");
    // 中立値は左右別々
    await setRange(page, "#strength", 1);
    mock.setValue("MouthSmile", 1);
    await setRange(page, "#neutralL", 0.8);
    await expectOut(mock, 0.8, 0.5, "左の中立値だけ0.8");
    await setRange(page, "#neutralR", 0.2);
    await expectOut(mock, 0.8, 0.2, "右の中立値0.2");
    await page.click("#btnNeutralResetL");
    await expectOut(mock, 0.5, 0.2, "左だけ既定に戻す");
    await page.click("#btnNeutralResetR");
    await expectOut(mock, 0.5, 0.5, "右も既定に戻す");

    // 注入の形式：左右を1つのリクエストでまとめて送る
    const inj = mock.log.filter((l) => l.type === "InjectParameterDataRequest").pop().data;
    assert.equal(inj.mode, "set");
    assert.equal(typeof inj.faceFound, "boolean");
    assert.deepEqual(inj.parameterValues.map((p) => p.id), OUTS);

    // 元の入力パラメータには一度も書き込まない
    assert.ok(!mock.injects.some((x) => !OUTS.includes(x.id)), "入力パラメータへの書き込みなし");

    // メーター表示（5本）
    mock.setValue("MouthSmile", 0);
    await until(async () => (await page.textContent("#valOutL")) === "0.10" && (await page.textContent("#valOutR")) === "0.30", 2000, "出力の表示");
    assert.equal(await page.textContent("#valBrowL"), "0.10");
    assert.equal(await page.textContent("#valBrowR"), "0.30");
    assert.equal(await page.textContent("#valSmile"), "0.00");
    await until(async () => /送信中 \d+回\/秒/.test(await page.textContent("#rate")), 3000, "送信回数の表示");
    assert.deepEqual(page.errors, []);
  } finally { await ctx.close(); await mock.stop(); }
});

test("左右に別の入力を選んだとき：範囲も値も左右それぞれで計算する", async () => {
  const mock = await new MockVTS({ port: 0 }).start();
  // 右眉だけ範囲が違う入力（-1〜1、初期値0）を用意する
  mock.params.set("TestBrowR", { name: "TestBrowR", addedBy: "OtherPlugin", value: 0, min: -1, max: 1, defaultValue: 0, custom: true });
  const ctx = await browser.newContext();
  try {
    const page = await openPage(ctx, mock.port);
    await connectAndSelect(page, mock, "BrowLeftY", "TestBrowR");
    await until(() => mock.created.some((c) => c.parameterName === OUT_R && c.min === -1), 3000, "右の範囲で作り直す");
    const cL = [...mock.created].reverse().find((x) => x.parameterName === OUT_L);
    const cR = [...mock.created].reverse().find((x) => x.parameterName === OUT_R);
    assert.deepEqual([cL.min, cL.max, cL.defaultValue], [0, 1, 0.5]);
    assert.deepEqual([cR.min, cR.max, cR.defaultValue], [-1, 1, 0]);
    assert.equal(await page.textContent("#msgErr"), "");

    await exactMode(page);
    mock.setValue("BrowLeftY", 0.1); mock.setValue("TestBrowR", -0.6);
    mock.setValue("MouthSmile", 0);    await expectOut(mock, 0.1, -0.6, "笑顔0");
    mock.setValue("MouthSmile", 0.5);  await expectOut(mock, 0.3, -0.3, "半分（中立は左0.5・右0）");
    mock.setValue("MouthSmile", 1);    await expectOut(mock, 0.5, 0, "満面の笑み");
    // 片方だけ動いても、もう片方には影響しない
    mock.setValue("MouthSmile", 0);
    mock.setValue("BrowLeftY", 0.9);   await expectOut(mock, 0.9, -0.6, "左だけ動かす");
    // 中立値スライダーはそれぞれの範囲になっている
    assert.equal(await page.$eval("#neutralR", (e) => e.min + "," + e.max), "-1,1");
    assert.equal(await page.$eval("#neutralL", (e) => e.min + "," + e.max), "0,1");
    assert.ok(!mock.injects.some((x) => !OUTS.includes(x.id)), "入力パラメータへの書き込みなし");
    assert.deepEqual(page.errors, []);
  } finally { await ctx.close(); await mock.stop(); }
});

test("左右に同じ入力を選んだとき：警告せずに両方へ送る（読み取りは1回）", async () => {
  const mock = await new MockVTS({ port: 0 }).start();
  const ctx = await browser.newContext();
  try {
    const page = await openPage(ctx, mock.port);
    await connectAndSelect(page, mock, "Brows", "Brows");
    assert.equal(await page.textContent("#msgErr"), "", "警告なし");
    await exactMode(page);
    mock.setValue("Brows", 0.2);
    mock.setValue("MouthSmile", 0);   await expectOut(mock, 0.2, 0.2, "笑顔0");
    mock.setValue("MouthSmile", 0.5); await expectOut(mock, 0.35, 0.35, "半分");
    // 中立値は同じ入力でも左右別々に持てる
    mock.setValue("MouthSmile", 1);
    await setRange(page, "#neutralL", 0.7);
    await expectOut(mock, 0.7, 0.5, "左の中立値だけ変える");
    // 同じ入力は1フレームに1回だけ読む（Brows と MouthSmile の読み取り回数がほぼ同じ）
    const t0 = Date.now();
    await sleep(1000);
    const reads = mock.log.filter((l) => l.t >= t0 && l.type === "ParameterValueRequest");
    const nB = reads.filter((l) => l.data.name === "Brows").length;
    const nS = reads.filter((l) => l.data.name === "MouthSmile").length;
    assert.ok(nS > 10 && Math.abs(nB - nS) <= 2, `Brows=${nB} MouthSmile=${nS}`);
    assert.equal(await page.textContent("#msgErr"), "");
    assert.deepEqual(page.errors, []);
  } finally { await ctx.close(); await mock.stop(); }
});

test("1秒ルール：3秒間、左右どちらの出力も30Hz前後で途切れず送り続ける", async () => {
  const mock = await new MockVTS({ port: 0 }).start();
  const ctx = await browser.newContext();
  try {
    const page = await openPage(ctx, mock.port);
    await connectAndSelect(page, mock);
    const from = Date.now();
    await sleep(3000);
    const to = Date.now();
    for (const id of OUTS) {
      const gap = mock.maxGap(id, from, to), rate = mock.rate(id, from, to);
      console.log(`  foreground ${id}: rate=${rate.toFixed(1)}Hz maxGap=${gap}ms`);
      assert.ok(gap < 200, id + " maxGap " + gap);
      assert.ok(rate >= 25 && rate <= 40, id + " rate " + rate);
    }
  } finally { await ctx.close(); await mock.stop(); }
});

test("裏のタブ（非表示）になっても左右とも送信が1秒以上途切れない（実ウィンドウのChromeで確認）", { skip: process.env.SKIP_HEADED ? "SKIP_HEADED" : false }, async () => {
  // Playwright はページを常に「表示中」として扱うため、Chrome を直接起動して CDP だけで操作する
  const { spawn } = require("node:child_process");
  const os = require("node:os");
  const chromePath = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  const mock = await new MockVTS({ port: 0 }).start();
  const dbgPort = 9400 + Math.floor(Math.random() * 400);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "browfix-chrome-"));
  const cp = spawn(chromePath, ["--remote-debugging-port=" + dbgPort, "--user-data-dir=" + dir,
    "--no-first-run", "--no-default-browser-check", "--window-size=900,700", FILE_URL], { stdio: "ignore" });
  let ws;
  try {
    const base = "http://127.0.0.1:" + dbgPort;
    const target = await until(async () => {
      try { return (await (await fetch(base + "/json")).json()).find((t) => t.type === "page" && t.url.startsWith("file://")); }
      catch (e) { return null; }
    }, 10000, "chrome起動");
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    let id = 0; const pend = new Map();
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
    const evaluate = (expression) => new Promise((r) => {
      const i = ++id; pend.set(i, (m) => r(m.result && m.result.result ? m.result.result.value : undefined));
      ws.send(JSON.stringify({ id: i, method: "Runtime.evaluate", params: { expression, returnByValue: true } }));
    });
    // 設定を入れて再読み込み → 自動接続
    await evaluate(`localStorage.setItem("vtsBrowFix.settings", JSON.stringify({port:${mock.port},browLName:"BrowLeftY",browRName:"BrowRightY",smileName:"MouthSmile",autoConnect:true})); location.reload(); 1`);
    await until(() => OUTS.every((o) => mock.injects.filter((x) => x.id === o).length > 10), 8000, "注入開始");
    await until(async () => (await evaluate("window.__tickerMode")) === "worker", 3000, "worker");
    await evaluate("window.__plain=0; setInterval(()=>window.__plain++,33); 1");
    // 別のタブを前面に出す → このタブは非表示になる
    await fetch(base + "/json/new?about:blank", { method: "PUT" });
    await until(async () => (await evaluate("document.visibilityState")) === "hidden", 5000, "hidden");
    const plain0 = await evaluate("window.__plain");
    const from = Date.now();
    await sleep(6000);
    const to = Date.now();
    const plainRate = ((await evaluate("window.__plain")) - plain0) / ((to - from) / 1000);
    for (const o of OUTS) {
      const gap = mock.maxGap(o, from, to), rate = mock.rate(o, from, to);
      console.log(`  background(hidden) ${o}: 送信=${rate.toFixed(1)}回/秒 最大間隔=${gap}ms`);
      assert.ok(gap < 1000, o + " maxGap " + gap);
      assert.ok(rate >= 20, o + " rate " + rate);
    }
    console.log(`  参考: 同じ条件の普通のsetInterval=${plainRate.toFixed(1)}回/秒`);
  } finally {
    try { ws && ws.close(); } catch (e) { /* 無視 */ }
    cp.kill();
    await mock.stop();
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* 無視 */ }
  }
});

test("2回目以降は保存したトークンで自動接続（ポップアップを出さない）・設定も復元", async () => {
  const mock = await new MockVTS({ port: 0 }).start();
  const ctx = await browser.newContext();
  try {
    const page = await openPage(ctx, mock.port);
    await connectAndSelect(page, mock);
    await setRange(page, "#strength", 1.37);
    await page.click("#cardAdvanced summary");
    await setRange(page, "#neutralL", 0.7);
    await setRange(page, "#neutralR", 0.3);
    await page.reload();
    await until(async () => (await status(page)) === "接続済み", 5000, "自動接続");
    assert.equal(mock.tokenRequests, 1, "トークン再要求なし");
    assert.equal(await page.inputValue("#strength"), "1.37");
    assert.equal(await page.inputValue("#selBrowL"), "BrowLeftY");
    assert.equal(await page.inputValue("#selBrowR"), "BrowRightY");
    assert.equal(await page.inputValue("#selSmile"), "MouthSmile");
    assert.equal(await page.inputValue("#port"), String(mock.port));
    await until(async () => (await page.inputValue("#neutralL")) === "0.7" && (await page.inputValue("#neutralR")) === "0.3", 3000, "中立値の復元");
    const n = mock.injects.length;
    await until(() => mock.injects.length > n + 20, 3000, "再読み込み後の注入");
  } finally { await ctx.close(); await mock.stop(); }
});

test("保存トークンが無効になっていたら取り直す", async () => {
  const mock = await new MockVTS({ port: 0 }).start();
  const ctx = await browser.newContext();
  try {
    const page = await openPage(ctx, mock.port);
    await connectAndSelect(page, mock);
    mock.validTokens.clear(); // VTS側で許可を取り消した状態
    mock.dropAll();
    await until(() => mock.tokenRequests === 2, 8000, "再トークン要求");
    await until(async () => (await status(page)) === "接続済み", 5000, "再接続");
  } finally { await ctx.close(); await mock.stop(); }
});

test("VTSで拒否されたら日本語で表示し、勝手に再要求しない", async () => {
  const mock = await new MockVTS({ port: 0, tokenMode: "deny" }).start();
  const ctx = await browser.newContext();
  try {
    const page = await openPage(ctx, mock.port);
    await page.click("#btnConnect");
    await until(async () => (await status(page)) === "許可されませんでした", 5000, "拒否表示");
    assert.match(await page.textContent("#msgErr"), /許可されませんでした/);
    await sleep(2500);
    assert.equal(mock.tokenRequests, 1, "再要求しない");
    assert.ok(await page.isEnabled("#btnConnect"));
    mock.tokenMode = "approve";
    await page.click("#btnConnect");
    await until(async () => (await status(page)) === "接続済み", 5000, "許可後に接続");
  } finally { await ctx.close(); await mock.stop(); }
});

test("許可待ちの間はその旨を表示し、許可されたら進む", async () => {
  const mock = await new MockVTS({ port: 0, tokenMode: "manual" }).start();
  const ctx = await browser.newContext();
  try {
    const page = await openPage(ctx, mock.port);
    await page.click("#btnConnect");
    await until(async () => (await status(page)) === "VTSで許可を待っています", 5000, "許可待ち表示");
    assert.match(await page.textContent("#msgInfo"), /許可/);
    await sleep(6000); // タイムアウトで諦めないこと
    assert.equal(await status(page), "VTSで許可を待っています");
    mock.pendingManual.shift()(true);
    await until(async () => (await status(page)) === "接続済み", 5000, "許可後");
  } finally { await ctx.close(); await mock.stop(); }
});

test("切断（VTSの再起動など）から自動で再接続して左右とも送信を再開", async () => {
  const mock = await new MockVTS({ port: 0 }).start();
  const port = mock.port;
  const ctx = await browser.newContext();
  let mock2;
  try {
    const page = await openPage(ctx, port);
    await connectAndSelect(page, mock);

    // 1) 接続だけ切れる
    mock.dropAll();
    await until(async () => /再接続待ち|接続中/.test(await status(page)), 3000, "再接続待ち表示");
    await until(async () => (await status(page)) === "接続済み", 6000, "再接続");
    const n = mock.injects.length;
    await until(() => mock.injects.length > n + 20, 3000, "送信再開");
    assert.equal(mock.tokenRequests, 1, "トークン再利用");

    // 2) VTSごと落ちて、しばらくして起動し直す（トークンはVTS側で保持される想定）
    const tokens = mock.validTokens;
    await mock.stop();
    await until(async () => /再接続待ち/.test(await status(page)), 3000, "停止中は再接続待ち");
    assert.match(await page.textContent("#msgErr"), /接続/);
    await sleep(3000);
    mock2 = new MockVTS({ port });
    mock2.validTokens = tokens;
    await mock2.start();
    await until(async () => (await status(page)) === "接続済み", 10000, "VTS再起動後に再接続");
    await until(() => OUTS.every((o) => mock2.injects.filter((x) => x.id === o).length > 10), 3000, "送信再開2");
    for (const o of OUTS) assert.ok(mock2.created.some((c) => c.parameterName === o), o + " を作り直す");
    assert.equal(mock2.tokenRequests, 0);

    // 3) 切断ボタンを押したら再接続しない
    await page.click("#btnDisconnect");
    assert.equal(await status(page), "未接続");
    const c = mock2.connectCount;
    await sleep(2500);
    assert.equal(mock2.connectCount, c);
  } finally { await ctx.close(); if (mock2) await mock2.stop(); else await mock.stop().catch(() => {}); }
});

test("VTSが起動していないときは日本語のエラーを出して再試行する", async () => {
  const ctx = await browser.newContext();
  try {
    const page = await openPage(ctx, 39871); // 何も待ち受けていないポート
    await page.click("#btnConnect");
    await until(async () => /接続できません/.test(await page.textContent("#msgErr")), 5000, "接続エラー表示");
    assert.match(await page.textContent("#msgErr"), /APIを起動/);
    assert.match(await status(page), /再接続待ち|接続中/);
  } finally { await ctx.close(); }
});

test("入力の選択が無効（見つからない・眉と笑顔が同じ・未選択）ときの表示", async () => {
  const mock = await new MockVTS({ port: 0 }).start();
  const ctx = await browser.newContext();
  try {
    const page = await openPage(ctx, mock.port);
    await page.evaluate(() => localStorage.setItem("vtsBrowFix.settings",
      JSON.stringify({ browLName: "GoneParam", browRName: "BrowRightY", smileName: "MouthSmile", port: 1 })));
    await page.reload();
    await setPort(page, mock.port);
    await connect(page);
    await until(async () => /入力「GoneParam」がVTSに見つかりません/.test(await page.textContent("#msgErr")), 3000, "見つからない表示");
    assert.ok(await page.$eval("#selBrowL", (e) => e.classList.contains("bad")), "該当の欄を赤枠にする");
    assert.ok(!(await page.$eval("#selBrowR", (e) => e.classList.contains("bad"))));
    let n = mock.injects.length;
    await sleep(400);
    assert.equal(mock.injects.length, n, "見つからない入力では送らない");

    // 右眉と笑顔が同じ → 警告して送らない
    await page.selectOption("#selBrowL", "BrowLeftY");
    await page.selectOption("#selBrowR", "MouthSmile");
    assert.match(await page.textContent("#msgErr"), /眉と笑顔に同じ入力/);
    assert.deepEqual(await page.evaluate(() => ["selBrowL", "selBrowR", "selSmile"].map((id) => document.getElementById(id).classList.contains("bad"))), [false, true, true]);
    n = mock.injects.length;
    await sleep(400);
    assert.equal(mock.injects.length, n, "眉と笑顔が同じなら送らない");

    // 未選択 → 案内を出して送らない
    await page.selectOption("#selBrowR", "");
    assert.equal(await page.textContent("#msgErr"), "");
    assert.equal(await page.$$eval("select.bad", (es) => es.length), 0);
    assert.match(await page.textContent("#msgInfo"), /すべて選ぶと/);
    n = mock.injects.length;
    await sleep(400);
    assert.equal(mock.injects.length, n, "未選択なら送らない");

    // 揃えば送り始める
    await page.selectOption("#selBrowR", "BrowRightY");
    await until(() => mock.injects.length > n + 5, 2000, "揃ったら送信");
    assert.equal(await page.textContent("#msgErr"), "");
  } finally { await ctx.close(); await mock.stop(); }
});

test("入力の初期値：一覧に Brows と MouthSmile があれば自動で選ぶ", async () => {
  const mock = await new MockVTS({ port: 0 }).start();
  const ctx = await browser.newContext();
  try {
    const page = await openPage(ctx, mock.port);
    // 定数は1か所（DEFAULT_INPUTS）にまとめてある
    const html = fs.readFileSync(path.join(__dirname, "..", "brow-fix.html"), "utf8");
    assert.equal((html.match(/const DEFAULT_INPUTS = \{/g) || []).length, 1);
    assert.deepEqual(await page.evaluate(() => DEFAULT_INPUTS), { browLName: "Brows", browRName: "Brows", smileName: "MouthSmile" });
    await connect(page);
    await until(async () => (await page.inputValue("#selSmile")) === "MouthSmile", 3000, "笑顔の初期値");
    assert.equal(await page.inputValue("#selBrowL"), "Brows");
    assert.equal(await page.inputValue("#selBrowR"), "Brows");
    // 選ばれた初期値で送信が始まり、保存もされる
    await until(() => OUTS.every((id) => mock.injects.some((x) => x.id === id)), 3000, "送信開始");
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("vtsBrowFix.settings")));
    assert.deepEqual([saved.browLName, saved.browRName, saved.smileName], ["Brows", "Brows", "MouthSmile"]);
    assert.equal(await page.textContent("#msgErr"), "");
    assert.deepEqual(page.errors, []);
  } finally { await ctx.close(); await mock.stop(); }
});

test("入力の初期値：一覧に無ければ未選択のまま", async () => {
  const mock = await new MockVTS({ port: 0 }).start();
  mock.params.delete("Brows");
  mock.params.delete("MouthSmile");
  const ctx = await browser.newContext();
  try {
    const page = await openPage(ctx, mock.port);
    await connect(page);
    await until(async () => /すべて選ぶと/.test(await page.textContent("#msgInfo")), 3000, "未選択の案内");
    for (const id of ["#selBrowL", "#selBrowR", "#selSmile"]) assert.equal(await page.inputValue(id), "", id + " は未選択");
    assert.equal(await page.$$eval("select.bad", (es) => es.length), 0, "見つからない扱いにしない");
    const n = mock.injects.length;
    await sleep(400);
    assert.equal(mock.injects.length, n, "未選択なら送らない");
    // 片方だけある場合は、ある方だけ選ぶ
    mock.params.set("MouthSmile", { name: "MouthSmile", addedBy: "VTube Studio", value: 0, min: 0, max: 1, defaultValue: 0, custom: false });
    await page.click("#btnRefresh");
    await until(async () => (await page.inputValue("#selSmile")) === "MouthSmile", 3000, "笑顔だけ選ばれる");
    assert.equal(await page.inputValue("#selBrowL"), "");
    assert.deepEqual(page.errors, []);
  } finally { await ctx.close(); await mock.stop(); }
});

test("入力の初期値：保存済みの選択を上書きしない（「選ぶ」に戻した欄も含む）", async () => {
  const mock = await new MockVTS({ port: 0 }).start();
  const ctx = await browser.newContext();
  try {
    const page = await openPage(ctx, mock.port);
    // 以前の版で保存した設定（名前だけ）
    await page.evaluate(() => localStorage.setItem("vtsBrowFix.settings",
      JSON.stringify({ browLName: "BrowLeftY", browRName: "BrowRightY", smileName: "FaceAngleX" })));
    await page.reload();
    await setPort(page, mock.port);
    await connect(page);
    await until(async () => (await page.inputValue("#selSmile")) === "FaceAngleX", 3000, "保存済みの笑顔");
    assert.equal(await page.inputValue("#selBrowL"), "BrowLeftY");
    assert.equal(await page.inputValue("#selBrowR"), "BrowRightY");
    // 利用者が「選ぶ」に戻した欄は、つなぎ直しても初期値で埋めない
    await page.selectOption("#selBrowL", "");
    await page.click("#btnDisconnect");
    await page.reload();
    await setPort(page, mock.port);
    await connect(page);
    await until(async () => (await page.inputValue("#selSmile")) === "FaceAngleX", 3000, "再接続後も保存済み");
    assert.equal(await page.inputValue("#selBrowL"), "", "選ぶに戻した欄は空のまま");
    assert.equal(await page.inputValue("#selBrowR"), "BrowRightY");
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("vtsBrowFix.settings")));
    assert.equal(saved.browLNamePicked, true);
    assert.deepEqual(page.errors, []);
  } finally { await ctx.close(); await mock.stop(); }
});

test("使い方はREADMEへ：画面には「使い方」ボタンだけ、READMEにスリープ対策", async () => {
  const ctx = await browser.newContext();
  try {
    const page = await openPage(ctx);
    const help = page.locator("#btnHelp");
    assert.equal(await help.textContent(), "？ 使い方");
    assert.match(await help.getAttribute("href"), /^https:\/\/github\.com\/.+#readme$/);
    assert.equal(await help.getAttribute("target"), "_blank");
    // 画面に説明文を置かない：手順やスリープ対策の文が無い
    const text = await page.innerText("body");
    for (const s of ["APIを起動", "最小化", "常にアクティブ", "使い方の手順"]) assert.ok(!text.includes(s), s);
    // 詳細設定は初期状態で閉じている
    assert.equal(await page.$eval("#cardAdvanced", (e) => e.open), false);
    // 出力先の名前は眉の欄の近くに出す
    assert.equal(await page.textContent("#slotL .out-name"), "KomariBrowFixL");
    assert.equal(await page.textContent("#slotR .out-name"), "KomariBrowFixR");
    // README に手順とスリープ対策が移っている
    const readme = fs.readFileSync(path.join(__dirname, "..", "README.md"), "utf8");
    for (const s of ["KomariBrowFixL", "KomariBrowFixR", "最小化してかまいません", "このタブは閉じないでください",
      "これらのサイトを常にアクティブに保つ", "常にアクティブにするサイト", "APIを起動"]) assert.ok(readme.includes(s), "README: " + s);
    // 日本語の後ろに英語の節（使い方・スリープ対策・免責）
    const en = readme.slice(readme.indexOf("\n## English"));
    assert.ok(readme.indexOf("\n## English") > readme.indexOf("## 使い方"), "英語は日本語の後ろ");
    for (const s of ["### How to use", "Start API", "KomariBrowFixL", "KomariBrowFixR", "You can minimize the browser", "do not close this tab",
      "Never put these sites to sleep", "Always keep these sites active", "### Disclaimer"]) assert.ok(en.includes(s), "README(en): " + s);
    assert.ok(readme.includes("## 免責"), "README: 免責");
  } finally { await ctx.close(); }
});

test("画面下部：報告リンク・公式の配布元・作者表記（日本語・英語）", async () => {
  const ctx = await browser.newContext();
  const REPO = "https://github.com/fbenimaru-design/vts-brow-fix", DISCORD = "https://discord.gg/hSgfpEv7nt";
  try {
    const page = await openPage(ctx);
    const foot = page.locator("footer.site-footer");
    assert.equal(await page.getAttribute("#lnkReport", "href"), DISCORD);
    assert.equal(await page.textContent("#lnkReport"), "不具合の報告・質問（Discord）");
    assert.equal(await page.getAttribute("#lnkGithub", "href"), REPO);
    assert.equal(await page.getAttribute("#lnkDiscord", "href"), DISCORD);
    for (const id of ["#lnkReport", "#lnkGithub", "#lnkDiscord"]) {
      assert.equal(await page.getAttribute(id, "target"), "_blank");
      assert.match(await page.getAttribute(id, "rel"), /noopener/);
    }
    const ja = await page.innerText("#officialNote");
    assert.equal(ja, "公式の配布はGitHub（github.com/fbenimaru-design/vts-brow-fix）とDiscord（discord.gg/hSgfpEv7nt）のみ、無料です。有料で売られている場合は非公式です。");
    assert.equal(await page.innerText(".copyright"), "© べにまる海牛");
    assert.ok(await foot.isVisible());
    await page.click("#langEn");
    assert.equal(await page.textContent("#lnkReport"), "Report a problem / ask a question (Discord)");
    assert.equal(await page.innerText("#officialNote"), "The only official sources are GitHub (github.com/fbenimaru-design/vts-brow-fix) and Discord (discord.gg/hSgfpEv7nt), and it is free. If you see it being sold, that copy is unofficial.");
    assert.equal(await page.getAttribute("#lnkGithub", "href"), REPO, "切り替え後もリンクが残る");
    assert.equal(await page.innerText(".copyright"), "© Benimaru Umiushi", "作者表記は英語でも常に出す");
    // 色を使わない（本文と同じ文字色）
    const colors = await page.evaluate(() => [...document.querySelectorAll(".site-footer, .site-footer a")].map((e) => getComputedStyle(e).color));
    assert.ok(colors.every((c) => c === colors[0]), "画面下部の文字色: " + colors.join(" / "));
    // HTMLの先頭に作者・配布元・利用規約の要約のコメント
    const html = fs.readFileSync(path.join(__dirname, "..", "brow-fix.html"), "utf8");
    const head = html.slice(0, html.indexOf("<html"));
    for (const s of ["© べにまる海牛（Benimaru Umiushi）", "切り抜き", "クレジット表記は不要", "Terms may change without notice", "予告なく", REPO, DISCORD, "有料で売られている場合は非公式", "LICENSE", "再配布", "無保証", "No warranty"]) assert.ok(head.includes(s), "先頭コメント: " + s);
    assert.deepEqual(page.errors, []);
  } finally { await ctx.close(); }
});

test("詳細設定のバーの両端に、動かすとどうなるかの言葉（日本語・英語）。中立値は入力の範囲", async () => {
  const mock = await new MockVTS({ port: 0 }).start();
  const ctx = await browser.newContext();
  try {
    const page = await openPage(ctx, mock.port);
    await page.click("#cardAdvanced summary");
    const ends = (id) => page.$eval(id, (e) => [...e.closest(".field").querySelectorAll(".range-ends span")].map((s) => s.textContent));
    assert.deepEqual(await ends("#threshold"), ["すぐ効く", "大きく笑うと効く"]);
    assert.deepEqual(await ends("#smoothing"), ["反応が速い", "なめらか"]);
    assert.deepEqual(await ends("#neutralL"), ["—", "—"], "未接続では範囲が分からない");
    await connectAndSelect(page, mock);
    // BrowLeftY（モック）の範囲は 0〜1
    await until(async () => (await ends("#neutralL"))[0] !== "—", 5000, "中立値の範囲");
    assert.deepEqual(await ends("#neutralL"), ["0.00", "1.00"]);
    assert.deepEqual(await ends("#neutralR"), ["0.00", "1.00"]);
    // 端の言葉はバーの左端・右端にそろう（右の数値の欄にはかからない）
    const box = await page.$eval("#threshold", (e) => { const r = e.getBoundingClientRect(), x = e.closest(".field").querySelector(".range-ends").getBoundingClientRect(); return { r: r.right, xr: x.right, l: r.left, xl: x.left }; });
    assert.ok(Math.abs(box.l - box.xl) < 2 && Math.abs(box.r - box.xr) < 4, JSON.stringify(box));
    await page.click("#langEn");
    assert.deepEqual(await ends("#threshold"), ["Kicks in early", "Only big smiles"]);
    assert.deepEqual(await ends("#smoothing"), ["Quicker", "Smoother"]);
    assert.deepEqual(page.errors, []);
  } finally { await ctx.close(); await mock.stop(); }
});

test("線画（assets/）がHTMLに埋め込まれ、元の画像と一致して表示される", async () => {
  const { build, BEGIN, END } = require("../tools/embed-assets");
  const html = fs.readFileSync(path.join(__dirname, "..", "brow-fix.html"), "utf8");
  const embedded = html.slice(html.indexOf(BEGIN), html.indexOf(END) + END.length);
  assert.equal(embedded, build(), "assets/ を変えたら node tools/embed-assets.js を実行すること");
  const ctx = await browser.newContext();
  try {
    const page = await openPage(ctx);
    const sizes = await page.evaluate(async () => Promise.all(["faceImg", "browShapeL", "browShapeR"].map(async (id) => {
      const e = document.getElementById(id); await e.decode(); return [e.naturalWidth, e.naturalHeight];
    })));
    assert.deepEqual(sizes, [[1205, 1525], [1205, 1525], [1205, 1525]]);
    assert.deepEqual(page.errors, []);
  } finally { await ctx.close(); }
});

test("選んだ入力が動くと、その側の眉と欄だけハイライトする", async () => {
  const mock = await new MockVTS({ port: 0 }).start();
  const ctx = await browser.newContext();
  try {
    const page = await openPage(ctx, mock.port);
    await connectAndSelect(page, mock);
    const lit = () => page.evaluate(() => ["L", "R"].map((k) =>
      document.getElementById("slot" + k).classList.contains("moving") && document.getElementById("browShape" + k).classList.contains("moving")));
    await sleep(300);
    assert.deepEqual(await lit(), [false, false], "動かなければハイライトしない");
    // 右眉の入力（BrowRightY ＝ 画面の左の欄）だけ動かす
    let t = 0;
    const timer = setInterval(() => { t += 0.05; mock.setValue("BrowRightY", 0.5 + 0.4 * Math.sin(t * 6)); }, 33);
    try {
      await until(async () => { const v = await lit(); return !v[0] && v[1]; }, 2000, "R側だけ点灯");
      // 画面の左にある欄がR（KomariBrowFixR）であること
      const xs = await page.$$eval("#slotR, #slotL", (es) => es.map((e) => e.getBoundingClientRect().left));
      assert.ok(xs[0] < xs[1], "Rの欄が画面の左");
    } finally { clearInterval(timer); }
    await until(async () => { const v = await lit(); return !v[0] && !v[1]; }, 3000, "止まったら消える");
    // 眉の画像は動かさず、線画どおりの位置に固定する
    mock.setValue("BrowRightY", 1);
    await sleep(200);
    assert.deepEqual(await page.evaluate(() => ["L", "R"].map((k) => document.getElementById("browShape" + k).style.transform)),
      ["translate(0%, 0%) rotate(0deg)", "translate(0%, 0%) rotate(0deg)"]);
    assert.deepEqual(page.errors, []);
  } finally { await ctx.close(); await mock.stop(); }
});

test("言語：初回はブラウザの言語設定で決め（ja以外は英語）、切り替えると保存する", async () => {
  for (const [locale, want] of [["ja-JP", "ja"], ["en-US", "en"], ["fr-FR", "en"]]) {
    const ctx = await browser.newContext({ locale });
    try {
      const page = await openPage(ctx, null, { lang: null });
      assert.equal(await page.getAttribute("html", "lang"), want, locale);
      assert.equal(await page.textContent("#btnConnect"), want === "ja" ? "接続" : "Connect", locale);
      assert.equal(await page.getAttribute(want === "ja" ? "#langJa" : "#langEn", "aria-pressed"), "true");
    } finally { await ctx.close(); }
  }
  const ctx = await browser.newContext({ locale: "ja-JP" });
  try {
    const page = await openPage(ctx, 39871, { lang: null }); // 何も待ち受けていないポート
    await page.click("#btnConnect");
    await until(async () => /接続できません/.test(await page.textContent("#msgErr")), 5000, "日本語のエラー");
    // 表示中の状態やエラーも、その場で訳し直す
    await page.click("#langEn");
    assert.match(await page.textContent("#msgErr"), /^Can't connect \(ws:\/\/localhost:39871\)/);
    assert.match(await page.textContent("#status"), /Reconnecting in \d+s|Connecting…/);
    assert.equal(await page.textContent("#btnDisconnect"), "Disconnect");
    assert.equal(await page.title(), "Komari Brow Stopper (for VTube Studio)");
    assert.match(await page.getAttribute("#btnHelp", "href"), /#english$/);
    assert.equal(await page.evaluate(() => localStorage.getItem("vtsBrowFix.lang")), "en");
    await page.reload();
    assert.equal(await page.textContent("#btnConnect"), "Connect", "保存した言語で開く");
    await page.click("#langJa");
    assert.equal(await page.textContent("#btnConnect"), "接続");
    assert.match(await page.getAttribute("#btnHelp", "href"), /#readme$/);
    // つながらないポートへの接続失敗はブラウザが出すログなので除く
    assert.deepEqual(page.errors.filter((e) => !/ERR_CONNECTION_REFUSED/.test(e)), []);
  } finally { await ctx.close(); }
});

test("英語の画面に日本語が残っていない（接続・選択・警告・詳細設定まで）", async () => {
  const mock = await new MockVTS({ port: 0 }).start();
  const ctx = await browser.newContext();
  const JP = /[\u3040-\u30ff\u4e00-\u9fff]/;
  const leftovers = (page) => page.evaluate((src) => {
    const re = new RegExp(src);
    const out = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) {
      if (n.parentElement.closest("script, style, #langJa")) continue;
      if (re.test(n.nodeValue)) out.push(n.nodeValue.trim());
    }
    for (const e of document.querySelectorAll("[aria-label], [title], option, optgroup")) {
      for (const v of [e.getAttribute("aria-label"), e.getAttribute("title"), e.label]) {
        if (v && re.test(v) && e.getAttribute("aria-label") !== "Language / 言語") out.push(e.tagName + ":" + v);
      }
    }
    if (re.test(document.title)) out.push("title:" + document.title);
    return out;
  }, JP.source);
  try {
    const page = await openPage(ctx, mock.port, { lang: "en" });
    assert.deepEqual(await leftovers(page), [], "未接続");
    await page.click("#btnConnect");
    await until(async () => (await page.textContent("#status")) === "Connected", 5000, "Connected");
    // 初期値が自動で選ばれるので、未選択の案内は欄を「選ぶ」に戻して出す
    await until(() => page.isEnabled("#selBrowL"), 3000, "select enabled");
    await page.selectOption("#selBrowL", "");
    await until(async () => /Choose both brow inputs/.test(await page.textContent("#msgInfo")), 3000, "案内");
    await page.selectOption("#selBrowL", "BrowLeftY");
    await page.selectOption("#selBrowR", "MouthSmile");
    await page.selectOption("#selSmile", "MouthSmile");
    assert.equal(await page.textContent("#msgErr"), "The same input is chosen for a brow and the smile.");
    await page.click("#cardAdvanced summary");
    await setRange(page, "#neutralL", 0.7);
    assert.deepEqual(await leftovers(page), [], "警告・詳細設定");
    await page.selectOption("#selBrowR", "BrowRightY");
    await until(async () => /Sending \d+\/s/.test(await page.textContent("#rate")), 3000, "送信中");
    assert.deepEqual(await leftovers(page), [], "送信中");
    assert.deepEqual(page.errors, []);
  } finally { await ctx.close(); await mock.stop(); }
});

test("UIが崩れない（日本語・英語 × PC幅・狭い幅）", async () => {
  const mock = await new MockVTS({ port: 0 }).start();
  const timers = [];
  try {
  for (const lang of ["ja", "en"]) for (const [vpName, vp] of [["desktop", { width: 1280, height: 800 }], ["narrow", { width: 380, height: 800 }]]) {
    const name = lang + "-" + vpName;
    const ctx = await browser.newContext({ viewport: vp });
    try {
      const page = await openPage(ctx, mock.port, { lang });
      await page.screenshot({ path: path.join(SHOTS, name + "-initial.png"), fullPage: true });
      mock.setValue("MouthSmile", 0); mock.setValue("BrowRightY", 0.5);
      await connectAndSelect(page, mock);
      // 片眉を上げている状態（ハイライト表示）を撮る
      let t = 0;
      const timer = setInterval(() => { t += 0.05; mock.setValue("BrowLeftY", 0.5 + 0.4 * Math.sin(t * 6)); }, 33);
      timers.push(timer);
      await until(() => page.$eval("#slotL", (e) => e.classList.contains("moving")), 2000, "ハイライト");
      // 欄どうしが重ならず、顔の中に収まる
      const boxes = await page.evaluate(() => ["#slotR", "#slotL", "#slotSmile", ".face", ".face-art"].map((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }));
      const [bR, bL, bS, face, art] = boxes;
      assert.ok(bR[2] <= bL[0], name + " 眉の欄が重ならない");
      for (const b of [bR, bL, bS]) assert.ok(b[0] >= face[0] - 0.5 && b[2] <= face[2] + 0.5 && b[1] >= face[1] - 0.5 && b[3] <= face[3] + 0.5, name + " 顔の中");
      // 線画は上から 240/1525 まで透明。眉の欄はその余白に収め、輪郭の線にかけない
      const outlineTop = art[1] + (art[3] - art[1]) * 240 / 1525;
      for (const b of [bR, bL]) assert.ok(b[3] <= outlineTop, `${name} 眉の欄が輪郭にかからない（下端${b[3].toFixed(1)} 輪郭${outlineTop.toFixed(1)}）`);
      assert.ok(bS[1] >= art[3] - 0.5, name + " 笑顔の欄は顔の下");
      await sleep(400); // ハイライトの色の切り替わりを待つ
      await page.mouse.move(0, 0);
      await page.screenshot({ path: path.join(SHOTS, name + "-connected.png"), fullPage: true });
      clearInterval(timer);
      // 笑顔のとき
      mock.setValue("BrowLeftY", 0.15); mock.setValue("BrowRightY", 0.3); mock.setValue("MouthSmile", 1);
      await until(async () => (await page.textContent("#valEffect")) === "100%", 3000, "効き具合100%");
      await until(async () => /\d/.test(await page.textContent("#rate")), 3000, "送信回数の表示");
      await until(() => page.evaluate(() => !document.querySelector(".moving")), 3000, "ハイライトが消える");
      await sleep(400); // 光彩が消えるのを待つ
      await page.screenshot({ path: path.join(SHOTS, name + "-smile.png"), fullPage: true });
      mock.setValue("MouthSmile", 0.7);
      await page.click("#cardAdvanced summary");
      await sleep(600);
      const overflow = await page.evaluate(() => {
        const bad = [];
        if (document.documentElement.scrollWidth > window.innerWidth) bad.push("page scrollWidth " + document.documentElement.scrollWidth);
        for (const el of document.querySelectorAll(".card, .card *, .site-footer, .site-footer *")) {
          const r = el.getBoundingClientRect();
          if (r.width && (r.right > window.innerWidth + 0.5 || r.left < -0.5)) bad.push(el.tagName + "#" + el.id + " " + r.left + "-" + r.right);
        }
        return bad;
      });
      assert.deepEqual(overflow, [], name);
      // ボタンや欄の文字が枠からはみ出していない（英語は長くなりやすい）
      const clipped = await page.evaluate(() => [...document.querySelectorAll("button, .btn-help, .status, .mouth-label, .out-name, summary, .field > span, .col-head, label")]
        .filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map((e) => (e.id || e.className) + ":" + e.textContent.trim()));
      assert.deepEqual(clipped, [], name + " 文字のはみ出し");
      // タイトルは1行に収まる
      assert.ok(await page.$eval("header h1", (e) => e.getBoundingClientRect().height < parseFloat(getComputedStyle(e).fontSize) * 2), name + " タイトルが折り返さない");
      // ヘッダーの部品どうしが重ならない
      const hdr = await page.evaluate(() => ["header h1", ".lang", "#btnHelp"].map((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }));
      for (let i = 0; i < hdr.length; i++) for (let j = i + 1; j < hdr.length; j++) {
        const [a, b] = [hdr[i], hdr[j]];
        assert.ok(a[2] <= b[0] + 0.5 || b[2] <= a[0] + 0.5 || a[3] <= b[1] + 0.5 || b[3] <= a[1] + 0.5, name + " ヘッダーが重ならない " + i + "-" + j);
      }
      await page.screenshot({ path: path.join(SHOTS, name + "-advanced.png"), fullPage: true });
      assert.deepEqual(page.errors, []);
    } finally { await ctx.close(); }
  }
  } finally { timers.forEach(clearInterval); await mock.stop(); }
});
