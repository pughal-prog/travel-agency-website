const label = { available: "Available", limited: "Limited", full: "Fully booked" } as const;
export default function Status({ s }: { s: keyof typeof label }) {
  return <span className={`chip s-${s}`}>{label[s]}</span>;
}
