# Changelog

## Unreleased

- Keep manual destinations, including Needs Review and Exclude from ZIP, when sorting fails and when the image is retried.
- Make Windows device names safe in ZIP files and folders, including names with extensions such as `CON.jpg`.
- Resume autosaving new work after a corrupt autosave while keeping the recovery backup.
- Skip empty images when adding examples to a category.
- Prevent a held Z key from undoing multiple decisions in the viewer and check the current destination before undoing an edit.

## 1.2.1 - 2026-12-26

- Skip empty images before preview or autosave. Refresh the count and size in the selected language without rebuilding thumbnails.
- Place the version and app license in the desktop footer. Make version details, source and the license available offline in Help on phones and desktops.
- Add a version-only copy action with a manual fallback when clipboard access is denied.

## 1.2.0 - 2026-12-22

- Sort faster by analyzing up to four images at once. The number of Web Workers follows the processor, memory and device; most phones and tablets keep one. Results are identical, the page stays responsive, and the remaining time is shown. If a worker cannot start, images are analyzed with the ones available or in the page as before.
- Create categories from example images. Their scores are calibrated separately from the built-in text categories, and work data stores the name and averaged features but no images.
- Update results as soon as categories change, without starting another run. Results restored from an earlier session still need sorting again because image features are not saved.
- Enlarge any sorted image, not just flagged ones. In the viewer, use 1–3 to choose, the arrow keys to move and Z to undo.
- Undo individual changes as well as bulk changes, newest first, from the toolbar or the notification.
- Exclude images from the ZIP individually or in bulk.
- Save batches over 750 MB as several ZIPs instead of refusing them, and mention it when the images are added.
- Drop folders as well as files, anywhere on the page. Relative paths match those from the folder picker.
- Ask before turning off a category that holds manual decisions.
- Shift+click to select a range of results.
- Work JSON that contains excluded images or example-based categories cannot be loaded by earlier versions. Work saved by earlier versions still loads.
- Refresh the screenshots and review the documentation for outdated wording.

## 1.1.0 - 2026-12-14

- Preserve unmatched decisions after removing a failed image during partial restore. Discarding an unsaved batch no longer deletes the previous autosave.
- On failed imports and autosaves, roll back the staged backup when possible without overwriting another tab’s detected changes.
- Explain which autosave is cleared before removing all images or starting another batch.
- Keep keyboard focus on the updated result checkbox or filter when the grid is rebuilt.
- Keep both retry and remove actions fully visible on narrow screens.
- Match the Large Print Tiler header and make the alternate file picker less prominent on phones.
- Refresh the app icon and the Japanese and English screenshots.
- Build and publish the version from app.config.json on a main version bump, including verified standalone HTML, ZIP and SHA-256 checksums.
- Put both alternate pickers below Choose images on phones. Pair the work JSON actions, separate backup recovery from deletion and confirm before clearing the current autosave. Keep newer changes made during the confirmation dialog.
- Move AI processing, model and privacy information from below the results into Help, just above About this app.
- Simplify category and result controls while retaining the outer cards, selection marks, form fields and warnings. Keep category filters clear of the toolbar on long lists.
- Center the check marks in completed step headings and the success, review and warning icons in the results banner.
- Preserve recoverable drafts with zero or one category, manual review flags during partial restores, and the previous backup when resuming an unchanged autosave.
- Keep failed images available until retry can start and disable the mobile file fallback while sorting.
- Include the bundled model and runtime license texts in Help and the ZIP, and clarify recovery, downloads and export limits in both READMEs.
- Enable image selection, categories and Help before the embedded AI data finishes loading. Show its progress and keep inference unavailable until the data is ready.
- Review flagged images one by one without cropping. Confirm a suggestion or choose another category to advance, and undo the last decision inside the dialog.
- Show hidden selections and warn about overwritten manual decisions before both bulk actions. Undo the last batch to restore classifications and selection.
- Count and filter by actual ZIP folder. Unresolved images count only as Needs Review. Show the full export count independently of search and selection.
- Put the live progress indicators in the section headings, simplify category selection and sorting controls, and enlarge mobile review actions.
- Simplify the bilingual header and image picker. Move version, build time and license details into Help, with a desktop footer linking to GitHub.
- Keep results accessible at 601–700px, return to image selection after confirming a new batch, and preserve keyboard focus and file chooser behavior.

## 1.0.6 - 2026-11-11

- Preserve previous autosave before starting an unrelated batch; detect cross-tab changes and stop stale overwrites without silently losing work.
- Apply a consistent bounded work JSON record limit so autosave does not generate an unrecoverable session; flag failed deletion instead of reporting success.
- Escape spreadsheet formula prefixes in CSV cells.
- Release temporary WASM and MJS Blob URLs after failed model initialization to avoid accumulating memory on retries.
- Lock developer accuracy test inputs/reviews during active inference or benchmarking and recheck cancellation after asynchronous inference.
- Add regression tests for cross-tab conflicts, recovery backups, CSV fields, storage failures, model retries, and accuracy-test races.

- Preserve image Blob URLs across bfcache navigation so Back/Forward can resume image previews and analysis.
- Keep embedded runtime/model assets retryable until successful initialization and evict rejected decode caches.
- Validate imported sessions before replacing current work; align restored categories and review flags with current settings, including partial restore autosaves.
- Surface autosave failures and allow erasing both autosave and recovery backup.
- Preserve filenames/extensions and localized score labels in ZIP/CSV/JSON; stream CRC calculation over File blobs to avoid 750 MB full-buffer copies.
- Keep download URLs valid longer for slower mobile downloads and add deep regression tests.

- Prevent concurrent classification runs and stale last-image commits after cancellation; lock classification inputs until the run ends.
- Confirm work-session replacement and preserve a local backup of the preceding work, with a restore action.
- Autosave and export both edited results and unmatched records while a session is only partially restored.
- Snapshot ZIP category destinations at the start of generation and ignore repeat save requests.
- Add regression coverage for classification cancellation, session replacement, partial restore, and ZIP consistency.

- Hide only the informational footer at the existing smartphone layout query `(max-width:700px)`; preserve desktop visibility and functional controls. Keep the existing populated lower version span at the very end of Help, visible on mobile as before; preserve the header version and model/runtime behavior.


## 1.0.5 - 2026-10-10

- Keep modal Help within short and narrow viewports with a fixed header and scrollable body, and prevent background page scrolling while it is open.
- Keep the narrow header version visible with wrapping title/version and stable utility controls.
- Add Help layout regression contracts to the existing source/generated CI gate.

## 1.0.4 - 2026-10-09

- Normalize brand icon backgrounds to #16624f with exact 25% corner radii across SVG assets, header icons, and embedded favicons, preserving existing artwork.
- Add focused brand representation regression checks.

## 1.0.3 - 2026-10-09

- Add the canonical default screenshot path for catalog checks, preserving the existing Japanese screenshot bytes.

## 1.0.2 - 2026-10-09

- Refresh the app icon, header artwork, and standalone favicon with the supplied Smart Image Sorter design.

## 1.0.1 - 2026-10-08

- Normalize header EN / JA labels and localized language/Help tooltips and accessible names.
- Dismiss Help on a click outside its actual dialog bounds, keep inside clicks open, and return focus to its opener after dismissal.
- Keep the visible app version and release metadata synchronized; normalize existing Japanese local-processing badges without changing processing behavior.

## 1.0.0 - 2026-08-29

Initial public release.

- Local TinyCLIP image sorting with predefined categories
- Focused needs-review workflow and manual/bulk correction
- Per-image processing failure isolation and retry/removal
- Original-byte category ZIP export with filename collision handling
- Autosave / restore and work JSON backup
- Developer category regression and dataset-review tooling
- Japanese / English UI
- Single-HTML offline build and GitHub Pages deployment workflow
