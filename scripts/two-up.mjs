/*
 * two-up — turns one wide shot of two people into a stacked vertical clip, one person in each half.
 *
 * What: finds both faces in a wide recording, follows each of them with its
 *       own camera path, and writes a 1080 x 1920 clip with the person on the
 *       left on top and the person on the right underneath (layout 2, Stack
 *       A Over B).
 * Why:  a conversation filmed wide has two subjects, and a vertical frame
 *       has room for one across. Cropping to the middle shows the empty
 *       space between them. Giving each person their own half keeps both
 *       faces large, and the dividing line between the halves is where the
 *       captions ride. Each half FOLLOWS its person: people lean in, sit
 *       back and turn to each other, and a window that stays put lets them
 *       drift to its edge.
 *
 * Usage: node two-up.mjs <wide.mp4> <out.mp4> [--fps 5] [--deadzone 0.03] [--headroom 0.44] [--right-on-top] [--report faces.json] [--plan]
 *
 *   --fps           how many frames a second are looked at to find the faces
 *   --deadzone      how far a face may wander, as a share of the frame's width, before its window follows
 *   --headroom      where each face sits down its half, as a share of the half's height
 *   --right-on-top  put the person on the right in the top half
 *   --report        also write where the faces were found and each window's path, for a preview or a check
 *   --plan          find the faces and write the two paths, render nothing
 *
 * It writes the two camera paths beside the output (<out>.top.keys.json and
 * <out>.bottom.keys.json) in reframe.mjs's format, so a path can be changed
 * by hand and one half rendered again.
 *
 * Each window stays on its own person's side of the picture, so neither half
 * ever shows the other person. That means the two people must keep to their
 * own sides: if they swap seats, cut the recording there and run each part.
 *
 * It needs the YuNet face detector (see setup-face-runtime.mjs): the
 * last-resort detector finds only one face.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { detectAllFaces } from "./detect-faces.mjs";
import { cameraPath } from "./camera-path.mjs";

const VALUE_FLAGS = ["--fps", "--report", "--deadzone", "--headroom"];
const args = process.argv.slice(2);
const val = (name) => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1]; };
const [input, output] = args.filter((a, i) => !a.startsWith("--") && !VALUE_FLAGS.includes(args[i - 1]));
if (!input || !output) { console.error("usage: node two-up.mjs <wide.mp4> <out.mp4> [--fps 5] [--deadzone 0.03] [--headroom 0.44] [--right-on-top] [--report faces.json] [--plan]"); process.exit(1); }
const FPS = Number(val("--fps") ?? 5), DEADZONE = Number(val("--deadzone") ?? 0.03), HEADROOM = Number(val("--headroom") ?? 0.44);

const probe = spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", input], { encoding: "utf8" });
const [W, H] = probe.stdout.trim().split(",").map(Number);

const found = await detectAllFaces(input, FPS);
// Per looked-at frame: the two largest faces read left to right, or null when two were not seen.
const pairs = found.frames.map((f) => (f.length >= 2 ? f.slice(0, 2).sort((a, b) => a.x - b.x) : null));
const seen = pairs.filter(Boolean);
if (seen.length < pairs.length * 0.6) {
  console.error(`two faces were found in only ${seen.length} of ${pairs.length} frames (detector: ${found.engine}).${found.engine === "pico" ? " The last-resort detector finds one face at most: install the runtime with setup-face-runtime.mjs." : " Is this a shot of two people, both facing the camera?"}`);
  process.exit(1);
}
// The middle value over the recording, not the average: one frame where someone leans out does not move it.
const middle = (list) => { const s = [...list].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const people = [0, 1].map((i) => ({ x: middle(seen.map((p) => p[i].x)), y: middle(seen.map((p) => p[i].y)), h: middle(seen.map((p) => p[i].h)) }));

/* A window for each person, in the shape of half the vertical frame (1080 x 960).
   - Its SIZE is set once, from the person's usual face size: tall enough that the
     face is about 30% of its height (a head and shoulders). A window that also
     changed size as someone leaned in would pump in and out.
   - Its POSITION follows the face (camera-path.mjs).
   - It never crosses the midpoint between the two people's usual places. */
const HALF = { w: 1080, h: 960 }, shape = HALF.w / HALF.h, mid = (people[0].x + people[1].x) / 2;
// reframe.mjs's zoom 1: the largest window of the half's shape that fits the source.
const base = W / H > shape ? { w: H * shape, h: H } : { w: W, h: W / shape };
const tracks = people.map((p, i) => {
  const from = i === 0 ? 0 : mid, to = i === 0 ? mid : 1;
  let h = Math.min(base.h, p.h * H * 3.3), w = h * shape;
  if (w > (to - from) * W) { w = (to - from) * W; h = w / shape; }
  const half = w / W / 2;
  const keys = cameraPath(pairs.map((pair) => pair && pair[i]), { fps: FPS, headroom: HEADROOM, deadzone: DEADZONE, zoom: +(base.h / h).toFixed(4), windowHeight: h / H, clampX: [from + half, to - half] });
  return { window: { w: Math.round(w), h: Math.round(h) }, keys };
});

const order = args.includes("--right-on-top") ? [1, 0] : [0, 1];
const stem = output.replace(/\.[^.]+$/, ""), names = ["top", "bottom"];
const keyFiles = names.map((n) => `${stem}.${n}.keys.json`);
order.forEach((k, slot) => fs.writeFileSync(keyFiles[slot], JSON.stringify(tracks[k].keys, null, 2) + "\n"));

const report = { source: { width: W, height: H }, detector: found.engine, framesLooked: pairs.length, framesWithTwo: seen.length, people, windows: tracks.map((t) => t.window), paths: tracks.map((t) => t.keys), top: order[0] === 0 ? "left person" : "right person" };
if (val("--report")) fs.writeFileSync(val("--report"), JSON.stringify(report, null, 2) + "\n");
console.log(`two people found in ${seen.length} of ${pairs.length} frames (detector: ${found.engine}); ${report.top} on top`);
["left", "right"].forEach((side, i) => {
  // A path of one keyframe is a window that never needed to move.
  const moves = (tracks[i].keys.length - 1) / 2;
  console.log(`  ${side} person: face usually at ${(people[i].x * 100).toFixed(0)}% across, window ${tracks[i].window.w}x${tracks[i].window.h}, ${moves ? `follows ${moves} move${moves > 1 ? "s" : ""}` : "stayed in place, no move needed"}`);
});
// A window much smaller than the half it fills is enlarged a lot, and looks soft.
const soft = tracks.filter((t) => HALF.w / t.window.w > 2.2).length;
if (soft) console.log(`  NOTE: ${soft === 2 ? "both windows are" : "one window is"} enlarged more than 2.2 times to fill its half. From 1080p footage that looks soft: film 4K when two-person clips are planned.`);
if (args.includes("--plan")) { console.log(`paths written to ${keyFiles.join(" and ")}; nothing rendered`); process.exit(0); }

/* Each half is rendered by reframe.mjs, so it gets the same eased moves, 60
   frames a second and motion blur as every other moving window in this skill.
   The two halves are then put one above the other. */
const reframe = path.join(path.dirname(fileURLToPath(import.meta.url)), "reframe.mjs");
const parts = names.map((n) => `${stem}.${n}.part.mp4`);
for (const slot of [0, 1]) {
  const run = spawnSync(process.execPath, [reframe, input, parts[slot], keyFiles[slot], "--size", `${HALF.w}x${HALF.h}`], { stdio: ["ignore", "ignore", "inherit"] });
  if (run.status !== 0) { console.error(`rendering the ${names[slot]} half failed`); process.exit(run.status ?? 1); }
}
const run = spawnSync("ffmpeg", ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", parts[0], "-i", parts[1], "-filter_complex", "[0:v][1:v]vstack=inputs=2,setsar=1[v]", "-map", "[v]", "-map", "0:a?", "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "copy", output], { stdio: "inherit" });
// The two halves and reframe's command lists were only needed to make the clip.
for (const n of names) for (const ext of [".part.mp4", ".part.reframe.txt"]) fs.rmSync(`${stem}.${n}${ext}`, { force: true });
if (run.status !== 0) process.exit(run.status ?? 1);
console.log(`${output} written; paths kept in ${keyFiles.join(" and ")}`);
