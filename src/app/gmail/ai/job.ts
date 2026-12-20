import type { Task } from "@/lib/generation";
import type { Result } from "@/lib/assist";

export type Job = {
  task: Task;
  prompt: string;
  context: string;
  // Local echo check only. Exclude from the API payload.
  draft?: string;
  fallback: string;
  done: (result: Result) => void;
};
export type RequestAI = (job: Job) => void;
