const paths: Record<string, string> = {
  travel: "M4 16V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v9M4 16h16M4 16v2m16-2v2M7 20h.01M17 20h.01M4 11h16",
  food: "M7 3v8m-2-8v4a2 2 0 0 0 4 0V3m-2 8v10M17 3c-2 0-3 2-3 5v4h3m0-9v18",
  sightseeing: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  activity: "M3 17c2 0 2-1.5 4.5-1.5S10 17 12 17s2-1.5 4.5-1.5S19 17 21 17M5 13l2-7h10l2 7M12 6V3",
  free: "M12 3v2m0 14v2M5 5l1.5 1.5m11 11L19 19M3 12h2m14 0h2M5 19l1.5-1.5m11-11L19 5M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
};
export default function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={paths[name] ?? paths.free} /></svg>;
}
export const typeLabel: Record<string, string> = { travel: "Travel", food: "Food", sightseeing: "Sightseeing", activity: "Activity", free: "Free time" };
