# Smart Image Sorter

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-smart-image-sorter/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-smart-image-sorter/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-smart-image-sorter/)
[![Local AI](https://img.shields.io/badge/processing-local%20AI-16624F)](#プライバシーと実行時通信)

[English README](README.md)

Smart Image Sorter は、最大500枚の画像をブラウザ内のAIで仕分けするツールです。判定に迷った画像を確認し、元画像をカテゴリ別のフォルダに分けて1つのZIPに保存できます。

選択した画像はアプリからサーバーへアップロードしません。分類・確認・作業状態・ZIP生成は端末内で処理します。

## 🚀 デモ

### [GitHub PagesでSmart Image Sorterを開く](https://ttomohisa.github.io/htmlapps-smart-image-sorter/)

GitHub Pagesから最初のHTMLを読み込んだ後、画像処理はブラウザ内で行われます。インストールやアカウント登録は不要です。

## スクリーンショット

### 日本語 UI

![Smart Image Sorterの日本語画面。画像の選択とカテゴリ設定](assets/screenshot-ja.png)

### English UI

![Smart Image Sorter English UI showing image selection and category settings](assets/screenshot-en.png)

## 主な機能

- **最大500枚をまとめて仕分け** — 画像を個別選択するだけでなく、フォルダごと追加できます。
- **固定カテゴリから必要なものだけ選択** — 最初はおすすめ8カテゴリがONで、内蔵カタログから必要なものだけ使えます。
- **迷った画像だけ確認** — 1位と2位が近い画像などを「要確認」に分け、前後へ移動しながら見直せます。
- **手動変更・一括変更** — 1枚ずつの変更と複数画像の一括変更に対応。一括変更前には確認ダイアログを表示します。
- **処理失敗を分離** — 壊れた画像などが1枚あっても残りの仕分けを継続し、失敗画像だけ再試行・除外できます。
- **元画像のままカテゴリ別ZIPへ保存** — 再圧縮せず、同名ファイルはカテゴリ内で安全に重複回避します。
- **作業を自動保存・復元** — 「前回の作業を復元」を押し、同じ画像を選び直すと、分類結果や手動の修正を復元できます。
- **単一HTML・完全ローカル処理** — TinyCLIP vision-only INT8、ラベルEmbedding、Transformers.js、ONNX Runtime Webを配布HTMLへ内包します。
- **日本語 / 英語UI** — 同じHTMLで切り替えられます。

## すぐに使う

### Webで使う

[GitHub Pagesのデモ](https://ttomohisa.github.io/htmlapps-smart-image-sorter/)を開き、画像を追加して2カテゴリ以上を選び、「仕分けを開始」を押します。

### Windowsで単一HTMLをビルドする

1. このリポジトリをダウンロードまたはクローンします。
2. 次を実行します。

```bat
setup-and-build.bat
```

3. 生成された `index.html` をブラウザで開きます。

初回だけ、固定バージョンのブラウザ用ランタイムとTinyCLIPのメタデータを取得します。配布用のvision-only INT8 ONNXモデルと事前計算済みラベルEmbeddingはリポジトリへ同梱済みです。

通常ビルドではPython、uv、ONNX Pythonパッケージは不要です。アセット取得済みなら次だけで再生成できます。

```bat
build-standalone.bat
```

## 使い方

AIデータの読み込み中も、画像やカテゴリを選んだり、ヘルプを開いたりできます。進み具合は、HTMLに含まれるAIデータのうち読み込めた割合です。読み込みが止まった場合は、ページを再読み込みして画像を選び直してください。

1. **画像を追加** — JPEG / PNG / WebP / AVIF、または画像を含むフォルダを選択します。スマホで写真を選べないときは「ファイルから選択」を試してください。
2. **カテゴリを選択** — 初期状態ではおすすめ8カテゴリがONです。今回の画像に必要なカテゴリだけ残します。2カテゴリ以上が必要です。
3. **仕分けを開始** — ローカルのTinyCLIP visionモデルで画像Embeddingを計算し、事前計算済みカテゴリEmbeddingと比較します。
4. **要確認の画像を見直す** — 一覧のまま修正するか、「1枚ずつ確認」で画像全体を大きく表示します。
5. **必要なら結果を修正** — 画像ごとに変更するか、複数の画像を選んでまとめて変更します。
6. **カテゴリ別ZIPをダウンロード** — 元画像を再圧縮せず、カテゴリごとにまとめて保存します。

### 「要確認」について

1位の一致度が低め、1位と2位が近い、またはその両方の場合に「要確認」へ回します。表示している一致度は、現在ONにしているカテゴリ候補の中での**相対スコア**であり、AIの正答確率そのものではありません。

「1枚ずつ確認」では上位候補を押すか、カテゴリを選んで「決定」を押すと次の画像に進みます。前後の画像に移って判断を保留したり、最後の1枚を含めて直前の判定を「元に戻す」でやり直したりできます。検索中は一致する画像だけが対象です。

カテゴリ別の枚数と絞り込みは、ZIPの保存先に合わせています。未確定の画像はカードにAIの候補が表示されていても「要確認」だけに数え、そのまま保存すると「要確認」フォルダに入ります。

### 処理できなかった画像

画像デコードや推論に失敗した画像は通常の結果と分けて表示します。ほかの画像の処理は続けます。カテゴリを2つ以上選ぶと、失敗した画像を1枚ずつ、またはまとめて再試行できます。一覧から外すこともできます。処理失敗画像はカテゴリ別ZIPには含まれません。

### 結果を検索

「ファイル名・フォルダで検索」で、分類済み・処理失敗の画像をファイル名または相対フォルダパスから探せます。前後の空白を除き、大文字・小文字を区別しない部分一致で検索します。記号も日本語もそのまま照合し、カテゴリ・要確認・処理失敗の絞り込みと組み合わせられます。未分類の画像は結果カードには表示しません。

一覧には検索結果を60枚ずつ表示します。PCの「表示中を選択」は現在表示している分類済みの画像だけを追加選択します。選択後に絞り込むと、選択総数と、そのうち非表示になった枚数が分かります。

「一括変更」と「AI候補で確定」は非表示の選択画像にも適用されます。実行前に対象枚数と手動の分類を上書きする枚数を確認できます。次の分類変更や作業の切り替え、再読み込みの前なら、「一括変更を元に戻す」で直前の一括操作前の分類と選択に戻せます。

「検索をクリア」で、現在のフィルターの検索前の表示に戻ります。検索語は一時的な表示状態で、言語切り替えでは保持し、画像の全消去・復元開始時にリセットします。自動保存や作業JSONには含めません。検索してもZIP・CSV・JSONの保存対象は変わらず、ZIPからは引き続き未分類・処理失敗の画像を除外します。

### 作業の自動保存・復元

ブラウザ内に保存するのは、カテゴリ選択、要確認の厳しさ、圧縮した分類結果、レビュー状態、手動修正、ファイル識別情報です。**画像本体と画像Embeddingは保存しません。**

「前回の作業を復元」または「作業データの管理」→「作業JSONを読み込む」を押し、同じ画像やフォルダを選び直します。相対パス（利用可能な場合）・ファイル名・サイズ・更新日時で照合します。バックアップには、結果一覧のJSONではなく「作業JSONを保存」を使ってください。作業を置き換える際は確認画面を表示し、置き換え前の内容をブラウザ内に退避します。退避したデータは「作業データの管理」から復元できます。選択中のカテゴリが0〜1個でも作業を復元できます。仕分けや再試行には2個以上必要です。画像の一部がまだ照合待ちでも、現在の編集内容と未復元の記録は自動保存・作業JSONに残ります。

仕分け中は画像の追加・削除、カテゴリと要確認設定の変更、処理失敗画像の再試行、作業復元ができません。変更する場合は一度仕分けを中止してください。ZIP作成中にカテゴリや表示言語を変えても、ZIPのフォルダ構成は作成開始時の分類結果に固定されます。

前回の自動保存を復元せず新しい画像で作業を始めた場合、上書き前に前回の保存データを退避します。別タブで保存内容が変更された場合は上書きを避けるため自動保存を停止し、作業JSONの保存を案内します。これは同時編集の競合を検知する仕組みであり、完全な排他制御ではありません。保存データを削除できなかった場合は成功と表示しません。作業JSONの生成と読み込みでは、同じ記録件数の上限を適用します。CSVでは数式として解釈されうるファイル名などの先頭に文字を補いますが、外部ソフトでの安全性は利用環境でも確認してください。

不正・破損した作業JSONは、現在の作業を置き換える前に検証して拒否します。部分復元中にカテゴリを変更した場合、未復元の記録は保持しつつ古い分類スコアを無効にするため、現在のカテゴリで再分類してください。自動判定の「要確認」は現在の設定で計算し直します。手動で「要確認」にした画像はそのまま残ります。自動保存に失敗した場合は画面に表示するため、作業JSONを手動で保存してください。

「作業データの管理」で「現在の自動保存を削除」を選んでも、置き換え前の作業は残ります。退避データがあるときは「置き換え前の作業を復元」や、両方を消す「保存データをすべて削除」も選べます。削除前に確認画面が開きます。

「画像をすべて外す」または「別の画像を仕分ける」を選んで確定すると、この作業の仕分け結果と自動保存を削除します。元の画像ファイルは消えません。後で再開したいときや、別のHTMLやブラウザに切り替えるときは、先に「作業JSONを保存」を選んでください。読み込みには、ブラウザでデータを保存できることと、十分な空き容量が必要です。

ZIPのチェックサムは画像ファイルのストリームから段階的に計算し、元のファイルを丸ごとメモリに複製せずにZIPを構築します。合計750MBの上限は維持しますが、端末によっては大量の画像で時間やメモリを要します。ZIP内の長いファイル名も、拡張子とUnicode文字を保って短縮します。ダウンロード用Blob URLは開始後60秒で解放します。

既知の相対パスが違う画像は、ファイル名・サイズ・更新日時が同じでも別々に保持します。パスとファイル名の大文字・小文字は保持し、パス中のバックスラッシュは区切り文字へ正規化します。同じ識別情報の再選択は重複追加しません。個別選択とフォルダ選択を混在させる場合は、相対パスのない画像と同一とは確認できないため、別の項目になることがあります。

既存のschema-v1作業JSONも、保存された元のファイル情報から照合できます。完全一致を優先し、パスがない場合は候補が一意かつ1対1に対応する場合だけ復元します。既知のパス同士が違う場合や候補が曖昧な場合は復元せず、元のフォルダを選び直すよう案内します。保存された1件を複数の画像に流用せず、識別のために画像本体やハッシュを読み込みません。

## GitHub Release

[GitHub Releases](https://github.com/ttomohisa/htmlapps-smart-image-sorter/releases) から、公開済みの単一HTML、同じHTMLと説明書・ライセンスをまとめたZIP、確認用の `SHA256SUMS.txt` を入手できます。今回の変更は [v1.1.0のリリースノート](docs/releases/v1.1.0.md) にまとめています。

`main` で `app.config.json` のバージョンが上がると、ビルドと検証の後、そのコミットにタグを付けてGitHub Releaseを公開します。PRからは公開しません。GitHub Pagesは別の処理で更新されるため、配布版より新しい場合があります。

マージ前の候補版は、**Validate standalone HTML** のActions成果物 `smart-image-sorter-release-candidate-...` から確認できます。最新のソースを確認するには、手元で生成した `index.html` または該当コミットのCIで生成した `dist/index.html` を使ってください。リポジトリ直下の `smart-image-sorter.html` は旧版です。GitHub ReleaseのHTMLに含まれるのは、そのタグまでの変更です。

Safari・Firefox・スマートフォン実機での画像分類や大容量ZIPなどは、自動検証とは別に確認が必要です。

## 固定カテゴリと開発時の追加方法

通常利用では、あらかじめ用意された固定カテゴリから選びます。リリースUIでは自由入力カテゴリを追加しません。

カテゴリ定義:

```text
data/fixed-label-prototypes.json
```

カテゴリを追加・削除したりprototype文を変更する場合:

```bat
dev-update-label-embeddings.bat
build-standalone.bat
```

`dev-update-label-embeddings.bat` で次を再生成します。

```text
data/fixed-label-embeddings.tinyclip-int8.generated.json
```

カテゴリ変更だけなら、配布用の **TinyCLIP vision-only INT8モデル自体を作り直す必要はありません**。通常ビルド時にカテゴリ定義とラベルEmbeddingの整合性を検査し、古い組み合わせではビルドを停止します。

Visionモデルそのものを差し替える場合だけ `dev-reextract-vision-model.bat` と、プロジェクト内のPython / uv / ONNX開発環境を使います。詳しくは [DEVELOPMENT.md](DEVELOPMENT.md) を参照してください。

## カテゴリ回帰テスト

開発者向けの回帰テスト画面があります。

```text
index.html#accuracy-test
```

Top-1 / Top-3、カテゴリ平均、おすすめカテゴリ精度、要確認率、カテゴリ別精度、主な混同を確認できます。データセットレビュー画面では、テスト画像の採用・除外・正解カテゴリ修正もできます。

関連コマンド:

```bat
collect-regression-images.bat
check-regression-dataset.bat -Strict
```

詳しくは [tests/accuracy/README.md](https://github.com/ttomohisa/htmlapps-smart-image-sorter/blob/main/tests/accuracy/README.md) を参照してください。

## GitHub Pagesで公開する

このリポジトリには、Pull Request時のビルド検証と、`main` からのGitHub Pages自動公開Workflowが含まれています。

1. 最初の1回だけ **Settings → Pages → Build and deployment → Source** を **GitHub Actions** にします。
2. `main` へpushします。
3. **Deploy standalone app to GitHub Pages** が、配布モデル検証 → 固定ランタイム取得 → `dist/index.html` ビルド → CSP / 埋め込み検証 → Pages公開まで実行します。
4. 公開先は `https://ttomohisa.github.io/htmlapps-smart-image-sorter/` です。

Pagesがまだ有効でない場合は、ビルド自体は成功し、Workflow Summaryに初回設定手順を表示してデプロイだけをスキップします。

## 開発とビルド構成

```text
.
├─ src/index.template.html
├─ app.config.json
├─ schemas/app-config.schema.json
├─ assets/
│  ├─ favicon.svg
│  ├─ screenshot.png
│  ├─ screenshot-en.png
│  └─ screenshot-ja.png
├─ data/
│  ├─ fixed-label-prototypes.json
│  └─ fixed-label-embeddings.tinyclip-int8.generated.json
├─ models/
│  └─ TinyCLIP-ViT-8M-16-Text-3M-YFCC15M-ONNX/
│     └─ onnx/vision_model_quantized.onnx
├─ tools/
├─ tests/
├─ .github/workflows/
│  ├─ build-standalone.yml
│  ├─ deploy-pages.yml
│  ├─ preview.yml
│  └─ release.yml
├─ setup-and-build.bat
└─ build-standalone.bat
```

配布モデルは8,957,217 bytes、SHA-256は次のとおりです。

```text
bbf8426b0e548881dcfd9257030dd6139fceeeb4808994968b882ecc3ada291f
```

## プライバシーと実行時通信

「？」→「使い方と注意事項」の「AI処理とプライバシーについて」で、使用するモデルと実行環境を確認できます。

- 選択画像をアプリからサーバーへアップロードしません。
- AIモデルとブラウザ実行ランタイムを配布HTMLへ内包します。
- Content Security Policyで外部の実行時通信を禁止します。
- ZIP生成もブラウザ内で行います。
- 自動保存に画像本体は含みません。

Web版では最初のHTML配信だけ発生します。オフラインでは、ダウンロードした単一HTMLまたはビルドした `index.html` を直接開いてください。確認方法は [VERIFY_OFFLINE.md](VERIFY_OFFLINE.md) にあります。

## 制限事項

- 1回に読み込める画像は最大500枚です。
- 利用できるカテゴリはビルド時に定義した固定カテゴリです。
- 一致度は候補カテゴリ間の相対スコアであり、正答確率ではありません。
- 画像形式のデコード可否はブラウザやOSによって差があります。
- 高解像度画像を大量に処理すると、端末のメモリを多く使用します。
- ZIPの上限は「要確認」を含む仕分け済みの元画像の合計750MBです。選択や検索で対象は減りません。
- 処理に失敗した画像はカテゴリ別ZIPへ含まれません。
- 作業復元では画像本体を保存しないため、同じ画像を再選択する必要があります。

## 使用コンポーネント

| コンポーネント | バージョン / 構成 | ライセンス | 用途 |
| --- | --- | --- | --- |
| TinyCLIP | ViT-8M/16 vision-only INT8 | MIT（同梱の表記を参照） | 画像Embedding生成 |
| @huggingface/transformers | 3.8.1 | Apache-2.0 | 前処理・ブラウザ実行補助 |
| onnxruntime-web | 1.22.0-dev.20250409-89f8206ba4 | MIT | ONNX推論 |

第三者コンポーネントの詳細は [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) を参照してください。

## コントリビューション

バグ報告や機能提案はGitHub Issuesからお願いします。開発手順は [CONTRIBUTING.md](https://github.com/ttomohisa/htmlapps-smart-image-sorter/blob/main/CONTRIBUTING.md) を参照してください。

## ライセンス

Copyright © 2026 ttomohisa

このプロジェクトは [MIT License](LICENSE) で公開されています。
