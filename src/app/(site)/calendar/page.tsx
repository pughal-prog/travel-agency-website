import type { Metadata } from "next";
import MonthCalendar from "@/components/MonthCalendar";
import Status from "@/components/Status";
import { todayIST } from "@/lib/dates";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Fleet calendar", description: "See which dates our buses are free, filling up, or fully booked." };

export default async function CalendarPage() {
  const s = await getSettings();
  return (
    <div className="mx-auto max-w-4xl px-5 py-12 md:px-8">
      <h1 className="display text-5xl md:text-7xl">Fleet calendar</h1>
      <p className="mt-4 max-w-2xl text-muted">This is the real calendar of our buses. A date is <b>Available</b> when more than {Math.round(s.availableThreshold * 100)}% of our seats are free, <b>Limited</b> when at least one bus is free, and <b>Fully booked</b> when none are. Open a package to check a multi-day trip.</p>
      <div className="mt-4 flex flex-wrap gap-2"><Status s="available" /><Status s="limited" /><Status s="full" /></div>
      <div className="ticket mt-8 p-5 md:p-8"><MonthCalendar min={todayIST()} big /></div>
    </div>
  );
}
