export const tasks = ["summary", "ask", "draft", "reply", "complete"] as const;
export type Task = (typeof tasks)[number];
export const maxContext = 4000;
export const maxPrompt = 600;

export function hasGenerationInput(
  task: Task,
  prompt: string,
  context: string,
) {
  const hasPrompt = Boolean(prompt.trim());
  const hasContext = Boolean(context.trim());
  if (task === "ask") return hasPrompt && hasContext;
  if (task === "summary") return hasContext && !hasPrompt;
  return hasPrompt || hasContext;
}
