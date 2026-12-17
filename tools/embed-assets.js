// assets/ の線画とプラグイン用アイコンを Base64 にして brow-fix.html に埋め込む（HTML1ファイルで配るため）
// 使い方: node tools/embed-assets.js   （画像を差し替えたら実行する）
"use strict";
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const HTML = path.join(ROOT, "brow-fix.html");
const FILES = {
  face: "face.webp", browScreenLeft: "brow-screen-left.webp", browScreenRight: "brow-screen-right.webp",
  pluginIcon: "icon.png", // VTSの許可ポップアップに出るアイコン（128×128のPNG）
};
const MIME = { ".webp": "image/webp", ".png": "image/png" };
const BEGIN = "/* BEGIN ASSETS（tools/embed-assets.js が書き換える） */";
const END = "/* END ASSETS */";

function build() {
  const lines = Object.entries(FILES).map(([key, file]) => {
    const b64 = fs.readFileSync(path.join(ROOT, "assets", file)).toString("base64");
    return `  ${key}: "data:${MIME[path.extname(file)]};base64,${b64}",`;
  });
  return `${BEGIN}\nconst ASSETS = {\n${lines.join("\n")}\n};\n${END}`;
}

function embed() {
  const html = fs.readFileSync(HTML, "utf8");
  const i = html.indexOf(BEGIN), j = html.indexOf(END);
  if (i < 0 || j < 0) throw new Error("brow-fix.html に ASSETS の目印がありません");
  const out = html.slice(0, i) + build() + html.slice(j + END.length);
  fs.writeFileSync(HTML, out);
  return out;
}

if (require.main === module) {
  const out = embed();
  console.log("埋め込みました: brow-fix.html " + (Buffer.byteLength(out) / 1024).toFixed(0) + " KB");
}
module.exports = { build, BEGIN, END, FILES };
