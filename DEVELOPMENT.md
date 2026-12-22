# Smart Image Sorter - Development

通常利用ではこの文書の作業は不要です。

## 1. 通常ビルド

Windowsで:

```bat
setup-and-build.bat
```

初回セットアップでは、固定バージョンのTransformers.js / ONNX Runtime Web、TinyCLIPの `config.json` / `preprocessor_config.json` / LICENSEを取得します。

配布用の `vision_model_quantized.onnx` とラベルEmbeddingはリポジトリへコミット済みで、通常ビルドでは再生成しません。

アセット取得済みなら:

```bat
build-standalone.bat
```

## 2. カテゴリ / prototypeを追加・変更する

編集対象:

```text
data/fixed-label-prototypes.json
```

例:

```json
{
  "key": "music_instrument",
  "ja": "楽器",
  "en": "Musical instruments",
  "recommended": false,
  "group": "more",
  "prototypes": [
    "a photo of a musical instrument",
    "a photo of a guitar",
    "a photo of a piano"
  ]
}
```

変更後:

```bat
dev-update-label-embeddings.bat
```

更新されるファイル:

```text
data/fixed-label-embeddings.tinyclip-int8.generated.json
```

この生成物もコミットしてください。

### 重要

カテゴリ変更だけなら `vision_model_quantized.onnx` の再生成は不要です。画像側とテキスト側が同じTinyCLIPのEmbedding空間を使うため、ラベル側Embeddingだけ更新します。

通常ビルドは次の整合性を検査し、不一致なら停止します。

- カテゴリ数
- keyと順序
- 日本語 / 英語ラベル
- prototype数
- prototype文字列と順序
- 各vectorが512次元か

## 3. vision-onlyモデル自体を再抽出する

通常は不要です。TinyCLIPモデルを差し替える場合に限って:

```bat
dev-reextract-vision-model.bat
```

この処理では **uv + Python + onnx** を使用し、プロジェクト内に `.venv-onnx` を作成します。

出力:

```text
models/TinyCLIP-ViT-8M-16-Text-3M-YFCC15M-ONNX/onnx/vision_model_quantized.onnx
```

SHA-256が変わった場合は、少なくとも以下を更新してください。

- `model-manifest.json`
- `tools/setup-assets.ps1`
- `tools/build-standalone.ps1`
- `.github/workflows/build-standalone.yml`
- `.github/workflows/deploy-pages.yml`
- `.github/workflows/preview.yml`
- `.github/workflows/release.yml`
- `README.md` / `README.ja.md`
- `APP_SPEC.md`
- `THIRD_PARTY_NOTICES.md`

## 4. Git管理方針

正式リリース用の8.5MB ONNXは通常Gitで管理します。

```text
models/.../onnx/vision_model_quantized.onnx
```

以下は開発時のみ取得し、Git管理しません。

```text
models/.../onnx/model_quantized.onnx
models/.../tokenizer.json
models/.../tokenizer_config.json
models/.../special_tokens_map.json
models/.../merges.txt
models/.../vocab.json
.venv-onnx/
```

## 5. 回帰テスト

カテゴリやprototypeを変更したら:

```bat
check-regression-dataset.bat -Strict
```

その後 `index.html#accuracy-test` で同じサンプルセットを実行して比較します。

データセットレビューでは、採用・除外・正解カテゴリ変更・リセットを記録できます。変更後は回帰テストを再実行してください。

## 6. 作業状態の保存・復元

通常画面は `smart-image-sorter.work-session.v1` を localStorage に保存します。これはアプリのリリース番号ではなく、保存データ形式のschema識別子です。

保存対象はカテゴリ・厳しさ・ファイル識別情報・分類結果・要確認・手動修正・処理失敗状態です。画像本体と画像ごとのEmbeddingは保存しません。見本から作ったカテゴリは、任意項目 `customCategories` に名前・しきい値・見本Embeddingの平均（512次元）を保存します。手動分類の値には `__review__` と `__excluded__` も使います。これらを含む作業JSONは、対応前の版では読み込めません。

## 7. ZIP衝突対策の確認ポイント

最終ZIP pathはサニタイズ後・大文字小文字を区別せず一意になる必要があります。少なくとも次を確認してください。

- `foo.jpg`, `foo.jpg`, `foo_2.jpg`
- `A.JPG`, `a.jpg`
- `a:b.jpg`, `a?b.jpg`
- 750MBを超えて分割したときも、全ZIPを通して一意であること

## 8. リリース前チェック

- `app.config.json` と画面のversionが一致する
- model SHA-256がmanifest / scripts / READMEと一致する
- fixed category definitions と生成済みlabel embeddingsが一致する
- 日本語 / 英語の翻訳キーが一致する
- 重複IDがない
- 単一HTMLに未置換placeholderが残らない
- CSPが外部runtime通信を許可しない
- PC幅と主要スマホ幅で横スクロールが発生しない
- 一括変更の確認ダイアログが現在の言語で表示される
- 要確認0件時にreview-only導線が残らない
- 処理失敗画像がZIPへ混入しない
- 仕分けがWeb Workerで動き、画面側の処理と結果が一致する（`scripts/worker.browser.cjs`）
- 直前の版の作業JSONを読み込める
- `main` pushでPages workflowが起動する
- `assets/screenshot-en.png` / `assets/screenshot-ja.png` が現行UIと一致する

## 9. バージョン更新とGitHub Release

1. `app.config.json` のバージョンを上げ、テンプレートの `buildVersion` と `footerVersion`、画面例、仕様、日英README、オフライン確認手順、CHANGELOG、`docs/releases/v<バージョン>.md` を更新します。ワークフロー内のバージョン変更は不要です。
2. セットアップ後、PowerShellで `./tools/build-standalone.ps1 -OutputPath ./dist/index.html` を実行し、`node --test tests/release-contract.test.cjs` と `./tools/package-release.ps1` を実行します。PRの **Validate standalone HTML** でも配布候補を検証します。PRではタグやReleaseを作成しません。
3. `main` でバージョンが上がると **Publish versioned GitHub Release** が自動実行されます。Pagesの公開とは別です。公開後はタグがそのコミットを指すこと、HTML・ZIP・`SHA256SUMS.txt` の3点とチェックサムを確認します。
4. 途中で失敗した場合は、タグ、公開済みReleaseと下書き、現在の `main` を先に確認します。別コミットのタグや未完了の下書きは上書きしません。元のコミットが引き続き `main` の先頭なら同じ処理を再実行できます。手動実行も `main` 専用で、バージョンの更新有無にかかわらず未公開の版を検証します。

## 10. 見本カテゴリのスコア

画像どうしの類似度は、画像とカテゴリ文の類似度よりずっと高くなります。そのまま比べると見本カテゴリがほぼ常に勝つため、`rankFromEmbedding` では内蔵カテゴリの最高スコアを基準に `20 × (見本との類似度 − しきい値)` を加減します。

しきい値は次の2つの中間です。

- 無関係な写真の平均との類似度の上位側: `0.55 + 0.055 × log2(見本の枚数)`（8枚で頭打ち）
- 見本1枚と、残りの見本の平均との類似度（全見本の平均）

Wikimedia Commonsの220枚（22カテゴリ × 10枚）で、対象カテゴリを除いたおすすめカテゴリと一緒に判定した結果です。

| 見本 | 同種を検出 | 同種が要確認 | 無関係を誤検出 |
| --- | --- | --- | --- |
| 2枚 | 67% | 17% | 11.7% |
| 3枚 | 65% | 18% | 5.4% |
| 5枚 | 62% | 21% | 3.1% |

モデルを差し替えた場合は、係数を測り直してください。

## 11. AI処理のWeb Worker

`loadModels` は `modelWorkerSource` で作ったWorkerを起動します。中身は `loadModelInThread` や `embedImage` など、画面側と同じ関数を文字列にしたものです。これらの関数から新しい変数や関数を参照するときは、`modelWorkerSource` にも追加してください。追加し忘れるとWorkerの読み込みに失敗し、画面側の処理に切り替わるため、`worker.browser.cjs` で確認します。

Safari系は `file://` のWorkerを拒否することがあります。その場合も画面側の処理で仕分けできます。

仕分けでは `workerLimit` の台数まで、`runClassification` が1台ずつ追加します。上限の4台は、次の測定から決めました（Core i5-1345U、1200万画素のJPEG 48枚、Chromium）。同じPCでも発熱などで速度が大きく変わるため、2つの状態を分けて載せています。

| 台数 | 1枚あたり（速い状態） | 1枚あたり（遅い状態） | メモリの最大 |
| --- | --- | --- | --- |
| 1 | 368 ms | 1228 ms | 約1.3 GB |
| 2 | 330 ms | 631 ms | 約1.6〜1.7 GB |
| 3 | 187 ms | 507 ms | 約2.1〜2.5 GB |
| 4 | 205 ms | 414 ms | 約2.3〜2.5 GB |
| 6 | 171 ms | 360 ms | 約2.6〜3.4 GB |

メモリはページ全体の値で、画像を追加しただけの状態で約0.7 GBです。

## Release verification note

Generated HTML verification checks the five template placeholders owned by this project explicitly. Do not use a broad `__[A-Z0-9_]+__` scan against the final standalone HTML; it can flag unrelated double-underscore tokens and does not identify which build placeholder is actually unresolved. The builder itself now fails with the exact placeholder name if one of the five replacements is missing.


## Metadata and Results regression tests

Run the dependency-free Node.js suite (Node 22 or newer):

```sh
node --test tests/result-workflow.test.cjs
```

The suite evaluates actual application functions and a full-script minimal DOM harness with synthetic metadata. It covers intake/restore identity, schema-v1 compatibility, search/filter/paging, displayed selection, review navigation, late callbacks, JA/EN switching, safe empty states, session privacy, original-byte ZIP scope/collisions/splitting, exclusion, undo history, dropped folders, example-based categories, category updates, worker scheduling and fallback, CSV/JSON scope, translation parity, IDs, CSP, and script syntax. It does not decode images, execute TinyCLIP, use a browser, or prove mobile layout/real folder-picker behavior.

Repeat against each generated output, for example in PowerShell:

```powershell
$env:SORTER_HTML = (Resolve-Path ./index.html).Path
node --test tests/result-workflow.test.cjs
Remove-Item Env:SORTER_HTML
```

For browser QA, build `dist/index.html` and run these scripts with Playwright and Chromium available (set `CHROMIUM_PATH` if necessary). They use synthetic images. The review flow checks the actual SVG geometry inside each circle, including the pending and failed states. The footer test compares the license text in Help with the setup files. The image tools test drops a real folder on a `file://` page through the Chromium protocol, then covers the viewer, exclusion, example-based categories and split ZIPs. The worker test compares results and pauses with several workers, one worker and none over `file://` and HTTP; set `SORTER_BROWSER=firefox` to repeat it in Firefox.

```sh
node scripts/startup.browser.cjs
node scripts/sorter-flow.browser.cjs
node scripts/session-actions.browser.cjs
node scripts/review-flow.browser.cjs
node scripts/mobile-footer.browser.cjs
node scripts/image-tools.browser.cjs
node scripts/worker.browser.cjs
```

Also check real folder-picker metadata and restore on target devices. The existing accuracy suite remains required for changes to model/categories/classification behavior.
