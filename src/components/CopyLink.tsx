"use client";
import { useState } from "react";
export default function CopyLink({ url, label = "Copy link", wa }: { url: string; label?: string; wa?: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <code className="max-w-full truncate rounded-lg bg-paper-2 px-3 py-2 text-sm">{url}</code>
      <button type="button" className="btn btn-dark !py-2 text-sm" onClick={() => { navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 1500); }}>{done ? "Copied" : label}</button>
      {wa && <a className="btn btn-ghost !py-2 text-sm" target="_blank" rel="noopener" href={`https://wa.me/?text=${encodeURIComponent(wa + " " + url)}`}>Share on WhatsApp</a>}
    </div>
  );
}
