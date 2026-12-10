import Link from "next/link";
import { adminLogout } from "../actions";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";

export const metadata = { title: "Admin", robots: { index: false } };
const nav = [["/admin", "Dashboard"], ["/admin/calendar", "Calendar"], ["/admin/bookings", "Bookings"], ["/admin/trips", "Trips & drivers"], ["/admin/reports", "Profit report"], ["/admin/packages", "Packages"], ["/admin/vehicles", "Vehicles"], ["/admin/offers", "Offers"], ["/admin/coupons", "Coupons"], ["/admin/pricing", "Dynamic pricing"], ["/admin/reviews", "Reviews"], ["/admin/growth", "Waitlist & ambassadors"], ["/admin/partners", "Hotels & houseboats"], ["/admin/enquiries", "Enquiries"], ["/admin/settings", "Settings"]];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const u = await requireAdmin();
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int n from enquiries where status = 'new'`;
  return (
    <div className="min-h-dvh bg-[#f7f4ee] md:grid md:grid-cols-[210px_1fr]">
      <aside className="border-b border-line bg-moss text-paper md:sticky md:top-0 md:h-dvh md:border-0">
        <div className="flex items-center justify-between p-5"><Link href="/" className="display text-xl">Yatra admin</Link></div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 text-sm md:grid md:overflow-visible">
          {nav.map(([h, l]) => (
            <Link key={h} href={h} className="flex shrink-0 items-center justify-between rounded-lg px-3 py-2 hover:bg-white/10">
              {l}{l === "Enquiries" && n > 0 && <span className="rounded-full bg-laterite px-2 text-xs font-bold">{n}</span>}
            </Link>
          ))}
        </nav>
        <form action={adminLogout} className="hidden px-6 py-4 text-xs text-paper/60 md:block"><p>{u.email} · {u.role}</p><button className="mt-1 underline">Sign out</button></form>
      </aside>
      <div className="min-w-0 p-5 md:p-8">{children}</div>
    </div>
  );
}
