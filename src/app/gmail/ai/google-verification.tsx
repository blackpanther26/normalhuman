import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";

export function GoogleVerification({
  clientId,
  signIn,
}: {
  clientId: string;
  signIn: (token: string) => void;
}) {
  const button = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    if (!button.current) return;
    let active = true;
    const host = button.current;
    function render() {
      const id = window.google?.accounts?.id;
      try {
        if (!id) throw Error();
        host.replaceChildren();
        id.initialize({
          client_id: clientId,
          callback: ({ credential }) => {
            if (active) signIn(credential);
          },
        });
        id.renderButton(host, {
          theme: resolvedTheme === "dark" ? "filled_black" : "outline",
          size: "medium",
        });
      } catch {
        host.textContent =
          "Google verification is unavailable. Reload or use local rules.";
      }
    }
    // A saved session can open the mailbox before the Google script loads.
    const script = document.querySelector(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    script?.addEventListener("load", render);
    render();
    return () => {
      active = false;
      script?.removeEventListener("load", render);
      host.replaceChildren();
    };
  }, [clientId, signIn, resolvedTheme]);

  return <div ref={button} />;
}
