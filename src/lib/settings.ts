import { sql } from "./db";

export type RefundTier = { minDays: number; pct: number };
export type Settings = {
  agency: { name: string; address: string; gstin: string; phone: string; email: string; state: string; sac: string };
  gstPct: number;
  holdMinutes: number;
  maxVehicles: number;
  availableThreshold: number; // share of seats free above which a date is "Available"
  balanceDueDays: number;
  refundTiers: RefundTier[];   // sorted by minDays desc
  repeatMinBookings: number;   // colleges/coordinators with this many past trips get repeatPct off
  repeatPct: number;
  insurancePerHead: number;    // 0 hides the insurance add-on
  insuranceProvider: string;
  referralCredit: number;      // rupees credited to an ambassador per confirmed referred booking
};

export const DEFAULT_SETTINGS: Settings = {
  agency: {
    name: "Yatra Tours & Travels",
    address: "Kochi, Kerala",
    gstin: "",
    phone: "+91 99999 99999",
    email: "hello@example.com",
    state: "Kerala",
    sac: "998552",
  },
  gstPct: 5,
  holdMinutes: 15,
  maxVehicles: 4,
  availableThreshold: 0.5,
  balanceDueDays: 7,
  refundTiers: [
    { minDays: 31, pct: 90 },
    { minDays: 15, pct: 75 },
    { minDays: 7, pct: 50 },
    { minDays: 0, pct: 0 },
  ],
  repeatMinBookings: 1,
  repeatPct: 5,
  insurancePerHead: 49,
  insuranceProvider: "Group travel insurance (partner insurer)",
  referralCredit: 500,
};

export async function getSettings(): Promise<Settings> {
  const rows = await sql<{ key: string; value: unknown }[]>`select key, value from settings`;
  const s: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) s[r.key] = r.value;
  return s as Settings;
}

export async function saveSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  await sql`insert into settings (key, value) values (${key}, ${sql.json(value as never)})
            on conflict (key) do update set value = excluded.value`;
}
