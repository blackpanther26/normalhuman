import { googleConfig, verifySession } from "../session/proof";
import { createLimits } from "../limits";
import { headers, read, reject, requestOrigin } from "../request";
import { z } from "zod";
import {
  hasGenerationInput,
  tasks,
  maxContext,
  maxPrompt,
} from "../../../lib/generation";
import { cloudflare, generate } from "./config";

export const runtime = "nodejs";
const limits = createLimits();
const schema = z
  .object({
    task: z.enum(tasks),
    account: z.string().trim().min(1).max(320),
    prompt: z.string().max(maxPrompt).trim(),
    context: z.string().max(maxContext).trim(),
    consent: z.literal(true),
  })
  .strict()
  .refine(({ task, prompt, context }) =>
    hasGenerationInput(task, prompt, context),
  );
const limit = 32768;
export async function POST(req: Request) {
  const service = cloudflare();
  const config = googleConfig();
  if (!service || !config) return reject(503);
  const origin = requestOrigin(req);
  if (!origin) return reject(403);
  if (Number(req.headers.get("content-length")) > limit) return reject(413);
  const proof = req.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (!proof || proof.length > 4096) return reject(401);
  if (!limits.verify()) return reject(429);
  const user = await verifySession(config, origin, proof).catch(() => null);
  if (!user) return reject(401);
  const { email } = user;
  const input = schema.safeParse(await read(req, limit).catch(() => null));
  if (!input.success) return reject(400);
  const { task, account, prompt, context } = input.data;
  if (account.toLowerCase() !== email) return reject(403);
  if (!limits.generate(user.sub)) return reject(429);
  try {
    const response = await generate(service, task, prompt, context, req.signal);
    if (response.status === 429) return reject(429);
    if (!response.ok) return reject(502);
    const choice = (await response.json()).choices?.[0];
    const text = choice?.message?.content;
    if (
      choice?.finish_reason === "length" ||
      typeof text !== "string" ||
      !text.trim()
    )
      return reject(502);
    return Response.json({ text: text.trim().slice(0, 4000) }, { headers });
  } catch {
    return reject(502);
  }
}
