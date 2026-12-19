// Boost X entry (tent-latch): validate POSTS.json, then write a canonical
// copy to the output dir and read it back to prove the bytes landed.
// Node 22 standard library only; no network access.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const botDir = process.env.MAKEFUN_BOT_DIR ?? here;
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? join(here, "out");

const raw = readFileSync(join(botDir, "POSTS.json"), "utf8");
const data = JSON.parse(raw) as { posts?: unknown };
if (!Array.isArray(data.posts)) throw new Error("POSTS.json must hold a posts array");
if (data.posts.length < 1 || data.posts.length > 4) {
  throw new Error("posts must list between 1 and 4 addresses");
}

const pattern = /^https:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/status\/(\d+)\/?$/;
const seen = new Set<string>();
const canonical: string[] = [];
let handle: string | null = null;
for (const item of data.posts) {
  if (typeof item !== "string") throw new Error("each post must be a string address");
  const match = pattern.exec(item.trim());
  if (!match) throw new Error(`not an X status address: ${item}`);
  const [, author, id] = match;
  if (author.toLowerCase() === "makefunai") throw new Error("posts must not be make.fun's own");
  if (handle === null) handle = author.toLowerCase();
  if (author.toLowerCase() !== handle) throw new Error("all posts must share one X account");
  if (seen.has(id)) throw new Error(`duplicate post id: ${id}`);
  seen.add(id);
  canonical.push(`https://x.com/${author}/status/${id}`);
}

mkdirSync(outDir, { recursive: true });
const payload = JSON.stringify({ posts: canonical }, null, 2) + "\n";
writeFileSync(join(outDir, "POSTS.json"), payload);
const readBack = readFileSync(join(outDir, "POSTS.json"), "utf8");
if (readBack !== payload) throw new Error("read-back mismatch");
console.log(`validated ${canonical.length} post(s) from @${handle}`);
