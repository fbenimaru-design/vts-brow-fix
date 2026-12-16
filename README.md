# 困り眉ストッパー（VTube Studio用）

笑顔の量に応じて左右の眉を中立値へ寄せた値を、カスタムパラメータ `KomariBrowFixL`（左）・`KomariBrowFixR`（右）としてVTSに送るツール。

- 配布物は **`brow-fix.html` の1ファイルだけ**。ダブルクリックでChrome/Edgeから開く。インストール・ネット接続は不要。
- 使い方はHTML内に表示される。

## 使う人へ：ブラウザがこのページを止めないようにする

- ブラウザは**最小化してかまいません**。ただし、**このタブは閉じないでください**。閉じると眉は元の動きに戻ります。
- ブラウザの省メモリ機能は、しばらく見ていないタブを止めることがあります。止められないように、このファイルを例外に登録します。登録するURLは、ページ内の「使い方」にある欄からコピーできます（`file:///C:/...brow-fix.html` の形です）。
- **Edge（スリープ中のタブ）**：右上の「…」（設定など）→「設定」→「システムとパフォーマンス」→「パフォーマンス」→「これらのサイトを常にアクティブに保つ」の「サイトの追加」を押し、URLを貼り付けて「追加」を押す。
- **Chrome（メモリセーバー）**：右上の「︙」→「設定」→「パフォーマンス」→「常にアクティブにするサイト」の「追加」→「サイトを手動で追加」を選び、URLを貼り付けて「追加」を押す。
- うまく登録できないときは、同じ画面でEdgeの「スリープ中のタブ」またはChromeの「メモリセーバー」をオフにする。

画面の文言は、Edgeは[Microsoftのサポート記事](https://support.microsoft.com/ja-JP/edge/learn-about-performance-features-in-microsoft-edge)、ChromeはMac版Chrome 159の日本語設定画面で確認した（2026年12月時点）。

## 開発者向け

```bash
npm install          # ws と playwright（テスト用のみ）
npm test             # 単体テスト + モックVTS + Chromeでのfile:// E2E
npm run mock         # 手動確認用：ws://localhost:8001 にモックVTSを立てる（笑顔と眉が自動で動く）
```

- E2EはインストールされたGoogle Chromeを使う（`PW_CHANNEL` で変更可）。
- 「裏のタブ」のテストは実ウィンドウのChromeを数秒開く。開きたくない場合は `SKIP_HEADED=1 npm test`。
- スクリーンショットは `test/screenshots/` に出る。

## 構成

| ファイル | 内容 |
|---|---|
| `brow-fix.html` | 本体（CSS/JS込み、外部依存なし） |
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
