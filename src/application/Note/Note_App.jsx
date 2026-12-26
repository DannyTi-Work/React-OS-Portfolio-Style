import React, { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";

import { FiX } from "react-icons/fi";
import { FaWindowMinimize } from "react-icons/fa6";
import { MdFullscreen } from "react-icons/md";
import { TbLayoutSidebarLeftCollapse, TbLayoutSidebarLeftExpand } from "react-icons/tb";

import {
    getAllNotes,
    createNote,
    updateNote,
    deleteNotes,
    addNoteImage,
    getNoteImages,
} from "../../database/Note_DB/Note_DB_Controller.js";

import "./Note.css";

const APPLICATION_NAME = "Note";
const SAVE_DEBOUNCE_MS = 450;

function formatDateTime(timestamp) {
    const date = new Date(timestamp);
    const datePart = date.toLocaleDateString("en-GB");
    const timePart = date.toLocaleTimeString("en-GB");
    return `[ ${datePart} | ${timePart} ]`;
}

function noteUrlTransform(url) {
    if (typeof url === "string" && url.startsWith("note-image:")) {
        return url;
    }
    return defaultUrlTransform(url);
}

export const Note_Executable = forwardRef(({ onClick_Open }, iconRef) => {
    const Note_Icon_Image = "./Assets/Image/Icons/hewwo.png";

    return (
        // Note Executable
        <div
            id="Note_Executable"
            className="Global_Executable_Setting"
            ref={iconRef}
            onDoubleClick={onClick_Open}
        >
            <div id="Note_ImageIcon">
                <img src={Note_Icon_Image} alt="Note Icon" />
            </div>
            <p>{APPLICATION_NAME}</p>
        </div>
    );
});

export const Note_App = forwardRef(
    ({ onClick_Close, onClick_Minimize, onClick_Maximize }, appRef) => {
        const [notes, setNotes] = useState([]);
        const [currentNoteId, setCurrentNoteId] = useState(null);
        const [mode, setMode] = useState("read");
        const [sidebarOpen, setSidebarOpen] = useState(true);
        const [isSelecting, setIsSelecting] = useState(false);
        const [selectedIds, setSelectedIds] = useState([]);
        const [imageUrls, setImageUrls] = useState({});
        const [imagesVersion, setImagesVersion] = useState(0);
        const [isLoading, setIsLoading] = useState(true);
        const [isUploading, setIsUploading] = useState(false);
        const [errorMessage, setErrorMessage] = useState("");

        const notesRef = useRef([]);
        const saveTimersRef = useRef(new Map());
        const titleInputRef = useRef(null);
        const textareaRef = useRef(null);
        const focusTitleRef = useRef(false);

        const applyNotes = useCallback((updater) => {
            const nextNotes = typeof updater === "function" ? updater(notesRef.current) : updater;
            notesRef.current = nextNotes;
            setNotes(nextNotes);
        }, []);

        const persistNote = useCallback(async (noteId) => {
            const pendingTimer = saveTimersRef.current.get(noteId);
            if (pendingTimer) {
                clearTimeout(pendingTimer);
                saveTimersRef.current.delete(noteId);
            }

            const note = notesRef.current.find((item) => item.id === noteId);
            if (!note) return;

            const savedNote = { ...note, updatedAt: Date.now() };
            await updateNote(savedNote);

            applyNotes((prev) =>
                prev
                    .map((item) =>
                        item.id === noteId ? { ...item, updatedAt: savedNote.updatedAt } : item
                    )
                    .sort((a, b) => b.updatedAt - a.updatedAt)
            );
        }, [applyNotes]);

        const flushPending = useCallback(async (noteId) => {
            if (noteId == null) return;
            if (!saveTimersRef.current.has(noteId)) return;
            await persistNote(noteId);
        }, [persistNote]);

        const reportError = useCallback((message, error) => {
            console.error(message, error);
            setErrorMessage(message);
        }, []);

        const scheduleSave = useCallback((noteId) => {
            const timers = saveTimersRef.current;
            const existing = timers.get(noteId);
            if (existing) clearTimeout(existing);

            const timer = setTimeout(() => {
                timers.delete(noteId);
                persistNote(noteId).catch((error) =>
                    reportError("Could not save this note. Check that browser storage is available.", error)
                );
            }, SAVE_DEBOUNCE_MS);

            timers.set(noteId, timer);
        }, [persistNote, reportError]);

        const currentNote = useMemo(
            () => notes.find((note) => note.id === currentNoteId) ?? null,
            [notes, currentNoteId]
        );

        // Load notes when the window opens
        useEffect(() => {
            let cancelled = false;
            setIsLoading(true);

            getAllNotes()
                .then((loadedNotes) => {
                    if (cancelled) return;
                    notesRef.current = loadedNotes;
                    setNotes(loadedNotes);
                    if (loadedNotes.length > 0) {
                        setCurrentNoteId(loadedNotes[0].id);
                        setMode("read");
                    }
                    setIsLoading(false);
                })
                .catch((error) => {
                    if (cancelled) return;
                    reportError("Could not load notes from browser storage.", error);
                    setIsLoading(false);
                });

            return () => {
                cancelled = true;
            };
        }, [reportError]);

        // Flush pending edits if the window unmounts mid-debounce
        useEffect(() => {
            const timers = saveTimersRef.current;
            return () => {
                for (const [noteId, timer] of timers) {
                    clearTimeout(timer);
                    const note = notesRef.current.find((item) => item.id === noteId);
                    if (note) {
                        updateNote({ ...note, updatedAt: Date.now() }).catch((error) =>
                            console.error("Failed to flush note on close:", error)
                        );
                    }
                }
                timers.clear();
            };
        }, []);

        // Load and revoke object URLs for the selected note's images
        useEffect(() => {
            setImageUrls({});
            if (currentNoteId == null) return undefined;

            let cancelled = false;
            let createdUrls = [];

            getNoteImages(currentNoteId)
                .then((images) => {
                    if (cancelled) return;
                    const urlMap = {};
                    createdUrls = images.map((image) => {
                        const url = URL.createObjectURL(image.blob);
                        urlMap[image.id] = url;
                        return url;
                    });
                    setImageUrls(urlMap);
                })
                .catch((error) => console.error("Failed to load note images:", error));

            return () => {
                cancelled = true;
                createdUrls.forEach((url) => URL.revokeObjectURL(url));
            };
        }, [currentNoteId, imagesVersion]);

        // Focus title on a new note; focus content when entering Edit mode otherwise
        useEffect(() => {
            if (mode !== "edit") return;
            if (focusTitleRef.current) {
                focusTitleRef.current = false;
                titleInputRef.current?.focus();
                titleInputRef.current?.select();
            } else {
                textareaRef.current?.focus();
            }
        }, [mode, currentNoteId]);

        const handleSelectNote = async (noteId) => {
            if (isSelecting) {
                toggleSelected(noteId);
                return;
            }
            if (noteId === currentNoteId) return;

            if (currentNoteId != null) {
                try {
                    await flushPending(currentNoteId);
                } catch (error) {
                    reportError("Could not save the previous note.", error);
                }
            }
            setCurrentNoteId(noteId);
            setMode("read");
        };

        const handleCreateNote = async () => {
            setErrorMessage("");
            try {
                if (currentNoteId != null) {
                    await flushPending(currentNoteId);
                }
                const newNote = await createNote();
                applyNotes((prev) =>
                    [newNote, ...prev].sort((a, b) => b.updatedAt - a.updatedAt)
                );
                setCurrentNoteId(newNote.id);
                setMode("edit");
                focusTitleRef.current = true;
                setIsSelecting(false);
                setSelectedIds([]);
            } catch (error) {
                reportError("Could not create a new note.", error);
            }
        };

        const handleTitleChange = (event) => {
            if (currentNoteId == null) return;
            const value = event.target.value;
            applyNotes((prev) =>
                prev.map((note) => (note.id === currentNoteId ? { ...note, title: value } : note))
            );
            scheduleSave(currentNoteId);
        };

        const handleContentChange = (event) => {
            if (currentNoteId == null) return;
            const value = event.target.value;
            applyNotes((prev) =>
                prev.map((note) => (note.id === currentNoteId ? { ...note, content: value } : note))
            );
            scheduleSave(currentNoteId);
        };

        const handleToggleMode = async () => {
            if (!currentNote) return;
            if (mode === "read") {
                setMode("edit");
                return;
            }

            try {
                await flushPending(currentNote.id);
            } catch (error) {
                reportError("Could not save this note.", error);
            }
            setMode("read");
        };

        const handleImageUpload = async (event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = "";
            if (!currentNote || files.length === 0) return;

            const noteId = currentNote.id;
            setErrorMessage("");
            setIsUploading(true);

            // Cancel pending debounce so an older save cannot sweep the new images
            const pendingTimer = saveTimersRef.current.get(noteId);
            if (pendingTimer) {
                clearTimeout(pendingTimer);
                saveTimersRef.current.delete(noteId);
            }

            try {
                const snippets = [];
                for (const file of files) {
                    const record = await addNoteImage(noteId, file);
                    const alt = (file.name || "image").replace(/[[\]]/g, "");
                    snippets.push(`![${alt}](note-image:${record.id})`);
                }

                const latestContent = notesRef.current.find((note) => note.id === noteId)?.content ?? "";
                const textarea = textareaRef.current;
                const hasSelection = textarea && textarea.value === latestContent;
                const start = hasSelection ? textarea.selectionStart ?? latestContent.length : latestContent.length;
                const end = hasSelection ? textarea.selectionEnd ?? start : latestContent.length;
                const before = latestContent.slice(0, start);
                const after = latestContent.slice(end);
                const prefix = before.length > 0 && !before.endsWith("\n") ? "\n" : "";
                const suffix = after.length > 0 && !after.startsWith("\n") ? "\n" : "";
                const inserted = `${prefix}${snippets.join("\n")}${suffix}`;
                const newContent = before + inserted + after;
                const caretPosition = (before + inserted).length;

                applyNotes((prev) =>
                    prev.map((note) =>
                        note.id === noteId ? { ...note, content: newContent } : note
                    )
                );
                setImagesVersion((version) => version + 1);

                await persistNote(noteId);

                requestAnimationFrame(() => {
                    const textareaAfter = textareaRef.current;
                    if (textareaAfter) {
                        textareaAfter.focus();
                        textareaAfter.setSelectionRange(caretPosition, caretPosition);
                    }
                });
            } catch (error) {
                reportError("Could not add that image. Only image files can be added.", error);
            } finally {
                setIsUploading(false);
            }
        };

        const handleToggleSelecting = () => {
            if (isSelecting) {
                setIsSelecting(false);
                setSelectedIds([]);
            } else {
                setIsSelecting(true);
                setSelectedIds([]);
            }
        };

        const toggleSelected = (noteId) => {
            setSelectedIds((prev) =>
                prev.includes(noteId) ? prev.filter((id) => id !== noteId) : [...prev, noteId]
            );
        };

        const handleDeleteSelected = async () => {
            if (selectedIds.length === 0) return;

            const count = selectedIds.length;
            const confirmed = window.confirm(
                `Delete ${count} note${count === 1 ? "" : "s"}? This cannot be undone.`
            );
            if (!confirmed) return;

            const ids = [...selectedIds];
            setErrorMessage("");

            // Drop queued saves for the deleted notes
            ids.forEach((id) => {
                const timer = saveTimersRef.current.get(id);
                if (timer) {
                    clearTimeout(timer);
                    saveTimersRef.current.delete(id);
                }
            });

            try {
                await deleteNotes(ids);
                const remaining = notesRef.current.filter((note) => !ids.includes(note.id));
                applyNotes(remaining);

                if (ids.includes(currentNoteId)) {
                    const nextNote = remaining[0] ?? null;
                    setCurrentNoteId(nextNote ? nextNote.id : null);
                    setMode("read");
                }

                setSelectedIds([]);
                setIsSelecting(false);
            } catch (error) {
                reportError("Could not delete the selected notes.", error);
            }
        };

        const markdownComponents = useMemo(() => ({
            img: ({ node, src, alt }) => {
                const match = typeof src === "string" ? src.match(/^note-image:(.+)$/) : null;
                if (match) {
                    const url = imageUrls[match[1]];
                    if (!url) {
                        return <span className="Note_Missing_Image">[ image unavailable ]</span>;
                    }
                    return <img className="Note_Markdown_Image" src={url} alt={alt || "Note image"} />;
                }
                return <img className="Note_Markdown_Image" src={src} alt={alt || "Note image"} />;
            },
            a: ({ node, ...props }) => (
                <a {...props} target="_blank" rel="noreferrer" />
            ),
        }), [imageUrls]);

        return (
            // Note Application Container
            <div
                id="Note_App"
                className="Global_Application_Setting"
                ref={appRef}
            >
                {/* Title */}
                <div className="Note_Title">
                    <div className="Note_Title_Name">
                        <p>[ {APPLICATION_NAME} ]</p>
                    </div>
                    <div className="Note_Title_Action">
                        {sidebarOpen ? (
                            <TbLayoutSidebarLeftCollapse
                                className="action_sidebar"
                                onClick={() => setSidebarOpen(false)}
                                title="Hide sidebar"
                                aria-label="Hide sidebar"
                            />
                        ) : (
                            <TbLayoutSidebarLeftExpand
                                className="action_sidebar"
                                onClick={() => setSidebarOpen(true)}
                                title="Show sidebar"
                                aria-label="Show sidebar"
                            />
                        )}
                        <FaWindowMinimize className="action_minimize" onClick={onClick_Minimize} alt="Minimize" />
                        <MdFullscreen className="action_maximize" onClick={onClick_Maximize} alt="Fullscreen" />
                        <FiX className="action_close" onClick={onClick_Close} alt="Close" />
                    </div>
                </div>

                {/* Display */}
                <div className={`Note_Display${sidebarOpen ? "" : " Note_Display_Sidebar_Hidden"}`}>
                    {sidebarOpen && (
                        <div className="sidebar">
                            <div className="Note_Sidebar_Toolbar">
                                {isSelecting ? (
                                    <>
                                        <button
                                            type="button"
                                            className="Note_Button Note_Button_Danger"
                                            onClick={handleDeleteSelected}
                                            disabled={selectedIds.length === 0}
                                        >
                                            Delete ({selectedIds.length})
                                        </button>
                                        <button
                                            type="button"
                                            className="Note_Button"
                                            onClick={handleToggleSelecting}
                                        >
                                            Cancel
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <button
                                            type="button"
                                            className="Note_Button"
                                            onClick={handleCreateNote}
                                        >
                                            + New Note
                                        </button>
                                        <button
                                            type="button"
                                            className="Note_Button"
                                            onClick={handleToggleSelecting}
                                            disabled={notes.length === 0}
                                        >
                                            Select
                                        </button>
                                    </>
                                )}
                            </div>

                            <ul className="Note_List">
                                {notes.map((note) => {
                                    const isActive = note.id === currentNoteId;
                                    const isChecked = selectedIds.includes(note.id);
                                    return (
                                        <li
                                            key={note.id}
                                            className={`Note_List_Item${isActive ? " Note_List_Item_Active" : ""}`}
                                        >
                                            {isSelecting && (
                                                <input
                                                    type="checkbox"
                                                    className="Note_Select_Checkbox"
                                                    checked={isChecked}
                                                    onChange={() => toggleSelected(note.id)}
                                                    aria-label={`Select ${note.title || "Untitled"}`}
                                                />
                                            )}
                                            <button
                                                type="button"
                                                className="Note_List_Button"
                                                onClick={() => handleSelectNote(note.id)}
                                            >
                                                <span className="Note_List_Label">
                                                    {note.title || "Untitled"}
                                                </span>
                                                <span className="Note_List_Date">
                                                    {formatDateTime(note.updatedAt)}
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}
                                {!isLoading && notes.length === 0 && (
                                    <li className="Note_List_Empty">No notes yet</li>
                                )}
                            </ul>
                        </div>
                    )}

                    <div className="content">
                        {errorMessage && (
                            <div className="Note_Error" role="alert">{errorMessage}</div>
                        )}

                        {currentNote ? (
                            <>
                                <div className="Note_Content_Toolbar">
                                    <span className="Note_Content_Date">
                                        {formatDateTime(currentNote.updatedAt)}
                                    </span>
                                    <button
                                        type="button"
                                        className="Note_Button"
                                        onClick={handleToggleMode}
                                    >
                                        {mode === "read" ? "Edit" : "Read"}
                                    </button>
                                    {mode === "edit" && (
                                        <label className="Note_Button Note_Image_Button">
                                            {isUploading ? "Adding..." : "Add image"}
                                            <input
                                                type="file"
                                                accept="image/*"
                                                multiple
                                                onChange={handleImageUpload}
                                                disabled={isUploading}
                                            />
                                        </label>
                                    )}
                                </div>

                                {mode === "read" ? (
                                    <div className="Note_Read">
                                        <h1 className="Note_Read_Heading">
                                            {currentNote.title || "Untitled"}
                                        </h1>
                                        <ReactMarkdown
                                            urlTransform={noteUrlTransform}
                                            components={markdownComponents}
                                        >
                                            {currentNote.content}
                                        </ReactMarkdown>
                                        {!currentNote.content.trim() && (
                                            <p className="Note_Empty_Content">
                                                This note is empty. Switch to Edit to write something.
                                            </p>
                                        )}
                                    </div>
                                ) : (
                                    <div className="Note_Edit">
                                        <input
                                            ref={titleInputRef}
                                            type="text"
                                            className="Note_Title_Input"
                                            value={currentNote.title}
                                            onChange={handleTitleChange}
                                            placeholder="Untitled"
                                            aria-label="Note title"
                                        />
                                        <textarea
                                            ref={textareaRef}
                                            className="Note_Content_Input"
                                            value={currentNote.content}
                                            onChange={handleContentChange}
                                            placeholder="Write your note in markdown..."
                                            aria-label="Note content"
                                        />
                                    </div>
                                )}
                            </>
                        ) : (
                            <div className="Note_Empty_State">
                                {isLoading
                                    ? "Loading notes..."
                                    : "No note selected. Create a new note to get started."}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    }
);
