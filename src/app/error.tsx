"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="grid-bg grid min-h-dvh place-content-center justify-items-center gap-5 p-6 text-center">
      <h1 className="font-pixel text-5xl text-coral">A block fell over</h1>
      <p className="text-lg text-muted">Something broke on our side. Your blocks and stars are still saved.</p>
      <button type="button" onClick={reset} className="btn btn-main">Try again</button>
    </main>
  );
}
