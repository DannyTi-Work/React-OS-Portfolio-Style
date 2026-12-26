# Note images live in an IndexedDB store referenced by short markdown links

Uploaded images are persisted in a dedicated IndexedDB object store rather than embedded in the note text. The note's markdown carries only a short reference (`![alt](note-image:<id>)`) that the renderer resolves to the stored image. Images are owned by their note: deleting the note deletes its image records.

Unreferenced images are **not** swept on save. An earlier version did that, but auto-save permanently deleted an image whose markdown line was temporarily cut while editing. `cleanupOrphanImages()` instead runs when the Note app opens and only removes images older than 24 hours that are unreferenced or owned by a missing note.

## Considered Options

- **Inline base64 data URLs in markdown:** simplest (no extra store, `react-markdown` renders them natively), but the edit textarea becomes a wall of base64 and note records bloat — rejected.
- **Session-only object URLs:** images disappear on reload — rejected.
