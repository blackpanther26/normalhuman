"use client";
import type { GoogleFlow } from "@/lib/gmail/authorize";
import Script from "next/script";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import ThemeToggle from "@/components/theme-toggle";
import { useGmailSession } from "./use-gmail-session";
const Inbox = dynamic(() => import("./inbox"), {
  ssr: false,
  loading: () => <p role="status">Opening Gmail…</p>,
});
export default function Connect({
  clientId,
  flow,
}: {
  clientId: string;
  flow: GoogleFlow;
}) {
  const {
    session,
    restoring,
    ready,
    setReady,
    busy,
    locked,
    email,
    error,
    setError,
    connect,
    logout,
  } = useGmailSession(clientId, flow);
  return (
    <>
      {clientId && (
        <Script
          src="https://accounts.google.com/gsi/client"
          onReady={() => setReady(true)}
          onError={() =>
            setError(
              "Google Identity Services is unavailable. Check your connection and reload.",
            )
          }
        />
      )}
      {session && (
        <div hidden={locked}>
          {error && !locked && <p role="status">{error}</p>}
          <Inbox key={email} {...session} logout={logout} locked={locked} />
        </div>
      )}
      {restoring && (
        <main className="login">
          <p role="status">Restoring Gmail…</p>
        </main>
      )}
      {!restoring && (!session || locked) && (
        <main className="login">
          <div className="w-full max-w-md">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="brand">
                <span />
                NormalHuman
              </div>
              <ThemeToggle />
            </div>
            <h1 className="mb-4 text-3xl font-semibold tracking-tight">
              {locked
                ? "Reconnect to Gmail"
                : "Your Gmail, with private search"}
            </h1>
            <p>
              Read, organize and send mail directly through Google. Semantic
              search runs locally.
              {flow === "code" &&
                " Our server exchanges your Google code once for Gmail and optional AI. Only text you approve goes to Cloudflare."}{" "}
              Signing out clears the local search index.
            </p>
            {!clientId ? (
              <p className="answer">
                Gmail sign-in isn’t set up on this site yet. You can explore
                sample mail without connecting an account.
              </p>
            ) : (
              <Button
                className="primary my-5 w-full"
                disabled={!ready || busy}
                onClick={connect}
              >
                {busy ? "Connecting…" : locked ? "Reconnect" : "Connect Gmail"}
              </Button>
            )}
            {error && <p role="alert">{error}</p>}
            {session && (
              <Button variant="outline" onClick={() => logout()}>
                Sign out
              </Button>
            )}
            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm underline">
              <a href="/privacy/">Privacy</a>
              <a href="/demo/">Explore sample mail</a>
            </div>
          </div>
        </main>
      )}
    </>
  );
}
