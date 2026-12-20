import { googleConfig } from "../api/session/proof";
import { googleClientId } from "@/lib/gmail/google-client";
import { connection } from "next/server";
import Connect from "../gmail/connect";
import { cloudflare } from "../api/write/config";
export default async function Home() {
  await connection();
  return (
    <Connect
      clientId={googleClientId()}
      flow={cloudflare() && googleConfig() ? "code" : "token"}
    />
  );
}
