"use client";
import Script from "next/script";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Gmail, scope, type Profile } from "@/lib/gmail/api";
import { forget, remember, restore } from "@/lib/gmail/session";
import { clearIndex, dbName } from "@/lib/gmail/index";
const Inbox = dynamic(() => import("./inbox"), {
  ssr: false,
  loading: () => <p role="status">Opening Gmail…</p>,
});
type ResponseToken = {
  access_token: string;
  scope: string;
  expires_in: number;
  error?: string;
};
declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient(opts: {
            client_id: string;
            scope: string;
            include_granted_scopes: boolean;
            callback: (res: ResponseToken) => void;
            error_callback: () => void;
          }): {
            requestAccessToken(opts: { prompt: string; hint?: string }): void;
          };
          revoke(
            token: string,
            done: (result: { successful: boolean }) => void,
          ): void;
        };
        id: {
          initialize(opts: {
            client_id: string;
            callback: (r: { credential: string }) => void;
          }): void;
          renderButton(
            el: HTMLElement,
            opts: { theme: string; size: string },
          ): void;
          disableAutoSelect(): void;
        };
      };
    };
  }
}
type Session = { api: Gmail; profile: Profile };
export default function Connect({
  clientId,
  aiEnabled,
}: {
  clientId: string;
  aiEnabled: boolean;
}) {
  const [restoring, setRestoring] = useState(Boolean(clientId));
  const [session, setSession] = useState<Session>();
  const [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [locked, lock] = useState(false);
  const [error, setError] = useState("");
  const timer = useRef<number>(0),
    generation = useRef(0);
  const email = session?.profile.emailAddress;
  const open = useCallback(
    async (
      token: string,
      until: number,
      attempt: number,
      expected?: string,
      restoring = false,
    ) => {
      const expire = () => {
        if (attempt !== generation.current) return;
        api.close();
        void forget();
        lock(true);
        setError("Gmail authorization expired. Reconnect to continue.");
      };
      const api = new Gmail(token, until, expire);
      try {
        const profile = await api.profile();
        if (
          !profile.emailAddress ||
          !profile.historyId ||
          attempt !== generation.current
        ) {
          api.close();
          return;
        }
        if (expected && expected !== profile.emailAddress) {
          api.close();
          if (restoring) void forget();
          setError("Reconnect with the same account or sign out to switch.");
          return;
        }
        if (!restoring) {
          await remember({
            email: profile.emailAddress,
            token,
            until,
            client: clientId,
          }).catch(() =>
            setError(
              "Session storage unavailable. Reloading will require sign-in.",
            ),
          );
        }
        if (attempt !== generation.current) {
          api.close();
          return;
        }
        clearTimeout(timer.current);
        timer.current = window.setTimeout(
          expire,
          Math.max(0, until - Date.now() - 15000),
        );
        setSession({ api, profile });
        lock(false);
      } catch {
        api.close();
        if (attempt === generation.current)
          setError(
            "Could not verify your Gmail session. Reconnect or reload to retry.",
          );
      } finally {
        if (attempt === generation.current) setBusy(false);
      }
    },
    [clientId],
  );
  const cancelSession = useCallback(() => {
    generation.current++;
    clearTimeout(timer.current);
  }, []);
  useEffect(() => {
    const attempt = ++generation.current;
    if (clientId)
      void restore(clientId).then(async (saved) => {
        if (attempt !== generation.current) return;
        if (saved)
          await open(saved.token, saved.until, attempt, saved.email, true);
        if (attempt === generation.current) setRestoring(false);
      });
    return cancelSession;
  }, [clientId, open, cancelSession]);
  useEffect(() => {
    if (!email || !session) return;
    const channel = new BroadcastChannel(dbName(email));
    channel.onmessage = () => {
      cancelSession();
      void forget();
      session.api.close();
      setSession(undefined);
      lock(false);
      setError("Signed out in another tab.");
    };
    return () => {
      channel.close();
      session.api.close();
    };
  }, [email, session, cancelSession]);
  async function logout(disconnect = false) {
    if (!session) return;
    if (
      disconnect &&
      !confirm("Revoke NormalHuman access to this Google account?")
    )
      return;
    cancelSession();
    const address = session.profile.emailAddress;
    setError("");
    if (disconnect) {
      try {
        session.api.revoke((ok) =>
          setError(
            ok
              ? "Access revoked."
              : "Check access in your Google Account permissions.",
          ),
        );
      } catch {
        setError("Remove access from your Google Account permissions.");
      }
    }
    setBusy(true);
    session.api.close();
    setSession(undefined);
    lock(false);
    try {
      await Promise.all([forget(address), clearIndex(address)]);
    } catch {
      setError(
        "Clear site data in browser settings to finish removing the cache.",
      );
    }
    setBusy(false);
  }
  function connect() {
    const oauth = window.google?.accounts.oauth2;
    if (!oauth || busy) return;
    setBusy(true);
    setError("");
    const attempt = ++generation.current;
    const fail = () => {
      if (attempt === generation.current) {
        setBusy(false);
        setError(
          "Google sign-in did not complete. Check popup permissions and grant Gmail access.",
        );
      }
    };
    try {
      oauth
        .initTokenClient({
          client_id: clientId,
          scope,
          include_granted_scopes: false,
          error_callback: fail,
          callback: async (r) => {
            if (attempt !== generation.current) return;
            if (
              r.error ||
              !r.access_token ||
              !r.scope?.split(" ").includes(scope) ||
              !(Number(r.expires_in) > 0)
            )
              return fail();
            await open(
              r.access_token,
              Date.now() + Number(r.expires_in) * 1000,
              attempt,
              email,
            );
          },
        })
        .requestAccessToken(
          email ? { prompt: "", hint: email } : { prompt: "select_account" },
        );
    } catch {
      fail();
    }
  }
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
          <Inbox
            key={email}
            {...session}
            logout={logout}
            clientId={clientId}
            aiEnabled={aiEnabled}
            locked={locked}
          />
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
            <div className="brand">
              <span />
              NormalHuman
            </div>
            <h1 className="mb-4 text-3xl font-semibold tracking-tight">
              {locked
                ? "Reconnect to Gmail"
                : "Your Gmail, with private search"}
            </h1>
            <p>
              Read, organize and send mail directly through Google. Semantic
              search runs locally.
              {aiEnabled &&
                " Optional AI sends only text you approve to Cloudflare through this app."}{" "}
              Signing out clears the local search index.
            </p>
            {!clientId ? (
              <p className="answer">
                Google sign-in needs a web client ID. Set
                NEXT_PUBLIC_GOOGLE_CLIENT_ID and rebuild.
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
            <div className="mt-6 flex gap-6 text-sm underline">
              <a href="/privacy/">Privacy</a>
              <a href="/demo/">Explore sample mail</a>
            </div>
          </div>
        </main>
      )}
    </>
  );
}
