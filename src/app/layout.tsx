import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
  title: { default: "Yatra Tours: college tours and industrial visits in Kerala", template: "%s · Yatra Tours" },
  description: "Book tours and industrial visits for your whole class with live bus availability, an instant quote and online advance payment.",
};
export const viewport: Viewport = { themeColor: "#f3eee4" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
