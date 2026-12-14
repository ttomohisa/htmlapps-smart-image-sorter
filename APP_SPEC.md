# Smart Image Sorter - App Spec

## Release

- Version: **1.1.0**
- Distribution: single standalone HTML
- Primary UI languages: Japanese / English
- Maximum images per batch: 500
- Runtime network policy: external connections blocked after the HTML is loaded

## User flow

1. Add images or a folder.
2. Enable at least two predefined categories.
3. Start local classification.
4. Review only ambiguous images when needed.
5. Correct individual or selected images.
6. Download original image bytes grouped into category folders inside one ZIP.

The three section headings show either a step number or a centered check mark. In the results banner, center the success, review, pending or warning icon inside its circle, even when the text wraps. Image and category counts are shown next to their respective headings. Check marks distinguish selected categories without relying on color, including when selecting from More categories.

Keep the setup panels and image cards distinct. Use check marks and background color for category choices and a leading mark for the active filter. When filters and bulk actions stay on screen while scrolling, do not overlap them.

At widths up to 600px, the bottom navigation exposes **Images / Categories / Results**. Images and Categories scroll to the top edge of the corresponding card with a header offset so the card boundary remains visible.

## Release runtime

- Bind the app controls before the embedded AI data finishes loading. Preserve early file and category selections. Show progress based on embedded data read, not total transfer size, and gate inference until the data is ready. An interrupted load must not silently enable sorting.
- Model: **TinyCLIP ViT-8M/16 · vision-only INT8**
- File: `models/TinyCLIP-ViT-8M-16-Text-3M-YFCC15M-ONNX/onnx/vision_model_quantized.onnx`
- Size: `8,957,217` bytes
- SHA-256: `bbf8426b0e548881dcfd9257030dd6139fceeeb4808994968b882ecc3ada291f`
- Label embeddings: `data/fixed-label-embeddings.tinyclip-int8.generated.json`
- Category definitions: `data/fixed-label-prototypes.json`

The release runtime calculates image embeddings only. Text/category embeddings are precomputed during development and committed with the repository.

## Category behavior

- The release UI uses predefined fixed categories.
- Eight recommended categories are enabled by default.
- The catalog is data-driven and may be expanded without changing the vision model.
- At least two categories must be active before sorting.
- Match values are relative within the active category set and are not correctness probabilities.

## Review behavior

An item is marked **Needs review** when the top match is below the configured threshold, when the gap between the first and second candidates is small, or both.

Focused review:

- is hidden when no review items remain
- supports previous / next navigation
- shows current review position
- automatically advances after resolving the current review item
- keeps the grid available alongside an optional **Review one by one** dialog. This dialog uses the original local Blob URL, fits the entire image, and shows up to three top suggestions and a selector for all active categories. Previous/next skip resolved items. One undo is available inside the dialog, including after the final decision.
- limits the dialog to matching flagged items. Closing via Escape, the backdrop, Close or Back to grid restores focus to the opener or the results heading if the opener is unavailable.

## Results search

- A labeled JA/EN search input and Clear action match filename or supplied relative path by trimmed, case-insensitive literal substring.
- Search intersects All, category, Needs Review, and Failed; pending items remain outside the Results grid.
- One view predicate drives the grid, 60-card paging, displayed selection, and search-scoped review navigation/auto-advance.
- Query changes reset paging and the review cursor. Zero matches retain query/filter and expose a specific empty state with Clear.
- Global counts keep their existing meaning. If hidden review items remain, zero matching reviews must not claim that all review is complete.
- Select visible adds only classified cards from the currently rendered page. The total selection includes hidden selections and discloses how many are outside the rendered page, including filtered-out items.
- ZIP/CSV/JSON retain existing whole-batch scope and exclusions; search never changes scores, manual decisions, error state, or original bytes.
- After toggling a result checkbox or activating a filter with the keyboard, keep focus on its updated counterpart.
- Search is ephemeral, survives JA/EN switching, resets on batch clear/restore start, and is excluded from autosave/work JSON.

## Manual and bulk changes

- Individual cards can accept the AI suggestion or move to another category.
- Multiple selected cards can be reassigned together.
- Both bulk reassignment and accepting AI suggestions use the shared confirmation dialog. Show the selected count, hidden count when nonzero, any manual decisions to be overwritten, and a localized category label for a fixed destination.
- One in-memory undo restores manual overrides (including null and explicit review) and the batch selection. Restore an emptied review view and cursor unless the user has since changed views. Another edit, a category-set change, clearing or replacing work, and reload invalidate undo. Persist the resulting classification, not the undo history.

## Per-image failures

Decode or inference errors are stored on the affected image only and do not abort the batch.

Failed items:

- are shown separately
- can be retried individually or together after the AI data is ready and at least two categories are selected
- can be removed from the working set
- are excluded from category ZIP export

## ZIP export

- Original image bytes are stored without recompression.
- Category filters, global counts and ZIP folders share one effective destination per sorted image. Automatic and explicit **Needs Review** assignments count only there, while AI suggestions stay visible on the cards.
- The ZIP label shows the total across all sorted images, including flagged images and excluding pending and failed ones. Neither search, category filters, paging nor selection limits this download.
- ZIP entry names are sanitized for invalid path characters.
- Filename collision detection is case-insensitive after sanitization.
- Generated suffixes are rechecked, so names such as `foo.jpg`, another `foo.jpg`, and an existing `foo_2.jpg` remain unique.
- Uniqueness is scoped per category folder.
- One ZIP export is limited to 750 MB of source image bytes.

## Work-session persistence

The browser stores compact metadata only:

- active category keys
- review strictness
- file identity metadata
- compact ranking results
- review state
- manual overrides
- per-image failure state

Image bytes and 512-dimensional image embeddings are not persisted.

Choose **Restore previous work** or **Load work JSON** before reselecting the same files. Resuming an unchanged autosave on an empty page preserves the previous recovery backup. Unranked drafts can store fewer than two categories; sorting still requires at least two. Explicit Needs Review assignments survive category changes during a partial restore. Matching uses relative path where available plus filename, byte size, and last-modified timestamp. Work JSON export/import provides an explicit backup path.

Removing the last loaded failed file during partial restore must keep decisions for files not yet reselected. Discarding a new batch before its first successful autosave must not clear the previous autosave.

A failed import or first autosave should restore the prior backup only if the staged value is still present. This is best-effort: browser storage changes across tabs and keys are not transactional.

In **Manage work data**, pair **Save work JSON** with **Load work JSON**. Show backup recovery only when the backup is valid. Keep deletion separate and ask for confirmation. Cancel deletion if an affected record changes while the dialog is open. Deleting the current autosave keeps the recovery backup. Show **Delete all saved work** only when a backup also needs clearing. Never present the active batch’s own autosave as previous work. During restore, replace the start button with image and folder pickers.

Intake identity uses a structured tuple of known normalized relative path (or no path), case-preserved basename, byte size, and timestamp. Distinct known paths are retained; exact repeated identities are deduplicated. Pathless and folder selections are not silently combined.

Restore derives identity from raw saved metadata, retaining schema-v1 compatibility instead of trusting older lowercased/delimited keys. Exact one-to-one matches are reserved before fallback. Metadata-only fallback requires a unique saved candidate and a unique loaded candidate, cannot contradict two known paths, and cannot consume a saved record twice. Ambiguity remains unresolved with localized original-folder reselection guidance. New records carry an optional `hasRelativePath` flag to preserve that distinction; older records infer it from path versus basename. No image content hash, image-byte persistence, score recalculation, or additional analysis is introduced.

## Regression tooling

`index.html#accuracy-test` exposes developer-only regression tools:

- Top-1 / Top-3
- macro accuracy
- recommended-category accuracy
- review rate
- per-category metrics
- common confusions
- JSON / CSV report export
- dataset review thumbnails
- keep / exclude / relabel decisions
- persisted review state and review JSON import/export

## Build and deployment

Normal Windows build:

```bat
setup-and-build.bat
```

Normal builds do not use Python, uv, the full TinyCLIP model, or tokenizer assets.

`main` deployments use `.github/workflows/deploy-pages.yml` to verify the committed release model, fetch pinned browser runtime assets, build `dist/index.html`, verify the standalone artifact, and deploy it with the official GitHub Pages actions.

When a stable `MAJOR.MINOR.PATCH` version increases on `main`, `.github/workflows/release.yml` builds and verifies the corresponding HTML, ZIP and SHA-256 checksums. Only the publish job can create the tag and GitHub Release, and only for the validated main commit. An existing release is never overwritten. Manual recovery is restricted to `main`; a conflicting tag, unfinished draft or failed lookup stops publication.

## Privacy

- No image upload.
- No cloud inference.
- No runtime HTTP/HTTPS connection from the standalone app.
- ZIP/CSV/JSON exports are generated locally.
- The hosted demo requires only the initial HTML delivery.

## Header normalization (1.0.1)

- The language control shows EN in Japanese and JA in English, with a destination title and accessible name localized to the current UI language. Existing header Help attributes are localized.
- Help closes when a click targets the backdrop outside the dialog rectangle. Inside clicks keep it open, and dismissal returns focus to the Help button.
- Existing Japanese local-processing badges use 完全ローカル処理, with accurate English wording retained. Layout, processing boundaries, persistence, model/camera behavior, and their existing limitations are unchanged.

## Brand icon consistency

- Brand backgrounds use #16624f with corner radii equal to exactly 25% of each background axis. Preserve foreground artwork, placement, and existing canvas padding across SVG assets, app headers, and embedded favicons.

## Responsive Help

Modal Help locks background page scrolling. Its header stays visible while its body scrolls within the desktop or mobile bottom-sheet bounds. Closing Help restores page scrolling and the existing opener focus. The app name is the only page heading at level one. It wraps in narrow headers; language and Help actions remain available.

- After bulk changes or a download closes More, keyboard focus returns to the available Select visible button or More summary only when the completed action still owns focus; newer dialogs and other focused controls are preserved, and the bulk destination accessible name follows JA/EN.

## App information and responsive layout

- Help ends with **About this app**: version, MIT license, UTC build time, the app license and the bundled TinyCLIP, Transformers.js and ONNX Runtime Web license texts. The app version does not appear in the header.
- Immediately before **About this app**, show **AI processing & privacy** in Help without another disclosure. Show local processing, offline use, feature reuse, model and runtime here rather than below results.
- Above 700px, show the local-processing badge, drop instructions and footer with version, license and GitHub link. On phones, show **Choose images** above **Choose folder** and **Choose files**. Keep the fallback input unrestricted so the system file picker can be used instead of the photo picker.
- Above 600px, show setup and results together. At 600px and below, switch to Results after sorting. Confirming **Sort different images** after ZIP export returns to image selection. Like **Remove all images**, this clears the current batch and its own autosave, not a previous backup or the original files. Canceling keeps the results and files.
