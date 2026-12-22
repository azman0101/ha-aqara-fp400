// Serve only the replay UI and the shipped module. The browser never uploads a trace.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";

const card = readFileSync(new URL("../custom_components/aqara_fp400/www/aqara-fp400-zone-card.js", import.meta.url));
const page = readFileSync(new URL("./walk-replay.html", import.meta.url));
const server = createServer((req, res) => {
  const script = req.url === "/card.js";
  if (req.method !== "GET" || (!script && req.url !== "/")) return res.writeHead(404).end();
  res.writeHead(200, {
    "Content-Type": (script ? "text/javascript" : "text/html") + "; charset=utf-8",
    "Content-Security-Policy": "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'none'",
    "Cache-Control": "no-store",
  });
  res.end(script ? card : page);
});
server.listen(0, "127.0.0.1", () => console.log("http://127.0.0.1:" + server.address().port));
