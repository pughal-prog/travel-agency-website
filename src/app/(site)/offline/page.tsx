export const metadata = { title: "Offline" };
export const dynamic = "force-static";
export default function Offline() {
  return <div className="mx-auto max-w-md px-5 py-24 text-center"><p className="display text-5xl">No signal</p><p className="mt-3 text-muted">You're offline. Prices and availability need a connection, so reconnect and try again.</p></div>;
}
