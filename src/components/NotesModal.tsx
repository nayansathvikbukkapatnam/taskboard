"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

interface Props {
  open: boolean;
  title: string;
  value: string;
  onSave: (notes: string) => void;
  onClose: () => void;
}

/** Long-form notes editor: cause, how to reproduce, the fix. */
export default function NotesModal({ open, title, value, onSave, onClose }: Props) {
  const [text, setText] = useState(value);

  // Reset the draft whenever a different task's notes are opened.
  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setText(value);
    }
  }, [open, value]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        onSave(text);
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, onSave, text]);

  if (!open) return null;

  const dirty = text !== value;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="notes-title"
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-start justify-between gap-4 border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
          <div className="min-w-0">
            <h2 id="notes-title" className="text-lg font-semibold">
              Notes
            </h2>
            <p className="truncate text-xs text-zinc-500">{title}</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            ×
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          <textarea
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={"Cause:\nHow to reproduce:\nFix:"}
            rows={14}
            className="w-full resize-y rounded-xl border border-zinc-300 bg-zinc-50 px-4 py-3 font-mono text-sm leading-relaxed outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:bg-zinc-900"
          />
        </div>

        <div className="flex items-center justify-between border-t border-zinc-200 px-6 py-3 dark:border-zinc-800">
          <span className="text-[11px] text-zinc-500">⌘/Ctrl + Enter saves · Esc closes</span>
          <div className="flex gap-2">
            <button onClick={onClose} className="btn-ghost">
              Cancel
            </button>
            <button
              onClick={() => {
                onSave(text);
                onClose();
              }}
              disabled={!dirty}
              className="btn-primary"
            >
              Save notes
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
