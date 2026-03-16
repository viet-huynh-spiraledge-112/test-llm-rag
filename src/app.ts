import express, { NextFunction, Request, Response } from "express";
import fs from "node:fs";

import { config } from "./config";
import { crawlRouter } from "./routes/crawl";

fs.mkdirSync(config.exportDir, { recursive: true });

const app = express();

app.use(express.json());
app.use((req, _res, next) => {
  console.info("Incoming request", {
    method: req.method,
    path: req.path,
  });
  next();
});

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/exports", express.static(config.exportDir));
app.use(crawlRouter);

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = error instanceof Error ? error.message : "Unknown server error.";
  console.error("Request failed", { message, error });
  res.status(500).json({ error: message });
});

app.listen(config.port, () => {
  console.info(`Cloudflare crawl demo listening on port ${config.port}`);
});
