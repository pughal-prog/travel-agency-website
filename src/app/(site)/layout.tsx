import Link from "next/link";
import Nav from "@/components/Nav";
import Cursor from "@/components/Cursor";
import Reveal from "@/components/Reveal";
import SW from "@/components/SW";
import { currentUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getLang, getT, LANGS } from "@/lib/i18n";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [user, s, t, lang] = await Promise.all([currentUser(), getSettings(), getT(), getLang()]);
  const wa = process.env.NEXT_PUBLIC_WHATSAPP;
  return (
    <>
      <Nav signedIn={Boolean(user)} agency={s.agency.name.split(" ")[0]} t={t} />
      <main className="pt-16">{children}</main>
      <footer className="no-print mt-24 bg-moss text-paper">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:grid-cols-[1.4fr_1fr_1fr] md:px-8">
          <div>
            <p className="display text-3xl">{s.agency.name}</p>
            <p className="mt-3 max-w-sm text-paper/70">{t.trustLine}</p>
            <div className="mt-5 flex flex-wrap gap-2 text-sm" aria-label={t.language}>
              {Object.entries(LANGS).map(([c, n]) => <a key={c} href={`/lang/${c}`} lang={c} className={`rounded-full border px-3 py-1 ${c === lang ? "border-paper bg-paper text-moss" : "border-paper/30 hover:border-paper"}`}>{n}</a>)}
            </div>
          </div>
          <div className="grid content-start gap-2 text-sm">
            <p className="eyebrow !text-paper/50">Plan</p>
            <Link href="/packages">All packages</Link><Link href="/planner">Trip planner</Link><Link href="/stays">Hotels and houseboats</Link><Link href="/calendar">Fleet calendar</Link><Link href="/offers">Offers</Link><Link href="/contact">Custom quote</Link>
          </div>
          <div className="grid content-start gap-2 text-sm">
            <p className="eyebrow !text-paper/50">Talk to us</p>
            <a href={`tel:${s.agency.phone.replace(/\s/g, "")}`}>{s.agency.phone}</a>
            <a href={`mailto:${s.agency.email}`}>{s.agency.email}</a>
            <span className="text-paper/70">{s.agency.address}</span>
            <Link href="/coordinator" className="mt-2 text-paper/70 underline underline-offset-4">College coordinators</Link>
            <Link href="/driver" className="text-paper/70 underline underline-offset-4">Driver login</Link>
            <Link href="/terms" className="mt-2 text-paper/70 underline underline-offset-4">Cancellation and refunds</Link>
          </div>
        </div>
        <p className="border-t border-paper/15 py-5 text-center text-xs text-paper/50">© {new Date().getFullYear()} {s.agency.name}{s.agency.gstin && ` · GSTIN ${s.agency.gstin}`}</p>
      </footer>
      {wa && (
        <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener" aria-label="Chat on WhatsApp" data-cursor="Chat"
           className="no-print fixed right-4 bottom-4 z-40 grid size-14 place-items-center rounded-full bg-[#1f7a4a] text-white shadow-lg transition-transform hover:scale-105">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.6 0-3.1-.4-4.4-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1 2.7s1.8 2.8 4.4 3.9c1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2s.2-1.1.2-1.2-.2-.2-.5-.3z"/></svg>
        </a>
      )}
      <Cursor />
      <Reveal />
      <SW />
    </>
  );
}
