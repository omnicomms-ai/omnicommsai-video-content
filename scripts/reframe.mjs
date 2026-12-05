/*
 * reframe — moves a crop window over a video along keyframes, like a camera.
 *
 * What: takes a wide video and a list of keyframes (a time, where the window
 *       is centered, and how far it is zoomed in). Between two keyframes the
 *       window travels along an easing curve (a cubic Bezier, the same kind
 *       CSS uses). Writes one position per frame and has ffmpeg cut that
 *       window out of every frame, scaled to the output size.
 * Why:  a vertical clip cut from wide footage needs the window to follow the
 *       subject and to punch in for emphasis. Doing it by keyframes and
 *       curves, not by hand per frame, is what makes the move smooth, and
 *       doing it from a file is what makes it repeatable.
 *
 * Usage:
 *   node reframe.mjs <in.mp4> <out.mp4> <keyframes.json> [--size 1080x1920] [--plan]
 *
 * keyframes.json:
 *   [
 *     { "t": 0,   "cx": 0.50, "cy": 0.50, "zoom": 1.0 },
 *     { "t": 2.0, "cx": 0.62, "cy": 0.45, "zoom": 1.0, "ease": "ease-in-out" },
 *     { "t": 2.6, "cx": 0.62, "cy": 0.42, "zoom": 1.5, "ease": "snap" }
 *   ]
 *   t      seconds
 *   cx cy  the window's center, as a share of the source (0.5, 0.5 is the middle)
 *   zoom   1 is the largest window of the output's shape that fits the source;
 *          1.5 is a window two thirds that size (a punch-in)
 *   ease   how the move INTO this keyframe is shaped: a name below, or four
 *          numbers "x1,y1,x2,y2" for any cubic Bezier
 *
 * --plan prints the path (every tenth frame) and writes nothing.
 */
import fs from "node:fs";
import { spawnSync } from "node:child_process";

/* The eases (ours, GSAP's by name, throw, any Bezier) and the overlap of two
   parts of a move live in the shared motion library, which sits beside this
   skill's folder. Why shared: the video-presentation skill shapes its titles
   with the same names, so a curve tuned once is tuned in both. */
import { easeAt, overlap } from "../../omnicommsai-video-motion/easing.mjs";

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1] ?? true; };
const [input, output, keyFile] = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--size");
if (!input || !output || !keyFile) { console.error("usage: node reframe.mjs <in> <out> <keyframes.json> [--size 1080x1920] [--plan]"); process.exit(1); }
const [OW, OH] = String(flag("--size") ?? "1080x1920").split("x").map(Number);

const probe = spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate:format=duration", "-of", "json", input], { encoding: "utf8" });
const info = JSON.parse(probe.stdout);
const W = info.streams[0].width, H = info.streams[0].height;
const [fn, fd] = info.streams[0].r_frame_rate.split("/").map(Number);
const fps = fn / (fd || 1), duration = Number(info.format.duration);
const keys = JSON.parse(fs.readFileSync(keyFile, "utf8")).sort((a, b) => a.t - b.t);

// The largest window of the output's shape that fits the source: zoom 1.
const base = W / H > OW / OH ? { w: (H * OW) / OH, h: H } : { w: W, h: (W * OH) / OW };

/** Where the window is at time t: center and zoom, eased between the keyframes either side. */
function at(t) {
  if (t <= keys[0].t) return keys[0];
  const last = keys[keys.length - 1];
  if (t >= last.t) return last;
  const i = keys.findIndex((k) => k.t > t), a = keys[i - 1], b = keys[i];
  // Not clamped to 0..1: back, elastic and overshoot go past the target and return, on purpose.
  const p = (t - a.t) / (b.t - a.t);
  /* Overlap: the zoom and the slide need not start and stop together.
     "lag": 0.2 on a keyframe makes the zoom lead (it uses the first 80% of
     the move) and the slide follow (it uses the last 80%), so one is still
     settling as the other finishes. A negative lag makes the slide lead.
     Why: when everything starts and stops on the same frame a move looks
     mechanical; a hand-operated camera never does both at once. "easePos"
     gives the slide its own ease; without it the slide uses "ease". */
  const lag = b.lag ?? 0, { lead, follow } = overlap(p, lag);
  const e = easeAt(b.ease ?? "ease-in-out", lag >= 0 ? lead : follow);
  const ePos = easeAt(b.easePos ?? b.ease ?? "ease-in-out", lag >= 0 ? follow : lead);
  const mix = (x, y) => x + (y - x) * ePos;
  /* Zoom is mixed as a RATIO, not as a difference: halfway from 1 to 2 is
     1.41, not 1.5. A zoom is a multiplication, so equal steps of the ratio
     are what looks like a steady push; equal steps of the number looks like
     a push that slows down as it goes in and lurches as it comes out. */
  const za = a.zoom ?? 1, zb = b.zoom ?? 1;
  return { cx: mix(a.cx, b.cx), cy: mix(a.cy ?? 0.5, b.cy ?? 0.5), zoom: za * (zb / za) ** e };
}

/*
 * Smoothness, part 3: more frames than the footage has, and motion blur.
 *
 * What: the clip is written at 60 frames a second (--fps) even when the
 *       footage is 30, and every output frame is the average of several
 *       window positions inside its own time (--blur, 4 by default; 1 = off).
 * Why:  the WINDOW's movement is ours to draw, so it need not be tied to the
 *       footage's frame rate: at 60 the move has twice as many steps, even
 *       though the picture inside it still changes 30 times a second. And a
 *       real camera that moves blurs a little during each frame. A move made
 *       of perfectly sharp frames reads as a string of stills (choppy)
 *       however good its curve; the blur is what joins them into motion.
 *       The samples cover half of each frame's time, like a film camera's
 *       shutter, so a still window stays perfectly sharp.
 */
const outFps = Number(flag("--fps") ?? Math.max(60, Math.round(fps)));
const samples = Math.max(1, Number(flag("--blur") ?? 4));
const sub = samples > 1 ? samples * 2 : 1;
// The rate the window is positioned at: every output frame, times the samples inside it.
const rate = outFps * sub;
const frames = Math.ceil(duration * rate);

// Pass 1: the exact window for every sample, in fractions of a source pixel.
// The window never leaves the picture: a center near an edge is held at the nearest place that fits.
const wins = [];
for (let f = 0; f < frames; f++) {
  const k = at(f / rate), z = Math.max(1, k.zoom ?? 1), w = base.w / z, h = base.h / z;
  wins.push({ w, h, x: Math.max(0, Math.min(W - w, k.cx * W - w / 2)), y: Math.max(0, Math.min(H - h, (k.cy ?? 0.5) * H - h / 2)) });
}

/*
 * Smoothness, part 1: the window never changes size. The picture does.
 *
 * What: the part of the picture the window ever visits is cut out once.
 *       Then, for every sample, that picture is RESIZED so the wanted window
 *       is exactly the output's size in pixels, and a window of that fixed
 *       size is cut from it at the wanted place. A punch-in is the picture
 *       growing under a window that stays the same.
 * Why:  two things, both learned the hard way.
 *       - Positions land on whole OUTPUT pixels, the finest step a viewer
 *         can see. Cutting a window out of the source at whole SOURCE pixels
 *         moved in 2 to 5 output-pixel steps, and width and height stepped
 *         on different frames, so slow moves shimmered.
 *       - The first way of doing this changed the crop window's size frame
 *         by frame. ffmpeg 8 on a Mac accepted that. ffmpeg 6.1 on the Linux
 *         cloud computer an AI Teammate works on HUNG, at the exact frame the
 *         zoom began, using no processor and never finishing. Resizing the
 *         picture and keeping the window fixed runs on both. It is also less
 *         work, which matters on a one-processor machine.
 *       yuv444p is used in between so any position is allowed, odd or even.
 */
const even = (n) => 2 * Math.floor(n / 2);
const bx = even(Math.min(...wins.map((v) => v.x))), by = even(Math.min(...wins.map((v) => v.y)));
const bw = Math.min(W - bx, 2 * Math.ceil((Math.max(...wins.map((v) => v.x + v.w)) - bx) / 2));
const bh = Math.min(H - by, 2 * Math.ceil((Math.max(...wins.map((v) => v.y + v.h)) - by) / 2));
/** The cut-out picture's size, and the window's place in it, when the window v is to fill the output. */
const fit = (v) => {
  const f = OW / v.w;
  // Never smaller than the output, or there would be nothing to cut the window from.
  const sw = Math.max(OW, Math.round(bw * f)), sh = Math.max(OH, Math.round(bh * f));
  return { sw, sh, x: Math.max(0, Math.min(sw - OW, Math.round((v.x - bx) * f))), y: Math.max(0, Math.min(sh - OH, Math.round((v.y - by) * f))) };
};

const lines = [], plan = [];
let worst = { step: 0, t: 0 };
wins.forEach((v, f) => {
  const t = f / rate, fps = rate;
  const { sw, sh, x, y } = fit(v);
  /* Each command is timed HALF A FRAME EARLY, so it is in force when its
     frame arrives. Timed at the frame's own time, written to five decimals,
     one frame in three was rounded UP past its frame (2/3 becomes 0.66667,
     which is later than 0.666666...), so that frame kept the previous
     position and the next one moved twice as far: hold, move, double move,
     over and over. That stutter, not the curve, was why moves looked rough. */
  lines.push(`${Math.max(0, (f - 0.5) / fps).toFixed(6)} scale@zoom w ${sw}, scale@zoom h ${sh}, crop@cam x ${x}, crop@cam y ${y};`);
  if (f % 10 === 0) plan.push(`  ${t.toFixed(2)}s  window ${v.w.toFixed(1)}x${v.h.toFixed(1)} at ${v.x.toFixed(1)},${v.y.toFixed(1)}`);
  // Smoothness, part 2: how far the picture jumps between two frames, as a share of the window.
  // Measured per frame of the FOOTAGE's rate, so the number means the same whatever rate the clip is written at.
  const back = Math.max(1, Math.round(rate / Math.min(30, outFps)));
  if (f >= back && f % back === 0) {
    const p = wins[f - back];
    const step = Math.max(Math.abs(v.w - p.w) / p.w, Math.abs(v.x + v.w / 2 - p.x - p.w / 2) / p.w, Math.abs(v.y + v.h / 2 - p.y - p.h / 2) / p.h);
    if (step > worst.step) worst = { step, t };
  }
});
console.log(`${input}: ${W}x${H}, ${fps.toFixed(2)} fps, ${frames} frames -> ${OW}x${OH}, ${keys.length} keyframes, ${outFps} fps out${sub > 1 ? `, ${samples} blur samples a frame` : ""}`);
console.log(`largest change between two frames: ${(worst.step * 100).toFixed(1)}% of the window, at ${worst.t.toFixed(2)}s`);
/* A move that covers more than about 4% of the window in ONE frame is seen as
   a jump, not as motion, however good the curve. The cure is time: a longer
   move, or a curve that does not put most of the move in its first frames. */
if (worst.step > 0.04) console.log(`  WARNING: that reads as a jump. Give the move at ${worst.t.toFixed(2)}s more time (0.5 s or more) or a gentler ease.`);
if (flag("--plan")) { console.log(plan.join("\n")); process.exit(0); }

const cmdFile = output.replace(/\.[^.]+$/, "") + ".reframe.txt";
fs.writeFileSync(cmdFile, lines.join("\n") + "\n");
const first = fit(wins[0]);
/* The order matters. The frames are repeated up to the sampling rate first,
   and only then do the commands arrive: sendcmd fires as frames pass through
   IT, so it has to sit after the frame-rate change or it would only fire 30
   times a second. Each sample is then resized (scale@zoom) and the fixed
   window cut from it (crop@cam). tmix averages each run of samples into one
   frame; fps keeps one per frame. */
const blur = sub > 1 ? `,tmix=frames=${samples},fps=${outFps}` : "";
const vf = `crop=${bw}:${bh}:${bx}:${by},format=yuv444p,fps=${rate},sendcmd=f='${cmdFile}',scale@zoom=w=${first.sw}:h=${first.sh}:flags=bicubic,crop@cam=w=${OW}:h=${OH}:x=${first.x}:y=${first.y}:exact=1${blur},setsar=1`;
// -nostdin: an agent runs this with no keyboard attached, and ffmpeg must not wait on one.
const run = spawnSync("ffmpeg", ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", input, "-vf", vf, "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "copy", output], { stdio: "inherit" });
process.exit(run.status ?? 1);
