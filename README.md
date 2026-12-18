# 困り眉ストッパー（VTube Studio用）

笑顔の量に応じて左右の眉を中立値へ寄せた値を、カスタムパラメータ `KomariBrowFixL`（左）・`KomariBrowFixR`（右）としてVTSに送るツール。

- 本体は **`brow-fix.html` の1ファイルだけ**。ダブルクリックでChrome/Edgeから開く。インストール・ネット接続は不要。
- 画面の「使い方」ボタンはこのREADMEを開く。
- 画面は日本語と英語に対応（右上で切り替え）。English instructions: see [English](#english).

> **公式の配布は GitHub（<https://github.com/fbenimaru-design/vts-brow-fix>）と Discord（<https://discord.gg/hSgfpEv7nt>）のみ、無料です。有料で売られている場合は非公式です。**

## ダウンロード

- 最新版：[komari-brow-fix.zip](https://github.com/fbenimaru-design/vts-brow-fix/releases/latest/download/komari-brow-fix.zip)（[リリース一覧](https://github.com/fbenimaru-design/vts-brow-fix/releases)）
- zipを展開し、中の `brow-fix.html` を開く。更新するときは、新しい `brow-fix.html` で上書きする（設定と許可はブラウザに残る）。

## 使い方

画像の番号（①②）は、文中の番号と対応している。印刷やオフラインで読むときは、同じ内容のPDF（[docs/manual-ja.pdf](docs/manual-ja.pdf)）もある。

**1. VTSで「APIの起動」をオンにする**

VTube Studioの設定（左上の歯車アイコン）を開き、下へスクロールした「VTube Studio Plugins」の欄で「**APIの起動（プラグインを許可）**」をONにする（①）。「APIが起動中です。」と出ればOK（②）。ポート番号（通常は8001）もここに出る。

![VTSの設定：APIの起動（プラグインを許可）がON、ステータスはAPIが起動中です](docs/images/step1-vts-api.png)

**2. 「接続」を押して、VTSの画面で許可する**

`brow-fix.html` を開いて「**接続**」を押す（①）。「VTSで許可を待っています」と出たら（②）、**VTube Studioの画面に切り替えて**ポップアップの「**許可する**」を押す（③）。

> 許可のポップアップは**VTSの画面に出る**。ブラウザを見たままだと気づかないので注意。2回目からは自動でつながる。

![「接続」ボタン、許可を待っている表示、VTSの画面に出る許可のポップアップ](docs/images/step2-connect.png)

**3. 眉と笑顔の入力が選ばれているか確かめる**

眉の欄に `Brows`（①）、笑顔の欄に `MouthSmile`（②）が自動で選ばれていればOK。違うときは欄から選ぶ。

![眉の欄のBrowsと笑顔の欄のMouthSmile](docs/images/step3-inputs.png)

**4. VTSのモデル設定で、Brow Form（眉の変形）の入力を差し替える**

「Brow Form Left」の IN を `KomariBrowFixL` に、「Brow Form Right」の IN を `KomariBrowFixR` に変える（①）。

![VTSのモデル設定：Brow Form LeftのINをKomariBrowFixLにしたところ](docs/images/step4-vts-brow-form.jpg)

**5. 笑いながら「強さ」を調整する**

笑顔を作りながら「**強さ**」（①）を動かし、笑っても眉が困り眉にならないところに合わせる。

![「強さ」のバーと、笑っても困り眉にならないモデル](docs/images/step5-strength.jpg)

### 補足

- 「強さ」は0%で何もしない。100%で満面の笑みのときに眉が完全に中立になる。100%を超えると、軽い笑顔でもしっかり戻す。「効き具合」は、いま眉をどれだけ中立へ寄せているかを表す。
- 眉の欄は画面で見たままの位置にある。画面の左の欄が `KomariBrowFixR`（モデルの右眉）、画面の右の欄が `KomariBrowFixL`（モデルの左眉）へ送る。欄の下に送り先の名前が出ている。
- 片眉を上げると、その入力を選んだ側の眉と欄が光る。眉の入力が1つしかないモデルでは、両方の欄に同じ入力を選んでかまわない。
- `Brows` と `MouthSmile` が自動で選ばれるのは、VTSにその入力があって、まだ自分で選んでいない欄だけ。一度自分で選んだ欄は、その選択が保存される。

### 詳細設定

| 項目 | 内容 |
|---|---|
| 中立値 | 笑ったときに眉を戻す位置。眉ごとに設定する。既定はその入力の初期値。入力を選び直すと既定に戻る |
| 入力・出力・笑顔のバー | 選んだ入力の値と、モデルに送っている値。眉のバーの線は中立値、笑顔のバーの線は閾値 |
| 閾値 | 笑顔がこの値を超えてから効き始める。真顔でも眉が動いてしまうときは上げる |
| スムージング | 効き具合の変化をなめらかにする。上げるほどなめらかだが、反応が遅れる |
| ポート | VTube Studioの設定画面に表示されているポート番号 |

### うまくいかないとき

- **「接続できません」と出る**：VTube Studioが起動しているか、設定の「APIの起動」がONか、ポート番号がVTSの設定画面の表示と同じかを確認する。つながるまで自動で再試行する。
- **「許可されませんでした」と出る**：もう一度「接続」を押し、VTSのポップアップで「許可」を押す。
- **「見つかりません」と出る**：選んでいた入力がVTSから消えている。「一覧を更新」を押して選び直す。
- **送信が始まらない**：眉2つと笑顔の入力をすべて選ぶと動き始める。眉と笑顔に同じ入力は選べない。

## ブラウザがこのページを止めないようにする（はじめに1回だけ）

- ブラウザは**最小化してかまいません**。ただし、**このタブは閉じないでください**。閉じると眉は元の動きに戻ります。
- ブラウザの省メモリ機能は、しばらく見ていないタブを止めることがあります。止められないように、このファイルを例外に登録します。登録するURLは、`brow-fix.html` を開いているタブのアドレスバーからコピーします（`file:///C:/...brow-fix.html` の形です）。
- **Edge（スリープ中のタブ）**：右上の「…」（設定など）→「その他のツール」→「パフォーマンス」を開く。出てきたパネルの右上の「…」（①）→「パフォーマンス設定の管理」を選ぶと、パフォーマンスの設定画面が開く。「これらのサイトを常にアクティブな状態に保つ」の「サイトの追加」を押し（②）、URLを貼り付けて「追加」を押す。

  ![Edgeのパフォーマンス：パネルの右上の「…」と、「サイトの追加」](docs/images/browser-edge-performance.png)
- **Chrome（メモリセーバー）**：右上の「︙」→「その他のツール」→「パフォーマンス」を開く。「常にアクティブにするサイト」の「追加」→「サイトを手動で追加」を選び、URLを貼り付けて「追加」を押す。
- どちらも「設定」→（Edgeは「システムとパフォーマンス」→）「パフォーマンス」からでも同じ画面を開ける。
- うまく登録できないときは、同じ画面でEdgeの「スリープ中のタブ」またはChromeの「メモリセーバー」をオフにする。

画面の文言は、Edgeは[Microsoftのサポート記事](https://support.microsoft.com/ja-JP/edge/learn-about-performance-features-in-microsoft-edge)、ChromeはMac版Chrome 159の日本語設定画面で確認した（2026年12月時点）。「その他のツール」から開く道順は、Windowsの実機で確認した。

## 不具合の報告・質問

Discord（<https://discord.gg/hSgfpEv7nt>）へどうぞ。画面の下の「不具合の報告・質問（Discord）」からも開けます。

## 利用規約

全文は [LICENSE](LICENSE)（日本語・英語）。要約：

- 個人の配信・商用の配信のどちらでも、無料で自由に使えます。配信の録画・アーカイブ・切り抜き動画も自由に公開できます（収益化も可）。
- クレジット表記は不要です（書いてもらえるとうれしいです）。
- 自分で使う範囲なら改変してかまいません。改変したものを他人に渡すことはできません。
- 再配布・販売・有料のサービスや商品への組み込みは禁止です。
- 公式の配布は GitHub（<https://github.com/fbenimaru-design/vts-brow-fix>）と Discord（<https://discord.gg/hSgfpEv7nt>）のみ、無料です。有料で売られている場合は非公式です。
- 規約は予告なく変わることがあります。最新の規約はこのリポジトリの LICENSE です。

## 免責

- このツールは無保証で提供します。利用によって生じたいかなる損害についても、作者は責任を負いません。
- VTube Studio の非公式ツールです。VTube Studio の開発元とは関係ありません。

© べにまる海牛

## 開発者向け

```bash
npm install          # ws と playwright（テスト用のみ）
npm test             # 単体テスト + モックVTS + Chromeでのfile:// E2E
npm run mock         # 手動確認用：ws://localhost:8001 にモックVTSを立てる（笑顔と眉が自動で動く）
```

- E2EはインストールされたGoogle Chromeを使う（`PW_CHANNEL` で変更可）。
- 「裏のタブ」のテストは実ウィンドウのChromeを数秒開く。開きたくない場合は `SKIP_HEADED=1 npm test`。
- スクリーンショットは `test/screenshots/` に出る。

### 配布用zipを作るとき

1. `package.json` の `version` を上げる。
2. `npm run release` を実行する。`release/komari-brow-fix.zip`（`brow-fix.html`・`README.md`・`LICENSE`）ができる。
3. zipのファイル名にバージョン番号は入れない。GitHubのReleaseに毎回同じ名前で添付すると、`releases/latest/download/komari-brow-fix.zip` がいつも最新版を指す。

### 顔の線画を差し替えるとき

1. `assets/` の `face.webp`（眉なし）・`brow-screen-left.webp`・`brow-screen-right.webp` を置き換える。3枚とも同じキャンバスサイズ（いまは 1205×1525）にする。
2. `node tools/embed-assets.js` を実行する。画像が Base64 で `brow-fix.html` に埋め込まれる（埋め込みが古いままだとテストが失敗する）。
3. 眉の位置・角度は `brow-fix.html` の `BROW_ART`（線画のピクセル単位）で調整する。キャンバスサイズを変えたときは `FACE_ART` と、CSSの `.face-art` の `aspect-ratio` も合わせる。眉の欄は線画の上の透明な部分（いまは上から 240px）に置いている。

### 使い方の画像を作り直すとき

1. VTSの録画（OBSの mp4）とスクリーンショット（png）を `docs/images/src/` に置く。録画はリポジトリに入れない（`.gitignore` 済み）。
2. `node tools/make-doc-images.js` を実行する。ツールの画面はモックVTSにつないで撮り、VTSの画面は録画やスクリーンショットから切り出す。番号と枠を描いて `docs/images/` に書き出す。
3. 切り出す録画のファイル名・秒数・範囲と、枠の位置は `tools/make-doc-images.js` に書いてある。録画を撮り直したら合わせて直す。
4. README か画像を変えたら、`node tools/make-manual-pdf.js` で画像入りのPDF（`docs/manual-ja.pdf`・`docs/manual-en.pdf`）も作り直す。READMEの利用者向けの部分（日本語は「開発者向け」の前まで、英語は「English」から最後まで）を GitHub の Markdown API（`gh`）でHTMLにして、Chromeで印刷する。

## 構成

| ファイル | 内容 |
|---|---|
| `brow-fix.html` | 本体（CSS/JS込み、外部依存なし） |
| `assets/` | 顔の線画（眉なし）と左右の眉の画像、プラグイン用アイコン（`icon.png`、128×128。VTSの許可ポップアップに出る） |
| `tools/embed-assets.js` | `assets/` の画像（線画とアイコン）を `brow-fix.html` に埋め込む |
| `tools/make-release.js` | 配布用zip（`release/komari-brow-fix.zip`）を作る |
| `tools/make-doc-images.js` | 使い方の画像（`docs/images/`）を作る |
| `tools/make-manual-pdf.js` | 画像入りの使い方のPDF（`docs/manual-ja.pdf`・`docs/manual-en.pdf`）を作る |
| `docs/images/` | 使い方の画像（手順ごとに1枚） |
| `release/notes-v*.md` | Releaseのリリースノート（日本語・英語） |
| `LICENSE` | 利用規約（日本語・英語） |
| `test/mock-vts.js` | VTS Public API のモックWebSocketサーバー |
| `test/core.test.js` | 計算式の単体テスト（HTML内の `BEGIN CORE`〜`END CORE` を読み込む） |
| `test/mock.test.js` | モック自体の動作確認 |
| `test/e2e.test.js` | Chromeでfile://から開いて接続〜注入〜再接続まで確認 |

## 計算

```
s   = (笑顔 - min) / (max - min)            … 0〜1にクランプ
s'  = (s - 閾値) / (1 - 閾値)                … 0〜1にクランプ
w   = clamp(強さ × s', 0, 1)  → スムージング（指数平滑）。左右共通
outL = lerp(左眉, 左の中立値, w)             … 左眉の範囲にクランプ
outR = lerp(右眉, 右の中立値, w)             … 右眉の範囲にクランプ
```

---

## English

Komari Brow Stopper is a small tool for VTube Studio. When you smile, many models raise their brows into a worried look. This tool pulls both brows back toward a neutral position according to how much you smile, and sends the result to VTS as the custom parameters `KomariBrowFixL` and `KomariBrowFixR`.

- Everything is in **one file, `brow-fix.html`**. Double-click it to open it in Chrome or Edge. No installation or internet connection is needed.
- The screen is available in Japanese and English. Switch with the "日本語 / English" button at the top right.

> **The only official sources are GitHub (https://github.com/fbenimaru-design/vts-brow-fix) and Discord (https://discord.gg/hSgfpEv7nt), and it is free. If you see it being sold, that copy is unofficial.**

### Download

- Latest version: [komari-brow-fix.zip](https://github.com/fbenimaru-design/vts-brow-fix/releases/latest/download/komari-brow-fix.zip) ([all releases](https://github.com/fbenimaru-design/vts-brow-fix/releases))
- Unzip it and open `brow-fix.html`. To update, overwrite it with the new `brow-fix.html` (your settings and the VTS approval stay in the browser).

### How to use

The numbers in the pictures (1, 2) match the numbers in the text. The pictures show the Japanese screen. A PDF with the same content is also available for printing or offline reading ([docs/manual-en.pdf](docs/manual-en.pdf)).

**1. Turn on the API in VTS**

Open the VTube Studio settings (gear icon at the top left), scroll down to "VTube Studio Plugins", and turn on **Start API** (allows plugins) (1). You are set when the status says the API is running (2). The port number (usually 8001) is shown there too.

![VTS settings: the API switch is on and the status says the API is running](docs/images/step1-vts-api.png)

**2. Press Connect, then allow it in VTS**

Open `brow-fix.html` and press **Connect** (1). When it says it is waiting for approval in VTS (2), **switch to the VTube Studio window** and click **Allow** in the popup (3).

> The approval popup appears **in VTS, not in the browser**. If you keep looking at the browser, you will miss it. From the second time on, it connects automatically.

![The Connect button, the waiting-for-approval message, and the approval popup in VTS](docs/images/step2-connect.png)

**3. Check the brow and smile inputs**

If `Brows` is chosen in the brow boxes (1) and `MouthSmile` in the smile box (2), you are set. If not, choose them from the boxes.

![Brows in the brow boxes and MouthSmile in the smile box](docs/images/step3-inputs.png)

**4. In the VTS model settings, replace the input of Brow Form**

Change the IN of "Brow Form Left" to `KomariBrowFixL`, and the IN of "Brow Form Right" to `KomariBrowFixR` (1).

![VTS model settings: the IN of Brow Form Left set to KomariBrowFixL](docs/images/step4-vts-brow-form.jpg)

**5. Adjust Strength while smiling**

While smiling, move **Strength** (1) until your brows no longer look troubled when you smile.

![The Strength slider and a smiling model without troubled brows](docs/images/step5-strength.jpg)

#### Notes

- At 0%, Strength does nothing. At 100% the brows become fully neutral at your biggest smile. Above 100%, even a light smile brings them back firmly. **Effect** shows how much the brows are being pulled toward neutral right now.
- The brow boxes are placed where you see each brow on the screen. The box on the left of the screen sends to `KomariBrowFixR` (the model's right brow), and the box on the right sends to `KomariBrowFixL` (the model's left brow). The name is shown under each box.
- When you raise one brow, the brow and the box for that input glow. If your model has only one brow input, you can choose the same input for both boxes.
- `Brows` and `MouthSmile` are chosen automatically only if VTS has them and you have not chosen that box yourself. Once you choose a box, your choice is saved.

#### Advanced settings

| Item | Description |
|---|---|
| Neutral | Where each brow goes when you smile. Set per brow. Defaults to the input's default value, and resets when you choose a different input |
| Input / Output / Smile bars | The value of the chosen input and the value sent to the model. The line on a brow bar is the neutral value; the line on the smile bar is the threshold |
| Threshold | The smile has to go above this value before the effect starts. Raise it if your brows move even with a straight face |
| Smoothing | Smooths changes in the effect. Higher is smoother but reacts more slowly |
| Port | The port number shown in the VTube Studio settings |

#### Troubleshooting

- **"Can't connect"**: Check that VTube Studio is running, that **Start API** is on, and that the port number matches the one in the VTS settings. The tool keeps retrying until it connects.
- **"Not allowed"**: Press **Connect** again and click **Allow** in the VTS popup.
- **"was not found in VTS"**: The input you chose is no longer in VTS. Press **Refresh list** and choose again.
- **Nothing is sent**: Choose both brow inputs and the smile input. A brow and the smile cannot use the same input.

### Keep the browser from pausing this page (one-time setup)

- **You can minimize the browser.** But **do not close this tab**. If you close it, the brows go back to their original movement.
- The browser's memory-saving features may pause tabs you have not looked at for a while. To prevent this, add this file as an exception. Copy the URL from the address bar of the tab where `brow-fix.html` is open (it looks like `file:///C:/...brow-fix.html`).
- **Edge (Sleeping tabs)**: "…" (Settings and more) at the top right → More tools → Performance. In the panel that opens, click "…" at its top right (1) and choose "Manage performance settings" to open the Performance settings page. Under "Never put these sites to sleep", click **Add** (2), paste the URL, and click **Add**.

  ![Edge Performance: the "…" at the top right of the panel, and the Add button](docs/images/browser-edge-performance.png)
- **Chrome (Memory Saver)**: "⋮" at the top right → More tools → Performance. Under "Always keep these sites active", click **Add**, choose "Add sites manually", paste the URL, and click **Add**.
- In both browsers you can also reach the same page from Settings → Performance (in Edge, Settings → System and performance → Performance).
- If you can't add it, turn off "Sleeping tabs" in Edge or "Memory Saver" in Chrome on the same page.

### Report a problem / ask a question

Please use Discord (https://discord.gg/hSgfpEv7nt). You can also open it from "Report a problem / ask a question (Discord)" at the bottom of the screen.

### Terms of use

The full text is in [LICENSE](LICENSE) (Japanese and English). Summary:

- You may use it freely and at no cost, in both personal and commercial streams. You may also freely publish recordings, archives, and clips of those streams (monetized ones too).
- No credit is required, but it is appreciated.
- You may modify it for your own use. You may not give a modified version to others.
- Redistributing, selling, or including it in a paid service or product is prohibited.
- The only official sources are GitHub (https://github.com/fbenimaru-design/vts-brow-fix) and Discord (https://discord.gg/hSgfpEv7nt), and it is free. If you see it being sold, that copy is unofficial.
- These terms may change without notice. The latest terms are in LICENSE in this repository.

### Disclaimer

- This tool is provided as is, without any warranty. The author is not responsible for any damage resulting from its use.
- This is an unofficial tool for VTube Studio and is not affiliated with the developer of VTube Studio.

© Benimaru Umiushi
