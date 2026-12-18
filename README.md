# 困り眉ストッパー（VTube Studio用）

笑顔の量に応じて左右の眉を中立値へ寄せた値を、カスタムパラメータ `KomariBrowFixL`（左）・`KomariBrowFixR`（右）としてVTSに送るツール。

- 本体は **`brow-fix.html` の1ファイルだけ**。ダブルクリックでChrome/Edgeから開く。インストール・ネット接続は不要。
- 画面の「使い方」ボタンはこのREADMEを開く。
- 画面は日本語と英語に対応（右上で切り替え）。English instructions: see [English](#english).

> **公式の配布は GitHub（<https://github.com/fbenimaru-design/vts-brow-fix>）と Discord（<https://discord.gg/hSgfpEv7nt>）のみ、無料です。有料で売られている場合は非公式です。**

## ダウンロード

- 最新版：[komari-brow-fix.zip](https://github.com/fbenimaru-design/vts-brow-fix/releases/latest/download/komari-brow-fix.zip)（[リリース一覧](https://github.com/fbenimaru-design/vts-brow-fix/releases)）
- zipを展開し、中の `brow-fix.html` を開く。更新するときは、新しい `brow-fix.html` で上書きする（設定と許可はブラウザに残る）。
- zipの中の `manual-ja.pdf` は、画像入りの使い方（このREADMEと同じ内容）。

## 使い方

### STEP 1　VTSでAPIをオンにする

1. VTSの設定を開く（左上の歯車）
2. 下へスクロールして「VTube Studio Plugins」の欄を出す
3. 「**APIの起動（プラグインを許可）**」をONにする ①
4. 「APIが起動中です。」と出ればOK ②

![VTSの設定：APIの起動（プラグインを許可）がON、ステータスはAPIが起動中です](docs/images/step1-vts-api.png)

### STEP 2　接続して、VTSで許可する

1. `brow-fix.html` をChromeかEdgeで開く
2. 「**接続**」を押す ①
3. 「VTSで許可を待っています」と出る ②
4. **VTSの画面に切り替える**
5. 「**許可する**」を押す ③

> **許可の画面はVTSに出ます。ブラウザには出ません。**
> 2回目からは自動でつながります。

![「接続」ボタン、許可を待っている表示、VTSの画面に出る許可のポップアップ](docs/images/step2-connect.png)

### STEP 3　眉と笑顔の入力を確かめる

1. 眉の欄が `Brows` になっている ①
2. 笑顔の欄が `MouthSmile` になっている ②
3. 違うときは、欄から選ぶ

![眉の欄のBrowsと笑顔の欄のMouthSmile](docs/images/step3-inputs.png)

### STEP 4　VTSで眉の入力を差し替える

1. VTSのモデル設定を開く
2. 「Brow Form Left」の IN を `KomariBrowFixL` にする ①
3. 「Brow Form Right」の IN を `KomariBrowFixR` にする

![VTSのモデル設定：Brow Form LeftのINをKomariBrowFixLにしたところ](docs/images/step4-vts-brow-form.jpg)

### STEP 5　笑いながら「強さ」を合わせる

1. 笑顔を作る
2. 「**強さ**」のバーを動かす ①
3. 笑っても眉が困らないところで止める

![「強さ」のバーと、笑っても困り眉にならないモデル](docs/images/step5-strength.jpg)

これで完了です。

### 補足

- 「強さ」
  - 0%：何もしない
  - 100%：満面の笑みで、眉が中立に戻る
  - 100%より上：軽い笑顔でもしっかり戻す
- 「効き具合」：いま眉をどれだけ戻しているか
- 眉の欄は、画面で見たままの位置
  - 左の欄 → `KomariBrowFixR`（モデルの右眉）
  - 右の欄 → `KomariBrowFixL`（モデルの左眉）
- 片眉を上げると、その側の眉と欄が光る
- 眉の入力が1つだけのモデルは、両方の欄に同じ入力を選んでよい
- 自分で選んだ欄は、次に開いたときもそのまま

### 詳細設定

| 項目 | 何をするか | いつ動かすか |
|---|---|---|
| 中立値 | 笑ったときに眉を戻す位置（眉ごと） | 戻った眉の高さが合わないとき |
| 閾値 | 笑顔がこの値を超えると効き始める | 真顔でも眉が動くとき（上げる） |
| スムージング | 効き具合の変化をなめらかにする | 眉がカクつくとき（上げる）。上げすぎると反応が遅れる |
| ポート | VTSの設定に出ているポート番号 | VTSのポート番号を変えたとき |

- バーの線：眉のバーは中立値、笑顔のバーは閾値
- 中立値の初期値は、その入力の初期値。入力を選び直すと初期値に戻る

### うまくいかないとき

| 出る表示 | やること |
|---|---|
| 接続できません | VTSが起動しているか、「APIの起動」がONか、ポート番号が同じかを見る。自動でつなぎ直す |
| 許可されませんでした | 「接続」をもう一度押して、VTSで「許可する」を押す |
| 見つかりません | 「一覧を更新」を押して、選び直す |
| （送信が始まらない） | 眉2つと笑顔をすべて選ぶ。眉と笑顔に同じ入力は選べない |

## ブラウザがこのページを止めないようにする（はじめに1回だけ）

- ブラウザは**最小化してかまいません**。
- **このタブは閉じないでください。** 閉じると眉は元の動きに戻ります。
- ブラウザは、しばらく見ていないタブを止めることがあります。止めないように、このページを登録します。

### Edge の場合

1. `brow-fix.html` のタブで、アドレスバーのURLをコピーする（`file:///C:/...brow-fix.html` の形）
2. 右上の「…」→「その他のツール」→「パフォーマンス」を開く
3. 出てきたパネルの右上の「…」①→「パフォーマンス設定の管理」を選ぶ
4. 「これらのサイトを常にアクティブな状態に保つ」の「サイトの追加」を押す ②
5. URLを貼り付けて「追加」を押す

![Edgeのパフォーマンス：パネルの右上の「…」と、「サイトの追加」](docs/images/browser-edge-performance.png)

### Chrome の場合

1. `brow-fix.html` のタブで、アドレスバーのURLをコピーする
2. 右上の「︙」→「その他のツール」→「パフォーマンス」を開く
3. 「常にアクティブにするサイト」の「追加」→「サイトを手動で追加」を選ぶ
4. URLを貼り付けて「追加」を押す

### 登録できないとき

- 「設定」→「パフォーマンス」からも同じ画面を開ける（Edgeは「設定」→「システムとパフォーマンス」→「パフォーマンス」）
- それでもだめなら、同じ画面で Edge の「スリープ中のタブ」、Chrome の「メモリセーバー」をオフにする

## 不具合の報告・質問

Discord（<https://discord.gg/hSgfpEv7nt>）へどうぞ。画面の下の「不具合の報告・質問（Discord）」からも開けます。

## 利用規約

全文は [LICENSE](LICENSE)（日本語・英語）。要約：

- 個人の配信・商用の配信のどちらでも、無料で自由に使えます。配信の録画・アーカイブ・切り抜き動画も自由に公開できます（収益化も可）。
- クレジット表記は不要です。書いてもらえるとうれしいです。書くときは、配信の概要欄などに次のように書いてください。

  ```
  困り眉ストッパー（べにまる海牛）
  https://github.com/fbenimaru-design/vts-brow-fix
  ```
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
2. `npm run release` を実行する。`release/komari-brow-fix.zip`（`brow-fix.html`・`README.md`・`LICENSE`・`manual-ja.pdf`・`manual-en.pdf`）ができる。PDFは先に `node tools/make-manual-pdf.js` で作り直しておく。
3. zipのファイル名にバージョン番号は入れない。GitHubのReleaseに毎回同じ名前で添付すると、`releases/latest/download/komari-brow-fix.zip` がいつも最新版を指す。

### 顔の線画を差し替えるとき

1. `assets/` の `face.webp`（眉なし）・`brow-screen-left.webp`・`brow-screen-right.webp` を置き換える。3枚とも同じキャンバスサイズ（いまは 1205×1525）にする。
2. `node tools/embed-assets.js` を実行する。画像が Base64 で `brow-fix.html` に埋め込まれる（埋め込みが古いままだとテストが失敗する）。
3. 眉の位置・角度は `brow-fix.html` の `BROW_ART`（線画のピクセル単位）で調整する。キャンバスサイズを変えたときは `FACE_ART` と、CSSの `.face-art` の `aspect-ratio` も合わせる。眉の欄は線画の上の透明な部分（いまは上から 240px）に置いている。

### ブラウザの画面の文言について

画面の文言は、Edgeは[Microsoftのサポート記事](https://support.microsoft.com/ja-JP/edge/learn-about-performance-features-in-microsoft-edge)、ChromeはMac版Chrome 159の日本語設定画面で確認した（2026年12月時点）。「その他のツール」から開く道順は、Windowsの実機で確認した。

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
| `tools/make-social-preview.js` | GitHub の Social preview（SNSで共有したときの画像、1280×640）を `release/social-preview.png` に作る。絵は `assets/face.webp` に眉の画像を重ねたもの。出力はリポジトリに入れない |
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
- `manual-en.pdf` in the zip is an illustrated guide with the same content as this README.

### How to use

The pictures show the Japanese screen.

#### STEP 1　Turn on the API in VTS

1. Open the VTS settings (gear icon at the top left)
2. Scroll down to "VTube Studio Plugins"
3. Turn on **Start API** (allow plugins) (1)
4. You are set when the status says the API is running (2)

![VTS settings: the API switch is on and the status says the API is running](docs/images/step1-vts-api.png)

#### STEP 2　Connect, then allow it in VTS

1. Open `brow-fix.html` in Chrome or Edge
2. Press **Connect** (1)
3. It says it is waiting for approval in VTS (2)
4. **Switch to the VTS window**
5. Click **Allow** (3)

> **The approval popup appears in VTS, not in the browser.**
> From the second time on, it connects automatically.

![The Connect button, the waiting-for-approval message, and the approval popup in VTS](docs/images/step2-connect.png)

#### STEP 3　Check the brow and smile inputs

1. The brow boxes show `Brows` (1)
2. The smile box shows `MouthSmile` (2)
3. If not, choose them from the boxes

![Brows in the brow boxes and MouthSmile in the smile box](docs/images/step3-inputs.png)

#### STEP 4　Replace the brow inputs in VTS

1. Open the VTS model settings
2. Set the IN of "Brow Form Left" to `KomariBrowFixL` (1)
3. Set the IN of "Brow Form Right" to `KomariBrowFixR`

![VTS model settings: the IN of Brow Form Left set to KomariBrowFixL](docs/images/step4-vts-brow-form.jpg)

#### STEP 5　Adjust Strength while smiling

1. Smile
2. Move the **Strength** slider (1)
3. Stop where your brows no longer look troubled

![The Strength slider and a smiling model without troubled brows](docs/images/step5-strength.jpg)

You are done.

#### Notes

- **Strength**
  - 0%: does nothing
  - 100%: at your biggest smile, the brows go back to neutral
  - Above 100%: even a light smile brings them back firmly
- **Effect**: how much the brows are being pulled back right now
- The brow boxes are placed where you see each brow on the screen
  - Left box → `KomariBrowFixR` (the model's right brow)
  - Right box → `KomariBrowFixL` (the model's left brow)
- When you raise one brow, that brow and its box glow
- If your model has only one brow input, choose the same input for both boxes
- Your choices are kept the next time you open it

#### Advanced settings

| Item | What it does | When to change it |
|---|---|---|
| Neutral | Where each brow goes back to when you smile | When the brow height after smiling looks off |
| Threshold | The effect starts once the smile goes above this value | When your brows move even with a straight face (raise it) |
| Smoothing | Smooths changes in the effect | When the brows look jumpy (raise it). Too high makes it slow |
| Port | The port number shown in the VTS settings | When you changed the port in VTS |

- Lines on the bars: the neutral value on a brow bar, the threshold on the smile bar
- Neutral starts at the input's default value, and resets when you choose a different input

#### Troubleshooting

| Message | What to do |
|---|---|
| Can't connect | Check that VTS is running, **Start API** is on, and the port number matches. It keeps retrying |
| Not allowed | Press **Connect** again and click **Allow** in VTS |
| was not found in VTS | Press **Refresh list** and choose again |
| (Nothing is sent) | Choose both brows and the smile. A brow and the smile cannot use the same input |

### Keep the browser from pausing this page (one-time setup)

- **You can minimize the browser.**
- **Do not close this tab.** If you close it, the brows go back to their original movement.
- Browsers may pause tabs you have not looked at for a while. Add this page as an exception.

#### Edge

1. Copy the URL from the address bar of the `brow-fix.html` tab (it looks like `file:///C:/...brow-fix.html`)
2. "…" at the top right → More tools → Performance
3. In the panel, click "…" at its top right (1) → "Manage performance settings"
4. Under "Never put these sites to sleep", click **Add** (2)
5. Paste the URL and click **Add**

![Edge Performance: the "…" at the top right of the panel, and the Add button](docs/images/browser-edge-performance.png)

#### Chrome

1. Copy the URL from the address bar of the `brow-fix.html` tab
2. "⋮" at the top right → More tools → Performance
3. Under "Always keep these sites active", click **Add** → "Add sites manually"
4. Paste the URL and click **Add**

#### If you can't add it

- You can also open the same page from Settings → Performance (in Edge, Settings → System and performance → Performance)
- If that doesn't work, turn off "Sleeping tabs" in Edge or "Memory Saver" in Chrome on the same page

### Report a problem / ask a question

Please use Discord (<https://discord.gg/hSgfpEv7nt>). You can also open it from "Report a problem / ask a question (Discord)" at the bottom of the screen.

### Terms of use

The full text is in [LICENSE](LICENSE) (Japanese and English). Summary:

- You may use it freely and at no cost, in both personal and commercial streams. You may also freely publish recordings, archives, and clips of those streams (monetized ones too).
- No credit is required, but it is appreciated. If you want to credit it, write this in your stream description, for example:

  ```
  Komari Brow Stopper by Benimaru Umiushi
  https://github.com/fbenimaru-design/vts-brow-fix
  ```
- You may modify it for your own use. You may not give a modified version to others.
- Redistributing, selling, or including it in a paid service or product is prohibited.
- The only official sources are GitHub (https://github.com/fbenimaru-design/vts-brow-fix) and Discord (https://discord.gg/hSgfpEv7nt), and it is free. If you see it being sold, that copy is unofficial.
- These terms may change without notice. The latest terms are in LICENSE in this repository.

### Disclaimer

- This tool is provided as is, without any warranty. The author is not responsible for any damage resulting from its use.
- This is an unofficial tool for VTube Studio and is not affiliated with the developer of VTube Studio.

© Benimaru Umiushi
