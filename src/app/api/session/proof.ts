import { hkdfSync } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { googleClientId } from "../../../lib/gmail/google-client";

const issuer = "normalhuman/gmail";
const lifetime = 3600;
export function googleConfig() {
  const clientId = googleClientId();
  const secret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  return clientId && secret ? { clientId, secret } : null;
}
type Config = NonNullable<ReturnType<typeof googleConfig>>;

// Domain-separate the signing key from the web client's OAuth credential.
function key({ secret, clientId }: Config) {
  return new Uint8Array(
    hkdfSync("sha256", secret, clientId, "normalhuman/ai-session/v1", 32),
  );
}

export async function issueSession(
  config: Config,
  origin: string,
  sub: string,
  email: string,
  expires: number,
) {
  const now = Math.floor(Date.now() / 1000);
  const exp = Math.min(Math.floor(expires / 1000), now + lifetime);
  if (!Number.isFinite(exp) || exp <= now + 15) throw Error("Expired grant");
  const proof = await new SignJWT({ email })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer(issuer)
    .setAudience(origin)
    .setSubject(sub)
    .setIssuedAt(now)
    .setExpirationTime(exp)
    .sign(key(config));
  return { proof, until: exp * 1000 };
}

export async function verifySession(
  config: Config,
  origin: string,
  proof: string,
) {
  const { payload } = await jwtVerify(proof, key(config), {
    algorithms: ["HS256"],
    issuer,
    audience: origin,
    typ: "JWT",
    requiredClaims: ["sub", "email", "exp", "iat"],
    maxTokenAge: lifetime,
  });
  if (!payload.sub || typeof payload.email !== "string" || !payload.email)
    throw Error("Invalid session");
  return { sub: payload.sub, email: payload.email };
}
