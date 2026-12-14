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

保存対象はカテゴリ・厳しさ・ファイル識別情報・分類結果・要確認・手動修正・処理失敗状態です。画像本体と画像Embeddingは保存しません。

## 7. ZIP衝突対策の確認ポイント

最終ZIP pathはサニタイズ後・大文字小文字を区別せず一意になる必要があります。少なくとも次を確認してください。

- `foo.jpg`, `foo.jpg`, `foo_2.jpg`
- `A.JPG`, `a.jpg`
- `a:b.jpg`, `a?b.jpg`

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
- `main` pushでPages workflowが起動する
- `assets/screenshot-en.png` / `assets/screenshot-ja.png` が現行UIと一致する

## 9. バージョン更新とGitHub Release

1. `app.config.json` のバージョンを上げ、テンプレートの `buildVersion` と `footerVersion`、画面例、仕様、日英README、オフライン確認手順、CHANGELOG、`docs/releases/v<バージョン>.md` を更新します。ワークフロー内のバージョン変更は不要です。
2. セットアップ後、PowerShellで `./tools/build-standalone.ps1 -OutputPath ./dist/index.html` を実行し、`node --test tests/release-contract.test.cjs` と `./tools/package-release.ps1` を実行します。PRの **Validate standalone HTML** でも配布候補を検証します。PRではタグやReleaseを作成しません。
3. `main` でバージョンが上がると **Publish versioned GitHub Release** が自動実行されます。Pagesの公開とは別です。公開後はタグがそのコミットを指すこと、HTML・ZIP・`SHA256SUMS.txt` の3点とチェックサムを確認します。
4. 途中で失敗した場合は、タグ、公開済みReleaseと下書き、現在の `main` を先に確認します。別コミットのタグや未完了の下書きは上書きしません。元のコミットが引き続き `main` の先頭なら同じ処理を再実行できます。手動実行も `main` 専用で、バージョンの更新有無にかかわらず未公開の版を検証します。

## Release verification note

Generated HTML verification checks the five template placeholders owned by this project explicitly. Do not use a broad `__[A-Z0-9_]+__` scan against the final standalone HTML; it can flag unrelated double-underscore tokens and does not identify which build placeholder is actually unresolved. The builder itself now fails with the exact placeholder name if one of the five replacements is missing.


## Metadata and Results regression tests

Run the dependency-free Node.js suite (Node 22 or newer):

```sh
node --test tests/result-workflow.test.cjs
```

The suite evaluates actual application functions and a full-script minimal DOM harness with synthetic metadata. It covers intake/restore identity, schema-v1 compatibility, search/filter/paging, displayed selection, review navigation, late callbacks, JA/EN switching, safe empty states, session privacy, original-byte ZIP scope/collisions/size limit, CSV/JSON scope, translation parity, IDs, CSP, and script syntax. It does not decode images, execute TinyCLIP, use a browser, or prove mobile layout/real folder-picker behavior.

Repeat against each generated output, for example in PowerShell:

```powershell
$env:SORTER_HTML = (Resolve-Path ./index.html).Path
node --test tests/result-workflow.test.cjs
Remove-Item Env:SORTER_HTML
```

For browser QA, build `dist/index.html` and run these scripts with Playwright and Chromium available (set `CHROMIUM_PATH` if necessary). They use synthetic images. The review flow checks the actual SVG geometry inside each circle, including the pending and failed states. The footer test compares the license text in Help with the setup files.

```sh
node scripts/startup.browser.cjs
node scripts/sorter-flow.browser.cjs
node scripts/session-actions.browser.cjs
node scripts/review-flow.browser.cjs
node scripts/mobile-footer.browser.cjs
```

Also check real folder-picker metadata and restore on target devices. The existing accuracy suite remains required for changes to model/categories/classification behavior.
