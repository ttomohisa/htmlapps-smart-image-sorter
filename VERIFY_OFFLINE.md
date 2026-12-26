# Offline Verification

Choose the HTML to test before disconnecting:

- **Standalone download:** use `htmlapps-smart-image-sorter-v1.2.1.html` directly.
- **Distribution ZIP:** extract `htmlapps-smart-image-sorter-v1.2.1.zip` and use its `index.html`. The source-code archives are different.
- **Source checkout:** run `setup-and-build.bat` on Windows and use `index.html`, or build `dist/index.html` in PowerShell with `./tools/build-standalone.ps1 -OutputPath ./dist/index.html` after setup. Do not use the historical `smart-image-sorter.html`.

For release files, compare each download with its line in `SHA256SUMS.txt` from the **same** release. In PowerShell, run `Get-FileHash -Algorithm SHA256 .\htmlapps-smart-image-sorter-v1.2.1.html` or use the ZIP filename. With both downloads and the checksum file in one directory, `sha256sum -c SHA256SUMS.txt` verifies both. The ZIP’s extracted `index.html` must match the standalone HTML. Separate builds include a UTC timestamp and need not be byte-identical.

## Run offline

1. Disconnect the network or use DevTools Network → Offline.
2. Open the chosen HTML directly with `file://`. In **Help → About this app**, check version 1.2.1 and the UTC build time.
3. Add at least ten images so that several can be analyzed at once. Include a portrait named `pick-tall.png`, a landscape named `pick-wide.png` and another named `other.png`.
4. Enable at least two categories.
5. Run sorting. While it runs, scroll and open Help; the page should respond without pauses and show the time left. On a computer with at least four logical processors, browser developer tools should list more than one worker during the run and one afterwards.
6. Send both `pick-` images to Needs Review. Search for `pick-` and open Review one by one. Check portrait and landscape images for cropping, confirm a suggestion, then undo. Close with Escape and check focus.
7. Clear search and clear any selection. Select two images, change the search so one is hidden, and choose Accept AI suggestions. Verify the hidden count and any manual overwrite count. Cancel, then repeat and confirm. Choose **Undo last change** and check both images.
8. Turn on another category. The results should update without another run. Turn it off again and check that the counts return.
9. Choose **Create from examples** and pick three similar images. Check the new category, then set one image to **Exclude from ZIP**.
10. Export CSV, JSON, and a category ZIP with a search active and some images still flagged.

Expected behavior:

- Classification succeeds without network access.
- No HTTP/HTTPS request is made during classification.
- CSP contains `connect-src blob:` and `'wasm-unsafe-eval'`.
- ZIP contains all sorted originals except the excluded one, not just selected or matching images. Compare each folder to its global count. Unresolved images appear only under Needs Review.
- In both languages, open Help and scroll to **AI processing & privacy** above **About this app**. Check for TinyCLIP vision-only INT8 and a runtime that changes from **Not loaded** before sorting to **WASM** after sorting. Neither should require expanding **About this app**.
- In Help → About this app, expand each bundled license and check that it is readable without a network connection.
- Confirm all images to show the green success mark. Check the review banner after flagging one image, the pending banner after adding a corrupt synthetic PNG and the failure banner after sorting again. Check that the heading and banner marks stay centered in all four states. With fewer than two categories, retry must stay disabled and keep the failed image listed.

In the results grid, press Space on a checkbox and Enter on a category filter. Focus should stay on the updated control. At 320px in both languages, verify that both buttons on a failed image fit within the card.

To check failure handling in an isolated profile, simulate a storage quota failure while replacing work with a separate backup present. After reload, both the original session and its backup should still be available. If a second tab updated the backup in the meantime, keep that update.

## Build integrity checks (source checkout only)

- `vision_model_quantized.onnx` must already exist in the repository.
- Its SHA-256 must match the release manifest.
- Committed label embeddings must match the current category/prototype definitions.
- Stale label embeddings fail the build with a developer update command instead of being regenerated implicitly.

Normal setup/build does not use Python, uv, ONNX graph extraction, the TinyCLIP full model, or tokenizer assets.

## Work-session verification

Use a disposable browser profile and synthetic images. If the browser blocks local storage for `file://`, verify the visible save error and export work JSON. Import the work JSON in a browser where local storage is writable.

1. Classify several images and manually change at least one category.
2. Confirm the work-session status changes to autosaved.
3. Reload the page while still offline.
4. Choose **Restore previous work**, then reselect the same image files or folder. Any existing recovery backup should remain available.
5. Confirm classification results and manual changes return without any network request.
6. Use **Save work JSON**, not the results JSON export. Verify the file contains metadata/results but no image bytes or data URLs.
7. Deselect all but one category. Save and reload this draft, then repeat with no categories selected. Sorting must stay disabled until at least two categories are selected.
8. Restore part of a batch, change categories, save work and reload. After reselecting and sorting the remaining files, manually flagged images must still be in Needs Review.
9. In both languages at 320px and 390px, check that **Choose images** sits above **Choose folder** and **Choose files**. Use each picker. On desktop also drop an image and a folder, once outside the image card.
10. With both an autosave and a previous backup, expand **Manage work data**. Check the paired JSON buttons, then cancel each deletion and verify both records remain. Delete only the current autosave and check **Restore backup** still works. **Delete all saved work** must remove both records after confirmation.
11. Save a batch with one failed image and two manual decisions, reload, and restore only the failed file. Remove it, reload and restore the other two. Both decisions must return.
12. With an earlier autosave still available, add an unrelated image and remove it before the first autosave completes. The earlier work must remain recoverable. After a successful save, confirm **Sort different images** after ZIP export. The cleared batch's autosave should be gone, but the original files and any previous backup should remain.
13. Create a category from examples, exclude one image, save the work JSON and reload. After loading it and reselecting the files, the category, its images and the exclusion must return without the example files.
