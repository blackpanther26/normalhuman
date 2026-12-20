export const tasks = ["summary", "ask", "draft", "reply", "complete"] as const;
export type Task = (typeof tasks)[number];
export const maxContext = 4000;
export const maxPrompt = 600;
