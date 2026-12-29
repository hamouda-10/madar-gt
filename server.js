import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number(process.env.PORT) || 3000;
const host = "0.0.0.0";

const PUBLIC_FILES = new Set([
  "index.html",
  "base.css",
  "motion.css",
  "showroom.css",
  "cars.js",
  "app.js",
  "tunnel.js",
  "motion.js",
  "showroom.js",
]);

app.disable("x-powered-by");

app.use(
  "/assets",
  express.static(path.join(__dirname, "assets"), {
    dotfiles: "ignore",
  }),
);

app.use(
  "/src/assets/images",
  express.static(path.join(__dirname, "src", "assets", "images"), {
    dotfiles: "ignore",
  }),
);

app.use(
  "/licenses",
  express.static(path.join(__dirname, "licenses"), {
    dotfiles: "ignore",
  }),
);

app.get("/", (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.use((req, res, next) => {
  if (req.method !== "GET" && req.method !== "HEAD") return next();
  const rel = req.path.replace(/^\/+/, "");
  if (PUBLIC_FILES.has(rel)) {
    return res.sendFile(path.join(__dirname, rel));
  }
  if (path.extname(req.path)) {
    return res.status(404).end();
  }
  return res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(port, host, () => {
  console.log(`Madar GT listening on http://${host}:${port}`);
});
