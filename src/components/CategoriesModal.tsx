"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { Category } from "@/lib/constants";

interface Props {
  open: boolean;
  categories: Category[];
  onClose: () => void;
  onChanged: () => Promise<void>;
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data as T;
}

export default function CategoriesModal({ open, categories, onClose, onChanged }: Props) {
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await onChanged();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const ok = await run(() => api("/api/categories", { method: "POST", body: JSON.stringify({ name: newName }) }));
    if (ok) setNewName("");
  };

  const startEdit = (c: Category) => {
    setEditingId(c._id);
    setEditName(c.name);
    setConfirmId(null);
    setError(null);
  };

  const saveEdit = async () => {
    if (!editingId) return;
    const target = categories.find((c) => c._id === editingId);
    if (!target || target.name === editName.trim()) {
      setEditingId(null);
      return;
    }
    const ok = await run(() =>
      api(`/api/categories/${editingId}`, { method: "PATCH", body: JSON.stringify({ name: editName }) })
    );
    if (ok) setEditingId(null);
  };

  const remove = async (id: string) => {
    const ok = await run(() => api(`/api/categories/${id}`, { method: "DELETE" }));
    if (ok) setConfirmId(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="categories-title"
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
          <div>
            <h2 id="categories-title" className="text-lg font-semibold">
              Categories
            </h2>
            <p className="text-xs text-zinc-500">
              {categories.length} {categories.length === 1 ? "category" : "categories"}. Renaming one updates every task that uses it.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            ×
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {categories.length === 0 && <p className="py-8 text-center text-sm text-zinc-500">No categories yet.</p>}
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {categories.map((c) => (
              <li key={c._id} className="flex items-center gap-3 py-2.5">
                {editingId === c._id ? (
                  <input
                    autoFocus
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") saveEdit();
                      if (e.key === "Escape") setEditingId(null);
                    }}
                    maxLength={40}
                    className="flex-1 rounded-lg border border-blue-500 bg-white px-3 py-1.5 text-sm outline-none ring-2 ring-blue-500/20 dark:bg-zinc-950"
                  />
                ) : (
                  <span className="flex-1 rounded-lg bg-zinc-100 px-3 py-1.5 text-sm font-medium dark:bg-zinc-800">{c.name}</span>
                )}

                {editingId === c._id ? (
                  <>
                    <button onClick={saveEdit} disabled={busy} className="btn-primary">
                      Save
                    </button>
                    <button onClick={() => setEditingId(null)} className="btn-ghost">
                      Cancel
                    </button>
                  </>
                ) : confirmId === c._id ? (
                  <>
                    <span className="text-xs text-zinc-500">Delete?</span>
                    <button onClick={() => remove(c._id)} disabled={busy} className="btn-danger">
                      Yes, delete
                    </button>
                    <button onClick={() => setConfirmId(null)} className="btn-ghost">
                      No
                    </button>
                  </>
                ) : (
                  <>
                    <button onClick={() => startEdit(c)} className="btn-ghost">
                      Edit
                    </button>
                    <button
                      onClick={() => {
                        setConfirmId(c._id);
                        setError(null);
                      }}
                      className="btn-ghost text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                    >
                      Delete
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="border-t border-zinc-200 px-6 py-4 dark:border-zinc-800">
          {error && (
            <p className="mb-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
              {error}
            </p>
          )}
          <form onSubmit={add} className="flex gap-2">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New category name"
              maxLength={40}
              className="flex-1 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:bg-zinc-900"
            />
            <button type="submit" disabled={busy || !newName.trim()} className="btn-primary">
              + Add
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
