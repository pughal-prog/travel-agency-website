import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

const id = process.env.RAZORPAY_KEY_ID, secret = process.env.RAZORPAY_KEY_SECRET;
/** Without keys the app runs a clearly labelled test checkout so the full flow works locally. */
export const razorpayLive = Boolean(id && secret);
export const publicKey = id ?? "";

async function api<T>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: body ? "POST" : "GET",
    headers: { authorization: "Basic " + Buffer.from(`${id}:${secret}`).toString("base64"), "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw new Error(`Razorpay ${path}: ${r.status} ${await r.text()}`);
  return r.json() as Promise<T>;
}

export const createOrder = (rupees: number, receipt: string, notes: Record<string, string>) =>
  api<{ id: string; amount: number }>("/orders", { amount: rupees * 100, currency: "INR", receipt, notes });

export const fetchPayment = (paymentId: string) =>
  api<{ id: string; order_id: string; amount: number; status: string; method: string }>(`/payments/${paymentId}`);

export const refundPayment = (paymentId: string, rupees: number) =>
  api<{ id: string }>(`/payments/${paymentId}/refund`, { amount: rupees * 100 });

const safeEq = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function checkoutSignatureOk(orderId: string, paymentId: string, signature: string) {
  return safeEq(createHmac("sha256", secret ?? "").update(`${orderId}|${paymentId}`).digest("hex"), signature);
}
export function webhookSignatureOk(raw: string, signature: string) {
  const s = process.env.RAZORPAY_WEBHOOK_SECRET;
  return Boolean(s) && safeEq(createHmac("sha256", s!).update(raw).digest("hex"), signature);
}
