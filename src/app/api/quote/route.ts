import { NextResponse } from "next/server";
import { quoteOptions } from "@/lib/engine";
import { isISODate } from "@/lib/dates";
import { currentUser } from "@/lib/auth";

export async function GET(req: Request) {
  const u = new URL(req.url).searchParams;
  const pkg = Number(u.get("pkg")), group = Number(u.get("group")), date = u.get("date");
  if (!pkg || !isISODate(date) || !(group >= 1 && group <= 1000)) return NextResponse.json({ error: "Enter a date and group size" }, { status: 400 });
  const user = await currentUser();
  const r = await quoteOptions(pkg, date, group, {
    coupon: u.get("coupon") || undefined, pickupId: Number(u.get("pickup")) || null, insurance: u.get("insurance") === "1", userId: user?.id,
  });
  if (!("pkg" in r) || !r.pkg) return NextResponse.json({ error: r.error }, { status: 404 });
  return NextResponse.json({
    error: r.error, freeSeats: r.freeSeats,
    options: r.options.map((o) => ({ tag: o.tag, vehicleIds: o.vehicles.map((v) => v.id), quote: o.quote })),
  });
}
