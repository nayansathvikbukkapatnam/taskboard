"use client";

import { useCallback, useEffect, useState } from "react";
import type { NamedItem } from "@/lib/constants";
import TaskBoard from "./TaskBoard";
import ManageModal from "./ManageModal";
import ThemeToggle from "./ThemeToggle";
import LogoutButton from "./LogoutButton";

async function fetchList(path: string): Promise<NamedItem[]> {
  const res = await fetch(path);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Could not load ${path}`);
  return data as NamedItem[];
}

function todayLabel() {
  return new Date().toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
}

const headerBtn =
  "rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/80 transition hover:bg-white/15 hover:text-white";

export default function Board() {
  const [categories, setCategories] = useState<NamedItem[]>([]);
  const [repos, setRepos] = useState<NamedItem[]>([]);
  const [manageOpen, setManageOpen] = useState(false);
  const [manageTab, setManageTab] = useState<"categories" | "repos">("categories");
  const [loadError, setLoadError] = useState<string | null>(null);

  const reload = useCallback(async (key: string) => {
    if (key === "categories") setCategories(await fetchList("/api/categories"));
    else setRepos(await fetchList("/api/repos"));
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchList("/api/categories"), fetchList("/api/repos")])
      .then(([cats, rs]) => {
        if (cancelled) return;
        setCategories(cats);
        setRepos(rs);
      })
      .catch((e: Error) => {
        if (!cancelled) setLoadError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const openManage = (tab: "categories" | "repos") => {
    setManageTab(tab);
    setManageOpen(true);
  };
  const closeManage = useCallback(() => setManageOpen(false), []);

  return (
    <div className="page-bg flex min-h-screen flex-col">
      <header className="app-bar sticky top-0 z-20 text-white">
        <div className="flex items-center justify-between px-6 py-3">
          <div className="flex items-center gap-3">
            <div className="brand-mark flex h-9 w-9 items-center justify-center rounded-xl">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 11l3 3L22 4" />
                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-tight tracking-tight">Nayan&apos;s Taskboard</h1>
              <p className="text-xs text-white/55">Daily dev tracker</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="mr-2 hidden text-xs text-white/60 md:inline">{todayLabel()}</span>
            <button onClick={() => openManage("categories")} className={headerBtn}>
              + Categories
            </button>
            <button onClick={() => openManage("repos")} className={headerBtn}>
              + Repos
            </button>
            <ThemeToggle />
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="flex-1 px-6 py-6">
        {loadError && (
          <p className="mb-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
            {loadError}
          </p>
        )}
        <TaskBoard categories={categories.map((c) => c.name)} repos={repos.map((r) => r.name)} />
      </main>

      <ManageModal
        open={manageOpen}
        activeKey={manageTab}
        onTabChange={(k) => setManageTab(k as "categories" | "repos")}
        onClose={closeManage}
        onChanged={reload}
        tabs={[
          {
            key: "categories",
            label: "Categories",
            items: categories,
            basePath: "/api/categories",
            note: "Renaming a category updates every task that uses it. A category in use cannot be deleted.",
            placeholder: "New category name",
          },
          {
            key: "repos",
            label: "Repositories",
            items: repos,
            basePath: "/api/repos",
            note: "Renaming a repo updates every PR that references it. A repo with PRs cannot be deleted.",
            placeholder: "New repository name",
          },
        ]}
      />
    </div>
  );
}
