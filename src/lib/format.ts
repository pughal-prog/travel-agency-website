export const inr = (n: number) =>
  "₹" + Math.round(n).toLocaleString("en-IN");

export const slugify = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

export const lines = (s: FormDataEntryValue | null) =>
  String(s ?? "").split("\n").map((x) => x.trim()).filter(Boolean);

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
