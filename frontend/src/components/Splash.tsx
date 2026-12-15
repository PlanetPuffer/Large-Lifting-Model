import { LogoMark } from "./Logo";

export function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center" role="status" aria-label="Loading">
      <LogoMark size={44} className="animate-pulse" />
    </div>
  );
}
