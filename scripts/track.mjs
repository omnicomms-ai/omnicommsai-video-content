/*
 * track — follows a person through a video and writes the camera path.
 *
 * What: samples the video as small frames, finds the face in each (with
 *       detect-faces.swift, the Mac's own face detection), smooths the
 *       positions so the camera does not jitter, keeps only the points where
 *       the path really bends, and writes them as keyframes for reframe.mjs.
 * Why:  cutting a tall clip out of wide footage only works if the window
 *       stays on the subject. Marking that by hand is slow and comes out
 *       jerky. Detecting on small frames is fast, and a smoothed path with
 *       few keyframes and eased moves between them looks like an operator
 *       following the person, not a machine chasing them.
 *
 * Usage: node track.mjs <in.mp4> <keyframes.json> [--fps 5] [--headroom 0.42] [--deadzone 0.04]
 *
 *   --fps       how many frames a second are looked at (5 is plenty for a person talking)
 *   --headroom  where the face sits down the window, as a share of its height
 *               (0.42 puts the eyes near the upper third line)
 *   --deadzone  how far the face may wander, as a share of the frame's width,
 *               before the camera follows. Stops the window twitching with
 *               every nod.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i < 0 ? fallback : Number(args[i + 1]); };
const [input, outFile] = args.filter((a, i) => !a.startsWith("--") && !String(args[i - 1]).startsWith("--"));
if (!input || !outFile) { console.error("usage: node track.mjs <in> <keyframes.json> [--fps 5] [--headroom 0.42] [--deadzone 0.04]"); process.exit(1); }
const FPS = opt("--fps", 5), HEADROOM = opt("--headroom", 0.42), DEADZONE = opt("--deadzone", 0.04);

// 1. Small frames: 480 wide is enough to find a face, and thirty times less work than full size.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "track-"));
spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-i", input, "-vf", `fps=${FPS},scale=480:-2`, "-q:v", "4", path.join(dir, "f%05d.jpg")], { stdio: "inherit" });

// 2. Where the face is in each.
const here = path.dirname(fileURLToPath(import.meta.url));
const found = spawnSync("swift", [path.join(here, "detect-faces.swift"), dir], { encoding: "utf8", maxBuffer: 1 << 26 });
if (found.status !== 0) { console.error(found.stderr.slice(0, 600)); process.exit(1); }
let samples = found.stdout.trim().split("\n").map((line, i) => { const [, x, y, h] = line.split(" "); return x === "none" || x === undefined ? { t: i / FPS, miss: true } : { t: i / FPS, x: +x, y: +y, h: +h }; });
fs.rmSync(dir, { recursive: true, force: true });
const hits = samples.filter((s) => !s.miss);
if (!hits.length) { console.error("no face found in any frame"); process.exit(1); }

// 3. A frame with no face takes the position of the nearest frame that had one.
samples = samples.map((s, i) => { if (!s.miss) return s; let d = 1; while (d < samples.length) { const a = samples[i - d], b = samples[i + d]; if (a && !a.miss) return { ...a, t: s.t }; if (b && !b.miss) return { ...b, t: s.t }; d++; } return s; });

// 4. Smooth: each position becomes the average of about a second round it.
const win = Math.max(1, Math.round(FPS * 0.5));
const smooth = samples.map((s, i) => { let x = 0, y = 0, n = 0; for (let j = i - win; j <= i + win; j++) { const q = samples[j]; if (q) { x += q.x; y += q.y; n++; } } return { t: s.t, x: x / n, y: y / n }; });

// 5. The camera holds until the face has left the dead zone, then moves to it.
const path2 = []; let cam = { x: smooth[0].x, y: smooth[0].y };
for (const s of smooth) { if (Math.abs(s.x - cam.x) > DEADZONE || Math.abs(s.y - cam.y) > DEADZONE * 1.5) cam = { x: s.x, y: s.y }; path2.push({ t: s.t, x: cam.x, y: cam.y }); }

// 6. Keyframes only where the camera position changes: a hold, then a glide of half a second into the new place.
const keys = [{ t: 0, cx: path2[0].x, cy: path2[0].y + (0.5 - HEADROOM) * 1, zoom: 1 }];
for (let i = 1; i < path2.length; i++) {
  const a = path2[i - 1], b = path2[i];
  if (a.x === b.x && a.y === b.y) continue;
  const start = Math.max(keys[keys.length - 1].t + 0.05, b.t - 0.5);
  keys.push({ t: +start.toFixed(2), cx: a.x, cy: a.y + (0.5 - HEADROOM), zoom: 1, ease: "linear" });
  keys.push({ t: +(start + 0.6).toFixed(2), cx: b.x, cy: b.y + (0.5 - HEADROOM), zoom: 1, ease: "glide" });
}
for (const k of keys) { k.cx = +k.cx.toFixed(4); k.cy = +k.cy.toFixed(4); }
fs.writeFileSync(outFile, JSON.stringify(keys, null, 2) + "\n");
const xs = hits.map((s) => s.x);
console.log(`${samples.length} frames looked at, face found in ${hits.length}; face ranged across ${(Math.min(...xs) * 100).toFixed(0)}% to ${(Math.max(...xs) * 100).toFixed(0)}% of the width; ${keys.length} keyframes written to ${outFile}`);
