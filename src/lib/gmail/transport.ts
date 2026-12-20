export class GmailError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const errors: Record<number, string> = {
  403: "Access denied. Check Gmail API access, permissions and quota.",
  404: "This Gmail item is no longer available.",
  429: "Gmail quota reached. Wait and refresh.",
};

export abstract class GmailTransport {
  private readonly abort = new AbortController();
  constructor(
    private token: string,
    private readonly until: number,
    private readonly onExpired: () => void,
  ) {}
  close() {
    this.abort.abort();
    this.token = "";
  }
  expire() {
    if (!this.token) return;
    this.close();
    this.onExpired();
  }
  revoke(done: (revoked: boolean) => void) {
    window.google!.accounts.oauth2.revoke(this.token, (r) =>
      done(!!r.successful),
    );
  }
  protected async request<T>(
    path: string,
    method = "GET",
    body?: unknown,
  ): Promise<T> {
    if (!this.token) throw Error("Session closed");
    if (Date.now() >= this.until) {
      this.expire();
      throw Error("Reconnect to Gmail.");
    }
    const r = await fetch(
      "https://gmail.googleapis.com/gmail/v1/users/me/" + path,
      {
        headers: {
          Authorization: "Bearer " + this.token,
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        method,
        body: body ? JSON.stringify(body) : undefined,
        cache: "no-store",
        credentials: "omit",
        redirect: "error",
        signal: AbortSignal.any([
          this.abort.signal,
          AbortSignal.timeout(30000),
        ]),
      },
    );
    if (r.status === 401) this.expire();
    if (!r.ok)
      throw new GmailError(
        r.status,
        errors[r.status] ??
          `Gmail request failed (${r.status}). Refresh before retrying.`,
      );
    return r.status === 204 || method === "DELETE"
      ? (undefined as T)
      : r.json();
  }
}
