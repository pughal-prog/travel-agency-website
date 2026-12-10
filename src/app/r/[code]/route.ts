import { NextResponse } from "next/server";

/** Ambassador link: /r/CODE remembers the referrer for 30 days, then goes to the home page. */
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const res = NextResponse.redirect(new URL("/", req.url));
  if (/^[A-Z0-9]{4,12}$/i.test(code)) res.cookies.set("yt_ref", code.toUpperCase(), { path: "/", maxAge: 60 * 60 * 24 * 30, sameSite: "lax", httpOnly: true });
  return res;
}
