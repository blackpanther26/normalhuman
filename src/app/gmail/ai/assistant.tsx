import { useState } from "react";
import { Review } from "./review";
import type { Job, RequestAI } from "./job";

export function useAssistant(
  email: string,
  proof: string | undefined,
  locked: boolean,
) {
  const [job, setJob] = useState<Job>();
  if (locked && job) setJob(undefined);
  const request: RequestAI = (next) => {
    if (locked) return;
    if (!proof)
      return next.done({
        source: "Local rules · Cloud AI is not configured",
        text: next.fallback,
      });
    setJob(next);
  };
  const review = job && !locked && proof && (
    <Review
      job={job}
      email={email}
      credential={proof}
      close={() => setJob(undefined)}
    />
  );
  return { request, review };
}
