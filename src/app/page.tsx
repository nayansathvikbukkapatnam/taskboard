import TaskBoard from "@/components/TaskBoard";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
      <header className="mb-5 flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Taskboard</h1>
        <span className="text-sm text-zinc-500">Daily dev tracker</span>
      </header>
      <TaskBoard />
    </main>
  );
}
