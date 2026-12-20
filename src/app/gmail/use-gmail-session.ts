import { useCallback, useEffect, useRef, useState } from "react";
import { Gmail } from "@/lib/gmail/api";
import type { Profile } from "@/lib/gmail/types";
import { forget, remember, restore } from "@/lib/gmail/session";
import { clearIndex, dbName } from "@/lib/gmail/index";
import { authorize, type Grant, type GoogleFlow } from "@/lib/gmail/authorize";
type Session = { api: Gmail; profile: Profile; proof?: string };
export function useGmailSession(clientId: string, flow: GoogleFlow) {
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
      grant: Grant,
      attempt: number,
      expected?: string,
      restoring = false,
    ) => {
      const { token, until, proof } = grant;
      const api = new Gmail(token, until, () => {
        if (attempt !== generation.current) return;
        clearTimeout(timer.current);
        void forget();
        lock(true);
        setError("Gmail authorization expired. Reconnect to continue.");
      });
      try {
        const profile = await api.profile();
        if (attempt !== generation.current) {
          api.close();
          return;
        }
        if (!profile.emailAddress || !profile.historyId)
          throw Error("Incomplete Gmail profile.");
        if (
          [expected, grant.email].some(
            (address) =>
              address &&
              address.toLowerCase() !== profile.emailAddress.toLowerCase(),
          )
        ) {
          api.close();
          if (restoring) void forget();
          setError("Reconnect with the same account or sign out to switch.");
          return;
        }
        if (!restoring) {
          await remember({
            email: profile.emailAddress,
            token,
            proof,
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
          () => api.expire(),
          Math.max(0, until - Date.now() - 15000),
        );
        setSession({ api, profile, proof });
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
        if (saved) {
          if (flow === "code" && !saved.proof) await forget().catch(() => {});
          else
            await open(
              { ...saved, proof: flow === "code" ? saved.proof : undefined },
              attempt,
              saved.email,
              true,
            );
        }
        if (attempt === generation.current) setRestoring(false);
      });
    return cancelSession;
  }, [clientId, open, cancelSession, flow]);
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
    const oauth = window.google?.accounts?.oauth2;
    if (busy) return;
    if (!oauth)
      return setError("Google sign-in is unavailable. Reload to try again.");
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
    void authorize(clientId, flow, email)
      .then((grant) => {
        if (attempt === generation.current) return open(grant, attempt, email);
      })
      .catch(fail);
  }
  return {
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
  };
}
