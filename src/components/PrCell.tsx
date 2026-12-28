"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { PullRequest } from "@/lib/constants";

/** Optional link template, e.g. https://bitbucket.org/myteam/{repo}/pull-requests/{number} */
const PR_URL = process.env.NEXT_PUBLIC_PR_URL_TEMPLATE;

function prHref(pr: PullRequest) {
  if (!PR_URL) return undefined;
  return PR_URL.replace("{repo}", encodeURIComponent(pr.repo)).replace("{number}", encodeURIComponent(pr.number));
}

interface Props {
  prs: PullRequest[];
  repos: string[]; // already ordered by how often they are used
  onChange: (prs: PullRequest[]) => void;
}

export default function PrCell({ prs, repos, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });

  const openPicker = () => {
    const r = anchor.current?.getBoundingClientRect();
    if (r) {
      const top = r.bottom + 4 + 300 > window.innerHeight ? Math.max(8, r.top - 304) : r.bottom + 4;
      setPos({ top, left: Math.min(r.left, window.innerWidth - 340) });
    }
    setOpen(true);
  };

  const remove = (i: number) => onChange(prs.filter((_, idx) => idx !== i));

  return (
    <div ref={anchor} className="flex flex-wrap items-center gap-1">
      {prs.map((pr, i) => {
        const href = prHref(pr);
        const label = (
          <>
            <span className="opacity-70">{pr.repo}</span>
            <span className="whitespace-nowrap font-semibold">
              #{pr.number}
              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  remove(i);
                }}
                aria-label={`Remove ${pr.repo} #${pr.number}`}
                className="ml-1 rounded px-0.5 font-normal text-sky-700/60 hover:bg-sky-200 hover:text-sky-900 dark:text-sky-300/60 dark:hover:bg-sky-900"
              >
                ×
              </button>
            </span>
          </>
        );
        return (
          <span
            key={`${pr.repo}#${pr.number}`}
            className="group inline-flex max-w-full flex-wrap items-center gap-x-1 rounded-md bg-sky-100 px-1.5 py-0.5 font-mono text-[11px] leading-4 text-sky-900 dark:bg-sky-950 dark:text-sky-200"
            title={`${pr.repo} #${pr.number}`}
          >
            {href ? (
              <a href={href} target="_blank" rel="noreferrer" className="inline-flex flex-wrap gap-x-1 break-all hover:underline">
                {label}
              </a>
            ) : (
              <span className="inline-flex flex-wrap gap-x-1 break-all">{label}</span>
            )}
          </span>
        );
      })}
      <button
        onClick={openPicker}
        className="rounded-md border border-dashed border-zinc-300 px-1.5 py-0.5 text-[11px] text-zinc-500 hover:border-blue-500 hover:text-blue-600 dark:border-zinc-700"
        title="Add a PR"
      >
        {prs.length === 0 ? "+ PR" : "+"}
      </button>

      {open &&
        // Portal to <body>: the table's blurred panel would otherwise trap and clip a fixed popover.
        createPortal(
          <PrPicker
            repos={repos}
            pos={pos}
            onAdd={(pr) => {
              if (prs.some((p) => p.repo === pr.repo && p.number === pr.number)) return;
              onChange([...prs, pr]);
            }}
            onClose={() => setOpen(false)}
          />,
          document.body
        )}
    </div>
  );
}

function PrPicker({
  repos,
  pos,
  onAdd,
  onClose,
}: {
  repos: string[];
  pos: { top: number; left: number };
  onAdd: (pr: PullRequest) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [repo, setRepo] = useState<string | null>(null);
  const [highlight, setHighlight] = useState(0);
  const [number, setNumber] = useState("");
  const [added, setAdded] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const repoInput = useRef<HTMLInputElement>(null);
  const numberInput = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? repos.filter((r) => r.toLowerCase().includes(q)) : repos;
    // Prefer names that start with the query, then keep usage order.
    return list
      .map((r, i) => ({ r, i, starts: q ? r.toLowerCase().startsWith(q) : false }))
      .sort((a, b) => Number(b.starts) - Number(a.starts) || a.i - b.i)
      .map((x) => x.r)
      .slice(0, 8);
  }, [query, repos]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const choose = (r: string) => {
    setRepo(r);
    setQuery(r);
    numberInput.current?.focus();
  };

  const submit = () => {
    const n = number.trim().replace(/^#/, "");
    const r = repo ?? matches[0];
    if (!r || !n) return;
    onAdd({ repo: r, number: n });
    setAdded(`${r} #${n}`);
    setNumber("");
    numberInput.current?.focus();
  };

  return (
    <div
      ref={box}
      style={{ top: pos.top, left: pos.left }}
      className="fixed z-40 w-[330px] rounded-xl border border-zinc-200 bg-white p-3 text-sm shadow-2xl dark:border-zinc-700 dark:bg-zinc-900"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="mb-2 text-xs font-medium uppercase tracking-wider text-zinc-500">Add pull request</div>

      <input
        ref={repoInput}
        autoFocus
        value={query}
        placeholder="Repo (type to filter)"
        onChange={(e) => {
          setQuery(e.target.value);
          setRepo(null);
          setHighlight(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setHighlight((h) => Math.min(h + 1, matches.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setHighlight((h) => Math.max(h - 1, 0));
          } else if (e.key === "Enter" || e.key === "Tab") {
            if (matches[highlight]) {
              e.preventDefault();
              choose(matches[highlight]);
            }
          }
        }}
        className="mb-1 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:bg-zinc-900"
      />

      {repo === null && (
        <ul className="mb-2 max-h-48 overflow-y-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
          {matches.length === 0 && <li className="px-2.5 py-1.5 text-xs text-zinc-500">No repo matches</li>}
          {matches.map((r, i) => (
            <li key={r}>
              <button
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(r)}
                onMouseEnter={() => setHighlight(i)}
                className={`block w-full px-2.5 py-1.5 text-left font-mono text-xs ${
                  i === highlight ? "bg-blue-600 text-white" : "hover:bg-zinc-100 dark:hover:bg-zinc-800"
                }`}
              >
                {r}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex gap-2">
        <input
          ref={numberInput}
          value={number}
          inputMode="numeric"
          placeholder="PR number"
          onChange={(e) => setNumber(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submit();
            }
          }}
          className="flex-1 rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:bg-zinc-900"
        />
        <button onClick={submit} disabled={!(repo ?? matches[0]) || !number.trim()} className="btn-primary">
          Add
        </button>
      </div>

      <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-500">
        <span>{added ? `Added ${added}` : "Enter picks the repo, Enter again adds"}</span>
        <button onClick={onClose} className="font-medium hover:text-zinc-900 dark:hover:text-zinc-100">
          Done
        </button>
      </div>
    </div>
  );
}
