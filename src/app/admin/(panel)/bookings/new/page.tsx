import ManualBooking from "@/components/admin/ManualBooking";
import { sql } from "@/lib/db";
export const dynamic = "force-dynamic";
export default async function NewBooking() {
  const packages = await sql<{ id: number; title: string }[]>`select id, title from packages order by title`;
  return (
    <>
      <h1 className="display text-4xl">New manual booking</h1>
      <p className="mt-1 mb-6 text-sm text-muted">For phone and WhatsApp bookings. It blocks the buses straight away and appears in the customer's account under their mobile number.</p>
      <div className="rounded-xl border border-line bg-white p-5"><ManualBooking packages={packages} /></div>
    </>
  );
}
