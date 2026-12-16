// 計算部分（HTML内の BEGIN CORE〜END CORE）の単体テスト
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const html = fs.readFileSync(path.join(__dirname, "..", "brow-fix.html"), "utf8");
const m = html.match(/\/\/ BEGIN CORE([\s\S]*?)\/\/ END CORE/);
assert.ok(m, "CORE block not found");
const ctx = {};
vm.runInNewContext(m[1] + ";this.effectAmount=effectAmount;this.smoothStep=smoothStep;this.browOutput=browOutput;", ctx);
const { effectAmount, smoothStep, browOutput } = ctx;
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("笑顔0なら効き具合0、出力は元の眉のまま", () => {
  const w = effectAmount(0, 0, 1, 1, 0.1);
  near(w, 0);
  near(browOutput(0.1, 0.5, w, 0, 1), 0.1);
});

test("強さ100%・満面の笑みで出力は中立値", () => {
  const w = effectAmount(1, 0, 1, 1, 0.1);
  near(w, 1);
  near(browOutput(0.1, 0.5, w, 0, 1), 0.5);
});

test("式どおり out = lerp(眉, 中立, clamp(強さ×正規化値, 0, 1))（閾値0）", () => {
  const w = effectAmount(0.5, 0, 1, 1, 0);
  near(w, 0.5);
  near(browOutput(0.1, 0.5, w, 0, 1), 0.3);
  near(effectAmount(0.5, 0, 1, 2, 0), 1);       // 強さ200%で半分の笑顔でも完全に中立
  near(effectAmount(0.5, 0, 1, 0, 0), 0);       // 強さ0%なら何もしない
  near(effectAmount(0.25, 0, 1, 0.5, 0), 0.125);
});

test("入力の範囲で正規化する（例：-1〜1）", () => {
  near(effectAmount(0, -1, 1, 1, 0), 0.5);
  near(effectAmount(-1, -1, 1, 1, 0), 0);
  near(effectAmount(3, -1, 1, 1, 0), 1);       // 範囲外はクランプ
});

test("閾値以下は効かず、閾値から1までを0〜1に引き伸ばす", () => {
  near(effectAmount(0.1, 0, 1, 1, 0.2), 0);
  near(effectAmount(0.2, 0, 1, 1, 0.2), 0);
  near(effectAmount(0.6, 0, 1, 1, 0.2), 0.5);
  near(effectAmount(1, 0, 1, 1, 0.2), 1);
});

test("範囲が0（min=max）なら効かない", () => {
  near(effectAmount(0.5, 1, 1, 1, 0), 0);
});

test("出力は眉の範囲内に収める", () => {
  near(browOutput(0.2, 5, 1, 0, 1), 1);
  near(browOutput(0.2, -5, 1, 0, 1), 0);
});

test("スムージング：0なら即時、それ以外は徐々に近づき、最終的に到達", () => {
  near(smoothStep(0, 1, 0, 1 / 30), 1);
  near(smoothStep(null, 1, 0.5, 1 / 30), 1);
  const a = smoothStep(0, 1, 0.5, 1 / 30);
  near(a, 0.5);
  let v = 0;
  for (let i = 0; i < 300; i++) v = smoothStep(v, 1, 0.9, 1 / 30);
  assert.ok(v > 0.999);
  // フレーム間隔に依存しない：30Hz×2回 ≒ 15Hz×1回
  let v2 = smoothStep(smoothStep(0, 1, 0.5, 1 / 30), 1, 0.5, 1 / 30);
  near(v2, smoothStep(0, 1, 0.5, 2 / 30), 1e-12);
});
