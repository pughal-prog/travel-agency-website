import Link from "next/link";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";
export default async function Packages() {
  const ps = await sql<{ id: number; title: string; slug: string; status: string; duration_days: number; destination: string; featured: boolean; bookings: number }[]>`
    select p.id, p.title, p.slug, p.status, p.duration_days, p.featured, d.name destination,
      (select count(*)::int from bookings b where b.package_id = p.id and b.status in ('confirmed','completed')) bookings
    from packages p join destinations d on d.id = p.destination_id order by d.name, p.title`;
  return (
    <>
      <div className="flex items-center justify-between"><h1 className="display text-4xl">Packages</h1><Link href="/admin/packages/new" className="btn btn-primary !py-2 text-sm">New package</Link></div>
      <div className="mt-6 overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-paper-2/60"><tr>{["Package", "Destination", "Days", "Bookings", "Status", ""].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
          <tbody>{ps.map((p) => (
            <tr key={p.id} className="border-t border-line">
              <td className="p-3 font-semibold"><Link href={`/admin/packages/${p.id}`} className="underline">{p.title}</Link>{p.featured && <span className="ml-2 text-xs text-laterite">Featured</span>}</td>
              <td className="p-3">{p.destination}</td><td className="p-3">{p.duration_days}</td><td className="p-3">{p.bookings}</td>
              <td className="p-3"><span className={`chip ${p.status === "published" ? "s-available" : "s-limited"}`}>{p.status}</span></td>
              <td className="p-3">{p.status === "published" && <Link href={`/packages/${p.slug}`} target="_blank" className="text-muted underline">View</Link>}</td>
            </tr>))}
          </tbody>
        </table>
      </div>
    </>
  );
}
