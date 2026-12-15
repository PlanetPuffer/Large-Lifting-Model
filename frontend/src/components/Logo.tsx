import { cn } from "@/lib/utils";

export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" className={cn("shrink-0", className)}>
      <rect width="32" height="32" rx="8" className="fill-accent" />
      <g className="fill-accent-fg" transform="skewX(-12) translate(3.4 0)">
        <rect x="5" y="11" width="2.5" height="10" rx="1" />
        <rect x="8.5" y="8" width="3.5" height="16" rx="1.2" />
        <rect x="12" y="14.75" width="8" height="2.5" />
        <rect x="20" y="8" width="3.5" height="16" rx="1.2" />
        <rect x="24.5" y="11" width="2.5" height="10" rx="1" />
      </g>
    </svg>
  );
}

export function Logo({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark size={size} />
      <span className="display text-[17px] leading-[0.95]">
        <span className="block">Large Lifting</span> <span className="block">Model</span>
      </span>
    </span>
  );
}
