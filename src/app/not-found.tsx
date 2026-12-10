import Link from "next/link";
import "./globals.css";
export default function NotFound() {
  return (
    <div className="mx-auto grid min-h-[70dvh] max-w-xl place-content-center px-5 text-center">
      <p className="display text-8xl text-laterite">404</p>
      <h1 className="display mt-2 text-3xl">This road doesn't go anywhere</h1>
      <Link href="/packages" className="btn btn-primary mt-6 justify-self-center">See all trips</Link>
    </div>
  );
}
