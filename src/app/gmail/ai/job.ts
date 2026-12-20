import type { Task } from "@/lib/generation";
import type { Result } from "@/lib/assist";

export type Job = {
  task: Task;
  prompt: string;
  context: string;
  // For comparison in the browser only. Only the approved excerpts are sent.
  draft?: string;
  fallback: string;
  done: (result: Result) => void;
};
export type RequestAI = (job: Job) => void;
