// Package only the tested static export. Preserve CLI project settings outside output.
import { cp, readFile, writeFile, mkdir, rm, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
const base = ".vercel/output";
const hashes = new Set();
await readFile("out/index.html");
await readFile("out/mail/index.html");
for (const file of await readdir("out", { recursive: true })) {
  if (!file.endsWith(".html")) continue;
  const html = await readFile("out/" + file, "utf8");
  for (const [, script] of html.matchAll(
    /<script\b[^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    if (script)
      hashes.add(
        "'sha256-" + createHash("sha256").update(script).digest("base64") + "'",
      );
  }
}
const headers = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": [
    "default-src 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'none'",
    "base-uri 'none'",
    "script-src 'self' " + [...hashes].join(" "),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
  ].join("; "),
};
await rm(base, { recursive: true, force: true });
await mkdir(base, { recursive: true });
await cp("out", base + "/static", { recursive: true });
await writeFile(
  base + "/config.json",
  JSON.stringify(
    {
      version: 3,
      routes: [
        { src: "/(.*)", headers, continue: true },
        { src: "^/$", dest: "/index.html" },
        { src: "^/mail/?$", dest: "/mail/index.html" },
        { handle: "filesystem" },
        { src: "/(.*)", status: 404, dest: "/404.html" },
      ],
    },
    null,
    2,
  ),
);
