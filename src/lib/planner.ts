import "server-only";
import { sql } from "./db";
import { quoteOptions, type Quote } from "./engine";
import { addDays, isISODate, todayIST } from "./dates";

export type Brief = { group?: number; budget?: number; days?: number; themes: string[]; destination?: string; date?: string; text?: string };

const THEMES: [RegExp, string][] = [
  [/beach|sea|coast/i, "Beach"], [/backwater|houseboat|kuttanad|lake/i, "Backwaters"], [/hill|tea|mountain|cool|munnar/i, "Hills"],
  [/industr|\biv\b|factory|company visit|plant/i, "Industrial Visit"], [/heritage|fort|palace|history|temple|museum/i, "Heritage"],
  [/nature|wildlife|waterfall|park|forest/i, "Nature"], [/city|film|shopping|mall/i, "City"],
];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Works without any AI key: pulls group size, budget, days, month and interests out of plain English. */
export function parseBrief(text: string, dests: string[]): Brief {
  const t = text.toLowerCase();
  const num = (s: string) => Number(s.replace(/,/g, ""));
  const group = t.match(/(\d{1,4})\s*(?:students|people|pax|persons|members|kids|of us|participants)/)?.[1] ?? t.match(/group of\s*(\d{1,4})/)?.[1];
  const lakh = t.match(/(\d+(?:\.\d+)?)\s*(?:lakh|lac|l\b)/);
  const rupees = t.match(/(?:₹|rs\.?|inr)\s*([\d,]+)\s*(k)?/);
  const budget = lakh ? num(lakh[1]) * 100000 : rupees ? num(rupees[1]) * (rupees[2] ? 1000 : 1) : undefined;
  const days = /day trip|one day|single day/.test(t) ? 1 : Number(t.match(/(\d)\s*(?:-|\s)?days?/)?.[1] ?? t.match(/(\d)\s*nights?/)?.[1] ?? 0) || undefined;
  const iso = text.match(/\d{4}-\d{2}-\d{2}/)?.[0];
  const mi = MONTHS.findIndex((m) => new RegExp(`\\b${m}[a-z]*\\b`).test(t));
  let date = iso;
  if (!date && mi >= 0) {
    const today = todayIST(), y = Number(today.slice(0, 4));
    let d = `${y}-${String(mi + 1).padStart(2, "0")}-15`;
    if (d <= today) d = `${y + 1}-${String(mi + 1).padStart(2, "0")}-15`;
    date = d;
  }
  return {
    group: group ? Number(group) : undefined, budget, days, date, text,
    themes: THEMES.filter(([r]) => r.test(t)).map(([, l]) => l),
    destination: dests.find((d) => t.includes(d.toLowerCase())),
  };
}

/** Optional: if ANTHROPIC_API_KEY is set, Claude reads messy descriptions. Prices always come from our own engine, never from the model. */
export async function parseWithAI(text: string, dests: string[]): Promise<Brief | null> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: process.env.PLANNER_MODEL ?? "claude-haiku-5-5", max_tokens: 300,
        system: `Extract a group trip brief as JSON only: {"group":number|null,"budget":number|null (total rupees),"days":number|null,"date":"YYYY-MM-DD"|null,"themes":string[] (from: Beach, Backwaters, Hills, Industrial Visit, Heritage, Nature, City),"destination":string|null (one of: ${dests.join(", ")})}. Today is ${todayIST()}.`,
        messages: [{ role: "user", content: text.slice(0, 1500) }],
      }),
      signal: AbortSignal.timeout(8000),
    });
    const j = await r.json();
    const out = JSON.parse(String(j.content?.[0]?.text ?? "").replace(/^[^{]*/, "").replace(/[^}]*$/, ""));
    return { group: out.group ?? undefined, budget: out.budget ?? undefined, days: out.days ?? undefined, date: isISODate(out.date) ? out.date : undefined, themes: out.themes ?? [], destination: out.destination ?? undefined, text };
  } catch { return null; }
}

export type Suggestion = { slug: string; title: string; destination: string; days: number; quote: Quote; vehicles: string; reasons: string[]; fits: boolean };

export async function suggest(b: Brief): Promise<{ brief: Brief; date: string; suggestions: Suggestion[] }> {
  const group = b.group ?? 40;
  let date = b.date && b.date > todayIST() ? b.date : addDays(todayIST(), 30);
  const pkgs = await sql<{ id: number; slug: string; title: string; duration_days: number; themes: string[]; destination: string }[]>`
    select p.id, p.slug, p.title, p.duration_days, p.themes, d.name destination from packages p join destinations d on d.id = p.destination_id where p.status = 'published' and d.status = 'published'`;
  const scored = pkgs.map((p) => {
    const reasons: string[] = []; let score = 0;
    const hit = p.themes.filter((t) => b.themes.includes(t));
    if (hit.length) { score += hit.length * 3; reasons.push(`Matches ${hit.join(" and ").toLowerCase()}`); }
    if (b.destination && p.destination === b.destination) { score += 5; reasons.push(`In ${p.destination}`); }
    if (b.days) { const diff = Math.abs(p.duration_days - b.days); score += Math.max(0, 3 - diff * 1.5); if (!diff) reasons.push(`${p.duration_days === 1 ? "A day trip" : `${p.duration_days} days`}, as you asked`); }
    return { p, score, reasons };
  }).sort((a, b2) => b2.score - a.score).slice(0, 5);
  const out: Suggestion[] = [];
  for (const { p, reasons } of scored) {
    const r = await quoteOptions(p.id, date, group);
    const o = "options" in r ? r.options?.[0] : undefined;
    if (!o) continue;
    const fits = !b.budget || o.quote.total <= b.budget;
    out.push({ slug: p.slug, title: p.title, destination: p.destination, days: p.duration_days, quote: o.quote, vehicles: o.vehicles.map((v) => `${v.seats}-seater`).join(" + "),
      reasons: [...reasons, `${o.vehicles.length === 1 ? "One bus" : `${o.vehicles.length} buses`} seat all ${group}`, ...(b.budget ? [fits ? "Within your budget" : "Over your budget"] : [])], fits });
  }
  out.sort((a, c) => Number(c.fits) - Number(a.fits));
  return { brief: { ...b, group }, date, suggestions: out.slice(0, 3) };
}
