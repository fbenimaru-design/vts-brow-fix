## 困り眉ストッパー v0.1.0（ベータ版）

笑ったときに眉が「困り眉」になってしまうモデル向けのVTube Studio用ツールです。笑顔の量に応じて左右の眉を中立の位置へ寄せ、カスタムパラメータ `KomariBrowFixL`・`KomariBrowFixR` としてVTSに送ります。

### ダウンロード

下の **komari-brow-fix.zip** をダウンロードして展開し、中の `brow-fix.html` をChromeかEdgeで開いてください。インストールは不要です。使い方は [README](https://github.com/fbenimaru-design/vts-brow-fix#readme) にあります。画像入りの使い方（`manual-ja.pdf`）も zip に入っています。

### この版でできること

- 左右の眉を別々に補正（眉の入力が1つのモデルにも対応）
- 顔のイラストの上で、眉と笑顔の入力を選ぶ画面
- はじめての接続で、眉に `Brows`、笑顔に `MouthSmile` を自動で選ぶ（VTSにある場合。自分で選んだ欄はそのまま）
- 強さ・中立値・閾値・スムージングの調整
- 2回目からの自動接続、VTSの再起動後の自動再接続
- タブが裏にあっても送信を続ける（ブラウザを最小化しての長時間の動作は確認中）
- 日本語と英語の画面

### ベータ版について

まだ実際の配信での確認が少ない版です。不具合や質問は [Discord](https://discord.gg/hSgfpEv7nt) へお寄せください。

### 公式の配布元

公式の配布は GitHub（<https://github.com/fbenimaru-design/vts-brow-fix>）と Discord（<https://discord.gg/hSgfpEv7nt>）のみ、無料です。有料で売られている場合は非公式です。利用規約は [LICENSE](https://github.com/fbenimaru-design/vts-brow-fix/blob/main/LICENSE) を見てください。

---

## Komari Brow Stopper v0.1.0 (beta)

A tool for VTube Studio, for models whose brows turn into a worried look when they smile. It pulls both brows toward a neutral position according to how much you smile, and sends the result to VTS as the custom parameters `KomariBrowFixL` and `KomariBrowFixR`.

### Download

Download **komari-brow-fix.zip** below, unzip it, and open `brow-fix.html` in Chrome or Edge. No installation is needed. See the [README](https://github.com/fbenimaru-design/vts-brow-fix#english) for how to use it. An illustrated guide (`manual-en.pdf`) is also in the zip.

### What this version does

- Corrects the left and right brows separately (models with a single brow input also work)
- Choose the brow and smile inputs on a face illustration
- On the first connection, `Brows` is chosen for the brows and `MouthSmile` for the smile automatically, if VTS has them (boxes you have chosen yourself are kept)
- Adjust strength, neutral position, threshold, and smoothing
- Connects automatically from the second time on, and reconnects after VTS restarts
- Keeps sending while the tab is in the background (long sessions with the browser minimized are still being tested)
- Japanese and English screens

### About this beta

This version has not yet been tested much in real streams. Please send problems and questions to [Discord](https://discord.gg/hSgfpEv7nt).

### Official sources

The only official sources are GitHub (https://github.com/fbenimaru-design/vts-brow-fix) and Discord (https://discord.gg/hSgfpEv7nt), and it is free. If you see it being sold, that copy is unofficial. See [LICENSE](https://github.com/fbenimaru-design/vts-brow-fix/blob/main/LICENSE) for the terms of use.

© べにまる海牛（Benimaru Umiushi）
