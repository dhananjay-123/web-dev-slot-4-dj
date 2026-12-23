import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid-bg grid min-h-dvh place-content-center justify-items-center gap-5 p-6 text-center">
      <h1 className="font-pixel text-5xl text-coral">Nobody sits here</h1>
      <p className="text-lg text-muted">This page doesn’t exist, or the level has moved.</p>
      <Link href="/" className="btn btn-main">Back to the classroom</Link>
    </main>
  );
}
