"use client";
import { useEffect, useRef } from "react";

/** Dot + ring cursor. Only on fine pointers without reduced motion. Elements opt in with data-cursor="View". */
export default function Cursor() {
  const dot = useRef<HTMLDivElement>(null), ring = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!matchMedia("(pointer: fine)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    document.documentElement.style.cursor = "none";
    let x = 0, y = 0, rx = 0, ry = 0, raf = 0;
    const move = (e: PointerEvent) => {
      x = e.clientX; y = e.clientY;
      const t = (e.target as HTMLElement).closest<HTMLElement>("[data-cursor],a,button,input,select,textarea,label");
      const r = ring.current!;
      const label = t?.dataset.cursor ?? "";
      r.textContent = label;
      r.classList.toggle("big", Boolean(label));
      const field = t && /INPUT|SELECT|TEXTAREA/.test(t.tagName);
      document.documentElement.style.cursor = field ? "auto" : "none";
      r.style.opacity = dot.current!.style.opacity = field ? "0" : "1";
      r.style.borderColor = t && !label ? "var(--color-laterite)" : "";
    };
    const loop = () => {
      rx += (x - rx) * 0.2; ry += (y - ry) * 0.2;
      dot.current!.style.transform = `translate(${x}px,${y}px)`;
      ring.current!.style.transform = `translate(${rx}px,${ry}px)`;
      raf = requestAnimationFrame(loop);
    };
    addEventListener("pointermove", move);
    raf = requestAnimationFrame(loop);
    return () => { removeEventListener("pointermove", move); cancelAnimationFrame(raf); document.documentElement.style.cursor = ""; };
  }, []);
  return (<><div ref={dot} className="cursor-dot hidden [@media(pointer:fine)]:block" /><div ref={ring} className="cursor-ring hidden [@media(pointer:fine)]:grid" /></>);
}
