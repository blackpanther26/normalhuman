import { gmailScope } from "./google-client";

export type Grant = {
  token: string;
  until: number;
  email?: string;
  proof?: string;
};

async function exchange(code: string): Promise<Grant> {
  const response = await fetch("/api/session/", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Requested-With": "XmlHttpRequest",
    },
    body: JSON.stringify({ code }),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw Error("Google authorization failed");
  const grant: Grant = await response.json();
  if (
    !grant.email ||
    !grant.proof ||
    !grant.token ||
    !(grant.until > Date.now() + 15000)
  )
    throw Error("Incomplete Google authorization");
  return grant;
}

// Start the popup synchronously from the user's click.
export function authorize(clientId: string, withAI: boolean, email?: string) {
  return new Promise<Grant>((resolve, reject) => {
    const oauth = window.google!.accounts.oauth2;
    const fail = () => reject(Error("Google authorization cancelled"));
    const common = {
      client_id: clientId,
      include_granted_scopes: false,
      error_callback: fail,
    };
    if (withAI) {
      oauth
        .initCodeClient({
          ...common,
          ux_mode: "popup",
          scope: "openid email " + gmailScope,
          select_account: !email,
          login_hint: email,
          callback: ({ code, error }) =>
            error || !code ? fail() : resolve(exchange(code)),
        })
        .requestCode();
      return;
    }
    // Mail-only deployments need no server secret or identity scopes.
    oauth
      .initTokenClient({
        ...common,
        scope: gmailScope,
        callback: (r) => {
          if (
            r.error ||
            !r.access_token ||
            !r.scope?.split(" ").includes(gmailScope) ||
            !(Number(r.expires_in) > 0)
          )
            return fail();
          resolve({
            token: r.access_token,
            until: Date.now() + Number(r.expires_in) * 1000,
          });
        },
      })
      .requestAccessToken(
        email ? { prompt: "", hint: email } : { prompt: "select_account" },
      );
  });
}
