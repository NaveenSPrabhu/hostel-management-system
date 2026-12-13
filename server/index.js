import "dotenv/config";
import express from "express";
import path from "node:path";
import { createApp } from "./app.js";

const { app, demo } = await createApp();
if (process.argv.includes("--dev")) {
  const { createServer } = await import("vite");
  const vite = await createServer({ server: { middlewareMode: true } });
  app.use(vite.middlewares);
} else {
  app.use(express.static("dist"));
  app.get("/{*path}", (req, res) =>
    res.sendFile(path.resolve("dist/index.html")),
  );
}
const port = Number(process.env.PORT || 5173);
app.listen(port, "127.0.0.1", () =>
  console.log(
    "HMS at http://127.0.0.1:" +
      port +
      (demo ? " (local demo with sample accounts)" : ""),
  ),
);
