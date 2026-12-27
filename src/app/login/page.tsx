import { Suspense } from "react";
import LoginForm from "./LoginForm";

export const metadata = { title: "Sign in · Nayan's Taskboard" };

export default function LoginPage() {
  return (
    <main className="login-bg relative flex flex-1 items-center justify-center overflow-hidden px-4 py-12 text-white">
      {/* Glow blobs */}
      <div className="blob blob-a" aria-hidden />
      <div className="blob blob-b" aria-hidden />
      <div className="blob blob-c" aria-hidden />
      {/* Subtle grid */}
      <div className="grid-overlay" aria-hidden />

      <div className="relative z-10 w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="brand-mark mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl">
            <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 11l3 3L22 4" />
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
            </svg>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">Nayan&apos;s Taskboard</h1>
          <p className="mt-2 text-sm text-white/60">Your daily dev tracker. Sign in to continue.</p>
        </div>
        <Suspense>
          <LoginForm />
        </Suspense>
        <p className="mt-6 text-center text-xs text-white/35">Private board · single user</p>
      </div>
    </main>
  );
}
