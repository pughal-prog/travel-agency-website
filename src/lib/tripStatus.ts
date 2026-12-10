export const TRIP_STATUSES = [
  ["departed", "Departed"], ["reached", "Reached destination"], ["lunch", "Lunch break"], ["returning", "Returning"], ["completed", "Trip completed"],
] as const;
export const statusLabel = (s: string) => (TRIP_STATUSES.find(([k]) => k === s)?.[1] ?? (s === "scheduled" ? "Not started" : s));
