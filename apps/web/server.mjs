import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const port = 3000;
const htmlPath = path.join(import.meta.dirname, "index.html");

http
  .createServer((_req, res) => {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    fs.createReadStream(htmlPath).pipe(res);
  })
  .listen(port, "0.0.0.0", () => {
    console.log(`AI Ops Dashboard running at http://localhost:${port}`);
  });
