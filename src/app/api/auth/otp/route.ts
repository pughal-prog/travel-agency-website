import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { normaliseEmail, normalisePhone, sendEmailOtp, sendOtp, startSession, verifyOtp, type Role } from "@/lib/auth";

/** Customers sign up / sign in with a code sent to their mobile (MSG91) or email (Resend). No passwords. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { phone?: string; email?: string; code?: string };
  const email = body.email ? normaliseEmail(body.email) : null;
  const phone = body.phone ? normalisePhone(body.phone) : null;
  if (body.email && !email) return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
  if (!email && !phone) return NextResponse.json({ error: "Enter a 10-digit Indian mobile number" }, { status: 400 });

  if (email) {
    // Staff accounts must use /admin/login with their authenticator code.
    const [staff] = await sql`select 1 from users where lower(email) = ${email} and role in ('owner','staff')`;
    if (staff) return NextResponse.json({ error: "This is a staff email. Sign in at /admin/login." }, { status: 403 });
  }
  if (!body.code) {
    const r = email ? await sendEmailOtp(email) : await sendOtp(phone!);
    return NextResponse.json(r, { status: r.ok ? 200 : 429 });
  }
  if (!(await verifyOtp(email ? `email:${email}` : phone!, body.code))) return NextResponse.json({ error: "That code is wrong or has expired" }, { status: 401 });
  const [u] = email
    ? await sql<{ id: number; role: Role }[]>`insert into users (email) values (${email}) on conflict (email) do update set email = excluded.email returning id, role`
    : await sql<{ id: number; role: Role }[]>`insert into users (phone) values (${phone}) on conflict (phone) do update set phone = excluded.phone returning id, role`;
  await startSession(u);
  return NextResponse.json({ ok: true });
}
