import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Result } from "@/lib/assist";
import { maxPrompt, maxContext, type Task } from "@/lib/generation";
import { Modal } from "../mail/common";

const labels: Record<Task, string> = {
  summary: "Summarize thread",
  ask: "Ask inbox",
  reply: "Suggest reply",
  draft: "Suggest draft",
  complete: "Autocomplete",
};
type Job = {
  task: Task;
  prompt: string;
  context: string;
  fallback: string;
  done: (result: Result) => void;
};
export type RequestAI = (job: Job) => void;
function local(job: Job, reason: string) {
  job.done({ source: "Local rules · " + reason, text: job.fallback });
}

export function useAssistant(
  clientId: string,
  email: string,
  enabled: boolean,
  locked: boolean,
) {
  const [job, setJob] = useState<Job>();
  const [credential, setCredential] = useState("");
  if (locked && (job || credential)) {
    setJob(undefined);
    setCredential("");
  }
  const request: RequestAI = (next) => {
    if (locked) return;
    if (!enabled) return local(next, "Cloudflare AI is not configured");
    setJob(next);
  };
  const review = job && !locked && (
    <Review
      job={job}
      email={email}
      clientId={clientId}
      credential={credential}
      signIn={setCredential}
      close={() => setJob(undefined)}
    />
  );
  return { request, review };
}

function Review({
  job,
  email,
  clientId,
  credential,
  signIn,
  close,
}: {
  job: Job;
  email: string;
  clientId: string;
  credential: string;
  signIn: (token: string) => void;
  close: () => void;
}) {
  const { task } = job;
  const [context, edit] = useState(job.context.slice(0, maxContext));
  const [prompt, instruct] = useState(job.prompt.slice(0, maxPrompt));
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const button = useRef<HTMLDivElement>(null);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    if (credential || !button.current) return;
    const id = window.google?.accounts.id;
    if (!id) return;
    let active = true;
    const host = button.current;
    id.initialize({
      client_id: clientId,
      callback: ({ credential }) => {
        if (active) signIn(credential);
      },
    });
    id.renderButton(host, { theme: "outline", size: "medium" });
    return () => {
      active = false;
      host.replaceChildren();
    };
  }, [credential, clientId, signIn]);

  async function generate() {
    if (pending.current || !credential) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    fail("");
    try {
      const response = await fetch("/api/write/", {
        method: "POST",
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(30000),
        ]),
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + credential,
        },
        body: JSON.stringify({
          task,
          prompt,
          context,
          account: email,
          consent: true,
        }),
      });
      if (controller.signal.aborted) return;
      if (response.status === 401 || response.status === 403) {
        signIn("");
        return fail(
          "Verify the same Google account and check the AI allowlist.",
        );
      }
      if (response.status === 429)
        return fail("AI limit reached. Try again later or use local rules.");
      if (!response.ok) throw Error();
      const { text } = await response.json();
      if (typeof text !== "string" || !text.trim()) throw Error();
      if (controller.signal.aborted) return;
      job.done({ source: "Cloudflare Workers AI · Review before use", text });
      close();
    } catch {
      if (!controller.signal.aborted)
        fail("No AI result. Try again or use local rules.");
    } finally {
      pending.current = null;
      setBusy(false);
    }
  }
  const valid =
    (prompt.trim() || context.trim()) &&
    (task !== "ask" || (prompt.trim() && context.trim())) &&
    (task !== "summary" || context.trim());
  return (
    <Modal
      title={labels[task]}
      close={close}
      description="Review what you share. Remove private details before continuing."
    >
      <div className="min-w-0 space-y-3 text-sm">
        {task !== "summary" && (
          <label className="block">
            {task === "ask" ? "Question" : "Instructions"}
            <textarea
              className="field mt-1 w-full"
              rows={2}
              maxLength={maxPrompt}
              disabled={busy}
              value={prompt}
              onChange={(e) => instruct(e.target.value)}
            />
          </label>
        )}
        {job.context && (
          <label className="block">
            Email excerpts · {context.length} / {maxContext}
            <textarea
              aria-label="Email excerpts"
              className="field mt-1 w-full"
              rows={7}
              maxLength={maxContext}
              value={context}
              disabled={busy}
              onChange={(e) => edit(e.target.value)}
            />
          </label>
        )}
        {!credential && (
          <div className="space-y-2">
            <p className="break-all">
              Verify {email} with Google to use AI. Your Gmail access token
              stays in this browser.
            </p>
            <div ref={button} />
          </div>
        )}
        <p>
          To generate this result, NormalHuman will send the text above through
          its server to Cloudflare Workers AI once. Your account is checked on
          the server. No attachments are included.{" "}
          <a
            className="underline"
            href="/privacy/"
            target="_blank"
            rel="noreferrer"
          >
            Privacy
          </a>
        </p>
        {error && <p role="alert">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={close}>
            {busy ? "Stop waiting" : "Cancel"}
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => {
              local(job, "No AI request needed");
              close();
            }}
          >
            Use local rules
          </Button>
          <Button
            className="primary"
            disabled={!credential || busy || !valid}
            onClick={generate}
          >
            {busy ? "Generating…" : "Send to Cloudflare"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
