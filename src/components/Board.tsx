"use client";

import { useCallback, useEffect, useState } from "react";
import type { Category } from "@/lib/constants";
import TaskBoard from "./TaskBoard";
import CategoriesModal from "./CategoriesModal";
import ThemeToggle from "./ThemeToggle";
import LogoutButton from "./LogoutButton";

async function fetchCategories(): Promise<Category[]> {
  const res = await fetch("/api/categories");
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Could not load categories");
  return data as Category[];
}

export default function Board() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [catsOpen, setCatsOpen] = useState(false);
  const [catsError, setCatsError] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    setCategories(await fetchCategories());
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchCategories()
      .then((data) => {
        if (!cancelled) setCategories(data);
      })
      .catch((e: Error) => {
        if (!cancelled) setCatsError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const closeCats = useCallback(() => setCatsOpen(false), []);

  return (
    <div className="flex min-h-screen flex-col">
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
            <button
              onClick={() => setCatsOpen(true)}
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/80 transition hover:bg-white/15 hover:text-white"
            >
              + Categories
            </button>
            <ThemeToggle />
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="flex-1 px-6 py-6">
        {catsError && (
          <p className="mb-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
            {catsError}
          </p>
        )}
        <TaskBoard categories={categories.map((c) => c.name)} />
      </main>

      <CategoriesModal open={catsOpen} categories={categories} onClose={closeCats} onChanged={loadCategories} />
    </div>
  );
}
