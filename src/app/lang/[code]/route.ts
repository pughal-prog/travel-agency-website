import { NextResponse } from "next/server";
import { LANGS } from "@/lib/i18n";

export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const back = new URL(req.headers.get("referer") ?? "/", req.url);
  const res = NextResponse.redirect(new URL(back.pathname + back.search, req.url));
  if (code in LANGS) res.cookies.set("lang", code, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  return res;
}
