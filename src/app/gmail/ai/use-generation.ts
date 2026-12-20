import { useEffect, useRef, useState } from "react";
import type { Job } from "./job";
type GenerationOptions = {
  job: Job;
  email: string;
  credential: string;
  signIn: (token: string) => void;
  close: () => void;
  prompt: string;
  context: string;
};
export function useGeneration({
  job,
  email,
  credential,
  signIn,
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
  return { busy, error, generate };
}
