"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";


type L = { packages: string; planner: string; fleet: string; calendar: string; stays: string; offers: string; contact: string; bookNow: string; myBookings: string; signIn: string };
export default function Nav({ signedIn, agency, t }: { signedIn: boolean; agency: string; t: L }) {
  const links = [["/packages", t.packages], ["/planner", t.planner], ["/fleet", t.fleet], ["/calendar", t.calendar], ["/stays", t.stays], ["/offers", t.offers], ["/contact", t.contact]];
  const path = usePathname();
  const [hidden, setHidden] = useState(false);
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const on = () => {
      const y = window.scrollY;
      setHidden(y > last && y > 140);
      setSolid(y > 40);
      last = y;
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => setOpen(false), [path]);
  return (
    <header className={`no-print fixed inset-x-0 top-0 z-50 transition-transform duration-300 ${hidden && !open ? "-translate-y-full" : ""}`}>
      <div className={`mx-auto flex max-w-7xl items-center gap-6 px-5 py-3 transition-colors md:px-8 ${solid || open ? "bg-paper/95 backdrop-blur border-b border-line" : ""}`}>
        <Link href="/" className="display text-xl font-semibold tracking-tight">{agency}</Link>
        <nav className="ml-auto hidden items-center gap-5 text-sm font-semibold lg:flex">
          {links.map(([h, l]) => (
            <Link key={h} href={h} className={`relative py-1 after:absolute after:inset-x-0 after:-bottom-0.5 after:h-[2px] after:origin-left after:bg-laterite after:transition-transform ${path.startsWith(h) ? "after:scale-x-100" : "after:scale-x-0 hover:after:scale-x-100"}`}>{l}</Link>
          ))}
        </nav>
        <Link href={signedIn ? "/account" : "/login"} aria-label={signedIn ? t.myBookings : t.signIn} className="ml-auto grid size-10 place-items-center rounded-full border border-line hover:border-ink lg:ml-0">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>
        </Link>
        <Link href="/packages" className="btn btn-primary !px-4 !py-2.5 text-sm">{t.bookNow}</Link>
        <button className="lg:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">{open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 8h16M4 16h16" />}</svg>
        </button>
      </div>
      {open && (
        <nav className="grid gap-1 border-b border-line bg-paper px-5 pb-5 lg:hidden">
          {links.map(([h, l]) => <Link key={h} href={h} className="display border-b border-line py-3 text-2xl">{l}</Link>)}
        </nav>
      )}
    </header>
  );
}
