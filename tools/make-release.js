// 配布用zip（release/komari-brow-fix.zip）を作る。外部ライブラリは使わない。
// 使い方：node tools/make-release.js
// zipのファイル名にバージョン番号は入れない（releases/latest/download/ で同じURLのまま最新版を配るため）。
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

const ROOT = path.join(__dirname, "..");
const ZIP_NAME = "komari-brow-fix.zip";
const ZIP_PATH = path.join(ROOT, "release", ZIP_NAME);
const FOLDER = "komari-brow-fix/";            // 展開したときのフォルダ名
const FILES = ["brow-fix.html", "README.md", "LICENSE", "docs/manual-ja.pdf", "docs/manual-en.pdf"];
// zipの中での名前（フォルダの直下に置く）
const nameInZip = (f) => path.basename(f);

// 中身が同じなら毎回同じバイト列になるよう、日時は固定する（2026-01-01 00:00）
const DOS_TIME = 0, DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;

function zip(entries) {
  const locals = [], centrals = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, "utf8");
    const comp = zlib.deflateRawSync(data, { level: 9 });
    const crc = zlib.crc32(data) >>> 0;
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(20, 4);          // 展開に必要なバージョン
    head.writeUInt16LE(0x0800, 6);      // ファイル名はUTF-8
    head.writeUInt16LE(8, 8);           // deflate
    head.writeUInt16LE(DOS_TIME, 10);
    head.writeUInt16LE(DOS_DATE, 12);
    head.writeUInt32LE(crc, 14);
    head.writeUInt32LE(comp.length, 18);
    head.writeUInt32LE(data.length, 22);
    head.writeUInt16LE(nameBuf.length, 26);
    head.writeUInt16LE(0, 28);
    locals.push(head, nameBuf, comp);

    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(20, 4);
    cen.writeUInt16LE(20, 6);
    cen.writeUInt16LE(0x0800, 8);
    cen.writeUInt16LE(8, 10);
    cen.writeUInt16LE(DOS_TIME, 12);
    cen.writeUInt16LE(DOS_DATE, 14);
    cen.writeUInt32LE(crc, 16);
    cen.writeUInt32LE(comp.length, 20);
    cen.writeUInt32LE(data.length, 24);
    cen.writeUInt16LE(nameBuf.length, 28);
    cen.writeUInt32LE(offset, 42);
    centrals.push(cen, nameBuf);
    offset += head.length + nameBuf.length + comp.length;
  }
  const cenSize = centrals.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cenSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...centrals, end]);
}

function build() {
  return zip(FILES.map((f) => ({ name: FOLDER + nameInZip(f), data: fs.readFileSync(path.join(ROOT, f)) })));
}

/** zipの中身を読む（テスト用）。deflateと無圧縮だけに対応 */
function unzip(buf) {
  const out = {};
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i++) {
    const method = buf.readUInt16LE(p + 10), crc = buf.readUInt32LE(p + 16), csize = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nlen);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + csize);
    const data = method === 8 ? zlib.inflateRawSync(raw) : Buffer.from(raw);
    if ((zlib.crc32(data) >>> 0) !== crc) throw new Error("CRC mismatch: " + name);
    out[name] = data;
    p += 46 + nlen + xlen + clen;
  }
  return out;
}

module.exports = { build, unzip, ZIP_NAME, ZIP_PATH, FOLDER, FILES, nameInZip };

if (require.main === module) {
  const buf = build();
  fs.mkdirSync(path.dirname(ZIP_PATH), { recursive: true });
  fs.writeFileSync(ZIP_PATH, buf);
  console.log(`${path.relative(ROOT, ZIP_PATH)}  ${(buf.length / 1024).toFixed(1)} KB  (${FILES.map((f) => FOLDER + nameInZip(f)).join(", ")})`);
}
