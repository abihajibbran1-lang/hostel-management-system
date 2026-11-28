import { WardenComplaintQueue } from "../../../components/complaints/warden-complaint-queue.tsx";
import Link from "next/link";

export default async function WardenComplaintsPage({
  searchParams,
}: { searchParams: Promise<{ queue?: string }> }) {
  const queue = (await searchParams).queue === "intake" ? "intake" : "house";
  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:p-8">
      <nav aria-label="Complaint queues" className="mb-6 flex flex-wrap gap-2 border-b border-[var(--color-border)] pb-4">
        <Link href="/warden/complaints" className="ui-button ui-button--text aria-[current=page]:bg-[var(--color-selected)]" aria-current={queue === "house" ? "page" : undefined}>House complaints</Link>
        <Link href="/warden/complaints?queue=intake" className="ui-button ui-button--text aria-[current=page]:bg-[var(--color-selected)]" aria-current={queue === "intake" ? "page" : undefined}>Unassigned intake</Link>
      </nav>
      <WardenComplaintQueue key={queue} queue={queue} />
    </main>
  );
}
