import { googleClientId } from "../../../lib/gmail/google-client";
import { OAuth2Client } from "google-auth-library";
import { z } from "zod";
import { tasks, maxContext, maxPrompt } from "../../../lib/generation";
import { cloudflare, generate } from "./config";

export const runtime = "nodejs";
const google = new OAuth2Client();
const windows = new Map<string, number[]>();
function allow(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const recent = (windows.get(key) || []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) return false;
  windows.set(key, [...recent, now]);
  return true;
}
const headers = { "Cache-Control": "private, no-store" };
const reject = (status: number) => new Response(null, { status, headers });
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
    Boolean(
      (prompt || context) &&
      (task !== "ask" || (prompt && context)) &&
      (task !== "summary" || (context && !prompt)),
    ),
  );
const limit = 32768;
async function read(req: Request) {
  const reader = req.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let data = "",
    size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    data += decoder.decode(value, { stream: true });
  }
  return JSON.parse(data + decoder.decode());
}

export async function POST(req: Request) {
  const service = cloudflare();
  const audience = googleClientId();
  if (!service || !audience) return reject(503);
  // Next may construct req.url with the bind address instead of the browser host.
  const url = new URL(req.url);
  const host = req.headers.get("host") || url.host;
  if (
    req.headers.get("origin") !== url.protocol + "//" + host ||
    req.headers.get("content-type")?.split(";")[0]?.trim() !==
      "application/json"
  )
    return reject(403);
  if (Number(req.headers.get("content-length")) > limit) return reject(413);
  const idToken = req.headers
    .get("authorization")
    ?.match(/^Bearer (\S+)$/)?.[1];
  if (!idToken || idToken.length > 4096) return reject(401);
  if (!allow("verification", 60, 60000)) return reject(429);
  const ticket = await google
    .verifyIdToken({ idToken, audience })
    .catch(() => null);
  const user = ticket?.getPayload();
  if (!user) return reject(401);
  const email = user.email?.toLowerCase();
  if (
    !user.sub ||
    user.email_verified !== true ||
    !email ||
    !service.allowed.includes(email)
  )
    return reject(403);
  const input = schema.safeParse(await read(req).catch(() => null));
  if (!input.success) return reject(400);
  const { task, account, prompt, context } = input.data;
  if (account.toLowerCase() !== email) return reject(403);
  if (!allow("user:" + user.sub, 4, 60000) || !allow("daily", 40, 86400000))
    return reject(429);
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
