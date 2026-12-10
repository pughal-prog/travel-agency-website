import { NextResponse } from "next/server";
import { settle } from "@/lib/checkout";
import { webhookSignatureOk } from "@/lib/razorpay";

// Configure in Razorpay Dashboard > Webhooks: URL https://<your-domain>/api/razorpay/webhook, event payment.captured.
export async function POST(req: Request) {
  const raw = await req.text();
  if (!webhookSignatureOk(raw, req.headers.get("x-razorpay-signature") ?? "")) return NextResponse.json({ error: "bad signature" }, { status: 400 });
  const evt = JSON.parse(raw);
  if (evt.event === "payment.captured") {
    const p = evt.payload.payment.entity;
    await settle(p.order_id, p.id, p.method, p.amount);
  }
  return NextResponse.json({ ok: true });
}
