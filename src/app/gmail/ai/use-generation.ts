import { useEffect, useRef, useState } from "react";
import type { Job } from "./job";
import { suggestionText } from "./suggestion-text";
type GenerationOptions = {
  job: Job;
  email: string;
  credential: string;
  close: () => void;
  prompt: string;
  context: string;
};
export function useGeneration({
  job,
  email,
  credential,
  close,
  prompt,
  context,
}: GenerationOptions) {
  const { task } = job;
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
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
      if (response.status === 401)
        return fail(
          "Your session expired. Save your draft and reconnect Gmail, or use local rules.",
        );
      if (response.status === 403)
        return fail(
          "This request doesn’t match your Gmail session. Check the connected account or use local rules.",
        );
      if (response.status === 429)
        return fail("AI limit reached. Try again later or use local rules.");
      if (!response.ok) throw Error();
      const { text } = await response.json();
      if (typeof text !== "string" || !text.trim()) throw Error();
      if (controller.signal.aborted) return;
      const suggestion = suggestionText(job, context, text);
      if (!suggestion)
        return fail(
          "The AI repeated your draft. Try a specific change, like “make it warmer and more concise”, then send again.",
        );
      job.done({
        source: "Cloudflare Workers AI · Review before use",
        text: suggestion,
      });
      close();
    } catch {
      if (!controller.signal.aborted)
        fail("No AI result. Try again or use local rules.");
    } finally {
      pending.current = null;
      setBusy(false);
    }
  }
  return { busy, error, generate };
}
