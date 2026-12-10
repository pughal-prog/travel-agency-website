import Link from "next/link";
import EnquiryForm from "@/components/EnquiryForm";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Contact and custom quote" };

export default async function Contact({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [q, s] = await Promise.all([searchParams, getSettings()]);
  const kind = q.kind === "contact" ? "contact" : "quote";
  return (
    <div className="mx-auto grid max-w-7xl gap-12 px-5 py-12 md:grid-cols-[1fr_1.4fr] md:px-8">
      <div>
        <h1 className="display text-5xl md:text-6xl">{kind === "quote" ? "Custom quote" : "Contact us"}</h1>
        <p className="mt-4 text-muted">{kind === "quote" ? "For routes we don't list, several batches, or groups bigger than one day's free fleet." : "Questions about a trip or a booking."}</p>
        <div className="mt-8 flex gap-2">
          <Link href="/contact?kind=quote" className={`btn !py-2 ${kind === "quote" ? "btn-dark" : "btn-ghost"}`}>Quote</Link>
          <Link href="/contact?kind=contact" className={`btn !py-2 ${kind === "contact" ? "btn-dark" : "btn-ghost"}`}>Message</Link>
        </div>
        <dl className="mt-10 grid gap-4">
          <div><dt className="eyebrow">Phone</dt><dd className="display text-2xl"><a href={`tel:${s.agency.phone.replace(/\s/g, "")}`}>{s.agency.phone}</a></dd></div>
          <div><dt className="eyebrow">Email</dt><dd><a href={`mailto:${s.agency.email}`} className="underline">{s.agency.email}</a></dd></div>
          <div><dt className="eyebrow">Office</dt><dd>{s.agency.address}</dd></div>
        </dl>
      </div>
      <EnquiryForm key={kind} kind={kind} group={q.group} date={q.date} />
    </div>
  );
}
