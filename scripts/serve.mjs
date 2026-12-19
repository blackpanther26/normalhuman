import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
const root = resolve(".vercel/output/static");
const { headers } = JSON.parse(
  await readFile(".vercel/output/config.json", "utf8"),
).routes[0];
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
};
createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(
      new URL(req.url, "http://localhost").pathname,
    );
    if (path === "/mail") {
      res.writeHead(308, { location: "/mail/" }).end();
      return;
    }
    const file = resolve(
      root,
      "." + path + (path.endsWith("/") ? "index.html" : ""),
    );
    if (!file.startsWith(root + sep)) throw Error();
    const bytes = await readFile(file);
    res
      .writeHead(200, {
        ...headers,
        "Content-Type": mime[extname(file)] ?? "application/octet-stream",
      })
      .end(bytes);
  } catch {
    res.writeHead(404).end("Not found");
  }
}).listen(Number(process.env.PORT || 3000), "127.0.0.1");
