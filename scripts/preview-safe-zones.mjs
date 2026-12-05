/*
 * preview-safe-zones — shows a vertical still the way it will look inside an app.
 *
 * What: takes one 9:16 still of a clip (with its captions, logo and tile
 *       already on it) and lays over it, for the chosen platform: a faint
 *       hatch on every part of the frame the app covers, a line along each
 *       edge of the safe area, and a picture of the app's own controls.
 * Why:  "is this caption clear of the buttons?" is not a question to answer
 *       from numbers. The owner should SEE their clip under the app's
 *       controls before anything is rendered, and see how much room is left
 *       to move things. One still like this settles what a paragraph of
 *       measurements cannot.
 *
 * The zone sizes come from platforms.json, beside this folder. The picture
 * of the app's controls is another project's file (Remotion's safe-zone
 * overlay). It is fetched the first time it is needed and kept in the cache
 * folder (OCAI_SKILL_CACHE, else a temporary folder); it is not part of this
 * skill. With --no-interface, or when it cannot be fetched, the hatch and
 * the edge lines are drawn alone.
 *
 * Usage:
 *   node preview-safe-zones.mjs <still.png|jpg> <out.png> --platform instagram|tiktok|instagram-boosted|everywhere
 *        [--no-interface] [--no-hatch]
 *   node preview-safe-zones.mjs --measure <interface.png>
 *        prints what an interface picture covers, to check or update platforms.json
 *
 * Needs ffmpeg and Node 18 or newer. Nothing else.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA = JSON.parse(fs.readFileSync(path.join(HERE, "..", "platforms.json"), "utf8"));
const { width: W, height: H } = DATA.frame;
const args = process.argv.slice(2);
const val = (name) => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1]; };
const ff = (a, opts = {}) => spawnSync("ffmpeg", ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", ...a], opts);

/* ---- --measure: read what an interface picture covers from its transparency ---- */
if (val("--measure")) {
  // format=rgba first: without it ffmpeg cannot decide what the transparency filter is being given.
  const raw = ff(["-i", val("--measure"), "-vf", `scale=${W}:${H},format=rgba,alphaextract`, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "gray", "-"], { maxBuffer: 1 << 26 }).stdout;
  if (raw.length < W * H) { console.error("could not read that picture's transparency (is it a PNG with a transparent background?)"); process.exit(1); }
  const on = (x, y) => raw[y * W + x] > 40;
  const row = (y, x0 = 0, x1 = W) => { let n = 0; for (let x = x0; x < x1; x++) if (on(x, y)) n++; return n; };
  const col = (x, y0, y1) => { let n = 0; for (let y = y0; y < y1; y++) if (on(x, y)) n++; return n; };
  // Top: the last row in the upper third with anything in it.
  let top = 0; for (let y = 0; y < H / 3; y++) if (row(y) > 3) top = y + 1;
  // Bottom: coming down the left two thirds of the lower half, the first row with anything (the account name and caption).
  let bottomAt = H; for (let y = H / 2; y < H; y++) if (row(y, 0, (W * 2) / 3) > 3) { bottomAt = y; break; }
  // The button rail: the leftmost column on the right half with anything, between those two blocks; and where it starts.
  let railAt = W; for (let x = W / 2; x < W; x++) if (col(x, top + 20, bottomAt - 20) > 3) { railAt = x; break; }
  let railFrom = H; for (let y = top + 20; y < bottomAt; y++) if (row(y, railAt, W) > 3) { railFrom = y; break; }
  console.log(JSON.stringify({ covered: { top, bottom: H - bottomAt, railWidth: W - railAt, railFrom } }));
  process.exit(0);
}

const [input, output] = args.filter((a, i) => !a.startsWith("--") && !["--platform", "--measure", "--color"].includes(args[i - 1]));
const key = val("--platform") ?? "everywhere", p = DATA.platforms[key];
if (!input || !output || !p) { console.error(`usage: node preview-safe-zones.mjs <still> <out.png> --platform ${Object.keys(DATA.platforms).join("|")} [--no-interface] [--no-hatch]`); process.exit(1); }
const c = p.covered, bottomAt = H - c.bottom, railAt = W - c.railWidth;

/* ---- the app's controls, fetched once and kept ---- */
let face = null;
if (p.overlay && !args.includes("--no-interface") && !/^https?:/.test(p.overlay)) {
  // A picture that ships with this skill: our own drawing of an app's controls, for apps with no measured capture yet.
  face = path.join(HERE, "..", p.overlay);
  if (!fs.existsSync(face)) face = null;
} else if (p.overlay && !args.includes("--no-interface")) {
  const dir = path.join(process.env.OCAI_SKILL_CACHE ?? path.join(os.tmpdir(), "ocai-skill-cache"), "overlays");
  face = path.join(dir, `${key}.png`);
  if (!fs.existsSync(face)) {
    try { const r = await fetch(p.overlay); if (!r.ok) throw new Error(`HTTP ${r.status}`); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(face, Buffer.from(await r.arrayBuffer())); }
    catch (e) { console.error(`could not fetch the ${p.name} controls (${e.message}); drawing the zones alone`); face = null; }
  }
}

/* ---- the layers ----
   1. the still, fitted to the frame
   2. a faint diagonal hatch wherever the app covers the picture
   3. a line along each edge of the safe area
   4. the app's controls on top */
const covered = `gt(lte(Y,${c.top})+gte(Y,${bottomAt})+gte(X,${railAt})*gte(Y,${c.railFrom}),0)`;
/* The hatch color. Hot pink by default: it is almost never in footage, in skin
   or in an app's own controls, so the covered area stands out on a dark
   office and on a white screen recording alike. White stripes, the first
   version, vanished on anything light. --color takes any six-digit color. */
const hex = (val("--color") ?? "ff2d95").replace("#", "");
const [R, G, B] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
// Bold stripes on a light wash of the same color: plain to see, and what is under it can still be read.
const hatch = `color=c=black@0:s=${W}x${H},format=rgba,geq=r=${R}:g=${G}:b=${B}:a='if(${covered},if(lt(mod(X+Y,28),5),225,46),0)'`;
const line = `color=0x${hex}@1:t=fill`;
const edges = [
  `drawbox=x=0:y=${c.top}:w=${railAt}:h=3:${line}`,
  `drawbox=x=0:y=${bottomAt - 3}:w=${W}:h=3:${line}`,
  `drawbox=x=${railAt - 3}:y=${c.railFrom}:w=3:h=${bottomAt - c.railFrom}:${line}`,
  `drawbox=x=${railAt - 3}:y=${c.railFrom}:w=${c.railWidth + 3}:h=3:${line}`,
  // The top edge carries on across the rail's column when the rail starts lower down.
  ...(c.railFrom > c.top ? [`drawbox=x=${railAt}:y=${c.top}:w=${c.railWidth}:h=3:${line}`] : []),
].join(",");
const useHatch = !args.includes("--no-hatch");
const inputs = ["-i", input, ...(useHatch ? ["-f", "lavfi", "-i", hatch] : []), ...(face ? ["-i", face] : [])];
let graph = `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},format=rgba[base]`, last = "base", n = 1;
if (useHatch) { graph += `;[${last}][${n}:v]overlay=format=auto[h];[h]${edges}[e]`; last = "e"; n++; }
if (face) { graph += `;[${n}:v]scale=${W}:${H}[ui];[${last}][ui]overlay=format=auto[out]`; last = "out"; }
const run = ff([...inputs, "-filter_complex", graph, "-map", `[${last}]`, "-frames:v", "1", output], { stdio: "inherit" });
if (run.status !== 0) process.exit(run.status ?? 1);

console.log(`${output}: ${p.name}${p.measured ? "" : " (NOT measured: a best guess or published guidance. Tell the owner.)"}; covers top ${c.top}, bottom ${c.bottom}, a ${c.railWidth} px button column from ${c.railFrom} down${face ? "" : "; no interface picture"}`);
console.log(`  room to move: captions may end as low as ${p.captionFloor} (${((p.captionFloor / H) * 100).toFixed(0)}% of the way down); the logo's top may go as high as ${p.logoCeiling}`);
