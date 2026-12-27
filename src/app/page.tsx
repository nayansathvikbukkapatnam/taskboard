import TaskBoard from "@/components/TaskBoard";
import LogoutButton from "@/components/LogoutButton";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
      <header className="mb-5 flex items-center justify-between">
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Nayan&apos;s Taskboard</h1>
          <span className="text-sm text-zinc-500">Daily dev tracker</span>
        </div>
        <LogoutButton />
      </header>
      <TaskBoard />
    </main>
  );
}
