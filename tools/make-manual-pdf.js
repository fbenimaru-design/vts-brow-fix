#!/usr/bin/env node
"use strict";
/**
 * 画像入りの使い方説明書（PDF）を README から作る。出力は docs/manual-ja.pdf と docs/manual-en.pdf。
 *  - 日本語：README の先頭から「## 開発者向け」の前まで
 *  - 英語：「## English」から最後まで
 *  - Markdown → HTML は GitHub の Markdown API（gh api markdown、GitHub の README と同じ見た目の元）
 *  - HTML → PDF は Chrome（Playwright）。A4、ページ番号つき
 * 使い方：node tools/make-manual-pdf.js（gh でログイン済みで、Playwright の Chrome が必要）
 * README か docs/images/ の画像を変えたら作り直す。
 */
const path = require("node:path");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const { pathToFileURL } = require("node:url");
const os = require("node:os");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..");
const REPO = "https://github.com/fbenimaru-design/vts-brow-fix";

function parts() {
  const md = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
  const en0 = md.indexOf("\n## English");
  const dev = md.indexOf("\n## 開発者向け");
  if (en0 < 0 || dev < 0 || dev > en0) throw new Error("README の見出し（## 開発者向け・## English）が見つかりません");
  let ja = md.slice(0, dev);
  let en = md.slice(en0 + 1);
  // PDF では意味のない行を外す
  ja = ja.replace(/^- 画面の「使い方」ボタンはこのREADMEを開く。\n/m, "")
         .replace(/^- 画面は日本語と英語に対応（右上で切り替え）。English instructions: see \[English\]\(#english\)\.\n/m, "- 画面は日本語と英語に対応（右上で切り替え）。\n");
  en = en.replace(/^## English\n/, "# Komari Brow Stopper (for VTube Studio)\n").replace(/^### /gm, "## ").replace(/^#### /gm, "### ");
  return { ja, en };
}

function toHtml(markdown) {
  const out = execFileSync("gh", ["api", "markdown", "-f", "mode=gfm", "-f", "text=" + markdown], {
    env: { ...process.env, GH_TOKEN: process.env.GH_TOKEN || execFileSync("gh", ["auth", "token", "-u", "fbenimaru-design"]).toString().trim() },
    maxBuffer: 1 << 24,
  }).toString();
  // 画像は手元のファイル、相対リンク（LICENSE など）は GitHub の URL にする
  return out
    .replace(/(<img[^>]*?src=")(docs\/images\/[^"]+)"/g, (_, a, p) => a + pathToFileURL(path.join(ROOT, p)).href + '"')
    .replace(/<a [^>]*href="docs\/images\/[^"]*"[^>]*>(<img[^>]*>)<\/a>/g, "$1")
    .replace(/href="(?!https?:|#|mailto:)([^"]+)"/g, (_, p) => `href="${REPO}/blob/main/${p}"`);
}

const CSS = `
  @page { size: A4; margin: 16mm 15mm 18mm; }
  body { font-family: "Hiragino Sans", "Yu Gothic UI", "Meiryo", "Segoe UI", sans-serif; color: #3d2a30; font-size: 10.5pt; line-height: 1.7; margin: 0; }
  h1 { font-size: 20pt; margin: 0 0 6px; padding-bottom: 6px; border-bottom: 3px solid #feaac3; }
  h2 { font-size: 14pt; margin: 22px 0 8px; padding: 3px 10px; border-left: 6px solid #4fc0b9; background: #eefaf9; break-after: avoid; }
  h3 { font-size: 12pt; margin: 16px 0 6px; break-after: avoid; }
  p, li { orphans: 2; widows: 2; }
  img { display: block; max-width: 100%; max-height: 400px; margin: 8px auto 4px; border: 1px solid #eadde0; border-radius: 6px; break-inside: avoid; }
  li img { max-height: 420px; }
  .step { break-inside: avoid; }
  .is-step { border: 1px solid #f3d6de; border-radius: 10px; padding: 4px 16px 10px; margin: 14px 0; }
  .is-step h3 { font-size: 13pt; display: flex; align-items: center; gap: 10px; }
  .badge { background: #feaac3; color: #3d2a30; font-size: 10pt; font-weight: 800; padding: 2px 10px; border-radius: 999px; letter-spacing: .04em; }
  ol { padding-left: 1.6em; } ol li { margin: 2px 0; }
  img[src*="step2-"] { max-height: 600px; }
  img[src*="step5-"] { max-height: 470px; }
  /* 「使い方」からは新しいページ */
  h2.howto { break-before: page; }
  blockquote { margin: 8px 0; padding: 6px 12px; background: #fff4f7; border-left: 4px solid #feaac3; color: #3d2a30; }
  blockquote p { margin: 0; }
  code { font-family: Consolas, Menlo, monospace; background: #f4eef0; padding: 0 4px; border-radius: 3px; font-size: 92%; }
  pre { background: #f4eef0; padding: 8px 12px; border-radius: 6px; margin: 6px 0; white-space: pre-wrap; }
  pre code { background: none; padding: 0; font-size: 9.5pt; }
  table { border-collapse: collapse; width: 100%; margin: 8px 0; font-size: 9.5pt; }
  th, td { border: 1px solid #e0d3d7; padding: 4px 8px; vertical-align: top; text-align: left; }
  th { background: #fbeef2; }
  tr { break-inside: avoid; }
  a { color: #2a8f88; text-decoration: none; }
  hr { display: none; }
  .anchor, .octicon { display: none; }
  .markdown-heading { display: contents; }
`;

(async () => {
  const { ja, en } = parts();
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const [lang, md, footer] of [["ja", ja, "困り眉ストッパー 使い方"], ["en", en, "Komari Brow Stopper — How to use"]]) {
      const page = await browser.newPage();
      // file:// の画像を読めるように、一時ファイルに書いて file:// で開く
      const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "brow-manual-")), "manual.html");
      fs.writeFileSync(tmp, `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${toHtml(md)}</body></html>`);
      await page.goto(pathToFileURL(tmp).href, { waitUntil: "load" });
      await page.evaluate(() => {
        for (const h of document.querySelectorAll("h2")) if (/^(使い方|How to use)$/.test(h.textContent.trim())) h.classList.add("howto");
        // 小見出し（STEP など）から次の見出しの前までを1つにまとめ、ページをまたがないようにする
        const level = (e) => { const h = e.matches("h1,h2,h3,h4") ? e : e.querySelector?.(":scope > h1, :scope > h2, :scope > h3, :scope > h4"); return h ? Number(h.tagName[1]) : 0; };
        for (const start of [...document.body.children].filter((e) => level(e) === 3)) {
          const box = document.createElement("div"); box.className = "step";
          const h = start.matches("h3") ? start : start.querySelector("h3");
          if (/^STEP/.test(h.textContent.trim())) { box.classList.add("is-step"); h.innerHTML = h.innerHTML.replace(/^(STEP\s*\d+)\s*/, '<span class="badge">$1</span>'); }
          start.before(box);
          let n = start;
          while (n && (n === start || level(n) === 0)) { const next = n.nextElementSibling; box.append(n); n = next; }
        }
        return Promise.all([...document.images].map((i) => i.decode()));
      });
      const bad = await page.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src));
      if (bad.length) throw new Error("画像が読めません: " + bad.join(", "));
      const file = path.join(ROOT, "docs", `manual-${lang}.pdf`);
      await page.pdf({
        path: file, format: "A4", printBackground: true, preferCSSPageSize: true,
        displayHeaderFooter: true, headerTemplate: "<span></span>",
        footerTemplate: `<div style="width:100%;font-size:8px;color:#9a8a8f;padding:0 15mm;display:flex;justify-content:space-between;font-family:sans-serif"><span>${footer}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
      });
      await page.close();
      fs.rmSync(path.dirname(tmp), { recursive: true, force: true });
      console.log(path.relative(ROOT, file) + "  " + (fs.statSync(file).size / 1024).toFixed(0) + " KB");
    }
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
