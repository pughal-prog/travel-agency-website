import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { createHash, randomInt, scryptSync, randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "./db";

const key = () => new TextEncoder().encode(process.env.SESSION_SECRET || "dev-secret-change-me-dev-secret-change-me");
const COOKIE = "yt_session";
export type Role = "customer" | "coordinator" | "owner" | "staff" | "driver";
export type User = { id: number; name: string | null; phone: string | null; email: string | null; role: Role };

export async function sign(payload: Record<string, unknown>, ttl: string) {
  return new SignJWT(payload).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(ttl).sign(key());
}
export async function verify<T>(token?: string): Promise<T | null> {
  if (!token) return null;
  try { return (await jwtVerify(token, key())).payload as T; } catch { return null; }
}

export async function startSession(user: { id: number; role: Role }) {
  const admin = user.role === "owner" || user.role === "staff";
  const ttl = admin ? 60 * 60 * 12 : 60 * 60 * 24 * 30;
  (await cookies()).set(COOKIE, await sign({ uid: user.id, role: user.role }, `${ttl}s`), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: ttl,
  });
}
export async function endSession() { (await cookies()).delete(COOKIE); }

export async function currentUser(): Promise<User | null> {
  const s = await verify<{ uid: number }>((await cookies()).get(COOKIE)?.value);
  if (!s) return null;
  const [u] = await sql<User[]>`select id, name, phone, email, role from users where id = ${s.uid}`;
  return u ?? null;
}
export async function requireUser(next = "/account") {
  const u = await currentUser();
  if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
  return u;
}
export async function requireAdmin(ownerOnly = false) {
  const u = await currentUser();
  if (!u || !(u.role === "owner" || (!ownerOnly && u.role === "staff"))) redirect("/admin/login");
  return u;
}

/* passwords (admin only; customers never get one) */
export function hashPassword(pw: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(pw, salt, 64).toString("hex")}`;
}
export function checkPassword(pw: string, stored: string | null) {
  if (!stored) return false;
  const [salt, hash] = stored.split(":");
  const a = Buffer.from(hash, "hex"), b = scryptSync(pw, salt, 64);
  return a.length === b.length && timingSafeEqual(a, b);
}

/* phone OTP */
export const normalisePhone = (p: string) => {
  const d = p.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(d) ? d : null;
};
const otpHash = (phone: string, code: string) => createHash("sha256").update(`${phone}:${code}:${process.env.SESSION_SECRET}`).digest("hex");

export const normaliseEmail = (e: string) => {
  const v = e.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 200 ? v : null;
};

async function newCode(key: string) {
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int n from otp_codes where phone = ${key} and created_at > now() - interval '1 hour'`;
  if (n >= 5) return null;
  const code = String(randomInt(100000, 1000000));
  await sql`insert into otp_codes (phone, code_hash, expires_at) values (${key}, ${otpHash(key, code)}, now() + interval '10 minutes')`;
  return code;
}

/** Email sign-up / sign-in code, sent with Resend. */
export async function sendEmailOtp(email: string): Promise<{ ok: boolean; error?: string; devCode?: string }> {
  const code = await newCode(`email:${email}`);
  if (!code) return { ok: false, error: "Too many attempts. Try again in an hour." };
  if (process.env.RESEND_API_KEY) {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM, to: email, subject: `${code} is your sign-in code`,
        text: `Your code is ${code}. It expires in 10 minutes. If you didn't ask for it, ignore this email.`,
        html: `<p style="font-family:sans-serif">Your sign-in code is</p><p style="font:700 32px monospace;letter-spacing:6px">${code}</p><p style="font-family:sans-serif;color:#666">It expires in 10 minutes. If you didn't ask for it, ignore this email.</p>`,
      }),
    });
    if (!r.ok) return { ok: false, error: "Could not send the email. Check the address and try again." };
    return { ok: true };
  }
  console.log(`[otp] ${email}: ${code}`);
  return { ok: true, devCode: process.env.NODE_ENV === "production" ? undefined : code };
}

export async function sendOtp(phone: string): Promise<{ ok: boolean; error?: string; devCode?: string }> {
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int n from otp_codes where phone = ${phone} and created_at > now() - interval '1 hour'`;
  if (n >= 5) return { ok: false, error: "Too many attempts. Try again in an hour." };
  const code = String(randomInt(100000, 1000000));
  await sql`insert into otp_codes (phone, code_hash, expires_at) values (${phone}, ${otpHash(phone, code)}, now() + interval '5 minutes')`;
  const authkey = process.env.MSG91_AUTH_KEY, tpl = process.env.MSG91_OTP_TEMPLATE_ID;
  if (authkey && tpl) {
    const r = await fetch(`https://control.msg91.com/api/v5/otp?template_id=${tpl}&mobile=91${phone}&otp=${code}`, {
      method: "POST", headers: { authkey, "content-type": "application/json" }, body: "{}",
    });
    if (!r.ok) return { ok: false, error: "Could not send the SMS. Please try again." };
    return { ok: true };
  }
  console.log(`[otp] ${phone}: ${code}`);
  return { ok: true, devCode: process.env.NODE_ENV === "production" ? undefined : code };
}

export async function verifyOtp(phone: string, code: string) { // phone, or "email:<address>"
  const [row] = await sql<{ id: number; code_hash: string; attempts: number }[]>`
    select id, code_hash, attempts from otp_codes where phone = ${phone} and expires_at > now() order by created_at desc limit 1`;
  if (!row || row.attempts >= 5) return false;
  if (row.code_hash !== otpHash(phone, code.trim())) {
    await sql`update otp_codes set attempts = attempts + 1 where id = ${row.id}`;
    return false;
  }
  await sql`delete from otp_codes where phone = ${phone}`;
  return true;
}

export async function audit(userId: number | null, action: string, entity: string, entityId: string | number | null, oldV?: unknown, newV?: unknown) {
  await sql`insert into audit_log (user_id, action, entity, entity_id, old_value, new_value)
    values (${userId}, ${action}, ${entity}, ${entityId == null ? null : String(entityId)},
            ${oldV === undefined ? null : sql.json(oldV as never)}, ${newV === undefined ? null : sql.json(newV as never)})`;
}
