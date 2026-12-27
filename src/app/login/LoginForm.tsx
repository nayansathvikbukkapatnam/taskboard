"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Sign in failed");
      const next = params.get("next");
      router.replace(next && next.startsWith("/") ? next : "/");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  const field =
    "w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-white/30 outline-none transition focus:border-sky-400/70 focus:bg-white/10 focus:ring-4 focus:ring-sky-400/20";

  return (
    <form onSubmit={submit} className={`glass-card space-y-5 rounded-3xl p-7 ${error ? "shake" : ""}`}>
      <div>
        <label htmlFor="username" className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-white/50">
          Username
        </label>
        <input
          id="username"
          name="username"
          autoComplete="username"
          autoFocus
          required
          placeholder="admin"
          className={field}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
      </div>

      <div>
        <label htmlFor="password" className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-white/50">
          Password
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPass ? "text" : "password"}
            autoComplete="current-password"
            required
            placeholder="••••••••"
            className={`${field} pr-16`}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
            type="button"
            onClick={() => setShowPass((s) => !s)}
            className="absolute inset-y-0 right-3 text-xs font-medium text-white/50 hover:text-white"
          >
            {showPass ? "Hide" : "Show"}
          </button>
        </div>
      </div>

      {error && (
        <p className="flex items-center gap-2 rounded-xl border border-red-400/30 bg-red-500/15 px-3 py-2 text-sm text-red-200">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-red-400" />
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="cta-btn w-full rounded-xl py-3 text-sm font-semibold text-white transition disabled:opacity-60"
      >
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
