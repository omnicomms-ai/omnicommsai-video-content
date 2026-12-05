# Changes

Every change that is pushed gets a version number and a git tag, so you can stay on a version you like.

**To pin a version:**

```bash
git checkout v1.0.0                      # in a clone of this repository
git -C video/omnicommsai-video-content checkout v1.0.0     # inside a clone of omnicommsai-skills
```

**How the numbers work** (version `MAJOR.MINOR.PATCH`):

| Part | Goes up when | Example |
|---|---|---|
| MAJOR | A change that moves or breaks what you already rely on: a layout's default placement, a script's arguments, a file that was removed | 1.x to 2.0.0 |
| MINOR | Something new that leaves existing behavior alone: a new layout, script, platform or option | 1.0.x to 1.1.0 |
| PATCH | A fix or a wording change | 1.1.0 to 1.1.1 |

A change to where a default puts things on screen (a tile, a caption, a logo) is treated as at least MINOR and is always listed here with the old and new numbers, because it changes how your clips look.

## v1.2.0

- **Two people in one wide shot.** New `scripts/two-up.mjs` finds both faces, follows each with its own camera path, and writes a stacked vertical clip with one person in each half. The two paths are kept beside the output as keyframe files. `detect-faces.mjs` gains `detectAllFaces`, which returns every face in a frame, largest first.
- **One camera path for one person or two.** The fill, smooth, hold and glide steps moved out of `track.mjs` into `scripts/camera-path.mjs`, which `two-up.mjs` also uses. `track.mjs` takes the same arguments and writes the same keyframes as before.

## v1.1.0

- **New preview styles.** `preview-safe-zones.mjs --style hatch|blur|plain`. `blur` shows the picture behind the app's controls blurred and darkened with an edge line; `plain` shows the controls alone.
- **The hatch is orange** (`ffa62b`) by default. It was white, then pink. `--color` sets any color.
- **Our own drawings of Instagram's and TikTok's controls** ship in `overlays/`, used with `--drawn`, when the app's own picture cannot be fetched, and for anything that will be published.
- **FaceTime Inset: the tile's default position moved.** Its right edge is 170 px in from the right (was 48), so the apps' buttons no longer sit on it. The captions beside it are 45 px (were 54) in a narrower column, 60 to 490 across (was 60 to 600). To keep the old look, use v1.0.0 or pass your own offsets.

## v1.0.0

First tagged version.

- Editing rules, the contact sheet, and the three kinds of piece (launch, long form, short form).
- Eleven layouts for turning 16:9 footage into 9:16 clips, with drawings, measurements and tested commands.
- The shooting rule: film wide, keep the subject in the middle column.
- `reframe.mjs`: a crop window that follows keyframes with named eases, at 60 frames a second with motion blur.
- `track.mjs` and `detect-faces.mjs`: face tracking on Linux, macOS and Windows (YuNet, with pico as a last resort).
- `setup-face-runtime.mjs`: installs the face runtime without npm, into a folder that survives a rebuilt machine.
- Captions, the logo and the handle: where each goes in every layout, four caption themes, the questions to ask first.
- `platforms.json` and `preview-safe-zones.mjs`: a safe-area profile per platform, and a preview of a still under an app's controls.
