import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { maxPrompt, maxContext, type Task } from "@/lib/generation";
import { Modal } from "@/app/mail/common";
import type { Job } from "./job";
import { useGeneration } from "./use-generation";

const labels: Record<Task, string> = {
  summary: "Summarize thread",
  ask: "Ask inbox",
  reply: "Suggest reply",
  draft: "Suggest draft",
  complete: "Autocomplete",
};
export function Review({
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

  const { busy, error, generate } = useGeneration({
    job,
    email,
    credential,
    signIn,
    close,
    prompt,
    context,
  });
  const button = useRef<HTMLDivElement>(null);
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
              job.done({
                source: "Local rules · No AI request needed",
                text: job.fallback,
              });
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
