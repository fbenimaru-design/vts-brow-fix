// 利用規約・README・配布用zipの確認
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { build, unzip, ZIP_NAME, FOLDER, FILES, nameInZip } = require("../tools/make-release");

const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const REPO = "https://github.com/fbenimaru-design/vts-brow-fix", DISCORD = "https://discord.gg/hSgfpEv7nt";

test("LICENSE：独自の利用規約（日本語・英語）。MITではない", () => {
  const lic = read("LICENSE");
  assert.ok(!/MIT License|Permission is hereby granted/.test(lic), "MITの文面が残っていない");
  for (const s of ["© べにまる海牛（Benimaru Umiushi）", "個人の配信・商用の配信", "録画・アーカイブ・切り抜き動画", "クレジット表記（作者名や本ツールの名前の記載）は不要", "6. 規約の変更", "予告なく", "自分で使う範囲", "再配布", "販売", "有料のサービスや商品", "無保証", REPO, DISCORD, "有料で売られている場合は非公式"]) assert.ok(lic.includes(s), "日本語: " + s);
  for (const s of ["recordings, archives, and clips", "No credit", "6. Changes to these terms", "without notice", "personal and commercial", "for your own use", "Redistributing", "Selling", "paid service or product", "without any warranty", "that copy is unofficial"]) assert.ok(lic.includes(s), "English: " + s);
  assert.equal(JSON.parse(read("package.json")).license, "SEE LICENSE IN LICENSE");
});

test("README：公式の配布元・Discord・利用規約・ダウンロード（日本語・英語）", () => {
  const readme = read("README.md");
  const at = readme.indexOf("\n## English");
  const [ja, en] = [readme.slice(0, at), readme.slice(at)];
  const dl = REPO + "/releases/latest/download/" + ZIP_NAME;
  for (const s of ["公式の配布は GitHub（<" + REPO + ">）と Discord（<" + DISCORD + ">）のみ、無料です。有料で売られている場合は非公式です。", "## 利用規約", "## 不具合の報告・質問", "切り抜き動画", "クレジット表記は不要", "困り眉ストッパー（べにまる海牛）", "規約は予告なく変わることがあります", dl, "© べにまる海牛"]) assert.ok(ja.includes(s), "日本語: " + s);
  // 全角の文字が続く素のURLは、GitHub でリンク先に日本語まで入ってしまうので <...> で囲む
  for (const [name, text] of [["README", readme], ["リリースノート", read("release/notes-v0.1.0.md")]]) {
    assert.doesNotMatch(text, /(?<![<(\[])https?:\/\/[A-Za-z0-9./_-]+(?=[^\x00-\x7F])/, name + "：全角の直前で終わる素のURL");
  }
  for (const s of ["The only official sources are GitHub (" + REPO + ") and Discord (" + DISCORD + "), and it is free. If you see it being sold, that copy is unofficial.", "### Terms of use", "### Report a problem", "clips", "No credit is required", "Komari Brow Stopper by Benimaru Umiushi", "These terms may change without notice", dl, "© Benimaru Umiushi"]) assert.ok(en.includes(s), "English: " + s);
});

test("配布用zip：バージョンなしの名前で、最新の brow-fix.html・README・LICENSE・使い方のPDFが入る", () => {
  assert.equal(ZIP_NAME, "komari-brow-fix.zip");
  assert.ok(!/\d/.test(ZIP_NAME), "ファイル名にバージョン番号を入れない");
  const files = unzip(build());
  assert.deepEqual(Object.keys(files), ["brow-fix.html", "README.md", "LICENSE", "manual-ja.pdf", "manual-en.pdf"].map((f) => FOLDER + f));
  for (const f of FILES) assert.ok(files[FOLDER + nameInZip(f)].equals(fs.readFileSync(path.join(ROOT, f))), f + " が最新");
  assert.ok(build().equals(build()), "同じ中身なら同じzipになる");
  // release/ のzipを作ってあれば、それも最新であること
  const zp = path.join(ROOT, "release", ZIP_NAME);
  if (fs.existsSync(zp)) assert.ok(fs.readFileSync(zp).equals(build()), "release/" + ZIP_NAME + " が古い。npm run release を実行する");
});

test("リリースノート：日本語と英語、zipの名前と配布元", () => {
  const v = JSON.parse(read("package.json")).version;
  const notes = read(`release/notes-v${v}.md`);
  const at = notes.indexOf("\n---\n");
  assert.ok(at > 0, "日本語と英語の区切り");
  const [ja, en] = [notes.slice(0, at), notes.slice(at)];
  assert.match(ja, new RegExp(`v${v.replace(/\./g, "\\.")}`));
  assert.match(en, new RegExp(`v${v.replace(/\./g, "\\.")}`));
  for (const part of [ja, en]) for (const s of [ZIP_NAME, REPO, DISCORD]) assert.ok(part.includes(s), s);
  assert.ok(/[぀-ヿ]/.test(ja) && !/[぀-ヿ]/.test(en.replace("© べにまる海牛（Benimaru Umiushi）", "")), "英語の節に日本語が混じらない");
});

test("README：使い方の手順ごとの画像（日本語・英語とも）。画像はリポジトリにあり、録画は入れない", () => {
  const readme = read("README.md");
  const en = readme.slice(readme.indexOf("\n## English"));
  const ja = readme.slice(0, readme.indexOf("\n## English"));
  const IMGS = ["step1-vts-api.png", "step2-connect.png", "step3-inputs.png", "step4-vts-brow-form.jpg", "step5-strength.jpg", "browser-edge-performance.png"];
  for (const [name, part] of [["日本語", ja], ["English", en]]) {
    const srcs = [...part.matchAll(/!\[[^\]]+\]\(([^)]+)\)/g)].map((m) => m[1]);
    assert.deepEqual(srcs, IMGS.map((f) => "docs/images/" + f), name + "：画像の並び");
  }
  for (const f of IMGS) assert.ok(fs.statSync(path.join(ROOT, "docs", "images", f)).size > 10000, f);
  // 手順の要点
  for (const s of ["APIの起動（プラグインを許可）", "これらのサイトを常にアクティブな状態に保つ", "STEP 1", "STEP 5", "VTSの画面に切り替える", "許可の画面はVTSに出ます", "`Brows`", "`MouthSmile`", "Brow Form Left", "Brow Form Right", "強さ"]) assert.ok(ja.includes(s), "日本語: " + s);
  for (const s of ["Start API", "STEP 1", "STEP 5", "Switch to the VTS window", "in VTS, not in the browser", "Brow Form Left", "Brow Form Right", "Strength"]) assert.ok(en.includes(s), "English: " + s);
  assert.match(read(".gitignore"), /^docs\/images\/src\/$/m, "録画はリポジトリに入れない");
});

test("使い方のPDF（日本語・英語）がリポジトリにある", () => {
  for (const lang of ["ja", "en"]) {
    const f = path.join(ROOT, "docs", `manual-${lang}.pdf`);
    const buf = fs.readFileSync(f);
    assert.equal(buf.subarray(0, 5).toString(), "%PDF-", f);
    assert.ok(buf.length > 200000, f + " は画像入りのはず");
  }
});
