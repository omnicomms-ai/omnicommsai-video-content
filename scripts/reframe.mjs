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

/** Named easing curves: the control points of a cubic Bezier from (0,0) to (1,1). */
const EASES = {
  linear: [0, 0, 1, 1],
  ease: [0.25, 0.1, 0.25, 1],
  "ease-in": [0.42, 0, 1, 1],
  "ease-out": [0, 0, 0.58, 1],
  "ease-in-out": [0.42, 0, 0.58, 1],
  // A follow: leaves gently, arrives gently, never abrupt. For tracking a person.
  glide: [0.45, 0.05, 0.25, 1],
  // A punch-in: a short gather, quick through the middle, a soft landing. For
  // emphasis on a word. It was [0.2, 0.9, 0.2, 1], which did half the move in
  // its FIRST frame: from a still picture that is a jump cut, not a move.
  snap: [0.4, 0, 0.2, 1],
  // A slow drift, for a hold that should not look frozen.
  drift: [0.3, 0.3, 0.7, 0.7],
  // Goes a little past and comes back.
  overshoot: [0.3, 1.4, 0.5, 1],
};

/** The value of a cubic Bezier easing at progress p (0 to 1): solve x(s) = p, return y(s). */
function bezier([x1, y1, x2, y2], p) {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  const f = (a, b, s) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
  let lo = 0, hi = 1, s = p;
  for (let i = 0; i < 40; i++) { s = (lo + hi) / 2; if (f(x1, x2, s) < p) lo = s; else hi = s; }
  return f(y1, y2, s);
}

/*
 * The GSAP eases, by GSAP's own names: "power2.out", "expo.inOut",
 * "back.out(1.7)", "elastic.out(1,0.3)", "bounce.out", "sine.inOut", ...
 *
 * What: the easing families of the GSAP animation library (gsap.com), written
 *       out here as their formulas so this script needs nothing installed.
 * Why:  a cubic Bezier cannot make every shape (a bounce, an elastic settle,
 *       a very sharp expo), and GSAP's names are the ones an editor can try
 *       and SEE on gsap.com's ease visualizer before asking for one by name.
 *
 * Each family is defined by its "in" shape. "out" is that shape reversed
 * (fast first, soft landing); "inOut" is the two joined at the middle.
 */
function gsapEase(name) {
  const m = /^([a-z]+\d?)(?:\.(in|out|inOut))?(?:\(([\d.,\s-]+)\))?$/.exec(name);
  if (!m) return null;
  const [, family, type = "out", rawArgs] = m, a = rawArgs ? rawArgs.split(",").map(Number) : [];
  const bounceOut = (p) => { const n = 7.5625, d = 2.75; return p < 1 / d ? n * p * p : p < 2 / d ? n * (p -= 1.5 / d) * p + 0.75 : p < 2.5 / d ? n * (p -= 2.25 / d) * p + 0.9375 : n * (p -= 2.625 / d) * p + 0.984375; };
  const IN = {
    power1: (p) => p ** 2, power2: (p) => p ** 3, power3: (p) => p ** 4, power4: (p) => p ** 5,
    sine: (p) => 1 - Math.cos((p * Math.PI) / 2),
    expo: (p) => (p ? 2 ** (10 * (p - 1)) : 0),
    circ: (p) => 1 - Math.sqrt(1 - p * p),
    // How far it pulls back before going (or, as "out", how far past it goes before settling). GSAP's default is 1.70158.
    back: (p) => { const s = a[0] ?? 1.70158; return p * p * ((s + 1) * p - s); },
    /* "throw(3)": the same shape as back, asked for by what is SEEN: how far
       past the target the move goes, as a percent of the move (3 is subtle,
       10 is what back does by default, 0 is none). back's own number does
       not say that plainly: its overshoot is 4s^3 / (27(s+1)^2), so the s
       that gives the wanted percent is found here by halving.
       throw.out goes past and settles; throw.in pulls back first;
       throw.inOut does both, each by half the percent. */
    throw: (p) => {
      const want = Math.max(0, a[0] ?? 3) / 100;
      let lo = 0, hi = 20;
      for (let i = 0; i < 50; i++) { const s = (lo + hi) / 2; if ((4 * s ** 3) / (27 * (s + 1) ** 2) < want) lo = s; else hi = s; }
      return p * p * ((lo + 1) * p - lo);
    },
    // A spring: amplitude (1 or more) and period (smaller is a faster wobble). GSAP's defaults are 1 and 0.3.
    elastic: (p) => { const amp = Math.max(1, a[0] ?? 1), per = a[1] ?? 0.3, s = (per / (2 * Math.PI)) * Math.asin(1 / amp); return p === 0 || p === 1 ? p : -(amp * 2 ** (10 * (p - 1)) * Math.sin(((p - 1 - s) * 2 * Math.PI) / per)); },
    bounce: (p) => 1 - bounceOut(1 - p),
  }[family];
  if (!IN) return family === "none" || family === "linear" ? (p) => p : null;
  const OUT = (p) => 1 - IN(1 - p);
  return type === "in" ? IN : type === "out" ? OUT : (p) => (p < 0.5 ? IN(p * 2) / 2 : 1 - IN((1 - p) * 2) / 2);
}

/** Progress p (0 to 1) through a move, shaped by a named ease: one of ours, a GSAP name, or "x1,y1,x2,y2". */
function easeAt(name, p) {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  if (EASES[name]) return bezier(EASES[name], p);
  if (/^[\d.\s-]+(,[\d.\s-]+){3}$/.test(name)) return bezier(name.split(",").map(Number), p);
  const g = gsapEase(name);
  if (!g) throw new Error(`unknown ease "${name}". Use one of: ${Object.keys(EASES).join(", ")}, a GSAP name such as power2.out, expo.inOut, back.out(1.4), elastic.out(1,0.4), bounce.out, or four Bezier numbers.`);
  return g(p);
}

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
  const lag = Math.max(-0.6, Math.min(0.6, b.lag ?? 0)), span = 1 - Math.abs(lag);
  const early = Math.min(1, p / span), late = Math.max(0, (p - Math.abs(lag)) / span);
  const e = easeAt(b.ease ?? "ease-in-out", lag >= 0 ? early : late);
  const ePos = easeAt(b.easePos ?? b.ease ?? "ease-in-out", lag >= 0 ? late : early);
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
 * Smoothness, part 1: positions finer than a pixel.
 *
 * What: the part of the picture the window ever visits is cut out once, then
 *       ENLARGED (4 times by default) before the moving window is cut from it.
 * Why:  ffmpeg's crop only lands on whole pixels (and on even ones in normal
 *       video). A window 434 px wide shown 1080 px wide makes every source
 *       pixel 2.5 output pixels, so a slow move advanced in visible 2.5 or
 *       5 pixel steps, and width and height stepped on different frames, so
 *       the picture shimmered. In the enlarged picture one step is a quarter
 *       of a source pixel: under one output pixel, which the eye reads as
 *       continuous. yuv444p is used in between so odd positions are allowed.
 */
const even = (n) => 2 * Math.floor(n / 2);
const bx = even(Math.min(...wins.map((v) => v.x))), by = even(Math.min(...wins.map((v) => v.y)));
const bw = Math.min(W - bx, 2 * Math.ceil((Math.max(...wins.map((v) => v.x + v.w)) - bx) / 2));
const bh = Math.min(H - by, 2 * Math.ceil((Math.max(...wins.map((v) => v.y + v.h)) - by) / 2));
// Enlarged no further than 8192 px a side, which is as much as encoders and memory take comfortably.
const S = Math.max(1, Math.min(Number(flag("--smooth") ?? 4), Math.floor(8192 / Math.max(bw, bh))));

const lines = [], plan = [];
let worst = { step: 0, t: 0 };
wins.forEach((v, f) => {
  const t = f / rate, fps = rate;
  const w = Math.min(bw * S, Math.round(v.w * S)), h = Math.min(bh * S, Math.round(v.h * S));
  const x = Math.max(0, Math.min(bw * S - w, Math.round((v.x - bx) * S)));
  const y = Math.max(0, Math.min(bh * S - h, Math.round((v.y - by) * S)));
  /* Each command is timed HALF A FRAME EARLY, so it is in force when its
     frame arrives. Timed at the frame's own time, written to five decimals,
     one frame in three was rounded UP past its frame (2/3 becomes 0.66667,
     which is later than 0.666666...), so that frame kept the previous
     position and the next one moved twice as far: hold, move, double move,
     over and over. That stutter, not the curve, was why moves looked rough. */
  lines.push(`${Math.max(0, (f - 0.5) / fps).toFixed(6)} crop@cam w ${w}, crop@cam h ${h}, crop@cam x ${x}, crop@cam y ${y};`);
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
console.log(`${input}: ${W}x${H}, ${fps.toFixed(2)} fps, ${frames} frames -> ${OW}x${OH}, ${keys.length} keyframes, positions to 1/${S} of a pixel`);
console.log(`largest change between two frames: ${(worst.step * 100).toFixed(1)}% of the window, at ${worst.t.toFixed(2)}s`);
/* A move that covers more than about 4% of the window in ONE frame is seen as
   a jump, not as motion, however good the curve. The cure is time: a longer
   move, or a curve that does not put most of the move in its first frames. */
if (worst.step > 0.04) console.log(`  WARNING: that reads as a jump. Give the move at ${worst.t.toFixed(2)}s more time (0.5 s or more) or a gentler ease.`);
if (flag("--plan")) { console.log(plan.join("\n")); process.exit(0); }

const cmdFile = output.replace(/\.[^.]+$/, "") + ".reframe.txt";
fs.writeFileSync(cmdFile, lines.join("\n") + "\n");
const w0 = Math.min(bw * S, Math.round(wins[0].w * S)), h0 = Math.min(bh * S, Math.round(wins[0].h * S));
/* The order matters. The picture is enlarged once per FOOTAGE frame (the
   costly step), then repeated up to the sampling rate, and only then do the
   commands arrive: sendcmd fires as frames pass through IT, so it has to sit
   after the frame-rate change or it would only fire 30 times a second.
   tmix averages each run of samples into one frame; fps keeps one per frame. */
const blur = sub > 1 ? `,tmix=frames=${samples},fps=${outFps}` : "";
const vf = `crop=${bw}:${bh}:${bx}:${by},format=yuv444p,scale=${bw * S}:${bh * S}:flags=bicubic,fps=${rate},sendcmd=f='${cmdFile}',crop@cam=w=${w0}:h=${h0}:x=0:y=0:exact=1,scale=${OW}:${OH}:flags=bicubic${blur},setsar=1`;
const run = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", input, "-vf", vf, "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "copy", output], { stdio: "inherit" });
process.exit(run.status ?? 1);
