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
 *        [--style hatch|blur|plain] [--color ffa62b] [--no-interface]
 *
 *   --style  how the covered area is shown:
 *            hatch  (default) orange stripes and an outline. For checking a layout.
 *            blur   the picture behind the app's controls blurred and darkened,
 *                   like a page dimmed behind a dialog, with a thin edge line. For showing how it feels.
 *            plain  the app's controls alone.
 *   --color  the hatch color, six digits. 8a8f98 is a quiet medium gray.
 *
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

const [input, output] = args.filter((a, i) => !a.startsWith("--") && !["--platform", "--measure", "--color", "--style"].includes(args[i - 1]));
const key = val("--platform") ?? "everywhere", p = DATA.platforms[key];
if (!input || !output || !p) { console.error(`usage: node preview-safe-zones.mjs <still> <out.png> --platform ${Object.keys(DATA.platforms).join("|")} [--no-interface] [--no-hatch]`); process.exit(1); }
const c = p.covered, bottomAt = H - c.bottom, railAt = W - c.railWidth;

/* ---- the app's controls, fetched once and kept ---- */
/* Two kinds of picture of an app's controls:
     - a capture of the real app, fetched from another project (Remotion) the first time and kept in the cache;
     - OUR OWN DRAWING, shipped in overlays/: plain shapes at the measured positions.
   The capture is used when it can be had. The drawing is used with --drawn, when the capture cannot be
   fetched (no network), and for apps that have no capture. Use --drawn for anything that will be PUBLISHED
   (a blog post, a deck): the drawing is ours to publish, the capture is not. */
let face = null;
const local = (file) => { const f = path.join(HERE, "..", file); return fs.existsSync(f) ? f : null; };
if (!args.includes("--no-interface")) {
  const remote = /^https?:/.test(p.overlay ?? "") ? p.overlay : null;
  const drawn = p.drawn ?? (remote ? null : p.overlay);
  if (remote && !args.includes("--drawn")) {
    const dir = path.join(process.env.OCAI_SKILL_CACHE ?? path.join(os.tmpdir(), "ocai-skill-cache"), "overlays");
    face = path.join(dir, `${key}.png`);
    if (!fs.existsSync(face)) {
      try { const r = await fetch(remote); if (!r.ok) throw new Error(`HTTP ${r.status}`); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(face, Buffer.from(await r.arrayBuffer())); }
      catch (e) { console.error(`could not fetch the ${p.name} controls (${e.message}); using our own drawing of them`); face = null; }
    }
  }
  if (!face && drawn) face = local(drawn);
}

/* ---- the layers ----
   1. the still, fitted to the frame
   2. a faint diagonal hatch wherever the app covers the picture
   3. a line along each edge of the safe area
   4. the app's controls on top */
const covered = `gt(lte(Y,${c.top})+gte(Y,${bottomAt})+gte(X,${railAt})*gte(Y,${c.railFrom}),0)`;
/* The hatch color. Orange (ffa62b) by default: it shows on a dark office and
   on a white screen recording alike, and sits well with most brands. White
   stripes, the first version, vanished on anything light; hot pink stood out
   most and was disliked. --color takes any six-digit color: a medium gray
   (8a8f98) is the quietest. */
const hex = (val("--color") ?? "ffa62b").replace("#", "");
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
/* How the covered area is shown. Three styles, the owner's choice:
     hatch  (default) diagonal stripes and an outline: the zones are unmistakable. For checking a layout.
     blur   the picture behind the app's controls is blurred and darkened, the way a full-screen
            dialog dims the page behind it, with a thin line along the safe area's edge. For showing the owner how the clip will FEEL in the app.
     plain  the app's controls alone, as a viewer sees them. */
const style = args.includes("--no-hatch") ? "plain" : (val("--style") ?? "hatch");
if (!["hatch", "blur", "plain"].includes(style)) { console.error("--style is hatch, blur or plain"); process.exit(1); }
// For "blur": white where the app covers the frame, black elsewhere. It decides which part of the blurred copy is kept.
const mask = `color=c=black:s=${W}x${H},format=gray,geq=lum='if(${covered},255,0)'`;
const second = style === "hatch" ? hatch : style === "blur" ? mask : null;
const inputs = ["-i", input, ...(second ? ["-f", "lavfi", "-i", second] : []), ...(face ? ["-i", face] : [])];
let graph = `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},format=rgba[base]`, last = "base", n = 1;
if (style === "hatch") { graph += `;[${last}][${n}:v]overlay=format=auto[h];[h]${edges}[e]`; last = "e"; n++; }
if (style === "blur") {
  // A soft blur and a 35% darkening, the same recipe as a dimmed page behind a dialog, kept only where the mask is white.
  graph += `;[base]split[keep][copy];[copy]gblur=sigma=20,colorchannelmixer=rr=0.65:gg=0.65:bb=0.65[dim];[dim][${n}:v]alphamerge[zone];[keep][zone]overlay=format=auto[z];[z]${edges}[e]`;
  last = "e"; n++;
}
if (face) { graph += `;[${n}:v]scale=${W}:${H}[ui];[${last}][ui]overlay=format=auto[out]`; last = "out"; }
const run = ff([...inputs, "-filter_complex", graph, "-map", `[${last}]`, "-frames:v", "1", output], { stdio: "inherit" });
if (run.status !== 0) process.exit(run.status ?? 1);

console.log(`${output}: ${p.name}${p.measured ? "" : " (NOT measured: a best guess or published guidance. Tell the owner.)"}; covers top ${c.top}, bottom ${c.bottom}, a ${c.railWidth} px button column from ${c.railFrom} down${face ? "" : "; no interface picture"}`);
console.log(`  room to move: captions may end as low as ${p.captionFloor} (${((p.captionFloor / H) * 100).toFixed(0)}% of the way down); the logo's top may go as high as ${p.logoCeiling}`);
