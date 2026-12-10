import { inr } from "@/lib/format";
import type { Quote } from "@/lib/engine";

export default function QuoteBreakdown({ q }: { q: Quote }) {
  const Row = ({ l, v, strong, minus }: { l: React.ReactNode; v: number; strong?: boolean; minus?: boolean }) => (
    <div className={`flex justify-between gap-4 ${strong ? "font-bold" : ""}`}><span>{l}</span><span className="tabular-nums">{minus ? "− " : ""}{inr(v)}</span></div>
  );
  const label = q.discountSource === "coupon" ? `Coupon ${q.coupon?.code}` : q.discountSource === "repeat" ? `Repeat college ${q.repeat?.pct}% off`
    : (q.lines ?? []).filter((l) => l.offer).map((l) => l.offer!.label).filter((x, i, a) => a.indexOf(x) === i).join(", ");
  return (
    <div className="grid gap-1.5 text-sm">
      {q.lines.map((l, i) => <Row key={i} l={<>{l.seats}-seater <span className="text-muted">({l.name})</span></>} v={l.rate} />)}
      {q.adjustments?.length > 0 && <p className="text-xs text-muted">Bus rates include: {q.adjustments.map((a) => `${a.label} ${a.pct > 0 ? "+" : ""}${a.pct}%`).join(", ")}</p>}
      {q.pickup && <Row l={<>Pickup from {q.pickup.city} <span className="text-muted">{inr(q.pickup.perBus)} × {q.lines.length}{q.pickup.extraDays ? `, +${q.pickup.extraDays} travel day${q.pickup.extraDays > 1 ? "s" : ""}` : ""}</span></>} v={q.pickup.total} />}
      {q.perHead.map((p) => <Row key={p.name} l={<>{p.name} <span className="text-muted">{inr(p.amount)} × {p.qty}</span></>} v={p.total} />)}
      {q.insurance && <Row l={<>Travel insurance <span className="text-muted">{inr(q.insurance.perHead)} × {q.group}</span></>} v={q.insurance.total} />}
      {q.discount > 0 && <Row minus l={<span className="text-ok">{label}</span>} v={q.discount} />}
      <Row l={`GST ${q.gstPct}%`} v={q.gst} />
      <div className="my-1 border-t border-line" />
      <Row strong l="Total" v={q.total} />
      <Row l={<span className="text-muted">Advance to lock the date ({q.advancePct}%)</span>} v={q.advance} />
      {q.coupon && !q.coupon.applied && <p className="text-xs text-warn">{q.coupon.code}: {q.coupon.note}</p>}
      {q.perks.length > 0 && <p className="mt-1 text-xs font-semibold text-ok">Included: {q.perks.join(" · ")}</p>}
    </div>
  );
}
