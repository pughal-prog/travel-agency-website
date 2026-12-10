/** Shows the admin's photo, or a calm typographic panel until a real photo is uploaded. */
const tones = ["#1f3d33", "#2c5546", "#7a4a2a", "#38506b", "#8a5a2b", "#4d5a2c"];
export default function Photo({ src, label, className = "" }: { src?: string | null; label: string; className?: string }) {
  if (src) return <img src={src} alt={label} loading="lazy" className={`object-cover ${className}`} />;
  const tone = tones[[...label].reduce((a, c) => a + c.charCodeAt(0), 0) % tones.length];
  return (
    <div role="img" aria-label={label} className={`grain relative overflow-hidden ${className}`} style={{ backgroundColor: tone }}>
      <span className="display absolute -bottom-[0.18em] -left-[0.04em] text-[clamp(4rem,12vw,9rem)] leading-none text-white/15 select-none">{label.split(" ")[0]}</span>
    </div>
  );
}
