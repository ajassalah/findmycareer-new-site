import { cn } from "@/lib/utils";

/**
 * Shows a consented student photo when one exists, otherwise neutral initials.
 * (Stock "placeholder people" photos must not be presented as real students.)
 */
export function TestimonialAvatar({ src, name, className }: { src: string | null; name: string; className?: string }) {
  if (src) return <img src={src} alt={name} loading="lazy" decoding="async" className={cn("rounded-full object-cover", className)} />;
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <span aria-hidden="true" className={cn("rounded-full grid place-items-center bg-accent/20 text-accent font-bold text-sm", className)}>
      {initials}
    </span>
  );
}
