import { getSettings } from "@/lib/settings";
export const metadata = { title: "Cancellation and refunds" };
export default async function Terms() {
  const s = await getSettings();
  const tiers = [...s.refundTiers].sort((a, b) => b.minDays - a.minDays);
  return (
    <div className="mx-auto max-w-3xl px-5 py-12 md:px-8">
      <h1 className="display text-5xl">Cancellation and refunds</h1>
      <p className="mt-6">Refunds are worked out on the amount you have actually paid, by how many days before travel you cancel:</p>
      <table className="mt-4 w-full text-left"><tbody>
        {tiers.map((t, i) => <tr key={t.minDays} className="border-b border-line"><td className="py-2">{i === 0 ? `${t.minDays} days or more` : t.minDays === 0 ? `Less than ${tiers[i - 1].minDays} days` : `${t.minDays} to ${tiers[i - 1].minDays - 1} days`}</td><td className="py-2 font-bold">{t.pct}% refund</td></tr>)}
      </tbody></table>
      <ul className="mt-8 grid list-disc gap-3 pl-5">
        <li>If we cancel, or a bus breaks down, you choose a full refund or a new date or bus at no extra cost.</li>
        <li>One free date change if you ask at least 15 days before travel and the new date is free.</li>
        <li>The balance is due {s.balanceDueDays} days before travel.</li>
        <li>Refunds go back to the original payment method. Banks take a few working days to show them.</li>
      </ul>
    </div>
  );
}
