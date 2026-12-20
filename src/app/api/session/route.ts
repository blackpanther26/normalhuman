import { OAuth2Client } from "google-auth-library";
import { z } from "zod";
import { gmailScope } from "../../../lib/gmail/google-client";
import { headers, read, reject, requestOrigin } from "../request";
import { createLimits } from "../limits";
import { googleConfig, issueSession } from "./proof";

export const runtime = "nodejs";
const limits = createLimits();
const body = z.object({ code: z.string().trim().min(1).max(4096) }).strict();

export async function POST(req: Request) {
  const origin = requestOrigin(req);
  if (!origin || req.headers.get("x-requested-with") !== "XmlHttpRequest")
    return reject(403);
  const config = googleConfig();
  if (!config) return reject(503);
  const request = body.safeParse(await read(req, 8192).catch(() => null));
  if (!request.success) return reject(400);
  if (!limits.verify()) return reject(429);
  // GIS popup codes use the calling page's origin as the redirect URI.
  const google = new OAuth2Client(config.clientId, config.secret);
  try {
    const { tokens } = await google.getToken({
      code: request.data.code,
      redirect_uri: origin,
    });
    if (
      !tokens.access_token ||
      !tokens.expiry_date ||
      !tokens.id_token ||
      !tokens.scope?.split(" ").includes(gmailScope)
    )
      return reject(403);
    const ticket = await google.verifyIdToken({
      idToken: tokens.id_token,
      audience: config.clientId,
    });
    const user = ticket.getPayload();
    if (
      !user?.sub ||
      !user.email ||
      user.email_verified !== true ||
      (user.azp && user.azp !== config.clientId)
    )
      return reject(403);
    const email = user.email.toLowerCase();
    const session = await issueSession(
      config,
      origin,
      user.sub,
      email,
      Math.min(tokens.expiry_date, user.exp * 1000),
    );
    // Never return Google's ID or refresh token, or persist credentials on the server.
    return Response.json(
      { token: tokens.access_token, email, ...session },
      { headers },
    );
  } catch {
    return reject(401);
  }
}
