# Offline Verification

After `setup-and-build.bat` completes:

1. Disconnect the network or use DevTools Network → Offline.
2. Open `index.html` directly with `file://`.
3. Add at least three images, for example a portrait named `pick-tall.png`, a landscape named `pick-wide.png` and another named `other.png`.
4. Enable at least two categories.
5. Run sorting.
6. Send both `pick-` images to Needs Review. Search for `pick-` and open Review one by one. Check portrait and landscape images for cropping, confirm a suggestion, then undo. Close with Escape and check focus.
7. Clear search and clear any selection. Select two images, change the search so one is hidden, and choose Accept AI suggestions. Verify the hidden count and any manual overwrite count. Cancel, then repeat and confirm. Undo the batch and check both images.
8. Export CSV, JSON, and a category ZIP with a search active and some images still flagged.

Expected behavior:

- Classification succeeds without network access.
- No HTTP/HTTPS request is made during classification.
- CSP contains `connect-src blob:` and `'wasm-unsafe-eval'`.
- ZIP contains all sorted originals, not just selected or matching images. Compare each folder to its global count. Unresolved images appear only under Needs Review.
- In both languages, open Help and scroll to **AI processing & privacy** above **About this app**. Check for TinyCLIP vision-only INT8 and a runtime that changes from **Not loaded** before sorting to **WASM** after sorting. Neither should require expanding **About this app**.
- In Help → About this app, expand each bundled license and check that it is readable without a network connection.
- Confirm all images to show the green success mark. Check the review banner after flagging one image, the pending banner after adding a corrupt synthetic PNG and the failure banner after sorting again. Check that the heading and banner marks stay centered in all four states. With fewer than two categories, retry must stay disabled and keep the failed image listed.

Build integrity checks:

- `vision_model_quantized.onnx` must already exist in the repository.
- Its SHA-256 must match the release manifest.
- committed label embeddings must match the current category/prototype definitions.
- stale label embeddings fail the build with a developer update command instead of being regenerated implicitly.

Normal setup/build does not use Python, uv, ONNX graph extraction, the TinyCLIP full model, or tokenizer assets.

Work-session verification:

1. Classify several images and manually change at least one category.
2. Confirm the work-session status changes to autosaved.
3. Reload the page while still offline.
4. Choose **Restore previous work**, then reselect the same image files or folder. Any existing recovery backup should remain available.
5. Confirm classification results and manual changes return without any network request.
6. Use **Save work JSON**, not the results JSON export. Verify the file contains metadata/results but no image bytes or data URLs.
7. Deselect all but one category. Save and reload this draft, then repeat with no categories selected. Sorting must stay disabled until at least two categories are selected.
8. Restore part of a batch, change categories, save work and reload. After reselecting and sorting the remaining files, manually flagged images must still be in Needs Review.
9. In both languages at 320px and 390px, check that **Choose images** sits above **Choose folder** and **Choose files**. Use each picker. On desktop try dropping an image as well.
10. With both an autosave and a previous backup, expand **Manage work data**. Check the paired JSON buttons, then cancel each deletion and verify both records remain. Delete only the current autosave and check **Restore backup** still works. **Delete all saved work** must remove both records after confirmation.
