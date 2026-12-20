import { connection } from "next/server";
import Connect from "../gmail/connect";
import { cloudflare } from "../api/write/config";
export default async function Home() {
  await connection();
  return (
    <Connect
      clientId={
        process.env.GOOGLE_CLIENT_ID ||
        process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
        ""
      }
      aiEnabled={!!cloudflare()}
    />
  );
}
