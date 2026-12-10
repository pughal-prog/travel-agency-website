import Link from "next/link";
import Photo from "./Photo";
import { inr } from "@/lib/format";
import type { PackageCard as P } from "@/lib/queries";

export default function PackageCard({ p, i }: { p: P; i?: number }) {
  return (
    <Link href={`/packages/${p.slug}`} data-cursor="View" className="reveal group block">
      <div className="relative overflow-hidden rounded-2xl">
        <Photo src={p.image} label={p.destination} className="aspect-[4/3] w-full transition-transform duration-700 group-hover:scale-[1.04]" />
        <span className="absolute top-3 left-3 rounded-full bg-paper px-3 py-1 text-xs font-bold">{p.duration_days === 1 ? "Day trip" : `${p.duration_days} days`}</span>
        {i != null && <span className="display absolute right-4 bottom-2 text-5xl text-white/80">{String(i + 1).padStart(2, "0")}</span>}
      </div>
      <div className="mt-4 flex items-start justify-between gap-4">
        <div>
          <p className="eyebrow">{p.destination}, {p.state}</p>
          <h3 className="display mt-1 text-2xl leading-tight group-hover:text-laterite">{p.title}</h3>
          <p className="mt-2 line-clamp-2 text-sm text-muted">{p.summary}</p>
        </div>
        {p.from_price != null && (
          <p className="shrink-0 text-right text-sm"><span className="text-muted">bus from</span><br /><b className="text-lg">{inr(p.from_price)}</b></p>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {p.themes.map((t) => <span key={t} className="rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold">{t}</span>)}
      </div>
    </Link>
  );
}
