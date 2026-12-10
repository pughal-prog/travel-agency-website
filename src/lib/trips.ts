import "server-only";
import { sql } from "./db";

export type Student = { id: number; name: string; phone: string | null; emergency_contact: string | null; parent_name: string | null; amount_due: number; paid: boolean; is_free: boolean; consent_file_id: number | null; reminded_at: Date | null };
export type TripRow = {
  id: number; booking_id: number; share_token: string; tracking_token: string; status: string; permission_file_id: number | null; coordinator_id: number | null;
  driver_id: number | null; ref: string; title: string; start_date: string; end_date: string; group_size: number; total: number; amount_paid: number;
  booking_status: string; package_id: number; pickup_point: string | null; college_name: string | null; contact_name: string | null; contact_phone: string | null;
  last_lat: number | null; last_lng: number | null; last_seen_at: Date | null;
};

const tripSelect = sql`
  select t.*, b.ref, p.title, b.start_date, b.end_date, b.group_size, b.total, b.amount_paid, b.status booking_status, b.package_id,
         b.pickup_point, b.college_name, b.contact_name, b.contact_phone
  from trips t join bookings b on b.id = t.booking_id join packages p on p.id = b.package_id`;

export async function tripById(id: number) { return (await sql<TripRow[]>`${tripSelect} where t.id = ${id}`)[0] ?? null; }
export async function tripByShare(token: string) { return (await sql<TripRow[]>`${tripSelect} where t.share_token = ${token}`)[0] ?? null; }
export async function tripByTracking(token: string) { return (await sql<TripRow[]>`${tripSelect} where t.tracking_token = ${token}`)[0] ?? null; }

/** The coordinator of a trip is whoever booked it, or whoever the admin assigned. */
export async function tripForCoordinator(id: number, userId: number) {
  return (await sql<TripRow[]>`${tripSelect} where t.id = ${id} and (t.coordinator_id = ${userId} or b.user_id = ${userId})`)[0] ?? null;
}

export const studentsOf = (tripId: number) =>
  sql<Student[]>`select * from students where trip_id = ${tripId} order by paid, name`;

export const events = (tripId: number) =>
  sql<{ id: number; status: string; note: string | null; at: Date }[]>`select id, status, note, at from trip_events where trip_id = ${tripId} order by at desc`;

/** Equal shares of what is still owed, across students who haven't paid and aren't free seats. */
export async function splitEqually(tripId: number) {
  const t = await tripById(tripId);
  if (!t) return;
  const payers = await sql<{ id: number }[]>`select id from students where trip_id = ${tripId} and not paid and not is_free`;
  const remaining = Math.max(0, t.total - t.amount_paid);
  const each = payers.length ? Math.ceil(remaining / payers.length) : 0;
  await sql`update students set amount_due = 0 where trip_id = ${tripId} and is_free and not paid`;
  if (payers.length) await sql`update students set amount_due = ${each} where id = any(${payers.map((p) => p.id)})`;
}

/** Accepts CSV or rows pasted from Excel: name, phone, emergency contact, parent name. */
export function parseStudents(text: string) {
  return text.split(/\r?\n/).map((l) => l.split(l.includes("\t") ? "\t" : ",").map((c) => c.trim().replace(/^"|"$/g, "")))
    .filter((c) => c[0] && !/^name$/i.test(c[0]))
    .map(([name, phone, emergency, parent]) => ({
      name: name.slice(0, 120), phone: (phone ?? "").replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "") || null,
      emergency_contact: emergency?.slice(0, 120) || null, parent_name: parent?.slice(0, 120) || null,
    }));
}

const OK_MIME = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
export async function saveFile(f: File, ownerId: number, tripId: number) {
  if (!(f instanceof File) || f.size === 0) throw new Error("Choose a file");
  if (f.size > 3 * 1024 * 1024) throw new Error("Files must be under 3 MB");
  if (!OK_MIME.includes(f.type)) throw new Error("Upload a PDF, JPG or PNG");
  const [{ id }] = await sql<{ id: number }[]>`insert into files (owner_id, trip_id, name, mime, size, data)
    values (${ownerId}, ${tripId}, ${f.name.slice(0, 200)}, ${f.type}, ${f.size}, ${Buffer.from(await f.arrayBuffer())}) returning id`;
  return id;
}
