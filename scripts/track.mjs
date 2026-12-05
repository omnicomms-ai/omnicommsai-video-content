/*
 * track — follows a person through a video and writes the camera path.
 *
 * What: samples the video as small frames, finds the face in each (with
 *       detect-faces.mjs: YuNet when its runtime is there, pico as the last
 *       resort), smooths the positions so the camera does not jitter, keeps
 *       only the points where the path really bends, and writes them as
 *       keyframes for reframe.mjs. It says which detector it used and in how
 *       many frames a face was found: read that line before trusting the path.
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
import { detectFaces } from "./detect-faces.mjs";
import { cameraPath } from "./camera-path.mjs";

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i < 0 ? fallback : Number(args[i + 1]); };
const engineAt = args.indexOf("--engine"), ENGINE = engineAt < 0 ? "auto" : args[engineAt + 1];
const [input, outFile] = args.filter((a, i) => !a.startsWith("--") && !String(args[i - 1]).startsWith("--"));
if (!input || !outFile) { console.error("usage: node track.mjs <in> <keyframes.json> [--fps 5] [--headroom 0.42] [--deadzone 0.04] [--engine yunet|pico]"); process.exit(1); }
const FPS = opt("--fps", 5), HEADROOM = opt("--headroom", 0.42), DEADZONE = opt("--deadzone", 0.04);

// 1 and 2. Small frames of the video, and where the face is in each. The same on Linux, macOS and Windows.
const found = await detectFaces(input, FPS, ENGINE);
const samples = found.faces, hits = samples.filter(Boolean);
// 3 to 6. Fill the misses, smooth, hold inside the dead zone, glide out of it: see camera-path.mjs.
const keys = cameraPath(samples, { fps: FPS, headroom: HEADROOM, deadzone: DEADZONE });
if (!keys) { console.error("no face found in any frame"); process.exit(1); }
fs.writeFileSync(outFile, JSON.stringify(keys, null, 2) + "\n");
const xs = hits.map((s) => s.x);
/* Under two thirds found means the path is mostly filled in from neighbors:
   say so, so nobody renders a clip from a guess. With pico that usually means
   "install the runtime and use YuNet"; with YuNet it means the person is
   turned away or out of frame for long stretches, and the path needs checking
   by eye on stills. */
if (hits.length < samples.length * 0.66) console.log(`WARNING: a face was found in only ${hits.length} of ${samples.length} frames (detector: ${found.engine}). Check the path on stills before rendering${found.engine === "pico" ? ", or install onnxruntime-node so YuNet is used" : ""}.`);
console.log(`detector: ${found.engine}; ${samples.length} frames looked at, face found in ${hits.length}; face ranged across ${(Math.min(...xs) * 100).toFixed(0)}% to ${(Math.max(...xs) * 100).toFixed(0)}% of the width; ${keys.length} keyframes written to ${outFile}`);
