import { PixelIcon } from "./PixelIcon";

export function Stars({ count, className = "size-4" }: { count: number; className?: string }) {
  return (
    <span className="flex gap-1" role="img" aria-label={`${count} of 3 stars`}>
      {[1, 2, 3].map((n) => (
        <PixelIcon key={n} name="star" className={`${className} ${n <= count ? "text-amber" : "text-slot"}`} />
      ))}
    </span>
  );
}
