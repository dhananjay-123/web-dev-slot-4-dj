/** Three blocks hopping in turn. */
export function Loader({ text }: { text: string }) {
  return (
    <div role="status" className="grid h-full min-h-32 place-content-center justify-items-center gap-3 text-muted">
      <div className="flex gap-2" aria-hidden="true">
        {["bg-coral", "bg-amber", "bg-mint"].map((color, i) => (
          <span key={color} className={`load-block size-5 border-2 border-black/30 ${color}`} style={{ animationDelay: `${i * 0.15}s` }} />
        ))}
      </div>
      {text}
    </div>
  );
}
