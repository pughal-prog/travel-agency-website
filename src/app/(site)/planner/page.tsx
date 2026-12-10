import Planner from "@/components/Planner";
export const metadata = { title: "Trip planner", description: "Describe your group and budget and get matching trips with live prices." };
export default function PlannerPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-12 md:px-8">
      <p className="eyebrow">Trip planner</p>
      <h1 className="display mt-2 max-w-3xl text-5xl md:text-6xl">Tell us about the group. We'll suggest the trips.</h1>
      <p className="mt-4 max-w-2xl text-muted">Write it the way you'd say it on the phone. Suggestions use our real fleet calendar and today's prices, not estimates.</p>
      <div className="mt-10"><Planner /></div>
    </div>
  );
}
