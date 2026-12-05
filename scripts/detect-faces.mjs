/*
 * detect-faces — finds the largest face in frames of a video, on any machine.
 *
 * What: has ffmpeg hand over small frames of a video, a few a second, and
 *       finds the face in each. Gives back, per frame, the center of the
 *       largest face, its height and (when known) the height of the eye
 *       line, each as a share of the frame (0 to 1, from the top left), or
 *       null when no face was found.
 * Why:  to follow a person with a crop window, something has to say where
 *       they are in each frame. The first version used the face detection
 *       built into macOS, which does not exist on the Linux cloud computer
 *       an AI Teammate works on. This runs the same on Linux, macOS and
 *       Windows, on a processor alone: no graphics card.
 *
 * Two detectors, tried in this order:
 *
 *   1. YuNet   a small neural network (230 KB, in models/). Finds faces
 *              that are turned, small or badly lit, and marks the eyes.
 *              Needs the onnxruntime-node package to run it (see "Where
 *              the runtime is looked for" below).
 *   2. pico    the last resort: a cascade of decision trees in plain
 *              JavaScript (model 240 KB, in models/). Needs nothing
 *              installed, so tracking still works on a machine where the
 *              runtime is missing and cannot be installed. It only finds
 *              faces turned toward the camera, and says so when it is used.
 *
 * Where the runtime is looked for, in order:
 *   - the folder named by OCAI_SKILL_CACHE (its node_modules)
 *   - this skill's own folder
 *   - wherever Node normally finds packages
 * Install it INTO A FOLDER THAT SURVIVES THE MACHINE. An AI Teammate's cloud
 * computer can be rebuilt between jobs; the Shared AI Drive is not. So the
 * runtime goes in the AI Teammate's own folder on the drive, once:
 *   export OCAI_SKILL_CACHE="<your own folder on the Shared AI Drive>/.skill-cache/video"
 *   node scripts/setup-face-runtime.mjs "$OCAI_SKILL_CACHE"
 * and every later run on any machine finds it there. (Not "npm install": the
 * cloud computer this was tested on has Node and no npm.) SKILL.md has the detail.
 *
 * Both models are other people's work, used under their MIT licenses: see
 * THIRD_PARTY.md.
 *
 * As a module:  import { detectFaces } from "./detect-faces.mjs"
 * By itself:    node detect-faces.mjs <video> [frames a second = 5] [--engine yunet|pico]
 *               prints the detector used, then one line per frame:
 *               "<seconds> <x> <y> <height>" or "<seconds> none"
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODELS = path.join(HERE, "models");

/** One found face, as shares of the frame. `eyeY` is only known to YuNet. */
/** @typedef {{ x: number, y: number, h: number, eyeY?: number }} Face */

/** The video's own width and height. */
function sizeOf(input) {
  const probe = spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", input], { encoding: "utf8" });
  const [W, H] = probe.stdout.trim().split(",").map(Number);
  if (!W || !H) throw new Error(`could not read the size of ${input}`);
  return { W, H };
}

/**
 * Frames of a video as bare bytes, one at a time.
 * They are handled as they arrive, so a long video never has to fit in memory.
 */
async function* frames(input, filter, pixelFormat, bytesPerFrame) {
  const ff = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-i", input, "-vf", filter, "-pix_fmt", pixelFormat, "-f", "rawvideo", "-"], { stdio: ["ignore", "pipe", "inherit"] });
  let held = Buffer.alloc(0);
  for await (const chunk of ff.stdout) {
    held = held.length ? Buffer.concat([held, chunk]) : chunk;
    while (held.length >= bytesPerFrame) { yield held.subarray(0, bytesPerFrame); held = held.subarray(bytesPerFrame); }
  }
}

/* ------------------------------------------------------------------ YuNet */

/** The onnxruntime-node package, from the first place it is found, or null. */
function loadRuntime() {
  const places = [process.env.OCAI_SKILL_CACHE, path.join(HERE, ".."), HERE].filter(Boolean);
  for (const place of places) {
    try { return createRequire(path.join(place, "node_modules", "x.js"))("onnxruntime-node"); } catch { /* not here: try the next place */ }
  }
  try { return createRequire(import.meta.url)("onnxruntime-node"); } catch { return null; }
}

/** The model wants a picture exactly this size, so every frame is fitted into it with bars. */
const NET = 640;

/**
 * Faces with YuNet.
 *
 * The network looks at the picture at three scales (cells of 8, 16 and 32
 * pixels). For every cell it gives: how face-like it is (two numbers,
 * multiplied), a box (an offset from the cell and a size, as powers of e)
 * and five points, the first two of which are the eyes. Overlapping boxes
 * for one face are then reduced to the best one.
 */
async function withYuNet(ort, input, fps, sure) {
  const { W, H } = sizeOf(input);
  // The frame, scaled to fit inside 640 x 640, centered, with black bars. Even sizes, so the bars are whole pixels.
  const k = Math.min(NET / W, NET / H), cw = 2 * Math.round((W * k) / 2), ch = 2 * Math.round((H * k) / 2), ox = (NET - cw) / 2, oy = (NET - ch) / 2;
  const session = await ort.InferenceSession.create(path.join(MODELS, "face_detection_yunet_2023mar.onnx"));
  const out = [], plane = NET * NET, data = new Float32Array(3 * plane);

  for await (const px of frames(input, `fps=${fps},scale=${cw}:${ch},pad=${NET}:${NET}:${ox}:${oy}`, "bgr24", plane * 3)) {
    // The bytes arrive pixel by pixel (blue, green, red); the network wants three whole planes.
    for (let i = 0; i < plane; i++) { data[i] = px[3 * i]; data[plane + i] = px[3 * i + 1]; data[2 * plane + i] = px[3 * i + 2]; }
    const res = await session.run({ input: new ort.Tensor("float32", data, [1, 3, NET, NET]) });

    const boxes = [];
    for (const stride of [8, 16, 32]) {
      const cols = NET / stride, cls = res[`cls_${stride}`].data, obj = res[`obj_${stride}`].data, box = res[`bbox_${stride}`].data, kps = res[`kps_${stride}`].data;
      for (let i = 0; i < cls.length; i++) {
        const score = Math.sqrt(Math.min(1, Math.max(0, cls[i])) * Math.min(1, Math.max(0, obj[i])));
        if (score < sure) continue;
        const col = i % cols, row = (i / cols) | 0;
        const cx = (col + box[4 * i]) * stride, cy = (row + box[4 * i + 1]) * stride, w = Math.exp(box[4 * i + 2]) * stride, h = Math.exp(box[4 * i + 3]) * stride;
        const eyeY = ((kps[10 * i + 1] + row) * stride + (kps[10 * i + 3] + row) * stride) / 2;
        boxes.push({ cx, cy, w, h, eyeY, score });
      }
    }
    // Of boxes that overlap by more than 30%, only the surest is kept.
    boxes.sort((a, b) => b.score - a.score);
    const kept = [];
    for (const b of boxes) {
      const overlaps = kept.some((a) => {
        const iw = Math.max(0, Math.min(a.cx + a.w / 2, b.cx + b.w / 2) - Math.max(a.cx - a.w / 2, b.cx - b.w / 2));
        const ih = Math.max(0, Math.min(a.cy + a.h / 2, b.cy + b.h / 2) - Math.max(a.cy - a.h / 2, b.cy - b.h / 2));
        return (iw * ih) / (a.w * a.h + b.w * b.h - iw * ih) > 0.3;
      });
      if (!overlaps) kept.push(b);
    }
    // Back from the 640 x 640 picture to shares of the real frame: take the bars off, then divide.
    // EVERY face is kept, largest first, so a shot of two people can be framed for each of them.
    out.push(kept.sort((a, b) => b.h - a.h).map((f) => ({ x: +((f.cx - ox) / cw).toFixed(4), y: +((f.cy - oy) / ch).toFixed(4), w: +(f.w / cw).toFixed(4), h: +(f.h / ch).toFixed(4), eyeY: +((f.eyeY - oy) / ch).toFixed(4) })));
  }
  return out;
}

/* ------------------------------------------------------------------- pico */

/**
 * Reads pico's trained model into a function that scores one square of an image.
 * The file is: 8 bytes to skip, the depth of every tree, the number of trees,
 * then for each tree its pixel-pair tests, its leaf scores and its threshold.
 * (Adapted from pico.js, MIT license, https://github.com/nenadmarkus/picojs.)
 */
function unpackCascade(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let p = 8;
  const depth = view.getInt32(p, true); p += 4;
  const trees = view.getInt32(p, true); p += 4;
  const leaves = 2 ** depth;
  const codes = new Int8Array(trees * 4 * leaves), preds = new Float32Array(trees * leaves), thresh = new Float32Array(trees);
  for (let t = 0; t < trees; t++) {
    // The first four entries of each tree are unused (the root's index starts at 1).
    for (let i = 4; i < 4 * leaves; i++) codes[t * 4 * leaves + i] = view.getInt8(p++);
    for (let i = 0; i < leaves; i++) { preds[t * leaves + i] = view.getFloat32(p, true); p += 4; }
    thresh[t] = view.getFloat32(p, true); p += 4;
  }
  /** Score of the square centered on row r, column c, with side s. Above 0 is "looks like a face"; -1 is rejected early. */
  return function classify(r, c, s, pixels, ldim) {
    r *= 256; c *= 256;
    let root = 0, o = 0;
    for (let i = 0; i < trees; i++) {
      let idx = 1;
      for (let j = 0; j < depth; j++)
        idx = 2 * idx + (pixels[((r + codes[root + 4 * idx] * s) >> 8) * ldim + ((c + codes[root + 4 * idx + 1] * s) >> 8)] <= pixels[((r + codes[root + 4 * idx + 2] * s) >> 8) * ldim + ((c + codes[root + 4 * idx + 3] * s) >> 8)] ? 1 : 0);
      o += preds[leaves * i + idx - leaves];
      if (o <= thresh[i]) return -1;
      root += 4 * leaves;
    }
    return o - thresh[trees - 1];
  };
}

/**
 * Faces with pico, the last resort.
 *
 * Every square of every size is scored. One real face is hit by many
 * overlapping squares, so squares that overlap are merged into one at their
 * average place and size with their scores added: a real face ends with a
 * high total and a stray false hit with a low one.
 */
async function withPico(input, fps, sure) {
  const { W, H } = sizeOf(input);
  const classify = unpackCascade(fs.readFileSync(path.join(MODELS, "facefinder.bin")));
  // 480 wide is enough to find a face, and thirty times less work than full size.
  const ncols = 480, nrows = 2 * Math.round((480 * H) / W / 2);
  const out = [];
  for await (const pixels of frames(input, `fps=${fps},scale=${ncols}:${nrows}`, "gray", ncols * nrows)) {
    const hits = [];
    // A face smaller than a seventh of the frame's height is not the subject; skipping those sizes also skips most false hits.
    for (let scale = Math.round(nrows / 7); scale <= nrows; scale *= 1.1) {
      const step = Math.max(0.1 * scale, 1) | 0, offset = (scale / 2 + 1) | 0;
      for (let r = offset; r <= nrows - offset; r += step)
        for (let c = offset; c <= ncols - offset; c += step) {
          const q = classify(r, c, scale, pixels, ncols);
          if (q > 0) hits.push([r, c, scale, q]);
        }
    }
    hits.sort((a, b) => b[3] - a[3]);
    const iou = (a, b) => {
      const r = Math.max(0, Math.min(a[0] + a[2] / 2, b[0] + b[2] / 2) - Math.max(a[0] - a[2] / 2, b[0] - b[2] / 2));
      const c = Math.max(0, Math.min(a[1] + a[2] / 2, b[1] + b[2] / 2) - Math.max(a[1] - a[2] / 2, b[1] - b[2] / 2));
      return (r * c) / (a[2] * a[2] + b[2] * b[2] - r * c);
    };
    const used = new Uint8Array(hits.length), faces = [];
    for (let i = 0; i < hits.length; i++) {
      if (used[i]) continue;
      let r = 0, c = 0, s = 0, q = 0, n = 0;
      for (let j = i; j < hits.length; j++) if (iou(hits[i], hits[j]) > 0.2) { used[j] = 1; r += hits[j][0]; c += hits[j][1]; s += hits[j][2]; q += hits[j][3]; n++; }
      if (q > sure) faces.push([r / n, c / n, s / n]);
    }
    if (!faces.length) { out.push(null); continue; }
    const big = faces.reduce((a, b) => (b[2] > a[2] ? b : a));
    out.push({ x: +(big[1] / ncols).toFixed(4), y: +(big[0] / nrows).toFixed(4), h: +(big[2] / nrows).toFixed(4) });
  }
  return out;
}

/* ------------------------------------------------------------------ entry */

/**
 * EVERY face in each sampled frame of a video, largest first.
 *
 * What: the same detection as detectFaces, without throwing away all but one.
 * Why:  a wide shot of two people talking holds two subjects. To give each
 *       their own half of a stacked clip, both have to be found.
 * Only YuNet finds more than one face. With the last-resort detector each
 * frame has at most one.
 *
 * @returns {Promise<{ engine: "yunet"|"pico", frames: Array<Array<Face & { w?: number }>> }>} one list per frame, in order
 */
export async function detectAllFaces(input, fps = 5, engine = "auto") {
  const ort = engine === "pico" ? null : loadRuntime();
  if (engine === "yunet" && !ort) throw new Error("YuNet was asked for, but onnxruntime-node was not found. Install it into the folder named by OCAI_SKILL_CACHE (see the top of detect-faces.mjs).");
  if (ort) return { engine: "yunet", frames: await withYuNet(ort, input, fps, 0.7) };
  const one = await detectFaces(input, fps, "pico");
  return { engine: "pico", frames: one.faces.map((f) => (f ? [f] : [])) };
}

/**
 * The largest face in each sampled frame of a video.
 *
 * @param {string} input  the video
 * @param {number} fps    how many frames a second to look at
 * @param {"auto"|"yunet"|"pico"} engine  "auto" uses YuNet when its runtime is found, pico when it is not
 * @returns {Promise<{ engine: "yunet"|"pico", faces: Array<Face|null> }>} one entry per frame, in order
 */
export async function detectFaces(input, fps = 5, engine = "auto") {
  const ort = engine === "pico" ? null : loadRuntime();
  if (engine === "yunet" && !ort) throw new Error("YuNet was asked for, but onnxruntime-node was not found. Install it into the folder named by OCAI_SKILL_CACHE (see the top of detect-faces.mjs).");
  if (ort) return { engine: "yunet", faces: (await withYuNet(ort, input, fps, 0.7)).map((all) => all[0] ?? null) };
  if (engine === "auto") console.error("detect-faces: onnxruntime-node was not found, so the last-resort detector (pico) is being used. It only finds faces turned toward the camera. To use YuNet: node scripts/setup-face-runtime.mjs \"$OCAI_SKILL_CACHE\"   (and keep OCAI_SKILL_CACHE set)");
  /* 5, not the 50 pico's own demo uses: that demo adds up five frames' hits
     before deciding, and this looks at one frame at a time. Measured on a
     to-camera recording of a person in glasses: at 5 it found the face in 16
     of 41 frames (YuNet: 41 of 41) and placed it about a tenth of the frame
     too low. That is what "last resort" means here. The frames it misses are
     filled from their neighbors by track.mjs. */
  return { engine: "pico", faces: await withPico(input, fps, 5) };
}

// Run by itself: print the detector used and what was found, a line per frame.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), at = args.indexOf("--engine");
  const engine = at < 0 ? "auto" : args[at + 1];
  const [input, fps = "5"] = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--engine");
  if (!input) { console.error("usage: node detect-faces.mjs <video> [frames a second = 5] [--engine yunet|pico]"); process.exit(1); }
  const found = await detectFaces(input, Number(fps), engine);
  console.log(`detector: ${found.engine}`);
  found.faces.forEach((f, i) => console.log(`${(i / Number(fps)).toFixed(2)} ${f ? `${f.x} ${f.y} ${f.h}` : "none"}`));
}
