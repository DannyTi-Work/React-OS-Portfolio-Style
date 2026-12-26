const DB_NAME = "DannyOS_DB";
const DB_VERSION = 2;
const NOTES_STORE = "notes";
const IMAGES_STORE = "noteImages";
const LEGACY_DEMO_STORE = "TestUser";

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const ORPHAN_IMAGE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

const WELCOME_NOTE_CONTENT = `Welcome to my **Note** app!

Everything you write here is saved in your browser (IndexedDB), so your notes are still here when you close the window or refresh the page.

- Click **New Note** to create a note
- Switch between **Read** and **Edit** with the button in the toolbar
- Add pictures with **Add image** while editing (markdown is supported)
- Use **Select** to delete one or several notes`;

let dbPromise = null;

function openDB() {
    if (!dbPromise) {
        dbPromise = new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                const tx = event.target.transaction;

                // Drop the old v1 demo store
                if (db.objectStoreNames.contains(LEGACY_DEMO_STORE)) {
                    db.deleteObjectStore(LEGACY_DEMO_STORE);
                }

                let notesStore;
                if (!db.objectStoreNames.contains(NOTES_STORE)) {
                    notesStore = db.createObjectStore(NOTES_STORE, {
                        keyPath: "id",
                        autoIncrement: true,
                    });
                } else {
                    notesStore = tx.objectStore(NOTES_STORE);
                }

                if (!db.objectStoreNames.contains(IMAGES_STORE)) {
                    const imagesStore = db.createObjectStore(IMAGES_STORE, {
                        keyPath: "id",
                    });
                    imagesStore.createIndex("noteId", "noteId", { unique: false });
                }

                // Seed once, when the real Note schema is first created
                if (event.oldVersion < 2) {
                    const now = Date.now();
                    notesStore.add({
                        title: "Welcome",
                        content: WELCOME_NOTE_CONTENT,
                        createdAt: now,
                        updatedAt: now,
                    });
                }
            };

            request.onsuccess = () => {
                const db = request.result;
                db.onversionchange = () => db.close();
                resolve(db);
            };

            request.onerror = () => {
                dbPromise = null;
                reject(request.error);
            };

            request.onblocked = () => {
                dbPromise = null;
                reject(new Error("IndexedDB upgrade blocked by another open tab"));
            };
        });
    }

    return dbPromise;
}

function requestToPromise(request) {
    return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

function transactionDone(tx) {
    return new Promise((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error("IndexedDB transaction aborted"));
    });
}

function generateId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function extractImageIds(content = "") {
    const ids = new Set();
    const pattern = /note-image:([A-Za-z0-9_-]+)/g;
    let match;
    while ((match = pattern.exec(content)) !== null) {
        ids.add(match[1]);
    }
    return ids;
}

export async function getAllNotes() {
    const db = await openDB();
    const tx = db.transaction(NOTES_STORE, "readonly");
    const notes = await requestToPromise(tx.objectStore(NOTES_STORE).getAll());
    return notes.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function createNote() {
    const db = await openDB();
    const now = Date.now();
    const note = {
        title: "Untitled",
        content: "",
        createdAt: now,
        updatedAt: now,
    };

    const tx = db.transaction(NOTES_STORE, "readwrite");
    const done = transactionDone(tx);
    const id = await requestToPromise(tx.objectStore(NOTES_STORE).add(note));
    await done;

    return { id, ...note };
}

/**
 * Delete images whose note no longer exists or whose markdown stopped
 * referencing them, but only after a grace period. Auto-save must never
 * destroy an image just because it was temporarily cut from the content.
 */
export async function cleanupOrphanImages(maxAgeMs = ORPHAN_IMAGE_MAX_AGE_MS) {
    const db = await openDB();

    const notesTx = db.transaction(NOTES_STORE, "readonly");
    const notes = await requestToPromise(notesTx.objectStore(NOTES_STORE).getAll());
    const referencedByNote = new Map(
        notes.map((note) => [note.id, extractImageIds(note.content || "")])
    );

    const imagesTx = db.transaction(IMAGES_STORE, "readonly");
    const images = await requestToPromise(imagesTx.objectStore(IMAGES_STORE).getAll());
    const now = Date.now();

    const staleIds = images
        .filter((image) => {
            const createdAt = image.createdAt ?? 0;
            if (now - createdAt <= maxAgeMs) return false;
            const referenced = referencedByNote.get(image.noteId);
            return !referenced || !referenced.has(image.id);
        })
        .map((image) => image.id);

    if (staleIds.length === 0) return 0;

    const writeTx = db.transaction(IMAGES_STORE, "readwrite");
    const done = transactionDone(writeTx);
    const imagesStore = writeTx.objectStore(IMAGES_STORE);
    staleIds.forEach((imageId) => imagesStore.delete(imageId));
    await done;

    return staleIds.length;
}

export async function updateNote(note) {
    const db = await openDB();
    const tx = db.transaction(NOTES_STORE, "readwrite");
    const done = transactionDone(tx);
    tx.objectStore(NOTES_STORE).put(note);
    await done;
    return note;
}

export async function deleteNotes(noteIds) {
    if (!Array.isArray(noteIds) || noteIds.length === 0) return;

    const db = await openDB();

    // Collect owned image keys first
    const imageIds = [];
    for (const noteId of noteIds) {
        const images = await getNoteImages(noteId);
        imageIds.push(...images.map((image) => image.id));
    }

    const tx = db.transaction([NOTES_STORE, IMAGES_STORE], "readwrite");
    const done = transactionDone(tx);
    const notesStore = tx.objectStore(NOTES_STORE);
    const imagesStore = tx.objectStore(IMAGES_STORE);
    noteIds.forEach((noteId) => notesStore.delete(noteId));
    imageIds.forEach((imageId) => imagesStore.delete(imageId));
    await done;
}

export function validateNoteImage(file) {
    if (!file || !file.type || !file.type.startsWith("image/")) {
        throw new Error("Only image files can be added.");
    }
    if (file.size > MAX_IMAGE_BYTES) {
        throw new Error("Images must be 10 MB or smaller.");
    }
}

export async function addNoteImage(noteId, file) {
    validateNoteImage(file);

    const db = await openDB();
    const record = {
        id: generateId(),
        noteId,
        name: file.name || "image",
        type: file.type,
        blob: file,
        createdAt: Date.now(),
    };

    try {
        const tx = db.transaction(IMAGES_STORE, "readwrite");
        const done = transactionDone(tx);
        tx.objectStore(IMAGES_STORE).put(record);
        await done;
    } catch (error) {
        throw new Error("Could not store the image. Browser storage may be full.", { cause: error });
    }

    return record;
}

export async function getNoteImages(noteId) {
    const db = await openDB();
    const tx = db.transaction(IMAGES_STORE, "readonly");
    return requestToPromise(
        tx.objectStore(IMAGES_STORE).index("noteId").getAll(noteId)
    );
}

export async function deleteNoteImages(imageIds) {
    if (!Array.isArray(imageIds) || imageIds.length === 0) return;

    const db = await openDB();
    const tx = db.transaction(IMAGES_STORE, "readwrite");
    const done = transactionDone(tx);
    const imagesStore = tx.objectStore(IMAGES_STORE);
    imageIds.forEach((imageId) => imagesStore.delete(imageId));
    await done;
}
