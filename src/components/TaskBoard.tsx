"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CATEGORIES,
  PRIORITIES,
  STATUSES,
  type Category,
  type Priority,
  type Status,
  type Task,
  type TaskInput,
} from "@/lib/constants";

const JIRA_BASE = process.env.NEXT_PUBLIC_JIRA_BASE_URL;
const PR_BASE = process.env.NEXT_PUBLIC_PR_BASE_URL;

const PRIORITY_RANK: Record<Priority, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };

const PRIORITY_STYLE: Record<Priority, string> = {
  Critical: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
  High: "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-200",
  Medium: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  Low: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
};

const STATUS_STYLE: Record<Status, string> = {
  "To Do": "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  "In Progress": "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
  "In Review": "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200",
  Blocked: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
  Done: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
};

const EMPTY_DRAFT: TaskInput = {
  jiraKey: "",
  details: "",
  priority: "Medium",
  category: "Feature",
  prNumber: "",
  status: "To Do",
  mergedToMaster: false,
};

type SortKey = "priority" | "updated" | "created";

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data as T;
}

const inputCls =
  "w-full rounded border border-transparent bg-transparent px-2 py-1 text-sm hover:border-zinc-300 focus:border-blue-500 focus:bg-white focus:outline-none dark:hover:border-zinc-700 dark:focus:bg-zinc-900";
const selectCls =
  "rounded px-2 py-1 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer";

export default function TaskBoard() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<TaskInput>(EMPTY_DRAFT);
  const [adding, setAdding] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<Status | "All">("All");
  const [categoryFilter, setCategoryFilter] = useState<Category | "All">("All");
  const [hideDone, setHideDone] = useState(true);
  const [sortKey, setSortKey] = useState<SortKey>("priority");

  useEffect(() => {
    let cancelled = false;
    api<Task[]>("/api/tasks")
      .then((data) => {
        if (cancelled) return;
        setTasks(data);
        setError(null);
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const addTask = async () => {
    if (!draft.details.trim() && !draft.jiraKey.trim()) return;
    setAdding(true);
    try {
      const created = await api<Task>("/api/tasks", { method: "POST", body: JSON.stringify(draft) });
      setTasks((t) => [created, ...t]);
      setDraft(EMPTY_DRAFT);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setAdding(false);
    }
  };

  const updateTask = async (id: string, patch: Partial<TaskInput>) => {
    const prev = tasks;
    setTasks((t) => t.map((x) => (x._id === id ? { ...x, ...patch } : x)));
    try {
      const saved = await api<Task>(`/api/tasks/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
      setTasks((t) => t.map((x) => (x._id === id ? saved : x)));
    } catch (e) {
      setTasks(prev);
      setError((e as Error).message);
    }
  };

  const deleteTask = async (id: string) => {
    if (!confirm("Delete this task?")) return;
    const prev = tasks;
    setTasks((t) => t.filter((x) => x._id !== id));
    try {
      await api(`/api/tasks/${id}`, { method: "DELETE" });
    } catch (e) {
      setTasks(prev);
      setError((e as Error).message);
    }
  };

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = tasks.filter((t) => {
      if (hideDone && t.status === "Done" && statusFilter !== "Done") return false;
      if (statusFilter !== "All" && t.status !== statusFilter) return false;
      if (categoryFilter !== "All" && t.category !== categoryFilter) return false;
      if (q && !`${t.jiraKey} ${t.details} ${t.prNumber}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return list.sort((a, b) => {
      if (sortKey === "priority") {
        const d = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        if (d !== 0) return d;
        return b.updatedAt.localeCompare(a.updatedAt);
      }
      if (sortKey === "updated") return b.updatedAt.localeCompare(a.updatedAt);
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [tasks, search, statusFilter, categoryFilter, hideDone, sortKey]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const t of tasks) c[t.status] = (c[t.status] ?? 0) + 1;
    return c;
  }, [tasks]);

  return (
    <div className="space-y-4">
      {/* Summary chips */}
      <div className="flex flex-wrap gap-2 text-xs">
        {STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(statusFilter === s ? "All" : s)}
            className={`rounded-full px-3 py-1 font-medium transition ${STATUS_STYLE[s]} ${
              statusFilter === s ? "ring-2 ring-blue-500" : "opacity-80 hover:opacity-100"
            }`}
          >
            {s} · {counts[s] ?? 0}
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search ticket, details, PR…"
          className="w-64 rounded border border-zinc-300 bg-white px-3 py-1.5 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900"
        />
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as Category | "All")}
          className="rounded border border-zinc-300 bg-white px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-900"
        >
          <option value="All">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          value={sortKey}
          onChange={(e) => setSortKey(e.target.value as SortKey)}
          className="rounded border border-zinc-300 bg-white px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-900"
        >
          <option value="priority">Sort: priority</option>
          <option value="updated">Sort: last updated</option>
          <option value="created">Sort: newest</option>
        </select>
        <label className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
          <input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} />
          Hide done
        </label>
        <span className="ml-auto text-zinc-500">
          {visible.length} of {tasks.length}
        </span>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="font-medium">
            Dismiss
          </button>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full min-w-[960px] text-left text-sm">
          <thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500 dark:bg-zinc-950">
            <tr>
              <th className="px-3 py-2 w-28">Jira</th>
              <th className="px-3 py-2">Task details</th>
              <th className="px-3 py-2 w-28">Priority</th>
              <th className="px-3 py-2 w-32">Category</th>
              <th className="px-3 py-2 w-24">PR #</th>
              <th className="px-3 py-2 w-32">Status</th>
              <th className="px-3 py-2 w-20 text-center">Merged</th>
              <th className="px-3 py-2 w-24">Updated</th>
              <th className="px-3 py-2 w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {/* Quick add row */}
            <tr className="bg-blue-50/40 dark:bg-blue-950/20">
              <td className="px-1 py-1">
                <input
                  className={inputCls}
                  placeholder="ABC-123"
                  value={draft.jiraKey}
                  onChange={(e) => setDraft({ ...draft, jiraKey: e.target.value })}
                  onKeyDown={(e) => e.key === "Enter" && addTask()}
                />
              </td>
              <td className="px-1 py-1">
                <input
                  className={inputCls}
                  placeholder="What needs doing?"
                  value={draft.details}
                  onChange={(e) => setDraft({ ...draft, details: e.target.value })}
                  onKeyDown={(e) => e.key === "Enter" && addTask()}
                />
              </td>
              <td className="px-3 py-1">
                <select
                  className={`${selectCls} ${PRIORITY_STYLE[draft.priority]}`}
                  value={draft.priority}
                  onChange={(e) => setDraft({ ...draft, priority: e.target.value as Priority })}
                >
                  {PRIORITIES.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </td>
              <td className="px-3 py-1">
                <select
                  className={`${selectCls} bg-zinc-100 dark:bg-zinc-800`}
                  value={draft.category}
                  onChange={(e) => setDraft({ ...draft, category: e.target.value as Category })}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </td>
              <td className="px-1 py-1">
                <input
                  className={inputCls}
                  placeholder="#"
                  value={draft.prNumber}
                  onChange={(e) => setDraft({ ...draft, prNumber: e.target.value })}
                  onKeyDown={(e) => e.key === "Enter" && addTask()}
                />
              </td>
              <td className="px-3 py-1">
                <select
                  className={`${selectCls} ${STATUS_STYLE[draft.status]}`}
                  value={draft.status}
                  onChange={(e) => setDraft({ ...draft, status: e.target.value as Status })}
                >
                  {STATUSES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </td>
              <td className="px-3 py-1 text-center">
                <input
                  type="checkbox"
                  checked={draft.mergedToMaster}
                  onChange={(e) => setDraft({ ...draft, mergedToMaster: e.target.checked })}
                />
              </td>
              <td className="px-3 py-1" colSpan={2}>
                <button
                  onClick={addTask}
                  disabled={adding || (!draft.details.trim() && !draft.jiraKey.trim())}
                  className="rounded bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-40"
                >
                  {adding ? "Adding…" : "Add"}
                </button>
              </td>
            </tr>

            {loading && (
              <tr>
                <td colSpan={9} className="px-3 py-8 text-center text-zinc-500">
                  Loading…
                </td>
              </tr>
            )}
            {!loading && visible.length === 0 && (
              <tr>
                <td colSpan={9} className="px-3 py-8 text-center text-zinc-500">
                  {tasks.length === 0 ? "No tasks yet. Add one above." : "Nothing matches the current filters."}
                </td>
              </tr>
            )}

            {visible.map((t) => (
              <TaskRow key={t._id} task={t} onUpdate={updateTask} onDelete={deleteTask} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function TaskRow({
  task,
  onUpdate,
  onDelete,
}: {
  task: Task;
  onUpdate: (id: string, patch: Partial<TaskInput>) => void;
  onDelete: (id: string) => void;
}) {
  const done = task.status === "Done";
  return (
    <tr className={done ? "opacity-60" : ""}>
      <td className="px-1 py-1">
        <TextCell
          value={task.jiraKey}
          mono
          href={JIRA_BASE && task.jiraKey ? `${JIRA_BASE}${task.jiraKey}` : undefined}
          onSave={(v) => onUpdate(task._id, { jiraKey: v })}
        />
      </td>
      <td className="px-1 py-1">
        <TextCell value={task.details} onSave={(v) => onUpdate(task._id, { details: v })} />
      </td>
      <td className="px-3 py-1">
        <select
          className={`${selectCls} ${PRIORITY_STYLE[task.priority]}`}
          value={task.priority}
          onChange={(e) => onUpdate(task._id, { priority: e.target.value as Priority })}
        >
          {PRIORITIES.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </td>
      <td className="px-3 py-1">
        <select
          className={`${selectCls} bg-zinc-100 dark:bg-zinc-800`}
          value={task.category}
          onChange={(e) => onUpdate(task._id, { category: e.target.value as Category })}
        >
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </td>
      <td className="px-1 py-1">
        <TextCell
          value={task.prNumber}
          mono
          href={PR_BASE && task.prNumber ? `${PR_BASE}${task.prNumber.replace(/^#/, "")}` : undefined}
          onSave={(v) => onUpdate(task._id, { prNumber: v })}
        />
      </td>
      <td className="px-3 py-1">
        <select
          className={`${selectCls} ${STATUS_STYLE[task.status]}`}
          value={task.status}
          onChange={(e) => onUpdate(task._id, { status: e.target.value as Status })}
        >
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </td>
      <td className="px-3 py-1 text-center">
        <input
          type="checkbox"
          checked={task.mergedToMaster}
          onChange={(e) => onUpdate(task._id, { mergedToMaster: e.target.checked })}
        />
      </td>
      <td className="px-3 py-1 text-xs text-zinc-500" title={new Date(task.updatedAt).toLocaleString()}>
        {relativeTime(task.updatedAt)}
      </td>
      <td className="px-2 py-1 text-center">
        <button
          onClick={() => onDelete(task._id)}
          title="Delete"
          className="rounded px-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
        >
          ×
        </button>
      </td>
    </tr>
  );
}

function TextCell({
  value,
  onSave,
  mono,
  href,
}: {
  value: string;
  onSave: (v: string) => void;
  mono?: boolean;
  href?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value);

  const startEditing = () => {
    setText(value);
    setEditing(true);
  };

  const commit = () => {
    setEditing(false);
    if (text.trim() !== value) onSave(text.trim());
  };

  if (editing) {
    return (
      <input
        autoFocus
        className={`${inputCls} ${mono ? "font-mono" : ""}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") {
            setText(value);
            setEditing(false);
          }
        }}
      />
    );
  }

  return (
    <div
      onClick={startEditing}
      className={`min-h-[28px] cursor-text rounded px-2 py-1 hover:bg-zinc-50 dark:hover:bg-zinc-800 ${
        mono ? "font-mono text-xs" : ""
      } ${value ? "" : "text-zinc-400"}`}
    >
      {href && value ? (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="text-blue-600 hover:underline dark:text-blue-400"
        >
          {value}
        </a>
      ) : (
        value || "—"
      )}
    </div>
  );
}

function relativeTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}
