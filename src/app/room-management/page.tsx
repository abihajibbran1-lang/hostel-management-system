import { RoomManagement } from "../../components/schedules/room-management";

export default function RoomManagementPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:p-8">
      <h1 className="text-[var(--color-brand)]">Room management</h1>
      <RoomManagement />
    </main>
  );
}
