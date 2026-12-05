/*
 * camera-path — turns where a face was seen into the keyframes of a camera that follows it.
 *
 * What: takes one sample per looked-at frame (the face's position, or a miss),
 *       fills the misses, smooths the positions, holds the camera until the
 *       face has really moved, and returns keyframes for reframe.mjs: a hold,
 *       then a glide into each new place.
 * Why:  a window that sits still while the person shifts in their seat lets
 *       them drift to the edge or out of the picture; a window that copies
 *       every detection twitches with every nod. Holding inside a dead zone
 *       and gliding out of it is what a camera operator does. It lives in its
 *       own file because track.mjs (one person) and two-up.mjs (two people,
 *       one path each) must follow a face the same way.
 */

/**
 * @param samples  one per looked-at frame, in order: { x, y } as shares of the source, or null when no face was found
 * @param fps      how many frames a second were looked at
 * @param headroom where the face sits down the window, as a share of the window's height
 * @param deadzone how far the face may wander, as a share of the source's width, before the camera follows
 * @param zoom     the zoom every keyframe carries (1 = the largest window that fits the source)
 * @param windowHeight the window's height as a share of the source's height, so the headroom is measured on the window
 * @param clampX   [from, to] shares of the source's width the window's center must stay inside (two-up keeps each window on its own person's side)
 * @returns keyframes for reframe.mjs, or null when no sample had a face
 */
export function cameraPath(samples, { fps, headroom = 0.42, deadzone = 0.04, zoom = 1, windowHeight = 1, clampX = [0, 1] }) {
  let pts = samples.map((f, i) => (f ? { t: i / fps, x: f.x, y: f.y } : { t: i / fps, miss: true }));
  if (pts.every((s) => s.miss)) return null;

  // A frame with no face takes the position of the nearest frame that had one.
  pts = pts.map((s, i) => { if (!s.miss) return s; let d = 1; while (d < pts.length) { const a = pts[i - d], b = pts[i + d]; if (a && !a.miss) return { ...a, t: s.t }; if (b && !b.miss) return { ...b, t: s.t }; d++; } return s; });

  // Smooth: each position becomes the average of about a second round it.
  const win = Math.max(1, Math.round(fps * 0.5));
  const smooth = pts.map((s, i) => { let x = 0, y = 0, n = 0; for (let j = i - win; j <= i + win; j++) { const q = pts[j]; if (q) { x += q.x; y += q.y; n++; } } return { t: s.t, x: x / n, y: y / n }; });

  // The camera holds until the face has left the dead zone, then moves to it.
  const held = []; let cam = { x: smooth[0].x, y: smooth[0].y };
  for (const s of smooth) { if (Math.abs(s.x - cam.x) > deadzone || Math.abs(s.y - cam.y) > deadzone * 1.5) cam = { x: s.x, y: s.y }; held.push({ t: s.t, x: cam.x, y: cam.y }); }

  // The face sits `headroom` down the window, so the window's center is below the face by the rest.
  const lift = (0.5 - headroom) * windowHeight;
  const cx = (x) => +Math.max(clampX[0], Math.min(clampX[1], x)).toFixed(4), cy = (y) => +(y + lift).toFixed(4);

  // Keyframes only where the camera position changes: a hold, then a glide of about half a second into the new place.
  const keys = [{ t: 0, cx: cx(held[0].x), cy: cy(held[0].y), zoom }];
  for (let i = 1; i < held.length; i++) {
    const a = held[i - 1], b = held[i];
    // Also skipped: a move the clamp cancels (the window is already against its limit).
    if (cx(a.x) === cx(b.x) && cy(a.y) === cy(b.y)) continue;
    const start = Math.max(keys[keys.length - 1].t + 0.05, b.t - 0.5);
    keys.push({ t: +start.toFixed(2), cx: cx(a.x), cy: cy(a.y), zoom, ease: "linear" });
    keys.push({ t: +(start + 0.6).toFixed(2), cx: cx(b.x), cy: cy(b.y), zoom, ease: "glide" });
  }
  return keys;
}
