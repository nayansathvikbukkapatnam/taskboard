"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ENVIRONMENTS,
  PRIORITIES,
  STATUSES,
  type Environment,
  type Priority,
  type Status,
  type Task,
  type TaskInput,
} from "@/lib/constants";
import PrCell from "./PrCell";
import NotesModal from "./NotesModal";

const JIRA_BASE = process.env.NEXT_PUBLIC_JIRA_BASE_URL;

const PRIORITY_RANK: Record<Priority, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };

const PRIORITY_STYLE: Record<Priority, string> = {
  Critical: "bg-rose-900 text-white font-semibold",
  High: "bg-red-600 text-white font-semibold",
  Medium: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  Low: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
};
const PRIORITY_DOT: Record<Priority, string> = {
  Critical: "#fda4af",
  High: "#fecaca",
  Medium: "#f59e0b",
  Low: "#a1a1aa",
};

const STATUS_STYLE: Record<Status, string> = {
  "To Do": "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  "In Progress": "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
  "In Review": "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200",
  Blocked: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
  Done: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
};
const STATUS_DOT: Record<Status, string> = {
  "To Do": "#94a3b8",
  "In Progress": "#3b82f6",
  "In Review": "#8b5cf6",
  Blocked: "#ef4444",
  Done: "#10b981",
};
const ENV_STYLE: Record<string, string> = {
  "": "bg-zinc-100 text-zinc-400 dark:bg-zinc-800",
  Dev: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  Stage: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  Prod: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
};
const ENV_DOT: Record<string, string> = { "": "#d4d4d8", Dev: "#0ea5e9", Stage: "#f59e0b", Prod: "#ef4444" };

const STAT_CLASS: Record<Status, string> = {
  "To Do": "stat-todo",
  "In Progress": "stat-progress",
  "In Review": "stat-review",
  Blocked: "stat-blocked",
  Done: "stat-done",
};

function StatIcon({ status }: { status: Status }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (status) {
    case "To Do":
      return <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" {...common}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
    case "In Progress":
      return <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" {...common}><path d="M21 12a9 9 0 1 1-6.2-8.6" /><path d="M21 3v6h-6" /></svg>;
    case "In Review":
      return <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" {...common}><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>;
    case "Blocked":
      return <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" {...common}><circle cx="12" cy="12" r="9" /><path d="M5.6 5.6l12.8 12.8" /></svg>;
    case "Done":
      return <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" {...common}><path d="M20 6L9 17l-5-5" /></svg>;
  }
}

const EMPTY_DRAFT: TaskInput = {
  jiraKey: "",
  details: "",
  priority: "Medium",
  category: "",
  environment: "",
  location: "",
  prs: [],
  mergedToDev: false,
  status: "To Do",
  reopened: false,
  mergedToMaster: false,
  dataFixed: false,
  comments: "",
  notes: "",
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
  "w-full rounded px-1.5 py-1 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer";

/** Category options for a select: the live list, plus the current value if it is no longer in the list. */
function categoryOptions(categories: string[], current: string) {
  return current && !categories.includes(current) ? [...categories, current] : categories;
}

export default function TaskBoard({ categories, repos }: { categories: string[]; repos: string[] }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<TaskInput>(EMPTY_DRAFT);
  const [adding, setAdding] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  /** Which task's notes are open in the dialog; "draft" for the add row. */
  const [notesFor, setNotesFor] = useState<Task | "draft" | null>(null);

  const openAdd = () => {
    setDraft(EMPTY_DRAFT);
    setAddOpen(true);
  };
  const cancelAdd = () => {
    setAddOpen(false);
    setDraft(EMPTY_DRAFT);
  };

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<Status | "All">("All");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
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

  // Reload tasks when categories change (a rename rewrites task categories server-side).
  const categoriesKey = categories.join("\u0000");
  useEffect(() => {
    if (loading) return;
    api<Task[]>("/api/tasks")
      .then(setTasks)
      .catch((e: Error) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoriesKey]);

  const addTask = async () => {
    if (!draft.details.trim() && !draft.jiraKey.trim()) return;
    setAdding(true);
    try {
      const created = await api<Task>("/api/tasks", {
        method: "POST",
        body: JSON.stringify(draft),
      });
      setTasks((t) => [created, ...t]);
      setDraft(EMPTY_DRAFT);
      setAddOpen(false);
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
      const prText = (t.prs ?? []).map((p) => `${p.repo} #${p.number} ${p.number}`).join(" ");
      const hay = `${t.jiraKey} ${t.details} ${prText} ${t.comments} ${t.location ?? ""} ${t.environment ?? ""} ${t.notes ?? ""}`;
      if (q && !hay.toLowerCase().includes(q)) return false;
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

  // "All" view: no status filter and Done rows not hidden.
  const allActive = statusFilter === "All" && !hideDone;
  const showAll = () => {
    setStatusFilter("All");
    setHideDone(false);
  };

  // Repos ordered by how often they appear on tasks, so the usual ones come first in the picker.
  const reposByUsage = useMemo(() => {
    const use: Record<string, number> = {};
    for (const t of tasks) for (const pr of t.prs ?? []) use[pr.repo] = (use[pr.repo] ?? 0) + 1;
    return repos
      .map((r, i) => ({ r, i, n: use[r] ?? 0 }))
      .sort((a, b) => b.n - a.n || a.i - b.i)
      .map((x) => x.r);
  }, [repos, tasks]);

  return (
    <div className="space-y-4">
      {/* Stat cards: "All" first, then one per status */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <button
          onClick={showAll}
          className={`stat surface stat-all ${allActive ? "active" : ""} p-4 text-left`}
          title="Show every task, including Done"
        >
          <div className="relative flex items-start justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">All tasks</div>
              <div className="mt-1 text-3xl font-bold tabular-nums tracking-tight">{tasks.length}</div>
            </div>
            <span className="stat-icon">
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="16" rx="3" /><path d="M3 10h18M9 4v16" />
              </svg>
            </span>
          </div>
          <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-black/5 dark:bg-white/10">
            <div className="h-full w-full rounded-full" style={{ background: "linear-gradient(90deg, var(--from), var(--to))" }} />
          </div>
        </button>
        {STATUSES.map((st) => {
          const active = statusFilter === st;
          const n = counts[st] ?? 0;
          const pct = tasks.length ? Math.round((n / tasks.length) * 100) : 0;
          return (
            <button
              key={st}
              onClick={() => setStatusFilter(active ? "All" : st)}
              className={`stat surface ${STAT_CLASS[st]} ${active ? "active" : ""} p-4 text-left`}
            >
              <div className="relative flex items-start justify-between">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">{st}</div>
                  <div className="mt-1 text-3xl font-bold tabular-nums tracking-tight">{n}</div>
                </div>
                <span className="stat-icon">
                  <StatIcon status={st} />
                </span>
              </div>
              <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-black/5 dark:bg-white/10">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${pct}%`, background: `linear-gradient(90deg, var(--from), var(--to))` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="surface flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 text-sm">
        <button
          onClick={addOpen ? cancelAdd : openAdd}
          className={
            addOpen
              ? "rounded-full border border-zinc-300 px-4 py-1.5 text-sm font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              : "cta-btn rounded-full px-4 py-1.5 text-sm font-semibold text-white"
          }
        >
          {addOpen ? "Cancel" : "+ Add task"}
        </button>
        <label className="relative">
          <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ticket, details, unit, PR, notes…"
            className="w-80 rounded-full border border-zinc-300 bg-white/70 py-1.5 pl-9 pr-3 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-950/60 dark:focus:bg-zinc-900"
          />
        </label>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-full border border-zinc-300 bg-white/70 px-3 py-1.5 dark:border-zinc-700 dark:bg-zinc-950/60"
        >
          <option value="All">All categories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          value={sortKey}
          onChange={(e) => setSortKey(e.target.value as SortKey)}
          className="rounded-full border border-zinc-300 bg-white/70 px-3 py-1.5 dark:border-zinc-700 dark:bg-zinc-950/60"
        >
          <option value="priority">Sort: priority</option>
          <option value="updated">Sort: last updated</option>
          <option value="created">Sort: newest</option>
        </select>
        <label className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
          <input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} />
          Hide done
        </label>
        <span className="ml-auto text-xs text-zinc-500">
          Showing <span className="font-medium text-zinc-700 dark:text-zinc-200">{visible.length}</span> of {tasks.length}
        </span>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="font-medium">
            Dismiss
          </button>
        </div>
      )}

      {/* Table */}
      <div className="surface overflow-hidden rounded-2xl">
        <table className="w-full table-fixed text-left text-sm">
          <thead className="sticky top-0 z-10 bg-zinc-50/80 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 backdrop-blur dark:bg-zinc-950/60">
            <tr>
              <th className="w-16 px-2 py-3 leading-tight">Jira Number</th>
              <th className="w-[17%] px-2 py-3">Task details</th>
              <th className="w-[9%] px-1 py-3">Priority</th>
              <th className="w-[9%] px-1 py-3">Category</th>
              <th className="w-[7%] px-1 py-3">Env</th>
              <th className="w-[7%] px-2 py-3 leading-tight">Location / Unit</th>
              <th className="w-14 px-1 py-3 text-center text-[10px] leading-tight">Merged to Dev</th>
              <th className="w-[8%] px-2 py-3">Pull requests</th>
              <th className="w-[8%] px-1 py-3">Status</th>
              <th className="w-12 px-1 py-3 text-center text-[10px] leading-tight">Re­opened</th>
              <th className="w-14 px-1 py-3 text-center text-[10px] leading-tight">Merged to Master</th>
              <th className="w-14 px-1 py-3 text-center text-[10px] leading-tight">Data fixed?</th>
              <th className="px-2 py-3">Comments</th>
              <th className="w-14 px-1 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-white/5">
            {/* Add row, shown only after "+ Add task" */}
            {addOpen && (
            <tr
              className="row-in bg-blue-50/60 dark:bg-blue-950/25"
              onKeyDown={(e) => e.key === "Escape" && cancelAdd()}
            >
              <td className="px-2 py-2">
                <input
                  autoFocus
                  className={inputCls}
                  placeholder="ABC-123"
                  value={draft.jiraKey}
                  onChange={(e) => setDraft({ ...draft, jiraKey: e.target.value })}
                  onKeyDown={(e) => e.key === "Enter" && addTask()}
                />
              </td>
              <td className="px-2 py-2">
                <input
                  className={inputCls}
                  placeholder="What needs doing?"
                  value={draft.details}
                  onChange={(e) => setDraft({ ...draft, details: e.target.value })}
                  onKeyDown={(e) => e.key === "Enter" && addTask()}
                />
              </td>
              <td className="px-3 py-2">
<span className="pill" style={{ "--dot": PRIORITY_DOT[draft.priority] } as React.CSSProperties}>
                <select
                  className={`${selectCls} ${PRIORITY_STYLE[draft.priority]}`}
                  value={draft.priority}
                  onChange={(e) => setDraft({ ...draft, priority: e.target.value as Priority })}
                >
                  {PRIORITIES.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
</span>
              </td>
              <td className="px-3 py-2">
                <select
                  className={`${selectCls} ${draft.category ? "bg-zinc-100 dark:bg-zinc-800" : "bg-zinc-100 text-zinc-400 dark:bg-zinc-800"}`}
                  value={draft.category}
                  onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                >
                  <option value="">Select category</option>
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </td>
              <td className="px-1 py-2">
                <EnvSelect value={draft.environment} onChange={(environment) => setDraft({ ...draft, environment })} />
              </td>
              <td className="px-1 py-2">
                <input
                  className={inputCls}
                  placeholder="Lubbock, 0345"
                  value={draft.location}
                  onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                  onKeyDown={(e) => e.key === "Enter" && addTask()}
                />
              </td>
              <td className="px-2 py-2 text-center">
                <label className="switch" title="Merged to dev">
                  <input
                    type="checkbox"
                    checked={draft.mergedToDev}
                    onChange={(e) => setDraft({ ...draft, mergedToDev: e.target.checked })}
                  />
                  <span className="track"><span className="thumb" /></span>
                </label>
              </td>
              <td className="px-3 py-2">
                <PrCell prs={draft.prs} repos={reposByUsage} onChange={(prs) => setDraft({ ...draft, prs })} />
              </td>
              <td className="px-3 py-2">
<span className="pill" style={{ "--dot": STATUS_DOT[draft.status] } as React.CSSProperties}>
                <select
                  className={`${selectCls} ${STATUS_STYLE[draft.status]}`}
                  value={draft.status}
                  onChange={(e) => setDraft({ ...draft, status: e.target.value as Status })}
                >
                  {STATUSES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
</span>
              </td>
              <td className="px-1 py-2 text-center">
                <ReopenButton
                  reopened={draft.reopened}
                  onToggle={() =>
                    setDraft({ ...draft, reopened: !draft.reopened, status: !draft.reopened && draft.status === "Done" ? "To Do" : draft.status })
                  }
                />
              </td>
              <td className="px-2 py-2 text-center">
                <label className="switch" title="Merged to master">
                  <input
                    type="checkbox"
                    checked={draft.mergedToMaster}
                    onChange={(e) => setDraft({ ...draft, mergedToMaster: e.target.checked })}
                  />
                  <span className="track"><span className="thumb" /></span>
                </label>
              </td>
              <td className="px-1 py-2 text-center">
                <label className="switch" title="Data fixed?">
                  <input
                    type="checkbox"
                    checked={draft.dataFixed}
                    onChange={(e) => setDraft({ ...draft, dataFixed: e.target.checked })}
                  />
                  <span className="track"><span className="thumb" /></span>
                </label>
              </td>
              <td className="px-2 py-2">
                <input
                  className={inputCls}
                  placeholder="Note…"
                  value={draft.comments}
                  onChange={(e) => setDraft({ ...draft, comments: e.target.value })}
                  onKeyDown={(e) => e.key === "Enter" && addTask()}
                />
              </td>
              <td className="px-1 py-2 text-center">
                <div className="flex items-center justify-center gap-1">
                <NotesButton hasNotes={!!draft.notes} onClick={() => setNotesFor("draft")} />
                <button
                  onClick={addTask}
                  disabled={adding || (!draft.details.trim() && !draft.jiraKey.trim())}
                  className="rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-40"
                >
                  {adding ? "…" : "Save"}
                </button>
                </div>
              </td>
            </tr>
            )}

            {loading && (
              <tr>
                <td colSpan={14} className="px-3 py-16 text-center text-zinc-500">
                  Loading…
                </td>
              </tr>
            )}
            {!loading && visible.length === 0 && (
              <tr>
                <td colSpan={14} className="px-3 py-14 text-center text-zinc-500">
                  <svg viewBox="0 0 120 80" className="mx-auto mb-3 h-20 w-32 opacity-80" fill="none">
                    <defs>
                      <linearGradient id="emptyGrad" x1="0" x2="1">
                        <stop offset="0" stopColor="#60a5fa" /><stop offset="1" stopColor="#a78bfa" />
                      </linearGradient>
                    </defs>
                    <rect x="14" y="14" width="92" height="56" rx="10" stroke="url(#emptyGrad)" strokeWidth="2.5" />
                    <rect x="26" y="28" width="40" height="6" rx="3" fill="url(#emptyGrad)" opacity="0.6" />
                    <rect x="26" y="42" width="60" height="6" rx="3" fill="url(#emptyGrad)" opacity="0.35" />
                    <rect x="26" y="56" width="30" height="6" rx="3" fill="url(#emptyGrad)" opacity="0.2" />
                    <circle cx="94" cy="20" r="12" fill="url(#emptyGrad)" />
                    <path d="M89 20l3.5 3.5L100 16" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <div className="text-sm font-medium text-zinc-600 dark:text-zinc-300">
                    {tasks.length === 0 ? "All clear" : "Nothing matches"}
                  </div>
                  <div className="text-xs">
                    {tasks.length === 0 ? "Click + Add task to create your first one." : "Try clearing a filter or the search."}
                  </div>
                </td>
              </tr>
            )}

            {visible.map((t) => (
              <TaskRow
                key={t._id}
                task={t}
                categories={categories}
                repos={reposByUsage}
                onUpdate={updateTask}
                onDelete={deleteTask}
                onOpenNotes={setNotesFor}
              />
            ))}
          </tbody>
        </table>
      </div>

      <NotesModal
        open={notesFor !== null}
        title={
          notesFor === "draft"
            ? "New task"
            : notesFor
              ? `${notesFor.jiraKey ? notesFor.jiraKey + " · " : ""}${notesFor.details || "Untitled task"}`
              : ""
        }
        value={notesFor === "draft" ? draft.notes : notesFor?.notes ?? ""}
        onSave={(notes) => {
          if (notesFor === "draft") setDraft((d) => ({ ...d, notes }));
          else if (notesFor) updateTask(notesFor._id, { notes });
        }}
        onClose={() => setNotesFor(null)}
      />
    </div>
  );
}

function EnvSelect({ value, onChange }: { value: Environment; onChange: (v: Environment) => void }) {
  return (
    <span className="pill" style={{ "--dot": ENV_DOT[value] } as React.CSSProperties}>
      <select
        className={`${selectCls} ${ENV_STYLE[value]}`}
        value={value}
        onChange={(e) => onChange(e.target.value as Environment)}
      >
        <option value="">Env</option>
        {ENVIRONMENTS.map((e) => (
          <option key={e}>{e}</option>
        ))}
      </select>
    </span>
  );
}

function NotesButton({ hasNotes, onClick }: { hasNotes: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      title={hasNotes ? "Open notes" : "Add notes"}
      className={`relative rounded p-1 ${
        hasNotes
          ? "text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950"
          : "text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6M8 13h8M8 17h5" />
      </svg>
      {hasNotes && <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-blue-500" />}
    </button>
  );
}

function TaskRow({
  task,
  categories,
  repos,
  onUpdate,
  onDelete,
  onOpenNotes,
}: {
  task: Task;
  categories: string[];
  repos: string[];
  onUpdate: (id: string, patch: Partial<TaskInput>) => void;
  onDelete: (id: string) => void;
  onOpenNotes: (task: Task) => void;
}) {
  const done = task.status === "Done";
  return (
    <tr className={`row-in transition hover:bg-blue-50/40 dark:hover:bg-white/5 ${done ? "opacity-60" : ""}`}>
      <td className="px-2 py-2">
        <TextCell
          value={task.jiraKey}
          badge
          href={JIRA_BASE && task.jiraKey ? `${JIRA_BASE}${task.jiraKey}` : undefined}
          onSave={(v) => onUpdate(task._id, { jiraKey: v })}
        />
      </td>
      <td className="px-2 py-2">
        <TextCell value={task.details} onSave={(v) => onUpdate(task._id, { details: v })} />
      </td>
      <td className="px-3 py-2">
<span className="pill" style={{ "--dot": PRIORITY_DOT[task.priority] } as React.CSSProperties}>
        <select
          className={`${selectCls} ${PRIORITY_STYLE[task.priority]}`}
          value={task.priority}
          onChange={(e) => onUpdate(task._id, { priority: e.target.value as Priority })}
        >
          {PRIORITIES.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
</span>
      </td>
      <td className="px-3 py-2">
        <select
          className={`${selectCls} ${task.category ? "bg-zinc-100 dark:bg-zinc-800" : "bg-zinc-100 text-zinc-400 dark:bg-zinc-800"}`}
          value={task.category}
          onChange={(e) => onUpdate(task._id, { category: e.target.value })}
        >
          <option value="">No category</option>
          {categoryOptions(categories, task.category).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </td>
      <td className="px-1 py-2">
        <EnvSelect value={task.environment ?? ""} onChange={(environment) => onUpdate(task._id, { environment })} />
      </td>
      <td className="px-1 py-2">
        <TextCell value={task.location ?? ""} placeholder="Unit…" onSave={(v) => onUpdate(task._id, { location: v })} />
      </td>
      <td className="px-2 py-2 text-center">
        <label className="switch" title="Merged to dev">
          <input
            type="checkbox"
            checked={task.mergedToDev ?? false}
            onChange={(e) => onUpdate(task._id, { mergedToDev: e.target.checked })}
          />
          <span className="track"><span className="thumb" /></span>
        </label>
      </td>
      <td className="px-3 py-2">
        <PrCell prs={task.prs ?? []} repos={repos} onChange={(prs) => onUpdate(task._id, { prs })} />
      </td>
      <td className="px-3 py-2">
<span className="pill" style={{ "--dot": STATUS_DOT[task.status] } as React.CSSProperties}>
        <select
          className={`${selectCls} ${STATUS_STYLE[task.status]}`}
          value={task.status}
          onChange={(e) => onUpdate(task._id, { status: e.target.value as Status })}
        >
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
</span>
      </td>
      <td className="px-1 py-2 text-center">
        <ReopenButton
          reopened={task.reopened ?? false}
          onToggle={() => {
            const next = !task.reopened;
            onUpdate(task._id, next && task.status === "Done" ? { reopened: true, status: "To Do" } : { reopened: next });
          }}
        />
      </td>
      <td className="px-2 py-2 text-center">
        <label className="switch" title="Merged to master">
          <input
            type="checkbox"
            checked={task.mergedToMaster}
            onChange={(e) => onUpdate(task._id, { mergedToMaster: e.target.checked })}
          />
          <span className="track"><span className="thumb" /></span>
        </label>
      </td>
      <td className="px-1 py-2 text-center">
        <label className="switch" title="Data fixed?">
          <input
            type="checkbox"
            checked={task.dataFixed ?? false}
            onChange={(e) => onUpdate(task._id, { dataFixed: e.target.checked })}
          />
          <span className="track"><span className="thumb" /></span>
        </label>
      </td>
      <td className="px-2 py-2">
        <TextCell
          value={task.comments ?? ""}
          placeholder="Note…"
          onSave={(v) => onUpdate(task._id, { comments: v })}
        />
      </td>
      <td className="px-1 py-2 text-center">
        <div className="flex items-center justify-center gap-1">
          <NotesButton hasNotes={!!task.notes} onClick={() => onOpenNotes(task)} />
          <button
            onClick={() => onDelete(task._id)}
            title="Delete"
            className="rounded px-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
          >
            ×
          </button>
        </div>
      </td>
    </tr>
  );
}

function ReopenButton({ reopened, onToggle }: { reopened: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      aria-pressed={reopened}
      title={reopened ? "Reopened. Click to clear." : "Mark as reopened"}
      className={
        reopened
          ? "inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-500 text-white shadow-sm hover:bg-amber-600"
          : "inline-flex h-7 w-7 items-center justify-center rounded-full border border-dashed border-zinc-300 text-zinc-400 hover:border-amber-500 hover:text-amber-600 dark:border-zinc-700"
      }
    >
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" />
      </svg>
    </button>
  );
}

function TextCell({
  value,
  onSave,
  mono,
  badge,
  href,
  placeholder = "—",
}: {
  value: string;
  onSave: (v: string) => void;
  mono?: boolean;
  badge?: boolean;
  href?: string;
  placeholder?: string;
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
        className={`${inputCls} ${mono || badge ? "font-mono" : ""}`}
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
      className={`min-h-[28px] cursor-text break-words rounded px-2 py-1 hover:bg-zinc-50 dark:hover:bg-zinc-800 ${
        mono ? "font-mono text-xs" : ""
      } ${value ? "" : "text-zinc-400"}`}
    >
      {href && value ? (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className={badge ? "jira-badge hover:underline" : "text-blue-600 hover:underline dark:text-blue-400"}
        >
          {value}
        </a>
      ) : badge && value ? (
        <span className="jira-badge">{value}</span>
      ) : (
        value || placeholder
      )}
    </div>
  );
}
