import type { MetadataRoute } from "next";
import { listPackages } from "@/lib/queries";

export const dynamic = "force-dynamic"; // built per request: no database needed at build time
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.SITE_URL ?? "http://localhost:3000";
  const pkgs = await listPackages();
  return [
    ...["", "/packages", "/fleet", "/calendar", "/offers", "/contact", "/terms"].map((p) => ({ url: site + p, changeFrequency: "weekly" as const })),
    ...pkgs.map((p) => ({ url: `${site}/packages/${p.slug}`, changeFrequency: "weekly" as const, priority: 0.8 })),
  ];
}
