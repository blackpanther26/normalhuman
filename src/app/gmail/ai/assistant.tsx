import { useState } from "react";
import { Review } from "./review";
import type { Job, RequestAI } from "./job";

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
    if (!enabled)
      return next.done({
        source: "Local rules · Cloudflare AI is not configured",
        text: next.fallback,
      });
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
