# Smart Image Sorter

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-smart-image-sorter/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-smart-image-sorter/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-smart-image-sorter/)
[![Local AI](https://img.shields.io/badge/processing-local%20AI-16624F)](#privacy-and-runtime-network-protection)

[日本語版 README](README.ja.md)

Smart Image Sorter is a single-HTML browser app for sorting batches of images with local AI. It classifies up to 500 images into predefined categories, lets you review uncertain results, and saves the originals in one ZIP with a folder per category.

Selected images are not uploaded by the app. Classification, review, work-session metadata, and ZIP generation stay on the device.

## 🚀 Live demo

### [Open Smart Image Sorter on GitHub Pages](https://ttomohisa.github.io/htmlapps-smart-image-sorter/)

GitHub Pages serves the initial HTML. After it loads, image processing runs locally in the browser. No installation or account is required.

## Screenshots

`assets/screenshot.png` is the canonical catalog copy of the existing Japanese screenshot (`assets/screenshot-ja.png`).

### English UI

![Smart Image Sorter English UI showing image selection and category settings](assets/screenshot-en.png)

### 日本語 UI

![Smart Image Sorter Japanese UI showing image selection and category settings](assets/screenshot-ja.png)

## Features

- **Sort up to 500 images at once** — Add individual images or choose a folder.
- **Predefined category catalog** — Start with eight recommended categories and enable only what you need from the built-in catalog.
- **Find results quickly** — Search filenames and relative folder paths alongside category, review, and failed filters. Search only changes the view; exports still cover the full batch.
- **Review only uncertain results** — Images with close or low-scoring candidates are separated into a focused review flow.
- **Manual and bulk correction** — Move individual images or selected images to another category. Bulk changes require confirmation.
- **Failure isolation** — A broken or unsupported image does not stop the rest of the batch; failed items can be retried or removed.
- **One ZIP with category folders** — Images are not recompressed when exported. Filename collisions are resolved safely inside each category folder.
- **Autosave and restore** — Choose **Restore previous work**, then reselect the same files to recover saved results and edits.
- **Single-HTML local runtime** — TinyCLIP vision-only INT8, label embeddings, Transformers.js, and ONNX Runtime Web are embedded into the release HTML.
- **Japanese / English UI** — Both languages are included in the same file.

## Quick start

### Use the web demo

Open the [GitHub Pages demo](https://ttomohisa.github.io/htmlapps-smart-image-sorter/), add images, choose at least two categories, and start sorting.

### Build a standalone HTML on Windows

1. Download or clone this repository.
2. Run:

```bat
setup-and-build.bat
```

3. Open the generated `index.html`.

The first setup downloads the pinned browser runtime files and TinyCLIP metadata. The release vision-only INT8 ONNX model and precomputed label embeddings are committed to the repository.

Normal builds do not require Python, uv, or the ONNX Python package. After setup assets are available, rebuild with:

```bat
build-standalone.bat
```

## Usage

Choose images or categories and open Help while the embedded AI data loads. The percentage measures AI data read from the HTML, not network bytes. If loading stalls, reload the page and reselect your files.

1. **Add images** — Choose JPEG / PNG / WebP / AVIF files or a folder containing them. If the photo picker on your phone doesn’t show an image, try **Choose files**.
2. **Choose categories** — Eight recommended categories are enabled initially. Keep only the categories relevant to the batch; at least two are required.
3. **Start sorting** — The local TinyCLIP vision model calculates image embeddings and compares them with precomputed category label embeddings.
4. **Review flagged images** — Stay in the grid or choose **Review one by one** to view the whole image without cropping.
5. **Correct results if needed** — Change one image, or select several and apply a confirmed bulk change.
6. **Download the category ZIP** — Original image bytes are grouped by category without recompression.

### What “Needs review” means

An image is sent to review when its top match is relatively low, when the first and second candidates are close, or both. The displayed match value is a **relative score among the currently enabled categories**, not the probability that the result is correct.

In **Review one by one**, choose a suggestion or select a category and press **Apply** to advance. Use Previous and Next to skip a decision. Undo works even after the last image. When searching, only matching flagged images appear.

Category counts and filters follow ZIP destinations. An unresolved image counts only toward **Needs Review**, even though its card still shows an AI suggestion. If you save it as is, it goes in the Needs Review folder.

### Failed images

Decode or inference failures are separated from normal results. Other images continue processing. Retry failed items individually or together with at least two categories enabled, or remove them from the batch. Failed images are not included in the category ZIP.

### Search results

Use **Search filenames and folders** to find classified or failed items by filename or supplied relative folder path. Matching is a trimmed, case-insensitive literal substring, including punctuation and Japanese text. Search combines with the selected category, Needs Review, or Failed filter; pending images are not Results cards.

Results load in groups of 60. On desktop, **Select visible** adds only the classified cards currently shown. If you narrow the view, the selection count shows how many selected images are hidden.

**Apply to selected** and **Accept AI suggestions** include hidden selections. Before applying either, check how many images are affected and how many manual decisions will be overwritten. **Undo last batch** restores the previous assignments and selection until the next classification edit, a change of work session or a reload.

**Clear search** restores the current filter's unsearched view. Search is temporary, survives language switching, and resets when clearing images or starting restore. It is not autosaved or included in work JSON. ZIP, CSV, and JSON keep their existing whole-batch scope regardless of search; ZIP still excludes failed and pending images.

### Autosave and restore

The app stores category selection, strictness, compact classification results, review state, manual corrections, and file identity metadata in the browser. It does **not** save image bytes or image embeddings.

Choose **Restore previous work** or **Manage work data → Load work JSON**, then reselect the same files or folder. Use **Save work JSON** for backups, not the results JSON export. Matching uses relative path when available, plus filename, size, and last-modified time. Replacing an open work session asks for confirmation and saves the previous work in a local backup (Manage work data → Restore backup). While some files are still waiting to be reselected, autosave and work JSON export preserve both current edits and unmatched restore records. You can resume a draft with zero or one category selected. Choose at least two categories before sorting or retrying.

During sorting, adding/removing images, changing categories or review strictness, retrying failed images, and replacing saved work are temporarily unavailable. Cancel sorting first to change these inputs. ZIP export uses category assignments captured when ZIP creation begins, even if results or interface language subsequently change.

If you start a new batch without restoring a previous autosave, the previous work is backed up before the new batch is saved. Work opened in another tab is protected by a saved-content conflict check; if another tab changes it, autosave pauses and asks you to export a work JSON. This is best-effort protection against cross-tab overwrites, not a transactional lock. Failed deletion of saved work is reported rather than shown as completed. Work JSON generation and validation share the same record-count limit. CSV fields that begin with spreadsheet formula characters are prefixed to reduce formula-injection risk; spreadsheet behavior should still be checked when exporting externally sourced names.

Corrupted or incompatible work JSON is rejected before replacing the open work. If categories change during a partial restore, unmatched records are kept without outdated automatic scores; re-sort them with the current categories. Automatic review flags are recalculated using the current strictness. Images you sent to **Needs Review** manually stay flagged. Autosave failures are explicitly shown so you can export a work JSON manually.

In **Manage work data**, **Delete current autosave** leaves any recovery backup in place. If a backup exists, **Delete all saved work** clears both. Both actions ask for confirmation.

Confirming **Remove all images** or **Sort different images** clears the current batch and its autosave, not the original files. To resume later or switch to another HTML file or browser, use **Save work JSON** first. Restoring that file requires writable browser storage.

ZIP export calculates checksums incrementally from original image file streams and builds the ZIP from original File/Blob references rather than retaining copied whole-file buffers. The 750 MB size limit still applies, and large exports can be slow or hit device memory limits. Filenames are sanitized while preserving extensions and complete Unicode code points; downloadable Blob URLs remain valid for 60 seconds after download is started.

Different known relative paths are kept as separate images even when filename, size, and timestamp match. Paths and filenames retain case; backslashes in supplied paths are normalized. Repeated selections of the same full identity are deduplicated. Selecting the same file individually and through a folder may produce separate entries because a pathless selection does not prove a folder identity.

Restore reads existing schema-v1 work JSON from raw file metadata, including legacy saved keys. Exact identities take priority. A missing-path fallback is allowed only for a unique, one-to-one metadata match, never across conflicting known paths. Ambiguous candidates stay unrestored with a prompt to reselect the original folder; each saved record restores at most one loaded image. No image bytes or hashes are read to establish identity.

## Releases

[GitHub Releases](https://github.com/ttomohisa/htmlapps-smart-image-sorter/releases) lists published downloads: a standalone HTML, a ZIP with that same HTML, documentation and licenses, and `SHA256SUMS.txt`. See the [v1.1.0 release notes](docs/releases/v1.1.0.md) for the changes in this version.

A version bump in `app.config.json` on `main` starts a verified build and publishes the matching tag and release. PRs do not publish releases. GitHub Pages deploys separately and can include newer changes.

For a pre-merge download, use the GitHub Actions **Validate standalone HTML** run's `smart-image-sorter-release-candidate-...` artifact. To test the current source, use the locally generated `index.html` or the matching CI build (`dist/index.html`). The checked-in `smart-image-sorter.html` is historical. A GitHub Release contains only the changes in its tag.

This workflow cannot establish cross-browser compatibility alone: manual checks with Safari, Firefox, actual smartphones, and large ZIP files remain relevant before wider distribution.

## Fixed categories and developer maintenance

Normal users choose from the predefined catalog. The release UI does not accept arbitrary free-text categories.

Category definitions live in:

```text
data/fixed-label-prototypes.json
```

When adding/removing a category or changing its prototype prompts:

```bat
dev-update-label-embeddings.bat
build-standalone.bat
```

`dev-update-label-embeddings.bat` regenerates:

```text
data/fixed-label-embeddings.tinyclip-int8.generated.json
```

Changing category definitions **does not require rebuilding the release TinyCLIP vision-only model**. The normal build verifies that the category definitions and committed label embeddings match and stops if they are stale.

Only vision-model replacement/re-extraction uses `dev-reextract-vision-model.bat` and the project-local Python / uv / ONNX maintenance environment. See [DEVELOPMENT.md](DEVELOPMENT.md).

## Category regression test

A developer-only regression screen is available at:

```text
index.html#accuracy-test
```

It reports Top-1 / Top-3, macro accuracy, recommended-category accuracy, review rate, per-category accuracy, and common confusions. It also includes a dataset-review UI for keeping, excluding, or relabeling test images.

Useful commands:

```bat
collect-regression-images.bat
check-regression-dataset.bat -Strict
```

See [tests/accuracy/README.md](https://github.com/ttomohisa/htmlapps-smart-image-sorter/blob/main/tests/accuracy/README.md) for details.

## Publish with GitHub Pages

The repository includes GitHub Actions for pull-request build validation and automatic deployment from `main`.

1. Open **Settings → Pages → Build and deployment → Source** and select **GitHub Actions** once.
2. Push to `main`.
3. **Deploy standalone app to GitHub Pages** verifies the committed release model, downloads pinned runtime assets, builds `dist/index.html`, checks the standalone CSP/build markers, and deploys `dist`.
4. The demo is published at `https://ttomohisa.github.io/htmlapps-smart-image-sorter/`.

If Pages has not been enabled yet, the build succeeds and the workflow summary explains the one-time setup while skipping deployment.

## Development and build layout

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

The committed release model is 8,957,217 bytes and has SHA-256:

```text
bbf8426b0e548881dcfd9257030dd6139fceeeb4808994968b882ecc3ada291f
```

## Privacy and runtime network protection

Open **?** and scroll to **AI processing & privacy** to check the model and runtime.

- Selected images are not uploaded by the app.
- The AI model and required browser runtime are embedded into the release HTML.
- Content Security Policy blocks external runtime network access.
- ZIP generation runs locally in the browser.
- Autosave does not include image bytes.

The hosted demo still requires the initial HTML request. For fully disconnected use, download the release HTML or build `index.html`, then open it locally. See [VERIFY_OFFLINE.md](VERIFY_OFFLINE.md).

## Limitations

- Up to 500 images can be loaded in one batch.
- Categories are predefined at build time.
- Match values are relative scores, not correctness probabilities.
- Image decoding support varies by browser and platform.
- Large batches of high-resolution images can use substantial device memory.
- The 750 MB ZIP limit applies to all sorted originals, including **Needs Review**, regardless of selection or search.
- Failed images are excluded from the category ZIP.
- Work restore requires reselecting the original image files.

## Components

| Component | Version / configuration | License | Purpose |
| --- | --- | --- | --- |
| TinyCLIP | ViT-8M/16 vision-only INT8 | MIT (see bundled notices) | Image embedding |
| @huggingface/transformers | 3.8.1 | Apache-2.0 | Model preprocessing and browser runtime support |
| onnxruntime-web | 1.22.0-dev.20250409-89f8206ba4 | MIT | ONNX inference |

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for third-party details.

## Contributing

Bug reports and feature proposals are welcome through GitHub Issues. See [CONTRIBUTING.md](https://github.com/ttomohisa/htmlapps-smart-image-sorter/blob/main/CONTRIBUTING.md) for development guidance.

## License

Copyright © 2026 ttomohisa

Licensed under the [MIT License](LICENSE).
