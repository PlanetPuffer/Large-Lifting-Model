import { useEffect, useRef, useState } from "react";
import { useTheme } from "@/lib/theme";
import { loadGoogleIdentity } from "./googleIdentity";

type GoogleButtonProps = {
  clientId: string;
  onCredential: (credential: string) => void;
};

export function GoogleButton({ clientId, onCredential }: GoogleButtonProps) {
  const container = useRef<HTMLDivElement>(null);
  const callback = useRef(onCredential);
  const { theme } = useTheme();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    callback.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    let cancelled = false;
    loadGoogleIdentity()
      .then((identity) => {
        if (cancelled || !container.current) return;
        identity.initialize({ client_id: clientId, callback: ({ credential }) => callback.current(credential) });
        container.current.replaceChildren();
        identity.renderButton(container.current, {
          type: "standard",
          theme: theme === "dark" ? "filled_black" : "outline",
          size: "large",
          shape: "pill",
          text: "signin_with",
          width: 320,
        });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [clientId, theme]);

  if (failed) return <p className="text-sm text-muted">Google sign-in couldn't load. Check your connection and reload.</p>;
  return <div ref={container} className="h-11 min-w-[200px]" data-testid="google-button" />;
}
