"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const logout = async () => {
    setBusy(true);
    await fetch("/api/login", { method: "DELETE" });
    router.replace("/login");
    router.refresh();
  };

  return (
    <button
      onClick={logout}
      disabled={busy}
      className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/80 transition hover:bg-white/15 hover:text-white disabled:opacity-50"
    >
      Sign out
    </button>
  );
}
